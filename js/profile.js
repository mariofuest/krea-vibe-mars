// Local profile: name, chosen character and a random board seed, kept on this device.
// Phase 4 will store the same data in the Supabase profile so it survives a device change.

(function () {
  var BB = window.BB || (window.BB = {});
  var KEY = "bb-profile";
  var cached = null;

  function randomId() {
    var a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function persist(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: lives for this visit only */ }
  }

  function load() {
    if (cached) return cached;
    var p = null;
    try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) { p = null; }
    if (!p || !p.boardSeed) {
      p = { boardSeed: randomId(), name: "", avatar: "" };
      persist(p);
    }
    cached = p;
    return p;
  }

  // changes: { name?, avatar? }
  function save(changes) {
    var p = load();
    if (changes.name != null) p.name = String(changes.name).trim().slice(0, 24);
    if (changes.avatar != null) p.avatar = changes.avatar;
    persist(p);
    document.dispatchEvent(new CustomEvent("bb-profile", { detail: p }));
    return p;
  }

  function isComplete() {
    var p = load();
    return !!(p.name && p.avatar);
  }

  BB.profile = { load: load, save: save, isComplete: isComplete };
})();
