// Hand-drawn ("graphic recording") drawing helpers for the mini-games.
// Every shape is drawn with slightly wobbly marker strokes. Pass a `seed` so a shape
// looks the same every frame; change the seed a few times per second for a lively "line boil".

(function () {
  var BB = window.BB;
  var INK = "#2B2B2B";
  var PAPER = "#FBF8F1";
  var DOTS = "#E2DCCD";
  var COLORS = {
    ink: INK, paper: PAPER, red: "#E4261B", redDark: "#B81C13", teal: "#19A6B5", tealDark: "#11808C",
    tealWash: "#DDF3F5", yellow: "#FFD21F", highlight: "rgba(255,210,31,0.55)", pencil: "#8B857A",
    white: "#FFFFFF", brown: "#9A6A35", green: "#3FA66B", purple: "#7A5CC2"
  };

  function R(seed) { return BB.rng.create((seed >>> 0) || 1); }
  function wob(r, amt) { return (r() - 0.5) * 2 * amt; }

  // Wobbly line: one bold pass and one thinner pass slightly off, like a marker
  function line(ctx, x1, y1, x2, y2, o) {
    o = o || {};
    var r = R(o.seed || 1);
    var a = o.wobble == null ? 1.4 : o.wobble;
    var w = o.width || 2.6;
    ctx.strokeStyle = o.color || INK;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    var passes = o.passes || 2;
    for (var p = 0; p < passes; p++) {
      ctx.lineWidth = p === 0 ? w : w * 0.55;
      var mx = (x1 + x2) / 2 + wob(r, a * 1.6), my = (y1 + y2) / 2 + wob(r, a * 1.6);
      ctx.beginPath();
      ctx.moveTo(x1 + wob(r, a), y1 + wob(r, a));
      ctx.quadraticCurveTo(mx, my, x2 + wob(r, a), y2 + wob(r, a));
      ctx.stroke();
    }
  }

  // Polyline through points [[x,y],...]
  function path(ctx, pts, o) {
    for (var i = 1; i < pts.length; i++) {
      line(ctx, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1],
        { seed: (o.seed || 1) + i * 13, color: o.color, width: o.width, wobble: o.wobble, passes: o.passes });
    }
  }

  function hatch(ctx, x, y, w, h, color, seed, gap) {
    var r = R(seed || 5);
    gap = gap || 7;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    for (var k = -h; k < w; k += gap) {
      ctx.beginPath();
      ctx.moveTo(x + k + wob(r, 1.5), y + h + 2);
      ctx.lineTo(x + k + h + wob(r, 1.5), y - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rectangle: jittered fill + four overshooting marker lines
  function rect(ctx, x, y, w, h, o) {
    o = o || {};
    var s = o.seed || 7;
    var r = R(s);
    if (o.fill) {
      var j = 1.6;
      ctx.fillStyle = o.fill;
      ctx.beginPath();
      ctx.moveTo(x + wob(r, j), y + wob(r, j));
      ctx.lineTo(x + w + wob(r, j), y + wob(r, j));
      ctx.lineTo(x + w + wob(r, j), y + h + wob(r, j));
      ctx.lineTo(x + wob(r, j), y + h + wob(r, j));
      ctx.closePath();
      ctx.fill();
    }
    if (o.hatch) hatch(ctx, x, y, w, h, o.hatch, s + 3, o.hatchGap);
    if (o.stroke === false) return;
    var k = o.overshoot == null ? 3 : o.overshoot;
    var lo = { color: o.stroke, width: o.width, wobble: o.wobble };
    line(ctx, x - k, y, x + w + k, y, Object.assign({ seed: s + 1 }, lo));
    line(ctx, x + w, y - k, x + w, y + h + k, Object.assign({ seed: s + 2 }, lo));
    line(ctx, x + w + k, y + h, x - k, y + h, Object.assign({ seed: s + 3 }, lo));
    line(ctx, x, y + h + k, x, y - k, Object.assign({ seed: s + 4 }, lo));
  }

  // Ellipse drawn as a single loose loop that overlaps itself a little
  function circle(ctx, cx, cy, rx, ry, o) {
    o = o || {};
    ry = ry || rx;
    var r = R(o.seed || 3);
    if (o.fill) {
      ctx.fillStyle = o.fill;
      ctx.beginPath();
      ctx.ellipse(cx + wob(r, 1), cy + wob(r, 1), rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (o.stroke === false) return;
    ctx.strokeStyle = o.stroke || INK;
    ctx.lineWidth = o.width || 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    var start = r() * Math.PI * 2, n = 32;
    for (var i = 0; i <= n + 1; i++) {
      var a = start + (i / n) * Math.PI * 2 * 1.04;
      var rr = 1 + wob(r, 0.05);
      var px = cx + Math.cos(a) * rx * rr, py = cy + Math.sin(a) * ry * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }

  function text(ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.fillStyle = o.color || INK;
    ctx.font = (o.bold ? "700 " : "") + (o.size || 18) + "px " + (o.title ? "Caveat, 'Patrick Hand', cursive" : "'Patrick Hand', 'Segoe Print', sans-serif");
    ctx.textAlign = o.align || "center";
    ctx.textBaseline = o.baseline || "middle";
    if (o.rotate) { ctx.translate(x, y); ctx.rotate(o.rotate); ctx.fillText(str, 0, 0); }
    else ctx.fillText(str, x, y);
    ctx.restore();
  }

  // Paper with dot grid; `scroll` moves the dots for a sense of speed
  function paper(ctx, w, h, scroll) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = DOTS;
    var off = -((scroll || 0) % 22);
    for (var x = off; x < w; x += 22) {
      for (var y = 6; y < h; y += 22) { ctx.fillRect(x, y, 2, 2); }
    }
  }

  // Ground line with a pencil-hatched strip underneath
  function ground(ctx, x1, x2, y, scroll, seed) {
    hatch(ctx, x1, y, x2 - x1, 26, "rgba(139,133,122,0.45)", (seed || 1) + Math.floor((scroll || 0) / 40), 9);
    line(ctx, x1, y, x2, y, { seed: seed || 11, width: 3 });
  }

  // Stick figure. (x, y) = feet. pose: run | jump | stand | push | wipe | fall | cheer
  // o.scarf: colour of the scarf (player = red), o.t: time for animation, o.seed for stable wobble
  function stickman(ctx, x, y, o) {
    o = o || {};
    var t = o.t || 0, pose = o.pose || "stand", s = o.seed || 21;
    var dir = o.flip ? -1 : 1;
    var lw = { width: 2.8, wobble: 0.8 };
    var hx = x, hy = y - 41;
    var neckY = y - 33, hipY = y - 16;
    var lean = 0;
    if (pose === "run") lean = 3 * dir;
    if (pose === "push") lean = 7 * dir;
    var hipX = x, neckX = x + lean;

    function L(x1, y1, x2, y2, k) { line(ctx, x1, y1, x2, y2, Object.assign({ seed: s + k }, lw)); }

    // legs
    if (pose === "run") {
      var ph = t * 15, a = Math.sin(ph), b = Math.cos(ph);
      L(hipX, hipY, hipX + a * 9 * dir, y - 8 - Math.max(0, b) * 4, 1);
      L(hipX + a * 9 * dir, y - 8 - Math.max(0, b) * 4, hipX + a * 13 * dir, y, 2);
      L(hipX, hipY, hipX - a * 9 * dir, y - 8 - Math.max(0, -b) * 4, 3);
      L(hipX - a * 9 * dir, y - 8 - Math.max(0, -b) * 4, hipX - a * 13 * dir, y, 4);
    } else if (pose === "jump") {
      L(hipX, hipY, hipX - 9 * dir, y - 9, 1); L(hipX - 9 * dir, y - 9, hipX - 4 * dir, y - 2, 2);
      L(hipX, hipY, hipX + 10 * dir, y - 10, 3); L(hipX + 10 * dir, y - 10, hipX + 13 * dir, y - 3, 4);
    } else if (pose === "push") {
      L(hipX, hipY, hipX - 8 * dir, y, 1);
      L(hipX, hipY, hipX + 22 * dir, hipY + 4, 3);          // leg into the door gap
    } else if (pose === "fall") {
      L(hipX, hipY, hipX + 14, y - 4, 1); L(hipX, hipY, hipX - 12, y - 2, 3);
    } else {
      L(hipX, hipY, hipX - 6, y, 1); L(hipX, hipY, hipX + 6, y, 3);
    }
    // body
    L(neckX, neckY, hipX, hipY, 5);
    // arms
    if (pose === "run") {
      var c = Math.sin(t * 15);
      L(neckX, neckY + 4, neckX - c * 10 * dir, neckY + 15, 6);
      L(neckX, neckY + 4, neckX + c * 10 * dir, neckY + 13, 7);
    } else if (pose === "jump" || pose === "cheer") {
      L(neckX, neckY + 4, neckX - 11, neckY - 8, 6);
      L(neckX, neckY + 4, neckX + 11, neckY - 8, 7);
    } else if (pose === "push") {
      L(neckX, neckY + 4, neckX + 16 * dir, neckY, 6);
      L(neckX, neckY + 4, neckX + 14 * dir, neckY + 8, 7);
    } else if (pose === "wipe") {
      var wv = Math.sin(t * 20) * 8;
      L(neckX, neckY + 4, neckX + 14 + wv, neckY - 4, 6);
      L(neckX, neckY + 4, neckX - 8, neckY + 14, 7);
    } else {
      L(neckX, neckY + 4, neckX - 8, neckY + 15, 6);
      L(neckX, neckY + 4, neckX + 8, neckY + 15, 7);
    }
    var look = o.look || { hair: "short" };
    // backpack (behind the body)
    if (look.backpack) rect(ctx, neckX - 13 * dir, neckY + 2, 9, 14, { fill: look.backpack, seed: s + 12, width: 2, overshoot: 1 });
    // head with hair, hats, glasses …
    head(ctx, neckX + lean * 0.3, hy, 7.5, look, s + 8, false);
    // scarf
    var scarf = look.scarf || o.scarf;
    if (scarf) line(ctx, neckX - 4, neckY + 1, neckX + 5 - 9 * dir, neckY + 5, { seed: s + 10, width: 3.2, color: scarf });
    // coffee cup in the front hand, otherwise a briefcase
    if (look.cup && pose !== "push") {
      rect(ctx, neckX + 9 * dir - 3, neckY + 8, 7, 8, { fill: COLORS.white, seed: s + 13, width: 1.6, overshoot: 0.5 });
      line(ctx, neckX + 9 * dir - 1, neckY + 5, neckX + 9 * dir + 1, neckY + 2, { seed: s + 14, width: 1.2, color: COLORS.pencil, passes: 1 });
    } else if ((o.bag || look.bag) && !look.backpack && pose !== "push") {
      rect(ctx, neckX - 4 - 12 * dir, neckY + 12, 9, 7, { fill: look.bag || o.bag, seed: s + 11, width: 1.6, overshoot: 1 });
    }
  }

  // A head with optional hair / hat / glasses / headphones / beard.
  // r = radius; face = draw eyes and smile (for bigger portraits)
  function head(ctx, x, y, r, look, seed, face) {
    look = look || {};
    var w = Math.max(1.6, r * 0.33);
    var ink = { seed: seed + 1, width: w * 1.1, wobble: r * 0.06 };
    // things behind the head
    if (look.hair === "long") {
      line(ctx, x - r * 0.9, y - r * 0.3, x - r * 1.05, y + r * 1.1, Object.assign({}, ink, { seed: seed + 2 }));
      line(ctx, x + r * 0.9, y - r * 0.3, x + r * 1.05, y + r * 1.1, Object.assign({}, ink, { seed: seed + 3 }));
    }
    if (look.hair === "pony") {
      line(ctx, x + r * 0.7, y - r * 0.5, x + r * 1.7, y + r * 0.5, Object.assign({}, ink, { seed: seed + 4, width: w * 1.6 }));
    }
    circle(ctx, x, y, r, r, { fill: COLORS.white, seed: seed, width: w });
    // hair on top
    if (look.hair === "short" || look.hair === "long" || look.hair === "pony") {
      line(ctx, x - r * 0.85, y - r * 0.45, x + r * 0.85, y - r * 0.7, Object.assign({}, ink, { seed: seed + 5, width: w * 1.3 }));
      line(ctx, x - r * 0.6, y - r * 0.8, x + r * 0.6, y - r * 0.95, Object.assign({}, ink, { seed: seed + 6 }));
    }
    if (look.hair === "bun") {
      circle(ctx, x, y - r * 1.15, r * 0.42, r * 0.38, { fill: COLORS.ink, seed: seed + 7, width: w * 0.8 });
      line(ctx, x - r * 0.8, y - r * 0.55, x + r * 0.8, y - r * 0.6, Object.assign({}, ink, { seed: seed + 8 }));
    }
    // hats
    if (look.hat === "cap") {
      ctx.fillStyle = look.hatColor || COLORS.teal;
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.35, r * 1.02, r * 0.8, 0, Math.PI, Math.PI * 2); ctx.fill();
      line(ctx, x - r * 1.05, y - r * 0.35, x + r * 1.8, y - r * 0.3, Object.assign({}, ink, { seed: seed + 9, width: w * 1.2 }));
    }
    if (look.hat === "beanie") {
      rect(ctx, x - r * 1.02, y - r * 1.15, r * 2.04, r * 0.85, { fill: look.hatColor || COLORS.red, seed: seed + 10, width: w * 0.9, overshoot: r * 0.1 });
      circle(ctx, x, y - r * 1.3, r * 0.3, r * 0.3, { fill: COLORS.white, seed: seed + 11, width: w * 0.8 });
    }
    // face (only for bigger portraits)
    if (face) {
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.02, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.02, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = w * 0.7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(x, y + r * 0.2, r * 0.35, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }
    if (look.glasses) {
      circle(ctx, x - r * 0.38, y - r * 0.02, r * 0.3, r * 0.27, { seed: seed + 12, width: w * 0.7 });
      circle(ctx, x + r * 0.38, y - r * 0.02, r * 0.3, r * 0.27, { seed: seed + 13, width: w * 0.7 });
    }
    if (look.beard) {
      ctx.fillStyle = "rgba(43,43,43,0.85)";
      ctx.beginPath(); ctx.arc(x, y + r * 0.1, r * 0.92, 0.12 * Math.PI, 0.88 * Math.PI); ctx.closePath(); ctx.fill();
      if (face) {
        ctx.strokeStyle = COLORS.white; ctx.lineWidth = w * 0.6;
        ctx.beginPath(); ctx.arc(x, y + r * 0.22, r * 0.3, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      }
    }
    if (look.headphones) {
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = w * 1.1; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(x, y, r * 1.18, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      rect(ctx, x - r * 1.35, y - r * 0.3, r * 0.5, r * 0.75, { fill: look.headphones, seed: seed + 14, width: w * 0.7, overshoot: 0 });
      rect(ctx, x + r * 0.85, y - r * 0.3, r * 0.5, r * 0.75, { fill: look.headphones, seed: seed + 15, width: w * 0.7, overshoot: 0 });
    }
  }

  // Generic suitcase (w x h), feet at y
  function suitcase(ctx, x, y, w, h, color, seed) {
    rect(ctx, x, y - h, w, h - 4, { fill: color, seed: seed, width: 2.4 });
    line(ctx, x + w * 0.3, y - h, x + w * 0.35, y - h - 7, { seed: seed + 20, width: 2 });
    line(ctx, x + w * 0.35, y - h - 7, x + w * 0.65, y - h - 7, { seed: seed + 21, width: 2 });
    line(ctx, x + w * 0.65, y - h - 7, x + w * 0.7, y - h, { seed: seed + 22, width: 2 });
    circle(ctx, x + 5, y - 2, 3, 3, { fill: COLORS.ink, seed: seed + 23, width: 1.5 });
    circle(ctx, x + w - 5, y - 2, 3, 3, { fill: COLORS.ink, seed: seed + 24, width: 1.5 });
  }

  // A fantasy train car (not modelled on any real vehicle), top-left at (x, y)
  function car(ctx, x, y, w, h, o) {
    o = o || {};
    var s = o.seed || 40;
    rect(ctx, x, y, w, h, { fill: COLORS.white, seed: s, width: 2.8 });
    rect(ctx, x + 2, y + h * 0.62, w - 4, 9, { fill: COLORS.teal, stroke: false, seed: s + 5 });
    var winW = 34, gap = 14;
    for (var wx = x + 14, i = 0; wx < x + w - winW - 6; wx += winW + gap, i++) {
      if (o.door != null && wx + winW > x + o.door - 6 && wx < x + o.door + o.doorW + 6) continue;
      rect(ctx, wx, y + 14, winW, 26, { fill: COLORS.tealWash, seed: s + 10 + i, width: 2 });
    }
    if (o.door != null) {
      rect(ctx, x + o.door, y + 10, o.doorW, h - 10, {
        fill: o.doorOpen ? COLORS.ink : COLORS.red, seed: s + 30, width: 2.4,
        hatch: o.doorOpen ? null : "rgba(184,28,19,0.5)"
      });
    }
    if (o.label) {
      circle(ctx, x + w / 2, y - 16, 15, 13, { fill: o.labelFill || COLORS.white, seed: s + 40, width: 2.2 });
      text(ctx, o.label, x + w / 2, y - 15, { size: 17 });
    }
    circle(ctx, x + 22, y + h + 6, 7, 7, { fill: COLORS.paper, seed: s + 50, width: 2.4 });
    circle(ctx, x + w - 22, y + h + 6, 7, 7, { fill: COLORS.paper, seed: s + 51, width: 2.4 });
  }

  BB.sketch = {
    C: COLORS, line: line, path: path, rect: rect, circle: circle, hatch: hatch, text: text,
    paper: paper, ground: ground, stickman: stickman, head: head, suitcase: suitcase, car: car
  };
})();
