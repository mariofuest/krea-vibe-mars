// Bahn-Bingo: wiring. Feature code lives in its own files under js/.

var BB = window.BB || (window.BB = {});

(function () {
  // Announcement banner ("Durchsage")
  var annText = document.querySelector(".announcement-text");
  var annBox = document.querySelector(".announcement");
  var annTimer = null;
  // a different friendly announcement every time the app opens
  var GREETINGS = [
    "Information zu Ihrem Spiel: Bahn-Bingo funktioniert auch ohne Netz. Wir bitten um Ihr Verständnis.",
    "Wegen einer Verzögerung im Betriebsablauf beginnt Ihr Spiel heute pünktlich.",
    "Bitte beachten Sie: Das Bingo hält heute in umgekehrter Wagenreihung.",
    "Wir begrüßen Sie herzlich an Bord. Kaffee gibt es heute nur virtuell, Trost aber reichlich.",
    "Information: Ihr Anschluss wartet. Zumindest dieser hier.",
    "Reisende mit Funkloch: Ihre Felder werden später nachgereicht. Das ist ein Feature."
  ];
  var DEFAULT_ANN = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  annText.textContent = DEFAULT_ANN;
  BB.announce = function (text) {
    annText.textContent = text;
    annBox.classList.add("announcement-new");
    clearTimeout(annTimer);
    annTimer = setTimeout(function () {
      annBox.classList.remove("announcement-new");
    }, 1200);
    annBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  BB.announce.reset = function () { annText.textContent = DEFAULT_ANN; };

  // Online / offline indicator, plus how many actions wait for sync
  var net = document.getElementById("net");
  var waiting = 0;
  function updateNet() {
    var online = navigator.onLine;
    var label = online ? "Online" : "Funkloch";
    if (waiting) label += " · " + waiting + " warten";
    net.textContent = label;
    net.title = waiting ? waiting + " Aktionen warten auf den Sync" : "";
    net.classList.toggle("offline", !online);
  }
  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);
  updateNet();

  BB.sync.onChange(function (count) { waiting = count; updateNet(); });
  document.addEventListener("bb-synced", function () { BB.uiBoard.reload(); });

  BB.uiBoard.init().then(function () { BB.sync.kick(); });
  BB.uiProfile.init();
  BB.practice.init();
  BB.backend.init();
  BB.uiTeam.init();

  // Developer helper: index.html#play=<level> opens that mini-game right away (for browser checks)
  var devPlay = /#play=(\w+)/.exec(location.hash);
  if (devPlay && BB.jump.has(devPlay[1])) {
    var welcome = document.getElementById("welcome");
    if (welcome.open) welcome.close();
    BB.jump.play(devPlay[1], { practice: true });
    setTimeout(function () {
      var ov = document.querySelector(".jump-overlay");
      if (ov) ov.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    }, 200);
  }
  document.addEventListener("bb-profile", function () { BB.uiBoard.reload(); });

  // Offline support: register the service worker (needs http(s), e.g. Live Server or GitHub Pages)
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (err) {
        console.warn("Service worker not registered:", err);
      });
    });
  }
})();
