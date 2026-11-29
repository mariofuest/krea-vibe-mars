// Level "Weichen stellen" (Stellwerksstörung): each train has a colour (the whole train) and a
// black symbol on its side. Tap the destination with the same colour AND symbol before the train
// reaches the switch. 3 mistakes are allowed, the 4th ends the game. Once during the level the tracks
// get re-assigned ("Störung!"). 7 trains, a little faster each time.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var TRAINS = 7, LIVES = 3, SWITCH_X = 170, ENTRY_Y = 190, SPAWN_X = -70, DEST_X = 296;
  var DEST_Y = [62, 146, 234, 318];
  var BASE_SPEED = 128, SPEED_STEP = 8;     // ~2 s from appearing to the switch, a bit less later
  var COLORS = [{ id: "red", c: C.red, wash: "#F8C9C4" }, { id: "teal", c: C.teal, wash: "#BFE8EC" }, { id: "yellow", c: C.yellow, wash: "#FFEFA8" }];
  var SYMBOLS = ["circle", "triangle", "square"];

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function pickDestinations(rand) {
    var all = [];
    COLORS.forEach(function (col) { SYMBOLS.forEach(function (sym) { all.push({ color: col, symbol: sym }); }); });
    return shuffle(all, rand).slice(0, 4);
  }

  function newTrain(s) {
    var target = s.dest[Math.floor(s.rand() * s.dest.length)];
    if (s.lastTarget === target) target = s.dest[(s.dest.indexOf(target) + 1 + Math.floor(s.rand() * 3)) % s.dest.length];
    s.lastTarget = target;
    s.trains.push({ x: SPAWN_X, color: target.color, symbol: target.symbol, passed: false, route: -1, prog: 0,
      speed: BASE_SPEED + s.spawned * SPEED_STEP, ok: true });
    s.spawned++;
  }

  function drawSymbol(ctx, sym, fill, x, y, r, seed) {
    if (sym === "circle") K.circle(ctx, x, y, r, r, { fill: fill, seed: seed, width: 2.4 });
    else if (sym === "square") K.rect(ctx, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, { fill: fill, seed: seed, width: 2.4, overshoot: 1.5 });
    else {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fill();
      K.path(ctx, [[x, y - r - 1], [x + r + 1, y + r * 0.8], [x - r - 1, y + r * 0.8], [x, y - r - 1]], { seed: seed, width: 2.4, wobble: 0.6 });
    }
  }

  function routePoint(i, p) {
    var y = DEST_Y[i];
    var x = SWITCH_X + (DEST_X - SWITCH_X) * p;
    var e = p * p * (3 - 2 * p);
    return { x: x, y: ENTRY_Y + (y - ENTRY_Y) * e };
  }

  J.register("switch", {
    name: "Weichen stellen",
    fixedTime: true,
    hint: "Tippe das Gleis mit gleicher Farbe und gleichem Symbol wie der Zug, bevor er die Weiche erreicht. 3 Fehler sind erlaubt.",
    create: function (rand) {
      var s = { rand: rand, dest: pickDestinations(rand), sel: Math.floor(rand() * 4), trains: [], spawned: 0,
        done: 0, lives: LIVES, lastTarget: null, storm: 0, reshuffles: 0, oops: 0 };
      newTrain(s);
      return s;
    },
    update: function (s, dt, tap) {
      if (s.storm > 0) s.storm -= dt;
      if (s.oops > 0) s.oops -= dt;
      if (tap) {
        if (tap.y != null) {
          var best = 0;
          for (var i = 1; i < DEST_Y.length; i++) if (Math.abs(DEST_Y[i] - tap.y) < Math.abs(DEST_Y[best] - tap.y)) best = i;
          s.sel = best;
        } else {
          s.sel = (s.sel + 1) % DEST_Y.length;
        }
      }
      for (var k = 0; k < s.trains.length; k++) {
        var tr = s.trains[k];
        if (!tr.passed) {
          tr.x += tr.speed * dt;
          if (tr.x >= SWITCH_X) {
            tr.passed = true;
            tr.route = s.sel;
            var d = s.dest[s.sel];
            s.done++;
            if (d.color !== tr.color || d.symbol !== tr.symbol) {
              tr.ok = false;
              s.lives--;
              s.oops = 0.9;
              if (s.lives < 0) return { fail: "Vier Züge auf dem falschen Gleis. Das Stellwerk braucht eine Pause." };
            }
            if (s.done >= TRAINS) return { win: true };
            if (s.done === 4) {            // the "Störung": tracks get re-assigned once
              s.dest = shuffle(s.dest, s.rand);
              s.storm = 1.2;
              s.reshuffles++;
            }
            newTrain(s);
          }
        } else {
          tr.prog += tr.speed * dt / (DEST_X - SWITCH_X + 40);
        }
      }
      s.trains = s.trains.filter(function (tr) { return tr.prog < 1.2; });
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 43;
      K.paper(ctx, S, S, 0);
      // signal box doodle + lives
      K.rect(ctx, 14, 26, 88, 60, { fill: C.white, seed: 1800 + boil, width: 2.4 });
      K.rect(ctx, 26, 38, 30, 22, { fill: C.tealWash, seed: 1801, width: 1.8 });
      K.text(ctx, "Stellwerk", 58, 74, { size: 15 });
      for (var h = 0; h < LIVES; h++) {
        K.text(ctx, "♥", 128 + h * 24, 40, { size: 24, color: h < s.lives ? C.red : "#D9D4C7" });
      }
      // entry track
      K.line(ctx, 0, ENTRY_Y - 6, SWITCH_X, ENTRY_Y - 6, { seed: 1810, width: 2.2 });
      K.line(ctx, 0, ENTRY_Y + 6, SWITCH_X, ENTRY_Y + 6, { seed: 1811, width: 2.2 });
      for (var sx = 6; sx < SWITCH_X; sx += 18) K.line(ctx, sx, ENTRY_Y - 10, sx, ENTRY_Y + 10, { seed: 1820 + sx, width: 1.4, color: C.pencil, passes: 1 });
      // routes and destinations: coloured box with a black symbol, like the trains
      for (var i = 0; i < DEST_Y.length; i++) {
        var pts = [];
        for (var p = 0; p <= 1.001; p += 0.2) { var q = routePoint(i, p); pts.push([q.x, q.y]); }
        if (i === s.sel) K.path(ctx, pts, { seed: 1830 + i * 7, width: 12, color: "rgba(255,210,31,0.75)", wobble: 0.5, passes: 1 });
        K.path(ctx, pts, { seed: 1840 + i * 7 + boil, width: 2.6 });
        var d = s.dest[i];
        K.rect(ctx, DEST_X, DEST_Y[i] - 30, 58, 60, { fill: d.color.c, seed: 1860 + i + boil, width: i === s.sel ? 4.5 : 2.6 });
        drawSymbol(ctx, d.symbol, C.ink, DEST_X + 29, DEST_Y[i], 13, 1870 + i * 3 + boil);
      }
      K.circle(ctx, SWITCH_X, ENTRY_Y, 8, 8, { fill: C.red, seed: 1880 + boil });
      // trains: whole train in its colour, black symbol on the side
      s.trains.forEach(function (tr, k) {
        var x, y;
        if (!tr.passed) { x = tr.x; y = ENTRY_Y; }
        else { var rp = routePoint(tr.route, Math.min(1, tr.prog)); x = rp.x; y = rp.y; }
        K.rect(ctx, x - 40, y - 26, 52, 32, { fill: tr.color.c, seed: 1900 + k * 11 + boil, width: 2.6 });
        K.rect(ctx, x + 12, y - 16, 16, 22, { fill: tr.color.c, seed: 1910 + k * 11 + boil, width: 2.4 });
        K.rect(ctx, x + 15, y - 12, 9, 8, { fill: C.white, seed: 1915 + k, width: 1.6, overshoot: 0.5 });
        K.circle(ctx, x - 28, y + 8, 5, 5, { fill: C.paper, seed: 1920 + k, width: 2 });
        K.circle(ctx, x + 2, y + 8, 5, 5, { fill: C.paper, seed: 1921 + k, width: 2 });
        drawSymbol(ctx, tr.symbol, C.ink, x - 14, y - 10, 9, 1930 + k * 5 + boil);
        if (tr.passed && !tr.ok) K.text(ctx, "✗", x - 14, y - 40, { size: 26, color: C.red });
      });
      K.text(ctx, s.done + " / " + TRAINS, 252, 24, { size: 20 });
      if (s.storm > 0) K.text(ctx, "Störung! Gleise neu belegt", 190, 112, { size: 26, title: true, bold: true, color: C.red, rotate: -0.05 });
      if (s.oops > 0) K.text(ctx, "Falsches Gleis!", 120, 252, { size: 24, title: true, bold: true, color: C.red, rotate: 0.05 });
    },
    hud: function (s) { return "Zug " + Math.min(s.done + 1, TRAINS) + " von " + TRAINS + " · Fehler übrig: " + s.lives; }
  });
})();
