// Level "Bistro-Rush" (Bordbistro geschlossen): dishes from the on-board menu fly up.
// Swipe through them to serve them. Don't swipe the signs ("Geschlossen", "Kartenzahlung gestört", …):
// that costs a life (3 lives). Several dishes in one swipe = combo bonus.
// Goal: serve 12 dishes within 15 seconds.
// The dish list is easy to change: MENU below.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var GOAL = 18, TIME = 15, LIVES = 3, GRAV = 620, R = 26;

  // well-known on-board classics (the current menu isn't published online in a readable form)
  var MENU = [
    { name: "Currywurst", draw: "currywurst" },
    { name: "Chili con Carne", draw: "bowl", color: "#B5452B" },
    { name: "Käsespätzle", draw: "bowl", color: "#E8B93A" },
    { name: "Brezel", draw: "brezel" },
    { name: "Kaffee", draw: "cup", color: "#6B4423" },
    { name: "Croissant", draw: "croissant" },
    { name: "Apfelschorle", draw: "glass", color: "#E8C15A" }
  ];
  var SIGNS = ["Geschlossen", "Kartenzahlung gestört", "Ausverkauft"];

  function between(r, a, b) { return a + r() * (b - a); }

  function spawn(s) {
    var n = 1 + (s.rand() < 0.45 ? 1 : 0) + (s.rand() < 0.15 ? 1 : 0);
    for (var k = 0; k < n; k++) {
      var bad = s.rand() < 0.3 && s.t > 1;
      var x = between(s.rand, 50, S - 50);
      var o = {
        x: x, y: S + 30, vx: (S / 2 - x) * between(s.rand, 0.25, 0.6), vy: -between(s.rand, 520, 640),
        rot: 0, vr: between(s.rand, -2, 2), sliced: false, seed: Math.floor(s.rand() * 1000)
      };
      if (bad) { o.bad = true; o.label = SIGNS[Math.floor(s.rand() * SIGNS.length)]; }
      else o.dish = MENU[Math.floor(s.rand() * MENU.length)];
      s.items.push(o);
    }
    s.next = between(s.rand, 0.55, 0.85) - Math.min(0.2, s.t * 0.015);
  }

  // distance from point to segment
  function segDist(px, py, g) {
    var dx = g.x2 - g.x1, dy = g.y2 - g.y1, L = dx * dx + dy * dy;
    var u = L ? Math.max(0, Math.min(1, ((px - g.x1) * dx + (py - g.y1) * dy) / L)) : 0;
    var cx = g.x1 + u * dx, cy = g.y1 + u * dy;
    return Math.hypot(px - cx, py - cy);
  }

  function drawDish(ctx, d, x, y, rot, seed, half) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (half) { ctx.beginPath(); ctx.rect(half < 0 ? -40 : 0, -40, 40, 80); ctx.clip(); }
    K.circle(ctx, 0, 0, R, R, { fill: C.white, seed: seed, width: 2.2 });          // plate
    if (d.draw === "currywurst") {
      for (var i = -1; i <= 1; i++) K.rect(ctx, i * 12 - 5, -6, 10, 12, { fill: "#B5452B", seed: seed + i + 5, width: 1.6, overshoot: 0.5 });
      K.line(ctx, -14, 10, 14, 10, { seed: seed + 9, width: 3, color: C.yellow, passes: 1 });   // fries hint
    } else if (d.draw === "bowl") {
      K.circle(ctx, 0, 2, 17, 12, { fill: d.color, seed: seed + 3, width: 1.8 });
    } else if (d.draw === "brezel") {
      ctx.strokeStyle = "#9A6A35"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(-6, -2, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, -2, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(12, 10); ctx.stroke();
    } else if (d.draw === "cup") {
      K.rect(ctx, -11, -10, 22, 20, { fill: C.white, seed: seed + 4, width: 2, overshoot: 0.5 });
      ctx.fillStyle = d.color; ctx.fillRect(-9, -8, 18, 5);
      K.circle(ctx, 14, 0, 5, 6, { seed: seed + 5, width: 2 });
    } else if (d.draw === "croissant") {
      ctx.fillStyle = "#D9A24A";
      ctx.beginPath(); ctx.arc(0, 6, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(0, 12, 10, Math.PI * 1.85, Math.PI * 1.15, true); ctx.closePath(); ctx.fill();
      K.line(ctx, -4, -6, -2, 2, { seed: seed + 6, width: 1.4, passes: 1 });
      K.line(ctx, 4, -6, 2, 2, { seed: seed + 7, width: 1.4, passes: 1 });
    } else if (d.draw === "glass") {
      K.rect(ctx, -8, -14, 16, 26, { fill: d.color, seed: seed + 8, width: 2, overshoot: 0.5 });
    }
    ctx.restore();
  }

  function drawSign(ctx, o, seed) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot * 0.4);
    K.rect(ctx, -44, -20, 88, 40, { fill: "#FBE0DD", seed: seed, width: 2.6, stroke: C.red });
    ctx.restore();
    var words = o.label.split(" ");
    if (words.length === 1) K.text(ctx, o.label, o.x, o.y + 1, { size: 15, color: C.red, bold: true });
    else { K.text(ctx, words[0], o.x, o.y - 7, { size: 13, color: C.red, bold: true }); K.text(ctx, words.slice(1).join(" "), o.x, o.y + 9, { size: 13, color: C.red, bold: true }); }
  }

  J.register("bistro", {
    name: "Bistro-Rush",
    hint: "Wisch durch die Gerichte, um sie zu servieren. Finger weg von den Schildern! " + GOAL + " Gerichte in " + TIME + " s.",
    create: function (rand) {
      return { rand: rand, t: 0, items: [], next: 0.3, served: 0, lives: LIVES, pops: [], trail: [], combo: 0, comboT: 0 };
    },
    update: function (s, dt, tap, t, input) {
      s.t = t;
      s.next -= dt;
      if (s.next <= 0 && t < TIME - 0.8) spawn(s);
      if (s.comboT > 0) s.comboT -= dt;
      // swipe trail for drawing
      (input && input.segs || []).forEach(function (g) { s.trail.push({ x: g.x2, y: g.y2, life: 0.18 }); });
      s.trail.forEach(function (p) { p.life -= dt; });
      s.trail = s.trail.filter(function (p) { return p.life > 0; });

      var hitsThisFrame = 0;
      for (var i = s.items.length - 1; i >= 0; i--) {
        var o = s.items[i];
        o.vy += GRAV * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
        if (o.sliced) { o.split += dt * 90; if (o.y > S + 60) s.items.splice(i, 1); continue; }
        if (o.y > S + 50 && o.vy > 0) { s.items.splice(i, 1); continue; }
        var segs = input && input.segs || [];
        for (var k = 0; k < segs.length; k++) {
          var g = segs[k];
          if (Math.hypot(g.x2 - g.x1, g.y2 - g.y1) < 3) continue;     // needs a real swipe
          if (segDist(o.x, o.y, g) < (o.bad ? 36 : R + 4)) {
            o.sliced = true; o.split = 0;
            if (o.bad) {
              s.lives--;
              s.pops.push({ x: o.x, y: o.y, text: "Autsch!", color: C.red, life: 0.8 });
              if (s.lives <= 0) return { fail: "Drei Schilder erwischt. Das Bistro bleibt heute zu." };
            } else {
              s.served++; hitsThisFrame++;
              s.pops.push({ x: o.x, y: o.y, text: o.dish.name, color: C.tealDark, life: 0.7 });
            }
            break;
          }
        }
      }
      if (hitsThisFrame >= 2) {            // combo: one extra serving
        s.served++;
        s.combo = hitsThisFrame; s.comboT = 0.9;
      }
      s.pops.forEach(function (p) { p.life -= dt; p.y -= 30 * dt; });
      s.pops = s.pops.filter(function (p) { return p.life > 0; });
      if (s.served >= GOAL) return { win: true };
      if (t >= TIME) return { fail: "Nur " + s.served + " von " + GOAL + " serviert. Der Hunger bleibt." };
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 6) * 41;
      K.paper(ctx, S, S, 0);
      // counter at the bottom
      K.rect(ctx, -10, 318, S + 20, 60, { fill: "#EFEAE0", hatch: "rgba(139,133,122,0.3)", seed: 5000, width: 2.6 });
      K.text(ctx, "Bordbistro", 70, 340, { size: 20, title: true, bold: true });
      for (var h = 0; h < LIVES; h++) K.text(ctx, "♥", 300 + h * 20, 340, { size: 20, color: h < s.lives ? C.red : "#D9D4C7" });
      s.items.forEach(function (o) {
        if (o.bad) {
          if (!o.sliced) drawSign(ctx, o, o.seed + boil);
          return;
        }
        if (o.sliced) {
          drawDish(ctx, o.dish, o.x - o.split * 0.3, o.y, o.rot - 0.3, o.seed, -1);
          drawDish(ctx, o.dish, o.x + o.split * 0.3, o.y, o.rot + 0.3, o.seed, 1);
        } else {
          drawDish(ctx, o.dish, o.x, o.y, o.rot, o.seed + boil);
        }
      });
      // swipe trail
      if (s.trail.length > 1) {
        ctx.strokeStyle = "rgba(25,166,181,0.7)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(s.trail[0].x, s.trail[0].y);
        s.trail.forEach(function (p) { ctx.lineTo(p.x, p.y); });
        ctx.stroke();
      }
      s.pops.forEach(function (p) { K.text(ctx, p.text, p.x, p.y - 30, { size: 17, color: p.color, bold: true }); });
      if (s.comboT > 0) K.text(ctx, s.combo + "er-Combo! +1", S / 2, 80, { size: 30, title: true, bold: true, color: C.red, rotate: -0.06 });
    },
    hud: function (s, t) { return "Serviert: " + s.served + " / " + GOAL + " · noch " + Math.max(0, TIME - t).toFixed(1) + " s"; }
  });

  BB.jump.bistroMenu = MENU;   // for automated checks
})();
