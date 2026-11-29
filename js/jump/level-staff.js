// Level "Personal verteilen" (Personal fehlt): a small game of chance and planning.
//
// Three trains leave one after another. Each needs one driver ("Lok", red cap) and one conductor
// ("Zub", teal cap). Eight staff cards: each has a punctuality chance (pie + %) and a walking
// distance (1–3 footprints). Tap a person, then a train: that's one "Auftrag" (order).
// The dice only rolls when they set off: on time, or 4 s late.
// While a person is selected, every train shows a preview:
//   "sicher"   = arrives in time even if late,
//   "70 %"     = only in time if punctual (the punctuality is the chance),
//   "zu spät"  = can't make it.
// One person goes off shift soon ("Feierabend") and disappear if not used.
// When everything is secured, time runs faster. Score = orders (6 is perfect).

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var DEPART = [10, 15, 20];     // generous: each order needs two taps, and fast-forward skips the waiting
  var DELAY = 4, ROLL = 0.8;     // a late person is 4 s late: early trains mostly can only be "risky"
  var RELS = [0.9, 0.7, 0.5, 0.3];
  var ROLE = { L: { name: "Lok", color: C.red }, Z: { name: "Zub", color: C.teal } };
  var ROW_Y = [26, 92, 158], ROW_H = 58;          // train rows (top)
  var CARD_W = 82, CARD_H = 64, GRID_X = 8, GRID_Y = 226, GAP = 6;   // staff cards (bottom)

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function walkTime(p) { return 0.6 + p.dist * 0.8; }   // 1.4 / 2.2 / 3.0 s

  // what would happen if person p went to train tr now?
  function preview(s, p, tr) {
    if (tr.gone) return null;
    var left = tr.dep - s.clock - ROLL;
    var w = walkTime(p);
    if (w + DELAY <= left) return { kind: "safe", text: "sicher" };
    if (w <= left) return { kind: "risk", text: Math.round(p.rel * 100) + " %" };
    return { kind: "late", text: "zu spät" };
  }

  function secured(tr, role) {
    return tr.crew[role].some(function (p) {
      if (p.state === "arrived") return true;
      if (p.state !== "walk") return false;
      if (p.late === null) return true;             // dice still rolling
      return p.eta <= tr.dep + 0.001;
    });
  }

  function cardRect(i) {
    var col = i % 4, row = Math.floor(i / 4);
    return { x: GRID_X + col * (CARD_W + GAP), y: GRID_Y + row * (CARD_H + GAP), w: CARD_W, h: CARD_H };
  }

  function send(s, p, tr) {
    s.taps++;
    p.state = "walk";
    p.target = tr.idx;
    p.t0 = s.clock;
    p.walkDur = walkTime(p);
    p.walked = 0;
    p.pause = 0;
    p.lateRoll = s.rand() > p.rel;
    p.late = null;
    p.revealAt = s.clock + ROLL;
    p.eta = s.clock + p.walkDur;
    tr.crew[p.role].push(p);
    s.sel = null;
  }

  J.register("staff", {
    name: "Personal verteilen",
    scoreKey: "taps",
    scoreLabel: function (v) { return "Bestwert " + v + " Aufträge"; },
    hint: "Tippe eine Person, dann einen Zug. Jeder Zug braucht Lok (rot) + Zub (türkis). Die Vorschau zeigt, wie sicher das klappt.",
    create: function (rand) {
      var trains = DEPART.map(function (d, i) { return { idx: i, dep: d, gone: false, crew: { L: [], Z: [] } }; });
      var people = [];
      ["L", "Z"].forEach(function (role) {
        var dists = shuffle([1, 1, 2, 3], rand);
        shuffle(RELS, rand).forEach(function (rel, k) { people.push({ role: role, rel: rel, dist: dists[k] }); });
      });
      people = shuffle(people, rand);
      // one person goes off shift soon: use them early or lose them (never the most punctual one)
      var cands = people.filter(function (p) { return p.rel < 0.9 && p.dist === 1; });
      if (!cands.length) cands = people.filter(function (p) { return p.rel < 0.9; });
      cands[Math.floor(rand() * cands.length)].offAt = 4 + rand() * 2;
      people.forEach(function (p, k) { p.id = k; p.state = "idle"; });
      return { rand: rand, clock: 0, trains: trains, people: people, taps: 0, sel: null, msg: "", msgT: 0, fast: false };
    },
    score: function (s) { return { taps: s.taps }; },
    winText: function (s) {
      var stars = s.taps <= 6 ? "★★★" : (s.taps === 7 ? "★★☆" : "★☆☆");
      return stars + "  Alle Züge besetzt mit " + s.taps + " Aufträgen" + (s.taps <= 6 ? ". Perfekte Disposition!" : ". Geht's mit weniger?");
    },
    update: function (s, dt, tap) {
      // fast-forward when nothing is left to decide
      s.fast = s.trains.every(function (tr) { return tr.gone || (secured(tr, "L") && secured(tr, "Z")); }) &&
        s.people.every(function (p) { return p.state !== "walk" || p.late !== null; });
      var step = dt * (s.fast ? 3 : 1);
      s.clock += step;
      if (s.msgT > 0) s.msgT -= dt;

      if (tap) {
        if (tap.x == null) {
          autoMove(s);
        } else {
          var hit = false;
          // a staff card?
          s.people.forEach(function (p, i) {
            var r = cardRect(i);
            if (p.state === "idle" && tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h) {
              s.sel = s.sel === p.id ? null : p.id;
              hit = true;
            }
          });
          // a train row?
          if (!hit && tap.y < ROW_Y[2] + ROW_H + 4) {
            for (var k = 0; k < 3; k++) {
              if (tap.y >= ROW_Y[k] - 4 && tap.y <= ROW_Y[k] + ROW_H + 4) {
                var tr = s.trains[k];
                if (s.sel === null) { s.msg = "Erst eine Person antippen, dann den Zug."; s.msgT = 1.4; }
                else if (tr.gone) { s.msg = "Der ist schon weg."; s.msgT = 1; }
                else send(s, s.people[s.sel], tr);
              }
            }
          }
        }
      }

      s.people.forEach(function (p) {
        // off shift
        if (p.state === "idle" && p.offAt != null && s.clock >= p.offAt) {
          p.state = "off";
          if (s.sel === p.id) s.sel = null;
          s.msg = "Feierabend! " + ROLE[p.role].name + " " + Math.round(p.rel * 100) + " % ist weg."; s.msgT = 1.4;
        }
        if (p.state !== "walk") return;
        if (p.late === null && s.clock >= p.revealAt) {
          p.late = p.lateRoll;
          if (p.late) p.pause = DELAY;
        }
        if (p.pause > 0) p.pause -= step; else p.walked += step;
        p.eta = s.clock + Math.max(0, p.pause) + Math.max(0, p.walkDur - p.walked);
        if (p.walked >= p.walkDur) p.state = "arrived";
      });

      for (var i = 0; i < s.trains.length; i++) {
        var t2 = s.trains[i];
        if (t2.gone || s.clock < t2.dep) continue;
        var hasL = t2.crew.L.some(function (p) { return p.state === "arrived"; });
        var hasZ = t2.crew.Z.some(function (p) { return p.state === "arrived"; });
        if (!hasL || !hasZ) {
          var missing = !hasL && !hasZ ? "Lok und Zub fehlen" : (!hasL ? "die Lok fehlt" : "die Zub fehlt");
          return { fail: "Zug " + (i + 1) + " fällt aus: " + missing + ". Personal fehlt, wirklich." };
        }
        t2.gone = true;
        t2.goneAt = s.clock;
        s.msg = "Zug " + (i + 1) + " fährt pünktlich ab!"; s.msgT = 1.2;
        ["L", "Z"].forEach(function (r) { t2.crew[r].forEach(function (p) { if (p.state === "walk") p.state = "wasted"; }); });
      }
      if (s.trains.every(function (tr) { return tr.gone; })) return { win: true };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 4) * 29;
      K.paper(ctx, S, S, 0);
      var sel = s.sel !== null ? s.people[s.sel] : null;

      // ---- trains ----
      s.trains.forEach(function (tr, i) {
        var y = ROW_Y[i];
        var pv = sel ? preview(s, sel, tr) : null;
        var fill = tr.gone ? "#EFEAE0" : (pv ? (pv.kind === "safe" ? "#DDF3E6" : (pv.kind === "risk" ? "#FFF6C7" : "#FBE0DD")) : C.white);
        K.rect(ctx, 6, y, 348, ROW_H, { fill: fill, seed: 3000 + i * 7 + boil, width: 2.2 });
        // little locomotive
        K.rect(ctx, 14, y + 12, 34, 22, { fill: tr.gone ? "#D9D4C7" : C.white, seed: 3010 + i, width: 2, overshoot: 1 });
        K.rect(ctx, 40, y + 6, 12, 28, { fill: tr.gone ? "#D9D4C7" : C.white, seed: 3011 + i, width: 2, overshoot: 1 });
        K.circle(ctx, 22, y + 38, 4, 4, { fill: C.paper, seed: 3012 + i, width: 1.6 });
        K.circle(ctx, 44, y + 38, 4, 4, { fill: C.paper, seed: 3013 + i, width: 1.6 });
        K.text(ctx, "Zug " + (i + 1), 60, y + 16, { size: 17, align: "left" });
        if (tr.gone) {
          K.text(ctx, "✓ abgefahren", 60, y + 38, { size: 16, align: "left", color: C.tealDark });
        } else {
          var left = Math.max(0, tr.dep - s.clock);
          K.text(ctx, "ab in " + left.toFixed(1) + " s", 60, y + 38, { size: 16, align: "left", color: left < 2.5 ? C.red : C.ink });
        }
        // timeline: from now (x=140) to departure (x=250); arrivals as markers
        var tx0 = 140, tx1 = 250;
        if (!tr.gone) {
          K.line(ctx, tx0, y + 44, tx1 + 16, y + 44, { seed: 3020 + i, width: 1.6, color: C.pencil, passes: 1 });
          K.line(ctx, tx1, y + 36, tx1, y + 52, { seed: 3021 + i, width: 2.4, color: C.red });
          var span = Math.max(0.5, tr.dep - s.clock);
          ["L", "Z"].forEach(function (role) {
            tr.crew[role].forEach(function (p) {
              if (p.state === "arrived" || p.state === "wasted") return;
              var x = tx0 + Math.min(1.15, (p.eta - s.clock) / span) * (tx1 - tx0);
              var late = p.late && p.eta > tr.dep;
              K.circle(ctx, x, y + 44, 5, 5, { fill: p.late === null ? C.white : (late ? C.red : ROLE[role].color), seed: 3030 + p.id, width: 1.6 });
            });
          });
        }
        // seats
        ["L", "Z"].forEach(function (role, k) {
          var arrived = tr.crew[role].some(function (p) { return p.state === "arrived"; });
          var coming = !arrived && secured(tr, role);
          var cx = 162 + k * 34, cy = y + 18;
          K.circle(ctx, cx, cy, 13, 11, { fill: arrived ? ROLE[role].color : (coming ? "#FFF6C7" : C.white), seed: 3040 + i * 3 + k + boil, width: 2 });
          K.text(ctx, ROLE[role].name, cx, cy + 1, { size: 12, color: arrived ? C.white : C.ink });
        });
        // preview while a person is selected
        if (pv) {
          var col = pv.kind === "safe" ? C.green : (pv.kind === "risk" ? "#8A6D00" : C.red);
          var already = secured(tr, sel.role);
          K.text(ctx, already ? "hat schon" : pv.text, 306, y + 30, { size: pv.kind === "risk" ? 22 : 18, color: already ? C.pencil : col, bold: true });
        }
      });

      // ---- staff cards ----
      s.people.forEach(function (p, i) {
        var r = cardRect(i);
        if (p.state === "arrived" || p.state === "wasted") {
          K.rect(ctx, r.x, r.y, r.w, r.h, { fill: "#F3EFE6", seed: 3100 + i, width: 1.2, color: C.pencil });
          K.text(ctx, p.state === "arrived" ? "an Bord ✓" : "zu spät", r.x + r.w / 2, r.y + r.h / 2, { size: 14, color: C.pencil });
          return;
        }
        if (p.state === "off") {
          K.rect(ctx, r.x, r.y, r.w, r.h, { fill: "#F3EFE6", seed: 3100 + i, width: 1.2 });
          K.text(ctx, "Feierabend", r.x + r.w / 2, r.y + r.h / 2, { size: 15, color: C.pencil, rotate: -0.1 });
          return;
        }
        var isSel = s.sel === p.id;
        K.rect(ctx, r.x, r.y, r.w, r.h, { fill: isSel ? "#FFF6C7" : C.white, seed: 3110 + i + boil, width: isSel ? 4 : 2.2 });
        // head with role cap
        K.head(ctx, r.x + 18, r.y + 24, 11, { hat: "cap", hatColor: ROLE[p.role].color }, 3120 + i, true);
        K.text(ctx, ROLE[p.role].name, r.x + 18, r.y + 50, { size: 14 });
        if (p.state === "idle") {
          // punctuality as a pie
          var px = r.x + 56, py = r.y + 17;
          ctx.fillStyle = p.rel >= 0.7 ? C.green : (p.rel >= 0.5 ? C.yellow : C.red);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.rel); ctx.closePath(); ctx.fill();
          K.circle(ctx, px, py, 11, 11, { seed: 3130 + i, width: 1.6 });
          K.text(ctx, Math.round(p.rel * 100) + " %", px, r.y + 38, { size: 14 });
          // walking distance as footprints
          for (var f = 0; f < p.dist; f++) {
            ctx.fillStyle = C.ink;
            ctx.beginPath(); ctx.ellipse(r.x + 44 + f * 12, r.y + 52 + (f % 2) * 3, 2.6, 4.2, 0.3, 0, Math.PI * 2); ctx.fill();
          }
          if (p.offAt != null) {
            var off = Math.max(0, p.offAt - s.clock);
            K.rect(ctx, r.x + 6, r.y - 8, 70, 15, { fill: C.white, seed: 3150 + i, width: 1.4, overshoot: 0 });
            K.text(ctx, "geht in " + off.toFixed(0) + " s", r.x + 41, r.y, { size: 12, color: C.red });
          }
        } else if (p.state === "walk") {
          var lbl = p.late === null ? "?" : (p.late ? (p.pause > 0 ? "+" + p.pause.toFixed(1) + " s" : "läuft") : "✓");
          K.text(ctx, "→ Zug " + (p.target + 1), r.x + 58, r.y + 16, { size: 13 });
          K.text(ctx, lbl, r.x + 58, r.y + 36, { size: p.late === null ? 24 : 16, bold: true, color: p.late === null ? C.ink : (p.late ? C.red : C.tealDark) });
          var prog = Math.min(1, p.walked / p.walkDur);
          ctx.fillStyle = "#E2DCCD"; ctx.fillRect(r.x + 36, r.y + 52, 42, 6);
          ctx.fillStyle = C.teal; ctx.fillRect(r.x + 36, r.y + 52, 42 * prog, 6);
        }
      });

      if (s.fast) K.text(ctx, "⏩ alles gesichert", 290, 220, { size: 14, color: C.tealDark });
      if (s.msgT > 0) {
        K.rect(ctx, 30, 196, 300, 26, { fill: C.white, seed: 3200, width: 2 });
        K.text(ctx, s.msg, 180, 209, { size: 15, color: C.red });
      }
    },
    hud: function (s) { return "Aufträge: " + s.taps + " (perfekt: 6)"; }
  });

  // keyboard / accessibility: send the most sensible person to the most urgent open slot
  function autoMove(s) {
    for (var i = 0; i < s.trains.length; i++) {
      var tr = s.trains[i];
      if (tr.gone) continue;
      for (var r = 0; r < 2; r++) {
        var role = r ? "Z" : "L";
        if (secured(tr, role)) continue;
        var best = null;
        s.people.forEach(function (p) {
          if (p.state !== "idle" || p.role !== role) return;
          var pv = preview(s, p, tr);
          var rank = pv.kind === "safe" ? 2 - p.rel : (pv.kind === "risk" ? p.rel : -1);
          if (!best || rank > best.rank) best = { p: p, rank: rank };
        });
        if (best) { send(s, best.p, tr); return; }
      }
    }
  }

  BB.jump.staffPreview = preview;   // for automated checks
})();
