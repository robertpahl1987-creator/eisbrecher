// ================== Waldbaron: Spiellogik, Menüs, Hauptschleife ==================
import { fmt, ITEMS, ZONES, TOOLS, UPS, VEHICLES, BUILD, OUTFITS, WW, FOREST_Y, WH, DROP, MILL, PILE, STACK, CASH, SB_URL, SB_KEY } from "./data.js";
import { itemCanvas } from "./draw2d.js";
import * as R3 from "./render3d.js";
import { initAudio, snd, setOpts, updateAmbient, setMood, speak } from "./audio.js";

const AND = (typeof Android !== "undefined") ? Android : null;
const IS_TEST = (AND && AND.isTest && String(AND.isTest()) === "true") || /[?&]test=1/.test(location.search);
const SAVE_KEY = "waldbaron_save_v1";
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const mul = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ================== Spielstand ==================
function freshSave() {
  return { money: 0, stars: 0, zone: 0, unlocked: ZONES.map((z, i) => i === 0), lv: { kraft: 0, ruck: 0, schuhe: 0, keil: 0, saege: 0, wert: 0, arbeiter: 0 },
    tool: 0, tools: [0], veh: "fuss", vehs: ["fuss"], bld: {}, cargo: [], pile: [], outfit: "klassik", outfits: ["klassik"], total: 0, felled: 0, delivered: 0, fires: 0, beetles: 0, bears: 0, trucks: 0, planted: 0,
    saved: Date.now(), sound: true, music: true, voice: true, vib: true, gfx: "ultra", tex: (navigator.deviceMemory || 4) >= 6 ? "2k" : "1k", zoom: 1, cam: "standard", eco: false, autoGfx: false, helpSeen: false,
    daily: null, pos: {}, pass: null, boostUntil: 0, mission: 0, tut: 0, lbName: "", lbId: "", lbSecret: "", dayOffset: 0 };
}
let S = freshSave();
try { const raw = localStorage.getItem(SAVE_KEY); if (raw) S = Object.assign(freshSave(), JSON.parse(raw)); } catch (e) {}
S.lv = Object.assign(freshSave().lv, S.lv); while (S.unlocked.length < ZONES.length) S.unlocked.push(false);
function save() { S.saved = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

const up = k => UPS[k].eff(S.lv[k]);
const upCost = k => Math.floor(UPS[k].base * Math.pow(UPS[k].g, S.lv[k]));
const veh = () => VEHICLES.find(v => v.id === S.veh) || VEHICLES[0];
const chainMult = () => (S.bld.schreiner ? 2.5 : S.bld.hobel ? 1.5 : 1) * (S.bld.papier ? 1.3 : 1) * (S.bld.pellet ? 1.25 : 1);
const valMult = () => up("wert") * chainMult() * (Date.now() < (S.boostUntil || 0) ? 2 : 1);
const bpos = k => S.pos && S.pos[k] ? S.pos[k] : BUILD[k];
const dps = () => up("kraft") * TOOLS[S.tool].mult * veh().chop;
const cap = () => Math.floor(up("ruck") * veh().cap);
const outfit = () => OUTFITS.find(o => o.id === S.outfit) || OUTFITS[0];
const zone = () => ZONES[S.zone];
const wood = () => zone().wood;

// ================== Welt ==================
let trees = [], grid = new Map(), items = [], pending = [], flyers = [], floaters = [], workers = [], animals = [], snow = [], rainDrops = [];
const CELL = 60, gkey = (cx, cy) => cx * 1000 + cy;
function buildZone() {
  const z = zone(), R = mul(4242 + S.zone * 911);
  trees = []; grid.clear(); items = []; pending = []; flyers = []; animals = []; burning.clear(); beetle = null; bear = null;
  const sp = z.big ? 56 : 40;
  for (let y = 70; y < FOREST_Y - 20; y += sp * .87) for (let x = 25 + ((y / sp | 0) % 2) * sp / 2; x < WW - 20; x += sp) {
    const px = x + (R() - .5) * sp * .5, py = y + (R() - .5) * sp * .5;
    if (Math.abs(px - 600) < 34 && py > 200) continue;          // Waldweg frei lassen
    if (R() < .08) continue;                                     // kleine Lichtungen
    const hp = z.hp * (.8 + (1 - py / FOREST_Y) * .9) * (z.big ? 1.6 : 1);
    trees.push({ x: px, y: py, hp, max: hp, alive: true, resp: 0, hit: 0, grow: 1 });
  }
  trees.forEach((t, i) => { const k = gkey(Math.floor(t.x / CELL), Math.floor(t.y / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  workers = []; for (let i = 0; i < up("arbeiter"); i++) addWorker();
  for (let i = 0; i < 8; i++) addAnimal(["hirsch", "hirsch", "wildschwein", "hase"][i % 4]);
  R3.buildZone(S.zone, trees);
}
function near(x, y, rad, fn) {
  const c0 = Math.floor((x - rad) / CELL), c1 = Math.floor((x + rad) / CELL), r0 = Math.floor((y - rad) / CELL), r1 = Math.floor((y + rad) / CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) { const l = grid.get(gkey(cx, cy)); if (l) for (const i of l) fn(trees[i], i); }
}
const trunkR = t => (zone().big ? 6 : zone().style === "eiche" ? 3.2 : 2.2) * (t.sc || 1);
function addWorker() { workers.push({ x: DROP.x + rnd(-30, 30), y: DROP.y + rnd(-10, 10), a: 0, st: "seek", tgt: null, carry: [], t: 0 }); }
function addAnimal(type) { animals.push({ type, x: rnd(50, WW - 50), y: rnd(100, FOREST_Y - 100), a: rnd(0, 6.28), sp: 0, t: rnd(0, 5), graze: false }); }

// ================== Figur & Steuerung ==================
const pl = { x: DROP.x, y: DROP.y + 20, a: 0, sp: 0, turn: 0, fly: false };
const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
let sprintT = 0, sprintCd = 0, chopT = 0;
function vib(ms) { if (S.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
let toastT = 0;
function toast(msg, sec) { const t = $("toast"); t.innerHTML = msg; t.classList.add("on"); toastT = sec || 2.2; }
function floatTxt(x, y, txt, col, h = 30) { floaters.push({ x, y, h, txt, col: col || "#fff59d", t: 0 }); }
let lastSay = 0;
function say(text, force) { if (!S.voice) return; const n = performance.now(); if (!force && n - lastSay < 6000) return; lastSay = n; speak(text); }

// ================== Baum fällen ==================
function fell(t, fromX, fromY, byWorker) {
  t.alive = false; t.resp = rnd(60, 100) / (S.bld.baumschule ? 3 : 1); t.hp = t.max; t.fire = 0;
  const dx = t.x - fromX, dy = t.y - fromY, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  R3.fellTree(t, Math.atan2(ux, uy)); snd("fall"); if (!byWorker) vib(30);
  S.felled++; quest("fell", 1);
  const z = zone(); let n = z.logs[0] + Math.floor(Math.random() * (z.logs[1] - z.logs[0] + 1)); if (Math.random() * 100 < up("keil")) n += 1 + (Math.random() < .3 ? 1 : 0);
  if (storm > 0) n += 1;
  const h = 40 * (t.sc || 1) * (z.big ? 1.6 : 1), out = [];
  for (let i = 0; i < n; i++) { const k = (i + 1) / (n + 1); out.push({ x: t.x + ux * h * k * .9, y: t.y + uy * h * k * .9, type: z.wood, rot: Math.atan2(-uy, ux), t: 0, wait: 1.1 }); }
  if (t.beetle) { t.beetle = false; if (beetle) { beetle.done++; S.beetles++; S.stars++; floatTxt(t.x, t.y, "🐛 Käferbaum! +1 ⭐", "#c5e1a5"); } }
  if (byWorker) return out;
  pending.push(...out); return [];
}

// ================== Aufträge ==================
const QPOOL = [
  { k: "fell",    txt: n => `Fälle ${n} Bäume`,             n: z => 40 + z * 15 },
  { k: "deliver", txt: n => `Liefere ${n} Stämme ab`,        n: z => 100 + z * 40 },
  { k: "earn",    txt: n => `Verdiene ${fmt(n)} 💰`,          n: z => niceNum(ITEMS[wood()].val * valMult() * 90) },
  { k: "sprint",  txt: n => `Nutze ${n}× den Sprint`,        n: () => 5 },
  { k: "plant",   txt: n => `Lass ${n} Bäume nachwachsen`,   n: () => 25 },
  { k: "animal",  txt: n => `Verscheuche ${n}× den Bären`,   n: () => 1 }
];
function niceNum(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(10, v)))); return Math.ceil(v / p) * p; }
function today() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function checkDaily() {
  const key = today(); if (S.daily && S.daily.day === key) return;
  let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0; const R = mul(h), pool = QPOOL.slice(), q = [];
  while (q.length < 3) { const p = pool.splice(Math.floor(R() * pool.length), 1)[0]; q.push({ k: p.k, n: p.n(S.zone), p: 0, done: false, claimed: false, stars: 2 + Math.floor(R() * 2), money: niceNum(ITEMS[wood()].val * valMult() * 40) }); }
  S.daily = { day: key, q, bonus: false };
}
function quest(k, n) { passXP({ fell: 2, deliver: 1, plant: 1, animal: 12 }[k] ? { fell: 2, deliver: 1, plant: 1, animal: 12 }[k] * n : 0); if (!S.daily) return; for (const q of S.daily.q) if (q.k === k && !q.done) { q.p = Math.min(q.n, q.p + n); if (q.p >= q.n) { q.done = true; toast("📜 Auftrag erfüllt!<br>" + QPOOL.find(o => o.k === q.k).txt(q.n), 2.5); snd("quest"); } } }

// ================== Missionen (Förster Hansen) & Tutorial ==================
const lvSum = () => Object.values(S.lv).reduce((a, b) => a + b, 0);
const MISSIONS = [
  { t: "Willkommen im Wald!", d: "Ich bin Förster Hansen. Zeig mal, was du kannst: Fälle 15 Bäume.", v: () => S.felled, n: 15, m: 80, s: 1 },
  { t: "Ab ins Sägewerk", d: "Bring 40 Stämme zur Abgabe am Sägewerk.", v: () => S.delivered, n: 40, m: 300, s: 1 },
  { t: "Kräftig werden", d: "Kauf 5 Ausbau-Stufen.", v: lvSum, n: 5, m: 500, s: 2 },
  { t: "Besseres Werkzeug", d: "Kauf in der Werkstatt die Bügelsäge.", v: () => S.tools.includes(1) ? 1 : 0, n: 1, m: 800, s: 2 },
  { t: "Mehr tragen", d: "Hol dir aus der Fahrzeughalle eine Schubkarre.", v: () => S.vehs.includes("karre") ? 1 : 0, n: 1, m: 1000, s: 2 },
  { t: "Neuer Wald", d: "Schalte den Birkenhain frei.", v: () => S.unlocked[1] ? 1 : 0, n: 1, m: 2500, s: 3 },
  { t: "Feuer!", d: "Lösch einen Waldbrand.", v: () => S.fires, n: 1, m: 5000, s: 3 },
  { t: "Hobeln", d: "Bau das Hobelwerk – glatte Bretter bringen mehr.", v: () => S.bld.hobel ? 1 : 0, n: 1, m: 6000, s: 3 },
  { t: "Mit Motor", d: "Kauf die Kettensäge.", v: () => S.tools.includes(2) ? 1 : 0, n: 1, m: 15000, s: 4 },
  { t: "Lkw beladen", d: "Bau die Lkw-Rampe und belade einen Lkw komplett.", v: () => S.trucks, n: 1, m: 40000, s: 4 },
  { t: "Bunter Herbst", d: "Schalte den Herbstwald frei.", v: () => S.unlocked[2] ? 1 : 0, n: 1, m: 60000, s: 4 },
  { t: "Großgerät", d: "Kauf einen Traktor mit Holzzange.", v: () => S.vehs.includes("traktor") ? 1 : 0, n: 1, m: 2e5, s: 5 },
  { t: "Schnee und Fichten", d: "Erreiche den verschneiten Bergwald.", v: () => S.unlocked[3] ? 1 : 0, n: 1, m: 1e6, s: 6 },
  { t: "Riesen", d: "Erreiche das Mammutbaum-Tal.", v: () => S.unlocked[4] ? 1 : 0, n: 1, m: 2e7, s: 8 },
  { t: "Harvester", d: "Kauf den Harvester.", v: () => S.vehs.includes("harvester") ? 1 : 0, n: 1, m: 1e8, s: 10 },
  { t: "Dschungel", d: "Erreiche den tropischen Regenwald.", v: () => S.unlocked[5] ? 1 : 0, n: 1, m: 5e8, s: 12 },
  { t: "Der Kristallwald", d: "Die Legende ist wahr! Erreiche den Kristallwald.", v: () => S.unlocked[6] ? 1 : 0, n: 1, m: 1e10, s: 20 }
];
function showCaptain(title, text, btn = "Los geht's!") {
  const d = $("captain"); d.innerHTML = `<div class="cap-face">🧔</div><div class="cap-txt"><b>${title}</b><br>${text}</div><button>${btn}</button>`; d.classList.add("on"); say(text.replace(/<[^>]+>/g, " "), true);
}
function openMission() { const m = MISSIONS[S.mission]; if (m) showCaptain("Mission " + (S.mission + 1) + "/" + MISSIONS.length + ": " + m.t, m.d + `<br><small>Fortschritt: ${Math.min(Math.floor(m.v()), m.n)} / ${m.n} · Belohnung: ${fmt(m.m)} 💰 + ${m.s} ⭐</small>`, "Weiter"); else showCaptain("Alle Missionen geschafft!", "Du bist der Waldbaron! Ich bin stolz auf dich."); }
function stepMission() {
  const m = MISSIONS[S.mission]; if (!m || S.tut < 99) return;
  if (m.v() >= m.n) { S.money += m.m; S.total += m.m; S.stars += m.s; S.mission++; snd("quest"); vib([30, 50, 30]); const nx = MISSIONS[S.mission];
    showCaptain("Geschafft: " + m.t, `Belohnung: ${fmt(m.m)} 💰 und ${m.s} ⭐` + (nx ? `<br><br><b>Nächste Mission:</b> ${nx.d}` : "")); save(); }
}
const TUT = [
  { txt: "👆 Zieh mit dem Finger, um zu laufen.", done: s => Math.hypot(pl.x - s.x, pl.y - s.y) > 60 },
  { txt: "🪓 Lauf zu einem Baum – du fällst ihn automatisch!", done: s => S.felled > s.felled, target: () => nearestTree() },
  { txt: "🪵 Sammle die Stämme ein – einfach drüberlaufen.", done: s => S.cargo.length >= 2 || S.delivered > s.del },
  { txt: "⬇️ Bring die Stämme zur gelben Abgabe am Sägewerk!", done: s => S.delivered > s.del, target: () => ({ x: DROP.x, y: DROP.y }) },
  { txt: "⬆️ Super! Kauf jetzt unten bei „Ausbau“ eine Verbesserung.", done: () => lvSum() >= 1, btn: "btnUp" }
];
let tutStart = null;
function nearestTree() { let b = null, bd = 1e9; near(pl.x, pl.y, 300, t => { if (!t.alive) return; const d = Math.hypot(t.x - pl.x, t.y - pl.y); if (d < bd) { bd = d; b = t; } }); return b; }
function stepTutorial() {
  const h = $("help");
  if (S.tut >= 99) { if (h.dataset.t) { h.style.opacity = 0; h.dataset.t = ""; document.querySelectorAll(".pulse").forEach(e => e.classList.remove("pulse")); } return; }
  if (!tutStart) tutStart = { x: pl.x, y: pl.y, felled: S.felled, del: S.delivered };
  const st = TUT[S.tut];
  if (st.done(tutStart)) { S.tut++; snd("pick"); if (S.tut >= TUT.length) { S.tut = 99; openMission(); save(); return; } }
  const cur = TUT[S.tut]; if (h.dataset.t !== cur.txt) { h.innerHTML = cur.txt; h.dataset.t = cur.txt; say(cur.txt.replace(/^[^A-Za-zÄÖÜ]+/, "")); }
  h.style.opacity = 1; document.querySelectorAll(".pulse").forEach(e => { if (e.id !== cur.btn) e.classList.remove("pulse"); }); if (cur.btn) $(cur.btn).classList.add("pulse");
}

// ================== Ereignisse ==================
const burning = new Set(); let fire = null, fireT = rnd(200, 320), storm = 0, stormT = rnd(260, 400), rain = 0, rainT = rnd(120, 240), beetle = null, beetleT = rnd(300, 450), bear = null, bearT = rnd(150, 260);
function stepEvents(dt) {
  const z = zone();
  // Waldbrand
  if (!fire) { fireT -= dt; if (fireT <= 0 && !z.snow && !z.night && S.tut >= 99) { fireT = rnd(240, 420); const c = trees.filter(t => t.alive && Math.hypot(t.x - pl.x, t.y - pl.y) > 180 && Math.hypot(t.x - pl.x, t.y - pl.y) < 550); if (c.length) { const t = c[Math.floor(Math.random() * c.length)]; t.fire = 25; burning.add(t); fire = { t: 120, out: 0, spread: 4 }; toast("🔥 Waldbrand!<br>Lauf hin und lösch die Flammen!", 3.5); say("Feuer im Wald! Schnell, lösch die Flammen!", true); vib([100, 60, 100]); } } }
  else {
    fire.t -= dt; fire.spread -= dt;
    if (fire.spread <= 0) { fire.spread = 5; for (const t of [...burning]) near(t.x, t.y, 55, o => { if (o.alive && !o.fire && burning.size < 14 && Math.random() < .35) { o.fire = 25; burning.add(o); } }); }
    for (const t of [...burning]) {
      t.fire -= dt; t.dirty = true;
      if (Math.hypot(t.x - pl.x, t.y - pl.y) < 30 + (pl.fly ? 25 : 0)) { t.ext = (t.ext || 0) + dt * (S.bld.feuerwehr ? 2 : 1); R3.fxDust(t.x, t.y, 20, 3, [.6, .85, 1]); if (t.ext > 1.2) { t.fire = 0; t.ext = 0; burning.delete(t); fire.out++; snd("pick"); floatTxt(t.x, t.y, "💧 gelöscht!", "#b3e5fc"); } }
      else if (t.fire <= 0) { t.alive = false; t.burnt = true; t.resp = 140; burning.delete(t); }
    }
    if (!burning.size || fire.t <= 0) { for (const t of burning) { t.fire = 0; } burning.clear(); const st = 2 + Math.ceil(fire.out / 2); if (fire.out) { S.stars += st; S.fires++; toast("🚒 Feuer gelöscht!<br>" + fire.out + " Bäume gerettet · +" + st + " ⭐", 3); say("Gut gemacht, das Feuer ist aus!", true); } fire = null; }
  }
  // Sturm: Bäume fallen von allein
  if (storm > 0) { storm -= dt; if (Math.random() < dt / 1.2) { const c = []; near(pl.x, pl.y, 250, t => { if (t.alive && Math.hypot(t.x - pl.x, t.y - pl.y) > 50) c.push(t); }); if (c.length) { const t = c[Math.floor(Math.random() * c.length)]; fell(t, t.x + rnd(-10, 10), t.y + rnd(-10, 10)); } } if (storm <= 0) $("banner").textContent = ""; else $("banner").textContent = "🌪️ Sturm! Bäume fallen um – noch " + Math.ceil(storm) + " s"; }
  else { stormT -= dt; if (stormT <= 0 && S.tut >= 99) { stormT = rnd(300, 480); storm = 30; toast("🌪️ Sturm!<br>Bäume fallen von allein – sammle die Stämme!", 3); say("Ein Sturm zieht auf! Pass auf fallende Bäume auf!", true); } }
  // Regen
  rainT -= dt; if (rainT <= 0) { rainT = rnd(200, 360); rain = rnd(40, 80); } if (rain > 0) rain -= dt;
  // Borkenkäfer
  if (!beetle) { beetleT -= dt; if (beetleT <= 0 && S.tut >= 99) { beetleT = rnd(360, 540); const c = trees.filter(t => t.alive && Math.hypot(t.x - pl.x, t.y - pl.y) < 420 && Math.hypot(t.x - pl.x, t.y - pl.y) > 80); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } const pick = c.slice(0, 6); pick.forEach(t => { t.beetle = true; t.dirty = true; }); if (pick.length) { beetle = { t: 120, done: 0, n: pick.length, list: pick }; toast("🐛 Borkenkäfer!<br>Fälle die braunen Bäume, bevor sie sich ausbreiten!", 3.5); say("Borkenkäfer! Fäll die kranken Bäume schnell!", true); } } }
  else { beetle.t -= dt; const left = beetle.list.filter(t => t.beetle && t.alive).length; beetle.left = left;
    if (!left) { const m = Math.floor(ITEMS[wood()].val * valMult() * 60); S.money += m; S.total += m; S.stars += 3; toast("🐛 Alle Käferbäume gefällt!<br>+" + fmt(m) + " 💰 · +3 ⭐", 3); snd("quest"); beetle = null; }
    else if (beetle.t <= 0) { beetle.list.forEach(t => { if (t.beetle && t.alive) { t.beetle = false; t.alive = false; t.burnt = true; t.resp = 120; t.dirty = true; } }); toast("🐛 Zu spät – die Käfer haben " + left + " Bäume zerstört.", 3); beetle = null; } }
  // Bär klaut Stämme vom Stapel
  if (!bear) { bearT -= dt; if (bearT <= 0 && S.pile.length >= 8 && S.tut >= 99) { bearT = rnd(180, 300); bear = { type: "baer", x: rnd(150, WW - 150), y: FOREST_Y - 30, a: 0, sp: 0, st: "hin", carry: 0, t: 0 }; animals.push(bear); toast("🐻 Ein Bär schleicht zu deinem Holzstapel!<br>Verjag ihn!", 3); say("Ein Bär will an unser Holz!"); } }
  else {
    const b = bear; let tx, ty, sp = 32;
    if (b.st === "hin") { tx = PILE.x; ty = PILE.y - 20; if (Math.hypot(tx - b.x, ty - b.y) < 12) { b.st = "klaut"; b.t = 0; } }
    if (b.st === "klaut") { tx = b.x; ty = b.y; sp = 0; b.t += dt; if (b.t > 1.5 && S.pile.length) { S.pile.pop(); b.carry++; b.t = 0; } if (b.carry >= 6 || !S.pile.length) b.st = "weg"; }
    if (b.st === "weg" || b.st === "flieht") { tx = b.x + (b.x < WW / 2 ? -1 : 1) * 50; ty = 60; sp = b.st === "flieht" ? 90 : 40; }
    if (b.st !== "flieht" && Math.hypot(pl.x - b.x, pl.y - b.y) < 32 * (veh().id === "fuss" ? 1 : 1.5)) { b.st = "flieht"; for (let i = 0; i < b.carry; i++) S.pile.push(wood()); S.stars += 2; S.bears++; quest("animal", 1); floatTxt(b.x, b.y, "🐻 verjagt! +2 ⭐", "#ffe0b2"); snd("star"); vib(40); b.carry = 0; }
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1; if (sp) { b.a = Math.atan2(dx, -dy); b.x += dx / d * sp * dt; b.y += dy / d * sp * dt; } b.sp = sp;
    if (b.y < 70) { animals.splice(animals.indexOf(b), 1); bear = null; }
  }
  // Wildtiere wandern, flüchten vor der Figur
  for (const an of animals) { if (an === bear) continue; an.t -= dt; const dp = Math.hypot(pl.x - an.x, pl.y - an.y);
    if (dp < 60) { an.a = Math.atan2(an.x - pl.x, -(an.y - pl.y)); an.sp = 70; an.graze = false; }
    else if (an.t <= 0) { an.t = rnd(2, 6); an.graze = Math.random() < .5; an.sp = an.graze ? 0 : rnd(10, 22); an.a += rnd(-1.5, 1.5); }
    an.x += Math.sin(an.a) * an.sp * dt; an.y -= Math.cos(an.a) * an.sp * dt; if (an.sp > 30) an.sp *= Math.pow(.6, dt);
    if (an.x < 30 || an.x > WW - 30 || an.y < 60 || an.y > FOREST_Y - 30) { an.a += Math.PI; an.x = clamp(an.x, 30, WW - 30); an.y = clamp(an.y, 60, FOREST_Y - 30); } }
}

// ================== Lkw-Export ==================
const truck = { st: "weg", t: 60, need: 0, loaded: 0, val: 0, x: 1600 };
function stepTruck(dt) {
  if (!S.bld.rampe) { truck.st = "weg"; return; }
  const f = truck;
  if (f.st === "weg") { f.t -= dt; if (f.t <= 0) { f.st = "kommt"; f.x = 1600; f.need = clamp(Math.round(cap() * 2.5), 20, 300); f.loaded = 0; f.val = 0; toast("🚚 Ein Holz-Lkw kommt!<br>Fülle ihn mit Stämmen vom Stapel.", 3); } }
  else if (f.st === "kommt") { f.x -= 140 * dt; if (f.x <= 1085) { f.x = 1085; f.st = "laden"; f.t = 120; } }
  else if (f.st === "laden") { f.t -= dt; f.lt = (f.lt || 0) - dt;
    if (f.lt <= 0 && S.pile.length && f.loaded < f.need) { f.lt = 1 / (up("saege") * 1.2 + 2); const tp = S.pile.pop(); f.loaded++; f.val += ITEMS[tp].val * valMult(); }
    if (f.loaded >= f.need) { const pay = Math.floor(f.val * 1.6); S.money += pay; S.total += pay; S.stars += 3; S.trucks++; passXP(20); toast("🚚 Lkw voll beladen!<br>+" + fmt(pay) + " 💰 (x1,6) · +3 ⭐", 4); snd("quest"); f.st = "faehrt"; }
    else if (f.t <= 0) { const pay = Math.floor(f.val); S.money += pay; S.total += pay; toast("🚚 Der Lkw fährt los – " + f.loaded + "/" + f.need + "<br>+" + fmt(pay) + " 💰", 3); f.st = "faehrt"; } }
  else if (f.st === "faehrt") { f.x += 140 * dt; if (f.x > 1650) { f.st = "weg"; f.t = rnd(80, 150); } }
}

// ================== Spielschritt ==================
let coinAcc = 0, coinT = 0, procT = 0, unloadT = 0, autosave = 0, time = 0, lbT = 25, stack = 0;
function step(dt) {
  time += dt;
  const v = veh(), cp = cap(), D = dps();
  // Steuerung (relativ zur Kamera)
  let tx = 0, ty = 0, mag = 0;
  if (joy.on) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy); if (d > 6) { mag = Math.min(1, d / 55); const yw = R3.camYaw(), cx = dx / d, cy = dy / d; tx = cx * Math.cos(yw) - cy * Math.sin(yw); ty = cx * Math.sin(yw) + cy * Math.cos(yw); } }
  if (sprintT > 0) { sprintT -= dt; if (sprintT <= 0) sprintCd = 15; } else if (sprintCd > 0) sprintCd -= dt;
  let turn = 0;
  if (mag > 0) { const ta = Math.atan2(tx, -ty); let da = ta - pl.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; turn = clamp(da, -(v.id === "fuss" ? 10 : 4) * dt, (v.id === "fuss" ? 10 : 4) * dt); pl.a += turn; }
  pl.turn = lerp(pl.turn, turn / Math.max(dt, .001) / 4, .1);
  pl.fly = !!v.fly;
  const target = up("schuhe") * v.speed * mag * (sprintT > 0 ? 1.8 : 1) * (chopT > 0 && v.id === "fuss" ? .5 : 1);
  pl.sp = lerp(pl.sp, target, 1 - Math.exp(-(v.id === "fuss" ? 10 : 4) * dt));
  const hx = Math.sin(pl.a), hy = -Math.cos(pl.a);
  pl.x += hx * pl.sp * dt; pl.y += hy * pl.sp * dt;
  pl.x = clamp(pl.x, 10, WW - 10); pl.y = clamp(pl.y, 30, WH - 30);
  // Gebäude als Hindernis
  const pr = v.id === "fuss" ? 5 : v.id === "karre" ? 7 : 13;
  if (!pl.fly) for (const [bx, by, bw, bh] of obstacles()) { const ox = clamp(pl.x, bx - bw, bx + bw), oy = clamp(pl.y, by - bh, by + bh), d = Math.hypot(pl.x - ox, pl.y - oy); if (d < pr) { if (d > 0) { pl.x += (pl.x - ox) / d * (pr - d); pl.y += (pl.y - oy) / d * (pr - d); } else pl.y = by + bh + pr; } }
  // Bäume: Kollision + Fällen
  chopT = Math.max(0, chopT - dt);
  const reach = v.id === "harvester" ? 26 : v.fly ? 18 : 7;
  let best = null, bd = 1e9;
  near(pl.x, pl.y, 60, t => {
    if (!t.alive) return; const r = trunkR(t) + 1, dx = pl.x - t.x, dy = pl.y - t.y, d = Math.hypot(dx, dy) || 1;
    if (!pl.fly && d < r + pr) { pl.x += dx / d * (r + pr - d); pl.y += dy / d * (r + pr - d); }
    const facing = (-dx * hx - dy * hy) / d; if (d < r + pr + reach && (facing > .2 || d < r + pr + 2) && d < bd) { bd = d; best = t; }
  });
  if (best && (best.grow === undefined || best.grow >= 1)) {
    best.hp -= D * (sprintT > 0 ? 2 : 1) * dt; best.hit = .12; chopT = .2;
    if (S.tool >= 2 || v.chop > 1.5) snd("saw"); else snd("chop");
    if (Math.random() < .35) R3.fxChips(best.x, best.y, 8, 2, ITEMS[wood()].end);
    if (best.hp <= 0) fell(best, pl.x, pl.y);
  }
  // Stämme fallen erst nach der Baum-Animation auf den Boden
  for (let i = pending.length - 1; i >= 0; i--) { const p = pending[i]; p.wait -= dt; if (p.wait <= 0) { items.push(p); pending.splice(i, 1); } }
  // Einsammeln
  const mr = 18 * v.mag + (pl.fly ? 25 : 0);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]; it.t += dt; const d = Math.hypot(pl.x - it.x, pl.y - it.y);
    if (S.cargo.length < cp && d < mr) { const pull = 260 * (1 - d / mr) + 60; it.x += (pl.x - it.x) / d * pull * dt; it.y += (pl.y - it.y) / d * pull * dt; it.h = Math.max(0, (it.h || 0) + dt * 20);
      if (d < 7) { S.cargo.push(it.type); items.splice(i, 1); snd("pick"); if (S.cargo.length >= cp) { toast("🎒 Voll beladen!<br>Bring die Stämme zur Abgabe.", 2); vib(60); say("Voll beladen! Ab zum Sägewerk."); } } }
  }
  if (items.length > 280) items.splice(0, items.length - 280);
  // Abgabe am Sägewerk
  const inDrop = Math.hypot(pl.x - DROP.x, pl.y - DROP.y) < DROP.r + (pl.fly ? 30 : 0);
  unloadT -= dt;
  if (inDrop && S.cargo.length && unloadT <= 0) { unloadT = .04; const t = S.cargo.pop(); flyers.push({ x: pl.x, y: pl.y, sx: pl.x, sy: pl.y, tx: PILE.x + rnd(-12, 12), ty: PILE.y + rnd(-10, 10), h: 0, type: t, t: 0 }); }
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt * 2.2; const k = Math.min(1, f.t); f.x = lerp(f.sx, f.tx, k); f.y = lerp(f.sy, f.ty, k); f.h = Math.sin(k * Math.PI) * 40 + (pl.fly ? (1 - k) * 50 : 0); if (k >= 1) { S.pile.push(f.type); S.delivered++; quest("deliver", 1); flyers.splice(i, 1); } }
  // Sägewerk
  procT += dt * up("saege");
  while (procT >= 1 && S.pile.length) { procT -= 1; const t = S.pile.shift(); const val = ITEMS[t].val * valMult(); S.money += val; S.total += val; coinAcc += val; quest("earn", val); stack = Math.min(160, stack + 1); }
  if (!S.pile.length) procT = Math.min(procT, 1);
  stack = Math.max(0, stack - dt * .6);
  coinT -= dt; if (coinAcc > 0 && coinT <= 0) { floatTxt(CASH.x + rnd(-10, 10), CASH.y, "+" + fmt(coinAcc), "#fff59d", 30); coinAcc = 0; coinT = .35; snd("coin"); }
  // Waldarbeiter
  const wd = up("kraft") * .5 * TOOLS[S.tool].mult;
  for (const w of workers) {
    let gx, gy;
    if (w.st === "seek") { let b = null, bd2 = 1e9; for (let k = 0; k < 40; k++) { const t = trees[Math.floor(Math.random() * trees.length)]; if (!t || !t.alive || t.fire || (t.grow !== undefined && t.grow < 1)) continue; const d = Math.hypot(t.x - w.x, t.y - w.y) + (FOREST_Y - t.y) * .25; if (d < bd2) { bd2 = d; b = t; } } if (b) { w.tgt = b; w.st = "go"; } }
    if (w.st === "go") { const t = w.tgt; if (!t.alive) { w.st = "seek"; continue; } gx = t.x; gy = t.y + trunkR(t) + 5; if (Math.hypot(gx - w.x, gy - w.y) < 3) w.st = "chop"; }
    if (w.st === "chop") { const t = w.tgt; if (!t.alive) { w.st = w.carry.length ? "home" : "seek"; continue; } w.a = Math.atan2(t.x - w.x, -(t.y - w.y)); t.hp -= wd * dt; t.hit = .1; if (Math.random() < .1) R3.fxChips(t.x, t.y, 8, 1, ITEMS[wood()].end);
      if (t.hp <= 0) { const logs = fell(t, w.x, w.y, true); for (const l of logs) if (w.carry.length < 4) w.carry.push(l.type); else { l.wait = 1.1; pending.push(l); } w.st = "home"; } }
    if (w.st === "home") { gx = PILE.x + rnd(-5, 5); gy = PILE.y - 22; if (Math.hypot(gx - w.x, gy - w.y) < 6) { S.pile.push(...w.carry); S.delivered += w.carry.length; w.carry = []; w.st = "seek"; } }
    if (gx !== undefined) { const dx = gx - w.x, dy = gy - w.y, d = Math.hypot(dx, dy) || 1, sp = 42; w.a = Math.atan2(dx, -dy); w.x += dx / d * Math.min(d, sp * dt); w.y += dy / d * Math.min(d, sp * dt); }
  }
  // Nachwachsen
  for (const t of trees) { if (t.hit > 0) t.hit -= dt; if (!t.alive) { t.resp -= dt; if (t.resp <= 0 && Math.hypot(pl.x - t.x, pl.y - t.y) > 30) { t.alive = true; t.burnt = false; t.grow = 0; t.hp = t.max; t.dirty = true; } } else if (t.grow !== undefined && t.grow < 1) { t.grow = Math.min(1, t.grow + dt / (S.bld.baumschule ? 8 : 20)); t.dirty = true; if (t.grow >= 1) { S.planted++; quest("plant", 1); if (S.bld.baumschule && S.planted % 25 === 0) { S.stars++; floatTxt(t.x, t.y, "🌱 Aufgeforstet! +1 ⭐", "#c5e1a5"); } } } }
  stepEvents(dt); stepTruck(dt); stepTutorial(); stepMission();
  for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.t += dt; if (f.t > 1.4) floaters.splice(i, 1); }
  if (zone().snow || zone().night) { for (let i = 0; i < 2; i++) if (snow.length < 120) snow.push({ x: Math.random() * (OW + 100), y: -10, vx: rnd(-20, 0), vy: rnd(30, 70), r: rnd(1, 2.6) }); }
  for (let i = snow.length - 1; i >= 0; i--) { const s = snow[i]; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y > OH + 10) snow.splice(i, 1); }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("on"); }
  autosave += dt; if (autosave > 5) { autosave = 0; save(); checkDaily(); }
  lbT -= dt; if (lbT <= 0) { lbT = 120; lbSubmit().catch(() => {}); }
  setMood(fire || bear || (beetle && beetle.t < 30) ? "gefahr" : zone().night ? "atlantis" : nightLevel() > .6 ? "nacht" : "hell");
}
let obsCache = null, obsKey = "";
function obstacles() {
  const k = JSON.stringify([S.bld, S.pos]); if (k === obsKey) return obsCache; obsKey = k;
  obsCache = [[MILL.x, MILL.y, 60, 35]]; for (const id in BUILD) if (S.bld[id]) { const b = bpos(id); obsCache.push([b.x, b.y, 40, 25]); }
  return obsCache;
}

// Tag & Nacht (ein Tag = 8 Minuten)
const DAY_LEN = 480;
function nightLevel() {
  const ph = (((Date.now() / 1000 + S.dayOffset) % DAY_LEN) + DAY_LEN) % DAY_LEN / DAY_LEN;
  const raw = .5 - .5 * Math.cos(ph * 6.2832), n = clamp((raw - .32) / .36, 0, 1), sm = n * n * (3 - 2 * n);
  return zone().night ? Math.max(sm, .7) : sm;
}

// ================== 2D-Ebene ==================
const ov = $("ov"), octx = ov.getContext("2d");
let OW = 1, OH = 1, ODPR = 1;
function resize() { OW = window.innerWidth; OH = window.innerHeight; ODPR = Math.min(window.devicePixelRatio || 1, 3); ov.width = Math.round(OW * ODPR); ov.height = Math.round(OH * ODPR); R3.resize(OW, OH); }
function arrow(g, x, y, col, label) {
  const p = R3.project(x, y, 0); if (p.x > 20 && p.x < OW - 20 && p.y > 130 && p.y < OH - 120) return p;
  const cx = OW / 2, cy = OH / 2, a = Math.atan2(p.y - cy, p.x - cx), ex = clamp(cx + Math.cos(a) * OW, 46, OW - 46), ey = clamp(cy + Math.sin(a) * OH, 170, OH - 140);
  g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = col; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 0); g.lineTo(-10, -14); g.lineTo(-4, 0); g.lineTo(-10, 14); g.closePath(); g.fill(); g.stroke(); g.restore();
  if (label) { g.font = "800 12px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 3; g.strokeText(label, ex, ey + 28); g.fillText(label, ex, ey + 28); } return null;
}
function drawOverlay() {
  const g = octx; g.setTransform(ODPR, 0, 0, ODPR, 0, 0); g.clearRect(0, 0, OW, OH);
  g.textAlign = "center"; g.font = "800 17px system-ui,sans-serif"; g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.7)";
  for (const f of floaters) { const p = R3.project(f.x, f.y, f.h + f.t * 30); g.globalAlpha = 1 - f.t / 1.4; g.strokeText(f.txt, p.x, p.y); g.fillStyle = f.col; g.fillText(f.txt, p.x, p.y); }
  g.globalAlpha = 1;
  if (S.cargo.length >= cap()) arrow(g, DROP.x, DROP.y, "#ffb74d", "⬇ Abgabe");
  if (burning.size) { const t = [...burning][0]; arrow(g, t.x, t.y, "#ff5252", "🔥 Feuer"); for (const b of burning) { const p = R3.project(b.x, b.y, 60); if (p.vis) { g.font = "20px system-ui"; g.fillText("🔥", p.x, p.y); } } }
  if (beetle) { const t = beetle.list.find(o => o.beetle && o.alive); if (t) arrow(g, t.x, t.y, "#a1887f", "🐛 " + Math.ceil(beetle.t) + " s"); for (const b of beetle.list) if (b.beetle && b.alive) { const p = R3.project(b.x, b.y, 55); g.font = "18px system-ui"; g.fillText("🐛", p.x, p.y); } }
  if (bear && bear.st !== "flieht") { const p = arrow(g, bear.x, bear.y, "#8d6e63", "🐻 Bär"); const q = R3.project(bear.x, bear.y, 28); g.font = "800 13px system-ui"; g.fillStyle = "#ffe0b2"; g.strokeText("🐻 " + (bear.carry ? "hat " + bear.carry + " Stämme!" : "!"), q.x, q.y); g.fillText("🐻 " + (bear.carry ? "hat " + bear.carry + " Stämme!" : "!"), q.x, q.y); }
  if (truck.st === "laden" || truck.st === "kommt") { const p = R3.project(truck.x, 1760, 50); if (p.vis) { const w = 140; g.fillStyle = "rgba(20,30,10,.8)"; g.fillRect(p.x - w / 2, p.y - 12, w, 32); g.fillStyle = "#8bc34a"; g.fillRect(p.x - w / 2 + 3, p.y + 12, (w - 6) * truck.loaded / truck.need, 5); g.font = "800 12px system-ui"; g.fillStyle = "#fff"; g.fillText("🚚 " + truck.loaded + "/" + truck.need + (truck.st === "laden" ? " · " + Math.ceil(truck.t) + " s" : ""), p.x, p.y + 6); } }
  if (S.tut < 99) { const st = TUT[S.tut], tg = st.target && st.target(); if (tg) { const p = arrow(g, tg.x, tg.y, "#69f0ae", ""); if (p) { const q = R3.project(tg.x, tg.y, 30 + Math.sin(time * 6) * 4); g.fillStyle = "#69f0ae"; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x, q.y + 16); g.lineTo(q.x - 12, q.y); g.lineTo(q.x - 5, q.y); g.lineTo(q.x - 5, q.y - 16); g.lineTo(q.x + 5, q.y - 16); g.lineTo(q.x + 5, q.y); g.lineTo(q.x + 12, q.y); g.closePath(); g.fill(); g.stroke(); } } }
  // Regen / Schnee
  if (rain > 0 || storm > 0) { g.strokeStyle = "rgba(200,220,255,.45)"; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 90; i++) { const x = (Math.random() * (OW + 100)) - 50, y = Math.random() * OH; g.moveTo(x, y); g.lineTo(x - 4 - (storm > 0 ? 10 : 0), y + 16); } g.stroke(); g.fillStyle = "rgba(40,50,70,.12)"; g.fillRect(0, 0, OW, OH); }
  if (snow.length) { g.fillStyle = zone().night ? "rgba(200,170,255,.8)" : "rgba(255,255,255,.85)"; for (const s of snow) { g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.28); g.fill(); } }
  if (joy.on) { g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 3; g.beginPath(); g.arc(joy.ox, joy.oy, 55, 0, 6.28); g.stroke(); const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 55); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(joy.ox + (d ? dx / d * m : 0), joy.oy + (d ? dy / d * m : 0), 24, 0, 6.28); g.fill(); }
}

// ================== Saison-Pass ==================
// 30 Stufen pro Saison (28 Tage). Erfahrung gibt es fürs Fällen, Abliefern, Aufträge, Lkws und Tiere.
const PASS_LV = 30, PASS_XP = 120, PASS_GOLD = 40, SEASON_MS = 28 * 864e5, SEASON0 = Date.UTC(2026, 11, 1);
const SEASON_NAMES = ["Winterholz", "Frühlingssaft", "Sommerharz", "Herbstlaub"];
const seasonId = () => Math.floor((Date.now() - SEASON0) / SEASON_MS) + 1;
function passS() { const id = seasonId(); if (!S.pass || S.pass.sid !== id) S.pass = { sid: id, xp: 0, gold: false, free: [], goldC: [] }; return S.pass; }
const passLv = () => Math.min(PASS_LV, Math.floor(passS().xp / PASS_XP));
function passXP(n) { if (!n) return; const before = passLv(); passS().xp += n; const now = passLv(); if (now > before) { toast("🎟️ Saison-Pass Stufe " + now + "!<br>Belohnung abholen unter ☰ Mehr", 2.5); snd("star"); } }
function passReward(L, gold) {
  const base = Math.max(500, ITEMS[wood()].val * valMult() * 25);
  if (gold) return L === PASS_LV ? { s: 50, txt: "50 ⭐ + Titel" } : L % 5 === 0 ? { boost: 30, txt: "2× Holzwert · 30 Min" } : L % 2 ? { m: niceNum(base * (2 + L / 4)), txt: "" } : { s: 4, txt: "4 ⭐" };
  return L % 10 === 0 ? { boost: 15, txt: "2× Holzwert · 15 Min" } : L % 3 === 0 ? { s: 2 + Math.floor(L / 10), txt: (2 + Math.floor(L / 10)) + " ⭐" } : { m: niceNum(base * (1 + L / 6)), txt: "" };
}
function passClaimable() { const p = passS(), lv = passLv(); for (let L = 1; L <= lv; L++) if (!p.free.includes(L) || (p.gold && !p.goldC.includes(L))) return true; return false; }
function passClaim(L, t) {
  const p = passS(), gold = t === "g", list = gold ? p.goldC : p.free; if (L > passLv() || list.includes(L) || (gold && !p.gold)) return showPass();
  const r = passReward(L, gold); list.push(L);
  if (r.m) { S.money += r.m; S.total += r.m; } if (r.s) S.stars += r.s; if (r.boost) S.boostUntil = Math.max(Date.now(), S.boostUntil || 0) + r.boost * 60000;
  if (gold && L === PASS_LV) S.champion = (S.champion || 0) + 1;
  snd("coin"); vib(30); save(); showPass();
}
function showPass() {
  const p = passS(), lv = passLv(), name = SEASON_NAMES[(seasonId() - 1) % 4], left = Math.ceil((SEASON0 + seasonId() * SEASON_MS - Date.now()) / 864e5), xpIn = p.xp - lv * PASS_XP;
  const boost = Date.now() < (S.boostUntil || 0) ? `<div class="card"><div class="ic">⚡</div><div class="tx"><b>2× Holzwert aktiv</b><br><small>noch ${Math.ceil((S.boostUntil - Date.now()) / 60000)} Min</small></div></div>` : "";
  let h = head("🎟️ Saison-Pass", 1) + `<div class="card" style="display:block"><b>Saison ${seasonId()}: ${name}</b> · noch ${left} Tage<br><small>Stufe <b>${lv}</b> / ${PASS_LV}${lv < PASS_LV ? " · " + xpIn + " / " + PASS_XP + " EP" : " · Maximum!"}</small>
    <div style="height:10px;border-radius:6px;background:#2e3b22;margin-top:6px;overflow:hidden"><div style="height:100%;width:${lv >= PASS_LV ? 100 : xpIn / PASS_XP * 100}%;background:linear-gradient(90deg,#66bb6a,#ffd54f)"></div></div>
    <small>EP gibt es fürs Fällen (2), Abliefern (1), Aufträge (30), volle Lkws (20) und Bären (12).</small></div>` + boost +
    (p.gold ? `<div class="card"><div class="ic">👑</div><div class="tx"><b>Gold-Pass aktiv</b><br><small>Du bekommst auf jeder Stufe eine zweite Belohnung.</small></div></div>` : card("👑", "Gold-Pass", "Doppelte Belohnungen auf allen 30 Stufen, Boosts und 50 ⭐ am Ende.", `<button class="buy" data-act="pgold" ${S.stars < PASS_GOLD ? "disabled" : ""}>${PASS_GOLD} ⭐</button>`));
  for (let L = 1; L <= PASS_LV; L++) {
    const cell = (gold) => { const r = passReward(L, gold), got = (gold ? p.goldC : p.free).includes(L), can = L <= lv && !got && (!gold || p.gold), txt = r.m ? fmt(r.m) + " 💰" : r.txt;
      return `<button class="buy ${gold ? "" : "blue"}" style="flex:1;min-width:0;font-size:12px" data-act="pclaim" data-k="${L}" data-t="${gold ? "g" : "f"}" ${can ? "" : "disabled"}>${got ? "✅ " : gold && !p.gold ? "🔒 " : ""}${txt}</button>`; };
    h += `<div class="card" style="gap:6px;${L <= lv ? "" : "opacity:.6"}"><div class="ic" style="font-size:15px;font-weight:800">${L}</div>${cell(false)}${cell(true)}</div>`;
  }
  sheet(h, "pass");
}

// ================== Gebäude frei platzieren ==================
let place = null;
const PLACE_BOX = { x0: 60, x1: WW - 60, y0: FOREST_Y + 70, y1: WH - 30 };
function placeOk(k, x, y) {
  if (x < PLACE_BOX.x0 || x > PLACE_BOX.x1 || y < PLACE_BOX.y0 || y > PLACE_BOX.y1) return false;
  if (Math.abs(x - MILL.x) < 110 && Math.abs(y - MILL.y) < 70) return false;
  if (Math.hypot(x - DROP.x, y - DROP.y) < DROP.r + 60) return false;
  for (const p of [PILE, STACK, CASH]) if (Math.hypot(x - p.x, y - p.y) < 60) return false;
  if (Math.abs(x - 600) < 75 && y < MILL.y) return false;           // Weg zum Sägewerk frei lassen
  if (x > 1000 && Math.abs(y - 1760) < 50) return false;             // Lkw-Straße frei lassen
  for (const o in BUILD) if (o !== k && S.bld[o]) { const b = bpos(o); if (Math.abs(x - b.x) < 95 && Math.abs(y - b.y) < 70) return false; }
  return true;
}
function startPlace(k) {
  const b = bpos(k); place = { k, x: b.x, y: b.y, r: b.r || 0, drag: false };
  $("placeBar").classList.add("on"); $("placeName").textContent = BUILD[k].ic + " " + BUILD[k].name;
  pl.x = Math.min(WW - 20, Math.max(20, b.x)); pl.y = Math.min(WH - 10, b.y + 80); updatePlace();
}
function updatePlace() { if (!place) return; place.ok = placeOk(place.k, place.x, place.y); R3.moveBuilding(place.k, place.x, place.y, place.r, place.ok); }
function endPlace(ok) {
  if (!place) return; const k = place.k;
  if (ok && place.ok) { S.pos[k] = { x: Math.round(place.x), y: Math.round(place.y), r: place.r }; toast("🏗️ " + BUILD[k].name + " umgesetzt!", 2); snd("buy"); save(); }
  else if (ok) { toast("⛔ Hier ist kein Platz – wähle eine grüne Stelle.", 2); return; }
  place = null; $("placeBar").classList.remove("on"); R3.buildBuildings(S.bld, S.pos, true);
}
$("placeRot").onclick = () => { if (place) { place.r = (place.r + Math.PI / 2) % (Math.PI * 2); updatePlace(); } };
$("placeOk").onclick = () => endPlace(true); $("placeNo").onclick = () => endPlace(false);
window.addEventListener("pointerdown", e => { if (!place || e.target.closest("#placeBar") || e.target.closest("#hud")) return; place.drag = true; e.stopPropagation(); e.preventDefault(); const g = R3.pickGround(e.clientX, e.clientY); if (g) { place.x = g.x; place.y = g.y; updatePlace(); } }, true);
window.addEventListener("pointermove", e => { if (!place || !place.drag) return; e.stopPropagation(); const g = R3.pickGround(e.clientX, e.clientY); if (g) { place.x = g.x; place.y = g.y; updatePlace(); } }, true);
window.addEventListener("pointerup", () => { if (place) place.drag = false; }, true);

// ================== Rangliste ==================
async function sb(fn, body) { const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
function ensureId() { if (!S.lbId) S.lbId = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16))); if (!S.lbSecret) { let s = ""; for (let i = 0; i < 40; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]; S.lbSecret = s; } }
let myRank = null;
async function lbSubmit() { if (IS_TEST || !S.lbName) return; ensureId(); myRank = await sb("eb_submit", { p_id: S.lbId, p_secret: S.lbSecret, p_name: S.lbName, p_score: Math.floor(S.total), p_zone: S.zone + 1 }); }

// ================== Menüs ==================
let openPanel = null;
function sheet(html, name) { $("panel").innerHTML = html; $("sheet").classList.add("on"); openPanel = name; }
function closeSheet() { $("sheet").classList.remove("on"); openPanel = null; }
const head = (t, back) => `<h2>${back ? `<button data-act="more">‹</button>` : ""}<span style="flex:1;margin-left:${back ? 8 : 0}px">${t}</span><button data-act="close">✕</button></h2>`;
const card = (ic, title, sub, btn) => `<div class="card"><div class="ic">${ic}</div><div class="tx"><b>${title}</b><br><small>${sub}</small></div>${btn || ""}</div>`;
function showUpgrades() {
  let h = head("⬆️ Ausbau");
  for (const k in UPS) { const u = UPS[k], lv = S.lv[k], mx = lv >= u.max, c = upCost(k);
    h += card(u.ic, u.name + " · Stufe " + lv, u.desc + "<br>" + u.show(u.eff(lv)) + (mx ? "" : " → <b>" + u.show(u.eff(lv + 1)) + "</b>"), `<button class="buy" data-act="up" data-k="${k}" ${mx || S.money < c ? "disabled" : ""}>${mx ? "MAX" : "💰 " + fmt(c)}</button>`); }
  sheet(h, "up");
}
function showTools() {
  let h = head("🪓 Werkstatt") + `<div class="card"><div class="ic">💡</div><div class="tx"><small>Besseres Werkzeug multipliziert deinen Schaden. Aktuell: <b>${fmt(dps())} Schaden/s</b></small></div></div>`;
  TOOLS.forEach((t, i) => { const own = S.tools.includes(i), act = S.tool === i;
    h += card(t.ic, t.name, t.desc + " · Schaden x" + String(t.mult).replace(".", ","), `<button class="buy ${own ? "blue" : ""}" data-act="tool" data-k="${i}" ${act || (!own && S.money < t.cost) ? "disabled" : ""}>${act ? "In der Hand" : own ? "Nehmen" : "💰 " + fmt(t.cost)}</button>`); });
  h += `<h3>OUTFITS</h3>`;
  for (const o of OUTFITS) { const own = S.outfits.includes(o.id), act = S.outfit === o.id;
    h += card(`<div style="width:34px;height:34px;border-radius:8px;background:repeating-linear-gradient(90deg,${o.shirt} 0 6px,${o.shirt2} 6px 9px);border:3px solid ${o.helm}"></div>`, o.name, o.cost ? o.cost + " ⭐" : "Standard", `<button class="buy ${own ? "blue" : "purple"}" data-act="outfit" data-k="${o.id}" ${act || (!own && S.stars < o.cost) ? "disabled" : ""}>${act ? "Aktiv" : own ? "Anziehen" : "⭐ " + o.cost}</button>`); }
  sheet(h, "tools");
}
function showVehicles() {
  let h = head("🚜 Fahrzeuge");
  if (!S.bld.garage) h += `<div class="card"><div class="ic">🔒</div><div class="tx">Baue zuerst die <b>Fahrzeughalle</b> unter „Gebäude“ (${fmt(BUILD.garage.cost)} 💰).</div></div>`;
  for (const v of VEHICLES) { const own = S.vehs.includes(v.id), act = S.veh === v.id, lock = !S.bld.garage && v.id !== "fuss";
    h += card(v.ic, v.name, v.desc + `<br>Laden x${String(v.cap).replace(".", ",")} · Tempo x${String(v.speed).replace(".", ",")}${v.chop > 1 ? " · Fällen x" + String(v.chop).replace(".", ",") : ""}`, `<button class="buy ${own ? "blue" : ""}" data-act="veh" data-k="${v.id}" ${act || lock || (!own && S.money < v.cost) ? "disabled" : ""}>${act ? "Aktiv" : own ? "Einsteigen" : lock ? "🔒" : "💰 " + fmt(v.cost)}</button>`); }
  sheet(h, "veh");
}
function showBuildings() {
  let h = head("🏭 Gebäude") + `<div class="card"><div class="ic">📈</div><div class="tx"><small>Sägewerk: <b>${up("saege").toFixed(1).replace(".", ",")} Stämme/s</b> · Geld-Faktor <b>x${valMult().toFixed(2).replace(".", ",")}</b> · Stapel: ${S.pile.length}</small></div></div>`;
  for (const k in BUILD) { const b = BUILD[k], own = S.bld[k], lock = b.need && !S.bld[b.need];
    h += card(b.ic, b.name, b.desc + (lock ? " · braucht: " + BUILD[b.need].name : ""), own && k !== "rampe" ? `<button class="buy blue" data-act="move" data-k="${k}">↔ Verschieben</button>` : `<button class="buy" data-act="bld" data-k="${k}" ${own || lock || S.money < b.cost ? "disabled" : ""}>${own ? "✅ Gebaut" : lock ? "🔒" : "💰 " + fmt(b.cost)}</button>`); }
  if (S.bld.rampe) h += card("🚚", "Holz-Lkw", truck.st === "laden" ? "Wird beladen: " + truck.loaded + "/" + truck.need + " · noch " + Math.ceil(truck.t) + " s" : truck.st === "weg" ? "Nächster Lkw in ca. " + Math.ceil(truck.t) + " s" : "unterwegs");
  sheet(h, "bld");
}
function showZones() {
  let h = head("🌲 Wälder", 1);
  ZONES.forEach((z, i) => { const un = S.unlocked[i], here = S.zone === i, prev = i === 0 || S.unlocked[i - 1];
    h += card(["🌲", "🌳", "🍂", "🏔️", "🗻", "🌴", "💎"][i], (i + 1) + ". " + z.name, "Holz: " + ITEMS[z.wood].name + " · " + fmt(ITEMS[z.wood].val) + " 💰 je Stamm · Härte " + fmt(z.hp),
      here ? `<button class="buy blue" disabled>Hier</button>` : un ? `<button class="buy blue" data-act="zone" data-k="${i}">Hingehen</button>` : `<button class="buy" data-act="zone" data-k="${i}" ${!prev || S.money < z.cost ? "disabled" : ""}>${prev ? "💰 " + fmt(z.cost) : "🔒"}</button>`); });
  sheet(h, "zone");
}
function showMore() {
  sheet(head("☰ Mehr") + `<div class="mgrid"><button data-act="zones"><span>🌲</span>Wälder</button><button data-act="quests"><span>📜</span>Aufträge</button>
    <button data-act="pass"><span>🎟️</span>Saison-Pass</button><button data-act="lb"><span>🏆</span>Rangliste</button><button data-act="settings"><span>⚙️</span>Einstellungen</button></div>`, "more");
}
function showQuests() {
  checkDaily(); const d = S.daily;
  let h = head("📜 Tägliche Aufträge", 1);
  d.q.forEach((q, i) => { const p = QPOOL.find(o => o.k === q.k);
    h += `<div class="card"><div class="ic">${q.claimed ? "✅" : q.done ? "🎁" : "📜"}</div><div class="tx"><b>${p.txt(q.n)}</b><br><small>Belohnung: ${q.stars} ⭐ + ${fmt(q.money)} 💰</small><div class="prog"><div style="width:${q.p / q.n * 100}%"></div></div></div><button class="buy" data-act="claim" data-k="${i}" ${!q.done || q.claimed ? "disabled" : ""}>${q.claimed ? "Erledigt" : "Abholen"}</button></div>`; });
  const all = d.q.every(q => q.claimed);
  h += card("🧰", "Bonus-Truhe", "Alle 3 Aufträge abholen", `<button class="buy purple" data-act="bonus" ${!all || d.bonus ? "disabled" : ""}>${d.bonus ? "Geöffnet" : "5 ⭐"}</button>`);
  sheet(h, "quest");
}
async function showLb() {
  const form = `<div class="card" style="display:block"><b>Dein Name</b><br><small>So erscheinst du in der Rangliste (2–16 Zeichen).</small><input id="lbName" maxlength="16" value="${(S.lbName || "").replace(/"/g, "")}" placeholder="z. B. Holzfäller Robert"><button class="buy" style="width:100%;margin-top:8px" data-act="lbsave">Speichern</button></div>`;
  let h = head("🏆 Rangliste", 1) + `<div class="card"><div class="ic">💰</div><div class="tx"><small>Gewertet wird das insgesamt verdiente Geld. Dein Wert: <b>${fmt(S.total)}</b>${myRank ? " · Platz <b>" + myRank + "</b>" : ""}${IS_TEST ? "<br>🧪 Test-App lädt nichts hoch." : ""}</small></div></div>`;
  if (!S.lbName && !IS_TEST) { sheet(h + form, "lb"); return; }
  sheet(h + `<div id="lbList"><div class="card"><div class="tx">Lade …</div></div></div>` + (IS_TEST ? "" : form), "lb");
  try { await lbSubmit(); const top = await sb("eb_top", { p_limit: 50 }); if (openPanel !== "lb") return; const me = (S.lbId || "").slice(0, 8);
    $("lbList").innerHTML = top.length ? top.map(r => `<div class="lb ${r.id_kurz === me ? "me" : ""}"><b>${r.platz <= 3 ? ["🥇", "🥈", "🥉"][r.platz - 1] : r.platz + "."}</b><span>${String(r.name).replace(/</g, "&lt;")}</span><b style="width:auto">${fmt(r.score)}</b></div>`).join("") : `<div class="card"><div class="tx">Noch niemand drin – sei der Erste!</div></div>`;
  } catch (e) { if ($("lbList")) $("lbList").innerHTML = `<div class="card"><div class="tx">⚠️ Rangliste nicht erreichbar. Bist du online?</div></div>`; }
}
const CAMN = { standard: "Schräg von oben", nah: "Nah hinter der Figur", oben: "Draufsicht" };
function showSettings() {
  const ver = AND && AND.version ? AND.version() : "Web", q = { ultra: "Ultra", hoch: "Hoch", mittel: "Mittel" }, b = (act, on) => `<button class="buy blue" data-act="${act}">${on}</button>`;
  sheet(head("⚙️ Einstellungen", 1) +
    card("🎵", "Musik", "", b("music", S.music ? "An" : "Aus")) + card("🔊", "Geräusche", "Axt, Säge, Vögel, Motoren", b("sound", S.sound ? "An" : "Aus")) +
    card("🧔", "Förster spricht", "Sprachausgabe bei Missionen und Ereignissen", b("voice", S.voice ? "An" : "Aus")) + card("📳", "Vibration", "", b("vib", S.vib ? "An" : "Aus")) +
    card("🎥", "Kamera", "Tipp: Doppelt tippen wechselt die Kamera.", b("cam", CAMN[S.cam])) + card("🖥️", "Grafik", "Ultra = volle Auflösung. Bei Ruckeln: Hoch oder Mittel.", b("gfx", q[S.gfx])) + card("🧱", "Texturen", "Ultra 2K = gestochen scharfe Oberflächen (braucht mehr Speicher). Wirkt nach Neustart.", b("tex", S.tex === "1k" ? "Standard 1K" : "Ultra 2K")) +
    card("🔋", "Akku-Sparmodus", "30 Bilder/s und Grafik „Mittel“", b("eco", S.eco ? "An" : "Aus")) + card("🔄", "Nach Update suchen", "Version " + ver + (IS_TEST ? " (Test)" : ""), b("update", "Prüfen")) +
    card("📊", "Statistik", `Verdient: ${fmt(S.total)} 💰<br>Bäume gefällt: ${fmt(S.felled)} · Stämme geliefert: ${fmt(S.delivered)}<br>Brände gelöscht: ${S.fires} · Bären verjagt: ${S.bears} · Lkws: ${S.trucks}`) +
    card("🗑️", "Spielstand löschen", "", `<button class="buy red" data-act="reset">Löschen</button>`), "settings");
}
function showTest() {
  const t = (k, l) => `<button class="buy purple" style="margin:4px;min-width:46%" data-act="t" data-k="${k}">${l}</button>`;
  sheet(head("🧪 Test-Menü") + `<div style="display:flex;flex-wrap:wrap;justify-content:center">${t("m1", "+10 Tsd 💰")}${t("m2", "+1 Mio 💰")}${t("m3", "+1 Mrd 💰")}${t("m4", "+100 Mrd 💰")}${t("st", "+25 ⭐")}
    ${t("zones", "Alle Wälder frei")}${t("ups", "Ausbau +5")}${t("allb", "Alle Gebäude")}${t("allv", "Alle Fahrzeuge & Werkzeuge")}${t("cargo", "Rucksack füllen")}
    ${t("fire", "Waldbrand")}${t("storm", "Sturm")}${t("rain", "Regen")}${t("beetle", "Borkenkäfer")}${t("bear", "Bär")}${t("truck", "Lkw sofort")}${t("night", "Tageszeit +2 Min")}${t("tut", "Tutorial neu")}${t("mis", "Mission +1")}${t("fps", "FPS anzeigen")}${t("reset", "Alles zurücksetzen")}</div>`, "test");
}
function testAction(k) {
  if (k === "m1") S.money += 1e4; if (k === "m2") S.money += 1e6; if (k === "m3") S.money += 1e9; if (k === "m4") S.money += 1e11; if (k === "st") S.stars += 25;
  if (k === "zones") S.unlocked = S.unlocked.map(() => true);
  if (k === "ups") for (const u in UPS) { const o = S.lv[u]; S.lv[u] = Math.min(UPS[u].max, S.lv[u] + 5); if (u === "arbeiter") for (let i = o; i < S.lv[u]; i++) addWorker(); }
  if (k === "allb") for (const b in BUILD) S.bld[b] = true;
  if (k === "allv") { S.vehs = VEHICLES.map(v => v.id); S.tools = TOOLS.map((t, i) => i); S.bld.garage = true; }
  if (k === "cargo") while (S.cargo.length < cap()) S.cargo.push(wood());
  if (k === "fire") { fireT = 0; S.tut = 99; } if (k === "storm") { stormT = 0; S.tut = 99; } if (k === "rain") { rainT = 0; S.tut = 99; } if (k === "beetle") { beetleT = 0; S.tut = 99; } if (k === "bear") { bearT = 0; S.tut = 99; while (S.pile.length < 20) S.pile.push(wood()); }
  if (k === "truck") { S.bld.rampe = true; truck.st = "weg"; truck.t = 0; }
  if (k === "night") S.dayOffset += 120;
  if (k === "tut") { S.tut = 0; tutStart = null; } if (k === "mis") S.mission = Math.min(S.mission + 1, MISSIONS.length);
  if (k === "fps") { const f = $("fps"); f.style.display = f.style.display === "block" ? "none" : "block"; }
  if (k === "reset") { localStorage.removeItem(SAVE_KEY); S = freshSave(); save(); location.reload(); return; }
  save(); hudCache = ""; toast("🧪 erledigt", 1);
}
function travel(i) { S.zone = i; S.cargo = []; pl.x = DROP.x; pl.y = DROP.y + 20; pl.a = 0; pl.sp = 0; buildZone(); save(); hudCache = ""; }
function offline() {
  const capS = (S.bld.lager ? 24 : 8) * 3600, sec = Math.min(capS, (Date.now() - S.saved) / 1000), w = up("arbeiter");
  if (sec < 60 || w < 1) return;
  const z = zone(), perW = Math.min(up("kraft") * .5 * TOOLS[S.tool].mult / z.hp, 1) * (z.logs[0] + z.logs[1]) / 2 * .35;
  const gain = Math.floor(sec * w * perW * ITEMS[z.wood].val * valMult() * .3); if (gain <= 0) return;
  S.money += gain; S.total += gain;
  toast(`👷 Während du weg warst (${Math.floor(sec / 3600)} h ${Math.floor(sec % 3600 / 60)} min),<br>haben deine Waldarbeiter<br><b>${fmt(gain)} 💰</b> verdient!`, 5);
}

$("sheet").addEventListener("pointerdown", e => { if (e.target.id === "sheet") closeSheet(); });
$("captain").addEventListener("click", e => { if (e.target.closest("button")) $("captain").classList.remove("on"); });
$("panel").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; initAudio();
  const act = b.dataset.act, k = b.dataset.k;
  if (act === "close") return closeSheet(); if (act === "more") return showMore();
  if (act === "pass") return showPass(); if (act === "pclaim") return passClaim(+k, b.dataset.t); if (act === "pgold") { if (!passS().gold && S.stars >= PASS_GOLD) { S.stars -= PASS_GOLD; passS().gold = true; snd("star"); toast("👑 Gold-Pass freigeschaltet!", 2.5); save(); } return showPass(); }
  if (act === "move") { closeSheet(); return startPlace(k); }
  if (act === "zones") return showZones(); if (act === "quests") return showQuests(); if (act === "lb") return showLb(); if (act === "settings") return showSettings();
  if (act === "up") { const c = upCost(k); if (S.money >= c && S.lv[k] < UPS[k].max) { S.money -= c; S.lv[k]++; snd("buy"); vib(20); if (k === "arbeiter") addWorker(); save(); } return showUpgrades(); }
  if (act === "tool") { const i = +k; if (S.tools.includes(i)) S.tool = i; else if (S.money >= TOOLS[i].cost) { S.money -= TOOLS[i].cost; S.tools.push(i); S.tool = i; snd("buy"); vib([30, 40, 60]); toast(TOOLS[i].ic + " " + TOOLS[i].name + " gekauft!", 2); } save(); return showTools(); }
  if (act === "outfit") { const o = OUTFITS.find(x => x.id === k); if (S.outfits.includes(k)) S.outfit = k; else if (S.stars >= o.cost) { S.stars -= o.cost; S.outfits.push(k); S.outfit = k; snd("buy"); } save(); return showTools(); }
  if (act === "veh") { const v = VEHICLES.find(x => x.id === k); if (S.vehs.includes(k)) S.veh = k; else if (S.money >= v.cost && S.bld.garage) { S.money -= v.cost; S.vehs.push(k); S.veh = k; snd("buy"); vib([30, 40, 80]); toast(v.ic + " " + v.name + " gekauft!", 2.5); } while (S.cargo.length > cap()) items.push({ x: pl.x + rnd(-10, 10), y: pl.y + rnd(-10, 10), type: S.cargo.pop(), rot: rnd(0, 6), t: 0 }); save(); hudCache = ""; return showVehicles(); }
  if (act === "bld") { const d = BUILD[k]; if (!S.bld[k] && S.money >= d.cost && (!d.need || S.bld[d.need])) { S.money -= d.cost; S.bld[k] = true; snd("buy"); vib(40); toast(d.ic + " " + d.name + " gebaut!", 2); save(); } return showBuildings(); }
  if (act === "zone") { const i = +k, z = ZONES[i]; if (S.unlocked[i]) { travel(i); closeSheet(); } else if (S.money >= z.cost && S.unlocked[i - 1]) { S.money -= z.cost; S.unlocked[i] = true; snd("buy"); travel(i); closeSheet(); toast("🌲 Neuer Wald freigeschaltet:<br>" + z.name, 3); } else showZones(); return; }
  if (act === "claim") { const q = S.daily.q[+k]; if (q.done && !q.claimed) { q.claimed = true; passXP(30); S.stars += q.stars; S.money += q.money; snd("quest"); save(); } return showQuests(); }
  if (act === "bonus") { if (S.daily.q.every(q => q.claimed) && !S.daily.bonus) { S.daily.bonus = true; S.stars += 5; snd("star"); save(); } return showQuests(); }
  if (act === "lbsave") { const n = ($("lbName").value || "").trim(); if (n.length < 2) { toast("Name zu kurz", 1.5); return; } S.lbName = n.slice(0, 16); ensureId(); save(); return showLb(); }
  if (act === "music") { S.music = !S.music; setOpts({ music: S.music }); save(); return showSettings(); }
  if (act === "sound") { S.sound = !S.sound; setOpts({ sound: S.sound }); save(); return showSettings(); }
  if (act === "voice") { S.voice = !S.voice; setOpts({ voice: S.voice }); save(); return showSettings(); }
  if (act === "vib") { S.vib = !S.vib; save(); return showSettings(); }
  if (act === "cam") { cycleCam(); return showSettings(); }
  if (act === "tex") { S.tex = S.tex === "1k" ? "2k" : "1k"; save(); toast("🧱 Texturen: " + (S.tex === "1k" ? "Standard 1K" : "Ultra 2K") + " – wirkt nach dem nächsten Start.", 3); return showSettings(); }
  if (act === "gfx") { S.gfx = { ultra: "hoch", hoch: "mittel", mittel: "ultra" }[S.gfx] || "ultra"; R3.setQuality(S.gfx); save(); return showSettings(); }
  if (act === "eco") { S.eco = !S.eco; if (S.eco) { S.gfx = "mittel"; R3.setQuality("mittel"); } save(); return showSettings(); }
  if (act === "update") { if (AND && AND.checkUpdate) AND.checkUpdate(); else toast("Updates gibt es nur in der App."); return; }
  if (act === "reset") { if (b.dataset.sure) { localStorage.removeItem(SAVE_KEY); S = freshSave(); save(); location.reload(); } else { b.dataset.sure = 1; b.textContent = "Wirklich?"; } return; }
  if (act === "t") testAction(k);
});
$("btnUp").onclick = () => { initAudio(); showUpgrades(); };
$("btnTool").onclick = () => { initAudio(); showTools(); };
$("btnVeh").onclick = () => { initAudio(); showVehicles(); };
$("btnBld").onclick = () => { initAudio(); showBuildings(); };
$("btnMenu").onclick = () => { initAudio(); showMore(); };
$("btnTest").onclick = () => { initAudio(); showTest(); };
$("mission").onclick = () => { initAudio(); openMission(); };
$("btnSprint").onclick = () => { initAudio(); if (sprintT <= 0 && sprintCd <= 0) { sprintT = 4; snd("turbo"); vib([20, 30, 60]); quest("sprint", 1); } };
if (IS_TEST) { $("btnTest").style.display = ""; $("testTag").style.display = "block"; }

// ================== HUD ==================
let hudCache = "";
function hud(night) {
  const cp = cap(), c = S.cargo.length;
  $("btnSprint").style.setProperty("--p", (sprintT > 0 ? 100 : 100 - Math.max(0, sprintCd) / 15 * 100) + "%"); $("btnSprint").classList.toggle("on", sprintT > 0);
  $("dayIcon").textContent = zone().night ? "✨" : night > .7 ? "🌙" : night > .15 ? "🌅" : rain > 0 ? "🌧️" : "☀️";
  const m = MISSIONS[S.mission], chip = S.tut < 99 ? "" : m ? `📖 ${m.t}: ${Math.min(Math.floor(m.v()), m.n)}/${m.n}` : "📖 Alle Missionen ✅";
  const h = Math.floor(S.money) + "|" + S.stars + "|" + c + "|" + cp + "|" + S.zone + "|" + chip + "|" + (S.daily && S.daily.q.map(q => q.done + "" + q.claimed).join());
  if (h === hudCache) return; hudCache = h;
  $("money").textContent = "💰 " + fmt(S.money); $("stars").textContent = "⭐ " + S.stars;
  $("cargoBar").style.width = (c / cp * 100) + "%"; $("cargoBar").classList.toggle("full", c >= cp);
  $("cargoTxt").textContent = c >= cp ? "🎒 Voll! Ab zur Abgabe" : "🪵 Stämme " + c + " / " + cp;
  $("zoneName").textContent = "🌲 " + zone().name; $("mission").textContent = chip; $("mission").style.display = chip ? "block" : "none";
  $("btnUp").classList.toggle("dot", Object.keys(UPS).some(k => S.lv[k] < UPS[k].max && S.money >= upCost(k)));
  $("btnTool").classList.toggle("dot", TOOLS.some((t, i) => !S.tools.includes(i) && S.money >= t.cost));
  $("btnVeh").classList.toggle("dot", S.bld.garage && VEHICLES.some(v => !S.vehs.includes(v.id) && S.money >= v.cost));
  $("btnBld").classList.toggle("dot", Object.keys(BUILD).some(k => !S.bld[k] && S.money >= BUILD[k].cost && (!BUILD[k].need || S.bld[BUILD[k].need])));
  const nz = S.unlocked.indexOf(false); $("btnMenu").classList.toggle("dot", (nz > 0 && S.money >= ZONES[nz].cost) || (!!S.daily && S.daily.q.some(q => q.done && !q.claimed)) || passClaimable());
}

// ================== Eingabe ==================
const ZMIN = .5, ZMAX = 2.6, pts = new Map(); let pinch = null;
function setZoom(z) { S.zoom = clamp(z, ZMIN, ZMAX); R3.setZoom(S.zoom); }
const CAMS = ["standard", "nah", "oben"]; let lastTap = 0, lastTapX = 0, lastTapY = 0;
function cycleCam() { S.cam = CAMS[(CAMS.indexOf(S.cam) + 1) % 3]; R3.setCamMode(S.cam); toast("🎥 Kamera: " + CAMN[S.cam], 1.4); save(); }
ov.addEventListener("pointerdown", e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: S.zoom }; joy.on = false; }
  const now = performance.now(); if (now - lastTap < 300 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 30 && pts.size <= 1) { cycleCam(); lastTap = 0; } else { lastTap = now; lastTapX = e.clientX; lastTapY = e.clientY; } }, true);
ov.addEventListener("pointermove", e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; setZoom(pinch.z * pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); } }, true);
const endPt = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
ov.addEventListener("pointerup", endPt, true); ov.addEventListener("pointercancel", endPt, true);
ov.addEventListener("wheel", e => { e.preventDefault(); setZoom(S.zoom * (e.deltaY > 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
$("zIn").onclick = () => setZoom(S.zoom / 1.25); $("zOut").onclick = () => setZoom(S.zoom * 1.25);
ov.addEventListener("pointerdown", e => { initAudio(); if (joy.on || pinch) return; joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; try { ov.setPointerCapture(e.pointerId); } catch (_) {} if (!S.helpSeen) S.helpSeen = true; });
ov.addEventListener("pointermove", e => { if (joy.on && !pinch && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
const endJoy = e => { if (e.pointerId === joy.id) joy.on = false; };
ov.addEventListener("pointerup", endJoy); ov.addEventListener("pointercancel", endJoy);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); else { offline(); last = performance.now(); } });
window.addEventListener("resize", resize);
window.closeTopSheet = () => { if (openPanel) { closeSheet(); return true; } if ($("captain").classList.contains("on")) { $("captain").classList.remove("on"); return true; } return false; };

// ================== Start & Hauptschleife ==================
// ---------- Grafik-Datenpaket: einmal herunterladen, danach offline ----------
const PAK_URL = v => "https://github.com/robertpahl1987-creator/eisbrecher/releases/download/daten/waldbaron-pak-" + v + ".zip";
async function ensurePak(lb, lt) {
  const A = window.Android; if (!A || !A.pakVersion) return true;            // Browser-Test: Paket liegt neben dem Spiel
  let need = ""; try { need = (await (await fetch("pakver.txt")).text()).trim(); } catch (e) {}
  const have = A.pakVersion(); if (!need || have === need) return !!have || !need;
  const box = $("loadAct"), mb = n => Math.round(n / 1048576);
  return new Promise(res => {
    const ask = (msg, retry) => {
      lt.innerHTML = msg; box.innerHTML = `<button class="lbtn" id="pakGo">${retry ? "🔁 Nochmal versuchen" : "⬇️ Jetzt laden"}</button>` + (have ? `<button class="lbtn alt" id="pakOld">Mit altem Paket spielen</button>` : `<button class="lbtn alt" id="pakSkip">Ohne Paket (einfache Grafik)</button>`);
      $("pakGo").onclick = () => { box.innerHTML = ""; lt.textContent = "Verbinde …"; A.pakDownload(PAK_URL(need), need); };
      const o = $("pakOld") || $("pakSkip"); o.onclick = () => { box.innerHTML = ""; res(!!have); };
    };
    window.onPak = (p, st, done, total) => {
      if (st === "fehler") return ask("❌ Download unterbrochen. Er wird beim nächsten Versuch an derselben Stelle fortgesetzt.", true);
      lb.style.width = Math.round(Math.max(0, p) * 100) + "%";
      lt.textContent = st === "laden" ? `Grafik-Paket wird geladen … ${mb(done)} / ${mb(total)} MB` : st === "entpacken" ? "Grafik-Paket wird entpackt …" : "Fertig!";
      if (st === "fertig") res(true);
    };
    const free = +(A.freeMB ? A.freeMB() : 9999);
    ask((have ? "🌲 Neues Grafik-Paket verfügbar!" : "🌲 Einmalig das Grafik-Paket laden") + "<br><small>ca. 160 MB · WLAN empfohlen · danach offline spielbar" + (free < 500 ? "<br>⚠️ Nur noch " + free + " MB frei" : "") + "</small>");
  });
}
{ const lb = $("loadBar"), lt = $("loadTxt"); const ok = await ensurePak(lb, lt);
  if (ok) await R3.loadPak(f => { lb.style.width = Math.round(f * 100) + "%"; lt.textContent = "Grafik wird aufgebaut … " + Math.round(f * 100) + " %"; }, { ultra: S.tex !== "1k" });
  const ls = $("loading"); if (ls) ls.remove(); }
R3.init($("gl"), S.gfx); resize(); R3.setZoom(S.zoom || 1); R3.setCamMode(S.cam || "standard");
R3.setOutfit(outfit()); R3.setTool(S.tool); R3.setVehicle(S.veh); R3.buildBuildings(S.bld, S.pos);
buildZone(); checkDaily(); offline();
setOpts({ sound: S.sound, music: S.music, voice: S.voice });
let last = performance.now(), fpsAcc = 0, fpsN = 0, autoT = 0, fpsList = [];
function loop(now) {
  if (S.eco && now - last < 31) { requestAnimationFrame(loop); return; }
  let dt = (now - last) / 1000; last = now; if (dt > .1) dt = .1;
  // automatische Grafikanpassung in den ersten Sekunden
  autoT += dt; if (!S.autoGfx && autoT > 6 && autoT < 16) fpsList.push(1 / Math.max(dt, .001));
  if (!S.autoGfx && autoT >= 16 && fpsList.length > 20) { S.autoGfx = true; const avg = fpsList.reduce((a, b) => a + b, 0) / fpsList.length; if (avg < 28 && S.gfx !== "mittel") { S.gfx = "mittel"; S.tex = "1k"; R3.setQuality("mittel"); toast("🖥️ Grafik automatisch auf „Mittel“ gestellt.", 3); } else if (avg < 40 && S.gfx === "ultra") { S.gfx = "hoch"; R3.setQuality("hoch"); toast("🖥️ Grafik automatisch auf „Hoch“ gestellt.", 3); } save(); }
  step(dt);
  const night = nightLevel();
  R3.setOutfit(outfit()); R3.setTool(S.tool); R3.setVehicle(S.veh); R3.buildBuildings(S.bld, S.pos);
  R3.render({ t: time, dt, pl, trees, items, flyers, pile: S.pile, stack, money: S.money, night, workers, animals, burning, cargo: S.cargo, cap: cap(), chop: chopT, rain: rain > 0 || storm > 0, wind: storm > 0 ? 1 : rain > 0 ? .4 : 0, truckSt: truck });
  drawOverlay(); hud(night);
  updateAmbient(dt, veh().id === "fuss" || veh().id === "karre" ? -1 : clamp(pl.sp / 200, 0, 1), sprintT > 0, rain > 0 ? 0 : 1 - night, time);
  fpsAcc += dt; fpsN++; if (fpsAcc > .5) { const i = R3.info(); $("fps").textContent = Math.round(fpsN / fpsAcc) + " FPS · " + i.calls + " DC"; fpsAcc = 0; fpsN = 0; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.G = { R3, get place() { return place; }, get S() { return S; }, testAction, travel, pl, trees: () => trees, items: () => items, showUpgrades, showTools, showVehicles, showBuildings, showZones, showQuests, showSettings, openMission, truck };
