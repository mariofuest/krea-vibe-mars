// Welcome screen: enter your name and pick a character. Shown on first start,
// and again when you tap your character in the top bar.

(function () {
  var BB = window.BB;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderMe() {
    var p = BB.profile.load();
    var btn = document.getElementById("me");
    if (!btn) return;
    btn.textContent = "";
    if (p.avatar) {
      var img = el("img");
      img.src = BB.avatars.portraitUrl(p.avatar);
      img.alt = "";
      btn.appendChild(img);
    }
    btn.setAttribute("aria-label", p.name ? "Profil von " + p.name + " ändern" : "Profil anlegen");
  }

  function open(firstTime) {
    var p = BB.profile.load();
    var dlg = document.getElementById("welcome");
    var body = document.getElementById("welcome-body");
    body.textContent = "";
    var chosen = p.avatar || "";

    body.appendChild(el("h2", "welcome-title", firstTime ? "Willkommen an Bord!" : "Dein Profil"));
    if (firstTime) body.appendChild(el("p", "welcome-text", "Wie heißt du, und mit wem fährst du los?"));

    var label = el("label", "welcome-label", "Dein Name");
    var input = el("input", "text-input welcome-name");
    input.type = "text";
    input.maxLength = 24;
    input.autocomplete = "given-name";
    input.placeholder = "z. B. Lisa";
    input.value = p.name || "";
    label.appendChild(input);
    body.appendChild(label);

    body.appendChild(el("p", "welcome-label", "Dein Charakter"));
    var grid = el("div", "avatar-grid");
    BB.avatars.list.forEach(function (a) {
      var b = el("button", "avatar-pick");
      b.type = "button";
      b.setAttribute("aria-pressed", a.id === chosen ? "true" : "false");
      var img = el("img");
      img.src = BB.avatars.portraitUrl(a.id);
      img.alt = "";
      b.appendChild(img);
      b.appendChild(el("span", null, a.name));
      b.addEventListener("click", function () {
        chosen = a.id;
        grid.querySelectorAll(".avatar-pick").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        update();
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);

    var go = el("button", "btn btn-primary", firstTime ? "Los geht's!" : "Speichern");
    go.type = "button";
    function update() { go.disabled = !(input.value.trim() && chosen); }
    input.addEventListener("input", update);
    go.addEventListener("click", function () {
      BB.profile.save({ name: input.value, avatar: chosen });
      dlg.close();
      renderMe();
      if (firstTime) BB.announce("Schön, dass du da bist, " + BB.profile.load().name + "! Tipp auf ein Feld, um loszulegen.");
    });
    update();
    body.appendChild(go);

    if (!firstTime) {
      if (BB.backend && BB.backend.user()) body.appendChild(signOutBlock(dlg));
      body.appendChild(deleteBlock(dlg));
      var cancel = el("button", "btn btn-ghost", "Abbrechen");
      cancel.type = "button";
      cancel.addEventListener("click", function () { dlg.close(); });
      body.appendChild(cancel);
    }
    // the first time, the dialog can't be skipped with Escape
    dlg.oncancel = firstTime ? function (e) { e.preventDefault(); } : null;
    if (!dlg.open) dlg.showModal();
    if (!p.name) setTimeout(function () { input.focus(); }, 50);
  }

  // Sign out (only needed when handing over the device), with a confirmation step
  function signOutBlock(dlg) {
    var wrap = el("div", "delete-block");
    var first = el("button", "btn btn-ghost btn-test", "Auf diesem Gerät abmelden");
    first.type = "button";
    first.addEventListener("click", function () {
      wrap.textContent = "";
      wrap.appendChild(el("p", "sheet-note", "Wirklich abmelden? Zum Wiederanmelden brauchst du eine neue Mail. Deine Felder bleiben erhalten."));
      var yes = el("button", "btn btn-primary", "Ja, abmelden");
      yes.type = "button";
      yes.addEventListener("click", function () { BB.backend.signOut().then(function () { dlg.close(); }); });
      var no = el("button", "btn btn-ghost", "Doch nicht");
      no.type = "button";
      no.addEventListener("click", function () { wrap.replaceWith(signOutBlock(dlg)); });
      wrap.appendChild(yes); wrap.appendChild(no);
    });
    wrap.appendChild(first);
    return wrap;
  }

  // "Daten löschen": everything of this person, on this device and on the server
  function deleteBlock(dlg) {
    var wrap = el("div", "delete-block");
    var first = el("button", "btn btn-ghost btn-test", "Alle meine Daten löschen");
    first.type = "button";
    first.addEventListener("click", function () {
      wrap.textContent = "";
      wrap.appendChild(el("p", "sheet-note", "Wirklich alles löschen? Profil, Felder, Fotos, Bestätigungen und Kommentare, hier und im Team. Das lässt sich nicht rückgängig machen."));
      var yes = el("button", "btn btn-primary", "Ja, alles löschen");
      yes.type = "button";
      yes.addEventListener("click", function () {
        yes.disabled = true;
        BB.backend.deleteMyData().then(function () { dlg.close(); location.reload(); }, function (e) {
          console.warn(e); yes.disabled = false; BB.announce("Löschen hat nicht geklappt. Bist du online?");
        });
      });
      var no = el("button", "btn btn-ghost", "Doch nicht");
      no.type = "button";
      no.addEventListener("click", function () { wrap.replaceWith(deleteBlock(dlg)); });
      wrap.appendChild(yes); wrap.appendChild(no);
    });
    wrap.appendChild(first);
    return wrap;
  }

  function init() {
    renderMe();
    document.getElementById("me").addEventListener("click", function () { open(false); });
    if (!BB.profile.isComplete()) open(true);
  }

  BB.uiProfile = { init: init, open: open };
})();
