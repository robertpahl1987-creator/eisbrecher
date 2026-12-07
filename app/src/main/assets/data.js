// ================== Waldbaron – Siedler-Aufbauspiel: Spieldaten ==================
export const fmt = n => { n = Math.floor(n); if (n < 1e4) return String(n); const u = ["", "Tsd", "Mio", "Mrd", "Bio"]; let i = 0, v = n; while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; } return (v < 10 ? v.toFixed(1) : Math.floor(v)).toString().replace(".", ",") + " " + u[i]; };

// Karte: N × N Felder zu je T Einheiten
export const N = 64, T = 20, WORLD = N * T;
export const HQ_TILE = [32, 34];

// Waren mit Symbol und Farbe (für die Last auf dem Rücken der Träger)
export const GOODS = {
  stamm:    { n: "Stämme",     ic: "🪵", col: "#8d6e63", log: true },
  brett:    { n: "Bretter",    ic: "🪚", col: "#e0b878" },
  stein:    { n: "Steine",     ic: "🪨", col: "#9e9e9e" },
  fisch:    { n: "Fisch",      ic: "🐟", col: "#4fc3f7", food: true },
  weizen:   { n: "Weizen",     ic: "🌾", col: "#fdd835" },
  mehl:     { n: "Mehl",       ic: "🥡", col: "#fafafa" },
  brot:     { n: "Brot",       ic: "🍞", col: "#d7a86e", food: true },
  fleisch:  { n: "Wild",       ic: "🍖", col: "#c62828", food: true },
  kohle:    { n: "Kohle",      ic: "⚫", col: "#263238" },
  erz:      { n: "Eisenerz",   ic: "⛏️", col: "#8d4b2a" },
  werkzeug: { n: "Werkzeug",   ic: "🔨", col: "#90a4ae" },
  moebel:   { n: "Möbel",      ic: "🪑", col: "#a1662f" },
  gold:     { n: "Goldtaler",  ic: "🪙", col: "#ffd54f" }
};
export const FOOD = ["fisch", "brot", "fleisch"];

// Gebäude: Kosten, Arbeit, Waren-Ketten. area = Arbeitsradius in Feldern, t = Sekunden je Arbeitsgang
export const BDEF = {
  hq:       { n: "Kontor",        ic: "🏰", size: 3, cost: {}, desc: "Dein Hauptquartier: Lager, Wohnraum für 12 Siedler und Herz deines Gebiets.", store: true, house: 12, terr: 10, noBuild: true },
  wohn:     { n: "Wohnhaus",      ic: "🏠", size: 2, cost: { brett: 4, stein: 2 }, desc: "Platz für 4 weitere Siedler. Satte Siedler bekommen Nachwuchs.", house: 4 },
  holzf:    { n: "Holzfäller",    ic: "🪓", size: 2, cost: { brett: 2 }, worker: "klassik", area: 7, t: 14, out: "stamm", desc: "Fällt ausgewachsene Bäume in der Nähe." },
  foerster: { n: "Förster",       ic: "🌱", size: 2, cost: { brett: 2 }, worker: "foerster", area: 6, t: 10, desc: "Pflanzt neue Bäume, damit der Wald nachwächst." },
  saege:    { n: "Sägewerk",      ic: "🪚", size: 2, cost: { brett: 3, stein: 2 }, worker: "klassik", in: { stamm: 1 }, out: "brett", t: 9, desc: "Sägt Stämme zu Brettern." },
  stein:    { n: "Steinbruch",    ic: "🪨", size: 2, cost: { brett: 2 }, worker: "blau", area: 7, t: 16, out: "stein", desc: "Bricht Steine aus Felsen in der Nähe." },
  fischer:  { n: "Fischer",       ic: "🎣", size: 2, cost: { brett: 2 }, worker: "blau", area: 6, t: 18, out: "fisch", needWater: true, desc: "Angelt im See. Muss nah am Wasser stehen." },
  jaeger:   { n: "Jäger",         ic: "🏹", size: 2, cost: { brett: 2 }, worker: "foerster", area: 9, t: 24, out: "fleisch", desc: "Jagt Wild in den Wäldern." },
  hof:      { n: "Bauernhof",     ic: "🌾", size: 2, cost: { brett: 3, stein: 1 }, worker: "klassik", area: 3, t: 22, out: "weizen", unlock: 12, desc: "Sät und erntet Weizenfelder rund um den Hof." },
  muehle:   { n: "Windmühle",     ic: "🌬️", size: 2, cost: { brett: 3, stein: 3 }, worker: "blau", in: { weizen: 1 }, out: "mehl", t: 12, unlock: 12, desc: "Mahlt Weizen zu Mehl." },
  baecker:  { n: "Bäckerei",      ic: "🍞", size: 2, cost: { brett: 3, stein: 2 }, worker: "klassik", in: { mehl: 1 }, out: "brot", t: 12, unlock: 12, desc: "Backt Brot – das beste Essen für Siedler und Bergleute." },
  koehler:  { n: "Köhlerei",      ic: "⚫", size: 2, cost: { brett: 2, stein: 2 }, worker: "foerster", in: { stamm: 2 }, out: "kohle", t: 16, unlock: 20, desc: "Brennt Holz zu Kohle." },
  mine:     { n: "Erzmine",       ic: "⛏️", size: 2, cost: { brett: 4 }, worker: "blau", in: { food: 1 }, out: "erz", t: 20, needMount: true, unlock: 20, desc: "Fördert Eisenerz. Muss am Berg stehen, Bergleute brauchen Essen." },
  schmiede: { n: "Werkzeugschmiede", ic: "🔨", size: 2, cost: { brett: 3, stein: 4 }, worker: "koenig", in: { erz: 1, kohle: 1 }, out: "werkzeug", t: 18, unlock: 20, desc: "Schmiedet Werkzeug. Jeder neue Arbeiter braucht eins." },
  schreiner:{ n: "Schreinerei",   ic: "🪑", size: 2, cost: { brett: 4, stein: 3 }, worker: "klassik", in: { brett: 2 }, out: "moebel", t: 16, unlock: 30, desc: "Baut Möbel aus Brettern – begehrt beim Händler." },
  markt:    { n: "Marktplatz",    ic: "⚖️", size: 3, cost: { brett: 6, stein: 6, werkzeug: 2 }, worker: "koenig", in: { moebel: 1 }, out: "gold", t: 20, unlock: 30, desc: "Händler kaufen Möbel gegen Goldtaler." },
  fuhrhof:  { n: "Fuhrhof",       ic: "🐴", size: 2, cost: { brett: 5, stein: 3, werkzeug: 1 }, carts: 2, unlock: 25, desc: "2 Pferdekarren bringen je 4 Waren auf einmal zu weit entfernten Lagern." },
  kaserne:  { n: "Kaserne",       ic: "⚔️", size: 2, cost: { brett: 5, stein: 6, werkzeug: 2 }, unlock: 15, barracks: true, desc: "Bildet Soldaten aus (je 1 🔨 + 2 Essen). Soldaten verteidigen dein Gebiet und greifen die Raubritter an." },
  lager:    { n: "Lagerhaus",     ic: "📦", size: 2, cost: { brett: 4, stein: 2 }, store: true, desc: "Zweites Lager – kurze Wege für deine Träger." },
  turm:     { n: "Wachturm",      ic: "🗼", size: 1, cost: { brett: 3, stein: 5 }, terr: 7, desc: "Vergrößert dein Gebiet." },
  burg:     { n: "Raubritter-Burg", ic: "🏴", size: 3, cost: {}, desc: "Hier hausen die Raubritter.", noBuild: true },
  kirche:   { n: "Kapelle",       ic: "⛪", size: 2, cost: { brett: 8, stein: 10, gold: 5 }, unlock: 40, happy: 1, desc: "Macht deine Siedler froh: alle arbeiten 20 % schneller." }
};
export const BUILD_ORDER = ["road", "wohn", "holzf", "foerster", "saege", "stein", "fischer", "jaeger", "lager", "turm", "hof", "muehle", "baecker", "koehler", "mine", "schmiede", "kaserne", "fuhrhof", "schreiner", "markt", "kirche"];
export const SEASONS = [["🌸", "Frühling"], ["☀️", "Sommer"], ["🍂", "Herbst"], ["❄️", "Winter"]];
export const SEASON_LEN = 360;
export const BUILD_TIME = 2.5; // Sekunden je Baustoff

// Siedlungs-Stufen nach Einwohnern
export const RANKS = [[0, "Lager"], [10, "Weiler"], [20, "Dorf"], [35, "Marktflecken"], [55, "Kleinstadt"], [80, "Stadt"], [120, "Große Stadt"], [180, "Residenzstadt"]];

// Aufträge von Förster Hansen
export const MISSIONS = [
  { t: "Baue einen Holzfäller in der Nähe des Waldes.", k: "has", b: "holzf", n: 1, r: { brett: 4 } },
  { t: "Baue ein Sägewerk – Bretter brauchst du für alles.", k: "has", b: "saege", n: 1, r: { stein: 4 } },
  { t: "Baue einen Steinbruch an den Felsen.", k: "has", b: "stein", n: 1, r: { brett: 4 } },
  { t: "Damit der Wald nicht verschwindet: Baue einen Förster.", k: "has", b: "foerster", n: 1, r: { brett: 3 } },
  { t: "Deine Siedler brauchen Essen: Baue einen Fischer am See.", k: "has", b: "fischer", n: 1, r: { fisch: 5 } },
  { t: "Baue 2 Wohnhäuser für mehr Siedler.", k: "has", b: "wohn", n: 2, r: { brett: 6 } },
  { t: "Erreiche 12 Siedler.", k: "pop", n: 12, r: { werkzeug: 3 } },
  { t: "Baue einen Bauernhof, eine Mühle und eine Bäckerei.", k: "chain", list: ["hof", "muehle", "baecker"], r: { brot: 6 } },
  { t: "Vergrößere dein Gebiet mit einem Wachturm.", k: "has", b: "turm", n: 1, r: { stein: 6 } },
  { t: "Lagere 40 Bretter ein.", k: "stock", g: "brett", n: 40, r: { werkzeug: 2 } },
  { t: "Erreiche 20 Siedler – jetzt gibt es Bergbau!", k: "pop", n: 20, r: { brot: 8 } },
  { t: "Baue Köhlerei, Erzmine und Werkzeugschmiede.", k: "chain", list: ["koehler", "mine", "schmiede"], r: { werkzeug: 4 } },
  { t: "Stelle 10 Werkzeuge her.", k: "made", g: "werkzeug", n: 10, r: { stein: 10 } },
  { t: "Erreiche 30 Siedler.", k: "pop", n: 30, r: { brett: 15 } },
  { t: "Baue Schreinerei und Marktplatz.", k: "chain", list: ["schreiner", "markt"], r: { werkzeug: 3 } },
  { t: "Verdiene 25 Goldtaler.", k: "made", g: "gold", n: 25, r: { brot: 15 } },
  { t: "Baue eine Kaserne und bilde 5 Soldaten aus.", k: "soldiers", n: 5, r: { werkzeug: 4 } },
  { t: "Besiege die Raubritter-Burg!", k: "beat", n: 1, r: { gold: 30 } },
  { t: "Baue eine Kapelle.", k: "has", b: "kirche", n: 1, r: { gold: 10 } },
  { t: "Erreiche 60 Siedler – eine echte Kleinstadt!", k: "pop", n: 60, r: { gold: 20 } },
  { t: "Erreiche 100 Siedler.", k: "pop", n: 100, r: { gold: 40 } }
];

export const SB_URL = "https://qoatkmjobrlnqadsfmhs.supabase.co";
export const SB_KEY = "sb_publishable_J84AUIbZnb_CZuak5SiKRg_f5nLkn1w";
