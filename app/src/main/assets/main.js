// ================== Eisbrecher-König: Spiellogik, Menüs, Hauptschleife ==================
import { fmt, ITEMS, ZONES, ALBUM, albumGoal, UPS, BUILD, CREW, SKINS, SHIPS, ACC, WW, WH, LAND_Y, DOCK_POS, STORE, FACT, SB_URL, SB_KEY } from "./data.js";
import { itemCanvas } from "./draw2d.js";
import * as R3 from "./render3d.js";
import { initAudio, snd, setOpts, updateAmbient } from "./audio.js";
import * as EX from "./extras.js";
import * as X3 from "./extras3d.js";
import * as EX2 from "./extras2.js";
import * as X32 from "./extras3d2.js";
import * as EX3 from "./extras3.js";
import * as X33 from "./extras3d3.js";

const AND = (typeof Android !== "undefined") ? Android : null;
const IS_TEST = (AND && AND.isTest && String(AND.isTest()) === "true") || /[?&]test=1/.test(location.search);
const SAVE_KEY = "eisbrecher_save_v1";
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ================== Spielstand ==================
function freshSave() {
  return { money: 0, stars: 0, zone: 0, unlocked: ZONES.map((z, i) => i === 0), lv: { bug: 0, motor: 0, cargo: 0, magnet: 0, fabrik: 0, wert: 0, drohnen: 0 },
    skin: "rot", skins: ["rot"], cargo: [], storage: [], boss: false, saved: Date.now(), sound: true, music: true, vib: true, gfx: "ultra", total: 0, rescued: 0, broken: 0, helpSeen: false,
    bld: {}, crew: {}, shipCls: 0, ships: [0], acc: {}, auto: false, daily: null, album: {}, albumDone: [], lbName: "", lbId: "", lbSecret: "", dayOffset: 0, zoom: 1 };
}
let S = freshSave();
try { const raw = localStorage.getItem(SAVE_KEY); if (raw) S = Object.assign(freshSave(), JSON.parse(raw)); } catch (e) {}
S.lv = Object.assign(freshSave().lv, S.lv);
while (S.unlocked.length < ZONES.length) S.unlocked.push(false);
function save() { S.saved = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

const up = k => UPS[k].eff(S.lv[k]);
const upCost = k => Math.floor(UPS[k].base * Math.pow(UPS[k].g, S.lv[k]) * (S.crew.ingenieur ? .8 : 1));
const valMult = () => up("wert") * (S.bld.handel ? 1.25 : 1) * (S.crew.haendler ? 1.2 : 1) * (1 + .1 * S.albumDone.length) * EX.mult("money");
const procRate = () => up("fabrik") * (S.bld.fabrik3 ? 3 : S.bld.fabrik2 ? 2 : 1);
const dockR = () => S.bld.kran ? 145 : 105;
const turboMax = () => S.bld.leuchtturm ? 10 : 20;
const skin = () => SKINS.find(s => s.id === S.skin) || SKINS[0];
// Schiffsklasse + Zubehör
const cls = () => SHIPS[S.shipCls] || SHIPS[0];
const shipScale = () => cls().scale;
const cargoCap = () => Math.floor(up("cargo") * cls().cargo * EX.mult("cargo"));
const shipDps = () => up("bug") * cls().dmg * (S.acc.saege ? 1.5 : 1) * EX.mult("dps");
const goldChance = () => GOLD_CH * (S.acc.licht ? 2 : 1) * EX.mult("gold");
const turboLen = () => S.acc.nitro ? 5 : 3;

// ================== Welt ==================
let blocks = [], bergs = [], grid = new Map(), items = [], floaters = [], flyers = [], drones = [], animals = [], snow = [], deco = [];
const CELL = 90, GOLD_CH = .013;
let BEST = "fisch";
const gkey = (cx, cy) => cx * 1000 + cy;
function makeGold(b) { b.gold = true; b.max = b.hp = b.base * 3; b.drops = b.drops.filter(t => !t.startsWith("schatz")); b.drops.push("schatz" + S.zone); }
function pickItem(z, R) { let tot = 0; z.items.forEach(i => tot += i[1]); let r = R() * tot; for (const [t, w] of z.items) { r -= w; if (r <= 0) return t; } return z.items[0][0]; }
function buildZone() {
  const z = ZONES[S.zone], R = mulberry(1234 + S.zone * 777);
  blocks = []; bergs = []; grid.clear(); items = []; animals = []; flyers = []; deco = [];
  let tries = 0;
  while (bergs.length < z.bergs && tries++ < 400) {
    const b = { x: 120 + R() * (WW - 240), y: 200 + R() * 1750, r: 70 + R() * 55, v: Math.floor(R() * 3), rot: R() * 6.28 };
    if (bergs.some(o => Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 120)) continue;
    if (z.boss && Math.hypot(b.x - 600, b.y - 900) < 330) continue;
    bergs.push(b);
  }
  if (z.lava) for (let i = 0; i < 14; i++) deco.push({ k: "vent", x: 60 + R() * (WW - 120), y: 100 + R() * 2050, r: 22 + R() * 26, ph: R() * 6 });
  if (z.ruins) for (let i = 0; i < 26; i++) deco.push({ k: R() < .55 ? "col" : "house", x: 40 + R() * (WW - 80), y: 60 + R() * 2150, r: 30 + R() * 40, rot: R() * 6.28, ph: R() });
  const bossAlive = z.boss && !S.boss;
  if (bossAlive) blocks.push({ x: 600, y: 900, r: 140, hp: z.hp * 300, max: z.hp * 300, base: z.hp * 300, v: 0, rot: 0, alive: true, boss: true, drops: [], resp: 0, hit: 0 });
  const RAD = 33, dx = RAD * 1.86, dy = RAD * 1.62;
  let row = 0;
  for (let y = 60; y < 2160; y += dy, row++) {
    for (let x = 36 + (row % 2) * dx / 2; x < WW - 20; x += dx) {
      const px = x + (R() - .5) * 10, py = y + (R() - .5) * 10;
      if (bergs.some(b => Math.hypot(b.x - px, b.y - py) < b.r + 18)) continue;
      if (deco.some(d => Math.hypot(d.x - px, d.y - py) < (d.k === "vent" ? d.r * 1.4 + 30 : d.r * .6 + 26))) continue;
      if (bossAlive && Math.hypot(px - 600, py - 900) < 175) continue;
      const hp = z.hp * (0.8 + (1 - py / 2160) * 0.9);
      const n = z.drop[0] + Math.floor(R() * (z.drop[1] - z.drop[0] + 1));
      const drops = []; for (let i = 0; i < n; i++) drops.push(pickItem(z, R));
      const b = { x: px, y: py, r: RAD * (0.9 + R() * 0.22), hp, max: hp, base: hp, v: Math.floor(R() * 10), rot: R() * 6.28, alive: true, drops, animal: R() < 0.035 ? (R() < .5 ? "pingu" : "robbe") : null, resp: 0, hit: 0 };
      if (R() < goldChance()) makeGold(b);
      blocks.push(b);
    }
  }
  blocks.forEach((b, i) => { const k = gkey(Math.floor(b.x / CELL), Math.floor(b.y / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  drones = []; for (let i = 0; i < up("drohnen"); i++) addDrone();
  BEST = z.items.reduce((a, b) => ITEMS[b[0]].val > ITEMS[a].val ? b[0] : a, z.items[0][0]);
  R3.buildZone(S.zone, blocks, bergs, deco, bossAlive);
  EX.onZone(); if (EX2.world) EX2.onZone();
}
function near(x, y, rad, fn) {
  const c0 = Math.floor((x - rad) / CELL), c1 = Math.floor((x + rad) / CELL), r0 = Math.floor((y - rad) / CELL), r1 = Math.floor((y + rad) / CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) { const l = grid.get(gkey(cx, cy)); if (l) for (const i of l) fn(blocks[i], i); }
}
function addDrone() { drones.push({ x: DOCK_POS.x + rnd(-40, 40), y: DOCK_POS.y + rnd(-20, 20), a: 0, st: "seek", tgt: -1, carry: [] }); }

// ================== Schiff, Steuerung ==================
const ship = { x: DOCK_POS.x, y: DOCK_POS.y - 20, a: 0, sp: 0, contact: 0, shake: 0, turn: 0 };
const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
let turboT = 0, turboCd = 0;
function vib(ms) { if (S.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
let toastT = 0;
function toast(msg, sec) { const t = $("toast"); t.innerHTML = msg; t.classList.add("on"); toastT = sec || 2.2; }
function floatTxt(x, y, txt, col, h = 40) { floaters.push({ x, y, h, txt, col: col || "#fff59d", t: 0 }); }

// Autopilot (Kapitän): sucht Eis oder Funde, fährt bei vollem Laderaum zur Station
let ap = { t: 0, tx: 0, ty: 0, chk: 1.2, lx: 0, ly: 0, avoid: 0, ad: 1 };
function autopilot(dt) {
  const cap = cargoCap(), inDock = Math.hypot(ship.x - DOCK_POS.x, ship.y - DOCK_POS.y) < dockR() * .7;
  if (S.cargo.length && inDock) return null;               // in Ruhe entladen
  ap.chk -= dt;
  if (ap.chk <= 0) { ap.chk = 1.2; if (Math.hypot(ship.x - ap.lx, ship.y - ap.ly) < 14 && ship.contact <= 0) { ap.avoid = 1.1; ap.ad = Math.random() < .5 ? -1 : 1; ap.t = 0; } ap.lx = ship.x; ap.ly = ship.y; }
  ap.t -= dt;
  if (S.cargo.length >= cap) { ap.tx = DOCK_POS.x; ap.ty = DOCK_POS.y; }
  else if (ap.t <= 0) {
    ap.t = .45; let best = null, bd = 1e9;
    for (const it of items) { const d = Math.hypot(it.x - ship.x, it.y - ship.y); if (d < 420 && d < bd) { bd = d; best = it; } }
    if (!best) for (const rad of [260, 520, 1000]) { near(ship.x, ship.y - 60, rad, b => { if (!b.alive || b.boss) return; const d = Math.hypot(b.x - ship.x, b.y - ship.y) - (b.gold ? 200 : 0); if (d < bd) { bd = d; best = b; } }); if (best) break; }
    if (best) { ap.tx = best.x; ap.ty = best.y; } else { ap.tx = DOCK_POS.x; ap.ty = DOCK_POS.y; }
  }
  let dx = ap.tx - ship.x, dy = ap.ty - ship.y, d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  if (ap.avoid > 0) { ap.avoid -= dt; const ndx = -dy * ap.ad, ndy = dx * ap.ad; dx = ndx; dy = ndy; }
  return [dx, dy, .85];
}

// Hubschrauber: fliegt zu Funden, nimmt bis zu 4 mit und bringt sie in den Laderaum
const heli = { x: 0, y: 0, h: 0, a: 0, st: "deck", carry: [], tgt: null, out: false };
function stepHeli(dt, cap) {
  if (!S.acc.heli || S.shipCls < 1) { heli.st = "deck"; heli.out = false; return; }
  const sc = shipScale(), hx = Math.sin(ship.a), hy = -Math.cos(ship.a);
  const px = ship.x - hx * 30 * sc, py = ship.y - hy * 30 * sc;          // Landeplatz am Heck
  if (heli.st === "deck") {
    heli.x = px; heli.y = py; heli.h = 0; heli.a = ship.a; heli.out = false;
    if (S.cargo.length < cap) { let best = null, bd = 480; for (const it of items) { if (it.heli) continue; const d = Math.hypot(it.x - ship.x, it.y - ship.y); if (d > up("magnet") * 1.2 && d < bd) { bd = d; best = it; } } if (best) { best.heli = true; heli.tgt = best; heli.st = "fly"; } }
    return;
  }
  heli.out = true;
  let gx, gy;
  if (heli.st === "fly") { const it = heli.tgt; if (!it || !items.includes(it)) { heli.st = heli.carry.length ? "back" : "back"; return; } gx = it.x; gy = it.y;
    if (Math.hypot(gx - heli.x, gy - heli.y) < 10) { items.splice(items.indexOf(it), 1); heli.carry.push(it.type); snd("pick");
      let nx = null, nd = 160; for (const o of items) { if (o.heli) continue; const d = Math.hypot(o.x - heli.x, o.y - heli.y); if (d < nd) { nd = d; nx = o; } }
      if (nx && heli.carry.length < 4) { nx.heli = true; heli.tgt = nx; } else heli.st = "back"; } }
  if (heli.st === "back") { gx = px; gy = py; if (Math.hypot(gx - heli.x, gy - heli.y) < 12) { while (heli.carry.length && S.cargo.length < cap) S.cargo.push(heli.carry.pop()); heli.carry = []; heli.st = "deck"; return; } }
  heli.h = lerp(heli.h, 55, .05);
  const dx = gx - heli.x, dy = gy - heli.y, d = Math.hypot(dx, dy) || 1, sp = 260;
  heli.x += dx / d * Math.min(d, sp * dt); heli.y += dy / d * Math.min(d, sp * dt); heli.a = lerp(heli.a, Math.atan2(dx, -dy), .08);
}

// ================== Aufträge ==================
const QPOOL = [
  { k: "break",   txt: n => `Brich ${n} Eisschollen`,          n: z => 40 + z * 15 },
  { k: "rescue",  txt: n => `Rette ${n} Tiere`,                 n: z => 2 + (z > 2 ? 1 : 0) },
  { k: "deliver", txt: n => `Liefere ${n} Funde ab`,            n: z => 120 + z * 40 },
  { k: "earn",    txt: n => `Verdiene ${fmt(n)} 💰`,            n: z => niceNum(ITEMS[BEST].val * valMult() * 90) },
  { k: "turbo",   txt: n => `Nutze ${n}× den Turbo`,           n: () => 5 },
  { k: "gold",    txt: n => `Knacke ${n} goldene Scholle`,      n: () => 1 }
];
function niceNum(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(10, v)))); return Math.ceil(v / p) * p; }
function today() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function checkDaily() {
  const key = today(); if (S.daily && S.daily.day === key) return;
  let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0; const R = mulberry(h);
  const pool = QPOOL.slice(), q = [];
  while (q.length < 3) { const p = pool.splice(Math.floor(R() * pool.length), 1)[0]; const n = p.n(S.zone); q.push({ k: p.k, n, p: 0, done: false, claimed: false, stars: 2 + Math.floor(R() * 2), money: niceNum(ITEMS[BEST].val * valMult() * 40) }); }
  S.daily = { day: key, q, bonus: false };
}
function quest(k, n) {
  if (!S.daily) return;
  for (const q of S.daily.q) if (q.k === k && !q.done) { q.p = Math.min(q.n, q.p + n); if (q.p >= q.n) { q.done = true; toast("📜 Auftrag erfüllt!<br>" + QPOOL.find(o => o.k === q.k).txt(q.n), 2.5); snd("quest"); } }
}

// ================== Eis brechen ==================
function breakBlock(b, byDrone) {
  b.alive = false; b.resp = rnd(70, 120);
  R3.fxShatter(b.x, b.y, b.r, !!b.boss, b.gold); EX.onBreak(b, byDrone); snd("break"); if (!byDrone) vib(b.boss ? 400 : 25);
  if (b.boss) {
    S.boss = true; const prize = 5000000 * valMult(); S.money += prize; S.total += prize; S.stars += 10;
    if (!S.skins.includes("wiking")) S.skins.push("wiking");
    toast("🏆 Das Wikingerschiff ist frei!<br>+" + fmt(prize) + " 💰 · +10 ⭐<br>Neuer Skin: Wikinger-Drache" + (ZONES[5] ? "<br>🌋 Die Vulkaninsel kann jetzt freigeschaltet werden!" : ""), 6);
    for (let i = 0; i < 30; i++) items.push({ x: b.x + rnd(-100, 100), y: b.y + rnd(-100, 100), type: Math.random() < .3 ? "krone" : "gold", t: rnd(0, 6), vx: rnd(-50, 50), vy: rnd(-50, 50) });
    save(); return [];
  }
  S.broken++; quest("break", 1);
  if (b.gold) { quest("gold", 1); if (!byDrone) { toast("✨ Goldene Scholle geknackt!<br>Ein Schatz ist frei!", 2.5); vib([40, 60, 40]); } snd("star"); }
  const mult = storm > 0 ? 2 : 1, out = [];
  for (let m = 0; m < mult; m++) for (const t of b.drops) out.push(t);
  if (b.animal) { animals.push({ x: b.x, y: b.y, type: b.animal, a: Math.random() * 6.28, t: 0 }); S.stars += S.acc.sonar ? 2 : 1; S.rescued++; quest("rescue", 1); snd("star"); floatTxt(b.x, b.y, (S.acc.sonar ? "+2" : "+1") + " ⭐ gerettet!", "#fff59d", 30); b.animal = null; }
  if (!byDrone) for (const t of out) { const a = Math.random() * 6.28; items.push({ x: b.x, y: b.y, type: t, t: Math.random() * 6, vx: Math.cos(a) * rnd(40, 90), vy: Math.sin(a) * rnd(40, 90) }); }
  return out;
}

// ================== Spielschritt ==================
let storm = 0, stormNext = rnd(150, 240), coinAcc = 0, coinT = 0, procT = 0, unloadT = 0, autosave = 0, helpT = 0, time = 0, lbT = 20;
function step(dt) {
  time += dt;
  const z = ZONES[S.zone], cap = cargoCap(), dps = shipDps(), sc = shipScale();
  // Steuerung
  let tx = 0, ty = 0, mag = 0;
  if (joy.on) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy); if (d > 6) { mag = Math.min(1, d / 55); const yw = R3.camYaw(), cx = dx / d, cy = dy / d; tx = cx * Math.cos(yw) - cy * Math.sin(yw); ty = cx * Math.sin(yw) + cy * Math.cos(yw); } }
  else if (S.crew.kapitaen && S.auto) { const a = autopilot(dt); if (a) { tx = a[0]; ty = a[1]; mag = a[2]; } }
  if (turboT > 0) { turboT -= dt; if (turboT <= 0) turboCd = turboMax(); } else if (turboCd > 0) turboCd -= dt;
  const tb = turboT > 0;
  let turn = 0;
  if (mag > 0) { const ta = Math.atan2(tx, -ty); let da = ta - ship.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; turn = clamp(da, -4.2 * dt, 4.2 * dt); ship.a += turn; }
  ship.turn = lerp(ship.turn, turn / Math.max(dt, .001) / 4.2, .1);
  let target = up("motor") * cls().speed * EX.mult("speed") * (tb ? Math.max(mag, .9) * 1.8 : mag); if (ship.contact > 0) target *= tb ? .8 : .42;
  ship.sp = lerp(ship.sp, target, 1 - Math.exp(-3 * dt));
  const hx = Math.sin(ship.a), hy = -Math.cos(ship.a);
  ship.x += hx * ship.sp * dt; ship.y += hy * ship.sp * dt;
  ship.x = clamp(ship.x, 25, WW - 25); ship.y = clamp(ship.y, 30, LAND_Y - 20 - 20 * (sc - 1));
  // Kollision mit Eis
  ship.contact = Math.max(0, ship.contact - dt);
  const bx = ship.x + hx * 30 * sc, by = ship.y + hy * 30 * sc;
  near(ship.x, ship.y, 200 * sc, b => {
    if (!b.alive) return;
    for (const [cx, cy, cr] of [[ship.x - hx * 14 * sc, ship.y - hy * 14 * sc, 19 * sc], [ship.x, ship.y, 19 * sc], [ship.x + hx * 16 * sc, ship.y + hy * 16 * sc, 17 * sc], [bx, by, 12 * sc]]) {
      const dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy) || 1, md = cr + b.r * (b.boss ? .92 : .78);
      if (d < md) { ship.x += dx / d * (md - d); ship.y += dy / d * (md - d); }
    }
    // Heißwasser-Kanone: schmilzt Eis in einem Kegel vor dem Bug
    if (S.acc.kanone && !b.boss) { const dx = b.x - bx, dy = b.y - by, d = Math.hypot(dx, dy); if (d < 110 * sc && (dx * hx + dy * hy) / (d || 1) > .82) { b.hp -= dps * .4 * dt; b.hit = Math.max(b.hit, .05); if (b.hp <= 0) breakBlock(b, false); } }
    if (!b.alive) return;
    if (Math.hypot(bx - b.x, by - b.y) < 14 * sc + b.r * (b.boss ? .95 : .9) + 6) {
      b.hp -= dps * (tb ? 3 : 1) * dt; b.hit = .12; ship.contact = .15; ship.shake = .12;
      if (Math.random() < .5) R3.fxSpray(bx, by, ship.a, tb ? 4 : 2); snd("crunch");
      if (b.hp <= 0) breakBlock(b, false);
    }
  });
  // Steg ist ein Hindernis
  const pw = 55 + 12 * sc; if (ship.x > 600 - pw && ship.x < 600 + pw && ship.y > 2372 - 10 * sc) { if (ship.x < 600) ship.x = Math.min(ship.x, 600 - pw); else ship.x = Math.max(ship.x, 600 + pw); }
  for (const d of deco) if (d.k === "vent") { const dx = ship.x - d.x, dy = ship.y - d.y, dd = Math.hypot(dx, dy) || 1, md = d.r * 1.35 + 18 * sc; if (dd < md) { ship.x += dx / dd * (md - dd); ship.y += dy / dd * (md - dd); } }
  for (const g of bergs) { const dx = ship.x - g.x, dy = ship.y - g.y, d = Math.hypot(dx, dy) || 1, md = g.r * .9 + 22 * sc; if (d < md) { ship.x += dx / d * (md - d); ship.y += dy / d * (md - d); if (ship.sp > 80) { vib(30); ship.shake = .25; } ship.sp *= .5; } }
  if (S.acc.kanone && Math.random() < .6) R3.fxSpray(ship.x + hx * 34 * sc, ship.y + hy * 34 * sc, ship.a, 2);
  stepHeli(dt, cap);
  // Funde einsammeln
  const mr = up("magnet") * (1 + (sc - 1) * .5);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]; it.t += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= Math.pow(.15, dt); it.vy *= Math.pow(.15, dt);
    const d = Math.hypot(ship.x - it.x, ship.y - it.y);
    if (S.cargo.length < cap && d < mr) {
      const pull = 420 * (1 - d / mr) + 120; it.x += (ship.x - it.x) / d * pull * dt; it.y += (ship.y - it.y) / d * pull * dt;
      if (d < 22 * sc) { S.cargo.push(it.type); items.splice(i, 1); snd("pick"); if (S.cargo.length >= cap) { toast("📦 Laderaum voll!<br>Fahr zurück zur Station."); vib(60); } }
    }
  }
  if (items.length > 300) items.splice(0, items.length - 300);
  // Entladen
  const inDock = Math.hypot(ship.x - DOCK_POS.x, ship.y - DOCK_POS.y) < dockR();
  unloadT -= dt;
  if (inDock && S.cargo.length && unloadT <= 0) { unloadT = S.bld.kran ? .015 : .045; const t = S.cargo.pop(); flyers.push({ x: ship.x, y: ship.y, sx: ship.x, sy: ship.y, tx: STORE.x + rnd(-14, 14), ty: STORE.y - 30, h: 0, type: t, t: 0 }); }
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt * 2.2; const k = Math.min(1, f.t); f.x = lerp(f.sx, f.tx, k); f.y = lerp(f.sy, f.ty, k); f.h = Math.sin(k * Math.PI) * 70; if (k >= 1) { S.storage.push(f.type); flyers.splice(i, 1); } }
  // Fabrik
  procT += dt * procRate();
  while (procT >= 1 && S.storage.length) {
    procT -= 1; const t = S.storage.shift(); const cm = EX3.itemMult(t), v = ITEMS[t].val * valMult() * cm; if (cm > 1 && Math.random() < .08) floatTxt(FACT.x + rnd(-40, 40), FACT.y, EX3.CHAINS[EX3.chainFor(t)].ic + " " + EX3.CHAINS[EX3.chainFor(t)].prod + " x" + String(cm).replace(".", ","), "#b9f6ca", 70);
    S.money += v; S.total += v; coinAcc += v; S.album[t] = (S.album[t] || 0) + 1; quest("deliver", 1); quest("earn", v); EX.onDeliver(t); EX2.onDeliver();
    if (S.album[t] === 1) toast("📖 Neue Album-Karte:<br>" + ITEMS[t].name, 2);
  }
  if (!S.storage.length) procT = Math.min(procT, 1);
  coinT -= dt; if (coinAcc > 0 && coinT <= 0) { floatTxt(FACT.x + rnd(-20, 20), FACT.y, "+" + fmt(coinAcc), "#fff59d", 90); coinAcc = 0; coinT = .35; snd("coin"); }
  // Drohnen
  const ddps = up("bug") * .35 * EX.mult("helper");
  for (const d of drones) {
    let gx, gy;
    if (d.st === "seek") {
      let best = -1, bd = 1e9; const cnt = Math.min(blocks.length, 80);
      for (let k = 0; k < cnt; k++) { const i = Math.floor(Math.random() * blocks.length), b = blocks[i]; if (!b.alive || b.boss) continue; const dd = Math.hypot(b.x - d.x, b.y - d.y) + Math.abs(b.y - 2100) * .3; if (dd < bd) { bd = dd; best = i; } }
      if (best >= 0) { d.tgt = best; d.st = "fly"; }
    }
    if (d.st === "fly" || d.st === "work") {
      const b = blocks[d.tgt]; if (!b || !b.alive) { d.st = d.carry.length ? "home" : "seek"; continue; } gx = b.x; gy = b.y;
      if (Math.hypot(gx - d.x, gy - d.y) < 8) { d.st = "work"; b.hp -= ddps * dt; b.hit = .1; if (Math.random() < .15) R3.fxSpray(b.x, b.y, 0, 1, true);
        if (b.hp <= 0) { const got = breakBlock(b, true); for (const t of got) { if (d.carry.length < 4) d.carry.push(t); else items.push({ x: b.x, y: b.y, type: t, t: 0, vx: rnd(-60, 60), vy: rnd(-60, 60) }); } d.st = d.carry.length >= 4 ? "home" : "seek"; } }
    }
    if (d.st === "home") { gx = STORE.x; gy = STORE.y - 30; if (Math.hypot(gx - d.x, gy - d.y) < 10) { S.storage.push(...d.carry); d.carry = []; d.st = "seek"; } }
    if (gx !== undefined) { const dx = gx - d.x, dy = gy - d.y, dd = Math.hypot(dx, dy) || 1, sp = 170 * EX.mult("helper"); if (dd > 6) { d.x += dx / dd * Math.min(dd, sp * dt); d.y += dy / dd * Math.min(dd, sp * dt); d.a = lerp(d.a, Math.atan2(dx, -dy), .1); } }
  }
  // Eis friert nach
  for (const b of blocks) { if (b.hit > 0) b.hit -= dt; if (!b.alive && !b.boss) { b.resp -= dt; if (b.resp <= 0 && Math.hypot(ship.x - b.x, ship.y - b.y) > b.r + 60) { b.alive = true; const R = Math.random; b.gold = false; b.max = b.hp = b.base; b.drops = b.drops.filter(t => !t.startsWith("schatz")).map(() => pickItem(z, R)); if (R() < goldChance()) makeGold(b); if (R() < .03) b.animal = R() < .5 ? "pingu" : "robbe"; } } }
  for (let i = animals.length - 1; i >= 0; i--) { const a = animals[i]; a.t += dt; a.x += Math.sin(a.a) * 60 * dt; a.y -= Math.cos(a.a) * 60 * dt; a.a += Math.sin(time * 2 + i) * dt; if (a.t > 6) animals.splice(i, 1); }
  for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.t += dt; if (f.t > 1.4) floaters.splice(i, 1); }
  // Schneesturm
  if (storm > 0) { storm -= dt; if (storm <= 0) { $("banner").textContent = ""; stormNext = rnd(180, 300); } else $("banner").textContent = "🌨️ Schneesturm! Doppelte Funde – noch " + Math.ceil(storm) + " s"; }
  else { stormNext -= dt; if (stormNext <= 0) startStorm(); }
  if (storm > 0) for (let i = 0; i < 5; i++) if (snow.length < 300) snow.push({ x: Math.random() * (OW + 200), y: -10, vx: rnd(-90, -30), vy: rnd(90, 220), r: rnd(1, 3.4) });
  for (let i = snow.length - 1; i >= 0; i--) { const s = snow[i]; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y > OH + 10 || s.x < -10) snow.splice(i, 1); }
  ship.shake = Math.max(0, ship.shake - dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("on"); }
  if (helpT > 0) { helpT -= dt; if (helpT <= 0) $("help").style.opacity = 0; }
  autosave += dt; if (autosave > 5) { autosave = 0; save(); checkDaily(); }
  lbT -= dt; if (lbT <= 0) { lbT = 120; lbSubmit().catch(() => {}); }
  EX.step(dt, time);
  EX2.step(dt, time);
  EX3.step(dt);
  if (EX.isXmas() && storm <= 0 && snow.length < 70 && Math.random() < .5) snow.push({ x: Math.random() * (OW + 200), y: -10, vx: rnd(-30, -10), vy: rnd(40, 90), r: rnd(1, 2.6) });
}
function startStorm() { storm = 30; toast("🌨️ Schneesturm!<br>30 Sekunden doppelte Funde!"); }

// Tag & Nacht: ein Tag dauert 8 Minuten. Nachtzonen bleiben dunkel.
const DAY_LEN = 480;
function nightLevel() {
  const ph = (((Date.now() / 1000 + S.dayOffset) % DAY_LEN) + DAY_LEN) % DAY_LEN / DAY_LEN;
  const raw = .5 - .5 * Math.cos(ph * 6.2832), n = clamp((raw - .32) / .36, 0, 1), sm = n * n * (3 - 2 * n);
  return ZONES[S.zone].night ? Math.max(sm, .82) : sm;
}

// ================== 2D-Ebene (Texte, Joystick, Schnee, Nordlicht) ==================
const ov = $("ov"), octx = ov.getContext("2d");
let OW = 1, OH = 1, ODPR = 1;
function resize() {
  OW = window.innerWidth; OH = window.innerHeight; ODPR = Math.min(window.devicePixelRatio || 1, 3);
  ov.width = Math.round(OW * ODPR); ov.height = Math.round(OH * ODPR);
  R3.resize(OW, OH);
}
function drawOverlay(night) {
  const g = octx; g.setTransform(ODPR, 0, 0, ODPR, 0, 0); g.clearRect(0, 0, OW, OH);
  // Nordlicht
  if (ZONES[S.zone].night || night > .7) {
    g.save(); g.globalCompositeOperation = "lighter"; const al = ZONES[S.zone].night ? 1 : (night - .7) / .3;
    for (let k = 0; k < 3; k++) {
      const col = k === 1 ? "rgba(180,80,255," : "rgba(60,255,170,"; g.beginPath(); const base = OH * (.06 + k * .06);
      for (let x = 0; x <= OW; x += 12) { const y = base + Math.sin(x * .012 + time * .5 + k) * 26 + Math.sin(x * .03 - time * .8) * 10; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let x = OW; x >= 0; x -= 12) g.lineTo(x, base + 90 + Math.sin(x * .01 + time * .4 + k * 2) * 30);
      g.closePath(); const gr = g.createLinearGradient(0, base - 20, 0, base + 110); gr.addColorStop(0, col + "0)"); gr.addColorStop(.3, col + (.15 * al) + ")"); gr.addColorStop(1, col + "0)"); g.fillStyle = gr; g.fill();
    }
    g.restore();
  }
  // Turbo-Linien
  if (turboT > 0) { g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, r1 = Math.min(OW, OH) * (.35 + Math.random() * .2); g.beginPath(); g.moveTo(OW / 2 + Math.cos(a) * r1, OH / 2 + Math.sin(a) * r1); g.lineTo(OW / 2 + Math.cos(a) * (r1 + 60), OH / 2 + Math.sin(a) * (r1 + 60)); g.stroke(); } }
  // Boss-Lebensbalken
  const boss = blocks.find(b => b.boss && b.alive);
  if (boss) { const p = R3.project(boss.x, boss.y, 120); if (p.vis && p.y > 0 && p.y < OH) { const w = 200; g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(p.x - w / 2, p.y, w, 14); g.fillStyle = "#ff7043"; g.fillRect(p.x - w / 2 + 2, p.y + 2, (w - 4) * Math.max(0, boss.hp / boss.max), 10); g.font = "800 13px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText("Eingefrorenes Wikingerschiff", p.x, p.y - 6); } }
  // Schwebende Texte
  g.textAlign = "center"; g.font = "800 17px system-ui,sans-serif"; g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.7)";
  for (const f of floaters) { const p = R3.project(f.x, f.y, f.h + f.t * 40); g.globalAlpha = 1 - f.t / 1.4; g.strokeText(f.txt, p.x, p.y); g.fillStyle = f.col; g.fillText(f.txt, p.x, p.y); }
  g.globalAlpha = 1;
  // Pfeil zur Station
  if (S.cargo.length >= cargoCap()) {
    const p = R3.project(DOCK_POS.x, DOCK_POS.y, 0);
    if (p.x < 0 || p.x > OW || p.y < 0 || p.y > OH) { const cx = OW / 2, cy = OH / 2, a = Math.atan2(p.y - cy, p.x - cx); const ex = clamp(cx + Math.cos(a) * OW, 40, OW - 40), ey = clamp(cy + Math.sin(a) * OH, 150, OH - 120); g.save(); g.translate(ex, ey); g.rotate(a); const s = 1 + Math.sin(time * 6) * .12; g.scale(s, s); g.fillStyle = "#ffb74d"; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, -16); g.lineTo(-4, 0); g.lineTo(-10, 16); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }
  // Schnee
  if (snow.length) { g.fillStyle = "rgba(255,255,255,.85)"; for (const s of snow) { g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.28); g.fill(); } g.fillStyle = "rgba(220,235,255,.1)"; g.fillRect(0, 0, OW, OH); }
  EX.overlay(g, R3.project, OW, OH);
  EX2.overlay(g, R3.project, OW, OH);
  EX3.overlay(g, R3.project);
  // Joystick
  if (joy.on) { g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 3; g.beginPath(); g.arc(joy.ox, joy.oy, 55, 0, 6.28); g.stroke(); const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 55); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(joy.ox + (d ? dx / d * m : 0), joy.oy + (d ? dy / d * m : 0), 24, 0, 6.28); g.fill(); }
}

// ================== Rangliste (Supabase) ==================
async function sb(fn, body) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error("HTTP " + r.status); return r.json();
}
function ensureId() {
  if (!S.lbId) S.lbId = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16)));
  if (!S.lbSecret) { let s = ""; for (let i = 0; i < 40; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]; S.lbSecret = s; }
}
let myRank = null;
async function lbSubmit() {
  if (IS_TEST || !S.lbName) return; ensureId();
  myRank = await sb("eb_submit", { p_id: S.lbId, p_secret: S.lbSecret, p_name: S.lbName, p_score: Math.floor(S.total), p_zone: S.zone + 1 });
}

// ================== Menüs ==================
let openPanel = null;
function sheet(html, name) { $("panel").innerHTML = html; $("sheet").classList.add("on"); openPanel = name; }
function closeSheet() { $("sheet").classList.remove("on"); openPanel = null; }
const head = (t, back) => `<h2>${back ? `<button data-act="more">‹</button>` : ""}<span style="flex:1;margin-left:${back ? 8 : 0}px">${t}</span><button data-act="close">✕</button></h2>`;
function showUpgrades() {
  let h = head("⬆️ Ausbau") + (S.crew.ingenieur ? `<div class="card"><div class="ic">👷</div><div class="tx"><small>Ingenieurin Ole: alle Ausbauten 20 % billiger</small></div></div>` : "");
  for (const k in UPS) {
    const u = UPS[k], lv = S.lv[k], mx = lv >= u.max, c = upCost(k);
    h += `<div class="card"><div class="ic">${u.ic}</div><div class="tx"><b>${u.name}</b> · Stufe ${lv}<br><small>${u.desc}</small><br>${u.show(u.eff(lv))}${mx ? "" : " → <b>" + u.show(u.eff(lv + 1)) + "</b>"}</div>
      <button class="buy" data-act="up" data-k="${k}" ${mx || S.money < c ? "disabled" : ""}>${mx ? "MAX" : "💰 " + fmt(c)}</button></div>`;
  }
  sheet(h, "up");
}
function showStation() {
  let h = head("🏭 Station") + `<h3>GEBÄUDE</h3>`;
  for (const k in BUILD) { const b = BUILD[k], own = S.bld[k], lock = b.need && !S.bld[b.need];
    h += `<div class="card"><div class="ic">${b.ic}</div><div class="tx"><b>${b.name}</b><br><small>${b.desc}${lock ? " · braucht: " + BUILD[b.need].name : ""}</small></div>
      <button class="buy" data-act="bld" data-k="${k}" ${own || lock || S.money < b.cost ? "disabled" : ""}>${own ? "✅ Gebaut" : lock ? "🔒" : "💰 " + fmt(b.cost)}</button></div>`; }
  h += `<h3>PERSONAL</h3>`;
  for (const k in CREW) { const c = CREW[k], own = S.crew[k];
    h += `<div class="card"><div class="ic">${c.ic}</div><div class="tx"><b>${c.name}</b><br><small>${c.desc}</small></div>
      <button class="buy blue" data-act="crew" data-k="${k}" ${own || S.money < c.cost ? "disabled" : ""}>${own ? "✅ Im Team" : "💰 " + fmt(c.cost)}</button></div>`; }
  h += `<div class="card"><div class="ic">📈</div><div class="tx"><small>Verarbeitung: <b>${procRate().toFixed(1).replace(".", ",")} Funde/s</b> · Geld-Faktor: <b>x${valMult().toFixed(2).replace(".", ",")}</b> · Lager: ${S.storage.length}</small></div></div>`;
  h += EX.stationExtra() + EX3.stationExtra();
  sheet(h, "station");
}
function showQuests() {
  checkDaily(); const d = S.daily;
  let h = head("📜 Tägliche Aufträge", 1) + `<div class="card"><div class="ic">🗓️</div><div class="tx"><small>Jeden Tag gibt es 3 neue Aufträge. Schaffst du alle 3, gibt es eine Bonus-Truhe mit 5 ⭐.</small></div></div>`;
  d.q.forEach((q, i) => { const p = QPOOL.find(o => o.k === q.k);
    h += `<div class="card"><div class="ic">${q.claimed ? "✅" : q.done ? "🎁" : "📜"}</div><div class="tx"><b>${p.txt(q.n)}</b><br><small>Belohnung: ${q.stars} ⭐ + ${fmt(q.money)} 💰</small><div class="prog"><div style="width:${q.p / q.n * 100}%"></div></div><small>${q.k === "earn" ? fmt(q.p) : Math.floor(q.p)} / ${q.k === "earn" ? fmt(q.n) : q.n}</small></div>
      <button class="buy" data-act="claim" data-k="${i}" ${!q.done || q.claimed ? "disabled" : ""}>${q.claimed ? "Erledigt" : "Abholen"}</button></div>`; });
  const all = d.q.every(q => q.claimed);
  h += `<div class="card"><div class="ic">🧰</div><div class="tx"><b>Bonus-Truhe</b><br><small>Alle 3 Aufträge abholen</small></div><button class="buy purple" data-act="bonus" ${!all || d.bonus ? "disabled" : ""}>${d.bonus ? "Geöffnet" : "5 ⭐"}</button></div>`;
  sheet(h, "quest");
}
function showZones() {
  let h = head("🗺️ Zonen");
  ZONES.forEach((z, i) => {
    const un = S.unlocked[i], here = S.zone === i, prev = i === 0 || S.unlocked[i - 1], lockBoss = z.needBoss && !S.boss;
    const loot = z.items.map(x => ITEMS[x[0]].name).join(", ");
    h += `<div class="card"><div class="ic">${["🧊", "🏔️", "🌌", "🦣", "🛡️", "🌋", "🏛️"][i]}</div><div class="tx"><b>${i + 1}. ${z.name}</b><br><small>Eis: ${fmt(z.hp)} · Funde: ${loot}${z.boss ? " · Boss: Wikingerschiff" : ""}${lockBoss ? " · erst nach dem Wikingerschiff" : ""}</small></div>`;
    if (here) h += `<button class="buy blue" disabled>Hier</button>`;
    else if (un) h += `<button class="buy blue" data-act="zone" data-k="${i}">Hinfahren</button>`;
    else h += `<button class="buy" data-act="zone" data-k="${i}" ${!prev || lockBoss || S.money < z.cost ? "disabled" : ""}>${prev && !lockBoss ? "💰 " + fmt(z.cost) : "🔒"}</button>`;
    h += `</div>`;
  });
  sheet(h, "zone");
}
function showMore() {
  sheet(head("☰ Mehr") + `<div class="mgrid">
    <button data-act="quests"><span>📜</span>Aufträge</button><button data-act="album"><span>📖</span>Sammelalbum</button>
    <button data-act="seasonpanel"><span>🎟️</span>Saison-Pass</button>${EX.moreButtons()}<button data-act="lb"><span>🏆</span>Rangliste</button><button data-act="settings"><span>⚙️</span>Einstellungen</button></div>`, "more");
}
function shipSvg(i, col) {
  const L = 34 + i * 4;
  return `<svg width="46" height="46" viewBox="0 0 46 46"><g transform="translate(23,23) scale(${.55 + i * .1})"><path d="M0 -30 Q14 -18 13 22 Q0 27 -13 22 Q-14 -18 0 -30Z" fill="${col}" stroke="#222" stroke-width="1.5"/><rect x="-8" y="2" width="16" height="12" fill="#eceff1"/>${i >= 1 ? '<circle cx="0" cy="18" r="5" fill="#455a64"/>' : ""}${i >= 2 ? '<circle cx="-4" cy="9" r="2.4" fill="#212121"/><circle cx="4" cy="9" r="2.4" fill="#212121"/>' : '<circle cx="0" cy="9" r="2.6" fill="#212121"/>'}${i >= 3 ? '<circle cx="0" cy="-10" r="4" fill="#ffd600"/>' : ""}</g></svg>`;
}
function showShips() {
  const k = skin();
  let h = head("🚢 Werft") + `<h3>SCHIFFE</h3>`;
  SHIPS.forEach((c, i) => {
    const own = S.ships.includes(i), act = S.shipCls === i;
    h += `<div class="card"><div class="ic">${shipSvg(i, k.hull)}</div><div class="tx"><b>${c.name}</b> · <small>${c.typ}</small><br><small>${c.desc}</small><br><small>Größe x${c.scale.toFixed(2).replace(".", ",")} · Schaden x${String(c.dmg).replace(".", ",")} · Laderaum x${String(c.cargo).replace(".", ",")}</small></div>
      <button class="buy ${own ? "blue" : ""}" data-act="ship" data-k="${i}" ${act || (!own && S.money < c.cost) ? "disabled" : ""}>${act ? "Aktiv" : own ? "Fahren" : "💰 " + fmt(c.cost)}</button></div>`;
  });
  h += `<h3>ZUBEHÖR</h3>`;
  for (const id in ACC) {
    const a = ACC[id], own = S.acc[id], lock = a.minShip && S.shipCls < a.minShip, price = a.stars ? a.stars + " ⭐" : "💰 " + fmt(a.cost), can = a.stars ? S.stars >= a.stars : S.money >= a.cost;
    h += `<div class="card"><div class="ic">${a.ic}</div><div class="tx"><b>${a.name}</b><br><small>${a.desc}${lock ? " · braucht ein Schiff ab „" + SHIPS[a.minShip].name + "“" : ""}</small></div>
      <button class="buy ${a.stars ? "purple" : ""}" data-act="acc" data-k="${id}" ${own || lock || !can ? "disabled" : ""}>${own ? "✅ Verbaut" : lock ? "🔒" : price}</button></div>`;
  }
  h += `<h3>FARBEN</h3><div class="card"><div class="ic">🐧</div><div class="tx"><small>⭐ bekommst du für gerettete Tiere (${S.rescued}) und Aufträge.</small></div></div>`;
  for (const s of SKINS) { const own = S.skins.includes(s.id), act = S.skin === s.id;
    h += `<div class="card"><div class="ic"><svg width="34" height="34" viewBox="0 0 34 34"><path d="M17 2 Q29 10 27 30 Q17 33 7 30 Q5 10 17 2Z" fill="${s.hull}" stroke="${s.hull2}" stroke-width="2"/><rect x="11" y="16" width="12" height="9" fill="${s.cab}"/><path d="M8 18 L8 29 M26 18 L26 29" stroke="${s.stripe}" stroke-width="2"/></svg></div>
      <div class="tx"><b>${s.name}</b><br><small>${s.cost < 0 ? s.how : s.cost === 0 ? "Standard" : s.cost + " ⭐"}</small></div>
      <button class="buy ${own ? "blue" : "purple"}" data-act="skin" data-k="${s.id}" ${act || (!own && (s.cost < 0 || S.stars < s.cost)) ? "disabled" : ""}>${act ? "Aktiv" : own ? "Nehmen" : s.cost < 0 ? "🔒" : "⭐ " + s.cost}</button></div>`; }
  sheet(h, "ships");
}
const imgCache = {};
const itemImg = t => imgCache[t] || (imgCache[t] = itemCanvas(t, 96).toDataURL());
function showAlbum() {
  let h = head("📖 Sammelalbum", 1) + `<div class="card"><div class="ic">💡</div><div class="tx"><small>Jede abgelieferte Sorte ist eine Karte. Bei ${albumGoal("x")} Stück (Schätze: 3) wird sie golden. Ist eine Seite ganz golden, gibt es <b>+10 % Geld für immer</b> und 5 ⭐. Aktuell: +${S.albumDone.length * 10} %</small></div></div>`;
  ALBUM.forEach((pg, pi) => {
    const full = pg.items.every(t => (S.album[t] || 0) >= albumGoal(t)), done = S.albumDone.includes(pi);
    h += `<h3>${pg.name.toUpperCase()} ${done ? "✅" : ""}</h3><div class="grid">`;
    for (const t of pg.items) { const c = S.album[t] || 0, g = c >= albumGoal(t); h += `<div class="acard ${g ? "gold" : c ? "" : "no"}"><img src="${itemImg(t)}">${c ? ITEMS[t].name.replace("Schatz: ", "") : "???"}<br><b>${Math.min(c, albumGoal(t))}/${albumGoal(t)}</b></div>`; }
    h += `</div>`;
    if (full && !done) h += `<button class="buy purple" style="width:100%;margin-bottom:8px" data-act="page" data-k="${pi}">Seite abschließen: +10 % Geld & 5 ⭐</button>`;
  });
  sheet(h, "album");
}
async function showLb() {
  const nameForm = `<div class="card" style="display:block"><b>Dein Kapitänsname</b><br><small>So erscheinst du in der Rangliste (2–16 Zeichen).</small><input id="lbName" maxlength="16" value="${(S.lbName || "").replace(/"/g, "")}" placeholder="z. B. Käpt'n Robert"><button class="buy" style="width:100%;margin-top:8px" data-act="lbsave">Speichern</button></div>`;
  let h = head("🏆 Rangliste", 1) + `<div class="card"><div class="ic">💰</div><div class="tx"><small>Gewertet wird das insgesamt verdiente Geld. Dein Wert: <b>${fmt(S.total)}</b>${myRank ? " · Dein Platz: <b>" + myRank + "</b>" : ""}</small>${IS_TEST ? "<br><small>🧪 In der Test-App wird nichts hochgeladen.</small>" : ""}</div></div>`;
  if (!S.lbName && !IS_TEST) { sheet(h + nameForm, "lb"); return; }
  sheet(h + `<div id="lbList"><div class="card"><div class="tx">Lade Rangliste …</div></div></div>` + (IS_TEST ? "" : nameForm), "lb");
  try {
    await lbSubmit(); const top = await sb("eb_top", { p_limit: 50 });
    if (openPanel !== "lb") return;
    const me = (S.lbId || "").slice(0, 8);
    $("lbList").innerHTML = top.length ? top.map(r => `<div class="lb ${r.id_kurz === me ? "me" : ""}"><b>${r.platz <= 3 ? ["🥇", "🥈", "🥉"][r.platz - 1] : r.platz + "."}</b><span>${String(r.name).replace(/</g, "&lt;")}</span><small>Zone ${r.zone}</small>&nbsp;<b style="width:auto">${fmt(r.score)}</b></div>`).join("") : `<div class="card"><div class="tx">Noch niemand drin – sei der Erste!</div></div>`;
  } catch (e) { if ($("lbList")) $("lbList").innerHTML = `<div class="card"><div class="tx">⚠️ Rangliste nicht erreichbar. Bist du online?</div></div>`; }
}
function showSettings() {
  const ver = AND && AND.version ? AND.version() : "Web";
  const q = { ultra: "Ultra", hoch: "Hoch", mittel: "Mittel" };
  sheet(head("⚙️ Einstellungen", 1) + `
    <div class="card"><div class="ic">🎵</div><div class="tx"><b>Musik</b></div><button class="buy blue" data-act="music">${S.music ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">🔊</div><div class="tx"><b>Geräusche</b><br><small>Motor, Meer, Möwen, Eis</small></div><button class="buy blue" data-act="sound">${S.sound ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">🧑‍✈️</div><div class="tx"><b>Kapitän spricht</b><br><small>Sprachausgabe bei Missionen und Ereignissen</small></div><button class="buy blue" data-act="voice">${S.ex2.voice !== false ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">🔔</div><div class="tx"><b>Benachrichtigungen</b><br><small>Frachter, Forschung, Glücksrad – wenn die App zu ist</small></div><button class="buy blue" data-act="notif">${S.ex3.notif !== false ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">📳</div><div class="tx"><b>Vibration</b></div><button class="buy blue" data-act="vib">${S.vib ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">🎥</div><div class="tx"><b>Kamera</b><br><small>Tipp: Doppelt auf den Bildschirm tippen wechselt die Kamera.</small></div><button class="buy blue" data-act="cam">${CAMN[S.ex2.cam || "standard"]}</button></div>
    <div class="card"><div class="ic">🔋</div><div class="tx"><b>Akku-Sparmodus</b><br><small>30 Bilder/s und Grafik „Mittel“ · Akku: ${EX2.battery()}</small></div><button class="buy blue" data-act="eco">${S.ex2.eco ? "An" : "Aus"}</button></div>
    <div class="card"><div class="ic">🖥️</div><div class="tx"><b>Grafik</b><br><small>Ultra = volle Bildschirmauflösung und feinste Schatten. Bei Ruckeln: Hoch oder Mittel.</small></div><button class="buy blue" data-act="gfx">${q[S.gfx] || "Ultra"}</button></div>
    <div class="card"><div class="ic">🔄</div><div class="tx"><b>Nach Update suchen</b><br><small>Version ${ver}${IS_TEST ? " (Test)" : ""}</small></div><button class="buy blue" data-act="update">Prüfen</button></div>
    <div class="card"><div class="ic">📊</div><div class="tx"><b>Statistik</b><br><small>Insgesamt verdient: ${fmt(S.total)} 💰<br>Eisschollen gebrochen: ${fmt(S.broken)}<br>Tiere gerettet: ${S.rescued}<br>Wikingerschiff: ${S.boss ? "befreit ✅" : "noch eingefroren"}</small></div></div>
    <div class="card"><div class="ic">❓</div><div class="tx"><small>Zieh mit dem Finger, um zu steuern. Ramm das Eis, bis es bricht – der Greifarm sammelt die Funde. Bring sie zur gelben Anlegezone. ⚡ = Turbo, 🧭 = Autopilot (mit Kapitän). Drohnen arbeiten auch offline.</small></div></div>
    <div class="card"><div class="ic">🗑️</div><div class="tx"><b>Spielstand löschen</b></div><button class="buy red" data-act="reset">Löschen</button></div>`, "settings");
}
function showTest() {
  const t = (k, l) => `<button class="buy purple" style="margin:4px;min-width:46%" data-act="t" data-k="${k}">${l}</button>`;
  sheet(head("🧪 Test-Menü") + `<div style="display:flex;flex-wrap:wrap;justify-content:center">
    ${t("m1", "+10 Tsd 💰")}${t("m2", "+1 Mio 💰")}${t("m3", "+1 Mrd 💰")}${t("m4", "+100 Mrd 💰")}${t("st", "+25 ⭐")}${t("zones", "Alle Zonen frei")}${t("ups", "Ausbau +5 Stufen")}
    ${t("allb", "Alle Gebäude + Personal")}${t("cargo", "Laderaum füllen")}${t("storm", "Schneesturm starten")}${t("night", "Tageszeit +2 Min")}${t("gold", "Goldene Scholle in der Nähe")}
    ${t("quests", "Aufträge fertig")}${t("album", "Album +50 je Karte")}${t("off", "1 h offline simulieren")}${t("respawn", "Eis sofort nachfrieren")}${t("boss", "Boss zurücksetzen")}${t("bear", "Eisbär holen")}${t("kraken", "Kraken (Zone 4)")}${t("whale", "Wal")}${t("frei", "Frachter sofort")}${t("wetter", "Wetter wechseln")}${t("spot", "Kiste neben Schiff")}${t("gifts", "Geschenke verteilen")}${t("resfast", "Forschung sofort fertig")}${t("sos", "SOS jetzt")}${t("konvoi", "Konvoi jetzt")}${t("kalben", "Eisberg kalbt")}${t("hai", "Hai/Orca")}${t("tut", "Tutorial neu")}${t("mis", "Mission +1")}${t("fps", "FPS anzeigen")}${t("reset", "Alles zurücksetzen")}</div>`, "test");
}
function testAction(k) {
  if (k === "m1") S.money += 1e4; if (k === "m2") S.money += 1e6; if (k === "m3") S.money += 1e9; if (k === "m4") S.money += 1e11; if (k === "st") S.stars += 25;
  if (k === "zones") S.unlocked = S.unlocked.map(() => true);
  if (k === "ups") for (const u in UPS) { const o = S.lv[u]; S.lv[u] = Math.min(UPS[u].max, S.lv[u] + 5); if (u === "drohnen") for (let i = o; i < S.lv[u]; i++) addDrone(); }
  if (k === "allb") { for (const b in BUILD) S.bld[b] = true; for (const c in CREW) S.crew[c] = true; }
  if (k === "cargo") { const z = ZONES[S.zone]; while (S.cargo.length < cargoCap()) S.cargo.push(pickItem(z, Math.random)); }
  if (k === "storm") startStorm();
  if (k === "night") S.dayOffset += 120;
  if (k === "gold") { let n = 0; near(ship.x, ship.y - 150, 220, b => { if (n < 3 && b.alive && !b.boss && !b.gold) { makeGold(b); n++; } }); }
  if (k === "quests") { checkDaily(); S.daily.q.forEach(q => { q.p = q.n; q.done = true; }); }
  if (k === "album") for (const t in ITEMS) S.album[t] = (S.album[t] || 0) + 50;
  if (k === "off") { S.saved = Date.now() - 3600e3; offline(); }
  if (k === "respawn") blocks.forEach(b => { if (!b.alive && !b.boss) b.resp = 0; });
  if (k === "boss") { S.boss = false; buildZone(); }
  const W = EX.world;
  if (k === "bear") { W.bearT = 0; }
  if (k === "kraken") { if (S.zone !== 3) { S.unlocked[3] = true; travel(3); } W.krakenT = 0; }
  if (k === "whale") W.whaleT = 0;
  if (k === "frei") { S.bld.exportkai = true; W.freighter.st = "weg"; W.freighter.t = 0; }
  if (k === "wetter") W.weatherT = 0;
  if (k === "spot") W.spots.push({ x: ship.x + 40, y: ship.y - 40, t: 0 });
  if (k === "gifts") { blocks.forEach(b => { if (b.alive && !b.boss && Math.random() < .08) b.gift = true; }); }
  if (k === "resfast") { if (S.ex.resNow) S.ex.resNow.end = Date.now(); }
  const W2 = EX2.world;
  if (k === "sos") W2.rescueT = 0; if (k === "konvoi") W2.convoyT = 0; if (k === "kalben") W2.calveT = 0; if (k === "hai") W2.predT = 0;
  if (k === "tut") { S.ex2.tut = 0; } if (k === "mis") S.ex2.mission = Math.min(S.ex2.mission + 1, EX2.MISSIONS.length);
  if (k === "fps") { const f = $("fps"); f.style.display = f.style.display === "block" ? "none" : "block"; }
  if (k === "reset") { localStorage.removeItem(SAVE_KEY); S = freshSave(); save(); location.reload(); return; }
  save(); hudCache = ""; toast("🧪 erledigt", 1);
}
function travel(i) { S.zone = i; S.cargo = []; ship.x = DOCK_POS.x; ship.y = DOCK_POS.y - 20; ship.a = 0; ship.sp = 0; buildZone(); save(); hudCache = ""; }
function offline() {
  const cap = (S.bld.lager ? 24 : 8) * 3600, sec = Math.min(cap, (Date.now() - S.saved) / 1000), d = up("drohnen");
  if (sec < 60 || d < 1) return;
  const z = ZONES[S.zone]; let avg = 0, tot = 0; z.items.forEach(([t, w]) => { avg += ITEMS[t].val * w; tot += w; }); avg /= tot;
  const perDrone = Math.min(shipDps() * .35 / z.hp, 1.5) * 1.6;
  const gain = Math.floor(sec * d * perDrone * avg * valMult() * .25 * EX.mult("offline"));
  if (gain <= 0) return;
  S.money += gain; S.total += gain;
  toast(`🛸 Während du weg warst (${Math.floor(sec / 3600)} h ${Math.floor(sec % 3600 / 60)} min),<br>haben deine Drohnen<br><b>${fmt(gain)} 💰</b> verdient!`, 5);
}

$("sheet").addEventListener("pointerdown", e => { if (e.target.id === "sheet") closeSheet(); });
$("panel").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; initAudio();
  const act = b.dataset.act, k = b.dataset.k;
  if (act === "close") return closeSheet();
  if (act === "more") return showMore();
  if (EX.onAct(act, k) || EX3.onAct(act, k)) { hudCache = ""; return; }
  if (act === "seasonpanel") return EX3.showSeason();
  if (act === "ships") return showShips(); if (act === "quests") return showQuests(); if (act === "album") return showAlbum(); if (act === "lb") return showLb(); if (act === "settings") return showSettings();
  if (act === "up") { const c = upCost(k); if (S.money >= c && S.lv[k] < UPS[k].max) { S.money -= c; S.lv[k]++; snd("buy"); vib(20); if (k === "drohnen") addDrone(); save(); } return showUpgrades(); }
  if (act === "bld") { const d = BUILD[k]; if (!S.bld[k] && S.money >= d.cost && (!d.need || S.bld[d.need])) { S.money -= d.cost; S.bld[k] = true; snd("buy"); vib(40); toast(d.ic + " " + d.name + " gebaut!", 2); save(); } return showStation(); }
  if (act === "crew") { const d = CREW[k]; if (!S.crew[k] && S.money >= d.cost) { S.money -= d.cost; S.crew[k] = true; snd("buy"); if (k === "kapitaen") { S.auto = true; toast("🧑‍✈️ Kapitän Jansen ist an Bord!<br>Tipp auf 🧭 für den Autopiloten.", 3); } save(); } return showStation(); }
  if (act === "claim") { const q = S.daily.q[+k]; if (q.done && !q.claimed) { q.claimed = true; S.stars += q.stars; S.money += q.money; snd("quest"); vib(30); save(); } return showQuests(); }
  if (act === "bonus") { if (S.daily.q.every(q => q.claimed) && !S.daily.bonus) { S.daily.bonus = true; S.stars += 5; snd("star"); toast("🧰 Bonus-Truhe: +5 ⭐", 2); save(); } return showQuests(); }
  if (act === "zone") { const i = +k, z = ZONES[i]; if (S.unlocked[i]) { travel(i); closeSheet(); } else if (S.money >= z.cost && S.unlocked[i - 1] && !(z.needBoss && !S.boss)) { S.money -= z.cost; S.unlocked[i] = true; snd("buy"); travel(i); closeSheet(); toast("🧭 Neue Zone freigeschaltet:<br>" + z.name, 3); } else showZones(); return; }
  if (act === "ship") { const i = +k, c = SHIPS[i]; if (S.ships.includes(i)) { S.shipCls = i; } else if (S.money >= c.cost) { S.money -= c.cost; S.ships.push(i); S.shipCls = i; snd("buy"); vib([30, 40, 80]); toast("🚢 Neues Schiff: " + c.name + "!<br>" + c.typ, 3); } save(); hudCache = ""; return showShips(); }
  if (act === "acc") { const a = ACC[k]; if (!S.acc[k] && !(a.minShip && S.shipCls < a.minShip)) { if (a.stars ? S.stars >= a.stars : S.money >= a.cost) { if (a.stars) S.stars -= a.stars; else S.money -= a.cost; S.acc[k] = true; snd("buy"); vib(30); toast(a.ic + " " + a.name + " verbaut!", 2); save(); } } return showShips(); }
  if (act === "skin") { const s = SKINS.find(x => x.id === k); if (S.skins.includes(k)) S.skin = k; else if (s.cost > 0 && S.stars >= s.cost) { S.stars -= s.cost; S.skins.push(k); S.skin = k; snd("buy"); } save(); return showShips(); }
  if (act === "page") { const pi = +k; if (!S.albumDone.includes(pi)) { S.albumDone.push(pi); S.stars += 5; snd("quest"); toast("📖 Album-Seite komplett!<br>+10 % Geld für immer & 5 ⭐", 3); save(); } return showAlbum(); }
  if (act === "lbsave") { const n = ($("lbName").value || "").trim(); if (n.length < 2) { toast("Name zu kurz", 1.5); return; } S.lbName = n.slice(0, 16); ensureId(); save(); return showLb(); }
  if (act === "sound") { S.sound = !S.sound; setOpts({ sound: S.sound }); save(); return showSettings(); }
  if (act === "music") { S.music = !S.music; setOpts({ music: S.music }); save(); return showSettings(); }
  if (act === "voice") { S.ex2.voice = S.ex2.voice === false; setOpts({ voice: S.ex2.voice }); save(); return showSettings(); }
  if (act === "cam") { cycleCam(); return showSettings(); }
  if (act === "eco") { S.ex2.eco = !S.ex2.eco; if (S.ex2.eco) { S.gfx = "mittel"; R3.setQuality("mittel"); } save(); return showSettings(); }
  if (act === "vib") { S.vib = !S.vib; save(); return showSettings(); }
  if (act === "gfx") { S.gfx = { ultra: "hoch", hoch: "mittel", mittel: "ultra" }[S.gfx] || "ultra"; R3.setQuality(S.gfx); save(); return showSettings(); }
  if (act === "update") { if (AND && AND.checkUpdate) AND.checkUpdate(); else toast("Updates gibt es nur in der App."); return; }
  if (act === "reset") { if (b.dataset.sure) { localStorage.removeItem(SAVE_KEY); S = freshSave(); save(); location.reload(); } else { b.dataset.sure = 1; b.textContent = "Wirklich?"; } return; }
  if (act === "t") testAction(k);
});
$("btnUp").onclick = () => { initAudio(); showUpgrades(); };
$("btnStation").onclick = () => { initAudio(); showStation(); };
$("btnShip").onclick = () => { initAudio(); showShips(); };
$("mission").onclick = () => { initAudio(); EX2.openMission(); };
$("buildDone").onclick = () => { if (EX3.world.build) EX3.buildMode(false); if (EX3.world.view) EX3.viewTown(false); };
$("btnZone").onclick = () => { initAudio(); showZones(); };
$("btnMenu").onclick = () => { initAudio(); showMore(); };
$("btnTest").onclick = () => { initAudio(); showTest(); };
$("btnTurbo").onclick = () => { initAudio(); if (turboT <= 0 && turboCd <= 0) { turboT = turboLen(); snd("turbo"); vib([20, 30, 60]); quest("turbo", 1); } };
$("btnAuto").onclick = () => { initAudio(); S.auto = !S.auto; toast(S.auto ? "🧭 Autopilot an" : "🧭 Autopilot aus", 1.2); save(); };
if (IS_TEST) { $("btnTest").style.display = ""; $("testTag").style.display = "block"; }

// ================== HUD ==================
let hudCache = "";
function hud(night) {
  const cap = cargoCap(), c = S.cargo.length;
  const tp = turboT > 0 ? 100 : 100 - Math.max(0, turboCd) / turboMax() * 100;
  $("btnTurbo").style.setProperty("--p", tp + "%"); $("btnTurbo").classList.toggle("on", turboT > 0);
  $("btnAuto").style.display = S.crew.kapitaen ? "flex" : "none"; $("btnAuto").classList.toggle("on", !!S.auto);
  $("dayIcon").textContent = ZONES[S.zone].night ? "🌌" : night > .7 ? "🌙" : night > .15 ? "🌅" : "☀️";
  const h = Math.floor(S.money) + "|" + EX2.missionChip() + "|" + S.stars + "|" + c + "|" + cap + "|" + S.zone + "|" + (S.daily && S.daily.q.map(q => q.done + "" + q.claimed).join());
  if (h === hudCache) return; hudCache = h;
  $("money").textContent = "💰 " + fmt(S.money); $("stars").textContent = "⭐ " + S.stars;
  $("cargoBar").style.width = (c / cap * 100) + "%"; $("cargoBar").classList.toggle("full", c >= cap);
  $("cargoTxt").textContent = c >= cap ? "📦 Voll! Zurück zur Station" : "Laderaum " + c + " / " + cap;
  $("zoneName").textContent = "🧭 Zone " + (S.zone + 1) + ": " + ZONES[S.zone].name;
  $("mission").textContent = EX2.missionChip(); $("mission").style.display = $("mission").textContent ? "block" : "none";
  $("btnShip").classList.toggle("dot", SHIPS.some((c, i) => !S.ships.includes(i) && S.money >= c.cost) || Object.keys(ACC).some(k => !S.acc[k] && !(ACC[k].minShip && S.shipCls < ACC[k].minShip) && (ACC[k].stars ? S.stars >= ACC[k].stars : S.money >= ACC[k].cost)));
  $("btnUp").classList.toggle("dot", Object.keys(UPS).some(k => S.lv[k] < UPS[k].max && S.money >= upCost(k)));
  $("btnStation").classList.toggle("dot", Object.keys(BUILD).some(k => !S.bld[k] && S.money >= BUILD[k].cost && (!BUILD[k].need || S.bld[BUILD[k].need])) || Object.keys(CREW).some(k => !S.crew[k] && S.money >= CREW[k].cost));
  $("btnMenu").classList.toggle("dot", EX.labelInfo().claim || !!S.daily && (S.daily.q.some(q => q.done && !q.claimed) || (S.daily.q.every(q => q.claimed) && !S.daily.bonus)));
  const nz = S.unlocked.indexOf(false); $("btnZone").classList.toggle("dot", nz > 0 && S.money >= ZONES[nz].cost && !(ZONES[nz].needBoss && !S.boss));
}

// ================== Eingabe ==================
// Zoom: zwei Finger auseinander/zusammen, Mausrad oder die Knöpfe + / −
const ZMIN = .5, ZMAX = 2.6, pts = new Map(); let pinch = null;
function setZoom(z) { S.zoom = clamp(z, ZMIN, ZMAX); R3.setZoom(S.zoom); }
ov.addEventListener("pointerdown", e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: S.zoom }; joy.on = false; } }, true);
ov.addEventListener("pointermove", e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; setZoom(pinch.z * pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); } }, true);
const endPt = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
ov.addEventListener("pointerup", endPt, true); ov.addEventListener("pointercancel", endPt, true);
ov.addEventListener("wheel", e => { e.preventDefault(); setZoom(S.zoom * (e.deltaY > 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
$("zIn").onclick = () => setZoom(S.zoom / 1.25); $("zOut").onclick = () => setZoom(S.zoom * 1.25);
const CAMS = ["standard", "nah", "oben"], CAMN = { standard: "Schräg von oben", nah: "Nah hinter dem Schiff", oben: "Draufsicht" };
let lastTap = 0, lastTapX = 0, lastTapY = 0;
function cycleCam() { S.ex2.cam = CAMS[(CAMS.indexOf(S.ex2.cam || "standard") + 1) % 3]; R3.setCamMode(S.ex2.cam); toast("🎥 Kamera: " + CAMN[S.ex2.cam], 1.4); save(); }
ov.addEventListener("pointerdown", e => { if ((EX3.world.build || EX3.world.view) && EX3.tap(e.clientX, e.clientY)) { e.stopImmediatePropagation(); } }, true);
ov.addEventListener("pointerdown", e => { const now = performance.now(); if (now - lastTap < 300 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 30 && pts.size <= 1) { cycleCam(); lastTap = 0; } else { lastTap = now; lastTapX = e.clientX; lastTapY = e.clientY; } }, true);
ov.addEventListener("pointerdown", e => { initAudio(); if (joy.on || pinch || EX3.world.build || EX3.world.view) return; joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; try { ov.setPointerCapture(e.pointerId); } catch (_) {} if (!S.helpSeen) { S.helpSeen = true; helpT = 2.5; } });
ov.addEventListener("pointermove", e => { if (joy.on && !pinch && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
const endJoy = e => { if (e.pointerId === joy.id) joy.on = false; };
ov.addEventListener("pointerup", endJoy); ov.addEventListener("pointercancel", endJoy);
document.addEventListener("visibilitychange", () => { if (document.hidden) { save(); EX3.onHide(); } else { offline(); EX3.onShow(); last = performance.now(); } });
window.addEventListener("resize", resize);
window.closeTopSheet = () => { if (openPanel) { closeSheet(); return true; } return false; };

// ================== Start & Hauptschleife ==================
function prestigeReset() {
  S.money = 0; for (const k in S.lv) S.lv[k] = 0; S.unlocked = ZONES.map((z, i) => i === 0); S.bld = {}; S.crew = {}; S.storage = []; S.cargo = []; S.boss = false; S.auto = false;
  S.ex.tugs = 0; S.ex.orders = []; travel(0); hudCache = "";
}
const API = { get S() { return S; }, ship, blocks: () => blocks, bergs: () => bergs, items: () => items, zone: () => ZONES[S.zone], near, toast, snd, vib, floatTxt, save, sheet, head, closeSheet,
  openPanel: () => openPanel, showStation, valMult, shipDps, shipScale, cargoCap, procRate, BEST: () => BEST, pickItem, makeGold, breakBlock, quest, R3, R3x: X3, sb, IS_TEST, today, itemImg, prestigeReset,
  bow: () => { const sc = shipScale(); return { x: ship.x + Math.sin(ship.a) * 30 * sc, y: ship.y - Math.cos(ship.a) * 30 * sc, dps: shipDps() * (turboT > 0 ? 3 : 1) }; },
  night: () => nightLevel(), setGfx: q => { S.gfx = q; R3.setQuality(q); } };
API.setZoomTemp = z => R3.setZoom(z || S.zoom || 1); API.drones = () => up("drohnen"); API.showSettings = () => showSettings();
EX.init(API); EX2.init(API); EX3.init(API);
R3.init($("gl"), S.gfx);
X3.init(); X32.init(); X33.init(() => ({ S })); R3.setCamMode(S.ex2.cam || "standard");
R3.onRender(st => X3.render(st, Object.assign(EX.renderState(), { FR: EX.freighterPos() })));
resize(); R3.setZoom(S.zoom || 1);
R3.setShip(S.shipCls, S.acc); R3.setSkin(skin());
R3.buildStation(S.bld, dockR());
buildZone(); checkDaily(); offline();
setOpts({ sound: S.sound, music: S.music, voice: S.ex2.voice !== false });
if (S.helpSeen) $("help").style.opacity = 0;
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function loop(now) {
  if (S.ex2.eco && now - last < 31) { requestAnimationFrame(loop); return; }
  let dt = (now - last) / 1000; last = now; if (dt > .1) dt = .1;
  EX2.perf(dt);
  step(dt);
  const night = nightLevel();
  R3.setShip(S.shipCls, S.acc); R3.setSkin(skin()); R3.buildStation(S.bld, dockR());
  R3.render({ t: time, dt, ship, blocks, items, flyers, drones, animals, deco, night, turbo: turboT > 0, storage: S.storage, cargoFill: S.cargo.length / cargoCap(), cargo: S.cargo, money: S.money, heli, shipCls: S.shipCls, acc: S.acc });
  drawOverlay(night); hud(night);
  updateAmbient(dt, clamp(ship.sp / 300, 0, 1), turboT > 0, 1 - night, time);
  fpsAcc += dt; fpsN++; if (fpsAcc > .5) { const i = R3.info(); $("fps").textContent = Math.round(fpsN / fpsAcc) + " FPS · " + i.calls + " DC"; fpsAcc = 0; fpsN = 0; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// Für Tests im Browser
window.G = { EX, EX2, EX3, showShips, get S() { return S; }, testAction, travel, ship, blocks: () => blocks, showUpgrades, showStation, showQuests, showAlbum, showLb, showZones, showSettings, items: () => items };
