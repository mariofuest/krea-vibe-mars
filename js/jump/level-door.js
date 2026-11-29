// Level "Tür aufhalten": block the closing door at the right moment.
// Door types per round: normal, fake (twitches and reopens: don't tap!), stutter (pauses, then fast),
// double (tries again right after you blocked it). A fellow traveller has to make it through.
// Tell for attentive players: only REAL closing doors beep and flash. Fake doors close silently.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S, G = U.GROUND;
  // difficulty: the green zone is the gap range where a tap blocks the door
  var ZONE_HI = 0.45, ZONE_LO = 0.03, TOO_EARLY = 0.8;
  var CX = 230, HALF = 46, TOP = 112;

  function between(r, a, b) { return a + r() * (b - a); }

  function planRounds(rand) {
    var kinds = ["fake", "stutter", "double"];
    // shuffle the special kinds, the first door is always a normal one
    for (var i = kinds.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1)); var tmp = kinds[i]; kinds[i] = kinds[j]; kinds[j] = tmp;
    }
    return ["normal"].concat(kinds);
  }

  function newRound(s) {
    var kind = s.plan[s.round];
    s.kind = kind;
    s.phase = "wait";
    s.wait = between(s.rand, 0.25, 0.6);
    s.dur = Math.max(1.4, between(s.rand, 1.9, 2.2) - s.round * 0.1);
    s.fakeTo = between(s.rand, 0.5, 0.6);
    s.stutterAt = between(s.rand, 0.5, 0.6);
    s.pause = 0;
    s.secondTry = false;
  }

  J.register("door", {
    name: "Tür aufhalten",
    hint: "Tippe, wenn der Strich im grünen Feld ist. Nur echte Türen piepen. Stille Türen tun nur so!",
    create: function (rand) {
      var s = { rand: rand, plan: planRounds(rand), round: 0, gap: 1, push: 0, traveller: -60, fakeShown: 0 };
      newRound(s);
      return s;
    },
    update: function (s, dt, tap) {
      s.traveller += dt * 70;
      if (s.push > 0) s.push -= dt;
      if (s.fakeShown > 0) s.fakeShown -= dt;
      var tapped = !!tap;

      if (s.phase === "wait") {
        s.gap = Math.min(1, s.gap + dt * 3);
        s.wait -= dt;
        if (s.wait <= 0) s.phase = "closing";
        return;
      }
      if (s.phase === "reopen") {
        s.gap = Math.min(s.secondTry ? 0.62 : 1, s.gap + dt * 3.5);
        if (s.gap >= (s.secondTry ? 0.62 : 1) && s.push <= 0) {
          if (s.secondTry) {                 // "double" door: closes again at once, faster
            s.secondTry = false;
            s.kind = "normal";
            s.dur *= 0.85;
            s.phase = "closing";
            return;
          }
          s.round++;
          s.traveller = -40;
          if (s.round >= s.plan.length) return { win: true };
          newRound(s);
        }
        return;
      }
      if (s.phase === "fakeback") {          // fake door opens again
        s.gap = Math.min(1, s.gap + dt * 2.5);
        if (tapped && s.gap < TOO_EARLY) return { fail: "Reingefallen! Die Tür hat nur gezuckt." };
        if (s.gap >= 1) { s.kind = "normal"; s.phase = "wait"; s.wait = between(s.rand, 0.15, 0.4); }
        return;
      }

      // closing
      if (s.pause > 0) { s.pause -= dt; }
      else {
        var speed = 1 / s.dur;
        if (s.kind === "stutter" && s.gap <= s.stutterAt) { speed *= 1.7; }
        s.gap -= speed * dt;
        if (s.kind === "stutter" && !s.stuttered && s.gap <= s.stutterAt) { s.stuttered = true; s.pause = 0.45; }
        if (s.kind === "fake" && s.gap <= s.fakeTo) { s.phase = "fakeback"; s.fakeShown = 0.6; return; }
      }
      if (tapped) {
        if (s.gap <= ZONE_HI && s.gap > ZONE_LO) {
          s.push = 0.35;
          s.phase = "reopen";
          s.stuttered = false;
          if (s.kind === "double") { s.secondTry = true; s.kind = "normal"; }
          return;
        }
        if (s.gap < TOO_EARLY) return { fail: "Zu früh! Die Tür war noch offen." };
      }
      if (s.gap <= ZONE_LO) { s.gap = 0; return { fail: "Tür zu. Der Zug wartet nicht." }; }
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 97;
      K.paper(ctx, S, S, 0);
      // train wall
      K.rect(ctx, 70, 70, 300, G - 70, { fill: C.white, seed: 3 + boil, width: 3 });
      K.rect(ctx, 72, 236, 296, 12, { fill: C.teal, stroke: false, seed: 4 });
      K.rect(ctx, 92, 104, 60, 50, { fill: C.tealWash, seed: 5 + boil, width: 2.4 });
      // door frame and opening
      K.rect(ctx, CX - HALF - 6, TOP - 6, HALF * 2 + 12, G - TOP + 6, { fill: "#D9D4C7", seed: 6 + boil });
      K.rect(ctx, CX - HALF, TOP, HALF * 2, G - TOP, { fill: C.ink, stroke: false, seed: 7 });
      var open = HALF * s.gap;
      K.rect(ctx, CX - HALF, TOP, HALF - open, G - TOP, { fill: C.red, hatch: "rgba(184,28,19,0.55)", seed: 8 + boil, width: 2.6 });
      K.rect(ctx, CX + open, TOP, HALF - open, G - TOP, { fill: C.red, hatch: "rgba(184,28,19,0.55)", seed: 9 + boil, width: 2.6 });
      // warning light + "piep"
      var closing = s.phase === "closing" && s.pause <= 0 && s.kind !== "fake";
      K.circle(ctx, CX, TOP - 22, 9, 9, { fill: closing && Math.floor(t * 8) % 2 ? C.yellow : C.white, seed: 10 + boil });
      if (closing) K.text(ctx, "piep piep", CX + 62, TOP - 24, { size: 20, color: C.red, rotate: 0.1 });
      if (s.fakeShown > 0) K.text(ctx, "…doch nicht", CX + 70, TOP + 10, { size: 22, color: C.tealDark, rotate: -0.1 });
      // fellow traveller walking towards the door
      var tx = Math.min(CX - 8, 10 + s.traveller);
      K.stickman(ctx, tx, G, { pose: tx < CX - 9 ? "run" : "stand", t: t, seed: 60 + boil, bag: C.purple });
      // player holding the door
      U.drawPlayer(ctx, { x: s.push > 0 ? CX - HALF - 14 : CX - HALF - 30, y: G, stumble: 0, onGround: true }, t,
        s.push > 0 ? "push" : "stand");
      K.ground(ctx, 0, S, G, 0, 12);
      // timing bar: green = the right moment
      var bx = 30, bw = 300, by = 336;
      K.rect(ctx, bx, by - 8, bw, 16, { fill: C.white, seed: 20, width: 2 });
      K.rect(ctx, bx + bw * (1 - ZONE_HI), by - 8, bw * (ZONE_HI - ZONE_LO), 16, { fill: "rgba(63,166,107,0.6)", stroke: false, seed: 21 });
      var mx = bx + bw * (1 - s.gap);
      K.line(ctx, mx, by - 14, mx, by + 14, { seed: 22 + boil, width: 4, color: C.red });
      // round markers
      for (var i = 0; i < s.plan.length; i++) {
        K.circle(ctx, 24 + i * 26, 24, 9, 9, { fill: i < s.round ? C.teal : C.white, seed: 30 + i });
      }
    },
    hud: function (s) { return "Tür " + Math.min(s.round + 1, s.plan.length) + " von " + s.plan.length; }
  });
})();
