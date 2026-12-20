const assert = require("node:assert/strict");
const { after, test } = require("node:test");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-otp-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-otp-test",
  HASH_SECRET: "hash-secret-for-otp-test",
  RESEND_API_KEY: "re_test_otp",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_otp",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
  REDIS_URL: "",
  REDIS_HOST: "127.0.0.1",
});

const originalFetch = global.fetch;
const otpService = require("../dist/modules/auth/otp.service.js");
const redis = require("../dist/config/redis.js").default;
const { SendOtpSchema } = require("../dist/modules/auth/auth.validation.js");

after(() => {
  global.fetch = originalFetch;
  redis.disconnect();
});

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

test("sends OTP email through Resend HTTPS and returns its message ID", async () => {
  let requestUrl;
  let requestOptions;
  global.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return jsonResponse({ id: "email_test_123" });
  };

  const messageId = await otpService.sendOTPtoEmail("person@example.com", 4321);
  const payload = JSON.parse(requestOptions.body);

  assert.equal(requestUrl, "https://api.resend.com/emails");
  assert.equal(new Headers(requestOptions.headers).get("authorization"), "Bearer re_test_otp");
  assert.equal(messageId, "email_test_123");
  assert.equal(payload.from, "BookMyScreen <verify@example.com>");
  assert.equal(payload.to, "person@example.com");
  assert.equal(payload.subject, "Your OTP for BookMyScreen");
  assert.match(payload.text, /4321/);
  assert.match(payload.text, /2 minutes/);
  assert.match(payload.html, /4321/);
  assert.match(payload.html, /2 minutes/);
});

test("rejects malformed email addresses before sending", () => {
  assert.equal(SendOtpSchema.safeParse({ email: "not-an-email" }).success, false);
  assert.equal(SendOtpSchema.safeParse({ email: "person@example.com" }).success, true);
});

test("classifies invalid Resend API credentials without exposing provider messages", async () => {
  global.fetch = async () =>
    jsonResponse(
      { statusCode: 401, name: "invalid_api_key", message: "Invalid API key" },
      401,
    );

  await assert.rejects(
    otpService.sendOTPtoEmail("person@example.com", 4321),
    (error) =>
      error.reason === "invalid_api_key" &&
      error.providerCode === "invalid_api_key" &&
      error.message === "OTP email delivery failed",
  );
});

test("classifies unverified sender domain failures", async () => {
  global.fetch = async () =>
    jsonResponse(
      {
        statusCode: 403,
        name: "validation_error",
        message: "The sending domain is not verified",
      },
      403,
    );

  await assert.rejects(
    otpService.sendOTPtoEmail("person@example.com", 4321),
    (error) => error.reason === "sender_not_verified",
  );
});

test("classifies network errors without exposing provider details", async () => {
  global.fetch = async () => {
    throw new TypeError("fetch failed");
  };

  await assert.rejects(
    otpService.sendOTPtoEmail("person@example.com", 4321),
    (error) => error.reason === "network_error" && error.message === "OTP email delivery failed",
  );
});

test("verifies correct and incorrect OTP hashes", () => {
  const data = "person@example.com.4321.2000000000000";
  const hash = otpService.hashOTP(data);

  assert.equal(otpService.verifyOTP(hash, data), true);
  assert.equal(otpService.verifyOTP(hash, "person@example.com.9999.2000000000000"), false);
});

test("enforces Redis OTP rate limits", async () => {
  const originalEval = redis.eval;
  const originalWarn = console.warn;
  let warning;
  redis.eval = async () => 0;
  console.warn = (...args) => {
    warning = args;
  };

  try {
    await assert.rejects(
      otpService.enforceOtpRateLimit("send", "person@example.com", "127.0.0.1"),
      (error) => error.status === 429,
    );
    assert.deepEqual(warning, ["[OTP] Rate limit exceeded", { action: "send" }]);
  } finally {
    redis.eval = originalEval;
    console.warn = originalWarn;
  }
});
