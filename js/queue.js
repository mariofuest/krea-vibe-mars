// Sync queue: actions made offline wait here until there is network.
// Storage-agnostic: pass a store with put(item), all(), remove(id) (all may return promises).
// Browser uses IndexedDB (js/db.js), tests use an in-memory store.

(function (root, factory) {
  var isNode = typeof module === "object" && module.exports;
  var scoring = isNode ? require("./scoring.js") : root.BB.scoring;
  var mod = factory(scoring);
  if (isNode) module.exports = mod;
  else root.BB.queue = mod;
})(typeof self !== "undefined" ? self : this, function (scoring) {
  var BASE_RETRY_MS = 5000;
  var MAX_RETRY_MS = 5 * 60 * 1000;

  function backoff(attempts) {
    return Math.min(MAX_RETRY_MS, BASE_RETRY_MS * Math.pow(2, Math.max(0, attempts - 1)));
  }

  function newId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function createQueue(store) {
    var running = null;

    function all() {
      return Promise.resolve(store.all()).then(function (items) {
        return items.slice().sort(function (a, b) { return a.queuedAt - b.queuedAt || (a.seq || 0) - (b.seq || 0); });
      });
    }

    var seq = 0;
    // kind: e.g. "claim"; ref: id of the thing to send (e.g. claim id)
    function enqueue(kind, ref, now) {
      var t = now == null ? Date.now() : now;
      var item = { id: newId(), kind: kind, ref: ref, queuedAt: t, seq: seq++, attempts: 0, nextAttemptAt: t };
      return Promise.resolve(store.put(item)).then(function () { return item; });
    }

    // Remove queued items for a ref (e.g. a withdrawn claim)
    function removeRef(ref) {
      return all().then(function (items) {
        return Promise.all(items.filter(function (i) { return i.ref === ref; })
          .map(function (i) { return store.remove(i.id); }));
      });
    }

    // send(item, extras) must return a promise; extras.deadZoneBonus is computed here at sync time.
    // Items are sent oldest first. On the first failure we stop (probably no network) and retry later.
    function process(send, now) {
      if (running) return running;
      var t = now == null ? Date.now() : now;
      var result = { sent: 0, failed: 0, remaining: 0 };

      running = all().then(function (items) {
        var due = items.filter(function (i) { return i.nextAttemptAt <= t; });
        result.remaining = items.length;

        function next(k) {
          if (k >= due.length) return result;
          var item = due[k];
          var extras = { deadZoneBonus: scoring.deadZoneBonus(item.queuedAt, t) };
          return Promise.resolve().then(function () { return send(item, extras); }).then(function () {
            result.sent++;
            result.remaining--;
            return Promise.resolve(store.remove(item.id)).then(function () { return next(k + 1); });
          }, function () {
            result.failed++;
            item.attempts++;
            item.nextAttemptAt = t + backoff(item.attempts);
            return Promise.resolve(store.put(item)).then(function () { return result; });
          });
        }
        return next(0);
      }).then(function (r) { running = null; return r; }, function (e) { running = null; throw e; });

      return running;
    }

    return { enqueue: enqueue, all: all, removeRef: removeRef, process: process };
  }

  function memoryStore() {
    var map = {};
    return {
      put: function (item) { map[item.id] = JSON.parse(JSON.stringify(item)); },
      all: function () { return Object.keys(map).map(function (k) { return JSON.parse(JSON.stringify(map[k])); }); },
      remove: function (id) { delete map[id]; }
    };
  }

  return { createQueue: createQueue, memoryStore: memoryStore, backoff: backoff };
});
