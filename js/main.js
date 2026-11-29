// Bahn-Bingo: wiring. Feature code lives in its own files under js/.

var BB = window.BB || (window.BB = {});

(function () {
  // Announcement banner ("Durchsage")
  var annText = document.querySelector(".announcement-text");
  var annBox = document.querySelector(".announcement");
  var annTimer = null;
  var DEFAULT_ANN = annText.textContent;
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
