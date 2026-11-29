// Level "Anschlusszug-Sprint": a little platformer. Run over stairs and gaps to the other platform,
// then catch the departing train's last door. Walls must be jumped onto, gaps jumped over.
// Falling into a gap puts you back (costs time). The train leaves on a timer.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S, G = U.GROUND;
  var RUN = 250, START_X = 80;
  var LOW = G, MID = G - 60, HIGH = G - 115;

  function between(r, a, b) { return a + r() * (b - a); }

  // Build the course: list of solid blocks { x, w, top }. Gaps are simply missing ground.
  function buildCourse(rand) {
    var blocks = [];
    var x = 0, top = LOW;
    function add(w, newTop) { blocks.push({ x: x, w: w, top: newTop }); x += w; top = newTop; }
    add(300, LOW);
    var pieces = ["upstairs", "gap", "downstairs", "people"];
    // shuffle middle pieces a bit, keep variety
    for (var i = pieces.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1)); var tmp = pieces[i]; pieces[i] = pieces[j]; pieces[j] = tmp;
    }
    var people = [];
    pieces.forEach(function (p) {
      if (p === "upstairs" && top === LOW) { add(between(rand, 150, 200), MID); add(between(rand, 170, 230), HIGH); }
      else if (p === "upstairs" && top === MID) { add(between(rand, 180, 230), HIGH); }
      else if (p === "downstairs" && top !== LOW) { add(between(rand, 160, 210), top === HIGH ? MID : LOW); }
      else if (p === "gap") { x += between(rand, 70, 100); add(between(rand, 200, 260), top); }
      else { people.push(x + 100); add(between(rand, 260, 320), top); }
    });
    if (top !== LOW) add(between(rand, 160, 200), top === HIGH ? MID : LOW);
    if (top !== LOW) add(180, LOW);
    var platformStart = x;
    add(1400, LOW);                 // the target platform with the train
    return { blocks: blocks, people: people, platformStart: platformStart };
  }

  function floorAt(blocks, x) {
    var best = null;
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (x >= b.x && x <= b.x + b.w && (best === null || b.top < best)) best = b.top;
    }
    return best;   // null = gap
  }

  J.register("connection", {
    name: "Anschlusszug-Sprint",
    hint: "Treppen hoch (springen!), Lücken überspringen, dann die letzte Tür erwischen.",
    create: function (rand) {
      var c = buildCourse(rand);
      var doorStart = c.platformStart + 240;
      var cleanTime = (doorStart - START_X) / RUN;
      var people = c.people.map(function (x) { return { x: x, vx: -between(rand, 30, 60), hit: false }; });
      return {
        blocks: c.blocks, people: people, p: U.makePlayer(70), wx: START_X, lastSafe: START_X,
        doorX: doorStart, trainV: 0, departAt: Math.round((cleanTime + 1.3) * 10) / 10, cam: 0, fell: 0
      };
    },
    update: function (s, dt, tap, t) {
      if (tap) U.jumpPlayer(s.p, false);
      // horizontal move, blocked by walls higher than the feet
      var nx = s.wx + (s.p.stumble > 0 ? 0 : RUN * dt);
      var ahead = floorAt(s.blocks, nx + 7);
      if (ahead !== null && ahead < s.p.y - 4) { nx = s.wx; }       // wall: wait for a jump
      s.wx = nx;
      U.stepPlayer(s.p, dt, floorAt(s.blocks, s.wx));
      if (s.p.onGround) s.lastSafe = s.wx;
      if (s.fell > 0) s.fell -= dt;
      // fell into a gap: back to last safe spot, costs time
      if (s.p.y > S + 40) {
        s.wx = s.lastSafe - 40;
        var f = floorAt(s.blocks, s.wx);
        s.p.y = f === null ? LOW : f; s.p.vy = 0; s.p.onGround = true;
        s.p.stumble = 0.6;
        s.fell = 1;
      }
      // fellow travellers on the way
      var pb = U.playerBox({ x: s.wx, y: s.p.y });
      s.people.forEach(function (m) {
        m.x += m.vx * dt;
        var f = floorAt(s.blocks, m.x);
        m.y = f === null ? LOW : f;
        if (!m.hit && U.overlap(pb, { x: m.x - 6, y: m.y - 44, w: 12, h: 44 })) { m.hit = true; s.p.stumble = 0.5; }
      });
      // the train leaves at departAt and speeds up
      if (t >= s.departAt) { s.trainV += 160 * dt; s.doorX += s.trainV * dt; }
      if (s.p.onGround && s.wx >= s.doorX && s.wx <= s.doorX + 40) return { win: true };
      if (s.doorX - s.wx > 380 && t > s.departAt) return { fail: "Weg ist er. Der nächste kommt bestimmt." };
      var want = s.wx - 110;
      s.cam += (want - s.cam) * Math.min(1, dt * 5);
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 59;
      var cam = s.cam;
      K.paper(ctx, S, S, cam * 0.5);
      // doodles in the sky: clock and sign (they hang still, the world moves)
      K.circle(ctx, 300, 52, 24, 24, { fill: C.white, seed: 650 + boil });
      var ang = t * 2;
      K.line(ctx, 300, 52, 300 + Math.cos(ang) * 16, 52 + Math.sin(ang) * 16, { seed: 651, width: 2.4, color: C.red });
      K.line(ctx, 300, 52, 300, 38, { seed: 652, width: 2.4 });
      K.rect(ctx, 16, 24, 150, 34, { fill: C.yellow, seed: 660 + boil, width: 2.2 });
      K.text(ctx, "Anschluss: Gleis 8 →", 91, 42, { size: 18 });
      // the departing train on the last platform: last car's door at doorX
      var dx = s.doorX - cam;
      if (dx < S + 40) {
        K.car(ctx, dx - 20, 120, 320, 150, { seed: 700 + boil, door: 20, doorW: 44, doorOpen: true });
        K.car(ctx, dx + 316, 120, 320, 150, { seed: 760 + boil });
      }
      // course blocks
      s.blocks.forEach(function (b, i) {
        var x = b.x - cam;
        if (x > S + 20 || x + b.w < -20) return;
        K.rect(ctx, x, b.top, b.w, S - b.top + 20, { fill: "#EFEAE0", hatch: "rgba(139,133,122,0.35)", seed: 800 + i + boil, width: 2.8 });
      });
      // gap warning doodles
      s.people.forEach(function (m, k) {
        if (m.hit) return;
        var x = m.x - cam;
        if (x < -40 || x > S + 40) return;
        K.stickman(ctx, x, m.y, { pose: "run", t: t, seed: 900 + k * 9 + boil, flip: true, bag: C.purple });
      });
      U.drawPlayer(ctx, { x: s.wx - cam, y: s.p.y, onGround: s.p.onGround, stumble: s.p.stumble }, t);
      if (s.fell > 0) K.text(ctx, "Plumps!", S / 2, 96, { size: 30, title: true, bold: true, color: C.red, rotate: -0.06 });
      if (t >= s.departAt && s.doorX - s.wx > 0) K.text(ctx, "Er fährt!", 290, 30, { size: 26, title: true, bold: true, color: C.red, rotate: 0.06 });
    },
    hud: function (s, t) {
      if (t < s.departAt) return "Abfahrt in " + (s.departAt - t).toFixed(1) + " s";
      return "Schnell! Noch " + Math.max(0, Math.round((s.doorX - s.wx) / 10)) + " m";
    }
  });
})();
