// The four MVP mini-game levels. All share the engine in js/jump/engine.js.
// Level ids match fields.js MVP_LEVELS: door, suitcase, platform, connection.

(function () {
  var J = window.BB.jump;
  var U = J.util;
  var W = U.W, H = U.H, GROUND = U.GROUND;

  function between(rand, a, b) { return a + rand() * (b - a); }

  // ---------- small sprites ----------
  var SUITCASE_COLORS = ["#E4261B", "#19A6B5", "#F2B705", "#7A5CC2"];
  var suitcaseSprites = SUITCASE_COLORS.map(function (c) {
    return U.sprite([
      "..kkk..",
      "..k.k..",
      "mmmmmmm",
      "mMMMMMm",
      "mMmMmMm",
      "mMMMMMm",
      "mmmmmmm",
      ".k...k."], { k: "#11161C", m: "#2B3440", M: c });
  });
  var BENCH = U.sprite([
    "wwwwwwwwww",
    "wwwwwwwwww",
    ".k......k.",
    ".k......k.",
    ".k......k."], { w: "#9A6A35", k: "#2B3440" });
  var PIGEON = U.sprite([
    "..gg..",
    ".gggo.",
    "gggggg",
    "..k.k."], { g: "#8E98A3", o: "#F2B705", k: "#E4261B" });
  var TRAVELER = U.sprite([
    ".hh.",
    ".ss.",
    "pppp",
    "pppp",
    "pppp",
    ".dd.",
    ".dd.",
    ".kk."], { h: "#2B2420", s: "#D9A27A", p: "#7A5CC2", d: "#2B3440", k: "#111418" });

  // obstacle helper: { x, w, h, img, vx }
  function obstacleBox(o) { return { x: o.x + 1, y: GROUND - o.h + 1, w: o.w - 2, h: o.h - 1 }; }

  // ===================================================================
  // 1) Tür aufhalten: tap at the right moment to block the closing door. 3 rounds.
  // ===================================================================
  J.register("door", {
    name: "Tür aufhalten",
    hint: "Tippe, kurz bevor die Tür zu ist. Nicht zu früh! 3 Türen.",
    create: function (rand) {
      return {
        rand: rand, round: 0, rounds: 3,
        phase: "wait", wait: between(rand, 0.3, 0.8),
        gap: 1, dur: between(rand, 1.45, 1.75), push: 0, done: false
      };
    },
    update: function (s, dt, tapped) {
      if (s.phase === "wait") {
        s.wait -= dt;
        if (s.wait <= 0) s.phase = "closing";
        return;
      }
      if (s.phase === "reopen") {
        s.gap = Math.min(1, s.gap + dt * 3);
        s.push -= dt;
        if (s.gap >= 1 && s.push <= 0) {
          if (s.round >= s.rounds) return { win: true };
          s.phase = "wait";
          s.wait = between(s.rand, 0.25, 0.7);
          s.dur = Math.max(0.75, between(s.rand, 1.45, 1.75) - s.round * 0.3);
        }
        return;
      }
      // closing
      s.gap -= dt / s.dur;
      if (tapped) {
        if (s.gap <= 0.32 && s.gap > 0.05) {
          s.round++;
          s.phase = "reopen";
          s.push = 0.35;
          return;
        }
        if (s.gap <= 0.6) return { fail: "Zu früh! Die Tür war noch offen." };
      }
      if (s.gap <= 0.05) { s.gap = 0; return { fail: "Tür zu. Der Zug wartet nicht." }; }
    },
    draw: function (ctx, s, t) {
      U.drawStation(ctx, 0);
      // big car wall
      ctx.fillStyle = "#C9D1D9"; ctx.fillRect(40, 18, 152, 74);
      ctx.fillStyle = "#19A6B5"; ctx.fillRect(40, 70, 152, 4);
      ctx.fillStyle = "#24303C"; ctx.fillRect(48, 28, 22, 18); ctx.fillRect(160, 28, 22, 18);
      // door frame + opening
      var cx = 115, half = 20, open = Math.round(half * s.gap);
      ctx.fillStyle = "#8C97A3"; ctx.fillRect(cx - half - 3, 24, half * 2 + 6, 68);
      ctx.fillStyle = "#0F151B"; ctx.fillRect(cx - half, 26, half * 2, 66);
      ctx.fillStyle = "#E4261B";
      ctx.fillRect(cx - half, 26, half - open, 66);              // left panel
      ctx.fillRect(cx + open, 26, half - open, 66);              // right panel
      ctx.fillStyle = "#B81C13";
      ctx.fillRect(cx - open - 1, 26, 1, 66); ctx.fillRect(cx + open, 26, 1, 66);
      // warning light while closing
      if (s.phase === "closing" && Math.floor(t * 8) % 2) {
        ctx.fillStyle = "#F2B705"; ctx.fillRect(cx - 3, 19, 6, 3);
      }
      // timing bar: green zone = right moment
      var bx = 12, bw = 120, by = 100;
      ctx.fillStyle = "#2B3440"; ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = "#3FBF7F"; ctx.fillRect(bx + Math.round(bw * (1 - 0.32)), by, Math.round(bw * 0.27), 4);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(bx + Math.round(bw * (1 - s.gap)) - 1, by - 2, 2, 8);
      // player
      var p = { x: s.phase === "reopen" ? cx - half - 9 : cx - half - 16, y: GROUND, onGround: true, stumble: 0 };
      U.drawPlayer(ctx, p, t, s.phase === "reopen" ? "push" : "stand");
      // round markers
      for (var i = 0; i < s.rounds; i++) {
        ctx.fillStyle = i < s.round ? "#3FBF7F" : "#4B5460";
        ctx.fillRect(6 + i * 7, 6, 5, 5);
      }
    },
    hud: function (s) { return "Tür " + Math.min(s.round + 1, s.rounds) + " von " + s.rounds; }
  });

  // ===================================================================
  // 2) Rollkoffer-Slalom: jump over suitcases rolling towards you. Survive 8 s.
  // ===================================================================
  var SLALOM_TIME = 8;
  J.register("suitcase", {
    name: "Rollkoffer-Slalom",
    hint: "Tippen = Springen. Weich 8 Sekunden lang den Koffern aus.",
    create: function (rand) {
      return { rand: rand, p: U.makePlayer(36), scroll: 0, obs: [], next: 0.9 };
    },
    update: function (s, dt, tapped, t) {
      if (tapped) U.jumpPlayer(s.p);
      U.stepPlayer(s.p, dt);
      s.scroll += 60 * dt;
      s.next -= dt;
      if (s.next <= 0 && t < SLALOM_TIME - 1) {
        var i = Math.floor(s.rand() * suitcaseSprites.length);
        s.obs.push({ x: W + 4, w: 7, h: 8, img: suitcaseSprites[i], vx: between(s.rand, 85, 120) });
        s.next = between(s.rand, 0.85, 1.5);
      }
      var box = U.playerBox(s.p);
      for (var k = s.obs.length - 1; k >= 0; k--) {
        var o = s.obs[k];
        o.x -= o.vx * dt;
        if (o.x < -10) { s.obs.splice(k, 1); continue; }
        if (U.overlap(box, obstacleBox(o))) return { fail: "Autsch, Koffer am Schienbein." };
      }
      if (t >= SLALOM_TIME) return { win: true };
    },
    draw: function (ctx, s, t) {
      U.drawStation(ctx, s.scroll);
      U.drawCar(ctx, 10 - (s.scroll * 0.5) % 120, 30, 110, { door: 50 });
      U.drawCar(ctx, 124 - (s.scroll * 0.5) % 120, 30, 110, { door: 50 });
      s.obs.forEach(function (o) {
        var wob = Math.floor(t * 12 + o.x) % 2;
        ctx.drawImage(o.img, Math.round(o.x), GROUND - 8 - wob);
      });
      U.drawPlayer(ctx, s.p, t);
    },
    hud: function (s, t) { return "Noch " + Math.max(0, SLALOM_TIME - t).toFixed(1) + " s"; }
  });

  // ===================================================================
  // 3) Bahnsteig-Sprint: reach your car section before departure. Bumps cost time.
  // ===================================================================
  var SECTIONS = ["A", "B", "C", "D", "E", "F"];
  var SECTION_GAP = 90, SECTION_START = 70;
  var RUN_SPEED = 78;
  J.register("platform", {
    name: "Bahnsteig-Sprint",
    hint: "Wagenreihung umgekehrt! Lauf zu deinem Abschnitt. Tippen = Springen.",
    create: function (rand) {
      var target = 3 + Math.floor(rand() * 3);   // D, E or F
      var obs = [];
      var x = 110;
      var end = SECTION_START + target * SECTION_GAP;
      while (x < end - 30) {
        var r = rand();
        if (r < 0.4) obs.push({ x: x, w: 10, h: 5, img: BENCH });
        else if (r < 0.7) obs.push({ x: x, w: 6, h: 4, img: PIGEON, bird: true });
        else obs.push({ x: x, w: 7, h: 8, img: suitcaseSprites[Math.floor(rand() * 4)] });
        x += between(rand, 70, 120);
      }
      // time limit: clean run plus room for about two bumps
      var limit = Math.round(((end - 36) / RUN_SPEED + 1.4) * 10) / 10;
      return { p: U.makePlayer(30), dist: 0, target: target, goal: end, obs: obs, limit: limit };
    },
    update: function (s, dt, tapped, t) {
      if (tapped) U.jumpPlayer(s.p);
      U.stepPlayer(s.p, dt);
      if (s.p.stumble <= 0) s.dist += RUN_SPEED * dt;
      var box = U.playerBox(s.p);
      box.x += s.dist;
      for (var k = 0; k < s.obs.length; k++) {
        var o = s.obs[k];
        if (!o.hit && U.overlap(box, obstacleBox(o))) {
          o.hit = true;
          s.p.stumble = 0.6;
        }
      }
      if (s.dist + s.p.x >= s.goal) return { win: true };
      if (t >= s.limit) return { fail: "Abfahrt! Abschnitt " + SECTIONS[s.target] + " war zu weit." };
    },
    draw: function (ctx, s, t) {
      U.drawStation(ctx, s.dist);
      // standing train in the back
      for (var c = 0; c < 8; c++) U.drawCar(ctx, c * 114 - s.dist * 1 + 20, 26, 110, { door: 50, doorOpen: true });
      // section signs
      for (var i = 0; i < SECTIONS.length; i++) {
        var sx = Math.round(SECTION_START + i * SECTION_GAP - s.dist);
        if (sx < -12 || sx > W + 12) continue;
        var isTarget = i === s.target;
        ctx.fillStyle = "#2B3440"; ctx.fillRect(sx, 0, 1, 10);
        ctx.fillStyle = isTarget ? "#FFD21F" : "#E8EEF2"; ctx.fillRect(sx - 5, 10, 11, 11);
        ctx.fillStyle = "#14181E";
        drawLetter(ctx, SECTIONS[i], sx - 2, 13);
      }
      s.obs.forEach(function (o) {
        if (o.hit) return;
        var ox = Math.round(o.x - s.dist);
        if (ox < -12 || ox > W) return;
        ctx.drawImage(o.img, ox, GROUND - o.h - (o.bird ? Math.floor(t * 6) % 2 : 0));
      });
      U.drawPlayer(ctx, s.p, t);
    },
    hud: function (s, t) {
      return "Ziel: Abschnitt " + SECTIONS[s.target] + " · Abfahrt in " + Math.max(0, s.limit - t).toFixed(1) + " s";
    }
  });

  // tiny 5x5 pixel letters for section signs
  var LETTERS = {
    A: ["01110", "10001", "11111", "10001", "10001"],
    B: ["11110", "10001", "11110", "10001", "11110"],
    C: ["01111", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "11110"],
    E: ["11111", "10000", "11110", "10000", "11111"],
    F: ["11111", "10000", "11110", "10000", "10000"]
  };
  function drawLetter(ctx, ch, x, y) {
    var rows = LETTERS[ch];
    for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) {
      if (rows[r][c] === "1") ctx.fillRect(x + c, y + r, 1, 1);
    }
  }

  // ===================================================================
  // 4) Anschlusszug-Sprint: catch the departing train's last door. Bumps cost time.
  // ===================================================================
  // tuned: clean run about 5 s, two bumps still OK, three are too many
  var CATCH_SPEED = 82, TRAIN_ACCEL = 8, DOOR_START = 334, CATCH_LIMIT = 9;
  J.register("connection", {
    name: "Anschlusszug-Sprint",
    hint: "Der Anschluss fährt los! Erwisch die letzte Tür. Tippen = Springen.",
    create: function (rand) {
      var obs = [];
      var x = 90;
      while (x < 600) {
        obs.push(rand() < 0.5
          ? { x: x, w: 4, h: 8, img: TRAVELER }
          : { x: x, w: 7, h: 8, img: suitcaseSprites[Math.floor(rand() * 4)] });
        x += between(rand, 75, 130);
      }
      return { p: U.makePlayer(20), dist: 0, trainX: DOOR_START, trainV: 0, obs: obs };
    },
    update: function (s, dt, tapped, t) {
      if (tapped) U.jumpPlayer(s.p);
      U.stepPlayer(s.p, dt);
      if (s.p.stumble <= 0) s.dist += CATCH_SPEED * dt;
      s.trainV += TRAIN_ACCEL * dt;
      s.trainX += s.trainV * dt;
      var box = U.playerBox(s.p);
      box.x += s.dist;
      for (var k = 0; k < s.obs.length; k++) {
        var o = s.obs[k];
        if (!o.hit && U.overlap(box, obstacleBox(o))) { o.hit = true; s.p.stumble = 0.6; }
      }
      if (s.dist + s.p.x + 6 >= s.trainX + 2) return { win: true };
      if (t >= CATCH_LIMIT || s.trainV > CATCH_SPEED + 25) return { fail: "Weg ist er. Der nächste kommt bestimmt." };
    },
    draw: function (ctx, s, t) {
      U.drawStation(ctx, s.dist);
      // departing train: last car's door sits at trainX (world)
      var doorScreen = s.trainX - s.dist;
      U.drawCar(ctx, doorScreen - 8, 46, 110, { door: 0, doorOpen: true });
      U.drawCar(ctx, doorScreen + 106, 46, 110, { door: 50 });
      s.obs.forEach(function (o) {
        if (o.hit) return;
        var ox = Math.round(o.x - s.dist);
        if (ox < -12 || ox > W) return;
        ctx.drawImage(o.img, ox, GROUND - o.h);
      });
      U.drawPlayer(ctx, s.p, t);
    },
    hud: function (s) {
      var gap = Math.max(0, Math.round((s.trainX - s.dist - s.p.x) / 8));
      return "Noch " + gap + " m bis zur Tür";
    }
  });
})();
