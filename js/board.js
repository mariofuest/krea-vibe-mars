// Board logic: the fixed board (same for everyone, same order), row bingos, points.
// Layout: index 0 = "Zug fährt" (wide start tile on top), then 7 rows of 4 fields.
// A bingo is a full row of 4 (the start tile is not part of a row).
// The board runs for a whole year, because some people only ride a few times a year.
// Pure functions, no DOM. Tested in tests/board.test.js.

(function (root, factory) {
  var isNode = typeof module === "object" && module.exports;
  var fields = isNode ? require("./fields.js") : root.BB.fields;
  var mod = factory(fields);
  if (isNode) module.exports = mod;
  else root.BB.board = mod;
})(typeof self !== "undefined" ? self : this, function (fields) {
  var COLS = 4;
  var BINGO_BONUS = 50;

  // [ "zug-faehrt", ...28 fields in BOARD_ORDER ]
  function layout() {
    return [fields.FREE.id].concat(fields.BOARD_ORDER);
  }
  var CELLS = layout().length;

  // The board period: one calendar year, e.g. "2026"
  function periodKey(date) {
    var d = date || new Date();
    return String(d.getFullYear());
  }
  // For monthly / seasonal rankings later
  function monthKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }
  function seasonKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-Q" + (Math.floor(d.getMonth() / 3) + 1);
  }

  // Winning lines = the 7 rows (indices into the layout, start tile excluded)
  var LINES = (function () {
    var lines = [];
    for (var start = 1; start + COLS - 1 < CELLS; start += COLS) {
      var row = [];
      for (var c = 0; c < COLS; c++) row.push(start + c);
      lines.push(row);
    }
    return lines;
  })();

  // marked: array of booleans (one per layout index). Returns the completed rows.
  function findBingos(marked) {
    return LINES.filter(function (line) {
      return line.every(function (i) { return !!marked[i]; });
    });
  }

  // states: one string per layout index: "open" | "submitted" | "confirmed".
  // Only confirmed fields count fully. "pending" = what you'd get once everything submitted is confirmed.
  function score(ids, states) {
    var confirmed = [], reachable = [];
    var fieldPoints = 0, pendingFieldPoints = 0;
    for (var i = 0; i < ids.length; i++) {
      var f = fields.byId(ids[i]);
      var st = states[i] || "open";
      confirmed.push(st === "confirmed");
      reachable.push(st === "confirmed" || st === "submitted");
      var pts = fields.pointsOf(f);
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
    COLS: COLS, CELLS: CELLS, LINES: LINES, BINGO_BONUS: BINGO_BONUS,
    layout: layout, periodKey: periodKey, monthKey: monthKey, seasonKey: seasonKey,
    findBingos: findBingos, score: score
  };
});
