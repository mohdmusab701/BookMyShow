const assert = require("node:assert/strict");
const { test } = require("node:test");
const { ScreenSchema } = require("../dist/modules/screen/screen.validation.js");
const { ShowSchema } = require("../dist/modules/show/show.validation.js");
const { showtimeIntervalsOverlap } = require("../dist/modules/show/show.service.js");

test("screen layouts reject duplicate row labels", () => {
  const result = ScreenSchema.safeParse({
    theater: "507f1f77bcf86cd799439011",
    name: "Screen 1",
    rows: [
      { row: "A", type: "NORMAL", seats: 20 },
      { row: "A", type: "PREMIUM", seats: 10 },
    ],
  });

  assert.equal(result.success, false);
});

test("show validation rejects impossible dates and malformed times", () => {
  const result = ShowSchema.safeParse({
    movie: "507f1f77bcf86cd799439011",
    theater: "507f1f77bcf86cd799439012",
    location: "Toronto",
    format: "2D",
    startTime: "25:90",
    date: "31-02-2026",
    priceMap: { NORMAL: 100 },
  });

  assert.equal(result.success, false);
});

test("show validation only accepts dates after December 25, 2026", () => {
  const show = {
    movie: "507f1f77bcf86cd799439011",
    theater: "507f1f77bcf86cd799439012",
    location: "Kolkata",
    format: "2D",
    startTime: "04:00 PM",
    date: "26-12-2026",
  };

  assert.equal(ShowSchema.safeParse(show).success, true);
  assert.equal(ShowSchema.safeParse({ ...show, date: "25-12-2026" }).success, false);
  assert.equal(ShowSchema.safeParse({ ...show, date: "24-12-2026" }).success, false);
});

test("screen scheduling applies a twenty-minute changeover buffer", () => {
  assert.equal(showtimeIntervalsOverlap(600, 120, 730, 90), true);
  assert.equal(showtimeIntervalsOverlap(600, 120, 740, 90), false);
  assert.equal(showtimeIntervalsOverlap(1380, 120, 1470, 90), true);
});
