const assert = require("node:assert/strict");
const { test } = require("node:test");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-admin-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-admin-test",
  HASH_SECRET: "hash-secret-for-admin-test",
  RESEND_API_KEY: "re_test_admin",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_admin",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
  REDIS_URL: "",
  REDIS_HOST: "127.0.0.1",
});

const { isAdmin } = require("../dist/middlewares/auth.middleware.js");

test("admin middleware rejects ordinary users", () => {
  let receivedError;
  isAdmin({ user: { role: "user" } }, {}, (error) => {
    receivedError = error;
  });

  assert.equal(receivedError.status, 403);
});

test("admin middleware permits database-authorized administrators", () => {
  let nextCalled = false;
  isAdmin({ user: { role: "admin" } }, {}, (error) => {
    assert.equal(error, undefined);
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});
