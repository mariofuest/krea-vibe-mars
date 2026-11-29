// Level "Rollkoffer-Slalom": survive 9 s on a crowded platform.
// Small suitcase = jump. Suitcase tower = double jump (tap again in the air).
// Low-hanging sign = stay on the ground (don't jump!).

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S, G = U.GROUND;
  var TIME = 9, SCROLL = 210, PX = 80;
  var COLORS = [C.red, C.teal, C.yellow, C.purple];

  function between(r, a, b) { return a + r() * (b - a); }

  // Seconds needed between two obstacles reaching the player (so every sequence is fair)
  function gapNeeded(prev, next) {
    if (prev === "tower") return 1.3;                 // double jump takes long
    if (next === "tower") return 1.4;                 // need to be back on the ground to start it
    if (prev === "sign" || next === "sign") return 1.05;
    return 0.75;
  }

  // obstacle: { kind, x, w, h, top, speed, color }. Planned by arrival time at the player,
  // so fast-rolling suitcases never catch up with a sign.
  function spawn(s, t) {
    var r = s.rand(), o;
    var last = s.lastKind;
    if (s.pending) {
      o = s.pending;                     // planned earlier, waited for enough space
    } else if (r < 0.45 || s.spawned < 1) {
      o = { kind: "case", w: 30, h: 34, speed: SCROLL + between(s.rand, 60, 140) };
    } else if (r < 0.72 && last !== "tower") {
      o = { kind: "tower", w: 34, h: 132, speed: SCROLL + 40 };   // higher than a single jump (120)
    } else if (last !== "sign") {
      o = { kind: "sign", w: 70, h: 34, top: G - 92, speed: SCROLL };   // hangs above head height
    } else {
      o = { kind: "case", w: 30, h: 34, speed: SCROLL + between(s.rand, 60, 140) };
    }
    var arrival = t + (S + 20 - PX) / o.speed;
    var earliest = s.lastArrival + (last ? gapNeeded(last, o.kind) : 0);
    if (arrival < earliest) {
      // slow it down so it arrives in time; if that's not enough, try again a moment later
      var slower = (S + 20 - PX) / (earliest - t);
      if (slower < SCROLL) { s.pending = o; s.next = 0.05; return; }
      o.speed = slower;
      arrival = earliest;
    }
    s.pending = null;
    o.x = S + 20;
    o.color = COLORS[Math.floor(s.rand() * COLORS.length)];
    o.seed = Math.floor(s.rand() * 1000);
    s.obs.push(o);
    s.lastKind = o.kind;
    s.lastArrival = arrival;
    s.spawned++;
    s.next = between(s.rand, 0.55, 0.95);
  }

  function box(o) {
    if (o.kind === "sign") return { x: o.x + 4, y: o.top, w: o.w - 8, h: o.h };
    return { x: o.x + 4, y: G - o.h + 4, w: o.w - 8, h: o.h - 4 };
  }

  J.register("suitcase", {
    name: "Rollkoffer-Slalom",
    fixedTime: true,   // everyone needs the same time: no best time, just "geschafft"
    hint: "Tippen = Springen, in der Luft nochmal = Doppelsprung. Unter Schildern: NICHT springen!",
    create: function (rand) {
      return { rand: rand, p: U.makePlayer(PX), scroll: 0, obs: [], next: 0.7, spawned: 0, lastKind: null, lastArrival: 0 };
    },
    update: function (s, dt, tap, t) {
      if (tap) U.jumpPlayer(s.p, true);
      U.stepPlayer(s.p, dt);
      s.scroll += SCROLL * dt;
      s.next -= dt;
      if (s.next <= 0 && t < TIME - 1.6) spawn(s, t);
      var pb = U.playerBox(s.p);
      for (var k = s.obs.length - 1; k >= 0; k--) {
        var o = s.obs[k];
        o.x -= o.speed * dt;
        if (o.x < -90) { s.obs.splice(k, 1); continue; }
        if (U.overlap(pb, box(o))) {
          if (o.kind === "sign") return { fail: "Bong! Schild an den Kopf. Unten bleiben!" };
          if (o.kind === "tower") return { fail: "Kofferturm! Doppelsprung: in der Luft nochmal tippen." };
          return { fail: "Autsch, Koffer am Schienbein." };
        }
      }
      if (t >= TIME) return { win: true };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 53;
      K.paper(ctx, S, S, s.scroll * 0.5);
      // pillars of the station hall in the back
      for (var i = 0; i < 4; i++) {
        var px = ((i * 140 - s.scroll * 0.4) % 560 + 560) % 560 - 60;
        K.rect(ctx, px, 40, 22, G - 40, { fill: "#EFEAE0", seed: 200 + i, width: 2, hatch: "rgba(139,133,122,0.25)" });
      }
      K.text(ctx, "Gleis 7 → 12", 250, 34, { size: 22, color: C.pencil, rotate: -0.04 });
      s.obs.forEach(function (o) {
        if (o.kind === "case") {
          K.suitcase(ctx, o.x, G, o.w, o.h, o.color, o.seed + boil);
        } else if (o.kind === "tower") {
          K.suitcase(ctx, o.x, G, o.w, 46, o.color, o.seed + boil);
          K.suitcase(ctx, o.x + 2, G - 46, o.w - 4, 44, C.teal, o.seed + 7 + boil);
          K.suitcase(ctx, o.x + 4, G - 90, o.w - 8, 42, C.yellow, o.seed + 9 + boil);
        } else {
          K.line(ctx, o.x + 12, 0, o.x + 12, o.top, { seed: o.seed + 1, width: 2 });
          K.line(ctx, o.x + o.w - 12, 0, o.x + o.w - 12, o.top, { seed: o.seed + 2, width: 2 });
          K.rect(ctx, o.x, o.top, o.w, o.h, { fill: C.yellow, seed: o.seed + boil, width: 2.6 });
          K.text(ctx, "Gleis 12", o.x + o.w / 2, o.top + o.h / 2 + 1, { size: 17 });
        }
      });
      U.drawPlayer(ctx, s.p, t);
      K.ground(ctx, 0, S, G, s.scroll, 31);
    },
    hud: function (s, t) { return "Noch " + Math.max(0, TIME - t).toFixed(1) + " s"; }
  });
})();
