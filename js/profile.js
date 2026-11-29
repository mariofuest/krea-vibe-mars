// Local profile: a random board seed kept on this device.
// Phase 4 will store the same seed in the Supabase profile so the board survives a device change.

(function () {
  var BB = window.BB || (window.BB = {});
  var KEY = "bb-profile";

  function randomId() {
    var a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function load() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) { p = null; }
    if (!p || !p.boardSeed) {
      p = { boardSeed: randomId(), name: "" };
      try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: seed lives for this visit only */ }
    }
    return p;
  }

  BB.profile = { load: load };
})();
