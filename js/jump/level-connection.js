// Level "Anschlusszug-Sprint" (Warten auf Anschlussreisende): from platform 3 through the
// underpass to the connecting train – a small tour of German station classics.
// Twice you choose how to change level:
//   Fahrstuhl  = direct but slow (and sometimes "außer Betrieb" – you can see the sign)
//   Treppe     = run and jump past people and suitcases
//   Rolltreppe = fastest – if it runs. Sometimes it stands still (you only find out on the way).
// In the underpass: pigeons, puddles, a luggage cart; sometimes a "Gleiswechsel" announcement.
// Then sprint to the last door before the train leaves. Tap = jump (runs) / choose (choices).

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var G = U.GROUND, PX = 80, RUN = 250, LIMIT = 16.5;
  var LIFT_T = 2.4, ESC_T = 1.3, BROKEN_LIFT_PENALTY = 1.4;

  function between(r, a, b) { return a + r() * (b - a); }

  function runSeg(rand, theme, len, density, kinds) {
    var obs = [];
    for (var x = 220; x < len - 80; x += between(rand, 150, 230) / density) {
      obs.push({ x: x, kind: kinds[Math.floor(rand() * kinds.length)] });
    }
    return { type: "run", theme: theme, len: len, obs: obs };
  }

  function choice(rand, title) {
    return { type: "choice", title: title, liftBroken: rand() < 0.35, escBroken: rand() < 0.4 };
  }

  J.register("connection", {
    name: "Anschlusszug-Sprint",
    hint: "Fahrstuhl, Treppe oder Rolltreppe? Beim Rennen: Tippen = Springen. Der Anschluss wartet nicht ewig.",
    create: function (rand) {
      var gleiswechsel = rand() < 0.5;
      var plan = [
        runSeg(rand, "platform3", 420, 0.8, ["case", "pigeon"]),
        choice(rand, "Runter in die Unterführung"),
        null,                                                   // filled by the choice
        runSeg(rand, "tunnel", gleiswechsel ? 1250 : 900, 1, ["pigeon", "puddle", "cart", "case"]),
        choice(rand, gleiswechsel ? "Hoch zu Gleis 9 (statt 8!)" : "Hoch zu Gleis 8"),
        null,
        runSeg(rand, "platform8", 520, 0.9, ["case", "pigeon"])
      ];
      return { rand: rand, plan: plan, i: 0, seg: plan[0], x: 0, p: U.makePlayer(PX), wait: 0, msg: "", msgT: 0,
        gleiswechsel: gleiswechsel, announced: false, doorX: 0 };
    },
    update: function (s, dt, tap, t) {
      if (s.msgT > 0) s.msgT -= dt;
      var seg = s.seg;

      function next() {
        s.i++;
        s.seg = s.plan[s.i];
        s.x = 0;
        s.p = U.makePlayer(PX);
      }
      function choose(kind) {
        var c = seg, follow;
        if (kind === "lift") {
          if (c.liftBroken) {
            s.msg = "Aufzug außer Betrieb. Also doch die Treppe …"; s.msgT = 1.6;
            follow = runSeg(s.rand, "stairs", 520, 1.6, ["sitter", "case", "stander"]);
            follow.penalty = BROKEN_LIFT_PENALTY;
          } else follow = { type: "lift", time: LIFT_T };
        } else if (kind === "esc") {
          follow = c.escBroken ? runSeg(s.rand, "escbroken", 620, 1.4, ["stander", "case", "stander"]) : { type: "esc", time: ESC_T };
          if (c.escBroken) { s.msg = "Rolltreppe steht still. Klassiker."; s.msgT = 1.6; }
        } else {
          follow = runSeg(s.rand, "stairs", 520, 1.6, ["sitter", "case", "stander"]);
        }
        s.plan[s.i + 1] = follow;
        next();
        if (follow.penalty) s.wait = follow.penalty;
      }

      if (seg.type === "choice") {
        if (tap) {
          if (tap.y == null) { choose("stairs"); return; }
          if (tap.y >= 70 && tap.y < 150) choose("lift");
          else if (tap.y >= 160 && tap.y < 240) choose("stairs");
          else if (tap.y >= 250 && tap.y < 330) choose("esc");
        }
      } else if (seg.type === "lift" || seg.type === "esc") {
        seg.time -= dt;
        if (seg.time <= 0) next();
      } else if (seg.type === "run") {
        if (s.wait > 0) { s.wait -= dt; }
        else {
          if (tap) U.jumpPlayer(s.p, false);
          U.stepPlayer(s.p, dt);
          var speed = s.p.stumble > 0 ? 40 : RUN * (seg.theme === "escbroken" ? 0.8 : 1);
          s.x += speed * dt;
          var box = { x: s.x - 7, y: s.p.y - 46, w: 14, h: 44 };
          seg.obs.forEach(function (o) {
            if (o.hit) return;
            var h = o.kind === "puddle" ? 8 : (o.kind === "cart" ? 34 : (o.kind === "sitter" || o.kind === "stander" ? 40 : 26));
            var w = o.kind === "cart" ? 46 : (o.kind === "puddle" ? 40 : 22);
            if (U.overlap(box, { x: o.x + 4, y: G - h, w: w - 8, h: h })) {
              o.hit = true; s.p.stumble = 0.5;
              s.msg = { pigeon: "Gurr!", puddle: "Platsch!", cart: "Gepäckwagen!", case: "Autsch!", sitter: "Sorry!", stander: "Rechts stehen, links gehen!" }[o.kind];
              s.msgT = 0.9;
            }
          });
          if (seg.theme === "tunnel" && s.gleiswechsel && !s.announced && s.x > 420) {
            s.announced = true; s.msg = "Durchsage: Gleiswechsel! Heute Gleis 9."; s.msgT = 2;
          }
          if (s.x >= seg.len) {
            if (s.i === s.plan.length - 1) return { win: true };
            next();
          }
        }
      }
      if (t >= LIMIT) return { fail: "Türen schließen. Der Anschluss ist weg, der nächste kommt in einer Stunde." };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 37;
      var seg = s.seg;
      K.paper(ctx, S, S, s.x * 0.5);

      if (seg.type === "choice") {
        K.text(ctx, seg.title, S / 2, 36, { size: 24, title: true, bold: true });
        var opts = [
          { y: 70, title: "Fahrstuhl", info: seg.liftBroken ? "Schild: „Außer Betrieb“" : "direkt, aber langsam", warn: seg.liftBroken },
          { y: 160, title: "Treppe", info: "schnell, aber voll", warn: false },
          { y: 250, title: "Rolltreppe", info: "am schnellsten … wenn sie läuft", warn: false }
        ];
        opts.forEach(function (o, k) {
          K.rect(ctx, 30, o.y, 300, 80, { fill: o.warn ? "#FBE0DD" : C.white, seed: 8000 + k + boil, width: 2.4 });
          // icons
          if (k === 0) { K.rect(ctx, 46, o.y + 14, 40, 52, { fill: "#D9D4C7", seed: 8010, width: 2 }); K.line(ctx, 66, o.y + 16, 66, o.y + 64, { seed: 8011, width: 1.6 }); }
          if (k === 1) K.path(ctx, [[44, o.y + 66], [56, o.y + 66], [56, o.y + 54], [68, o.y + 54], [68, o.y + 42], [80, o.y + 42], [80, o.y + 30], [92, o.y + 30]], { seed: 8012, width: 2.4 });
          if (k === 2) { K.line(ctx, 44, o.y + 66, 92, o.y + 20, { seed: 8013, width: 3 }); K.line(ctx, 50, o.y + 70, 98, o.y + 24, { seed: 8014, width: 1.6, color: C.pencil }); }
          K.text(ctx, o.title, 112, o.y + 28, { size: 22, align: "left", bold: true });
          K.text(ctx, o.info, 112, o.y + 56, { size: 15, align: "left", color: o.warn ? C.red : C.pencil });
        });
      } else if (seg.type === "lift" || seg.type === "esc") {
        if (seg.type === "lift") {
          K.rect(ctx, 110, 70, 140, 230, { fill: "#D9D4C7", seed: 8100 + boil, width: 3 });
          K.line(ctx, 180, 72, 180, 298, { seed: 8101, width: 2 });
          var level = Math.round((1 - seg.time / LIFT_T) * 3);
          K.text(ctx, ["3", "2", "1", "U"][Math.min(3, level)], 180, 52, { size: 26, bold: true, color: C.red });
          K.text(ctx, "Fahrstuhlmusik …", 180, 330, { size: 18, color: C.pencil, rotate: -0.04 });
          if (seg.time < 0.5) K.text(ctx, "Pling!", 280, 120, { size: 28, title: true, bold: true, color: C.tealDark });
        } else {
          var k2 = 1 - seg.time / ESC_T;
          K.line(ctx, 30, 320, 330, 60, { seed: 8110, width: 4 });
          for (var st = 0; st < 12; st++) {
            var f = (st / 12 + k2 * 0.4) % 1;
            K.line(ctx, 30 + f * 300, 320 - f * 260, 30 + f * 300 + 20, 320 - f * 260, { seed: 8120 + st, width: 1.4, passes: 1, color: C.pencil });
          }
          var pf = Math.min(1, k2);
          K.stickman(ctx, 60 + pf * 240, 316 - pf * 260, { pose: "stand", t: t, seed: 8130 + boil, look: BB.avatars ? BB.avatars.current().look : null, scarf: C.red });
          K.text(ctx, "Rechts stehen, links gehen.", 180, 30, { size: 16, color: C.pencil });
        }
      } else {
        var th = seg.theme;
        var cam = s.x - PX;
        if (th === "tunnel") {
          K.rect(ctx, -10, 60, S + 20, G - 60, { fill: "#EFEAE0", seed: 8200, width: 2.6, stroke: C.pencil });
          for (var tx = -((cam) % 60); tx < S; tx += 60) K.line(ctx, tx, 60, tx, G, { seed: 8210 + Math.round(tx), width: 1, color: "rgba(139,133,122,0.4)", passes: 1 });
          var signX = 260 - (cam % 400);
          K.rect(ctx, signX, 80, 110, 30, { fill: C.teal, seed: 8220, width: 2 });
          K.text(ctx, s.gleiswechsel && s.announced ? "Gleis 9 →" : "Gleis 8 →", signX + 55, 95, { size: 16, color: C.white, bold: true });
          K.rect(ctx, 30 - (cam % 500) + 200, 130, 60, 80, { fill: C.white, seed: 8230, width: 1.8 });
          K.text(ctx, "Kiosk", 60 - (cam % 500) + 200, 170, { size: 14 });
        } else if (th === "stairs" || th === "escbroken") {
          // a big staircase in the background that scrolls by
          var off = cam % 240;
          for (var run = -1; run < 3; run++) {
            var bx = run * 240 - off, pts = [[bx, 70]];
            for (var st = 0; st < 6; st++) { pts.push([bx + st * 36 + 36, 70 + st * 30]); pts.push([bx + st * 36 + 36, 100 + st * 30]); }
            K.path(ctx, pts, { seed: 8300 + run, width: 2, color: th === "escbroken" ? C.tealDark : C.pencil, wobble: 0.6, passes: 1 });
          }
          if (th === "escbroken") K.line(ctx, -off - 20, 60, S + 40, 280, { seed: 8320, width: 3, color: C.pencil });
          K.text(ctx, th === "escbroken" ? "Rolltreppe (steht still)" : "Treppe", 180, 58, { size: 18, color: C.pencil });
        } else {
          K.text(ctx, th === "platform3" ? "Gleis 3" : (s.gleiswechsel ? "Gleis 9" : "Gleis 8"), 60, 40, { size: 20, bold: true });
          if (th === "platform8") {
            var doorX = seg.len - cam;
            K.car(ctx, doorX - 20, 150, 300, 110, { seed: 8400 + boil, door: 10, doorW: 40, doorOpen: true });
            K.text(ctx, "Anschluss!", doorX + 60, 130, { size: 20, title: true, bold: true, color: C.red });
          }
        }
        seg.obs.forEach(function (o, k) {
          var ox = o.x - cam;
          if (ox < -60 || ox > S + 20) return;
          if (o.kind === "case") K.suitcase(ctx, ox, G, 26, 30, [C.red, C.teal, C.purple][k % 3], 8500 + k + boil);
          else if (o.kind === "pigeon") { K.circle(ctx, ox + 11, G - 9, 11, 8, { fill: "#B8BEC4", seed: 8600 + k, width: 1.8 }); K.circle(ctx, ox + 20, G - 16, 5, 5, { fill: "#B8BEC4", seed: 8601 + k, width: 1.6 }); }
          else if (o.kind === "puddle") K.circle(ctx, ox + 20, G - 2, 22, 5, { fill: "rgba(25,166,181,0.45)", seed: 8700 + k, width: 1.4 });
          else if (o.kind === "cart") { K.rect(ctx, ox, G - 30, 46, 22, { fill: "#D9D4C7", seed: 8800 + k, width: 2 }); K.circle(ctx, ox + 8, G - 5, 5, 5, { fill: C.paper, seed: 8801 + k, width: 1.6 }); K.circle(ctx, ox + 38, G - 5, 5, 5, { fill: C.paper, seed: 8802 + k, width: 1.6 }); }
          else K.stickman(ctx, ox + 10, G, { pose: o.kind === "sitter" ? "fall" : "stand", t: t, seed: 8900 + k * 7 + boil, look: { hair: "short" } });
        });
        if (s.wait <= 0) U.drawPlayer(ctx, s.p, t);
        else K.text(ctx, "…", PX, G - 30, { size: 30 });
        K.ground(ctx, 0, S, G, cam, 9000);
      }
      if (s.msgT > 0 && s.msg) {
        K.rect(ctx, 20, 6, 320, 30, { fill: "#FFF6C7", seed: 9100, width: 2 });
        K.text(ctx, s.msg, 180, 21, { size: 15, color: C.ink });
      }
    },
    hud: function (s, t) { return "Abfahrt in " + Math.max(0, LIMIT - t).toFixed(1) + " s"; }
  });
})();
