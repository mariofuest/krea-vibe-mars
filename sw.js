// Service worker: keeps a copy of the whole app so it starts without internet.
// Strategy: try the network briefly (so updates arrive), fall back to the cached copy.
// When you add a new file to the app, add it to FILES and bump VERSION.

var VERSION = "bb-v17";
var FILES = [
  "./",
  "index.html",
  "style.css",
  "manifest.webmanifest",
  "assets/icon-180.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "assets/fonts/patrick-hand-latin-400.woff2",
  "assets/fonts/caveat-latin-wght.woff2",
  "lib/dexie.min.js",
  "lib/supabase.min.js",
  "js/config.js",
  "js/backend.js",
  "js/ui-team.js",
  "js/rng.js",
  "js/fields.js",
  "js/board.js",
  "js/scoring.js",
  "js/queue.js",
  "js/db.js",
  "js/profile.js",
  "js/photo.js",
  "js/claims.js",
  "js/sync.js",
  "js/jump/sketch.js",
  "js/jump/engine.js",
  "js/jump/level-door.js",
  "js/jump/level-suitcase.js",
  "js/jump/level-platform.js",
  "js/jump/level-connection.js",
  "js/jump/level-clean.js",
  "js/jump/level-switch.js",
  "js/quiz-data.js",
  "js/jump/level-quiz.js",
  "js/jump/level-bistro.js",
  "js/jump/level-aircon.js",
  "js/jump/level-wordsearch.js",
  "js/avatars.js",
  "js/ui-profile.js",
  "js/practice.js",
  "js/ui-board.js",
  "js/main.js"
];
var NETWORK_TIMEOUT_MS = 2500;

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) { return cache.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(new Promise(function (resolve) {
    var done = false;
    function fromCache() {
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (done) return;
        if (hit) { done = true; resolve(hit); }
      });
    }
    // Slow train wifi: don't wait forever, use the cached copy after a short timeout.
    var timer = setTimeout(fromCache, NETWORK_TIMEOUT_MS);

    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(VERSION).then(function (cache) { cache.put(req, copy); });
      }
      if (!done) { done = true; resolve(res); }
    }).catch(function () {
      clearTimeout(timer);
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (done) return;
        done = true;
        resolve(hit || caches.match("index.html"));
      });
    });
  }));
});
