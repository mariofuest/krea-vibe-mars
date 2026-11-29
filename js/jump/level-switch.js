// Level "Weichen stellen" (Stellwerksstörung): trains arrive with a colour + symbol sign.
// Tap the destination track with exactly that colour AND symbol before the train reaches the switch.
// Twice during the level the tracks get re-assigned ("Störung!"). 8 trains, faster and faster.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var TRAINS = 8, SWITCH_X = 150, ENTRY_Y = 190, SPAWN_X = -40, DEST_X = 300;
  var DEST_Y = [62, 146, 234, 318];
  var COLORS = [{ id: "red", c: C.red }, { id: "teal", c: C.teal }, { id: "yellow", c: C.yellow }];
  var SYMBOLS = ["circle", "triangle", "square"];

  function between(r, a, b) { return a + r() * (b - a); }

  function pickDestinations(rand) {
    var all = [];
    COLORS.forEach(function (col) { SYMBOLS.forEach(function (sym) { all.push({ color: col, symbol: sym }); }); });
    for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = all[i]; all[i] = all[j]; all[j] = t; }
    // make sure there are look-alikes: at least two share a colour or a symbol
    var d = all.slice(0, 4);
    return d;
  }

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function newTrain(s) {
    var target = s.dest[Math.floor(s.rand() * s.dest.length)];
    // avoid the same target three times in a row
    if (s.lastTargets.length >= 2 && s.lastTargets[0] === target && s.lastTargets[1] === target) {
      target = s.dest[(s.dest.indexOf(target) + 1) % s.dest.length];
    }
    s.lastTargets.unshift(target); s.lastTargets.length = Math.min(2, s.lastTargets.length);
    s.trains.push({ x: SPAWN_X, color: target.color, symbol: target.symbol, passed: false, route: -1, prog: 0, speed: 170 + s.spawned * 14 });
    s.spawned++;
  }

  function drawSymbol(ctx, sym, color, x, y, r, seed) {
    if (sym === "circle") K.circle(ctx, x, y, r, r, { fill: color, seed: seed, width: 2.2 });
    else if (sym === "square") K.rect(ctx, x - r, y - r, r * 2, r * 2, { fill: color, seed: seed, width: 2.2, overshoot: 1.5 });
    else {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fill();
      K.path(ctx, [[x, y - r - 1], [x + r + 1, y + r * 0.8], [x - r - 1, y + r * 0.8], [x, y - r - 1]], { seed: seed, width: 2.2, wobble: 0.6 });
    }
  }

  // point on the route from the switch to destination i, p in 0..1
  function routePoint(i, p) {
    var y = DEST_Y[i];
    var x = SWITCH_X + (DEST_X - SWITCH_X) * p;
    var e = p * p * (3 - 2 * p);   // smooth bend
    return { x: x, y: ENTRY_Y + (y - ENTRY_Y) * e };
  }

  J.register("switch", {
    name: "Weichen stellen",
    fixedTime: true,   // everyone needs the same time: no best time, just "geschafft"
    hint: "Tippe auf das Gleis mit gleicher Farbe UND gleichem Symbol wie der Zug. Schnell!",
    create: function (rand) {
      var s = { rand: rand, dest: pickDestinations(rand), sel: Math.floor(rand() * 4), trains: [], spawned: 0,
        routed: 0, lastTargets: [], storm: 0, reshuffles: 0 };
      newTrain(s);
      return s;
    },
    update: function (s, dt, tap) {
      if (s.storm > 0) s.storm -= dt;
      if (tap) {
        if (tap.y != null) {
          var best = 0;
          for (var i = 1; i < DEST_Y.length; i++) if (Math.abs(DEST_Y[i] - tap.y) < Math.abs(DEST_Y[best] - tap.y)) best = i;
          s.sel = best;
        } else {
          s.sel = (s.sel + 1) % DEST_Y.length;   // keyboard: cycle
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
            if (d.color !== tr.color || d.symbol !== tr.symbol) {
              return { fail: "Falsches Gleis! Der Zug wollte woanders hin." };
            }
            s.routed++;
            if (s.routed >= TRAINS) return { win: true };
            // re-assign the tracks twice: after train 3 and 6
            if (s.routed === 3 || s.routed === 6) {
              s.dest = shuffle(s.dest, s.rand);
              s.storm = 0.9;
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
      // signal box doodle
      K.rect(ctx, 14, 26, 88, 60, { fill: C.white, seed: 1800 + boil, width: 2.4 });
      K.rect(ctx, 26, 38, 30, 22, { fill: C.tealWash, seed: 1801, width: 1.8 });
      K.text(ctx, "Stellwerk", 58, 74, { size: 15 });
      // entry track
      K.line(ctx, 0, ENTRY_Y - 6, SWITCH_X, ENTRY_Y - 6, { seed: 1810, width: 2.2 });
      K.line(ctx, 0, ENTRY_Y + 6, SWITCH_X, ENTRY_Y + 6, { seed: 1811, width: 2.2 });
      for (var sx = 6; sx < SWITCH_X; sx += 18) K.line(ctx, sx, ENTRY_Y - 10, sx, ENTRY_Y + 10, { seed: 1820 + sx, width: 1.4, color: C.pencil, passes: 1 });
      // routes and destinations
      for (var i = 0; i < DEST_Y.length; i++) {
        var pts = [];
        for (var p = 0; p <= 1.001; p += 0.2) { var q = routePoint(i, p); pts.push([q.x, q.y]); }
        if (i === s.sel) K.path(ctx, pts, { seed: 1830 + i * 7, width: 12, color: "rgba(255,210,31,0.75)", wobble: 0.5, passes: 1 });
        K.path(ctx, pts, { seed: 1840 + i * 7 + boil, width: 2.6 });
        var d = s.dest[i];
        K.rect(ctx, DEST_X, DEST_Y[i] - 28, 52, 56, { fill: i === s.sel ? "#FFF6C7" : C.white, seed: 1860 + i + boil, width: 2.6 });
        drawSymbol(ctx, d.symbol, d.color.c, DEST_X + 26, DEST_Y[i], 15, 1870 + i * 3 + boil);
      }
      // switch lever
      K.circle(ctx, SWITCH_X, ENTRY_Y, 8, 8, { fill: C.red, seed: 1880 + boil });
      // trains
      s.trains.forEach(function (tr, k) {
        var x, y;
        if (!tr.passed) { x = tr.x; y = ENTRY_Y; }
        else { var rp = routePoint(tr.route, Math.min(1, tr.prog)); x = rp.x; y = rp.y; }
        K.rect(ctx, x - 34, y - 24, 46, 30, { fill: C.white, seed: 1900 + k * 11 + boil, width: 2.6 });
        K.rect(ctx, x + 12, y - 14, 14, 20, { fill: C.white, seed: 1910 + k * 11 + boil, width: 2.4 });
        K.circle(ctx, x - 22, y + 8, 5, 5, { fill: C.paper, seed: 1920 + k, width: 2 });
        K.circle(ctx, x + 4, y + 8, 5, 5, { fill: C.paper, seed: 1921 + k, width: 2 });
        // the sign on the train
        drawSymbol(ctx, tr.symbol, tr.color.c, x - 11, y - 9, 10, 1930 + k * 5 + boil);
      });
      // progress
      K.text(ctx, s.routed + " / " + TRAINS, 300, 22, { size: 20 });
      if (s.storm > 0) K.text(ctx, "Störung! Gleise neu belegt", 190, 112, { size: 26, title: true, bold: true, color: C.red, rotate: -0.05 });
    },
    hud: function (s) { return "Züge richtig geleitet: " + s.routed + " von " + TRAINS; }
  });
})();
