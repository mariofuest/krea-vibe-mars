// Level "Stellwerk" (Stellwerksstörung): a small track network with 3 switches and 4 stations.
// Coloured trains come out of the tunnel, several at once, faster and faster.
// Tap a switch to flip it; a train follows the switch position when it reaches it.
// Each train must reach the station with its colour (and symbol). Every flip affects all trains,
// so you have to plan ahead. 7 trains home = win; 3 wrong ones are allowed, the 4th ends it.
// Bonus: no mistakes = 3 stars.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var GOAL = 7, LIVES = 3, SW_R = 26;

  // network: entry -> S1 -> (S2 | S3) -> stations
  var NODES = {
    E:  { x: -30, y: 180 },
    S1: { x: 96,  y: 180, sw: true },
    S2: { x: 196, y: 100, sw: true },
    S3: { x: 196, y: 262, sw: true },
    D0: { x: 300, y: 52 }, D1: { x: 300, y: 146 }, D2: { x: 300, y: 216 }, D3: { x: 300, y: 310 }
  };
  // from each switch: [up branch, down branch]
  var NEXT = { E: ["S1", "S1"], S1: ["S2", "S3"], S2: ["D0", "D1"], S3: ["D2", "D3"] };
  var STATIONS = [
    { node: "D0", name: "Bad Pünktlich", color: C.red, sym: "circle" },
    { node: "D1", name: "Wartenberg", color: C.teal, sym: "square" },
    { node: "D2", name: "Haltestadt", color: C.yellow, sym: "triangle" },
    { node: "D3", name: "Umsteige-Süd", color: C.purple, sym: "star" }
  ];

  // smooth path from node a to node b (sampled points + cumulative length)
  function segment(a, b) {
    var A = NODES[a], B = NODES[b], pts = [], n = 24;
    var mx = A.x + (B.x - A.x) * 0.55;
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      // cubic: leave horizontally, arrive horizontally
      var x = u * u * u * A.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * B.x;
      var y = u * u * u * A.y + 3 * u * u * t * A.y + 3 * u * t * t * B.y + t * t * t * B.y;
      pts.push({ x: x, y: y });
    }
    var len = [0];
    for (var k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    return { from: a, to: b, pts: pts, len: len, total: len[len.length - 1] };
  }
  var SEGS = {};
  Object.keys(NEXT).forEach(function (a) { NEXT[a].forEach(function (b) { SEGS[a + ">" + b] = SEGS[a + ">" + b] || segment(a, b); }); });

  function pointAt(seg, d) {
    for (var i = 1; i < seg.len.length; i++) {
      if (seg.len[i] >= d) {
        var f = (d - seg.len[i - 1]) / Math.max(0.001, seg.len[i] - seg.len[i - 1]);
        var a = seg.pts[i - 1], b = seg.pts[i];
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(b.y - a.y, b.x - a.x) };
      }
    }
    var l = seg.pts[seg.pts.length - 1];
    return { x: l.x, y: l.y, ang: 0 };
  }

  function drawSymbol(ctx, sym, x, y, r, fill, seed) {
    if (sym === "circle") K.circle(ctx, x, y, r, r, { fill: fill, seed: seed, width: 1.8 });
    else if (sym === "square") K.rect(ctx, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, { fill: fill, seed: seed, width: 1.8, overshoot: 1 });
    else if (sym === "triangle") {
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
    } else {
      ctx.fillStyle = fill; ctx.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
    }
  }

  J.register("switch", {
    name: "Weichen stellen",
    hint: "Tippe die Weichen (rote Kreise) zum Umstellen. Jeder Zug muss in den Bahnhof seiner Farbe. " + GOAL + " Züge, 3 Fehler erlaubt.",
    winText: function (s) {
      var stars = s.mistakes === 0 ? "★★★" : (s.mistakes === 1 ? "★★☆" : "★☆☆");
      return stars + "  " + GOAL + " Züge sicher angekommen" + (s.mistakes ? " (" + s.mistakes + " Fehler)." : ", ohne einen Fehler. Stellwerks-Profi!");
    },
    create: function (rand) {
      return { rand: rand, sw: { S1: 0, S2: 0, S3: 0 }, trains: [], next: 0.6, spawned: 0, home: 0, lives: LIVES, mistakes: 0,
        pops: [], last: [], flash: {} };
    },
    update: function (s, dt, tap, t) {
      // flip a switch
      if (tap && tap.x != null) {
        ["S1", "S2", "S3"].forEach(function (id) {
          if (Math.hypot(tap.x - NODES[id].x, tap.y - NODES[id].y) < SW_R + 14) { s.sw[id] = 1 - s.sw[id]; s.flash[id] = 0.25; }
        });
      } else if (tap) {
        s.sw.S1 = 1 - s.sw.S1;   // keyboard: flips the first switch
      }
      Object.keys(s.flash).forEach(function (k) { s.flash[k] -= dt; });

      // new trains, more and faster over time
      s.next -= dt;
      var tooClose = s.trains.some(function (tr) { return tr.seg.from === "E" && tr.d < 70; });
      if (s.next <= 0 && !tooClose && s.spawned < GOAL + LIVES + 2) {
        var st = STATIONS[Math.floor(s.rand() * STATIONS.length)];
        if (s.last.length === 2 && s.last[0] === st && s.last[1] === st) st = STATIONS[(STATIONS.indexOf(st) + 1) % 4];
        s.last.unshift(st); s.last.length = Math.min(2, s.last.length);
        s.trains.push({ st: st, seg: SEGS["E>S1"], d: 0, speed: 62 + s.spawned * 3.2 });
        s.spawned++;
        s.next = Math.max(1.5, 2.7 - s.spawned * 0.12);
      }

      // move trains along the network
      for (var i = s.trains.length - 1; i >= 0; i--) {
        var tr = s.trains[i];
        tr.d += tr.speed * dt;
        if (tr.d < tr.seg.total) continue;
        var at = tr.seg.to;
        if (NEXT[at]) {
          var extra = tr.d - tr.seg.total;
          tr.seg = SEGS[at + ">" + NEXT[at][s.sw[at]]];
          tr.d = extra;
          continue;
        }
        // arrived at a station
        s.trains.splice(i, 1);
        var p = NODES[at];
        if (at === tr.st.node) {
          s.home++;
          s.pops.push({ x: p.x - 20, y: p.y - 20, text: "✓", color: C.tealDark, life: 0.8 });
          if (s.home >= GOAL) return { win: true };
        } else {
          s.lives--; s.mistakes++;
          s.pops.push({ x: p.x - 30, y: p.y - 20, text: "Falscher Bahnhof!", color: C.red, life: 1.1 });
          if (s.lives < 0) return { fail: "Vier Züge im falschen Bahnhof. Das Stellwerk geht in die Pause." };
        }
      }
      s.pops.forEach(function (q) { q.life -= dt; q.y -= 18 * dt; });
      s.pops = s.pops.filter(function (q) { return q.life > 0; });
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 4) * 43;
      K.paper(ctx, S, S, 0);
      // tracks (double lines with sleepers)
      Object.keys(SEGS).forEach(function (key, k) {
        var seg = SEGS[key];
        ctx.save();
        ctx.strokeStyle = "rgba(139,133,122,0.55)"; ctx.lineWidth = 1.2;
        for (var d = 6; d < seg.total; d += 14) {
          var p = pointAt(seg, d), nx = -Math.sin(p.ang) * 7, ny = Math.cos(p.ang) * 7;
          ctx.beginPath(); ctx.moveTo(p.x - nx, p.y - ny); ctx.lineTo(p.x + nx, p.y + ny); ctx.stroke();
        }
        ctx.restore();
        var pts = seg.pts.filter(function (_, i) { return i % 3 === 0 || i === seg.pts.length - 1; }).map(function (p) { return [p.x, p.y]; });
        K.path(ctx, pts, { seed: 9500 + k * 11, width: 2.4, wobble: 0.4, passes: 1 });
      });
      // the active branch of each switch is highlighted
      ["S1", "S2", "S3"].forEach(function (id) {
        var seg = SEGS[id + ">" + NEXT[id][s.sw[id]]];
        var pts = seg.pts.slice(0, 13).map(function (p) { return [p.x, p.y]; });
        K.path(ctx, pts, { seed: 9600, width: 9, color: "rgba(255,210,31,0.8)", wobble: 0.3, passes: 1 });
      });
      // tunnel
      K.rect(ctx, -10, 150, 42, 60, { fill: C.ink, seed: 9700, width: 2 });
      K.text(ctx, "Tunnel", 22, 140, { size: 13, color: C.pencil });
      // stations
      STATIONS.forEach(function (st, i) {
        var n = NODES[st.node];
        K.rect(ctx, n.x, n.y - 30, 56, 60, { fill: st.color, seed: 9800 + i + boil, width: 2.6 });
        drawSymbol(ctx, st.sym, n.x + 28, n.y - 4, 12, C.ink, 9810 + i);
        K.text(ctx, st.name, n.x + 28, n.y + 20, { size: 10, color: C.ink });
      });
      // switches: tap targets with an arrow showing the way
      ["S1", "S2", "S3"].forEach(function (id, i) {
        var n = NODES[id], up = s.sw[id] === 0;
        K.circle(ctx, n.x, n.y, SW_R * 0.75, SW_R * 0.75, { fill: s.flash[id] > 0 ? C.yellow : "#FBE0DD", seed: 9900 + i + boil, width: 2.6, stroke: C.red });
        K.text(ctx, up ? "↗" : "↘", n.x, n.y + 1, { size: 22, bold: true, color: C.red });
      });
      // trains: whole train in the target colour, black symbol
      s.trains.forEach(function (tr, k) {
        var p = pointAt(tr.seg, tr.d);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang);
        K.rect(ctx, -22, -11, 38, 22, { fill: tr.st.color, seed: 9950 + k, width: 2.2, overshoot: 1 });
        K.rect(ctx, 10, -8, 10, 16, { fill: tr.st.color, seed: 9960 + k, width: 1.8, overshoot: 0.5 });
        drawSymbol(ctx, tr.st.sym, -5, 0, 7, C.ink, 9970 + k);
        ctx.restore();
      });
      for (var h = 0; h < LIVES; h++) K.text(ctx, "♥", 14 + h * 20, 18, { size: 18, color: h < s.lives ? C.red : "#D9D4C7", align: "left" });
      K.text(ctx, s.home + " / " + GOAL + " angekommen", 180, 18, { size: 15, color: C.pencil });
      s.pops.forEach(function (q) { K.text(ctx, q.text, q.x, q.y, { size: q.text.length > 2 ? 16 : 26, color: q.color, bold: true }); });
    },
    hud: function (s) { return "Angekommen: " + s.home + " / " + GOAL + " · Fehler übrig: " + Math.max(0, s.lives); }
  });

  BB.jump.switchNet = { NODES: NODES, NEXT: NEXT, STATIONS: STATIONS };   // for automated checks
})();
