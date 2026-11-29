// Level "Toilette putzen": defend the train toilet for 10 s.
// Dirt splotches keep appearing and growing; tap them to wipe (big ones need two wipes).
// Flies buzz around and drop new dirt where they land: tap a fly to shoo it.
// If the stink meter fills up, you lose.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var TIME = 10, MAX_R = 30, WIPE = 15, STINK_MAX = 1;
  var AREA = { x: 24, y: 70, w: 312, h: 240 };   // where dirt can appear

  function between(r, a, b) { return a + r() * (b - a); }

  function addBlob(s, x, y) {
    s.blobs.push({ x: x, y: y, r: 8, grow: between(s.rand, 10, 15), seed: Math.floor(s.rand() * 1000) });
  }

  J.register("clean", {
    name: "Toilette putzen",
    fixedTime: true,   // everyone needs the same time: no best time, just "geschafft"
    hint: "Tippe auf Dreck zum Wegwischen, große Flecken zweimal. Fliegen antippen, bevor sie landen!",
    create: function (rand) {
      return { rand: rand, blobs: [], flies: [], next: 0.4, nextFly: 2.2, stink: 0, wipes: [], sponge: null };
    },
    update: function (s, dt, tap, t) {
      var ramp = Math.min(1, t / TIME);
      // new dirt, faster over time
      s.next -= dt;
      if (s.next <= 0) {
        addBlob(s, between(s.rand, AREA.x + 20, AREA.x + AREA.w - 20), between(s.rand, AREA.y + 20, AREA.y + AREA.h - 20));
        s.next = between(s.rand, 0.5, 0.7) - ramp * 0.2;
      }
      // flies: fly a wobbly path, then land and drop dirt
      s.nextFly -= dt;
      if (s.nextFly <= 0 && t < TIME - 1.5) {
        var fromLeft = s.rand() < 0.5;
        s.flies.push({
          x: fromLeft ? -10 : S + 10, y: between(s.rand, 90, 260), vx: (fromLeft ? 1 : -1) * between(s.rand, 70, 100),
          land: between(s.rand, 1.2, 1.8), age: 0, ph: s.rand() * 6
        });
        s.nextFly = between(s.rand, 1.2, 1.9);
      }
      for (var f = s.flies.length - 1; f >= 0; f--) {
        var fl = s.flies[f];
        fl.age += dt;
        fl.x += fl.vx * dt;
        fl.y += Math.sin(fl.age * 9 + fl.ph) * 80 * dt;
        if (fl.age >= fl.land) {
          addBlob(s, Math.max(AREA.x + 20, Math.min(AREA.x + AREA.w - 20, fl.x)), Math.max(AREA.y + 20, Math.min(AREA.y + AREA.h - 20, fl.y)));
          s.blobs[s.blobs.length - 1].r = 18;
          s.flies.splice(f, 1);
        }
      }
      // growing dirt makes it stink
      var dirt = 0;
      s.blobs.forEach(function (b) {
        b.r = Math.min(MAX_R, b.r + b.grow * dt);
        dirt += (b.r * b.r) / (MAX_R * MAX_R);
      });
      s.stink = Math.max(0, s.stink + (dirt * 0.16 - 0.08) * dt);
      // tap: shoo a fly or wipe the nearest blob
      if (tap && tap.x != null) {
        s.sponge = { x: tap.x, y: tap.y, life: 0.25 };
        var done = false;
        for (var k = 0; k < s.flies.length && !done; k++) {
          if (Math.hypot(s.flies[k].x - tap.x, s.flies[k].y - tap.y) < 30) { s.flies.splice(k, 1); done = true; }
        }
        if (!done) {
          var best = -1, bestD = 1e9;
          s.blobs.forEach(function (b, i) {
            var d = Math.hypot(b.x - tap.x, b.y - tap.y);
            if (d < b.r + 18 && d < bestD) { best = i; bestD = d; }
          });
          if (best >= 0) {
            var b = s.blobs[best];
            b.r -= WIPE;
            s.wipes.push({ x: b.x, y: b.y, life: 0.4 });
            if (b.r <= 6) s.blobs.splice(best, 1);
          }
        }
      }
      if (s.sponge) { s.sponge.life -= dt; if (s.sponge.life <= 0) s.sponge = null; }
      s.wipes.forEach(function (w) { w.life -= dt; });
      s.wipes = s.wipes.filter(function (w) { return w.life > 0; });
      if (s.stink >= STINK_MAX) return { fail: "Zu dreckig. Bitte benutzen Sie die Toilette im Nachbarwagen." };
      if (t >= TIME) return { win: true };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 37;
      K.paper(ctx, S, S, 0);
      // tiles on the wall
      for (var y = AREA.y; y < AREA.y + AREA.h; y += 40) {
        K.line(ctx, AREA.x, y, AREA.x + AREA.w, y, { seed: 1000 + y, width: 1.2, color: "rgba(139,133,122,0.45)", passes: 1 });
      }
      for (var x = AREA.x; x < AREA.x + AREA.w; x += 40) {
        K.line(ctx, x, AREA.y, x, AREA.y + AREA.h, { seed: 1100 + x, width: 1.2, color: "rgba(139,133,122,0.45)", passes: 1 });
      }
      K.rect(ctx, AREA.x, AREA.y, AREA.w, AREA.h, { seed: 1200 + boil, width: 3 });
      // toilet, sink and the famous sign
      K.rect(ctx, 150, 236, 70, 54, { fill: C.white, seed: 1300 + boil, width: 2.6 });
      K.circle(ctx, 185, 232, 44, 14, { fill: C.white, seed: 1310 + boil });
      K.rect(ctx, 160, 168, 50, 56, { fill: C.white, seed: 1320 + boil, width: 2.6 });
      K.rect(ctx, 50, 150, 64, 24, { fill: C.white, seed: 1330 + boil, width: 2.4 });
      K.line(ctx, 82, 150, 82, 136, { seed: 1340, width: 3 });
      K.rect(ctx, 248, 96, 72, 40, { fill: C.yellow, seed: 1350 + boil, width: 2.4 });
      K.text(ctx, "defekt?", 284, 117, { size: 19, rotate: 0.05 });
      // dirt
      s.blobs.forEach(function (b) {
        var g = Math.min(1, b.r / MAX_R);
        K.circle(ctx, b.x, b.y, b.r, b.r * 0.85, { fill: "rgba(122,90,48," + (0.45 + g * 0.35) + ")", seed: b.seed + boil, width: 2 });
        if (b.r > 22) K.text(ctx, "~", b.x + b.r * 0.6, b.y - b.r - 6, { size: 22, color: C.green });
      });
      // wipe sparkles
      s.wipes.forEach(function (w) {
        K.text(ctx, "✦", w.x + 10, w.y - 10, { size: 18, color: C.tealDark });
        K.text(ctx, "✦", w.x - 12, w.y + 6, { size: 14, color: C.tealDark });
      });
      // flies
      s.flies.forEach(function (f, i) {
        K.circle(ctx, f.x, f.y, 5, 4, { fill: C.ink, seed: 1400 + i, width: 1.5 });
        var flap = Math.floor(t * 30) % 2 ? 6 : 3;
        K.circle(ctx, f.x - 3, f.y - flap, 5, 3, { fill: "rgba(255,255,255,0.8)", seed: 1410 + i, width: 1.2 });
        K.circle(ctx, f.x + 3, f.y - flap, 5, 3, { fill: "rgba(255,255,255,0.8)", seed: 1420 + i, width: 1.2 });
      });
      // sponge where you tapped
      if (s.sponge) K.rect(ctx, s.sponge.x - 14, s.sponge.y - 9, 28, 18, { fill: C.yellow, seed: 1500 + boil, width: 2.2 });
      // stink meter
      var mw = 220, mx = 70, my = 30;
      K.text(ctx, "Gestank", 36, my, { size: 18 });
      K.rect(ctx, mx, my - 10, mw, 20, { fill: C.white, seed: 1600, width: 2.2 });
      var lvl = Math.min(1, s.stink / STINK_MAX);
      if (lvl > 0.01) K.rect(ctx, mx + 2, my - 8, (mw - 4) * lvl, 16, { fill: lvl > 0.7 ? C.red : C.green, stroke: false, seed: 1610 });
      // the player, cleaning in the corner
      K.stickman(ctx, 320, 350, { pose: "wipe", t: t, seed: 1700 + boil, scarf: C.red });
    },
    hud: function (s, t) { return "Durchhalten: noch " + Math.max(0, TIME - t).toFixed(1) + " s"; }
  });
})();
