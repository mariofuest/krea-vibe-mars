// Level "Bahn-Quiz" (Personal fehlt): 4 random questions per round from js/quiz-data.js.
// Tap an answer; then a short explanation appears; tap again for the next question.
// 3 of 4 correct = field won. Otherwise: new round with new questions.

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var ROUND = 4, NEED = 3;
  var BOX = [
    { x: 10, y: 166, w: 166, h: 88 }, { x: 184, y: 166, w: 166, h: 88 },
    { x: 10, y: 262, w: 166, h: 88 }, { x: 184, y: 262, w: 166, h: 88 }
  ];

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // split text into lines that fit maxW with the current ctx.font
  function wrap(ctx, text, maxW) {
    var words = String(text).split(" "), lines = [], line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }
  function drawLines(ctx, text, x, y, maxW, size, lineH, opts) {
    opts = opts || {};
    ctx.save();
    ctx.font = (opts.bold ? "700 " : "") + size + "px " + (opts.title ? "Caveat, 'Patrick Hand', cursive" : "'Patrick Hand', 'Segoe Print', sans-serif");
    var lines = wrap(ctx, text, maxW);
    ctx.fillStyle = opts.color || C.ink;
    ctx.textAlign = opts.align || "left";
    ctx.textBaseline = "top";
    var top = opts.vcenter != null ? opts.vcenter - (lines.length * lineH) / 2 : y;
    lines.forEach(function (l, i) { ctx.fillText(l, x, top + i * lineH); });
    ctx.restore();
    return lines.length;
  }

  // build one round: 4 different questions, multiple-choice options shuffled
  function buildRound(rand) {
    var all = BB.quizData;
    var picks = shuffle(all.map(function (_, i) { return i; }), rand).slice(0, ROUND);
    return picks.map(function (qi) {
      var q = all[qi];
      var order = q.kind === "wissen" ? shuffle([0, 1, 2, 3], rand) : [0, 1, 2, 3];
      return {
        q: q.q, explain: q.explain, kind: q.kind,
        options: order.map(function (k) { return q.options[k]; }),
        answer: order.indexOf(q.answer)
      };
    });
  }

  J.register("quiz", {
    name: "Bahn-Quiz",
    scoreKey: "correct",
    scoreHigher: true,                       // more correct answers = better
    scoreLabel: function (v) { return "Bestwert " + v + " von " + ROUND + " richtig"; },
    hint: "Tippe die richtige Antwort. Mit " + NEED + " von " + ROUND + " richtigen gehört das Feld dir.",
    create: function (rand) {
      return { qs: buildRound(rand), i: 0, phase: "ask", chosen: -1, correct: 0, results: [], wait: 0 };
    },
    score: function (s) { return { correct: s.correct }; },
    winText: function (s) {
      return s.correct === ROUND ? "4 von 4 richtig. Du bist ein echter Bahn-Profi!" : s.correct + " von " + ROUND + " richtig. Das Feld gehört dir!";
    },
    update: function (s, dt, tap) {
      if (s.wait > 0) s.wait -= dt;
      if (!tap) return;
      var cur = s.qs[s.i];
      if (s.phase === "ask") {
        if (tap.x == null) return;
        for (var k = 0; k < BOX.length; k++) {
          var b = BOX[k];
          if (tap.x >= b.x && tap.x <= b.x + b.w && tap.y >= b.y && tap.y <= b.y + b.h) {
            s.chosen = k;
            var ok = k === cur.answer;
            if (ok) s.correct++;
            s.results.push(ok);
            s.phase = "explain";
            s.wait = 0.4;                    // no accidental double tap
            return;
          }
        }
        return;
      }
      if (s.phase === "explain" && s.wait <= 0) {
        s.i++;
        s.chosen = -1;
        s.phase = "ask";
        if (s.i >= ROUND) {
          if (s.correct >= NEED) return { win: true };
          s.i = ROUND - 1;                   // keep the last question on screen behind the message
          s.phase = "explain";
          return { fail: "Nur " + s.correct + " von " + ROUND + " richtig. Mit " + NEED + " Richtigen ist das Feld deins. Neue Fragen?" };
        }
      }
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 3) * 31;
      K.paper(ctx, S, S, 0);
      var cur = s.qs[Math.min(s.i, ROUND - 1)];

      // progress: one circle per question
      K.text(ctx, "Frage " + Math.min(s.i + 1, ROUND) + " von " + ROUND, 12, 16, { size: 16, align: "left", color: C.pencil });
      for (var r = 0; r < ROUND; r++) {
        var res = s.results[r];
        K.circle(ctx, 268 + r * 24, 16, 8, 8, { fill: res === true ? C.green : (res === false ? C.red : C.white), seed: 4000 + r, width: 1.8 });
      }

      if (s.phase === "ask") {
        drawLines(ctx, cur.q, 14, 38, 332, 20, 24);
      } else {
        var ok = s.chosen === cur.answer;
        K.rect(ctx, 8, 32, 344, 124, { fill: ok ? "#DDF3E6" : "#FBE0DD", seed: 4100 + boil, width: 2.2 });
        K.text(ctx, ok ? "Richtig!" : "Leider falsch.", 20, 52, { size: 28, title: true, bold: true, align: "left", color: ok ? C.tealDark : C.red });
        drawLines(ctx, cur.explain, 20, 72, 322, 17, 20);
      }

      // answer boxes
      for (var k = 0; k < BOX.length; k++) {
        var b = BOX[k];
        var fill = C.white, width = 2.4;
        if (s.phase === "explain") {
          if (k === cur.answer) { fill = "#DDF3E6"; width = 4; }
          else if (k === s.chosen) fill = "#FBE0DD";
          else fill = "#F3EFE6";
        }
        K.rect(ctx, b.x, b.y, b.w, b.h, { fill: fill, seed: 4200 + k * 7 + boil, width: width });
        drawLines(ctx, cur.options[k], b.x + b.w / 2, 0, b.w - 18, cur.options[k].length > 22 ? 15 : 19, cur.options[k].length > 22 ? 18 : 22,
          { align: "center", vcenter: b.y + b.h / 2 });
        if (s.phase === "explain" && k === cur.answer) K.text(ctx, "✓", b.x + b.w - 14, b.y + 14, { size: 22, color: C.tealDark });
        if (s.phase === "explain" && k === s.chosen && k !== cur.answer) K.text(ctx, "✗", b.x + b.w - 14, b.y + 14, { size: 22, color: C.red });
      }
    },
    hud: function (s) {
      if (s.phase === "explain") return "Tippen = weiter";
      return "Richtig bisher: " + s.correct + " · gebraucht: " + NEED;
    }
  });
})();
