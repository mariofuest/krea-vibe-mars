// Bahn-Bingo: wiring. Feature code lives in its own files under js/.

var BB = window.BB || (window.BB = {});

(function () {
  // Online / offline indicator
  var net = document.getElementById("net");
  function updateNet() {
    var online = navigator.onLine;
    net.textContent = online ? "Online" : "Funkloch – läuft trotzdem";
    net.classList.toggle("offline", !online);
  }
  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);
  updateNet();

  BB.uiBoard.init();

  // Offline support: register the service worker (needs http(s), e.g. Live Server or GitHub Pages)
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (err) {
        console.warn("Service worker not registered:", err);
      });
    });
  }
})();
