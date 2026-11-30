// Level "Klimaanlage reparieren" (Klimaanlage kaputt): drag the four parts of the cooling cycle
// to the right place in the loop before the car gets too hot. Each slot has a clue what happens there.
// One joke part doesn't belong anywhere. A wrong drop costs 2 °C.
//   Verdichter -> Verflüssiger -> Expansionsventil -> Verdampfer -> (back to Verdichter)

(function () {
  var J = BB.jump, K = BB.sketch, C = K.C, U = J.util;
  var S = U.S;
  var START_T = 26, MAX_T = 35, RISE = 0.6, PENALTY = 2;

  var SLOTS = [
    { id: "verdichter",   x: 20,  y: 52,  clue: "presst das Gas zusammen, es wird heiß" },
    { id: "verfluessiger", x: 190, y: 52,  clue: "gibt die Wärme nach draußen ab" },
    { id: "ventil",       x: 190, y: 176, clue: "lässt den Druck ab, es wird eiskalt" },
    { id: "verdampfer",   x: 20,  y: 176, clue: "holt die Wärme aus dem Wagen" }
  ];
  var SLOT_W = 140, SLOT_H = 74;
  var PARTS = [
    { id: "verdichter", name: "Verdichter" },
    { id: "verfluessiger", name: "Verflüssiger" },
    { id: "ventil", name: "Expansions­ventil" },
    { id: "verdampfer", name: "Verdampfer" },
    { id: "joke", name: "Heizlüfter" }
  ];
  var CARD_W = 66, CARD_H = 52, CARD_Y = 292;

  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function home(i) { return { x: 6 + i * (CARD_W + 4), y: CARD_Y }; }
  function inside(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  function drawCard(ctx, part, x, y, seed, lifted) {
    K.rect(ctx, x, y, CARD_W, CARD_H, { fill: lifted ? "#FFF6C7" : C.white, seed: seed, width: lifted ? 3 : 2.2 });
    ctx.save();
    ctx.font = "13px 'Patrick Hand', sans-serif";
    ctx.fillStyle = C.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var words = part.name.split("­");
    if (words.length > 1) { ctx.fillText(words[0] + "-", x + CARD_W / 2, y + CARD_H / 2 - 8); ctx.fillText(words[1], x + CARD_W / 2, y + CARD_H / 2 + 8); }
    else ctx.fillText(part.name, x + CARD_W / 2, y + CARD_H / 2);
    ctx.restore();
  }

  J.register("aircon", {
    name: "Klimaanlage reparieren",
    hint: "Zieh jedes Teil an die Stelle im Kreislauf, die zum Hinweis passt. Eins gehört nirgendwo hin!",
    winText: function () { return "Läuft wieder! So funktioniert jede Klimaanlage: zusammenpressen, Wärme raus, entspannen, Kälte rein."; },
    create: function (rand) {
      var order = shuffle(PARTS, rand);
      var cards = order.map(function (p, i) { var h = home(i); return { part: p, x: h.x, y: h.y, home: i, placed: null }; });
      var slots = SLOTS.map(function (sl) { return { id: sl.id, x: sl.x, y: sl.y, clue: sl.clue, filled: false }; });
      return { slots: slots, cards: cards, temp: START_T, drag: null, msg: "", msgT: 0, done: 0, cool: 0 };
    },
    update: function (s, dt, tap, t, input) {
      if (s.msgT > 0) s.msgT -= dt;
      if (s.done < 4) s.temp += RISE * dt;
      else { s.cool += dt; s.temp -= 4 * dt; if (s.cool > 1.2) return { win: true }; }
      if (s.temp >= MAX_T) return { fail: MAX_T + " °C im Wagen! Die Fahrgäste schmelzen dahin." };

      if (!input) return;
      // pick up a card
      if (input.pressed && !s.drag) {
        for (var i = s.cards.length - 1; i >= 0; i--) {
          var c = s.cards[i];
          if (c.placed) continue;
          if (inside(input.pressed, { x: c.x, y: c.y, w: CARD_W, h: CARD_H })) {
            s.drag = { card: c, dx: input.pressed.x - c.x, dy: input.pressed.y - c.y };
            break;
          }
        }
      }
      if (s.drag && input.pos) { s.drag.card.x = input.pos.x - s.drag.dx; s.drag.card.y = input.pos.y - s.drag.dy; }
      // drop it
      if (s.drag && (input.released || !input.down)) {
        var card = s.drag.card, drop = input.released || input.pos;
        s.drag = null;
        var slot = null;
        s.slots.forEach(function (sl) { if (drop && inside(drop, { x: sl.x, y: sl.y, w: SLOT_W, h: SLOT_H })) slot = sl; });
        if (slot && !slot.filled && slot.id === card.part.id) {
          card.placed = slot; slot.filled = true;
          card.x = slot.x + SLOT_W - CARD_W - 6; card.y = slot.y + SLOT_H - CARD_H - 4;
          s.done++;
          s.msg = "Passt!"; s.msgT = 0.8;
        } else {
          if (slot) {
            s.temp += PENALTY;
            s.msg = card.part.id === "joke" ? "Ein Heizlüfter? Wirklich?" : "Passt da nicht hin.";
            s.msgT = 1.2;
          }
          var h = home(card.home); card.x = h.x; card.y = h.y;
        }
      }
    },
    draw: function (ctx, s, t) {
      var boil = Math.floor(t * 4) * 47;
      K.paper(ctx, S, S, 0);
      // the loop with arrows
      ctx.save();
      ctx.strokeStyle = s.done >= 4 ? C.teal : C.pencil; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -t * (s.done >= 4 ? 40 : 6);
      ctx.strokeRect(95, 89, 170, 124);
      ctx.restore();
      K.text(ctx, "→", 180, 82, { size: 24, color: C.red });
      K.text(ctx, "↓", 280, 150, { size: 24, color: C.red });
      K.text(ctx, "←", 180, 222, { size: 24, color: C.teal });
      K.text(ctx, "↑", 80, 150, { size: 24, color: C.teal });
      K.text(ctx, "heiß", 180, 100, { size: 13, color: C.red });
      K.text(ctx, "kalt", 180, 236, { size: 13, color: C.tealDark });
      // slots
      s.slots.forEach(function (sl, i) {
        K.rect(ctx, sl.x, sl.y, SLOT_W, SLOT_H, { fill: sl.filled ? "#DDF3E6" : "#F3EFE6", seed: 5100 + i + boil, width: 2.2 });
        ctx.save();
        ctx.font = "13px 'Patrick Hand', sans-serif"; ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.textBaseline = "top";
        var words = sl.clue.split(" "), line = "", y = sl.y + 6, maxW = sl.filled ? 74 : SLOT_W - 12;
        words.forEach(function (w) {
          var test = line ? line + " " + w : w;
          if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, sl.x + 6, y); y += 15; line = w; } else line = test;
        });
        if (line) ctx.fillText(line, sl.x + 6, y);
        ctx.restore();
      });
      // thermometer
      var frac = Math.max(0, Math.min(1, (s.temp - 20) / (MAX_T - 20)));
      K.rect(ctx, 336, 30, 14, 220, { fill: C.white, seed: 5200, width: 2 });
      ctx.fillStyle = frac > 0.7 ? C.red : (frac > 0.45 ? C.yellow : C.teal);
      ctx.fillRect(338, 30 + 220 * (1 - frac), 10, 220 * frac);
      K.text(ctx, s.temp.toFixed(1) + " °C", 300, 18, { size: 16, color: frac > 0.7 ? C.red : C.ink });
      // cards (dragged one on top)
      s.cards.forEach(function (c, i) { if (!s.drag || s.drag.card !== c) drawCard(ctx, c.part, c.x, c.y, 5300 + i + boil, false); });
      if (s.drag) drawCard(ctx, s.drag.card.part, s.drag.card.x, s.drag.card.y, 5390 + boil, true);
      if (s.msgT > 0) K.text(ctx, s.msg, 180, 270, { size: 20, title: true, bold: true, color: s.msg === "Passt!" ? C.tealDark : C.red });
    },
    hud: function (s) { return s.done >= 4 ? "Kühlt ab …" : "Teile eingebaut: " + s.done + " / 4"; }
  });

  BB.jump.airconSlots = SLOTS;   // for automated checks
})();
