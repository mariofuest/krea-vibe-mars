// Run: node --test tests/
var test = require("node:test");
var assert = require("node:assert");
var board = require("../js/board.js");
var fields = require("../js/fields.js");

test("board: 'Zug fährt' and every pool field exactly once, always the same order", function () {
  var ids = board.layout();
  assert.strictEqual(ids.filter(function (id) { return id === fields.FREE.id; }).length, 1);
  assert.strictEqual(ids.length, 1 + fields.POOL.length);
  assert.strictEqual(new Set(ids).size, ids.length, "duplicates on the board");
  fields.POOL.forEach(function (f) { assert.ok(ids.indexOf(f.id) >= 0, "missing on board: " + f.id); });
  assert.deepStrictEqual(board.layout(), ids, "layout must never change between calls");
});

test("board has 7 full rows of 4, no half row", function () {
  assert.strictEqual(board.CELLS % board.COLS, 0);
  assert.strictEqual(board.LINES.length, 7);
  board.LINES.forEach(function (l) { assert.strictEqual(l.length, 4); });
});

test("every row except the legend row has at most one rare/legendary field", function () {
  var ids = board.layout();
  board.LINES.slice(0, -1).forEach(function (line, r) {
    var hard = line.filter(function (i) { var f = fields.byId(ids[i]); return f.rarity === "rare" || f.rarity === "legendary"; });
    assert.ok(hard.length <= 1, "row " + (r + 1) + " is too hard");
  });
});

test("removed fields are gone", function () {
  ["bauarbeiten", "oberleitung", "betriebsablauf", "neuer-grund", "durchsage-unklar", "eigene-durchsage-2", "eigene-durchsage-3", "sev"].forEach(function (id) { assert.strictEqual(fields.byId(id), null, id); });
});

function marks(indices) {
  var m = new Array(board.CELLS).fill(false);
  indices.forEach(function (i) { m[i] = true; });
  return m;
}

test("bingo = a full row; columns and partial rows don't count", function () {
  assert.strictEqual(board.findBingos(marks([0, 1, 2, 3])).length, 1);
  assert.strictEqual(board.findBingos(marks([24, 25, 26, 27])).length, 1);
  assert.strictEqual(board.findBingos(marks([0, 4, 8, 12, 16, 20, 24])).length, 0, "a column is no bingo");
  assert.strictEqual(board.findBingos(marks([1, 2, 3, 4])).length, 0);
  assert.strictEqual(board.findBingos(marks([0, 1, 2, 3, 4, 5, 6, 7])).length, 2);
  var all = []; for (var i = 0; i < board.CELLS; i++) all.push(i);
  assert.strictEqual(board.findBingos(marks(all)).length, 7);
});

test("score: only confirmed fields count, submitted are pending, Zug fährt gives 5 points", function () {
  var ids = board.layout();
  var states = new Array(ids.length).fill("open");
  assert.strictEqual(board.score(ids, states).total, 0);

  var z = ids.indexOf(fields.FREE.id);
  states[z] = "confirmed";
  assert.strictEqual(board.score(ids, states).total, fields.FREE_POINTS);
  states[z] = "open";

  // confirm row 2 except its last tile, which is only submitted
  var row = board.LINES[1], expected = 0;
  row.slice(0, 3).forEach(function (i) { states[i] = "confirmed"; expected += fields.pointsOf(fields.byId(ids[i])); });
  states[row[3]] = "submitted";
  var s1 = board.score(ids, states);
  assert.strictEqual(s1.bingos, 0);
  assert.strictEqual(s1.pendingBingos, 1);
  assert.strictEqual(s1.pending, fields.pointsOf(fields.byId(ids[row[3]])) + board.BINGO_BONUS);

  states[row[3]] = "confirmed";
  expected += fields.pointsOf(fields.byId(ids[row[3]]));
  var s2 = board.score(ids, states);
  assert.strictEqual(s2.bingos, 1);
  assert.strictEqual(s2.total, expected + board.BINGO_BONUS);
});

test("points per rarity and for the start tile", function () {
  assert.strictEqual(fields.RARITY.common.points, 10);
  assert.strictEqual(fields.RARITY.medium.points, 20);
  assert.strictEqual(fields.RARITY.rare.points, 50);
  assert.strictEqual(fields.RARITY.legendary.points, 75);
  assert.strictEqual(fields.pointsOf(fields.FREE), 5);
  assert.strictEqual(fields.pointsOf(fields.byId("puenktlich")), 20, "Zug pünktlich: legendary but 20 points");
});

test("pool: unique ids; mini-game mapping", function () {
  assert.strictEqual(fields.POOL.length, 27);
  assert.strictEqual(new Set(fields.POOL.map(function (f) { return f.id; })).size, 27);
  assert.strictEqual(fields.mvpAction(fields.byId("baum")).type, "photo");
  assert.strictEqual(fields.mvpAction(fields.byId("tuerstoerung")).level, "door");
  assert.strictEqual(fields.mvpAction(fields.byId("toilette")).level, "clean");
  assert.strictEqual(fields.mvpAction(fields.byId("stellwerk")).level, "switch");
  assert.strictEqual(fields.mvpAction(fields.byId("personal-fehlt")).level, "quiz");
  assert.strictEqual(fields.mvpAction(fields.byId("bistro")).level, "bistro");
  assert.strictEqual(fields.mvpAction(fields.byId("klima")).level, "aircon");
  assert.strictEqual(fields.mvpAction(fields.byId("ohne-halt")).level, "wordsearch");
  assert.strictEqual(fields.mvpAction(fields.byId("anschlussreisende")).level, "connection");
  assert.strictEqual(fields.mvpAction(fields.byId("anschluss-weg")).type, "photo");
  assert.ok(fields.byId("verspaetung-1h"), "Verspätung > 1 h exists");
  assert.strictEqual(fields.mvpAction(fields.FREE).type, "free");
});

test("every mini-game can be reached through at least one field", function () {
  Object.keys(fields.MVP_LEVELS).forEach(function (level) {
    var hits = fields.POOL.filter(function (f) { var a = fields.mvpAction(f); return a.type === "jump" && a.level === level; });
    assert.ok(hits.length > 0, "no field opens the mini-game " + level);
  });
});

test("period, month and season keys", function () {
  assert.strictEqual(board.periodKey(new Date(2026, 10, 29)), "2026");
  assert.strictEqual(board.monthKey(new Date(2026, 10, 29)), "2026-11");
  assert.strictEqual(board.seasonKey(new Date(2027, 0, 1)), "2027-Q1");
});
