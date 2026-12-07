// ================== Spieldaten: Waldbaron ==================
export const fmt = n => {
  n = Math.floor(n);
  const u = [[1e12, " Bio"], [1e9, " Mrd"], [1e6, " Mio"], [1e3, " Tsd"]];
  for (const [v, s] of u) if (n >= v) return (n / v).toFixed(n / v < 100 ? 1 : 0).replace(".", ",") + s;
  return String(n);
};

// Holzarten (Stämme). col = Rinde, end = Schnittfläche
export const ITEMS = {
  kiefer:   { name: "Kiefernstamm",    val: 4,     col: "#8d5a2b", end: "#e8c28a" },
  birke:    { name: "Birkenstamm",     val: 12,    col: "#eeeeee", end: "#f3dfb6" },
  eiche:    { name: "Eichenstamm",     val: 45,    col: "#5d4037", end: "#d7a86e" },
  fichte:   { name: "Fichtenstamm",    val: 150,   col: "#6d4c41", end: "#f0d29a" },
  mammut:   { name: "Mammutbaum-Holz", val: 700,   col: "#8e3b1f", end: "#d9824f" },
  mahagoni: { name: "Mahagoni",        val: 3000,  col: "#4e1f12", end: "#a0442a" },
  kristall: { name: "Kristallholz",    val: 15000, col: "#7e57c2", end: "#e1bee7" }
};
// Wälder (Zonen)
export const ZONES = [
  { name: "Kiefernwald",           wood: "kiefer",   hp: 10,     cost: 0,      style: "kiefer",   ground: "#5d8a3c", leaf: ["#2e5d27", "#3b7a32"], sky: "#cfe8f5", logs: [2, 3] },
  { name: "Birkenhain",            wood: "birke",    hp: 45,     cost: 2500,   style: "birke",    ground: "#6a9a45", leaf: ["#7cb342", "#9ccc65"], sky: "#d6eef7", logs: [2, 3] },
  { name: "Herbstwald",            wood: "eiche",    hp: 220,    cost: 50000,  style: "eiche",    ground: "#7a7a3a", leaf: ["#e65100", "#ffb300", "#c62828", "#a1887f"], sky: "#f3e3c8", logs: [2, 4] },
  { name: "Verschneiter Bergwald", wood: "fichte",   hp: 1000,   cost: 1e6,    style: "fichte",   ground: "#e8eef2", leaf: ["#1b4d2b", "#24603a"], sky: "#dde7ee", logs: [3, 4], snow: true },
  { name: "Mammutbaum-Tal",        wood: "mammut",   hp: 6000,   cost: 2.5e7,  style: "mammut",   ground: "#5f7d3a", leaf: ["#2f5a2a", "#3f6f33"], sky: "#d9e9e0", logs: [4, 6], big: true },
  { name: "Tropischer Regenwald",  wood: "mahagoni", hp: 30000,  cost: 6e8,    style: "tropen",   ground: "#3f7a2c", leaf: ["#1b5e20", "#2e7d32", "#388e3c"], sky: "#c8e6c9", logs: [3, 5] },
  { name: "Kristallwald",          wood: "kristall", hp: 150000, cost: 1.5e10, style: "kristall", ground: "#4a3f6b", leaf: ["#b388ff", "#80deea", "#ea80fc"], sky: "#2a2350", logs: [3, 5], night: true }
];
// Werkzeuge (Werkstatt)
export const TOOLS = [
  { name: "Axt",              mult: 1,   cost: 0,     ic: "🪓", desc: "Gute alte Handarbeit" },
  { name: "Bügelsäge",        mult: 2.5, cost: 1200,  ic: "🪚", desc: "Sägt sauber und schneller" },
  { name: "Kettensäge",       mult: 7,   cost: 25000, ic: "⛓️", desc: "Laut, schnell, stark" },
  { name: "Profi-Kettensäge", mult: 20,  cost: 1.5e6, ic: "🔧", desc: "Für die dicksten Stämme" },
  { name: "Laser-Säge",       mult: 60,  cost: 1.2e8, ic: "🔦", desc: "Schneidet sogar Kristallholz" }
];
// Ausbau-Stufen
export const UPS = {
  kraft:   { ic: "💪", name: "Kraft",             desc: "Mehr Schaden beim Fällen",           base: 25,  g: 1.35, max: 80, eff: l => 10 * Math.pow(1.22, l), show: v => fmt(v) + " Schaden/s" },
  ruck:    { ic: "🎒", name: "Rucksack",          desc: "Mehr Stämme tragen",                 base: 30,  g: 1.42, max: 45, eff: l => 6 + 3 * l,               show: v => v + " Stämme" },
  schuhe:  { ic: "🥾", name: "Sicherheitsschuhe", desc: "Schneller laufen",                   base: 40,  g: 1.55, max: 20, eff: l => 70 + 6 * l,              show: v => Math.round(v) + " Tempo" },
  keil:    { ic: "🔨", name: "Spaltkeil",         desc: "Chance auf extra Stämme",            base: 60,  g: 1.6,  max: 20, eff: l => l * 5,                   show: v => v + " % Chance" },
  saege:   { ic: "⚙️", name: "Sägewerk-Tempo",    desc: "Sägewerk verarbeitet schneller",     base: 50,  g: 1.5,  max: 40, eff: l => 1.2 + .6 * l,             show: v => v.toFixed(1).replace(".", ",") + " Stämme/s" },
  wert:    { ic: "💎", name: "Holzqualität",      desc: "Mehr Geld pro Stamm",                base: 100, g: 1.45, max: 60, eff: l => 1 + .35 * l,             show: v => "x" + v.toFixed(2).replace(".", ",") },
  arbeiter:{ ic: "👷", name: "Waldarbeiter",      desc: "Helfer fällen Bäume – auch offline", base: 500, g: 3.0,  max: 10, eff: l => l,                       show: v => v + " Arbeiter" }
};
// Fahrzeuge (Fahrzeughalle)
export const VEHICLES = [
  { id: "fuss",      name: "Zu Fuß",                cost: 0,     cap: 1,   speed: 1,    chop: 1,   mag: 1,   ic: "🚶", desc: "Mit Werkzeug und Rucksack" },
  { id: "karre",     name: "Schubkarre",            cost: 800,   cap: 1.7, speed: .95,  chop: 1,   mag: 1.1, ic: "🛒", desc: "Mehr Platz für Stämme" },
  { id: "quad",      name: "Quad mit Anhänger",     cost: 15000, cap: 2.6, speed: 1.7,  chop: 1,   mag: 1.2, ic: "🏍️", desc: "Flott durch den Wald" },
  { id: "traktor",   name: "Traktor mit Holzzange", cost: 2.5e5, cap: 4,   speed: 1.35, chop: 1.6, mag: 1.4, ic: "🚜", desc: "Stark und robust" },
  { id: "forwarder", name: "Forwarder",             cost: 4e6,   cap: 7,   speed: 1.4,  chop: 2,   mag: 2.2, ic: "🚛", desc: "Der Kran sammelt Stämme von weit her" },
  { id: "harvester", name: "Harvester",             cost: 9e7,   cap: 6,   speed: 1.25, chop: 8,   mag: 1.6, ic: "🦾", desc: "Fällt ganze Bäume in Sekunden" },
  { id: "heli",      name: "Holz-Hubschrauber",     cost: 4e9,   cap: 12,  speed: 2.3,  chop: 10,  mag: 3,   ic: "🚁", desc: "Fliegt über die Baumkronen", fly: true }
];
// Hallen & Gebäude (Position auf dem Holzplatz)
export const BUILD = {
  garage:    { ic: "🚜", name: "Fahrzeughalle", desc: "Schaltet Fahrzeuge frei",                               cost: 600,   x: 380,  y: 1905 },
  lager:     { ic: "🏬", name: "Lagerhalle",    desc: "Waldarbeiter verdienen bis 24 h offline (statt 8 h)",  cost: 2000,  x: 215,  y: 1840 },
  hobel:     { ic: "🪵", name: "Hobelwerk",     desc: "Bretter werden glatt gehobelt: x1,5 Geld",             cost: 12000, x: 835,  y: 1840 },
  rampe:     { ic: "🚚", name: "Lkw-Rampe",     desc: "Holz-Lkws holen Ware ab – volle Ladung = Bonus",       cost: 25000, x: 1085, y: 1760 },
  baumschule:{ ic: "🌱", name: "Baumschule",    desc: "Bäume wachsen 3× schneller nach, ⭐ fürs Aufforsten",  cost: 40000, x: 140,  y: 1960 },
  schreiner: { ic: "🪑", name: "Schreinerei",   desc: "Aus Brettern werden Möbel: x2,5 Geld",                 cost: 1.5e5, x: 1000, y: 1880, need: "hobel" },
  feuerwehr: { ic: "🚒", name: "Waldfeuerwehr", desc: "Löscht Waldbrände doppelt so schnell",                 cost: 3e5,   x: 540,  y: 1975 },
  papier:    { ic: "📜", name: "Papierfabrik",  desc: "Rinde und Reste werden Papier: +30 % Geld",            cost: 1e6,   x: 780,  y: 1975 },
  pellet:    { ic: "🔥", name: "Pelletwerk",    desc: "Sägespäne werden Pellets: +25 % Geld",                 cost: 8e6,   x: 1010, y: 1990 }
};
// Outfits für die Figur
export const OUTFITS = [
  { id: "klassik", name: "Klassik kariert", cost: 0,  shirt: "#c62828", shirt2: "#1a1a1a", pants: "#1565c0", helm: "#ff6f00" },
  { id: "foerster", name: "Förster",        cost: 5,  shirt: "#33691e", shirt2: "#1b5e20", pants: "#4e342e", helm: "#2e7d32" },
  { id: "neon",    name: "Warnweste",       cost: 12, shirt: "#ff6d00", shirt2: "#ffea00", pants: "#263238", helm: "#ffea00" },
  { id: "blau",    name: "Nordisch Blau",   cost: 25, shirt: "#0d47a1", shirt2: "#e3f2fd", pants: "#37474f", helm: "#eceff1" },
  { id: "koenig",  name: "Holzfällerkönig", cost: 50, shirt: "#ffb300", shirt2: "#6d4c41", pants: "#3e2723", helm: "#ffd700" }
];

// Welt
export const WW = 1200, FOREST_Y = 1660, WH = 2060;
export const DROP = { x: 600, y: 1745, r: 58 };        // Abgabe-Zone vor dem Sägewerk
export const MILL = { x: 600, y: 1855 };
export const PILE = { x: 500, y: 1800 }, STACK = { x: 705, y: 1800 }, CASH = { x: 705, y: 1752 };

export const SB_URL = "https://qoatkmjobrlnqadsfmhs.supabase.co";
export const SB_KEY = "sb_publishable_J84AUIbZnb_CZuak5SiKRg_f5nLkn1w";
