// Extra points outside the board: comfort reactions and the dead-zone ("Funkloch") bonus.
// Pure functions, tested in tests/scoring.test.js.

(function (root, factory) {
  var mod = factory();
  if (typeof module === "object" && module.exports) module.exports = mod;
  else { root.BB = root.BB || {}; root.BB.scoring = mod; }
})(typeof self !== "undefined" ? self : this, function () {
  var COMFORT_POINTS = 5;
  var COMFORT_MAX_PER_CLAIM = 20;
  var DEADZONE_MINUTES_PER_POINT = 10;
  var DEADZONE_MAX = 30;

  // Points one person gets for comforting one claim
  function comfortPoints(reactionCount) {
    return Math.min(COMFORT_MAX_PER_CLAIM, Math.max(0, reactionCount) * COMFORT_POINTS);
  }

  // Bonus for how long a claim waited offline (computed at sync; only the result is stored)
  function deadZoneBonus(queuedAtMs, syncedAtMs) {
    var minutes = Math.max(0, (syncedAtMs - queuedAtMs) / 60000);
    return Math.min(DEADZONE_MAX, Math.floor(minutes / DEADZONE_MINUTES_PER_POINT));
  }

  return {
    COMFORT_POINTS: COMFORT_POINTS, COMFORT_MAX_PER_CLAIM: COMFORT_MAX_PER_CLAIM,
    DEADZONE_MAX: DEADZONE_MAX,
    comfortPoints: comfortPoints, deadZoneBonus: deadZoneBonus
  };
});
