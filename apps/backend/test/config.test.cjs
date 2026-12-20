const assert = require("node:assert/strict");
const { test } = require("node:test");

Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_URL: "http://localhost:5173",
  MONGO_REPLICA_STRING: "mongodb://localhost:27017/bookmyscreen?replicaSet=rs0",
  ACCESS_TOKEN_SECRET: "access-secret-for-config-test",
  REFRESH_TOKEN_SECRET: "refresh-secret-for-config-test",
  HASH_SECRET: "hash-secret-for-config-test",
  RESEND_API_KEY: "re_test_config",
  EMAIL_FROM: "BookMyScreen <verify@example.com>",
  RAZORPAY_API_KEY: "rzp_test_config",
  RAZORPAY_SECRET_KEY: "test-razorpay-secret",
});

const configModulePath = require.resolve("../dist/config/config.js");
const { escapeRegExp, generateSeatLayout } = require("../dist/utils/index.js");
const { calculateBookingFee } = require("../dist/modules/show/show.service.js");

const loadConfigWithRedisUrl = (redisUrl) => {
  process.env.REDIS_URL = redisUrl;
  delete require.cache[configModulePath];
  return require(configModulePath).config;
};

test("normalizes quoted, prefixed, and URL-encoded Redis URLs", () => {
  const expected = "rediss://default:example@example.upstash.io:6379";
  const inputs = [
    expected,
    `"${expected}"`,
    `REDIS_URL=${expected}`,
    `%22${expected}%22`,
  ];

  for (const input of inputs) {
    assert.equal(loadConfigWithRedisUrl(input).redisUrl, expected);
  }
});

test("rejects Redis URLs with unsupported protocols", () => {
  assert.throws(
    () => loadConfigWithRedisUrl("https://example.upstash.io"),
    /REDIS_URL must be a valid redis:\/\/ or rediss:\/\//,
  );
});

test("loads Resend credentials and validates the sender address", () => {
  const config = loadConfigWithRedisUrl("redis://localhost:6379");
  assert.equal(config.resendApiKey, "re_test_config");
  assert.equal(config.emailFrom, "BookMyScreen <verify@example.com>");

  const originalEmailFrom = process.env.EMAIL_FROM;
  try {
    process.env.EMAIL_FROM = "not-a-sender";
    assert.throws(
      () => loadConfigWithRedisUrl("redis://localhost:6379"),
      /EMAIL_FROM must be a valid email address/,
    );
  } finally {
    process.env.EMAIL_FROM = originalEmailFrom;
  }
});

test("applies configured category prices to generated seats", () => {
  const layout = generateSeatLayout({
    PREMIUM: 725,
    EXECUTIVE: 410,
    NORMAL: 250,
  });

  assert.equal(layout.find((row) => row.type === "PREMIUM").price, 725);
  assert.equal(layout.find((row) => row.type === "EXECUTIVE").price, 410);
  assert.equal(layout.find((row) => row.type === "NORMAL").price, 250);
});

test("calculates booking totals from the selected seats' show pricing", () => {
  const layout = generateSeatLayout({ PREMIUM: 725, NORMAL: 250 });
  const fees = calculateBookingFee({ seatLayout: layout }, ["A1", "E1"]);

  assert.deepEqual(fees, {
    ticketPrice: 975,
    convenience: 48.75,
    total: 1023.75,
  });
  assert.throws(() => calculateBookingFee({ seatLayout: layout }, ["A1", "A1"]));
});

test("escapes location filters so user text is treated literally", () => {
  assert.equal(escapeRegExp("West (Bengal).*"), "West \\(Bengal\\)\\.\\*");
});
