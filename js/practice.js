// Practice ground ("Übungsplatz"): play every mini-game for fun, with personal best times.
// Best times are kept on this device; later they can feed the "Mini-Game-Highscore" category.

(function () {
  var BB = window.BB;
  var KEY = "bb-best";

  function loadAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }

  // run: { level, ms, attempts } -> keeps the fastest time and counts wins
  function record(run) {
    var all = loadAll();
    var b = all[run.level] || { ms: null, wins: 0 };
    b.wins++;
    if (b.ms == null || run.ms < b.ms) b.ms = run.ms;
    // games with their own score (e.g. fewest taps): keep the lowest
    var def = BB.jump.level(run.level);
    if (def && def.scoreKey && run.score && run.score[def.scoreKey] != null) {
      var v = run.score[def.scoreKey];
      var better = def.scoreHigher ? v > b.score : v < b.score;
      if (b.score == null || better) b.score = v;
    }
    all[run.level] = b;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
    render();
    return b;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render() {
    var list = document.getElementById("practice-list");
    if (!list) return;
    list.textContent = "";
    var all = loadAll();
    Object.keys(BB.fields.MVP_LEVELS).forEach(function (id) {
      var def = BB.jump.level(id);
      if (!def) return;
      var b = all[id];
      var btn = el("button", "practice-item");
      btn.type = "button";
      btn.appendChild(el("span", "practice-name", def.name));
      var info;
      if (!b) info = "noch nicht geschafft";
      else if (def.scoreKey && b.score != null) info = def.scoreLabel(b.score);
      else if (def.fixedTime) info = "geschafft ✓ " + b.wins + "×";
      else info = "Bestzeit " + (b.ms / 1000).toFixed(1) + " s";
      btn.appendChild(el("span", "practice-best" + (b ? " has-best" : ""), info));
      btn.addEventListener("click", function () {
        BB.jump.play(id, { practice: true }).then(function (run) {
          if (!run) return;
          var before = all[id] && all[id].ms;
          var nb = record(run);
          if (!def.fixedTime && !def.scoreKey && before != null && nb.ms === run.ms && run.ms < before) {
            BB.announce("Neue Bestzeit bei „" + def.name + "“: " + (run.ms / 1000).toFixed(1) + " s!");
          }
        });
      });
      list.appendChild(btn);
    });
  }

  BB.best = { record: record, all: loadAll };
  BB.practice = { init: render, render: render };
})();
