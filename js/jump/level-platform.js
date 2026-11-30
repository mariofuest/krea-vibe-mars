// Level "Bahnsteig-Sprint" (Wagenreihung umgekehrt): a race against two other travellers
// for the last free seat in car 21, which is at the far end today.
//   Tap the LOWER half = jump (over suitcases and pigeons) / drop down from the bridge.
//   Tap the UPPER half = climb onto the footbridge above (where there is one): fewer people up there.
//   Bananas = turbo. Travel groups slow you down, suitcases and pigeons make you stumble.
// Only first place wins.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var LOW = 300, HIGH = 172, PX = 90;
  var LENGTH = 2300, BASE = 235, BOOST = 140, BOOST_T = 1.4, SUPER_V = 760;

  function between(r, a, b) { return a + r() * (b - a); }

  function buildCourse(rand) {
    var bridges = [{ x0: 520, x1: 1020 }, { x0: 1420, x1: 1950 }];
    var obs = [], bananas = [];
    for (var x = 300; x < LENGTH - 150; x += between(rand, 120, 190)) {
      var r = rand();
      if (r < 0.3) obs.push({ kind: "case", x: x, w: 28, h: 32 });
      else if (r < 0.55) obs.push({ kind: "pigeon", x: x, w: 22, h: 18 });
      else if (r < 0.8) obs.push({ kind: "group", x: x, w: 80, h: 46 });
      else bananas.push({ x: x, lane: "low" });
    }
    bridges.forEach(function (b) {
      for (var bx = b.x0 + 120; bx < b.x1 - 60; bx += between(rand, 150, 220)) bananas.push({ x: bx, lane: "high" });
    });
    return { bridges: bridges, obs: obs, bananas: bananas };
  }

  function bridgeAt(s, x) {
    for (var i = 0; i < s.bridges.length; i++) if (x >= s.bridges[i].x0 && x <= s.bridges[i].x1) return s.bridges[i];
    return null;
  }

  J.register("platform", {
    name: "Bahnsteig-Sprint",
    hint: "Rennen um den letzten Platz! Unten tippen = springen, oben tippen = auf die Brücke. Bananen = Turbo!",
    create: function (rand) {
      var c = buildCourse(rand);
      return {
        rand: rand, bridges: c.bridges, obs: c.obs, bananas: c.bananas,
        p: U.makePlayer(PX), wx: 0, boost: 0, slow: 0, dropping: false,
        rivals: [
          { name: "Herr Eilig", x: 40, speed: BASE * 1.05, boost: 0, stumble: 0, look: { hat: "cap", hatColor: C.purple } },
          { name: "Frau Koffer", x: -30, speed: BASE * 1.1, boost: 0, stumble: 0, look: { hair: "bun", bag: C.yellow } }
        ],
        pops: [], done: false
      };
    },
    update: function (s, dt, tap, t) {
      var p = s.p;
      var onHigh = p.onGround && Math.abs(p.y - HIGH) < 2;
      if (tap) {
        var upper = tap.y != null && tap.y < 200;
        if (upper && !onHigh && p.onGround && bridgeAt(s, s.wx + 40)) {
          p.vy = -SUPER_V; p.onGround = false; p.jumps = 1; s.dropping = false;
        } else if (!upper && onHigh) {
          s.dropping = true; p.onGround = false;
        } else {
          U.jumpPlayer(p, false);
        }
      }
      // floor: the bridge if we are above it (and not dropping), else the platform
      var br = bridgeAt(s, s.wx);
      var floor = (br && !s.dropping && p.y <= HIGH + 2) ? HIGH : LOW;
      U.stepPlayer(p, dt, floor);
      if (p.onGround && p.y >= LOW - 1) s.dropping = false;

      // speed
      if (s.boost > 0) s.boost -= dt;
      var speed = BASE + (s.boost > 0 ? BOOST : 0);
      if (s.slow > 0) { s.slow -= dt; speed *= 0.45; }
      if (p.stumble > 0) speed = 40;
      s.wx += speed * dt;

      var onLow = p.y > HIGH + 20;
      var box = { x: s.wx - 7, y: p.y - 46, w: 14, h: 44 };
      // obstacles only on the platform
      s.obs.forEach(function (o) {
        if (o.hit || !onLow) return;
        var ob = { x: o.x + 3, y: LOW - o.h, w: o.w - 6, h: o.h };
        if (U.overlap(box, ob)) {
          o.hit = true;
          if (o.kind === "group") { s.slow = 0.9; s.pops.push({ x: o.x, y: LOW - 70, text: "Entschuldigung …", life: 0.9 }); }
          else { p.stumble = 0.5; s.pops.push({ x: o.x, y: LOW - 60, text: o.kind === "pigeon" ? "Gurr!" : "Autsch!", life: 0.7 }); }
        }
      });
      s.bananas.forEach(function (b) {
        if (b.taken) return;
        var by = b.lane === "high" ? HIGH : LOW;
        if (Math.abs(b.x - s.wx) < 16 && Math.abs(p.y - by) < 30) {
          b.taken = true; s.boost = BOOST_T;
          s.pops.push({ x: b.x, y: by - 60, text: "Turbo!", life: 0.7 });
        }
      });
      // rivals: run along the platform, stumble now and then, take bananas
      s.rivals.forEach(function (r, k) {
        if (r.stumble > 0) { r.stumble -= dt; r.x += 40 * dt; }
        else r.x += (r.speed + (r.boost > 0 ? BOOST * 0.8 : 0)) * dt;
        if (r.boost > 0) r.boost -= dt;
        s.obs.forEach(function (o) {
          var key = "r" + k;
          if (o[key] || r.x < o.x || r.x > o.x + o.w) return;
          o[key] = true;
          var chance = o.kind === "group" ? 0.75 : 0.35;
          if (s.rand() < chance) r.stumble = o.kind === "group" ? 0.6 : 0.45;
        });
        s.bananas.forEach(function (b) {
          var key = "r" + k;
          if (b.lane === "low" && !b[key] && Math.abs(b.x - r.x) < 10) { b[key] = true; r.boost = BOOST_T; }
        });
      });
      s.pops.forEach(function (q) { q.life -= dt; q.y -= 20 * dt; });
      s.pops = s.pops.filter(function (q) { return q.life > 0; });

      // finish
      var leader = s.rivals.filter(function (r) { return r.x >= LENGTH; })[0];
      if (s.wx >= LENGTH) {
        if (leader) return { fail: leader.name + " war schneller und hat den Platz. Du stehst im Gang." };
        return { win: true };
      }
      if (leader && s.rivals.every(function (r) { return r.x >= LENGTH; })) {
        return { fail: "Beide waren schneller. Bleibt nur der Klappsitz im Vorraum." };
      }
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 61;
      var cam = s.wx - PX;
      K.paper(ctx, S, S, cam * 0.5);
      // train in the background with car numbers counting down to 21
      for (var c = 0; c < 9; c++) {
        var cx = c * 300 - cam * 0.6;
        if (cx > S + 10 || cx + 290 < -10) continue;
        K.car(ctx, cx, 196, 290, 90, { seed: 7000 + c * 20 + boil, door: 220, doorW: 40, doorOpen: true,
          label: String(29 - c), labelFill: 29 - c === 21 ? C.yellow : C.white });
      }
      // bridges (footbridges) with stairs at both ends
      s.bridges.forEach(function (b, i) {
        var x0 = b.x0 - cam, x1 = b.x1 - cam;
        if (x1 < -20 || x0 > S + 20) return;
        K.rect(ctx, x0, HIGH, x1 - x0, 12, { fill: "#EFEAE0", hatch: "rgba(139,133,122,0.35)", seed: 7100 + i + boil, width: 2.6 });
        for (var rx = x0 + 10; rx < x1; rx += 24) K.line(ctx, rx, HIGH, rx, HIGH - 26, { seed: 7110 + Math.round(rx), width: 1.4, passes: 1, color: C.pencil });
        K.line(ctx, x0, HIGH - 26, x1, HIGH - 26, { seed: 7120 + i, width: 1.8, color: C.pencil });
        K.text(ctx, "Überführung", (x0 + x1) / 2, HIGH + 26, { size: 13, color: C.pencil });
      });
      // bananas
      s.bananas.forEach(function (b) {
        if (b.taken) return;
        var bx = b.x - cam, by = (b.lane === "high" ? HIGH : LOW) - 8;
        if (bx < -20 || bx > S + 20) return;
        ctx.fillStyle = C.yellow;
        ctx.beginPath(); ctx.arc(bx, by - 6, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.arc(bx, by - 12, 9, 0.8 * Math.PI, 0.2 * Math.PI, true); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
      });
      // obstacles
      s.obs.forEach(function (o, k) {
        var ox = o.x - cam;
        if (ox < -90 || ox > S + 20) return;
        if (o.kind === "case") K.suitcase(ctx, ox, LOW, o.w, o.h, [C.red, C.teal, C.purple][k % 3], 7200 + k + boil);
        else if (o.kind === "pigeon") {
          K.circle(ctx, ox + 11, LOW - 9, 11, 8, { fill: "#B8BEC4", seed: 7300 + k, width: 1.8 });
          K.circle(ctx, ox + 20, LOW - 16, 5, 5, { fill: "#B8BEC4", seed: 7301 + k, width: 1.6 });
        } else {
          for (var m = 0; m < 3; m++) K.stickman(ctx, ox + 12 + m * 26, LOW, { pose: "stand", t: t, seed: 7400 + k * 5 + m + boil, look: { hat: m === 1 ? "cap" : null, hair: "short", hatColor: C.green } });
          K.rect(ctx, ox + 30, LOW - 74, 28, 14, { fill: C.green, seed: 7450 + k, width: 1.4, overshoot: 0.5 });   // tour guide flag
        }
      });
      // rivals
      s.rivals.forEach(function (r, k) {
        var rx = r.x - cam;
        if (rx < -30 || rx > S + 30) return;
        K.stickman(ctx, rx, LOW, { pose: r.stumble > 0 ? "fall" : "run", t: t + k, seed: 7500 + k * 13 + boil, look: r.look });
        K.text(ctx, r.name, rx, LOW - 62, { size: 12, color: C.pencil });
      });
      U.drawPlayer(ctx, { x: PX, y: s.p.y, onGround: s.p.onGround, stumble: s.p.stumble }, t);
      if (s.boost > 0) K.text(ctx, "»»", PX - 26, s.p.y - 24, { size: 22, color: C.yellow, bold: true });
      K.ground(ctx, 0, S, LOW, cam, 7600);
      // goal flag
      var gx = LENGTH - cam;
      if (gx < S + 20) { K.line(ctx, gx, LOW, gx, LOW - 90, { seed: 7700, width: 2.6 }); K.text(ctx, "Wagen 21", gx, LOW - 100, { size: 16, bold: true, color: C.red }); }
      s.pops.forEach(function (q) { K.text(ctx, q.text, q.x - cam, q.y, { size: 15, color: C.red }); });
      // mini progress bar
      K.rect(ctx, 20, 18, 320, 8, { fill: C.white, seed: 7800, width: 1.4, overshoot: 0 });
      s.rivals.forEach(function (r, k) { K.circle(ctx, 20 + 320 * Math.min(1, r.x / LENGTH), 22, 5, 5, { fill: k ? C.yellow : C.purple, seed: 7810 + k, width: 1.2 }); });
      K.circle(ctx, 20 + 320 * Math.min(1, s.wx / LENGTH), 22, 6, 6, { fill: C.red, seed: 7820, width: 1.4 });
    },
    hud: function (s) {
      var place = 1 + s.rivals.filter(function (r) { return r.x > s.wx; }).length;
      return "Platz " + place + " von 3 · noch " + Math.max(0, Math.round((LENGTH - s.wx) / 10)) + " m";
    }
  });
})();
