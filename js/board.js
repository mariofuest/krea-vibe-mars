// Board logic: generate a monthly 4x4 board, detect bingos, count points.
// Pure functions, no DOM. Tested in tests/board.test.js.

(function (root, factory) {
  var isNode = typeof module === "object" && module.exports;
  var deps = isNode
    ? { rng: require("./rng.js"), fields: require("./fields.js") }
    : { rng: root.BB.rng, fields: root.BB.fields };
  var mod = factory(deps.rng, deps.fields);
  if (isNode) module.exports = mod;
  else root.BB.board = mod;
})(typeof self !== "undefined" ? self : this, function (rng, fields) {
  var SIZE = 4;
  var CELLS = SIZE * SIZE;
  var INNER = [5, 6, 9, 10];   // the four middle tiles; the free field goes on one of them
  var BINGO_BONUS = 50;

  // "2026-11" for a Date
  function monthKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  // Season = calendar quarter, e.g. "2026-Q4"
  function seasonKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-Q" + (Math.floor(d.getMonth() / 3) + 1);
  }

  // Weighted draw without replacement
  function weightedSample(pool, count, rand, weightOf) {
    var left = pool.slice();
    var out = [];
    while (out.length < count && left.length) {
      var total = 0;
      for (var i = 0; i < left.length; i++) total += weightOf(left[i]);
      var r = rand() * total;
      var pick = left.length - 1;
      for (var j = 0; j < left.length; j++) {
        r -= weightOf(left[j]);
        if (r < 0) { pick = j; break; }
      }
      out.push(left[pick]);
      left.splice(pick, 1);
    }
    return out;
  }

  // Returns an array of 16 field ids. Same seed + month => same board.
  function generateBoard(seed, month, pool) {
    pool = pool || fields.POOL;
    var rand = rng.create(seed + "|" + month);
    var picks = weightedSample(pool, CELLS - 1, rand, function (f) {
      return fields.RARITY[f.rarity].weight;
    });
    var freeAt = INNER[Math.floor(rand() * INNER.length)];
    var ids = picks.map(function (f) { return f.id; });
    ids.splice(freeAt, 0, fields.FREE.id);
    return ids;
  }

  // All 10 winning lines as index lists: 4 rows, 4 columns, 2 diagonals
  var LINES = (function () {
    var lines = [];
    for (var r = 0; r < SIZE; r++) {
      var row = [];
      for (var c = 0; c < SIZE; c++) row.push(r * SIZE + c);
      lines.push(row);
    }
    for (var c2 = 0; c2 < SIZE; c2++) {
      var col = [];
      for (var r2 = 0; r2 < SIZE; r2++) col.push(r2 * SIZE + c2);
      lines.push(col);
    }
    var d1 = [], d2 = [];
    for (var i = 0; i < SIZE; i++) { d1.push(i * SIZE + i); d2.push(i * SIZE + (SIZE - 1 - i)); }
    lines.push(d1, d2);
    return lines;
  })();

  // marked: array of 16 booleans. Returns the completed lines.
  function findBingos(marked) {
    return LINES.filter(function (line) {
      return line.every(function (i) { return !!marked[i]; });
    });
  }

  // states: array of 16 strings: "open" | "submitted" | "confirmed".
  // The free field must be tapped too; it gives no points but counts for bingo.
  // Only confirmed fields count fully. "pending" = what you'd get once everything submitted is confirmed.
  function score(ids, states) {
    var confirmed = [], reachable = [];
    var fieldPoints = 0, pendingFieldPoints = 0;
    for (var i = 0; i < CELLS; i++) {
      var f = fields.byId(ids[i]);
      var st = states[i] || "open";
      confirmed.push(st === "confirmed");
      reachable.push(st === "confirmed" || st === "submitted");
      var pts = f && f.rarity ? fields.RARITY[f.rarity].points : 0;
      if (st === "confirmed") fieldPoints += pts;
      else if (st === "submitted") pendingFieldPoints += pts;
    }
    var bingos = findBingos(confirmed);
    var pendingBingos = findBingos(reachable).length - bingos.length;
    return {
      fieldPoints: fieldPoints,
      bingos: bingos.length,
      bingoLines: bingos,
      total: fieldPoints + bingos.length * BINGO_BONUS,
      pending: pendingFieldPoints + pendingBingos * BINGO_BONUS,
      pendingBingos: pendingBingos
    };
  }

  return {
    SIZE: SIZE, CELLS: CELLS, INNER: INNER, LINES: LINES, BINGO_BONUS: BINGO_BONUS,
    monthKey: monthKey, seasonKey: seasonKey, weightedSample: weightedSample,
    generateBoard: generateBoard, findBingos: findBingos, score: score
  };
});
