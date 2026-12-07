// ================== Erweiterungen: Eisbären, Kraken, Treibeis, Wetter, Frachter, Schlepper, Labor,
// Expedition (Prestige), Forscher, U-Boot, Weihnachten, Glücksrad, Erfolge, Sammlung, Wochen-Wettbewerb ==================
import { fmt, ITEMS, ZONES, SHIPS, SKINS, ACC, WW, LAND_Y, DOCK_POS, STORE } from "./data.js";

let A;                                   // Schnittstelle zum Hauptspiel (main.js)
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const S = () => A.S;
const E = () => S().ex;
export const isXmas = () => new Date().getMonth() === 11;

// ---------- Forschung ----------
export const RESEARCH = [
  { id: "schrauben", ic: "🔩", name: "Bessere Schiffsschrauben", desc: "+15 % Tempo",                     cost: 5000,   need: null,              sec: 60,   eff: { speed: .15 } },
  { id: "stahl",     ic: "🛠️", name: "Stahl-Legierung",          desc: "+25 % Schaden am Eis",          cost: 30000,  need: ["kristall", 50],  sec: 180,  eff: { dps: .25 } },
  { id: "kuehl",     ic: "❄️", name: "Kühlkammern",               desc: "+25 % Laderaum",                cost: 150000, need: ["fisch", 200],    sec: 300,  eff: { cargo: .25 } },
  { id: "akkus",     ic: "🔋", name: "Drohnen-Akkus",             desc: "Drohnen & Schlepper +40 %",     cost: 1e6,    need: ["stein", 100],    sec: 600,  eff: { helper: .4 } },
  { id: "radar",     ic: "📶", name: "Eis-Radar",                 desc: "+50 % goldene Schollen",        cost: 5e6,    need: ["fossil", 50],    sec: 900,  eff: { gold: .5 } },
  { id: "studie",    ic: "🦴", name: "Fossilien-Studie",          desc: "+30 % Geld",                    cost: 5e7,    need: ["zahn", 50],      sec: 1200, eff: { money: .3 } },
  { id: "logistik",  ic: "📦", name: "Offline-Logistik",          desc: "Doppelter Offline-Ertrag",      cost: 5e8,    need: ["gold", 50],      sec: 1800, eff: { offline: 1 } },
  { id: "atlantis",  ic: "🔱", name: "Atlantis-Technik",          desc: "+60 % Geld, +30 % Schaden",     cost: 5e10,   need: ["relikt", 25],    sec: 3600, eff: { money: .6, dps: .3 } }
];
// Multiplikatoren aus Forschung + Expedition
export function mult(k) {
  let m = 1; const r = E().research || {};
  for (const x of RESEARCH) if (r[x.id] && x.eff[k]) m += x.eff[k];
  const p = E().prestige || 0;
  if (k === "money") m *= 1 + .25 * p;
  if (k === "dps") m *= 1 + .1 * p;
  return m;
}

// ---------- Erfolge ----------
const ACH = [
  { id: "eis100",   ic: "🧊", name: "Eisbrecher",         txt: "100 Schollen gebrochen",    v: s => s.broken, n: 100, stars: 3 },
  { id: "eis1000",  ic: "🧊", name: "Eis-Profi",          txt: "1.000 Schollen gebrochen",  v: s => s.broken, n: 1000, stars: 8 },
  { id: "eis10000", ic: "💎", name: "Eis-Legende",        txt: "10.000 Schollen gebrochen", v: s => s.broken, n: 10000, stars: 25 },
  { id: "tier10",   ic: "🐧", name: "Tierfreund",         txt: "10 Tiere gerettet",         v: s => s.rescued, n: 10, stars: 3 },
  { id: "tier100",  ic: "🦭", name: "Tierretter",         txt: "100 Tiere gerettet",        v: s => s.rescued, n: 100, stars: 15 },
  { id: "geld1m",   ic: "💰", name: "Millionär",          txt: "1 Mio verdient",            v: s => s.total, n: 1e6, stars: 5 },
  { id: "geld1b",   ic: "🏦", name: "Milliardär",         txt: "1 Mrd verdient",            v: s => s.total, n: 1e9, stars: 15 },
  { id: "zone7",    ic: "🏛️", name: "Entdecker",          txt: "Alle 7 Zonen freigeschaltet", v: s => s.unlocked.filter(Boolean).length, n: 7, stars: 20 },
  { id: "boss",     ic: "🛡️", name: "Wikinger-Befreier",  txt: "Wikingerschiff befreit",    v: s => s.boss ? 1 : 0, n: 1, stars: 10 },
  { id: "kraken",   ic: "🐙", name: "Krakenjäger",        txt: "3 Kraken besiegt",          v: s => s.ex.kraken, n: 3, stars: 12 },
  { id: "baer",     ic: "🐻‍❄️", name: "Bärenschreck",     txt: "20 Eisbären verjagt",       v: s => s.ex.bears, n: 20, stars: 8 },
  { id: "export",   ic: "🚢", name: "Exportmeister",      txt: "10 Frachter voll beladen",  v: s => s.ex.exports, n: 10, stars: 10 },
  { id: "taucher",  ic: "🟡", name: "Schatztaucher",      txt: "10 Kisten geborgen",        v: s => s.ex.subFinds, n: 10, stars: 8 },
  { id: "forsch",   ic: "🧪", name: "Professor",          txt: "Alles erforscht",           v: s => Object.keys(s.ex.research || {}).length, n: RESEARCH.length, stars: 25 },
  { id: "expedit",  ic: "🧭", name: "Expeditionsleiter",  txt: "Erste neue Expedition",     v: s => s.ex.prestige, n: 1, stars: 10 },
  { id: "auftrag",  ic: "📜", name: "Zuverlässig",        txt: "25 Forscher-Bestellungen",  v: s => s.ex.ordersDone, n: 25, stars: 10 },
  { id: "geschenk", ic: "🎁", name: "Weihnachtself",      txt: "25 Geschenke gefunden",     v: s => s.ex.gifts, n: 25, stars: 10 },
  { id: "flotte",   ic: "⛴️", name: "Reederei",           txt: "5 Schlepper",               v: s => s.ex.tugs, n: 5, stars: 10 }
];
function collection() {
  const s = S(), sh = s.ships.length / SHIPS.length, sk = s.skins.length / SKINS.length, ac = Object.keys(s.acc).filter(k => s.acc[k]).length / Object.keys(ACC).length;
  return { sh, sk, ac, all: (sh + sk + ac) / 3 };
}

// ---------- Zustand (nicht gespeichert) ----------
const W = { bears: [], bearT: 25, kraken: null, krakenT: 120, drift: [], cur: { x: 0, y: 0, a: 0 }, whales: [], whaleT: 20, seals: [],
  weather: "klar", weatherT: 120, wv: { ns: .9 }, freighter: { st: "weg", t: 60, need: 0, loaded: 0, val: 0, x: 1400, y: 2380 },
  tugs: [], spots: [], sub: null, giftT: 0, achT: 2, weekT: 15, chunksQ: [] };
export const world = W;

export function init(api) {
  A = api;
  const s = S(); s.ex = Object.assign({ bears: 0, kraken: 0, exports: 0, gifts: 0, research: {}, resNow: null, prestige: 0, achieved: [], wheelDay: "", tugs: 0,
    orders: [], ordersDone: 0, subFinds: 0, week: "", weekBase: 0, weekPaid: {}, collDone: false }, s.ex || {});
  checkWeek();
}
export function freshEx(old) { return { bears: old.bears, kraken: old.kraken, exports: old.exports, gifts: old.gifts, research: old.research, resNow: old.resNow, prestige: old.prestige, achieved: old.achieved, wheelDay: old.wheelDay, tugs: 0, orders: [], ordersDone: old.ordersDone, subFinds: old.subFinds, week: old.week, weekBase: old.weekBase, weekPaid: old.weekPaid, collDone: old.collDone }; }

// Neue Zone: Treibeis, Tierkolonien, Schatzstellen, Geschenke
export function onZone() {
  const z = A.zone(), R = Math.random;
  W.bears = []; W.kraken = null; W.krakenT = rnd(60, 120); W.whales = [];
  W.drift = [];
  for (let i = 0; i < 16; i++) { const hp = z.hp * 1.2; W.drift.push({ x: R() * WW, y: 200 + R() * 1800, r: 22 + R() * 10, rot: R() * 6, vr: (R() - .5) * .2, hp, max: hp, alive: true, resp: 0, hit: 0, drops: [A.pickItem(z, R), A.pickItem(z, R)] }); }
  W.cur.a = A.S.zone * 1.37 + .6;
  W.seals = []; for (const g of A.bergs()) { const n = 2 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const a = R() * 6.28; W.seals.push({ x: g.x + Math.cos(a) * g.r * .78, y: g.y + Math.sin(a) * g.r * .78, a: a + Math.PI / 2, h: g.r * .18, ph: R() * 6 }); } }
  W.spots = []; for (let i = 0; i < 3; i++) newSpot();
  markGifts();
}
function newSpot() { for (let k = 0; k < 40; k++) { const x = rnd(80, WW - 80), y = rnd(300, 2150); if (A.bergs().some(g => Math.hypot(g.x - x, g.y - y) < g.r + 40)) continue; W.spots.push({ x, y, t: 0 }); return; } }
function markGifts() {
  if (!isXmas()) return; const bl = A.blocks();
  let n = bl.filter(b => b.gift && b.alive).length; const want = Math.round(bl.length * .03);
  for (let k = 0; k < 200 && n < want; k++) { const b = bl[Math.floor(Math.random() * bl.length)]; if (b.alive && !b.boss && !b.gift && !b.gold) { b.gift = true; n++; } }
}

// ---------- Zerstörte Scholle ----------
export function onBreak(b, byDrone) {
  A.R3x.chunks(b.x, b.y, b.r, b.gold);
  if (b.gift) { b.gift = false; gift(b.x, b.y); }
  for (const br of W.bears) if (br.floe === b) { br.floe = null; br.swim = true; br.x = b.x; br.y = b.y; }
}
function gift(x, y) {
  const s = S(); s.ex.gifts++;
  const r = Math.random(), v = ITEMS[A.BEST()].val * A.valMult();
  let txt;
  if (r < .45) { const m = Math.floor(v * rnd(15, 40)); s.money += m; s.total += m; txt = "+" + fmt(m) + " 💰"; }
  else if (r < .8) { const st = 1 + Math.floor(Math.random() * 3); s.stars += st; txt = "+" + st + " ⭐"; }
  else { for (let i = 0; i < 5; i++) s.storage.push(A.BEST()); txt = "5× " + ITEMS[A.BEST()].name; }
  A.floatTxt(x, y, "🎁 " + txt, "#ff8a80", 40); A.snd("star"); A.vib([20, 40, 20]);
  if (s.ex.gifts === 25 && !s.skins.includes("santa")) { s.skins.push("santa"); A.toast("🎅 25 Geschenke gefunden!<br>Neuer Skin: Weihnachtsmann", 4); }
}

// ---------- Schritt ----------
export function step(dt, t) {
  const s = S(), z = A.zone(), sh = A.ship, sc = A.shipScale();
  // Strömung (dreht sich langsam) – schiebt Schiff, Treibeis und Funde
  const ca = W.cur.a + Math.sin(t * .02) * .6, cs = 10 + A.S.zone * 1.5;
  W.cur.x = Math.sin(ca) * cs; W.cur.y = -Math.cos(ca) * cs;
  if (sh.y < LAND_Y - 160) { sh.x += W.cur.x * .35 * dt; sh.y += W.cur.y * .35 * dt; }
  for (const it of A.items()) { it.x += W.cur.x * .5 * dt; it.y += W.cur.y * .5 * dt; }
  // Treibeis
  const bow = A.bow();
  for (const d of W.drift) {
    if (!d.alive) { d.resp -= dt; if (d.resp <= 0) { d.alive = true; d.hp = d.max; d.x = W.cur.x > 0 ? -30 : WW + 30; d.y = rnd(250, 2000); } continue; }
    d.x += W.cur.x * dt; d.y += W.cur.y * dt; d.rot += d.vr * dt; if (d.hit > 0) d.hit -= dt;
    if (d.x < -60) d.x = WW + 50; if (d.x > WW + 60) d.x = -50; if (d.y < 120) d.y = 2100; if (d.y > 2150) d.y = 150;
    // Kollision Schiff
    const dx = sh.x - d.x, dy = sh.y - d.y, dd = Math.hypot(dx, dy) || 1, md = d.r * .8 + 18 * sc;
    if (dd < md) { sh.x += dx / dd * (md - dd) * .6; d.x -= dx / dd * (md - dd) * .4; }
    if (Math.hypot(bow.x - d.x, bow.y - d.y) < 14 * sc + d.r + 4) { d.hp -= bow.dps * dt; d.hit = .12; sh.contact = .15; A.snd("crunch"); if (d.hp <= 0) breakDrift(d); }
  }
  stepBears(dt, t, z, sh, sc);
  stepKraken(dt, t, z, sh, sc, bow);
  stepWhales(dt);
  stepWeather(dt);
  stepFreighter(dt, sh, sc);
  stepTugs(dt);
  stepSub(dt, sh, sc);
  stepResearch();
  W.giftT -= dt; if (W.giftT <= 0) { W.giftT = 30; markGifts(); }
  W.achT -= dt; if (W.achT <= 0) { W.achT = 2; checkAch(); }
  W.weekT -= dt; if (W.weekT <= 0) { W.weekT = 120; checkWeek(); weekSubmit().catch(() => {}); }
}
function breakDrift(d) {
  d.alive = false; d.resp = rnd(25, 50); A.R3.fxShatter(d.x, d.y, d.r, false, false); A.R3x.chunks(d.x, d.y, d.r, false); A.snd("break"); A.vib(25);
  S().broken++; A.quest("break", 1);
  for (const t of d.drops) { const a = Math.random() * 6.28; A.items().push({ x: d.x, y: d.y, type: t, t: 0, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 }); }
}

// ---------- Eisbären ----------
function stepBears(dt, t, z, sh, sc) {
  const polar = !z.lava && !z.ruins;
  W.bearT -= dt;
  if (polar && W.bearT <= 0 && W.bears.length < 3) {
    W.bearT = rnd(35, 70);
    const cand = A.blocks().filter(b => b.alive && !b.boss && Math.hypot(b.x - sh.x, b.y - sh.y) > 220 && Math.hypot(b.x - sh.x, b.y - sh.y) < 520);
    if (cand.length) { const b = cand[Math.floor(Math.random() * cand.length)]; W.bears.push({ floe: b, x: b.x, y: b.y, a: Math.random() * 6, jump: 0, jt: 2, carry: 0, life: 100, swim: false, flee: false }); }
  }
  for (let i = W.bears.length - 1; i >= 0; i--) {
    const br = W.bears[i]; br.life -= dt;
    if (br.floe && br.floe.alive) { br.x = br.floe.x; br.y = br.floe.y; }
    // Schiff kommt nah → Bär flieht ins Wasser
    if (!br.flee && Math.hypot(sh.x - br.x, sh.y - br.y) < 55 * sc) {
      br.flee = true; br.swim = true; br.floe = null; br.a = Math.atan2(br.x - sh.x, -(br.y - sh.y));
      S().stars++; S().ex.bears++; A.floatTxt(br.x, br.y, "🐻‍❄️ verjagt! +1 ⭐", "#b3e5fc", 30); A.snd("star"); A.vib(30);
      if (br.carry) { for (let k = 0; k < br.carry; k++) A.items().push({ x: br.x, y: br.y, type: A.BEST(), t: 0, vx: rnd(-60, 60), vy: rnd(-60, 60) }); br.carry = 0; }
    }
    if (br.swim) { br.x += Math.sin(br.a) * (br.flee ? 70 : 35) * dt; br.y -= Math.cos(br.a) * (br.flee ? 70 : 35) * dt; if (br.flee) br.life = Math.min(br.life, 4); }
    else {
      // von Scholle zu Scholle zu den Funden springen
      br.jt -= dt;
      if (br.jt <= 0) {
        br.jt = rnd(1.8, 3);
        let tgt = null, bd = 400; for (const it of A.items()) { const d = Math.hypot(it.x - br.x, it.y - br.y); if (d < bd) { bd = d; tgt = it; } }
        if (tgt && bd < 45) { A.items().splice(A.items().indexOf(tgt), 1); br.carry++; if (!W.warned) { W.warned = true; A.toast("🐻‍❄️ Ein Eisbär klaut deine Funde!<br>Fahr hin und verjag ihn!", 3); } }
        let best = null, bb = 1e9; const gx = tgt ? tgt.x : br.x + rnd(-80, 80), gy = tgt ? tgt.y : br.y + rnd(-80, 80);
        A.near(br.x, br.y, 90, b => { if (!b.alive || b.boss || b === br.floe) return; const d = Math.hypot(b.x - gx, b.y - gy); if (d < bb) { bb = d; best = b; } });
        if (best) { br.from = { x: br.x, y: br.y }; br.floe = best; br.jump = 1; br.a = Math.atan2(best.x - br.x, -(best.y - br.y)); }
      }
      if (br.jump > 0) br.jump = Math.max(0, br.jump - dt * 2.2);
    }
    if (br.life <= 0) W.bears.splice(i, 1);
  }
}

// ---------- Kraken (Mammut-Graben) ----------
function stepKraken(dt, t, z, sh, sc, bow) {
  if (A.S.zone !== 3) { W.kraken = null; return; }
  const k = W.kraken;
  if (!k) {
    W.krakenT -= dt;
    if (W.krakenT <= 0) {
      const hx = Math.sin(sh.a), hy = -Math.cos(sh.a); const cx = clamp(sh.x + hx * 260, 150, WW - 150), cy = clamp(sh.y + hy * 260, 250, 2050);
      const hp = z.hp * 40, ten = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; ten.push({ x: cx + Math.cos(a) * 75, y: cy + Math.sin(a) * 75, a, hp, max: hp, alive: true, hit: 0, sink: 0, slam: 0 }); }
      W.kraken = { x: cx, y: cy, ten, life: 80, rise: 0, slamT: 3 };
      // Eis über dem Kraken zerbricht
      A.near(cx, cy, 120, b => { if (b.alive && !b.boss && Math.hypot(b.x - cx, b.y - cy) < 110) A.breakBlock(b, true); });
      A.toast("🐙 Ein Kraken taucht auf!<br>Ramm seine Tentakel!", 3); A.vib([60, 60, 120]); A.snd("break");
    }
    return;
  }
  k.life -= dt; k.rise = Math.min(1, k.rise + dt * .6);
  for (const te of k.ten) {
    if (te.hit > 0) te.hit -= dt; if (te.slam > 0) te.slam -= dt;
    if (!te.alive) { te.sink = Math.min(1, te.sink + dt); continue; }
    const d = Math.hypot(bow.x - te.x, bow.y - te.y);
    if (d < 16 + 14 * sc) { te.hp -= bow.dps * dt; te.hit = .12; sh.contact = .15; sh.shake = .12; A.R3.fxSpray(te.x, te.y, 0, 2, true); A.snd("crunch"); if (te.hp <= 0) { te.alive = false; A.R3.fxRing(te.x, te.y, 20, 1); A.snd("break"); A.vib(80); } }
    const pd = Math.hypot(sh.x - te.x, sh.y - te.y), md = 14 + 18 * sc; if (pd < md) { sh.x += (sh.x - te.x) / pd * (md - pd); sh.y += (sh.y - te.y) / pd * (md - pd); }
  }
  // Tentakel-Schlag: Schiff wird geschubst und verliert etwas Ladung
  k.slamT -= dt;
  if (k.slamT <= 0) { k.slamT = rnd(2.5, 4); const alive = k.ten.filter(x => x.alive && Math.hypot(sh.x - x.x, sh.y - x.y) < 140); if (alive.length) { const te = alive[Math.floor(Math.random() * alive.length)]; te.slam = .8; const dx = sh.x - te.x, dy = sh.y - te.y, d = Math.hypot(dx, dy) || 1; sh.x += dx / d * 25; sh.y += dy / d * 25; sh.shake = .4; A.vib(120); A.R3.fxSpray(sh.x, sh.y, 0, 25, true); const lost = Math.min(2, S().cargo.length); for (let i = 0; i < lost; i++) { const tp = S().cargo.pop(); A.items().push({ x: sh.x, y: sh.y, type: tp, t: 0, vx: rnd(-90, 90), vy: rnd(-90, 90) }); } if (lost) A.floatTxt(sh.x, sh.y, "💥 -" + lost + " Ladung", "#ff8a80", 40); } }
  if (k.ten.every(x => !x.alive)) {
    const prize = Math.floor(ITEMS.zahn.val * A.valMult() * 150); S().money += prize; S().total += prize; S().stars += 5; S().ex.kraken++;
    for (let i = 0; i < 12; i++) A.items().push({ x: k.x + rnd(-60, 60), y: k.y + rnd(-60, 60), type: Math.random() < .5 ? "zahn" : "schatz3", t: 0, vx: rnd(-60, 60), vy: rnd(-60, 60) });
    A.toast("🐙 Kraken besiegt!<br>+" + fmt(prize) + " 💰 · +5 ⭐", 4); A.snd("quest"); W.kraken = null; W.krakenT = rnd(150, 240); return;
  }
  if (k.life <= 0) { A.toast("🐙 Der Kraken ist abgetaucht …", 2); W.kraken = null; W.krakenT = rnd(150, 240); }
}

// ---------- Wale ----------
function stepWhales(dt) {
  W.whaleT -= dt; const sh = A.ship;
  if (W.whaleT <= 0 && !A.zone().lava) {
    W.whaleT = rnd(35, 75);
    const a = Math.random() * 6.28, x = clamp(sh.x + Math.cos(a) * 260, 60, WW - 60), y = clamp(sh.y + Math.sin(a) * 260, 200, LAND_Y - 150);
    W.whales.push({ x, y, a: Math.random() * 6.28, t: 0, life: 12, spout: 0 });
  }
  for (let i = W.whales.length - 1; i >= 0; i--) { const w = W.whales[i]; w.t += dt; w.x += Math.sin(w.a) * 22 * dt; w.y -= Math.cos(w.a) * 22 * dt; if (w.t > w.life) W.whales.splice(i, 1); }
}

// ---------- Wetter ----------
const WEATHER = { klar: { ns: .9, ic: "☀️", name: "Klar" }, spiegel: { ns: .12, ic: "🪞", name: "Spiegelglatt" }, wind: { ns: 1.7, ic: "💨", name: "Windig" } };
function stepWeather(dt) {
  W.weatherT -= dt;
  if (W.weatherT <= 0) { W.weatherT = rnd(150, 300); const keys = Object.keys(WEATHER).filter(k => k !== W.weather); W.weather = keys[Math.floor(Math.random() * keys.length)]; A.toast(WEATHER[W.weather].ic + " Wetter: " + WEATHER[W.weather].name, 2); }
  W.wv.ns += (WEATHER[W.weather].ns - W.wv.ns) * Math.min(1, dt * .3);
}
export const weatherInfo = () => WEATHER[W.weather];

// ---------- Frachtschiff-Export ----------
const FR = { x: 1000, y: 2378 };
function stepFreighter(dt, sh, sc) {
  const f = W.freighter, s = S();
  if (!s.bld.exportkai) { f.st = "weg"; return; }
  if (f.st === "weg") { f.t -= dt; if (f.t <= 0) { f.st = "kommt"; f.x = 1500; f.need = clamp(Math.round(A.cargoCap() * 3), 30, 600); f.loaded = 0; f.val = 0; A.toast("🚢 Ein Frachtschiff kommt!<br>Fülle es, bevor es ablegt.", 3); } }
  else if (f.st === "kommt") { f.x -= 120 * dt; if (f.x <= FR.x) { f.x = FR.x; f.st = "laden"; f.t = 150; } }
  else if (f.st === "laden") {
    f.t -= dt; f.lt = (f.lt || 0) - dt;
    if (f.lt <= 0 && s.storage.length && f.loaded < f.need) { f.lt = 1 / (A.procRate() * 1.2 + 2); const tp = s.storage.pop(); f.loaded++; f.val += ITEMS[tp].val * A.valMult(); }
    if (f.loaded >= f.need) { const pay = Math.floor(f.val * 1.6); s.money += pay; s.total += pay; s.stars += 3; s.ex.exports++; A.toast("🚢 Frachter voll beladen!<br>+" + fmt(pay) + " 💰 (x1,6) · +3 ⭐", 4); A.snd("quest"); f.st = "faehrt"; }
    else if (f.t <= 0) { const pay = Math.floor(f.val); s.money += pay; s.total += pay; A.toast("🚢 Frachter legt ab – " + f.loaded + "/" + f.need + " geladen<br>+" + fmt(pay) + " 💰", 3); f.st = "faehrt"; }
  }
  else if (f.st === "faehrt") { f.x += 120 * dt; if (f.x > 1500) { f.st = "weg"; f.t = rnd(90, 160); } }
  // Kollision mit dem Frachter
  if (f.st !== "weg") { const hx = 92, hy = 20 + 12 * sc; if (Math.abs(sh.x - f.x) < hx && Math.abs(sh.y - FR.y) < hy) { const ox = hx - Math.abs(sh.x - f.x), oy = hy - Math.abs(sh.y - FR.y); if (oy < ox) sh.y += Math.sign(sh.y - FR.y || -1) * oy; else sh.x += Math.sign(sh.x - f.x || 1) * ox; } }
}
export const freighterPos = () => FR;

// ---------- Schlepper-Flotte ----------
export const tugCost = n => Math.floor(50000 * Math.pow(4, n));
function stepTugs(dt) {
  const s = S(), z = A.zone();
  while (W.tugs.length < (s.ex.tugs || 0)) W.tugs.push({ x: DOCK_POS.x + rnd(-40, 40), y: DOCK_POS.y, a: 0, st: "seek", tgt: null, carry: [], sp: 0 });
  W.tugs.length = Math.min(W.tugs.length, s.ex.tugs || 0);
  const dps = A.shipDps() * .3 * mult("helper"), spd = 95 * mult("helper");
  for (const g of W.tugs) {
    let gx, gy;
    if (g.st === "seek") { let best = null, bd = 1e9; for (let k = 0; k < 60; k++) { const b = A.blocks()[Math.floor(Math.random() * A.blocks().length)]; if (!b || !b.alive || b.boss) continue; const d = Math.hypot(b.x - g.x, b.y - g.y) + Math.abs(b.y - 2050) * .4; if (d < bd) { bd = d; best = b; } } if (best) { g.tgt = best; g.st = "go"; } }
    if (g.st === "go") { const b = g.tgt; if (!b || !b.alive) { g.st = g.carry.length >= 4 ? "home" : "seek"; continue; } gx = b.x; gy = b.y;
      if (Math.hypot(gx - g.x, gy - g.y) < b.r + 14) { gx = undefined; b.hp -= dps * dt; b.hit = .1; if (Math.random() < .3) A.R3.fxSpray(g.x, g.y, g.a, 1); if (b.hp <= 0) { const got = A.breakBlock(b, true); for (const tp of got) if (g.carry.length < 6) g.carry.push(tp); g.st = g.carry.length >= 4 ? "home" : "seek"; } } }
    if (g.st === "home") { gx = DOCK_POS.x + 40; gy = DOCK_POS.y - 20; if (Math.hypot(gx - g.x, gy - g.y) < 20) { s.storage.push(...g.carry); g.carry = []; g.st = "seek"; } }
    if (gx !== undefined) { const dx = gx - g.x, dy = gy - g.y, d = Math.hypot(dx, dy) || 1; const ta = Math.atan2(dx, -dy); let da = ta - g.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; g.a += clamp(da, -3 * dt, 3 * dt); g.sp += (spd - g.sp) * dt * 2; }
    else g.sp *= Math.pow(.2, dt);
    g.x += Math.sin(g.a) * g.sp * dt; g.y -= Math.cos(g.a) * g.sp * dt;
    g.x = clamp(g.x, 20, WW - 20); g.y = clamp(g.y, 40, LAND_Y - 30);
  }
}

// ---------- U-Boot & versunkene Kisten ----------
function stepSub(dt, sh, sc) {
  const s = S();
  for (const sp of W.spots) sp.t += dt;
  if (W.sub) { W.sub.t += dt; if (W.sub.t > 5) { finishDive(W.sub.spot); W.sub = null; } return; }
  for (const sp of W.spots) {
    const d = Math.hypot(sh.x - sp.x, sh.y - sp.y);
    if (d < 34 * sc && sh.sp < 25) { sp.wait = (sp.wait || 0) + dt;
      if (sp.wait > 1.2) { sp.wait = 0; if (!s.acc.uboot) { if (!sp.told) { sp.told = true; A.toast("🫧 Hier liegt eine versunkene Kiste!<br>Mit dem Taucher-U-Boot (Werft) holst du sie hoch.", 3); } } else { W.sub = { spot: sp, t: 0 }; A.toast("🟡 U-Boot taucht …", 2); A.snd("pick"); } } }
    else sp.wait = 0;
  }
}
function finishDive(sp) {
  const s = S(); W.spots.splice(W.spots.indexOf(sp), 1); newSpot(); s.ex.subFinds++;
  const r = Math.random(), v = ITEMS[A.BEST()].val * A.valMult(); let txt;
  if (r < .5) { const m = Math.floor(v * rnd(60, 140)); s.money += m; s.total += m; txt = "+" + fmt(m) + " 💰"; }
  else if (r < .8) { const st = 2 + Math.floor(Math.random() * 4); s.stars += st; txt = "+" + st + " ⭐"; }
  else { const tp = "schatz" + A.S.zone; for (let i = 0; i < 2; i++) s.storage.push(tp); txt = "2× " + ITEMS[tp].name; }
  A.toast("🧰 Schatzkiste geborgen!<br>" + txt, 3); A.snd("quest"); A.vib([30, 50, 30]);
}

// ---------- Forscher-Bestellungen ----------
export function onDeliver(t) {
  const s = S(); if (!s.bld.forscher) return;
  fillOrders();
  for (const o of s.ex.orders) if (o.item === t && o.p < o.n) { o.p++; if (o.p >= o.n) { A.toast("🔭 Bestellung fertig: " + o.n + "× " + ITEMS[o.item].name + "<br>Abholen in Station → Forscher", 3); A.snd("quest"); } }
}
function fillOrders() {
  const s = S(), z = A.zone();
  while (s.ex.orders.length < 3) {
    const pool = z.items.map(x => x[0]); const it = pool[Math.floor(Math.random() * pool.length)];
    const n = Math.round(rnd(20, 60) / 5) * 5; const rew = Math.floor(ITEMS[it].val * A.valMult() * n * 3);
    s.ex.orders.push({ item: it, n, p: 0, money: rew, stars: 2 + Math.floor(Math.random() * 3), who: ["Dr. Frost", "Prof. Nordlund", "Dr. Iglu", "Prof. Polaris", "Dr. Schnee"][Math.floor(Math.random() * 5)] });
  }
}

// ---------- Forschung ----------
function stepResearch() {
  const s = S(), r = s.ex.resNow;
  if (r && Date.now() >= r.end) { s.ex.research[r.id] = true; s.ex.resNow = null; const x = RESEARCH.find(o => o.id === r.id); A.toast("🧪 Forschung fertig:<br>" + x.name + " (" + x.desc + ")", 3.5); A.snd("quest"); A.save(); }
}

// ---------- Erfolge & Sammlung ----------
function checkAch() {
  const s = S();
  for (const a of ACH) if (!s.ex.achieved.includes(a.id) && a.v(s) >= a.n) { s.ex.achieved.push(a.id); s.stars += a.stars; A.toast("🏅 Erfolg: " + a.name + "<br>" + a.txt + " · +" + a.stars + " ⭐", 3); A.snd("quest"); }
  const c = collection(); if (c.all >= .999 && !s.ex.collDone) { s.ex.collDone = true; s.stars += 100; if (!s.skins.includes("diamant")) s.skins.push("diamant"); A.toast("💎 Sammlung komplett!<br>+100 ⭐ und Diamant-Skin", 5); }
}

// ---------- Wochen-Wettbewerb ----------
export function weekKey(d = new Date()) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7); return y + "-W" + w; }
const prevWeek = () => weekKey(new Date(Date.now() - 7 * 864e5));
const weekScore = () => Math.max(0, S().total - (S().ex.weekBase || 0));
function checkWeek() { const s = S(), k = weekKey(); if (s.ex.week !== k) { s.ex.week = k; s.ex.weekBase = s.total; } }
async function weekSubmit() {
  const s = S(); if (A.IS_TEST || !s.lbName || !s.lbId) return null;
  const r = await A.sb("eb_week_submit", { p_id: s.lbId, p_secret: s.lbSecret, p_name: s.lbName, p_week: s.ex.week, p_score: Math.floor(weekScore()) });
  // Preis der letzten Woche abholen
  const pw = prevWeek(); if (!s.ex.weekPaid[pw]) { const rank = await A.sb("eb_week_rank", { p_id: s.lbId, p_week: pw }); s.ex.weekPaid[pw] = true; if (rank && rank <= 10) { const st = rank === 1 ? 50 : rank <= 3 ? 30 : 15; s.stars += st; A.toast("🏆 Wochen-Wettbewerb: Platz " + rank + "!<br>+" + st + " ⭐", 5); } A.save(); }
  return r;
}

// ---------- Overlay (Bildschirm-Texte) ----------
export function overlay(g, project, OW, OH) {
  const f = W.freighter;
  if (f.st === "laden" || f.st === "kommt") { const p = project(f.x, FR.y, 70); if (p.vis && p.y > 60 && p.y < OH - 60) { const w = 150; g.fillStyle = "rgba(4,22,40,.8)"; g.fillRect(p.x - w / 2, p.y - 12, w, 34); g.fillStyle = "#4caf50"; g.fillRect(p.x - w / 2 + 3, p.y + 12, (w - 6) * f.loaded / f.need, 6); g.font = "800 13px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText("FRACHT " + f.loaded + "/" + f.need + (f.st === "laden" ? " · " + Math.ceil(f.t) + " s" : ""), p.x, p.y + 6); } }
  if (W.kraken) { const k = W.kraken, alive = k.ten.filter(x => x.alive).length; const p = project(k.x, k.y, 90); if (p.vis) { g.font = "800 14px system-ui"; g.textAlign = "center"; g.fillStyle = "#ff8a80"; g.strokeStyle = "#000"; g.lineWidth = 3; const tx = "🐙 Tentakel: " + alive + " · " + Math.ceil(k.life) + " s"; g.strokeText(tx, p.x, p.y); g.fillText(tx, p.x, p.y); } }
  for (const br of W.bears) if (br.carry && !br.flee) { const p = project(br.x, br.y, 40); g.font = "800 13px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 3; g.strokeText("🐻‍❄️ hat " + br.carry, p.x, p.y); g.fillText("🐻‍❄️ hat " + br.carry, p.x, p.y); }
  // Strömungsanzeige
  g.save(); g.translate(OW - 34, 160); g.rotate(Math.atan2(W.cur.x, -W.cur.y)); g.fillStyle = "rgba(4,22,40,.7)"; g.beginPath(); g.arc(0, 0, 18, 0, 6.28); g.fill(); g.fillStyle = "#4fc3f7"; g.beginPath(); g.moveTo(0, -12); g.lineTo(7, 6); g.lineTo(0, 2); g.lineTo(-7, 6); g.closePath(); g.fill(); g.restore();
  g.font = "700 10px system-ui"; g.textAlign = "center"; g.fillStyle = "#e1f5fe"; g.fillText("Strömung", OW - 34, 190); g.fillText(WEATHER[W.weather].ic + " " + WEATHER[W.weather].name, OW - 34, 204);
}
export function renderState() { return { W, xmas: isXmas() }; }

// ================== Menüs ==================
export const moreButtons = () => `<button data-act="wheel"><span>🎡</span>Glücksrad</button><button data-act="ach"><span>🏅</span>Erfolge & Sammlung</button>
  <button data-act="lab"><span>🧪</span>Labor</button><button data-act="orders"><span>🔭</span>Forscher</button>
  <button data-act="expedition"><span>🧭</span>Expedition</button><button data-act="week"><span>📅</span>Wochen-Wettbewerb</button>`;
export function stationExtra() {
  const s = S(), n = s.ex.tugs || 0, c = tugCost(n), f = W.freighter;
  return `<h3>SCHLEPPER-FLOTTE</h3><div class="card"><div class="ic">⛴️</div><div class="tx"><b>Schlepper (${n}/5)</b><br><small>Kleine Schiffe brechen ganz allein Eis und bringen die Funde zur Station.</small></div><button class="buy blue" data-act="tug" ${n >= 5 || s.money < c ? "disabled" : ""}>${n >= 5 ? "MAX" : "💰 " + fmt(c)}</button></div>
    ${s.bld.exportkai ? `<div class="card"><div class="ic">🚢</div><div class="tx"><b>Frachtschiff</b><br><small>${f.st === "laden" ? "Wird beladen: " + f.loaded + "/" + f.need + " · noch " + Math.ceil(f.t) + " s" : f.st === "weg" ? "Nächstes Schiff in ca. " + Math.ceil(f.t) + " s" : "unterwegs"}<br>Volle Ladung = x1,6 Geld + 3 ⭐</small></div></div>` : ""}
    ${s.bld.forscher ? `<button class="buy blue" style="width:100%;margin:4px 0" data-act="orders">🔭 Forscher-Bestellungen ansehen</button>` : ""}
    ${s.bld.labor ? `<button class="buy blue" style="width:100%;margin:4px 0" data-act="lab">🧪 Forschungslabor öffnen</button>` : ""}`;
}
// Glücksrad
const PRIZES = [
  { l: "💰 klein", c: "#43a047", f: () => giveMoney(20) }, { l: "⭐ 2", c: "#8e24aa", f: () => giveStars(2) }, { l: "💰 mittel", c: "#1e88e5", f: () => giveMoney(80) },
  { l: "✨ Gold", c: "#ffb300", f: goldRain }, { l: "⭐ 5", c: "#6a1b9a", f: () => giveStars(5) }, { l: "💰 groß", c: "#00897b", f: () => giveMoney(250) },
  { l: "📦 Schätze", c: "#f4511e", f: () => { for (let i = 0; i < 3; i++) S().storage.push("schatz" + A.S.zone); return "3× Schatz ins Lager"; } }, { l: "⭐ 10", c: "#d81b60", f: () => giveStars(10) }
];
function giveMoney(x) { const m = Math.floor(ITEMS[A.BEST()].val * A.valMult() * x); S().money += m; S().total += m; return "+" + fmt(m) + " 💰"; }
function giveStars(n) { S().stars += n; return "+" + n + " ⭐"; }
function goldRain() { let n = 0; A.near(A.ship.x, A.ship.y - 150, 260, b => { if (n < 6 && b.alive && !b.boss && !b.gold) { A.makeGold(b); n++; } }); return n + " goldene Schollen in deiner Nähe"; }
let spinning = false, wheelRot = 0;
function showWheel() {
  const s = S(), free = s.ex.wheelDay !== A.today(), segs = PRIZES.length, grad = PRIZES.map((p, i) => `${p.c} ${i / segs * 360}deg ${(i + 1) / segs * 360}deg`).join(",");
  const labels = PRIZES.map((p, i) => `<div style="position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(${(i + .5) / segs * 360}deg)"><span style="position:absolute;left:0;top:0;transform:translate(-50%,-84px);font-weight:800;font-size:11px;white-space:nowrap;text-shadow:0 1px 2px #000">${p.l}</span></div>`).join("");
  A.sheet(A.head("🎡 Glücksrad", 1) + `<div style="position:relative;width:240px;height:240px;margin:10px auto 16px"><div style="position:absolute;left:50%;top:-6px;transform:translateX(-50%);font-size:26px;z-index:2">🔻</div>
    <div id="wheel" style="position:absolute;inset:0;border-radius:50%;border:5px solid #fff;background:conic-gradient(${grad});transform:rotate(${wheelRot}deg);transition:transform 4s cubic-bezier(.17,.67,.2,1)">${labels}</div>
    <div style="position:absolute;left:50%;top:50%;width:40px;height:40px;margin:-20px;border-radius:50%;background:#fff;box-shadow:0 2px 6px #0008"></div></div>
    <button class="buy" style="width:100%;margin-bottom:8px" data-act="spin" ${!free || spinning ? "disabled" : ""}>${free ? "Gratis drehen (1× am Tag)" : "Heute schon gedreht"}</button>
    <button class="buy purple" style="width:100%" data-act="spin5" ${s.stars < 5 || spinning ? "disabled" : ""}>Nochmal drehen für 5 ⭐</button>`, "wheel");
}
function spin(paid) {
  const s = S(); if (spinning) return; if (paid) { if (s.stars < 5) return; s.stars -= 5; } else { if (s.ex.wheelDay === A.today()) return; s.ex.wheelDay = A.today(); }
  spinning = true; const i = Math.floor(Math.random() * PRIZES.length), segs = PRIZES.length;
  wheelRot += 360 * 5 + (360 - ((i + .5) / segs * 360) - (wheelRot % 360));
  showWheel(); A.snd("turbo");
  setTimeout(() => { spinning = false; const txt = PRIZES[i].f(); A.toast("🎡 Gewonnen: " + txt, 3.5); A.snd("quest"); A.vib([30, 40, 80]); A.save(); if (A.openPanel() === "wheel") showWheel(); }, 4100);
}
// Erfolge & Sammlung
function showAch() {
  const s = S(), c = collection(), pc = v => Math.round(v * 100);
  let h = A.head("🏅 Erfolge & Sammlung", 1) + `<h3>SCHIFFS-SAMMLUNG ${pc(c.all)} %</h3>
    <div class="card" style="display:block"><small>Schiffe ${s.ships.length}/${SHIPS.length}</small><div class="prog"><div style="width:${pc(c.sh)}%"></div></div>
    <small>Farben ${s.skins.length}/${SKINS.length}</small><div class="prog"><div style="width:${pc(c.sk)}%"></div></div>
    <small>Zubehör ${Object.keys(s.acc).filter(k => s.acc[k]).length}/${Object.keys(ACC).length}</small><div class="prog"><div style="width:${pc(c.ac)}%"></div></div>
    <small>${s.ex.collDone ? "✅ Komplett – Diamant-Skin freigeschaltet" : "Belohnung bei 100 %: 100 ⭐ + Diamant-Skin"}</small></div><h3>ERFOLGE ${s.ex.achieved.length}/${ACH.length}</h3>`;
  for (const a of ACH) { const done = s.ex.achieved.includes(a.id), v = Math.min(a.v(s), a.n);
    h += `<div class="card" style="${done ? "border-color:#ffd54f" : ""}"><div class="ic">${done ? a.ic : "🔒"}</div><div class="tx"><b>${a.name}</b><br><small>${a.txt} · ${a.stars} ⭐</small><div class="prog"><div style="width:${v / a.n * 100}%"></div></div><small>${a.n >= 1e6 ? fmt(v) + " / " + fmt(a.n) : Math.floor(v) + " / " + a.n}</small></div></div>`; }
  A.sheet(h, "ach");
}
// Labor
function showLab() {
  const s = S(); if (!s.bld.labor) { A.sheet(A.head("🧪 Forschungslabor", 1) + `<div class="card"><div class="ic">🔒</div><div class="tx">Baue zuerst das <b>Forschungslabor</b> in der Station (75 Tsd 💰).</div></div>`, "lab"); return; }
  const cur = s.ex.resNow;
  let h = A.head("🧪 Forschungslabor", 1) + (cur ? `<div class="card" style="display:block"><b>Läuft: ${RESEARCH.find(r => r.id === cur.id).name}</b><div class="prog"><div style="width:${clamp(1 - (cur.end - Date.now()) / (cur.dur * 1000), 0, 1) * 100}%"></div></div><small>noch ${Math.ceil(Math.max(0, cur.end - Date.now()) / 1000)} s</small></div>` : "");
  for (const r of RESEARCH) { const done = s.ex.research[r.id], has = !r.need || (s.album[r.need[0]] || 0) >= r.need[1];
    h += `<div class="card"><div class="ic">${r.ic}</div><div class="tx"><b>${r.name}</b><br><small>${r.desc} · Dauer ${r.sec >= 60 ? Math.round(r.sec / 60) + " min" : r.sec + " s"}${r.need ? "<br>Braucht " + r.need[1] + "× " + ITEMS[r.need[0]].name + " abgeliefert (" + Math.min(s.album[r.need[0]] || 0, r.need[1]) + ")" : ""}</small></div>
      <button class="buy" data-act="research" data-k="${r.id}" ${done || cur || !has || s.money < r.cost ? "disabled" : ""}>${done ? "✅" : "💰 " + fmt(r.cost)}</button></div>`; }
  A.sheet(h, "lab");
}
// Forscher
function showOrders() {
  const s = S(); if (!s.bld.forscher) { A.sheet(A.head("🔭 Polarforscher", 1) + `<div class="card"><div class="ic">🔒</div><div class="tx">Baue zuerst die <b>Polarforscher-Basis</b> in der Station (30 Tsd 💰).</div></div>`, "orders"); return; }
  fillOrders();
  let h = A.head("🔭 Polarforscher", 1) + `<div class="card"><div class="ic">💡</div><div class="tx"><small>Die Forscher zählen jede Lieferung, die in deiner Fabrik ankommt. Erledigte Bestellungen bringen 3-fachen Wert und ⭐.</small></div></div>`;
  s.ex.orders.forEach((o, i) => { const done = o.p >= o.n;
    h += `<div class="card"><div class="ic"><img src="${A.itemImg(o.item)}" width="36"></div><div class="tx"><b>${o.who}</b> möchte ${o.n}× ${ITEMS[o.item].name}<br><small>Belohnung: ${fmt(o.money)} 💰 + ${o.stars} ⭐</small><div class="prog"><div style="width:${o.p / o.n * 100}%"></div></div><small>${o.p}/${o.n}</small></div>
      <button class="buy" data-act="order" data-k="${i}" ${!done ? "disabled" : ""}>${done ? "Abholen" : "…"}</button></div>`; });
  A.sheet(h, "orders");
}
// Expedition (Prestige)
const prestigeTotal = () => Math.floor(Math.sqrt(S().total / 5e8));
function showExpedition() {
  const s = S(), have = s.ex.prestige || 0, gain = Math.max(0, prestigeTotal() - have);
  A.sheet(A.head("🧭 Neue Expedition", 1) + `<div class="card"><div class="ic">🧭</div><div class="tx"><b>Expeditions-Abzeichen: ${have}</b><br><small>Jedes Abzeichen: <b>+25 % Geld</b> und <b>+10 % Schaden</b> – für immer.<br>Aktuell: x${(1 + .25 * have).toFixed(2).replace(".", ",")} Geld</small></div></div>
    <div class="card"><div class="ic">🎖️</div><div class="tx"><small>Eine neue Expedition startet wieder in Zone 1. <b>Zurückgesetzt:</b> Geld, Ausbau-Stufen, Zonen, Gebäude, Personal, Schlepper, Lager.<br><b>Du behältst:</b> Schiffe, Zubehör, Farben, ⭐, Album, Forschung, Erfolge, Rangliste.</small></div></div>
    <div class="card"><div class="ic">✨</div><div class="tx"><b>Neue Abzeichen jetzt: +${gain}</b><br><small>${gain ? "Bereit für die Expedition!" : "Ab 500 Mio insgesamt verdient gibt es das erste Abzeichen (nächstes bei " + fmt(Math.pow(prestigeTotal() + 1, 2) * 5e8) + ")."}</small></div></div>
    <button class="buy purple" style="width:100%" data-act="prestige" ${gain ? "" : "disabled"}>Neue Expedition starten (+${gain})</button>`, "expedition");
}
// Wochen-Wettbewerb
async function showWeek() {
  const s = S();
  A.sheet(A.head("📅 Wochen-Wettbewerb", 1) + `<div class="card"><div class="ic">🏆</div><div class="tx"><small>Wer verdient diese Woche (${s.ex.week}) am meisten? Wertung: Geld seit Montag. Preise in der nächsten Woche: <b>Platz 1: 50 ⭐ · 2–3: 30 ⭐ · 4–10: 15 ⭐</b><br>Deine Woche: <b>${fmt(weekScore())} 💰</b>${A.IS_TEST ? "<br>🧪 Test-App lädt nichts hoch." : ""}${!s.lbName ? "<br>Lege zuerst unter Rangliste einen Namen fest." : ""}</small></div></div><div id="wkList"><div class="card"><div class="tx">Lade …</div></div></div>`, "week");
  try { await weekSubmit(); const top = await A.sb("eb_week_top", { p_week: s.ex.week, p_limit: 50 }); if (A.openPanel() !== "week") return; const me = (s.lbId || "").slice(0, 8);
    document.getElementById("wkList").innerHTML = top.length ? top.map(r => `<div class="lb ${r.id_kurz === me ? "me" : ""}"><b>${r.platz <= 3 ? ["🥇", "🥈", "🥉"][r.platz - 1] : r.platz + "."}</b><span>${String(r.name).replace(/</g, "&lt;")}</span><b style="width:auto">${fmt(r.score)}</b></div>`).join("") : `<div class="card"><div class="tx">Diese Woche noch niemand – leg los!</div></div>`;
  } catch (e) { const el = document.getElementById("wkList"); if (el) el.innerHTML = `<div class="card"><div class="tx">⚠️ Nicht erreichbar. Bist du online?</div></div>`; }
}
// Klicks aus den Menüs
export function onAct(act, k) {
  const s = S();
  if (act === "wheel") return showWheel(), true;
  if (act === "spin") return spin(false), true;
  if (act === "spin5") return spin(true), true;
  if (act === "ach") return showAch(), true;
  if (act === "lab") return showLab(), true;
  if (act === "orders") return showOrders(), true;
  if (act === "expedition") return showExpedition(), true;
  if (act === "week") return showWeek(), true;
  if (act === "tug") { const n = s.ex.tugs || 0, c = tugCost(n); if (n < 5 && s.money >= c) { s.money -= c; s.ex.tugs = n + 1; A.snd("buy"); A.toast("⛴️ Neuer Schlepper!", 2); A.save(); } A.showStation(); return true; }
  if (act === "research") { const r = RESEARCH.find(x => x.id === k); if (r && !s.ex.resNow && !s.ex.research[r.id] && s.money >= r.cost && (!r.need || (s.album[r.need[0]] || 0) >= r.need[1])) { s.money -= r.cost; s.ex.resNow = { id: r.id, end: Date.now() + r.sec * 1000, dur: r.sec }; A.snd("buy"); A.save(); } showLab(); return true; }
  if (act === "order") { const o = s.ex.orders[+k]; if (o && o.p >= o.n) { s.money += o.money; s.total += o.money; s.stars += o.stars; s.ex.ordersDone++; s.ex.orders.splice(+k, 1); A.snd("quest"); A.vib(30); A.save(); } showOrders(); return true; }
  if (act === "prestige") { const gain = Math.max(0, prestigeTotal() - (s.ex.prestige || 0)); if (gain > 0) { A.prestigeReset(); s.ex.prestige = (s.ex.prestige || 0) + gain; A.toast("🧭 Neue Expedition!<br>+" + gain + " Abzeichen · jetzt x" + (1 + .25 * s.ex.prestige).toFixed(2).replace(".", ",") + " Geld", 5); A.save(); } A.closeSheet(); return true; }
  return false;
}
export function labelInfo() { const s = S(); return { claim: s.ex.orders.some(o => o.p >= o.n) || s.ex.wheelDay !== A.today() }; }
