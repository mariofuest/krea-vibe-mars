// Sync: sends the queue whenever there is network.
// Until the backend exists (Phase 4) there is no sender, so everything waits safely in the queue.

(function () {
  var BB = window.BB;
  var sender = null;       // function (item, extras) -> Promise; set by the backend module later
  var listeners = [];

  function notify() {
    BB.claims.queue.all().then(function (items) {
      listeners.forEach(function (fn) { fn(items.length, !!sender); });
    });
  }

  function kick() {
    if (!sender || !navigator.onLine) { notify(); return Promise.resolve(); }
    return BB.claims.queue.process(sender).then(function (r) {
      notify();
      if (r.sent) document.dispatchEvent(new CustomEvent("bb-synced", { detail: r }));
    }, notify);
  }

  BB.sync = {
    kick: kick,
    setSender: function (fn) { sender = fn; kick(); },
    onChange: function (fn) { listeners.push(fn); notify(); }
  };

  window.addEventListener("online", kick);
  setInterval(kick, 60000);
})();
