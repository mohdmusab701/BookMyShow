const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const { globalErrorHandler } = require("../dist/middlewares/error.middleware.js");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-auth-otp-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-auth-otp-test",
  HASH_SECRET: "hash-secret-for-auth-otp-test",
  RESEND_API_KEY: "re_test_auth_otp",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_auth_otp",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
  REDIS_URL: "",
  REDIS_HOST: "127.0.0.1",
});

const originalFetch = global.fetch;
const authController = require("../dist/modules/auth/auth.controller.js");
const otpService = require("../dist/modules/auth/otp.service.js");
const redis = require("../dist/config/redis.js").default;
const userService = require("../dist/modules/user/user.service.js");
const tokenService = require("../dist/modules/auth/token.service.js");

after(() => {
  global.fetch = originalFetch;
  redis.disconnect();
});

const makeResponse = () => ({
  cookies: {},
  clearedCookies: [],
  cookie(name, value, options) {
    this.cookies[name] = { value, options };
    return this;
  },
  clearCookie(name, options) {
    this.clearedCookies.push({ name, options });
    return this;
  },
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("sends an OTP before returning only its verification hash", async () => {
  const originalEval = redis.eval;
  let emailPayload;
  redis.eval = async () => 1;
  global.fetch = async (_url, options) => {
    emailPayload = JSON.parse(options.body);
    return new Response(JSON.stringify({ id: "email_auth_123" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const res = makeResponse();
    let receivedError;
    await authController.sendOtp(
      { body: { email: "person@example.com" }, ip: "127.0.0.1" },
      res,
      (error) => {
        receivedError = error;
      },
    );

    assert.equal(receivedError, undefined);
    assert.equal(res.body.email, "person@example.com");
    assert.equal("otp" in res.body, false);
    assert.equal(emailPayload.to, "person@example.com");
    const otp = emailPayload.text.match(/verification code is (\d+)/)[1];
    const [, expires] = res.body.hash.split(".");
    assert.equal(
      res.body.hash,
      `${otpService.hashOTP(`person@example.com.${otp}.${expires}`)}.${expires}`,
    );
  } finally {
    redis.eval = originalEval;
  }
});

test("rejects invalid email addresses without invoking email delivery", async () => {
  let fetchCalled = false;
  global.fetch = async () => {
    fetchCalled = true;
    throw new Error("Email delivery should not be called");
  };
  const res = makeResponse();
  let receivedError;

  await authController.sendOtp(
    { body: { email: "invalid-address" }, ip: "127.0.0.1" },
    res,
    (error) => {
      receivedError = error;
    },
  );

  assert.equal(receivedError.status, 400);
  assert.equal(fetchCalled, false);
});

test("returns a safe service-unavailable error when Resend rejects delivery", async () => {
  const originalEval = redis.eval;
  const originalError = console.error;
  let loggedDetails;
  redis.eval = async () => 1;
  console.error = (...args) => {
    loggedDetails = args;
  };
  global.fetch = async () =>
    new Response(JSON.stringify({
      statusCode: 401,
      name: "invalid_api_key",
      message: "Invalid API key",
    }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });

  try {
    let receivedError;
    await authController.sendOtp(
      { body: { email: "person@example.com" }, ip: "127.0.0.1" },
      makeResponse(),
      (error) => {
        receivedError = error;
      },
    );

    assert.equal(receivedError.status, 503);
    assert.match(receivedError.message, /temporarily unavailable/);
    assert.deepEqual(loggedDetails, [
      "[OTP] Resend delivery failed",
      {
        reason: "invalid_api_key",
        providerCode: "invalid_api_key",
        statusCode: 401,
      },
    ]);
  } finally {
    redis.eval = originalEval;
    console.error = originalError;
  }
});

test("exposes only explicitly safe service-unavailable messages in production", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    const response = {
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    const safeError = new Error("Email delivery is temporarily unavailable.");
    safeError.status = 503;
    safeError.expose = true;
    globalErrorHandler(safeError, {}, response, () => {});

    assert.equal(response.statusCode, 503);
    assert.equal(response.body.message, "Email delivery is temporarily unavailable.");

    const privateError = new Error("Sensitive provider response");
    privateError.status = 503;
    globalErrorHandler(privateError, {}, response, () => {});
    assert.equal(response.body.message, "Internal server error");
  } finally {
    process.env.NODE_ENV = originalNodeEnv;
  }
});

test("rejects incorrect and expired OTPs before user lookup", async () => {
  const originalEval = redis.eval;
  const originalGetUserByEmail = userService.getUserByEmail;
  redis.eval = async () => 1;
  userService.getUserByEmail = async () => {
    throw new Error("User lookup should not happen");
  };

  try {
    const email = "person@example.com";
    const futureExpiry = Date.now() + 60_000;
    const validHash = otpService.hashOTP(`${email}.1234.${futureExpiry}`);
    let receivedError;
    await authController.verifyOTP(
      {
        body: { email, otp: "9999", hash: `${validHash}.${futureExpiry}` },
        ip: "127.0.0.1",
      },
      makeResponse(),
      (error) => {
        receivedError = error;
      },
    );
    assert.equal(receivedError.status, 401);
    assert.equal(receivedError.message, "Invalid OTP");

    const expiredAt = Date.now() - 1;
    const expiredHash = otpService.hashOTP(`${email}.1234.${expiredAt}`);
    receivedError = undefined;
    await authController.verifyOTP(
      {
        body: { email, otp: "1234", hash: `${expiredHash}.${expiredAt}` },
        ip: "127.0.0.1",
      },
      makeResponse(),
      (error) => {
        receivedError = error;
      },
    );
    assert.equal(receivedError.status, 401);
    assert.equal(receivedError.message, "OTP Expired");
  } finally {
    redis.eval = originalEval;
    userService.getUserByEmail = originalGetUserByEmail;
  }
});

test("does not issue session tokens to suspended users", async () => {
  const originalEval = redis.eval;
  const originalGetUserByEmail = userService.getUserByEmail;
  const originalGenerateToken = tokenService.generateToken;
  redis.eval = async () => 1;
  userService.getUserByEmail = async () => ({
    _id: "suspended-user",
    email: "person@example.com",
    status: "SUSPENDED",
  });
  tokenService.generateToken = () => {
    throw new Error("Suspended users must not receive tokens");
  };

  try {
    const email = "person@example.com";
    const otp = "4321";
    const expires = Date.now() + 60_000;
    const hash = otpService.hashOTP(`${email}.${otp}.${expires}`);
    let receivedError;
    await authController.verifyOTP(
      {
        body: { email, otp, hash: `${hash}.${expires}` },
        cookies: {},
        ip: "127.0.0.1",
      },
      makeResponse(),
      (error) => {
        receivedError = error;
      },
    );

    assert.equal(receivedError.status, 403);
    assert.equal(receivedError.message, "This account has been suspended");
  } finally {
    redis.eval = originalEval;
    userService.getUserByEmail = originalGetUserByEmail;
    tokenService.generateToken = originalGenerateToken;
  }
});

test("preserves successful login cookies, CSRF, and logout behavior", async () => {
  const originalEval = redis.eval;
  const originalGetUserByEmail = userService.getUserByEmail;
  const originalGenerateToken = tokenService.generateToken;
  const originalStoreRefreshToken = tokenService.storeRefreshToken;
  const originalDeleteRefreshToken = tokenService.deleteRefreshToken;
  const user = { _id: "user-123", email: "person@example.com", activateUser: true };
  redis.eval = async () => 1;
  userService.getUserByEmail = async () => user;
  tokenService.generateToken = () => ({
    accessToken: "test-access-token",
    refreshToken: "test-refresh-token",
  });
  tokenService.storeRefreshToken = async () => {};
  tokenService.deleteRefreshToken = async (token) => ({ token });

  try {
    const email = user.email;
    const otp = "4321";
    const expires = Date.now() + 60_000;
    const hash = otpService.hashOTP(`${email}.${otp}.${expires}`);
    const loginResponse = makeResponse();
    await authController.verifyOTP(
      {
        body: { email, otp, hash: `${hash}.${expires}` },
        cookies: {},
        ip: "127.0.0.1",
      },
      loginResponse,
      (error) => {
        throw error;
      },
    );

    assert.equal(loginResponse.body.auth, true);
    assert.equal(loginResponse.body.user, user);
    assert.equal("accessToken" in loginResponse.body, false);
    assert.equal(loginResponse.cookies.accessToken.value, "test-access-token");
    assert.equal(loginResponse.cookies.refreshToken.value, "test-refresh-token");
    assert.equal(loginResponse.cookies.accessToken.options.httpOnly, true);
    assert.match(loginResponse.body.csrfToken, /^[a-f\d]{64}$/i);
    assert.equal(loginResponse.cookies.csrfToken.value, loginResponse.body.csrfToken);

    const logoutResponse = makeResponse();
    await authController.logout(
      { cookies: { refreshToken: "test-refresh-token" } },
      logoutResponse,
      (error) => {
        throw error;
      },
    );

    assert.equal(logoutResponse.statusCode, 200);
    assert.equal(logoutResponse.clearedCookies.length, 3);
    assert.deepEqual(logoutResponse.body, { msg: "Logged out successfully" });
  } finally {
    redis.eval = originalEval;
    userService.getUserByEmail = originalGetUserByEmail;
    tokenService.generateToken = originalGenerateToken;
    tokenService.storeRefreshToken = originalStoreRefreshToken;
    tokenService.deleteRefreshToken = originalDeleteRefreshToken;
  }
});
