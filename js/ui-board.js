// Board screen: departure-board tiles, score display and the field detail sheet.
// Phase 1: field states are a local demo (tap "Demo: Status wechseln"). Phase 2 replaces this with real claims.

(function () {
  var BB = window.BB;
  var MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var ACTION_LABEL = { photo: "Foto", creative: "Text", jump: "Spiel" };
  var STATE_LABEL = { open: "offen", submitted: "eingereicht", confirmed: "bestätigt" };
  var NEXT_STATE = { open: "submitted", submitted: "confirmed", confirmed: "open" };

  var ids, states, month, demoKey;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function loadStates() {
    try { var s = JSON.parse(localStorage.getItem(demoKey)); if (s && s.length === 16) return s; } catch (e) {}
    return new Array(16).fill("open");
  }
  function saveStates() {
    try { localStorage.setItem(demoKey, JSON.stringify(states)); } catch (e) {}
  }

  function renderHeader(score) {
    var d = new Date();
    document.getElementById("disp-month").textContent = MONTHS[d.getMonth()].slice(0, 3);
    document.getElementById("disp-title").textContent = "Dein Board · " + MONTHS[d.getMonth()] + " " + d.getFullYear();
    var done = states.filter(function (s) { return s === "confirmed"; }).length;
    document.getElementById("disp-sub").textContent =
      done + (done === 1 ? " Feld" : " Felder") + " · " + score.bingos + (score.bingos === 1 ? " Bingo" : " Bingos");
    document.getElementById("disp-points").textContent = score.total;
    var pend = document.getElementById("disp-pending");
    pend.textContent = score.pending ? "+" + score.pending + " offen" : "";
    pend.hidden = !score.pending;
  }

  function render() {
    var score = BB.board.score(ids, states);
    var inBingo = {};
    score.bingoLines.forEach(function (line) { line.forEach(function (i) { inBingo[i] = true; }); });

    var grid = document.getElementById("board");
    grid.textContent = "";
    ids.forEach(function (id, i) {
      var f = BB.fields.byId(id);
      var st = f.free ? "confirmed" : states[i];
      var tile = el("button", "tile tile-" + st + (f.free ? " tile-free" : "") + (inBingo[i] ? " in-bingo" : ""));
      tile.type = "button";
      tile.dataset.index = i;

      var top = el("span", "tile-top");
      top.appendChild(el("span", "tile-rarity rarity-" + (f.rarity || "free"),
        f.free ? "gratis" : BB.fields.RARITY[f.rarity].label));
      if (!f.free) top.appendChild(el("span", "tile-points", BB.fields.RARITY[f.rarity].points));
      tile.appendChild(top);

      tile.appendChild(el("span", "tile-title", f.title));

      var a = BB.fields.mvpAction(f);
      tile.appendChild(el("span", "tile-bottom", f.free ? "✓" : (st === "open" ? ACTION_LABEL[a.type] : STATE_LABEL[st])));

      tile.setAttribute("aria-label", f.title + ", " + (f.free ? "Gratis-Feld" : STATE_LABEL[st]));
      grid.appendChild(tile);
    });

    renderHeader(score);
  }

  function openSheet(i) {
    var f = BB.fields.byId(ids[i]);
    var dlg = document.getElementById("sheet");
    var body = document.getElementById("sheet-body");
    body.textContent = "";

    body.appendChild(el("p", "sheet-kicker", f.free ? "Gratis-Feld" : f.category + " · " + BB.fields.RARITY[f.rarity].label + " · " + BB.fields.RARITY[f.rarity].points + " Punkte"));
    body.appendChild(el("h2", "sheet-title", f.title));

    if (f.free) {
      body.appendChild(el("p", null, "Der Zug fährt. Das allein ist schon ein Feld wert. Zählt automatisch."));
    } else {
      var a = BB.fields.mvpAction(f);
      body.appendChild(el("p", "sheet-action", ACTION_LABEL[a.type] + ": " + a.prompt));
      if (a.type === "photo") body.appendChild(el("p", "sheet-note", "Bitte keine fremden Personen fotografieren."));
      body.appendChild(el("p", "sheet-status", "Status: " + STATE_LABEL[states[i]]));
      body.appendChild(el("p", "sheet-note", "Freispielen kommt in Phase 2. Zum Ausprobieren kannst du den Status hier durchschalten."));

      var demo = el("button", "btn btn-secondary", "Demo: Status wechseln");
      demo.type = "button";
      demo.addEventListener("click", function () {
        states[i] = NEXT_STATE[states[i]];
        saveStates();
        render();
        openSheet(i);
      });
      body.appendChild(demo);
    }

    if (!dlg.open) dlg.showModal();
  }

  function init() {
    var profile = BB.profile.load();
    month = BB.board.monthKey();
    demoKey = "bb-demo-states-" + month;
    ids = BB.board.generateBoard(profile.boardSeed, month);
    states = loadStates();

    document.getElementById("board").addEventListener("click", function (e) {
      var tile = e.target.closest(".tile");
      if (tile) openSheet(Number(tile.dataset.index));
    });

    var dlg = document.getElementById("sheet");
    document.getElementById("sheet-close").addEventListener("click", function () { dlg.close(); });
    // tap on the dark backdrop closes the sheet
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

    render();
  }

  BB.uiBoard = { init: init };
})();
