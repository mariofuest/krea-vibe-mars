// Level "Personal verteilen" (Personal fehlt): a small game of chance and planning.
//
// Three trains leave one after another (4.5 s, 7 s, 9.5 s). Each needs one driver (red cap, "Lok")
// and one conductor (teal cap, "Zub"). Eight staff stand on the platforms, each with a punctuality
// chance (90 / 70 / 50 / 30 %). Tap someone: they walk to the earliest train that still needs their
// role. Only when they start walking does the dice decide: on time, or 3 s late.
// Walking across tracks takes longer; two people crossing in opposite directions bump ("Rumms!").
// Strategy: reliable people for the early train, unreliable ones for the late train (more slack),
// send a backup when someone turns out late. Win = all trains leave staffed.
// Score = number of taps (6 is perfect), fewer is better.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var ROW_Y = [118, 228, 338];           // feet line of each platform row
  var DEPART = [4.5, 7, 9.5];
  var DELAY = 3, ROLL = 0.7, AISLE_X = 178, DOOR_X = 236;
  var RELS = [0.9, 0.7, 0.5, 0.3];
  var ROLE = { L: { name: "Lok", color: C.red }, Z: { name: "Zub", color: C.teal } };

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function walkTime(fromRow, toRow) { return 1.0 + 0.75 * Math.abs(fromRow - toRow); }

  J.register("staff", {
    name: "Personal verteilen",
    scoreKey: "taps",                       // best = fewest taps (see js/practice.js)
    scoreLabel: function (v) { return "Bestwert " + v + " Tipps"; },
    hint: "Tippe Personal an: Es geht zum nächsten Zug, der es braucht. % = Pünktlichkeit. Jeder Zug braucht Lok (rot) + Zub (türkis). Wenige Tipps = Ruhm!",
    create: function (rand) {
      var trainRows = shuffle([0, 1, 2], rand);
      var trains = DEPART.map(function (d, i) { return { idx: i, row: trainRows[i], dep: d, gone: false, crew: { L: [], Z: [] } }; });
      // 4 drivers + 4 conductors, each role gets every punctuality once; max 3 per row
      var people = [];
      ["L", "Z"].forEach(function (role) {
        shuffle(RELS, rand).forEach(function (rel) { people.push({ role: role, rel: rel }); });
      });
      people = shuffle(people, rand);
      var rowsFill = [0, 0, 0];
      var rowOrder = shuffle([0, 1, 2, 0, 1, 2, 0, 1, 2], rand);
      people.forEach(function (p, k) {
        var row = rowOrder.find(function (r) { return rowsFill[r] < 3; });
        rowOrder.splice(rowOrder.indexOf(row), 1);
        p.row = row; p.slot = rowsFill[row]++;
        p.hx = 34 + p.slot * 50; p.x = p.hx; p.y = ROW_Y[row];
        p.state = "idle"; p.id = k;
      });
      return { rand: rand, trains: trains, people: people, taps: 0, msg: "", msgT: 0, bumps: [] };
    },
    score: function (s) { return { taps: s.taps }; },
    winText: function (s) {
      return "Alle Züge besetzt mit " + s.taps + " Tipps" + (s.taps <= 6 ? ". Perfekte Disposition!" : ". Schaffst du es mit weniger?");
    },
    update: function (s, dt, tap, t) {
      if (s.msgT > 0) s.msgT -= dt;
      s.bumps.forEach(function (b) { b.life -= dt; });
      s.bumps = s.bumps.filter(function (b) { return b.life > 0; });

      if (tap) {
        var pick = null;
        if (tap.x != null) {
          var bestD = 34;
          s.people.forEach(function (p) {
            if (p.state !== "idle") return;
            var d = Math.hypot(p.x - tap.x, (p.y - 22) - tap.y);
            if (d < bestD) { bestD = d; pick = p; }
          });
        } else {
          // keyboard: most punctual free person of a role that is needed next
          var need = nextNeed(s, t);
          if (need) s.people.forEach(function (p) { if (p.state === "idle" && p.role === need && (!pick || p.rel > pick.rel)) pick = p; });
        }
        if (pick) assign(s, pick, t);
      }

      // walking, dice reveal and arrival
      s.people.forEach(function (p) {
        if (p.state !== "walk") return;
        if (p.late === null && t >= p.revealAt) {
          p.late = p.lateRoll;
          if (p.late) p.pause = DELAY;          // stands still for a while (missed connection)
        }
        if (p.pause > 0) p.pause -= dt; else p.walked += dt;
        p.eta = t + Math.max(0, p.pause) + Math.max(0, p.walkDur - p.walked);
        var f = Math.min(1, p.walked / p.walkDur);
        var tr = s.trains[p.target];
        // path: to the aisle, across the tracks, to the door
        var y0 = ROW_Y[p.row], y1 = ROW_Y[tr.row];
        if (f < 0.3) { p.x = p.hx + (AISLE_X - p.hx) * (f / 0.3); p.y = y0; }
        else if (f < 0.75) { p.x = AISLE_X; p.y = y0 + (y1 - y0) * ((f - 0.3) / 0.45); }
        else { p.x = AISLE_X + (DOOR_X - AISLE_X) * ((f - 0.75) / 0.25); p.y = y1; }
        if (p.walked >= p.walkDur) { p.state = "arrived"; }
      });

      // departures
      for (var i = 0; i < s.trains.length; i++) {
        var tr = s.trains[i];
        if (tr.gone || t < tr.dep) continue;
        var hasL = tr.crew.L.some(function (p) { return p.state === "arrived"; });
        var hasZ = tr.crew.Z.some(function (p) { return p.state === "arrived"; });
        if (!hasL || !hasZ) {
          var missing = !hasL && !hasZ ? "Lok und Zub fehlen" : (!hasL ? "die Lok fehlt" : "die Zub fehlt");
          return { fail: "Zug " + (i + 1) + " fällt aus: " + missing + ". Personal fehlt, wirklich." };
        }
        tr.gone = true;
        tr.goneAt = t;
        s.msg = "Zug " + (i + 1) + " fährt pünktlich ab!"; s.msgT = 1.2;
        // leftover helpers of that train go home
        ["L", "Z"].forEach(function (r) { tr.crew[r].forEach(function (p) { if (p.state === "walk") p.state = "wasted"; }); });
      }
      if (s.trains.every(function (tr) { return tr.gone; })) return { win: true };

      function nextNeed(s2, now) {
        for (var k = 0; k < s2.trains.length; k++) {
          var tt = s2.trains[k];
          if (tt.gone) continue;
          if (!secured(tt, "L")) return "L";
          if (!secured(tt, "Z")) return "Z";
        }
        return null;
      }
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 5) * 29;
      K.paper(ctx, S, S, 0);
      // platforms and tracks
      ROW_Y.forEach(function (y, r) {
        K.line(ctx, 0, y + 2, S, y + 2, { seed: 2000 + r, width: 2.6 });
        K.line(ctx, AISLE_X - 14, y - 90, AISLE_X - 14, y + 2, { seed: 2010 + r, width: 1.2, color: C.pencil, passes: 1 });
      });
      K.text(ctx, "Lok = rote Mütze · Zub = türkise Mütze", 180, 14, { size: 15, color: C.pencil });
      // trains
      s.trains.forEach(function (tr, i) {
        var y = ROW_Y[tr.row];
        var shift = tr.gone ? Math.min(220, (t - tr.goneAt) * 260) : 0;
        K.car(ctx, 222 + shift, y - 58, 130, 48, { seed: 2100 + i * 30 + boil, door: 10, doorW: 22, doorOpen: !tr.gone });
        if (!tr.gone) {
          var left = Math.max(0, tr.dep - t);
          K.text(ctx, "Zug " + (i + 1) + " · ab in " + left.toFixed(1) + " s", 290, y - 84, { size: 16, color: left < 2 ? C.red : C.ink });
          // crew slots
          ["L", "Z"].forEach(function (role, k) {
            var arrived = tr.crew[role].some(function (p) { return p.state === "arrived"; });
            var coming = secured(tr, role);
            var fill = arrived ? ROLE[role].color : (coming ? "#FFF6C7" : C.white);
            K.circle(ctx, 300 + k * 30, y - 30, 11, 11, { fill: fill, seed: 2200 + i * 4 + k + boil, width: 2.2 });
            K.text(ctx, role, 300 + k * 30, y - 29, { size: 13, color: arrived ? C.white : C.ink });
          });
        } else if (shift < 220) {
          K.text(ctx, "✓", 250 + shift, y - 70, { size: 26, color: C.tealDark });
        }
      });
      // people
      s.people.forEach(function (p) {
        if (p.state === "wasted" || (p.state === "arrived")) return;
        var look = { hat: "cap", hatColor: ROLE[p.role].color };
        BB.sketch.stickman(ctx, p.x, p.y, { pose: p.state === "walk" ? "run" : "stand", t: t + p.id, seed: 2300 + p.id * 17 + boil, look: look });
        if (p.state === "idle") {
          K.text(ctx, Math.round(p.rel * 100) + "%", p.x, p.y + 14, { size: 15, color: p.rel >= 0.7 ? C.tealDark : (p.rel >= 0.5 ? C.ink : C.red) });
        } else if (p.state === "walk") {
          var label = p.late === null ? "?" : (p.late ? (p.pause > 0 ? "verspätet " + p.pause.toFixed(1) + " s" : "weiter!") : "✓");
          K.text(ctx, label, p.x, p.y - 60, { size: p.late ? 17 : 22, color: p.late === null ? C.ink : (p.late ? C.red : C.tealDark) });
        }
      });
      s.bumps.forEach(function (b) { K.text(ctx, "Rumms!", b.x, b.y, { size: 22, title: true, bold: true, color: C.red, rotate: -0.1 }); });
      if (s.msgT > 0) K.text(ctx, s.msg, 180, 40, { size: 24, title: true, bold: true, color: C.tealDark });
    },
    hud: function (s) { return "Tipps: " + s.taps + " (perfekt: 6)"; }
  });

  // a role slot is "secured" when someone is on the way who will (probably) make it in time
  function secured(tr, role) {
    return tr.crew[role].some(function (p) {
      if (p.state === "arrived") return true;
      if (p.state !== "walk") return false;
      if (p.late === null) return true;                 // dice still rolling: assume yes
      return p.eta <= tr.dep + 0.001;
    });
  }

  function assign(s, p, t) {
    var target = null;
    for (var i = 0; i < s.trains.length; i++) {
      var tr = s.trains[i];
      if (!tr.gone && !secured(tr, p.role)) { target = tr; break; }
    }
    if (!target) { s.msg = "Alle Züge haben schon " + ROLE[p.role].name + "!"; s.msgT = 1; return; }
    s.taps++;
    p.state = "walk";
    p.target = target.idx;
    p.t0 = t;
    p.walkDur = walkTime(p.row, target.row);
    p.walked = 0;
    p.pause = 0;
    p.eta = t + p.walkDur;
    p.lateRoll = s.rand() > p.rel;          // decided now, shown after a short dice roll
    p.late = null;
    p.revealAt = t + ROLL;
    target.crew[p.role].push(p);
    // crossing paths: someone walking the other way over the same tracks right now -> bump
    var dir = Math.sign(target.row - p.row);
    if (dir !== 0) {
      s.people.forEach(function (o) {
        if (o === p || o.state !== "walk") return;
        var otr = s.trains[o.target];
        var odir = Math.sign(otr.row - o.row);
        if (odir === -dir && t - o.t0 < 1.2) {
          var lo = Math.max(Math.min(p.row, target.row), Math.min(o.row, otr.row));
          var hi = Math.min(Math.max(p.row, target.row), Math.max(o.row, otr.row));
          if (lo < hi) {
            p.walkDur += 0.6; o.walkDur += 0.6;
            s.bumps.push({ x: AISLE_X + 20, y: (ROW_Y[lo] + ROW_Y[hi]) / 2 - 30, life: 0.9 });
          }
        }
      });
    }
  }
})();
