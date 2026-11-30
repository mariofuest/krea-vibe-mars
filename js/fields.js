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
    quiz:       "Bahn-Quiz"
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
    { id: "anschlussreisende",title: "Warten auf Anschluss\u00ADreisende",    category: C, rarity: "common", action: creative("Wer kommt da wohl?") },
    { id: "signalstoerung",   title: "Signal\u00ADstörung",                   category: C, rarity: "medium", action: jump("signal", "Ampel-Timing") },
    { id: "stellwerk",        title: "Stellwerks\u00ADstörung",               category: C, rarity: "medium", action: jump("switch", "Weichen stellen") },
    { id: "reparatur",        title: "Reparatur am Zug",                category: C, rarity: "medium", action: jump("tools", "Werkzeug einsammeln") },
    { id: "neuer-grund",      title: "Ganz neuer Grund",                category: C, rarity: "medium", action: creative("Erfinde einen neuen Verspätungsgrund, den es so noch nie gab. Je kreativer, desto besser!") },
    blank(1), blank(2), blank(3),
    { id: "personal-fehlt",   title: "Personal fehlt",                  category: C, rarity: "medium", action: jump("quiz", "Bahn-Quiz") },
    { id: "tiere",            title: "Tiere im Gleis",                  category: C, rarity: "rare",   action: creative("Beschreib das Tier, als würdest du es zeichnen.") },
    { id: "baum",             title: "Baum auf der Strecke",            category: C, rarity: "rare",   action: jump("branches", "Äste überspringen") },
    { id: "tuerstoerung",     title: "Tür\u00ADstörung",                      category: Z, rarity: "common", action: jump("door", MVP_LEVELS.door) },
    { id: "toilette",         title: "Toilette defekt",                 category: Z, rarity: "common", action: jump("clean", MVP_LEVELS.clean) },
    { id: "bistro",           title: "Bord\u00ADbistro geschlossen",          category: Z, rarity: "common", action: photo("Foto des Bistros") },
    { id: "steckdose",        title: "Steckdose ohne Strom",            category: Z, rarity: "common", action: photo("Foto der Steckdose") },
    { id: "reservierung",     title: "Reser\u00ADvierungs\u00ADanzeige aus",        category: Z, rarity: "common", action: photo("Foto der Anzeige") },
    { id: "wagenreihung",     title: "Wagen\u00ADreihung umgekehrt",          category: Z, rarity: "medium", action: jump("platform", MVP_LEVELS.platform) },
    { id: "gleiswechsel",     title: "Kurz\u00ADfristiger Gleis\u00ADwechsel",      category: Z, rarity: "medium", action: jump("suitcase", MVP_LEVELS.suitcase) },
    { id: "klima",            title: "Klima\u00ADanlage kaputt",              category: Z, rarity: "medium", action: creative("Schätz die Temperatur im Wagen.") },
    { id: "wagen-fehlt",      title: "Wagen fehlt",                     category: Z, rarity: "medium", action: photo("Foto der Wagenstandsanzeige") },
    { id: "durchsage-unklar", title: "Unverständ\u00ADliche Durch\u00ADsage",       category: L, rarity: "medium", action: creative("Die Durchsage als Haiku (5-7-5).") },
    { id: "anschluss-weg",    title: "Anschluss verpasst",              category: L, rarity: "medium", action: jump("connection", MVP_LEVELS.connection) },
    { id: "ohne-halt",        title: "Zug fährt ohne Halt durch",       category: L, rarity: "rare",   action: creative("Wo wolltest du eigentlich hin? (ohne echten Ort)") },
    { id: "endet-hier",       title: "Zug endet hier",                  category: L, rarity: "rare",   action: photo("Foto der Anzeigetafel") },
    { id: "sev",              title: "Schienen\u00ADersatz\u00ADverkehr",           category: L, rarity: "rare",   action: photo("Foto vom Bus") },
    { id: "durchsage-kreativ",title: "Kreative Durch\u00ADsage vom Personal", category: L, rarity: "rare",   action: creative("Erzähl die Durchsage nach.") },
    { id: "puenktlich",       title: "Zug pünktlich",                   category: L, rarity: "legendary", action: photo("Foto der Anzeigetafel") },
    { id: "zu-frueh",         title: "Zug zu früh",                     category: L, rarity: "legendary", action: photo("Foto der Anzeigetafel, am besten mit Uhr") }
  ];

  // The board: the same for everyone, always in this order (some people only ride 2-4 times a year).
  // 8 rows of 4, "Zug fährt" is a normal tile. Every row mixes easy and harder fields and
  // photo / text / game actions; the last row is the "legend row" with both legendary fields.
  var BOARD_ORDER = [
    "zug-faehrt",      "bistro",            "tuerstoerung",     "klima",
    "steckdose",       "anschlussreisende", "wagenreihung",     "endet-hier",
    "eigene-durchsage-1", "reservierung",      "durchsage-unklar", "sev",
    "toilette",        "gleiswechsel",      "wagen-fehlt",      "tiere",
    "bereitstellung",  "stellwerk",         "neuer-grund",      "durchsage-kreativ",
    "eigene-durchsage-2", "personal-fehlt", "eigene-durchsage-3", "baum",
    "vorherige-fahrt", "vorausfahrend",     "signalstoerung",   "ohne-halt",
    "reparatur",       "anschluss-weg",     "puenktlich",       "zu-frueh"
  ];

  // Free field: no proof needed, but the player taps it actively ("Ich bin drin"),
  // so colleagues see it and can react like on any other claim. Small points, counts for bingo.
  var FREE = { id: "zug-faehrt", title: "Zug fährt", category: "Zug fährt", rarity: null, free: true,
    action: { type: "free", prompt: "Der Zug fährt. Das allein ist schon ein Feld wert." } };

  function pointsOf(field) {
    if (!field) return 0;
    return field.free ? FREE_POINTS : RARITY[field.rarity].points;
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
