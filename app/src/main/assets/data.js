// ================== Spieldaten: Eisbrecher-König ==================
export const fmt = n => {
  n = Math.floor(n);
  const u = [[1e12, " Bio"], [1e9, " Mrd"], [1e6, " Mio"], [1e3, " Tsd"]];
  for (const [v, s] of u) if (n >= v) return (n / v).toFixed(n / v < 100 ? 1 : 0).replace(".", ",") + s;
  return String(n);
};

export const ITEMS = {
  wasser:  { name: "Eiswasser",       val: 3,       col: "#81d4fa" },
  fisch:   { name: "Polarfisch",      val: 8,       col: "#ffab91" },
  kristall:{ name: "Eiskristall",     val: 38,      col: "#80deea" },
  stein:   { name: "Polarstein",      val: 160,     col: "#b388ff" },
  fossil:  { name: "Ammonit",         val: 720,     col: "#d7ccc8" },
  zahn:    { name: "Mammutzahn",      val: 2100,    col: "#fff8e1" },
  gold:    { name: "Wikingergold",    val: 8500,    col: "#ffd54f" },
  krone:   { name: "Runenkrone",      val: 26000,   col: "#ff8a65" },
  obsidian:{ name: "Obsidian",        val: 90000,   col: "#7e57c2" },
  lava:    { name: "Lavaperle",       val: 260000,  col: "#ff7043" },
  relikt:  { name: "Atlantis-Relikt", val: 900000,  col: "#4dd0e1" },
  orichalk:{ name: "Orichalkum",      val: 2800000, col: "#ffab40" }
};

// sky = Himmel/Nebel, sea = Meeresfarbe (tief, flach)
export const ZONES = [
  { name: "Packeis-Bucht",    hp: 12,     cost: 0,        sea: ["#0e5d93", "#2a8cc7"], sky: "#bfe3f7", ice: ["#f7fcff", "#b9e4fb", "#4fa8dc"], items: [["wasser", 7], ["fisch", 3]], drop: [1, 2], bergs: 4 },
  { name: "Gletscherfjord",   hp: 60,     cost: 3000,     sea: ["#0b4f6b", "#1f7f9e"], sky: "#cfe9f2", ice: ["#f6feff", "#c4f0f8", "#6cc3dc"], items: [["wasser", 4], ["kristall", 5], ["fisch", 2]], drop: [1, 3], bergs: 6, fjord: true },
  { name: "Nordlicht-Meer",   hp: 300,    cost: 60000,    sea: ["#06243d", "#0d3a5e"], sky: "#0b1d33", ice: ["#e6f7ff", "#a7d8f0", "#5a93c2"], items: [["kristall", 4], ["stein", 5]], drop: [1, 3], bergs: 5, night: true },
  { name: "Mammut-Graben",    hp: 1500,   cost: 1200000,  sea: ["#163f4c", "#2b6575"], sky: "#c9d6db", ice: ["#f5f9fa", "#d0e1e6", "#86a9b5"], items: [["stein", 3], ["fossil", 5], ["zahn", 2]], drop: [1, 3], bergs: 7 },
  { name: "Ewiges Eis",       hp: 8000,   cost: 25000000, sea: ["#081c2b", "#123447"], sky: "#0a1626", ice: ["#ffffff", "#d5e6f7", "#7d9fc9"], items: [["zahn", 3], ["gold", 5], ["krone", 1]], drop: [2, 3], bergs: 8, night: true, boss: true },
  { name: "Vulkaninsel",      hp: 45000,  cost: 6e8,      sea: ["#1d1010", "#3b2422"], sky: "#5a3a32", ice: ["#e8e0dc", "#9e8c86", "#4e3b35"], items: [["gold", 2], ["obsidian", 5], ["lava", 2]], drop: [2, 3], bergs: 7, lava: true, needBoss: true },
  { name: "Versunkene Stadt", hp: 250000, cost: 1.5e10,   sea: ["#03474f", "#0e8c96"], sky: "#bdf2ef", ice: ["#e0fffb", "#b2fff0", "#4db6ac"], items: [["lava", 2], ["relikt", 5], ["orichalk", 2]], drop: [2, 3], bergs: 6, ruins: true }
];
// Goldene Schätze: einer pro Zone, 50-mal so viel wert wie der beste Fund der Zone
ZONES.forEach((z, i) => {
  const best = Math.max(...z.items.map(x => ITEMS[x[0]].val));
  ITEMS["schatz" + i] = { name: "Schatz: " + z.name, val: best * 50, col: "#ffd54f", zone: i };
});

export const ALBUM = [
  { name: "Packeis-Bucht", items: ["wasser", "fisch"] }, { name: "Gletscherfjord", items: ["kristall"] }, { name: "Nordlicht-Meer", items: ["stein"] },
  { name: "Mammut-Graben", items: ["fossil", "zahn"] }, { name: "Ewiges Eis", items: ["gold", "krone"] }, { name: "Vulkaninsel", items: ["obsidian", "lava"] },
  { name: "Versunkene Stadt", items: ["relikt", "orichalk"] }, { name: "Goldene Schätze", items: ZONES.map((z, i) => "schatz" + i) }
];
export const albumGoal = t => t.startsWith("schatz") ? 3 : 100;

export const UPS = {
  bug:    { ic: "🔨", name: "Eisbrecher-Bug", desc: "Bricht Eis schneller",                 base: 25,  g: 1.35, max: 80, eff: l => 12 * Math.pow(1.22, l), show: v => fmt(v) + " Schaden/s" },
  motor:  { ic: "⚙️", name: "Motor",          desc: "Schiff fährt schneller",               base: 40,  g: 1.55, max: 20, eff: l => 150 + 14 * l,             show: v => Math.round(v) + " km/h" },
  cargo:  { ic: "📦", name: "Laderaum",       desc: "Mehr Funde pro Fahrt",                 base: 30,  g: 1.42, max: 45, eff: l => 8 + 4 * l,                show: v => v + " Plätze" },
  magnet: { ic: "🦾", name: "Greifarm",       desc: "Sammelt Funde von weiter weg",         base: 60,  g: 1.6,  max: 20, eff: l => 45 + 8 * l,               show: v => v + " m Reichweite" },
  fabrik: { ic: "⚙️", name: "Fließband",      desc: "Station verarbeitet schneller",        base: 50,  g: 1.5,  max: 40, eff: l => 1.2 + 0.6 * l,            show: v => v.toFixed(1).replace(".", ",") + " Funde/s" },
  wert:   { ic: "💎", name: "Veredelung",     desc: "Funde bringen mehr Geld",              base: 100, g: 1.45, max: 60, eff: l => 1 + 0.35 * l,             show: v => "x" + v.toFixed(2).replace(".", ",") },
  drohnen:{ ic: "🛸", name: "Drohnen-Crew",   desc: "Drohnen brechen Eis – auch offline",   base: 500, g: 3.0,  max: 10, eff: l => l,                       show: v => v + " Drohnen" }
};

export const BUILD = {
  kran:      { ic: "🏗️", name: "Hafenkran",     desc: "Entlädt 3× schneller, größere Anlegezone",           cost: 8000 },
  fabrik2:   { ic: "🏭", name: "Zweite Fabrik", desc: "Doppelte Verarbeitung",                              cost: 20000 },
  lager:     { ic: "🏬", name: "Großlager",     desc: "Drohnen verdienen bis zu 24 h offline (statt 8 h)",  cost: 50000 },
  leuchtturm:{ ic: "🗼", name: "Leuchtturm",    desc: "Turbo lädt doppelt so schnell, Licht in der Nacht",  cost: 150000 },
  handel:    { ic: "🏦", name: "Handelshaus",   desc: "+25 % Geld für alle Funde",                          cost: 1000000 },
  fabrik3:   { ic: "🏭", name: "Dritte Fabrik", desc: "Dreifache Verarbeitung",                             cost: 2000000, need: "fabrik2" },
  exportkai: { ic: "🚢", name: "Export-Kai",    desc: "Frachtschiffe legen an – volle Ladung = Bonus",       cost: 12000 },
  forscher:  { ic: "🔭", name: "Polarforscher-Basis", desc: "Forscher bestellen Funde gegen Belohnung",      cost: 30000 },
  labor:     { ic: "🧪", name: "Forschungslabor", desc: "Erforsche dauerhafte Verbesserungen",             cost: 75000 }
};
export const CREW = {
  kapitaen: { ic: "🧑‍✈️", name: "Kapitän Jansen",  desc: "Autopilot: bricht Eis und bringt alles zur Station", cost: 15000 },
  ingenieur:{ ic: "👷",   name: "Ingenieurin Ole", desc: "Alle Ausbauten 20 % billiger",                       cost: 40000 },
  haendler: { ic: "🧔",   name: "Händler Björn",   desc: "+20 % Geld für alle Funde",                          cost: 120000 }
};

export const SKINS = [
  { id: "rot",     name: "Klassik Rot",     cost: 0,  hull: "#c62828", hull2: "#7f0000", deck: "#eceff1", cab: "#fafafa", stripe: "#ffffff" },
  { id: "weiss",   name: "Arktis-Weiß",     cost: 5,  hull: "#eceff1", hull2: "#90a4ae", deck: "#cfd8dc", cab: "#ffffff", stripe: "#1565c0" },
  { id: "schwarz", name: "Polarnacht",      cost: 12, hull: "#263238", hull2: "#000a12", deck: "#546e7a", cab: "#cfd8dc", stripe: "#ffca28" },
  { id: "nord",    name: "Nordlicht",       cost: 25, hull: "#00897b", hull2: "#004d40", deck: "#b2dfdb", cab: "#e0f2f1", stripe: "#e040fb" },
  { id: "gold",    name: "Goldener König",  cost: 50, hull: "#ffb300", hull2: "#a86b00", deck: "#fff3c4", cab: "#fffde7", stripe: "#6d4c41" },
  { id: "wiking",  name: "Wikinger-Drache", cost: -1, hull: "#6d4c41", hull2: "#3e2723", deck: "#a1887f", cab: "#d7ccc8", stripe: "#ffd54f", how: "Belohnung für das Wikingerschiff" },
  { id: "santa",   name: "Weihnachtsmann",  cost: -1, hull: "#d50000", hull2: "#7f0000", deck: "#ffffff", cab: "#fff8e1", stripe: "#ffd700", how: "Weihnachts-Event: 25 Geschenke finden" },
  { id: "diamant", name: "Diamant",         cost: -1, hull: "#80deea", hull2: "#006064", deck: "#e0f7fa", cab: "#ffffff", stripe: "#e040fb", how: "Sammlung zu 100 % komplett" },
  { id: "saison",  name: "Saison-Champion", cost: -1, hull: "#00acc1", hull2: "#004d57", deck: "#e0f7fa", cab: "#ffffff", stripe: "#b0bec5", how: "Saison-Pass Stufe 15" },
  { id: "nordstern", name: "Nordstern",     cost: -1, hull: "#1a237e", hull2: "#000051", deck: "#c5cae9", cab: "#e8eaf6", stripe: "#ffd54f", how: "Saison-Pass Stufe 30" }
];

// Welt
export const WW = 1200, WH = 2620, LAND_Y = 2440;
export const DOCK_POS = { x: 600, y: 2330 };
export const STORE = { x: 455, y: 2505 }, FACT = { x: 760, y: 2505 };

export const SB_URL = "https://qoatkmjobrlnqadsfmhs.supabase.co";
export const SB_KEY = "sb_publishable_J84AUIbZnb_CZuak5SiKRg_f5nLkn1w";

// Schiffsklassen: größer = stärker, mehr Laderaum, breiterer Bug (bricht mehrere Schollen auf einmal)
export const SHIPS = [
  { name: "Polarfuchs",   typ: "Kutter",               cost: 0,      scale: 1.0,  dmg: 1,   cargo: 1,   speed: 1,    desc: "Dein erstes Schiff – klein und wendig" },
  { name: "Nordwind",     typ: "Eisbrecher",           cost: 25000,  scale: 1.22, dmg: 1.6, cargo: 1.5, speed: 1,    desc: "Breiterer Bug, Hubschrauber-Landeplatz" },
  { name: "Arktika",      typ: "Großer Eisbrecher",    cost: 2e6,    scale: 1.45, dmg: 2.6, cargo: 2.2, speed: 1.05, desc: "Zwei Schornsteine, doppelte Kräne" },
  { name: "Titan",        typ: "Atom-Eisbrecher",      cost: 4e8,    scale: 1.7,  dmg: 4.5, cargo: 3.2, speed: 1.1,  desc: "Atomantrieb – fast unaufhaltsam" },
  { name: "Polarkönig",   typ: "Mega-Eisbrecher",      cost: 4e10,   scale: 2.0,  dmg: 8,   cargo: 5,   speed: 1.15, desc: "Das größte Schiff der Arktis" }
];
// Zubehör: wird einmal gekauft, ist am Schiff zu sehen und wirkt sofort
export const ACC = {
  saege:   { ic: "🪚", name: "Eissäge-Bug",        desc: "+50 % Schaden am Eis",                                   cost: 5000 },
  nitro:   { ic: "🧨", name: "Nitro-Tanks",        desc: "Turbo hält 5 statt 3 Sekunden",                          cost: 40000 },
  kanone:  { ic: "🚿", name: "Heißwasser-Kanone",  desc: "Schmilzt automatisch das Eis vor dem Bug",                cost: 60000 },
  licht:   { ic: "🔦", name: "Suchscheinwerfer",   desc: "Doppelt so viele goldene Schollen, helleres Licht nachts", cost: 150000 },
  sonar:   { ic: "📡", name: "Sonar",              desc: "Gerettete Tiere bringen 2 ⭐ statt 1",                     cost: 250000 },
  heli:    { ic: "🚁", name: "Hubschrauber",       desc: "Fliegt los und sammelt Funde für dich ein",              cost: 800000, minShip: 1 },
  kette:   { ic: "🎄", name: "Lichterkette",       desc: "Bunte Lichter rund ums Schiff (Deko)",                   stars: 10 },
  flagge:  { ic: "🚩", name: "Königsflagge",       desc: "Goldene Flagge am Mast (Deko)",                          stars: 5 },
  uboot:   { ic: "🟡", name: "Taucher-U-Boot",     desc: "Holt versunkene Schatzkisten vom Meeresgrund",          cost: 400000 }
};
