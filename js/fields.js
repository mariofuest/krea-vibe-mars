// Field pool (seed data). One entry per bingo field.
// rarity: "common" | "medium" | "rare" | "legendary"
// action: { type: "photo" | "creative" | "jump", prompt, level? }
// Jump-and-run levels that are not built yet fall back to a photo proof (see mvpAction).
// Titles contain soft hyphens (\u00AD) so long words break nicely on small tiles.

(function (root, factory) {
  var mod = factory();
  if (typeof module === "object" && module.exports) module.exports = mod;
  else { root.BB = root.BB || {}; root.BB.fields = mod; }
})(typeof self !== "undefined" ? self : this, function () {
  var RARITY = {
    common:    { label: "häufig",   points: 10,  weight: 8 },
    medium:    { label: "mittel",   points: 20,  weight: 4 },
    rare:      { label: "selten",   points: 50,  weight: 2 },
    legendary: { label: "legendär", points: 75,  weight: 1 }
  };
  var FREE_POINTS = 5;

  // Mini-game levels that exist (js/jump/level-*.js)
  var MVP_LEVELS = {
    door:       "Tür aufhalten",
    suitcase:   "Rollkoffer-Slalom",
    platform:   "Bahnsteig-Sprint",
    connection: "Anschlusszug-Sprint",
    clean:      "Toilette putzen",
    switch:     "Weichen stellen",
    quiz:       "Bahn-Quiz",
    bistro:     "Bistro-Rush",
    aircon:     "Klimaanlage reparieren",
    wordsearch: "Bahnhöfe finden"
  };

  function photo(prompt) { return { type: "photo", prompt: prompt }; }
  function creative(prompt) { return { type: "creative", prompt: prompt }; }
  function jump(level, name) { return { type: "jump", level: level, prompt: name }; }

  var C = "Verspätungsgrund", Z = "Zug-Zustand", L = "Legendär";
  // blank tiles: players write down an announcement they heard that is not on the board yet
  function blank(n) {
    return { id: "eigene-durchsage-" + n, title: "Neue Durchsage", category: "Eigene Durchsage", rarity: "medium", blank: true,
      action: creative("Welche Durchsage hast du gehört, die es hier noch nicht gibt? Schreib sie auf.") };
  }

  var POOL = [
    { id: "bereitstellung",   title: "Verspätete Bereit\u00ADstellung",       category: C, rarity: "common", action: photo("Foto der Anzeigetafel") },
    { id: "vorherige-fahrt",  title: "Verspätung aus vorheriger Fahrt", category: C, rarity: "common", action: photo("Foto der Anzeigetafel") },
    { id: "vorausfahrend",    title: "Voraus\u00ADfahrender Zug",             category: C, rarity: "common", action: jump("overtake", "Überholen") },
    { id: "anschlussreisende",title: "Warten auf Anschluss\u00ADreisende",    category: C, rarity: "common", action: jump("connection", MVP_LEVELS.connection) },
    { id: "signalstoerung",   title: "Signal\u00ADstörung",                   category: C, rarity: "medium", action: jump("signal", "Ampel-Timing") },
    { id: "stellwerk",        title: "Stellwerks\u00ADstörung",               category: C, rarity: "medium", action: jump("switch", "Weichen stellen") },
    { id: "reparatur",        title: "Reparatur am Zug",                category: C, rarity: "medium", action: jump("tools", "Werkzeug einsammeln") },
    blank(1),
    { id: "personal-fehlt",   title: "Personal fehlt",                  category: C, rarity: "medium", action: jump("quiz", "Bahn-Quiz") },
    { id: "tiere",            title: "Tiere im Gleis",                  category: C, rarity: "rare",   action: creative("Beschreib das Tier, als würdest du es zeichnen.") },
    { id: "baum",             title: "Baum auf der Strecke",            category: C, rarity: "rare",   action: jump("branches", "Äste überspringen") },
    { id: "tuerstoerung",     title: "Tür\u00ADstörung",                      category: Z, rarity: "common", action: jump("door", MVP_LEVELS.door) },
    { id: "toilette",         title: "Toilette defekt",                 category: Z, rarity: "common", action: jump("clean", MVP_LEVELS.clean) },
    { id: "bistro",           title: "Bord\u00ADbistro geschlossen",          category: Z, rarity: "common", action: jump("bistro", MVP_LEVELS.bistro) },
    { id: "steckdose",        title: "Steckdose ohne Strom",            category: Z, rarity: "common", action: photo("Foto der Steckdose") },
    { id: "reservierung",     title: "Reser\u00ADvierungs\u00ADanzeige aus",        category: Z, rarity: "common", action: photo("Foto der Anzeige") },
    { id: "wagenreihung",     title: "Wagen\u00ADreihung umgekehrt",          category: Z, rarity: "medium", action: jump("platform", MVP_LEVELS.platform) },
    { id: "gleiswechsel",     title: "Kurz\u00ADfristiger Gleis\u00ADwechsel",      category: Z, rarity: "medium", action: jump("suitcase", MVP_LEVELS.suitcase) },
    { id: "klima",            title: "Klima\u00ADanlage kaputt",              category: Z, rarity: "medium", action: jump("aircon", MVP_LEVELS.aircon) },
    { id: "wagen-fehlt",      title: "Wagen fehlt",                     category: Z, rarity: "medium", action: photo("Foto der Wagenstandsanzeige") },
    { id: "anschluss-weg",    title: "Anschluss verpasst",              category: L, rarity: "medium", action: photo("Selfie an dem Bahnhof, an dem du gestrandet bist") },
    { id: "ohne-halt",        title: "Zug fährt ohne Halt durch",       category: L, rarity: "rare",   action: jump("wordsearch", MVP_LEVELS.wordsearch) },
    { id: "endet-hier",       title: "Zug endet hier",                  category: L, rarity: "rare",   action: photo("Foto der Anzeigetafel") },
    { id: "verspaetung-1h",   title: "Verspätung > 1 h",                category: L, rarity: "rare",   action: photo("Foto der Anzeige mit der Verspätung") },
    { id: "durchsage-kreativ",title: "Kreative Durch\u00ADsage vom Personal", category: L, rarity: "rare",   action: creative("Erzähl die Durchsage nach.") },
    { id: "puenktlich",       title: "Zug pünktlich",                   category: L, rarity: "legendary", points: 20, action: photo("Foto der Anzeigetafel") },
    { id: "zu-frueh",         title: "Zug zu früh",                     category: L, rarity: "legendary", action: photo("Foto der Anzeigetafel, am besten mit Uhr") }
  ];

  // The board: the same for everyone, always in this order (some people only ride 2-4 times a year).
  // 7 rows of 4, "Zug fährt" is a normal tile. Every row mixes easy and harder fields and
  // photo / text / game actions; the last row is the "legend row".
  var BOARD_ORDER = [
    "zug-faehrt",         "bistro",            "tuerstoerung",   "klima",
    "steckdose",          "anschlussreisende", "wagenreihung",   "endet-hier",
    "eigene-durchsage-1", "reservierung",      "toilette",       "verspaetung-1h",
    "bereitstellung",     "gleiswechsel",      "wagen-fehlt",    "tiere",
    "vorherige-fahrt",    "stellwerk",         "personal-fehlt", "durchsage-kreativ",
    "vorausfahrend",      "signalstoerung",    "reparatur",      "baum",
    "anschluss-weg",      "ohne-halt",         "puenktlich",     "zu-frueh"
  ];

  // Free field: no proof needed, but the player taps it actively ("Ich bin drin"),
  // so colleagues see it and can react like on any other claim. Small points, counts for bingo.
  var FREE = { id: "zug-faehrt", title: "Zug fährt", category: "Zug fährt", rarity: null, free: true,
    action: { type: "free", prompt: "Der Zug fährt. Das allein ist schon ein Feld wert." } };

  function pointsOf(field) {
    if (!field) return 0;
    if (field.free) return FREE_POINTS;
    if (field.points != null) return field.points;      // e.g. "Zug pünktlich": legendary, but only 20
    return RARITY[field.rarity].points;
  }

  // The action actually used in the MVP: unbuilt jump levels become a photo proof.
  function mvpAction(field) {
    var a = field.action;
    if (a.type === "jump" && !MVP_LEVELS[a.level]) {
      return { type: "photo", prompt: "Foto-Beweis (Level „" + a.prompt + "“ kommt später)" };
    }
    return a;
  }

  // Title without soft hyphens (\u00AD), e.g. for messages and posts
  function plainTitle(field) { return field.title.replace(/\u00AD/g, ""); }

  function byId(id) {
    if (id === FREE.id) return FREE;
    for (var i = 0; i < POOL.length; i++) if (POOL[i].id === id) return POOL[i];
    return null;
  }

  return { RARITY: RARITY, POOL: POOL, BOARD_ORDER: BOARD_ORDER, FREE: FREE, FREE_POINTS: FREE_POINTS, MVP_LEVELS: MVP_LEVELS,
    mvpAction: mvpAction, byId: byId, plainTitle: plainTitle, pointsOf: pointsOf };
});
