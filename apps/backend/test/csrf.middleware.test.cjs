const assert = require("node:assert/strict");
const { test } = require("node:test");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-csrf-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-csrf-test",
  HASH_SECRET: "hash-secret-for-csrf-test",
  RESEND_API_KEY: "re_test_csrf",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_csrf",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
  REDIS_URL: "",
  REDIS_HOST: "127.0.0.1",
});

const { csrfProtection, issueCsrfToken } = require("../dist/middlewares/csrf.middleware.js");

test("issues a CSRF token and accepts a matching cookie and header", () => {
  let cookieToken;
  const res = {
    cookie: (name, value) => {
      assert.equal(name, "csrfToken");
      cookieToken = value;
    },
  };

  const token = issueCsrfToken({ cookies: {} }, res);
  let nextCalled = false;
  csrfProtection(
    {
      cookies: { csrfToken: cookieToken },
      get: () => token,
    },
    {},
    (error) => {
      assert.equal(error, undefined);
      nextCalled = true;
    },
  );

  assert.match(token, /^[a-f\d]{64}$/i);
  assert.equal(nextCalled, true);
});

test("rejects a mismatched CSRF header", () => {
  let receivedError;
  csrfProtection(
    {
      cookies: { csrfToken: "a".repeat(64) },
      get: () => "b".repeat(64),
    },
    {},
    (error) => {
      receivedError = error;
    },
  );

  assert.equal(receivedError.status, 403);
});
