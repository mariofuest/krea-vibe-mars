// Seeded random numbers: the same seed always gives the same sequence.
// Used so a monthly board looks identical on every device, even offline.
// Works in the browser (BB.rng) and in Node tests (require).

(function (root, factory) {
  var mod = factory();
  if (typeof module === "object" && module.exports) module.exports = mod;
  else { root.BB = root.BB || {}; root.BB.rng = mod; }
})(typeof self !== "undefined" ? self : this, function () {
  // FNV-1a string hash -> 32-bit unsigned int
  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // mulberry32: small, fast, good enough for a game
  function create(seed) {
    var a = (typeof seed === "string" ? hashString(seed) : seed) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  return { create: create, hashString: hashString };
});
