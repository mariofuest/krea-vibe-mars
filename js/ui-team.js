// Team section ("Stellwerk"): log in, "Ich steige ein", who is on the road,
// colleagues' fields with "Glaub ich dir" / "Fake?", comfort reactions and the comment thread.

(function () {
  var BB = window.BB;
  var REACTIONS = [
    { kind: "kaffee", icon: "☕", label: "Kaffee" },
    { kind: "umarmung", icon: "🤗", label: "Umarmung" },
    { kind: "meetingplatz", icon: "💺", label: "Platz im Meeting freigehalten" }
  ];
  var sentTo = null, busy = false, onTrip = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(cls, text, fn) {
    var b = el("button", "btn " + cls, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  // turn Supabase error messages into something understandable
  function explain(e) {
    var msg = String((e && (e.message || e.error_description || e.code)) || e || "");
    var wait = /after (\d+) seconds?/i.exec(msg);
    if (wait) return "Bitte " + wait[1] + " Sekunden warten, dann nochmal versuchen (Schutz vor zu vielen Mails).";
    if (/rate limit|over_email_send_rate_limit|too many/i.test(msg) || (e && e.status === 429)) {
      return "Gerade wurden zu viele Anmelde-Mails verschickt. Bitte später nochmal versuchen (etwa in einer Stunde).";
    }
    if (/token has expired|invalid|otp/i.test(msg)) return "Der Code stimmt nicht oder ist abgelaufen. Fordere einfach einen neuen an.";
    if (/email.*invalid|invalid.*email/i.test(msg)) return "Diese E-Mail-Adresse wird nicht angenommen.";
    return "Das hat nicht geklappt (" + msg.slice(0, 80) + ").";
  }
  function fail(e) {
    console.warn(e);
    BB.announce(navigator.onLine ? explain(e) : "Gerade kein Netz. Das Team ist erreichbar, sobald du wieder online bist.");
  }

  function box() { return document.getElementById("team"); }

  // ---------- logged out ----------
  function renderLogin() {
    var b = box();
    b.textContent = "";
    b.appendChild(el("h2", "section-title", "Team"));
    b.appendChild(el("p", "section-sub", "Melde dich mit deiner E-Mail an. Dann sehen Kollegen deine Felder, können sie bestätigen und dich trösten."));
    var card = el("div", "team-card");
    var input = el("input", "text-input");
    input.type = "email"; input.placeholder = "deine@email.de"; input.autocomplete = "email";
    if (sentTo) input.value = sentTo;
    card.appendChild(input);
    card.appendChild(btn("btn-primary", sentTo ? "Link nochmal schicken" : "Anmelde-Link schicken", function () {
      var email = input.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { BB.announce("Bitte eine gültige E-Mail-Adresse eingeben."); return; }
      BB.backend.sendLoginLink(email).then(function () {
        sentTo = email;
        BB.announce("Link ist unterwegs. Schau in dein Postfach (auch im Spam-Ordner).");
        renderLogin();
      }, fail);
    }));
    if (sentTo) {
      card.appendChild(el("p", "sheet-note", "Klick auf den Link in der Mail. Steht in der Mail ein Code, kannst du ihn auch hier eingeben:"));
      var code = el("input", "text-input");
      code.inputMode = "numeric"; code.placeholder = "Code aus der Mail"; code.maxLength = 10;
      card.appendChild(code);
      card.appendChild(btn("btn-secondary", "Mit Code anmelden", function () {
        BB.backend.verifyCode(sentTo, code.value.trim()).then(function () { BB.announce("Angemeldet. Willkommen im Team!"); }, fail);
      }));
    }
    b.appendChild(card);
  }

  // ---------- logged in ----------
  function claimCard(c, data, nameOf, profOf) {
    var f = BB.fields.byId(c.field_id);
    var card = el("article", "team-claim");
    var head = el("div", "team-claim-head");
    var p = profOf[c.user_id];
    if (p && p.avatar) { var img = el("img", "team-avatar"); img.src = BB.avatars.portraitUrl(p.avatar); img.alt = ""; head.appendChild(img); }
    var who = el("div");
    who.appendChild(el("strong", null, nameOf(c.user_id)));
    who.appendChild(el("span", "team-field", f ? BB.fields.plainTitle(f) : c.field_id));
    head.appendChild(who);
    card.appendChild(head);

    if (c.text_content) card.appendChild(el("blockquote", "claim-text", c.text_content));
    if (c.run && c.run.ms) card.appendChild(el("p", "sheet-note", "Mini-Spiel geschafft in " + (c.run.ms / 1000).toFixed(1) + " s"));
    if (c.type === "free") card.appendChild(el("p", "sheet-note", "Ist eingestiegen. Der Zug fährt!"));
    if (c.photo_path) {
      var wrap = el("div", "photo-preview");
      card.appendChild(wrap);
      BB.backend.photoUrl(c.photo_path).then(function (url) {
        if (!url) return;
        var im = el("img"); im.src = url; im.alt = "Foto von " + nameOf(c.user_id); im.loading = "lazy"; wrap.appendChild(im);
      });
    }

    var mine = (c.confirmations || []).filter(function (x) { return x.user_id === data.me; })[0];
    var glaub = (c.confirmations || []).filter(function (x) { return x.verdict === "glaub"; }).length;
    var fake = (c.confirmations || []).filter(function (x) { return x.verdict === "fake"; }).length;
    var row = el("div", "team-actions");
    var g = btn(mine && mine.verdict === "glaub" ? "btn-secondary" : "btn-ghost", "Glaub ich dir" + (glaub ? " · " + glaub : ""), function () {
      BB.backend.confirmClaim(c.id, "glaub").then(refresh, fail);
    });
    var fk = btn(mine && mine.verdict === "fake" ? "btn-primary" : "btn-ghost", "Fake?" + (fake ? " · " + fake : ""), function () {
      BB.backend.confirmClaim(c.id, "fake").then(refresh, fail);
    });
    row.appendChild(g); row.appendChild(fk);
    card.appendChild(row);

    var reacts = el("div", "team-reactions");
    REACTIONS.forEach(function (r) {
      var n = (c.reactions || []).filter(function (x) { return x.kind === r.kind; }).length;
      var done = (c.reactions || []).some(function (x) { return x.kind === r.kind && x.user_id === data.me; });
      var b = el("button", "react" + (done ? " react-done" : ""), r.icon + (n ? " " + n : ""));
      b.type = "button";
      b.title = r.label;
      b.setAttribute("aria-label", r.label);
      b.disabled = done;
      b.addEventListener("click", function () {
        BB.backend.react(c.id, r.kind).then(function () { BB.announce(r.label + " geschickt. +5 Punkte fürs Trösten!"); refresh(); }, fail);
      });
      reacts.appendChild(b);
    });
    card.appendChild(reacts);

    // the friendly "Fake?" thread
    if (fake || (c.comments || []).length) {
      var thread = el("div", "team-thread");
      (c.comments || []).forEach(function (cm) {
        var line = el("p", "team-comment");
        line.appendChild(el("strong", null, nameOf(cm.user_id) + ": "));
        line.appendChild(document.createTextNode(cm.body));
        thread.appendChild(line);
      });
      var inp = el("input", "text-input team-comment-input");
      inp.placeholder = "Kommentar (freundlich bleiben 😉)"; inp.maxLength = 280;
      thread.appendChild(inp);
      thread.appendChild(btn("btn-ghost", "Senden", function () {
        var t = inp.value.trim();
        if (t) BB.backend.comment(c.id, t).then(refresh, fail);
      }));
      card.appendChild(thread);
    }
    return card;
  }

  function renderTeam(data) {
    var b = box();
    b.textContent = "";
    b.appendChild(el("h2", "section-title", "Team"));

    var me = (data.profiles || []).filter(function (p) { return p.id === data.me; })[0];
    onTrip = !!(me && me.on_trip);
    var trip = el("div", "team-card");
    trip.appendChild(btn(onTrip ? "btn-secondary" : "btn-primary", onTrip ? "Ich bin angekommen" : "Ich steige ein", function () {
      BB.backend.setOnTrip(!onTrip).then(function () {
        BB.announce(onTrip ? "Willkommen zurück!" : "Gute Fahrt! Das Team sieht jetzt: Du bist unterwegs.");
        refresh();
      }, fail);
    }));
    trip.appendChild(el("p", "sheet-note", "Kollegen sehen nur, dass du unterwegs bist. Keine Uhrzeiten, keine Strecken."));
    b.appendChild(trip);

    var profOf = {};
    (data.profiles || []).forEach(function (p) { profOf[p.id] = p; });
    function nameOf(id) { return profOf[id] ? profOf[id].name : "Jemand"; }

    var onRoad = (data.profiles || []).filter(function (p) { return p.on_trip && p.id !== data.me; });
    var road = el("p", "team-road");
    road.textContent = onRoad.length
      ? onRoad.map(function (p) { return p.name; }).join(", ") + (onRoad.length === 1 ? " ist" : " sind") + " gerade unterwegs."
      : "Gerade ist niemand aus dem Team unterwegs.";
    b.appendChild(road);

    b.appendChild(el("h3", "team-sub", "Felder der Kollegen"));
    if (!data.claims.length) b.appendChild(el("p", "sheet-note", "Noch keine Felder von Kollegen. Sobald jemand etwas einreicht, erscheint es hier."));
    data.claims.forEach(function (c) { b.appendChild(claimCard(c, data, nameOf, profOf)); });

    var foot = el("div", "team-foot");
    foot.appendChild(btn("btn-ghost", "Aktualisieren", refresh));
    foot.appendChild(btn("btn-ghost", "Abmelden", function () { BB.backend.signOut(); }));
    b.appendChild(foot);
  }

  function refresh() {
    if (!BB.backend.available()) { box().hidden = true; return; }
    box().hidden = false;
    if (!BB.backend.user()) { renderLogin(); return; }
    if (busy) return;
    busy = true;
    BB.backend.teamData().then(function (data) {
      busy = false;
      renderTeam(data);
      BB.backend.pullMyConfirmations().then(function () { BB.uiBoard.reload(); }).catch(function () {});
    }, function (e) {
      busy = false;
      var b = box();
      b.textContent = "";
      b.appendChild(el("h2", "section-title", "Team"));
      b.appendChild(el("p", "sheet-note", navigator.onLine ? "Das Team konnte nicht geladen werden." : "Gerade kein Netz. Das Team erscheint, sobald du wieder online bist."));
      // the technical reason, small, so it can be passed on when asking for help
      if (navigator.onLine && e) b.appendChild(el("p", "team-error", "Grund: " + (e.message || e.code || String(e))));
      b.appendChild(btn("btn-ghost", "Nochmal versuchen", refresh));
      console.warn(e);
    });
  }

  function init() {
    if (!BB.backend.available()) { box().hidden = true; return; }
    BB.backend.onChange(refresh);
    window.addEventListener("online", refresh);
    refresh();
  }

  BB.uiTeam = { init: init, refresh: refresh };
})();
