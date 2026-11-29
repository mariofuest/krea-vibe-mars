// Run: node --test tests/
var test = require("node:test");
var assert = require("node:assert");
var board = require("../js/board.js");
var fields = require("../js/fields.js");

test("board has 16 cells, no duplicates, all from pool", function () {
  for (var s = 0; s < 200; s++) {
    var ids = board.generateBoard("user" + s, "2026-11");
    assert.strictEqual(ids.length, 16);
    assert.strictEqual(new Set(ids).size, 16, "duplicates in board");
    ids.forEach(function (id) { assert.ok(fields.byId(id), "unknown id " + id); });
  }
});

test("exactly one free field, on an inner tile", function () {
  var positions = new Set();
  for (var s = 0; s < 200; s++) {
    var ids = board.generateBoard("seed" + s, "2026-11");
    var free = ids.filter(function (id) { return id === fields.FREE.id; });
    assert.strictEqual(free.length, 1);
    var at = ids.indexOf(fields.FREE.id);
    assert.ok(board.INNER.indexOf(at) >= 0, "free field at " + at);
    positions.add(at);
  }
  assert.strictEqual(positions.size, 4, "free field should vary over all inner tiles");
});

test("same seed and month give the same board, other month differs", function () {
  assert.deepStrictEqual(board.generateBoard("anna", "2026-11"), board.generateBoard("anna", "2026-11"));
  assert.notDeepStrictEqual(board.generateBoard("anna", "2026-11"), board.generateBoard("anna", "2026-12"));
});

test("weighting: common fields appear more often than rare and legendary", function () {
  var perRarity = { common: 0, medium: 0, rare: 0, legendary: 0 };
  var poolCount = { common: 0, medium: 0, rare: 0, legendary: 0 };
  fields.POOL.forEach(function (f) { poolCount[f.rarity]++; });
  var N = 3000;
  for (var s = 0; s < N; s++) {
    board.generateBoard("w" + s, "2026-11").forEach(function (id) {
      var f = fields.byId(id);
      if (f.rarity) perRarity[f.rarity]++;
    });
  }
  // chance that a single field of that rarity lands on a board
  var rate = {};
  Object.keys(perRarity).forEach(function (r) { rate[r] = perRarity[r] / (N * poolCount[r]); });
  assert.ok(rate.common > rate.medium, JSON.stringify(rate));
  assert.ok(rate.medium > rate.rare, JSON.stringify(rate));
  assert.ok(rate.rare > rate.legendary, JSON.stringify(rate));
  assert.ok(rate.legendary > 0, "legendary should still appear sometimes");
});

function marks(indices) {
  var m = new Array(16).fill(false);
  indices.forEach(function (i) { m[i] = true; });
  return m;
}

test("bingo detection: rows, columns, diagonals", function () {
  assert.strictEqual(board.findBingos(marks([0, 1, 2, 3])).length, 1);
  assert.strictEqual(board.findBingos(marks([1, 5, 9, 13])).length, 1);
  assert.strictEqual(board.findBingos(marks([0, 5, 10, 15])).length, 1);
  assert.strictEqual(board.findBingos(marks([3, 6, 9, 12])).length, 1);
  assert.strictEqual(board.findBingos(marks([0, 1, 2])).length, 0);
  assert.strictEqual(board.findBingos(marks([])).length, 0);
});

test("multiple bingos and full board", function () {
  // row 0 + column 0 share tile 0
  assert.strictEqual(board.findBingos(marks([0, 1, 2, 3, 4, 8, 12])).length, 2);
  var all = []; for (var i = 0; i < 16; i++) all.push(i);
  assert.strictEqual(board.findBingos(marks(all)).length, 10);
});

test("score: only confirmed fields count, submitted are pending, free field must be tapped", function () {
  var ids = board.generateBoard("score", "2026-11");
  var freeAt = ids.indexOf(fields.FREE.id);
  var states = new Array(16).fill("open");
  var s0 = board.score(ids, states);
  assert.strictEqual(s0.total, 0);
  assert.strictEqual(s0.bingos, 0);

  // confirm the row that contains the free field, except the free field itself
  var row = Math.floor(freeAt / 4);
  var expected = 0;
  for (var c = 0; c < 4; c++) {
    var i = row * 4 + c;
    if (i === freeAt) continue;
    states[i] = "confirmed";
    expected += fields.RARITY[fields.byId(ids[i]).rarity].points;
  }
  assert.strictEqual(board.score(ids, states).bingos, 0, "untapped free field blocks the bingo");
  assert.strictEqual(board.score(ids, states).pendingBingos, 0);

  states[freeAt] = "submitted";
  assert.strictEqual(board.score(ids, states).pending, fields.FREE_POINTS + board.BINGO_BONUS, "tapped but unconfirmed: free points and bingo are pending");

  states[freeAt] = "confirmed";
  var s1 = board.score(ids, states);
  assert.strictEqual(s1.bingos, 1);
  assert.strictEqual(s1.fieldPoints, expected + fields.FREE_POINTS);
  assert.strictEqual(s1.total, expected + fields.FREE_POINTS + board.BINGO_BONUS);

  // a submitted field adds to pending, not to total
  var other = (row === 0 ? 3 : 0) * 4;
  states[other] = "submitted";
  var s2 = board.score(ids, states);
  assert.strictEqual(s2.total, s1.total);
  assert.strictEqual(s2.pending, fields.RARITY[fields.byId(ids[other]).rarity].points);
});

test("points per rarity", function () {
  assert.strictEqual(fields.RARITY.common.points, 10);
  assert.strictEqual(fields.RARITY.medium.points, 20);
  assert.strictEqual(fields.RARITY.rare.points, 50);
  assert.strictEqual(fields.RARITY.legendary.points, 75);
  assert.strictEqual(fields.FREE_POINTS, 5);
  assert.strictEqual(fields.pointsOf(fields.FREE), 5);
});

test("pool has 31 unique fields; unbuilt jump levels fall back to photo", function () {
  assert.strictEqual(fields.POOL.length, 31);
  assert.strictEqual(new Set(fields.POOL.map(function (f) { return f.id; })).size, 31);
  assert.strictEqual(fields.mvpAction(fields.byId("baum")).type, "photo");
  assert.strictEqual(fields.mvpAction(fields.byId("tuerstoerung")).type, "jump");
  assert.strictEqual(fields.mvpAction(fields.FREE).type, "free");
  assert.strictEqual(fields.mvpAction(fields.byId("toilette")).level, "clean");
  assert.strictEqual(fields.mvpAction(fields.byId("stellwerk")).level, "switch");
  assert.strictEqual(fields.mvpAction(fields.byId("personal-fehlt")).level, "staff");
});

test("month and season keys", function () {
  assert.strictEqual(board.monthKey(new Date(2026, 10, 29)), "2026-11");
  assert.strictEqual(board.seasonKey(new Date(2026, 10, 29)), "2026-Q4");
  assert.strictEqual(board.seasonKey(new Date(2027, 0, 1)), "2027-Q1");
});

test("every mini-game can be reached through at least one field", function () {
  Object.keys(fields.MVP_LEVELS).forEach(function (level) {
    var hits = fields.POOL.filter(function (f) { var a = fields.mvpAction(f); return a.type === "jump" && a.level === level; });
    assert.ok(hits.length > 0, "no field opens the mini-game " + level);
  });
});
