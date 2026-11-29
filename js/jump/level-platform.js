// Level "Bahnsteig-Sprint": reversed car order! Find your car and tap in front of its door to board.
// Tap elsewhere = jump (benches, suitcases, people coming towards you). Run past your door and you
// have to turn around. Bumping into something costs time. Departure is coming.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S, G = U.GROUND;
  var CAR_W = 300, CAR_GAP = 16, DOOR_OFF = 200, DOOR_W = 48, RUN = 230, FIRST_CAR = 260;
  var NUMBERS = [26, 25, 24, 23, 22, 21];    // reversed order: the joke of the level

  function between(r, a, b) { return a + r() * (b - a); }
  function carX(i) { return FIRST_CAR + i * (CAR_W + CAR_GAP); }
  function doorX(i) { return carX(i) + DOOR_OFF; }

  J.register("platform", {
    name: "Bahnsteig-Sprint",
    hint: "Lauf zu deinem Wagen und tippe direkt vor seiner Tür. Sonst: Tippen = Springen.",
    create: function (rand) {
      var target = 2 + Math.floor(rand() * 3);          // car index 2..4
      var obs = [];
      var x = 330;
      var end = doorX(target) + 260;
      while (x < end) {
        var r = rand();
        // keep the doors free so boarding is always possible
        var nearDoor = false;
        for (var i = 0; i < NUMBERS.length; i++) if (Math.abs(x - doorX(i) - DOOR_W / 2) < 70) nearDoor = true;
        if (!nearDoor) {
          if (r < 0.35) obs.push({ kind: "bench", x: x, w: 46, h: 22 });
          else if (r < 0.65) obs.push({ kind: "case", x: x, w: 28, h: 32, color: [C.red, C.teal, C.purple][Math.floor(rand() * 3)] });
          else obs.push({ kind: "person", x: x + 140, w: 16, h: 46, vx: -between(rand, 40, 70) });
        }
        x += between(rand, 150, 230);
      }
      var cleanTime = (doorX(target) - 70) / RUN;
      return {
        p: U.makePlayer(70), wx: 70, dir: 1, target: target, obs: obs, cam: 0,
        limit: Math.round((cleanTime + 2.2) * 10) / 10, boarded: false, msg: 0
      };
    },
    update: function (s, dt, tap, t) {
      var door = doorX(s.target);
      var atDoor = s.p.onGround && s.wx > door - 6 && s.wx < door + DOOR_W + 6;
      if (tap) {
        if (atDoor) return { win: true };
        U.jumpPlayer(s.p, false);
      }
      U.stepPlayer(s.p, dt);
      if (s.p.stumble <= 0) s.wx += RUN * s.dir * dt;
      // ran past the door: turn around
      if (s.dir > 0 && s.wx > door + DOOR_W + 90) { s.dir = -1; s.msg = 1.2; }
      if (s.dir < 0 && s.wx < door - 90) { s.dir = 1; s.msg = 1.2; }
      if (s.msg > 0) s.msg -= dt;

      var pb = U.playerBox({ x: s.wx, y: s.p.y });
      for (var k = 0; k < s.obs.length; k++) {
        var o = s.obs[k];
        if (o.vx) o.x += o.vx * dt;
        if (o.hit) continue;
        if (U.overlap(pb, { x: o.x + 3, y: G - o.h + 3, w: o.w - 6, h: o.h - 3 })) {
          o.hit = true;
          s.p.stumble = 0.55;
        }
      }
      // camera follows the player, looking ahead in running direction
      var want = s.wx - (s.dir > 0 ? 110 : 250);
      s.cam += (want - s.cam) * Math.min(1, dt * 4);
      if (t >= s.limit) return { fail: "Abfahrt! Wagen " + NUMBERS[s.target] + " ist ohne dich los." };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 71;
      var cam = s.cam;
      K.paper(ctx, S, S, cam * 0.5);
      // the train
      for (var i = 0; i < NUMBERS.length; i++) {
        var x = carX(i) - cam;
        if (x > S + 10 || x + CAR_W < -10) continue;
        K.car(ctx, x, 120, CAR_W, 150, {
          seed: 400 + i * 50 + boil, door: DOOR_OFF, doorW: DOOR_W, doorOpen: true,
          label: String(NUMBERS[i]), labelFill: i === s.target ? C.yellow : C.white
        });
      }
      // obstacles
      s.obs.forEach(function (o, k) {
        if (o.hit) return;
        var ox = o.x - cam;
        if (ox < -60 || ox > S + 60) return;
        if (o.kind === "bench") {
          K.rect(ctx, ox, G - o.h, o.w, 8, { fill: C.brown, seed: 500 + k + boil, width: 2.2 });
          K.line(ctx, ox + 6, G - o.h + 8, ox + 6, G, { seed: 510 + k, width: 2.2 });
          K.line(ctx, ox + o.w - 6, G - o.h + 8, ox + o.w - 6, G, { seed: 520 + k, width: 2.2 });
        } else if (o.kind === "case") {
          K.suitcase(ctx, ox, G, o.w, o.h, o.color, 530 + k + boil);
        } else {
          K.stickman(ctx, ox + 8, G, { pose: "run", t: t, seed: 540 + k * 7 + boil, flip: true, bag: C.yellow });
        }
      });
      U.drawPlayer(ctx, { x: s.wx - cam, y: s.p.y, onGround: s.p.onGround, stumble: s.p.stumble }, t, null, s.dir < 0);
      K.ground(ctx, 0, S, G, cam, 41);
      // your car on a note
      K.rect(ctx, 12, 12, 118, 34, { fill: C.white, seed: 600, width: 2.2 });
      K.text(ctx, "Dein Wagen: " + NUMBERS[s.target], 71, 30, { size: 19 });
      if (s.msg > 0) K.text(ctx, "Zu weit! Umdrehen!", S / 2, 96, { size: 28, title: true, bold: true, color: C.red, rotate: -0.05 });
    },
    hud: function (s, t) {
      return "Wagen " + NUMBERS[s.target] + " · Abfahrt in " + Math.max(0, s.limit - t).toFixed(1) + " s";
    }
  });
})();
