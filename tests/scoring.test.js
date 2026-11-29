var test = require("node:test");
var assert = require("node:assert");
var scoring = require("../js/scoring.js");

test("comfort: 5 points per reaction, max 20 per claim", function () {
  assert.strictEqual(scoring.comfortPoints(0), 0);
  assert.strictEqual(scoring.comfortPoints(1), 5);
  assert.strictEqual(scoring.comfortPoints(4), 20);
  assert.strictEqual(scoring.comfortPoints(9), 20);
});

test("dead-zone bonus: 1 point per 10 minutes, max 30", function () {
  var t = Date.UTC(2026, 10, 29, 8, 0);
  var min = 60000;
  assert.strictEqual(scoring.deadZoneBonus(t, t), 0);
  assert.strictEqual(scoring.deadZoneBonus(t, t + 9 * min), 0);
  assert.strictEqual(scoring.deadZoneBonus(t, t + 10 * min), 1);
  assert.strictEqual(scoring.deadZoneBonus(t, t + 125 * min), 12);
  assert.strictEqual(scoring.deadZoneBonus(t, t + 24 * 60 * min), 30);
  assert.strictEqual(scoring.deadZoneBonus(t, t - 5 * min), 0, "clock skew never gives negative points");
});
