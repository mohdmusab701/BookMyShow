const assert = require("node:assert/strict");
const { test } = require("node:test");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-admin-filter-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-admin-filter-test",
  HASH_SECRET: "hash-secret-for-admin-filter-test",
  RESEND_API_KEY: "re_test_admin_filter",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_admin_filter",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
  REDIS_URL: "",
  REDIS_HOST: "127.0.0.1",
});

const { getEntityStatusFilter } = require("../dist/modules/admin/admin.service.js");

test("active admin options include legacy records without an explicit status", () => {
  assert.deepEqual(getEntityStatusFilter("ACTIVE"), {
    status: { $ne: "INACTIVE" },
  });
});

test("inactive admin filters still select only inactive records", () => {
  assert.deepEqual(getEntityStatusFilter("INACTIVE"), { status: "INACTIVE" });
});
