// Player characters: hand-drawn stick-figure looks. Chosen once at the start (js/ui-profile.js).
// The portrait appears on claimed tiles; the look is used for the runner in the mini-games.

(function () {
  var BB = window.BB;
  var C = BB.sketch.C;

  var LIST = [
    { id: "pendlerin", name: "Pendlerin",     look: { hair: "pony", scarf: C.red, bag: C.teal } },
    { id: "kaffee",    name: "Kaffee-Fan",    look: { hair: "short", cup: true, scarf: C.teal } },
    { id: "rucksack",  name: "Rucksack-Profi", look: { hat: "cap", hatColor: C.teal, backpack: C.yellow, scarf: C.purple } },
    { id: "leseratte", name: "Leseratte",     look: { hair: "bun", glasses: true, scarf: C.teal, bag: C.red } },
    { id: "musik",     name: "Kopfhörer",     look: { hair: "long", headphones: C.red, scarf: C.yellow } },
    { id: "muetze",    name: "Mütze & Bart",  look: { hat: "beanie", hatColor: C.red, beard: true, scarf: C.teal, bag: C.yellow } }
  ];

  function get(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }

  // Portrait: head and shoulders on a small round "sticker"
  function drawPortrait(ctx, id, size) {
    var a = get(id), s = size / 64;
    ctx.save();
    ctx.scale(s, s);
    BB.sketch.circle(ctx, 32, 32, 29, 29, { fill: C.tealWash, seed: 3, width: 2.4 });
    // shoulders
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(14, 60); ctx.quadraticCurveTo(32, 40, 50, 60); ctx.stroke();
    if (a.look.scarf) BB.sketch.line(ctx, 24, 46, 40, 47, { seed: 5, width: 5, color: a.look.scarf });
    BB.sketch.head(ctx, 32, 28, 14, a.look, 11, true);
    ctx.restore();
  }

  var cache = {};
  function portraitUrl(id) {
    if (cache[id]) return cache[id];
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    drawPortrait(c.getContext("2d"), id, 128);
    cache[id] = c.toDataURL("image/png");
    return cache[id];
  }

  function current() {
    var p = BB.profile.load();
    return get(p.avatar);
  }

  BB.avatars = { list: LIST, get: get, current: current, portraitUrl: portraitUrl, drawPortrait: drawPortrait };
})();
