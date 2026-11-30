// Board screen: departure-board tiles, score display and the field sheet (claim a field).

(function () {
  var BB = window.BB;
  var ACTION_LABEL = { photo: "Foto", creative: "Text", jump: "Spiel", free: "Antippen" };
  var STATE_LABEL = { open: "offen", submitted: "eingereicht", confirmed: "bestätigt" };
  var TEXT_MAX = 280;

  var ids, period;
  var claimsByCell = {};
  var openUrls = [];
  var lastBingos = null;   // to notice a new bingo

  // Big hand-drawn "BINGO!" for a moment
  function celebrate(count) {
    var box = el("div", "bingo-burst");
    box.setAttribute("role", "status");
    box.appendChild(el("span", "bingo-word", count > 1 ? count + "× BINGO!" : "BINGO!"));
    box.appendChild(el("span", "bingo-plus", "+50 Punkte"));
    ["✦", "★", "✦", "★", "✦"].forEach(function (c, k) { box.appendChild(el("span", "bingo-star bingo-star-" + k, c)); });
    document.body.appendChild(box);
    try { if (navigator.vibrate) navigator.vibrate([60, 80, 60, 80, 120]); } catch (e) {}
    setTimeout(function () { box.classList.add("bingo-out"); }, 1700);
    setTimeout(function () { box.remove(); }, 2200);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function button(cls, text, onClick) {
    var b = el("button", "btn " + cls, text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  function stateOf(i) {
    var c = claimsByCell[i];
    if (!c) return "open";
    return c.confirmed ? "confirmed" : "submitted";
  }
  function states() {
    var s = [];
    for (var i = 0; i < ids.length; i++) s.push(stateOf(i));
    return s;
  }

  function reload() {
    return BB.claims.forPeriod(period).then(function (list) {
      // claims belong to a field (not a tile position), so they survive layout changes
      claimsByCell = {};
      list.sort(function (a, b) { return a.createdAt - b.createdAt; }).forEach(function (c) {
        var i = ids.indexOf(c.fieldId);
        if (i >= 0) claimsByCell[i] = c;
      });
      render();
    });
  }

  function renderHeader(score, st) {
    var d = new Date();
    document.getElementById("disp-month").textContent = period;
    document.getElementById("disp-title").textContent = "Dein Bahn-Jahr " + period;
    var done = st.filter(function (s) { return s === "confirmed"; }).length;
    document.getElementById("disp-sub").textContent =
      done + (done === 1 ? " Feld" : " Felder") + " · " + score.bingos + (score.bingos === 1 ? " Bingo" : " Bingos");
    document.getElementById("disp-points").textContent = score.total;
    var pend = document.getElementById("disp-pending");
    pend.textContent = score.pending ? "+" + score.pending + " offen" : "";
    pend.hidden = !score.pending;
  }

  function render() {
    var st = states();
    var score = BB.board.score(ids, st);
    var inBingo = {};
    score.bingoLines.forEach(function (line) { line.forEach(function (i) { inBingo[i] = true; }); });

    var grid = document.getElementById("board");
    grid.textContent = "";
    var me = BB.profile.load();
    var avatarUrl = me.avatar ? BB.avatars.portraitUrl(me.avatar) : null;
    ids.forEach(function (id, i) {
      var f = BB.fields.byId(id);
      var s = st[i];
      var tile = el("button", "tile tile-" + s + (f.free ? " tile-free" : "") + (f.blank ? " tile-blank" : "") + (inBingo[i] ? " in-bingo" : ""));
      tile.type = "button";
      tile.dataset.index = i;

      // blank tiles show the announcement the player wrote, or a big "+" while empty
      var title = f.title;
      if (f.blank && claimsByCell[i] && claimsByCell[i].text) {
        var txt = claimsByCell[i].text;
        title = "„" + (txt.length > 48 ? txt.slice(0, 46) + "…" : txt) + "“";
      }
      if (f.blank && s === "open") title = "+ " + title;
      tile.appendChild(el("span", "tile-title", title));
      // bottom line: action (or state) on the left, points on the right
      var a = BB.fields.mvpAction(f);
      var foot = el("span", "tile-foot");
      foot.appendChild(el("span", "tile-bottom", s === "open" ? ACTION_LABEL[a.type] : STATE_LABEL[s]));
      foot.appendChild(el("span", "tile-points", BB.fields.pointsOf(f)));
      tile.appendChild(foot);
      // your character sticker on claimed tiles
      if (s !== "open" && avatarUrl) {
        var av = el("img", "tile-avatar");
        av.src = avatarUrl;
        av.alt = "";
        tile.appendChild(av);
      }
      tile.setAttribute("aria-label", f.title + ", " + STATE_LABEL[s]);
      grid.appendChild(tile);
    });

    renderHeader(score, st);
    if (lastBingos !== null && score.bingos > lastBingos) celebrate(score.bingos);
    lastBingos = score.bingos;
    return score;
  }

  // ---------- sheet ----------

  function closeSheet() {
    var dlg = document.getElementById("sheet");
    if (dlg.open) dlg.close();
  }
  function releaseUrls() {
    openUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    openUrls = [];
  }

  function afterSubmit(i, before) {
    return reload().then(function () {
      closeSheet();
      var after = BB.board.score(ids, states());
      var msg = navigator.onLine
        ? "Eingereicht! Jetzt fehlt nur noch ein Kollege, der es bestätigt."
        : "Eingereicht und sicher gespeichert. Wird gesendet, sobald wieder Netz da ist.";
      if (after.pendingBingos > before.pendingBingos) msg = "Bingo in Sicht! Sobald die Felder bestätigt sind, gibt's +50.";
      BB.announce(msg);
    });
  }

  function submit(i, data) {
    var before = BB.board.score(ids, states());
    data.period = period;
    data.month = BB.board.monthKey();
    data.fieldId = ids[i];
    data.cell = i;
    return BB.claims.submit(data).then(function () { return afterSubmit(i, before); }, function (err) {
      console.error(err);
      BB.announce("Speichern hat nicht geklappt. Bitte nochmal versuchen.");
    });
  }

  function photoForm(i, body) {
    var blob = null;
    var label = el("label", "btn btn-primary", "Foto aufnehmen");
    var input = el("input");
    input.type = "file";
    input.accept = "image/*";
    input.setAttribute("capture", "environment");
    input.className = "visually-hidden";
    label.appendChild(input);

    var preview = el("div", "photo-preview");
    preview.hidden = true;
    var send = button("btn-secondary", "Einreichen", function () {
      if (blob) { send.disabled = true; submit(i, { type: "photo", photoBlob: blob }); }
    });
    send.disabled = true;

    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      label.firstChild.textContent = "Wird verkleinert …";
      BB.photo.compress(file).then(function (b) {
        blob = b;
        releaseUrls();
        var url = URL.createObjectURL(b);
        openUrls.push(url);
        preview.textContent = "";
        var img = el("img");
        img.src = url;
        img.alt = "Dein Foto";
        preview.appendChild(img);
        preview.appendChild(el("span", "sheet-note", Math.round(b.size / 1024) + " KB, ohne Standortdaten"));
        preview.hidden = false;
        label.firstChild.textContent = "Anderes Foto";
        send.disabled = false;
      }, function () {
        label.firstChild.textContent = "Foto aufnehmen";
        BB.announce("Das Bild konnte nicht gelesen werden. Versuch ein anderes.");
      });
    });

    body.appendChild(label);
    body.appendChild(preview);
    body.appendChild(send);
  }

  function textForm(i, body) {
    var ta = el("textarea", "text-input");
    ta.maxLength = TEXT_MAX;
    ta.rows = 4;
    ta.placeholder = "Deine Antwort …";
    var count = el("span", "sheet-note text-count", "0 / " + TEXT_MAX);
    var send = button("btn-secondary", "Einreichen", function () {
      var t = ta.value.trim();
      if (t) { send.disabled = true; submit(i, { type: "creative", text: t }); }
    });
    send.disabled = true;
    ta.addEventListener("input", function () {
      count.textContent = ta.value.length + " / " + TEXT_MAX;
      send.disabled = !ta.value.trim();
    });
    body.appendChild(ta);
    body.appendChild(count);
    body.appendChild(send);
  }

  function jumpForm(i, body, action) {
    if (!BB.jump) {
      body.appendChild(el("p", "sheet-note", "Das Mini-Spiel ist noch nicht da."));
      return;
    }
    var lvl = BB.jump.level(action.level);
    body.appendChild(el("p", "sheet-note", (lvl ? lvl.hint + " " : "") + "Daneben? Sofort nochmal."));
    body.appendChild(button("btn-primary", "Los geht's", function () {
      closeSheet();
      BB.jump.play(action.level).then(function (run) {
        if (run) BB.best.record(run);
        if (run) submit(i, { type: "jump", run: run });
      });
    }));
  }

  function showClaim(i, claim, body) {
    var st = stateOf(i);
    body.appendChild(el("p", "sheet-status status-" + st,
      st === "confirmed" ? "Bestätigt. Zählt voll." : "Eingereicht. Wartet auf einen Kollegen, der es bestätigt."));
    body.appendChild(el("p", "sheet-note", claim.synced ? "Gesendet." : "Noch auf diesem Gerät. Wird gesendet, sobald Netz da ist."));

    if (claim.text) body.appendChild(el("blockquote", "claim-text", claim.text));
    if (claim.run) body.appendChild(el("p", "claim-text", "Geschafft in " + (claim.run.ms / 1000).toFixed(1) + " s"));
    if (claim.photoId) {
      var wrap = el("div", "photo-preview");
      body.appendChild(wrap);
      BB.claims.photoUrl(claim.photoId).then(function (url) {
        if (!url) return;
        openUrls.push(url);
        var img = el("img");
        img.src = url;
        img.alt = "Dein Foto";
        wrap.appendChild(img);
      });
    }

    if (!claim.synced) {
      body.appendChild(button("btn-ghost", "Zurückziehen", function () {
        BB.claims.withdraw(claim).then(reload).then(closeSheet);
      }));
    }
    if (!claim.confirmed && !(BB.backend && BB.backend.user())) {
      // TEST ONLY until colleagues can confirm (Phase 5)
      body.appendChild(button("btn-ghost btn-test", "Test: Bestätigung durch Kollegen simulieren", function () {
        BB.claims.simulateConfirm(claim).then(reload).then(closeSheet);
      }));
    }
  }

  function openSheet(i) {
    releaseUrls();
    var f = BB.fields.byId(ids[i]);
    var a = BB.fields.mvpAction(f);
    var dlg = document.getElementById("sheet");
    var body = document.getElementById("sheet-body");
    body.textContent = "";

    body.appendChild(el("p", "sheet-kicker", f.free
      ? BB.fields.FREE_POINTS + " Punkte · zählt fürs Bingo"
      : f.category + " · " + BB.fields.pointsOf(f) + " Punkte"));
    body.appendChild(el("h2", "sheet-title", f.title));

    var claim = claimsByCell[i];
    if (claim) {
      showClaim(i, claim, body);
    } else {
      body.appendChild(el("p", "sheet-action", (a.type === "free" ? "" : ACTION_LABEL[a.type] + ": ") + a.prompt));
      if (a.type === "free") body.appendChild(button("btn-primary", "Ich bin drin. Abhaken!", function () { submit(i, { type: "free" }); }));
      else if (a.type === "photo") photoForm(i, body);
      else if (a.type === "creative") textForm(i, body);
      else if (a.type === "jump") jumpForm(i, body, a);
    }

    if (!dlg.open) dlg.showModal();
  }

  function init() {
    period = BB.board.periodKey();
    ids = BB.board.layout();

    document.getElementById("board").addEventListener("click", function (e) {
      var tile = e.target.closest(".tile");
      if (tile) openSheet(Number(tile.dataset.index));
    });

    var dlg = document.getElementById("sheet");
    document.getElementById("sheet-close").addEventListener("click", closeSheet);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeSheet(); });
    dlg.addEventListener("close", releaseUrls);

    render();
    return reload();
  }

  BB.uiBoard = { init: init, reload: reload };
})();
