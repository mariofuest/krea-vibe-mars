// Level "Bahnhöfe finden" (Zug fährt ohne Halt durch): the train rushes past the stations,
// find their names in an 8x8 letter grid. Drag from the first to the last letter
// (across, down or diagonal). Find 4 of 5 within 20 seconds.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var N = 8, CELL = 36, GX = 36, GY = 8, TIME = 20, WORDS = 5, NEED = 4;
  // short German station names (cities with a station on the DB network)
  var NAMES = ["ULM", "HOF", "KIEL", "BONN", "KÖLN", "FULDA", "MAINZ", "TRIER", "ESSEN", "HALLE", "GERA", "SUHL",
    "AALEN", "EMDEN", "HAGEN", "JENA", "GOTHA", "LINDAU", "PASSAU", "BREMEN", "KASSEL", "ERFURT", "AACHEN", "WEIMAR",
    "MINDEN", "LEER", "HUSUM", "GÖRLITZ"];
  var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  var FILL = "AAEEEIINNRRSSTTULHDMGBKOWZFÄÖÜ";

  function placeWords(rand) {
    for (var attempt = 0; attempt < 200; attempt++) {
      var grid = [];
      for (var y = 0; y < N; y++) { grid.push(new Array(N).fill(null)); }
      var pool = NAMES.filter(function (w) { return w.length <= N; }).slice();
      var chosen = [], placed = [];
      while (chosen.length < WORDS && pool.length) {
        var w = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        var ok = false;
        for (var tries = 0; tries < 60 && !ok; tries++) {
          var d = DIRS[Math.floor(rand() * DIRS.length)];
          var x0 = Math.floor(rand() * N), y0 = Math.floor(rand() * N);
          var x1 = x0 + d[0] * (w.length - 1), y1 = y0 + d[1] * (w.length - 1);
          if (x1 < 0 || x1 >= N || y1 < 0 || y1 >= N) continue;
          var fits = true;
          for (var i = 0; i < w.length; i++) {
            var c = grid[y0 + d[1] * i][x0 + d[0] * i];
            if (c !== null && c !== w[i]) { fits = false; break; }
          }
          if (!fits) continue;
          for (var j = 0; j < w.length; j++) grid[y0 + d[1] * j][x0 + d[0] * j] = w[j];
          chosen.push(w); placed.push({ word: w, x0: x0, y0: y0, x1: x1, y1: y1, found: false });
          ok = true;
        }
      }
      if (chosen.length < WORDS) continue;
      for (var yy = 0; yy < N; yy++) for (var xx = 0; xx < N; xx++) {
        if (grid[yy][xx] === null) grid[yy][xx] = FILL[Math.floor(rand() * FILL.length)];
      }
      return { grid: grid, words: placed };
    }
    throw new Error("could not build grid");
  }

  function cellAt(p) {
    var cx = Math.floor((p.x - GX) / CELL), cy = Math.floor((p.y - GY) / CELL);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return null;
    return { x: cx, y: cy };
  }
  // snap the drag to the nearest straight line (across, down, diagonal)
  function snap(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var len = Math.max(Math.abs(dx), Math.abs(dy));
    if (!len) return { x: a.x, y: a.y, dx: 0, dy: 0, len: 0 };
    var sx = Math.round(dx / len), sy = Math.round(dy / len);
    return { x: a.x + sx * len, y: a.y + sy * len, dx: sx, dy: sy, len: len };
  }

  J.register("wordsearch", {
    name: "Bahnhöfe finden",
    hint: "Der Zug rauscht durch! Zieh mit dem Finger über die Bahnhofsnamen. " + NEED + " von " + WORDS + " in " + TIME + " s.",
    create: function (rand) {
      var g = placeWords(rand);
      return { grid: g.grid, words: g.words, sel: null, found: 0, flash: 0, wrong: 0, t: 0 };
    },
    update: function (s, dt, tap, t, input) {
      s.t = t;
      if (s.flash > 0) s.flash -= dt;
      if (s.wrong > 0) s.wrong -= dt;
      if (input && input.pressed) {
        var c0 = cellAt(input.pressed);
        if (c0) s.sel = { a: c0, b: c0 };
      }
      if (s.sel && input && input.pos) {
        var c1 = cellAt(input.pos);
        if (c1) {
          var sn = snap(s.sel.a, c1);
          if (sn.x >= 0 && sn.x < N && sn.y >= 0 && sn.y < N) s.sel.b = { x: sn.x, y: sn.y };
        }
      }
      if (s.sel && input && (input.released || !input.down)) {
        var a = s.sel.a, b = s.sel.b, hit = false;
        s.words.forEach(function (w) {
          if (w.found) return;
          var fwd = w.x0 === a.x && w.y0 === a.y && w.x1 === b.x && w.y1 === b.y;
          var back = w.x1 === a.x && w.y1 === a.y && w.x0 === b.x && w.y0 === b.y;
          if (fwd || back) { w.found = true; s.found++; hit = true; s.flash = 0.6; s.lastWord = w.word; }
        });
        if (!hit && (a.x !== b.x || a.y !== b.y)) s.wrong = 0.4;
        s.sel = null;
        if (s.found >= NEED) return { win: true };
      }
      if (t >= TIME) return { fail: "Durchgerauscht! " + s.found + " von " + NEED + " Bahnhöfen gefunden." };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 3) * 23;
      K.paper(ctx, S, S, 0);
      K.rect(ctx, GX - 4, GY - 4, N * CELL + 8, N * CELL + 8, { fill: C.white, seed: 6000 + boil, width: 2.6 });
      // found words as marker strokes
      function stroke(w, color, width) {
        ctx.save();
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(GX + w.x0 * CELL + CELL / 2, GY + w.y0 * CELL + CELL / 2);
        ctx.lineTo(GX + w.x1 * CELL + CELL / 2, GY + w.y1 * CELL + CELL / 2);
        ctx.stroke();
        ctx.restore();
      }
      s.words.forEach(function (w) { if (w.found) stroke(w, "rgba(255,210,31,0.75)", 28); });
      if (s.sel) stroke({ x0: s.sel.a.x, y0: s.sel.a.y, x1: s.sel.b.x, y1: s.sel.b.y }, s.wrong > 0 ? "rgba(228,38,27,0.35)" : "rgba(25,166,181,0.4)", 28);
      // letters
      ctx.save();
      ctx.font = "700 21px 'Patrick Hand', sans-serif"; ctx.fillStyle = C.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) ctx.fillText(s.grid[y][x], GX + x * CELL + CELL / 2, GY + y * CELL + CELL / 2 + 1);
      ctx.restore();
      // word list (found ones are ticked off)
      var listY = GY + N * CELL + 20;
      s.words.forEach(function (w, i) {
        var x = 70 + (i % 3) * 110, y = listY + Math.floor(i / 3) * 22;
        K.text(ctx, w.word, x, y, { size: 17, color: w.found ? C.tealDark : C.ink });
        if (w.found) K.line(ctx, x - 30, y, x + 30, y, { seed: 6100 + i, width: 2, color: C.tealDark, passes: 1 });
      });
      if (s.flash > 0) K.text(ctx, s.lastWord + "!", S / 2, S / 2, { size: 40, title: true, bold: true, color: C.tealDark, rotate: -0.06 });
    },
    hud: function (s, t) { return "Gefunden: " + s.found + " / " + NEED + " · noch " + Math.max(0, TIME - t).toFixed(1) + " s"; }
  });

  BB.jump.wordsearchNames = NAMES;
})();
