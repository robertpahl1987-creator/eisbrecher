// ================== Waldbaron – Siedler-Aufbauspiel: Spiellogik, Menüs, Hauptschleife ==================
import { fmt, N, T, WORLD, HQ_TILE, GOODS, FOOD, BDEF, BUILD_ORDER, BUILD_TIME, RANKS, MISSIONS, SEASONS, SEASON_LEN, SB_URL, SB_KEY } from "./data.js";
import { initLife, drawRoads, syncCarts, syncKids, updateLife } from "./life.js";
import { makeMap, MAPS, MAP_ORDER, GRASS, WATER, MOUNT, rng } from "./mapgen.js";
import * as R from "./scene3d.js";
import { initAudio, snd, setOpts, updateAmbient, setMood, speak, loadSamples, ambience } from "./audio.js";

const AND = (typeof Android !== "undefined") ? Android : null;
const IS_TEST = (AND && AND.isTest && String(AND.isTest()) === "true") || /[?&]test=1/.test(location.search);
const SAVE_KEY = "waldbaron_siedler_v1";
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
let toastT = 0;
function toast(msg, sec) { const t = $("toast"); t.innerHTML = msg; t.classList.add("on"); toastT = sec || 2.4; }
function vib(ms) { if (S.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
let lastSay = 0;
function say(text, force) { if (!S.voice) return; const n = performance.now(); if (!force && n - lastSay < 5000) return; lastSay = n; speak(text); }

// ================== Spielstand ==================
function freshSave() {
  return { v: 1, seed: 7 + Math.floor(Math.random() * 1000), stock: { brett: 30, stein: 20, fisch: 12, stamm: 4, werkzeug: 10 }, made: {}, pop: 10, buildings: [], trees: null, rocks: null, fields: [],
    uid: 1, mission: 0, time: 0, dayOffset: 0, cam: null, sound: true, music: true, voice: true, vib: true, gfx: "ultra", tex: (navigator.deviceMemory || 4) >= 6 ? "2k" : "1k",
    lbName: "", lbId: "", lbSecret: "", saved: Date.now(), speed: 1, helpSeen: false };
}
let S = freshSave();
for (const k of [SAVE_KEY, SAVE_KEY + "_b"]) { try { const raw = localStorage.getItem(k); if (raw) { S = Object.assign(freshSave(), JSON.parse(raw)); break; } } catch (e) {} }
let booted = false, nightNow = 0;
function save() { if (!booted) return; S.saved = Date.now(); S.cam = R.camState ? R.camState() : S.cam; S.trees = trees.map(t => [Math.round(t.x), Math.round(t.z), +t.g.toFixed(3), t.k, +t.sc.toFixed(2), +t.rot.toFixed(2)]); S.rocks = rocks.map(r => [r.tx, r.ty, r.n, r.v]);
  S.buildings = B.map(b => ({ uid: b.uid, type: b.type, tx: b.tx, ty: b.ty, rot: b.rot, v: b.v, done: b.done, used: b.used, got: b.got, inp: b.inp, out: b.out, staffed: b.staffed }));
  S.fields = fields.map(f => [f.tx, f.ty, +f.g.toFixed(3), f.farm]); S.pop = Math.max(S.pop, 1); S.roads = []; S.wear = []; for (let i = 0; i < N * N; i++) { if (roads[i]) S.roads.push(i); if (wear[i] > 20) S.wear.push([i, Math.round(wear[i])]); } const js = JSON.stringify(S); try { localStorage.setItem(SAVE_KEY, js); localStorage.setItem(SAVE_KEY + "_b", js); lastSaved = Date.now(); const ic = document.getElementById("saveIc"); if (ic) { ic.classList.remove("on"); void ic.offsetWidth; ic.classList.add("on"); } } catch (e) { toast("⚠️ Speichern fehlgeschlagen – Handyspeicher voll?", 3); } }
let lastSaved = 0; window.saveNow = () => { try { save(); } catch (e) {} };
const stock = g => S.stock[g] || 0;
const addStock = (g, n) => { S.stock[g] = Math.max(0, stock(g) + n); };

// ================== Karte & Welt ==================
S.mapKind = S.mapKind || "wald"; const MAPD = MAPS[S.mapKind];
const map = makeMap(S.seed, S.mapKind);
const CAMP_KEY = "waldbaron_kampagne"; let camp = { unlocked: 1 }; try { camp = Object.assign(camp, JSON.parse(localStorage.getItem(CAMP_KEY) || "{}")); } catch (e) {}
let trees = (S.trees ? S.trees.map(a => ({ x: a[0], z: a[1], g: a[2], k: a[3], sc: a[4], rot: a[5] })) : map.trees).map(t => ({ ...t, tx: Math.floor(t.x / T), ty: Math.floor(t.z / T), alive: true }));
let rocks = S.rocks ? S.rocks.map(a => ({ tx: a[0], ty: a[1], x: (a[0] + .5) * T, z: (a[1] + .5) * T, n: a[2], v: a[3], rot: (a[0] * 7 + a[1]) % 6 })) : map.rocks;
let fields = (S.fields || []).map(a => ({ tx: a[0], ty: a[1], g: a[2], farm: a[3] }));
const tIdx = (x, y) => y * N + x, inMap = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const tileType = (x, y) => inMap(x, y) ? map.type[tIdx(x, y)] : MOUNT;
const roads = new Uint8Array(N * N), wear = new Float32Array(N * N); (S.roads || []).forEach(i => roads[i] = 1); (S.wear || []).forEach(([i, v]) => wear[i] = v);
let occ = new Int32Array(N * N), treeAt = new Map(), rockAt = new Map(), fieldAt = new Map();
function reindex() {
  treeAt = new Map(); for (const t of trees) if (t.alive) treeAt.set(tIdx(t.tx, t.ty), t);
  rockAt = new Map(); for (const r of rocks) if (r.n > 0) rockAt.set(tIdx(r.tx, r.ty), r);
  fieldAt = new Map(); for (const f of fields) fieldAt.set(tIdx(f.tx, f.ty), f);
  occ.fill(0); for (const b of B) { const s = BDEF[b.type].size; for (let y = b.ty; y < b.ty + s; y++) for (let x = b.tx; x < b.tx + s; x++) if (inMap(x, y)) occ[tIdx(x, y)] = b.uid; }
}

// ================== Gebäude ==================
let B = [];
const bCenter = b => { const s = BDEF[b.type].size; return [(b.tx + s / 2) * T, (b.ty + s / 2) * T]; };
const bDoor = b => { const s = BDEF[b.type].size, [cx, cz] = bCenter(b); return [cx, cz + s * T * .55]; };
const total = d => Object.values(d.cost).reduce((a, b) => a + b, 0);
function newBuilding(type, tx, ty, done, rot = 0) {
  const d = BDEF[type], b = { uid: S.uid++, type, tx, ty, rot, v: Math.floor(Math.random() * 4), done: !!done, used: 0, got: {}, inc: {}, inp: {}, out: 0, outRes: 0, staffed: false, worker: null, builder: null, wt: 0, st: "", target: null };
  if (done) b.used = total(d); B.push(b); reindex(); R.syncBuilding({ ...b, prog: 1 }); return b;
}
function loadBuildings() {
  if (!S.buildings.length) { newBuilding("hq", HQ_TILE[0] - 1, HQ_TILE[1] - 1, true); return; }
  for (const o of S.buildings) { const b = { inc: {}, outRes: 0, worker: null, builder: null, wt: 0, st: "", ...o, got: o.got || {}, inp: o.inp || {}, out: o.out || 0 }; B.push(b); }
  reindex(); for (const b of B) R.syncBuilding({ ...b, prog: progOf(b) });
}
const progOf = b => b.done ? 1 : (b.used || 0) / Math.max(1, total(BDEF[b.type]));
const doneB = type => B.filter(b => b.type === type && b.done);
const capacity = () => B.reduce((a, b) => a + (b.done && BDEF[b.type].house ? BDEF[b.type].house : 0), 0) + (S.bonusHouse || 0);
const happy = () => doneB("kirche").length > 0;

// Gebiet
let owned = new Uint8Array(N * N);
function calcTerritory() {
  owned.fill(0);
  for (const b of B) { const d = BDEF[b.type]; if (!d.terr || !b.done) continue; const s = d.size, cx = b.tx + s / 2, cy = b.ty + s / 2;
    for (let y = Math.floor(cy - d.terr); y <= cy + d.terr; y++) for (let x = Math.floor(cx - d.terr); x <= cx + d.terr; x++) if (inMap(x, y) && Math.hypot(x + .5 - cx, y + .5 - cy) <= d.terr) owned[tIdx(x, y)] = 1; }
  R.setBorder(owned);
}
// Darf hier gebaut werden?
function canPlace(type, tx, ty) {
  const d = BDEF[type], s = d.size;
  for (let y = ty; y < ty + s; y++) for (let x = tx; x < tx + s; x++) {
    if (!inMap(x, y)) return "Außerhalb der Karte"; const i = tIdx(x, y);
    if (!owned[i]) return "Nicht in deinem Gebiet"; if (map.type[i] === WATER) return "Wasser"; if (map.type[i] === MOUNT) return "Zu steil";
    if (occ[i]) return "Schon bebaut"; if (roads[i]) return "Straße im Weg"; if (treeAt.has(i)) return "Bäume im Weg"; if (rockAt.has(i)) return "Felsen im Weg"; if (fieldAt.has(i)) return "Feld im Weg";
  }
  const near = (tt, r) => { for (let y = ty - r; y < ty + s + r; y++) for (let x = tx - r; x < tx + s + r; x++) if (tileType(x, y) === tt) return true; return false; };
  if (d.needWater && !near(WATER, 3)) return "Muss am Wasser stehen";
  if (d.needMount && !near(MOUNT, 2)) return "Muss am Berg stehen";
  return null;
}

// ================== Siedler ==================
let P = [], pid = 1;
function spawnSettler(x, z) { const p = { id: pid++, x, z, a: 0, sp: 0, job: "idle", carry: null, tgt: null, task: null, t: 0, work: false, hide: false, outfit: ["blau", "klassik", "foerster", "neon", "koenig"][pid % 5] }; P.push(p); return p; }
function initSettlers() { const hq = B.find(b => b.type === "hq"); const [x, z] = hq ? bDoor(hq) : [WORLD / 2, WORLD / 2]; for (let i = 0; i < S.pop; i++) { const p = spawnSettler(x + rnd(-30, 30), z + rnd(0, 30)); if (i < (S.soldiers || 0)) { p.job = "soldier"; p.hp = 10; p.outfit = "blau"; } } }
const storages = () => B.filter(b => b.done && BDEF[b.type].store);
function nearestStorage(x, z) { let best = null, bd = 1e9; for (const b of storages()) { const [dx, dz] = bDoor(b), d = dist(x, z, dx, dz); if (d < bd) { bd = d; best = b; } } return best; }
// Bewegung mit einfachem Ausweichen um Wasser und Berge
function walk(p, tx, tz, dt, speed) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d < 2.5) { p.sp = 0; return true; }
  let a = Math.atan2(dx, dz);
  for (const off of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const aa = a + off * (p.id % 2 ? 1 : -1), nx = p.x + Math.sin(aa) * 12, nz = p.z + Math.cos(aa) * 12, tt = tileType(Math.floor(nx / T), Math.floor(nz / T)); if (tt === GRASS || d < 14) { a = aa; break; } }
  const ti = tIdx(Math.max(0, Math.min(N - 1, Math.floor(p.x / T))), Math.max(0, Math.min(N - 1, Math.floor(p.z / T)))); speed *= roads[ti] ? 1.6 : wear[ti] > 60 ? 1.2 : 1; if (!roads[ti]) wear[ti] = Math.min(150, wear[ti] + dt * .6);
  const st = Math.min(d, speed * dt); p.x += Math.sin(a) * st; p.z += Math.cos(a) * st; p.a = a + Math.PI; p.sp = speed; return false;
}
const speedMul = () => (S.hungry ? .5 : 1) * (happy() ? 1.2 : 1) * (S.speed || 1);

// ================== Logistik: Träger-Aufträge ==================
const reserved = {}; // Lagerware, die schon ein Träger holen will
const freeStock = g => stock(g) - (reserved[g] || 0);
const needsOf = b => { const d = BDEF[b.type]; if (!b.done) { const o = {}; for (const g in d.cost) { const m = d.cost[g] - (b.got[g] || 0) - (b.inc[g] || 0); if (m > 0) o[g] = m; } return o; } if (!d.in || !b.staffed) return {}; const o = {}; for (const g in d.in) { const cap = d.in[g] * 3; if (g === "food") { const have = FOOD.reduce((a, f) => a + (b.inp[f] || 0) + (b.inc[f] || 0), 0); if (have < cap) o.food = cap - have; } else { const m = cap - (b.inp[g] || 0) - (b.inc[g] || 0); if (m > 0) o[g] = m; } } return o; };
function pickFood() { for (const f of ["brot", "fleisch", "fisch"]) if (freeStock(f) > 0) return f; return null; }
function assignJobs() {
  const idle = P.filter(p => p.job === "idle"); if (!idle.length) return;
  const take = (sx, sz) => { let best = -1, bd = 1e9; idle.forEach((p, i) => { const d = dist(p.x, p.z, sx, sz); if (d < bd) { bd = d; best = i; } }); return best < 0 ? null : idle.splice(best, 1)[0]; };
  // 1) Baumeister für Baustellen, 2) Arbeiter für fertige Gebäude
  for (const b of B) { if (!idle.length) return; if (!b.done && !b.builder) { const [x, z] = bDoor(b), p = take(x, z); if (p) { p.job = "build"; p.task = { b: b.uid }; b.builder = p.id; } } }
  for (const b of B) { if (!idle.length) return; const d = BDEF[b.type]; if (b.done && d.worker && !b.worker) { if (!b.staffed && stock("werkzeug") < 1) continue; const [x, z] = bDoor(b), p = take(x, z); if (!p) continue; if (!b.staffed) { addStock("werkzeug", -1); b.staffed = true; } p.job = "work"; p.task = { b: b.uid }; p.outfit = d.worker; b.worker = p.id; b.st = "go"; } }
  // 3) Waren holen und bringen
  const jobs = [];
  for (const b of B) { const need = needsOf(b); for (let g in need) { let n = need[g]; while (n-- > 0) jobs.push({ to: b, g, pri: b.done ? 1 : 0 }); } }
  jobs.sort((a, b) => a.pri - b.pri);
  for (const j of jobs) {
    if (!idle.length) break; let g = j.g; const [tx, tz] = bDoor(j.to);
    // Quelle: Erzeuger mit fertiger Ware (nah) oder ein Lager
    let src = null, sd = 1e9;
    for (const b of B) if (b.done && b !== j.to && b.out - b.outRes > 0) { const og = BDEF[b.type].out; if (og === g || (g === "food" && FOOD.includes(og))) { const [x, z] = bDoor(b), d = dist(x, z, tx, tz); if (d < sd) { sd = d; src = b; } } }
    let good = src ? BDEF[src.type].out : (g === "food" ? pickFood() : (freeStock(g) > 0 ? g : null));
    if (!src && good) src = nearestStorage(tx, tz);
    if (!src || !good) continue;
    const [sx, sz] = bDoor(src), p = take(sx, sz); if (!p) break;
    if (BDEF[src.type].store) reserved[good] = (reserved[good] || 0) + 1; else src.outRes++;
    j.to.inc[good] = (j.to.inc[good] || 0) + 1;
    p.job = "carry"; p.task = { from: src.uid, to: j.to.uid, g: good, st: "hin" };
  }
  // 4) Volle Ausgänge ins Lager bringen
  for (const b of B) { if (!idle.length) break; if (!b.done || BDEF[b.type].store || b.out - b.outRes <= 0) continue; const [x, z] = bDoor(b), st = nearestStorage(x, z); if (!st) continue; const p = take(x, z); if (!p) break; b.outRes++; p.job = "carry"; p.task = { from: b.uid, to: st.uid, g: BDEF[b.type].out, st: "hin" }; }
}
const byUid = uid => B.find(b => b.uid === uid);
function freeSettler(p) { p.job = "idle"; p.task = null; p.carry = null; p.work = false; p.hide = false; p.goal = null; }
function updateCarrier(p, dt) {
  p.hide = false; p.goal = null;
  const k = p.task, from = byUid(k.from), to = byUid(k.to);
  if (!to || (!from && k.st === "hin")) { if (k.st === "hin" && from && !BDEF[from.type].store) from.outRes = Math.max(0, from.outRes - 1); if (to) to.inc[k.g] = Math.max(0, (to.inc[k.g] || 0) - 1); if (from && BDEF[from.type].store && k.st === "hin") reserved[k.g] = Math.max(0, (reserved[k.g] || 0) - 1); if (k.st === "weg") addStock(k.g, 1); return freeSettler(p); }
  if (k.st === "hin") { const [x, z] = bDoor(from); if (walk(p, x, z, dt, 46 * Math.min(2, speedMul()))) {
      if (BDEF[from.type].store) { reserved[k.g] = Math.max(0, (reserved[k.g] || 0) - 1); if (stock(k.g) < 1) { to.inc[k.g] = Math.max(0, (to.inc[k.g] || 0) - 1); return freeSettler(p); } addStock(k.g, -1); }
      else { from.out = Math.max(0, from.out - 1); from.outRes = Math.max(0, from.outRes - 1); }
      p.carry = k.g; k.st = "weg"; } }
  else { const [x, z] = bDoor(to); if (walk(p, x, z, dt, 42 * Math.min(2, speedMul()))) {
      if (BDEF[to.type].store && to.done) addStock(k.g, 1);
      else if (!to.done) { to.got[k.g] = (to.got[k.g] || 0) + 1; to.inc[k.g] = Math.max(0, (to.inc[k.g] || 0) - 1); }
      else { to.inp[k.g] = (to.inp[k.g] || 0) + 1; to.inc[k.g] = Math.max(0, (to.inc[k.g] || 0) - 1); }
      freeSettler(p); } }
}
// Freie Siedler: schlendern durchs Dorf, plaudern, besuchen Häuser und Markt – nachts schlafen sie zu Hause
function updateIdle(p, dt) {
  p.work = false;
  const sleepy = nightNow > .8 && p.id % 4 !== 0; if (p.goal && p.goal.night !== sleepy) p.goal = null;
  if (!p.goal) {
    const night = sleepy, homes = B.filter(b => b.done && BDEF[b.type].house), spots = B.filter(b => b.done && ["hq", "wohn", "markt", "kirche", "lager", "baecker", "fischer"].includes(b.type));
    if (night && homes.length) { const h = homes[p.id % homes.length], [x, z] = bDoor(h); p.goal = { x, z, wait: 9999, sleep: true, night: true }; }
    else { const b = spots[Math.floor(Math.random() * spots.length)] || nearestStorage(p.x, p.z); if (!b) { p.sp = 0; return; }
      let [x, z] = bDoor(b); for (let k = 0; k < 8; k++) { const ax = x + rnd(-90, 90), az = z + rnd(-40, 90), ti = tIdx(Math.max(0, Math.min(N - 1, Math.floor(ax / T))), Math.max(0, Math.min(N - 1, Math.floor(az / T)))); if (owned[ti] && map.type[ti] === GRASS && !occ[ti]) { x = ax; z = az; break; } }
      // manchmal zu einem anderen freien Siedler gehen und plaudern
      const buddy = Math.random() < .3 ? P.find(o => o !== p && o.job === "idle" && o.goal && o.goal.wait > 0 && dist(o.x, o.z, p.x, p.z) < 250) : null;
      if (buddy) { x = buddy.x + rnd(-6, 6); z = buddy.z + rnd(4, 8); }
      p.goal = { x, z, wait: 2 + Math.random() * (buddy ? 8 : 5), night: false }; }
  }
  const g = p.goal;
  if (!g.arrived) { p.hide = false; if (walk(p, g.x, g.z, dt, g.night ? 26 : 16 + (p.id % 5) * 2)) g.arrived = true; return; }
  p.sp = 0; if (g.sleep) { p.hide = true; return; }
  g.wait -= dt; if (g.wait <= 0) p.goal = null;
}

// ================== Bauen ==================
function updateBuilder(p, dt) {
  p.hide = false; p.goal = null;
  const b = byUid(p.task.b); if (!b || b.done) { if (b) b.builder = null; return freeSettler(p); }
  const [cx, cz] = bCenter(b), s = BDEF[b.type].size, ang = (p.id % 4) * 1.57, tx = cx + Math.sin(ang) * s * T * .5, tz = cz + Math.cos(ang) * s * T * .5;
  if (!walk(p, tx, tz, dt, 40)) { p.work = false; return; }
  p.a = Math.atan2(cx - p.x, cz - p.z) + Math.PI;
  const have = Object.values(b.got).reduce((a, c) => a + c, 0);
  if (have > b.used) { p.work = true; b.wt += dt * speedMul(); if (Math.random() < dt * 2) maybeSnd("hammer", cx, cz); if (b.wt >= BUILD_TIME) { b.wt = 0; b.used++; R.syncBuilding({ ...b, prog: progOf(b) }); if (b.used >= total(BDEF[b.type])) finishBuilding(b, p); } }
  else p.work = false;
}
function finishBuilding(b, p) {
  setTimeout(save, 50);
  b.done = true; b.builder = null; b.got = {}; R.syncBuilding({ ...b, prog: 1 }); freeSettler(p);
  const d = BDEF[b.type]; if (d.terr) calcTerritory(); snd("buy"); toast(d.ic + " " + d.n + " ist fertig!", 2);
}

// ================== Arbeiter ==================
const outCap = 6;
function nearestIn(list, x, z, r, ok) { let best = null, bd = r; for (const o of list) { if (!ok(o)) continue; const d = dist(o.x, o.z, x, z); if (d < bd) { bd = d; best = o; } } return best; }
function updateWorker(p, dt) {
  const b = byUid(p.task.b); if (!b) return freeSettler(p); const d = BDEF[b.type], [dx, dz] = bDoor(b), [cx, cz] = bCenter(b), spd = speedMul();
  if (b.st === "go") { p.hide = false; p.goal = null; if (walk(p, dx, dz, dt, 40)) b.st = "home"; return; }
  // Verarbeiter: arbeitet an der Tür
  if (d.in) {
    p.x = dx; p.z = dz - 2; p.a = 0; p.sp = 0;
    if (b.st !== "work") { const ok = b.out < outCap && Object.keys(d.in).every(g => g === "food" ? FOOD.some(f => (b.inp[f] || 0) >= 1) : (b.inp[g] || 0) >= d.in[g]); p.work = false; if (ok) { for (const g in d.in) { if (g === "food") { const f = FOOD.find(f => (b.inp[f] || 0) >= 1); b.inp[f]--; } else b.inp[g] -= d.in[g]; } b.st = "work"; b.wt = 0; } }
    else { p.work = true; b.wt += dt * spd; if (b.wt >= d.t) { b.st = "home"; b.out++; S.made[d.out] = (S.made[d.out] || 0) + 1; if (d.out === "gold") snd("coin"); } }
    return;
  }
  // Sammler: Ziel suchen, hingehen, arbeiten, zurückbringen
  if (b.st === "home") { p.hide = true; p.x = dx; p.z = dz; b.wt += dt * spd; if (b.wt >= d.t * .45 && b.out < outCap) { b.wt = 0; const tg = findTarget(b, d, cx, cz); if (tg) { b.target = tg; b.st = "hin"; p.hide = false; } } return; }
  if (b.st === "hin") { const tg = b.target; if (walk(p, tg.x + (tg.ox || 0), tg.z + (tg.oz || 0), dt, 38)) { b.st = "act"; b.wt = 0; } return; }
  if (b.st === "act") { const tg = b.target; p.work = true; p.a = Math.atan2(tg.x - p.x, tg.z - p.z) + Math.PI; b.wt += dt * spd; if (Math.random() < dt * 1.5) maybeSnd(b.type === "holzf" ? "chop" : "crunch", p.x, p.z);
    if (b.wt >= (tg.dur || 3.5)) { p.work = false; b.wt = 0; const got = finishTarget(b, d, tg); p.carry = got; b.st = "zurueck"; } return; }
  if (b.st === "zurueck") { if (walk(p, dx, dz, dt, 36)) { if (p.carry) { b.out++; S.made[p.carry] = (S.made[p.carry] || 0) + 1; } p.carry = null; b.st = "home"; } }
}
function findTarget(b, d, cx, cz) {
  const R2 = d.area * T;
  if (b.type === "holzf") { const t = nearestIn(trees, cx, cz, R2, t => t.alive && t.g >= 1 && !t.claim); if (t) { t.claim = b.uid; return { kind: "tree", o: t, x: t.x, z: t.z, ox: 6, oz: 6, dur: 4 }; } return null; }
  if (b.type === "stein") { const r = nearestIn(rocks, cx, cz, R2, r => r.n > 0 && !r.claim); if (r) { r.claim = b.uid; return { kind: "rock", o: r, x: r.x, z: r.z, ox: 9, oz: 9, dur: 5 }; } return null; }
  if (b.type === "fischer") { for (let k = 0; k < 40; k++) { const x = b.tx + Math.floor(rnd(-d.area, d.area)), y = b.ty + Math.floor(rnd(-d.area, d.area)); if (tileType(x, y) === WATER) { for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (tileType(x + ax, y + ay) === GRASS) return { kind: "fish", x: (x + ax + .5) * T, z: (y + ay + .5) * T, dur: 6 }; } } return null; }
  if (b.type === "jaeger") { const t = nearestIn(trees, cx + rnd(-80, 80), cz + rnd(-80, 80), R2 * 1.3, t => t.alive && t.g > .6); return t ? { kind: "hunt", x: t.x + 10, z: t.z + 10, dur: 5 } : null; }
  if (b.type === "foerster") { for (let k = 0; k < 30; k++) { const x = b.tx + Math.floor(rnd(-d.area, d.area + 2)), y = b.ty + Math.floor(rnd(-d.area, d.area + 2)), i = tIdx(x, y); if (inMap(x, y) && map.type[i] === GRASS && !occ[i] && !treeAt.has(i) && !rockAt.has(i) && !fieldAt.has(i) && !nearBuilding(x, y)) return { kind: "plant", tx: x, ty: y, x: (x + .5) * T, z: (y + .5) * T, ox: 5, dur: 3 }; } return null; }
  if (b.type === "hof") { const mine = fields.filter(f => f.farm === b.uid); const ripe = mine.find(f => f.g >= 1); if (ripe) return { kind: "harvest", o: ripe, x: (ripe.tx + .5) * T, z: (ripe.ty + .5) * T, dur: 4 };
    if (mine.length < 6) for (let k = 0; k < 30; k++) { const x = b.tx + Math.floor(rnd(-d.area, d.area + 2)), y = b.ty + Math.floor(rnd(-d.area, d.area + 2)), i = tIdx(x, y); if (inMap(x, y) && owned[i] && map.type[i] === GRASS && !occ[i] && !treeAt.has(i) && !rockAt.has(i) && !fieldAt.has(i)) return { kind: "sow", tx: x, ty: y, x: (x + .5) * T, z: (y + .5) * T, dur: 3 }; }
    return null; }
  return null;
}
function nearBuilding(x, y) { for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (inMap(xx, yy) && occ[tIdx(xx, yy)]) return true; return false; }
function finishTarget(b, d, tg) {
  if (tg.kind === "tree") { const t = tg.o; t.claim = 0; if (!t.alive) return null; t.alive = false; trees = trees.filter(o => o !== t); reindex(); R.fellTree(t, Math.random() * 6.28); R.setTrees(trees); maybeSnd("fall", t.x, t.z); return "stamm"; }
  if (tg.kind === "rock") { const r = tg.o; r.claim = 0; if (r.n <= 0) return null; r.n--; if (r.n <= 0) { rocks = rocks.filter(o => o !== r); reindex(); } R.setRocks(rocks); return "stein"; }
  if (tg.kind === "fish") return Math.random() < (seasonIdx() === 3 ? .35 : .85) ? "fisch" : null;
  if (tg.kind === "hunt") return Math.random() < .7 ? "fleisch" : null;
  if (tg.kind === "plant") { const i = tIdx(tg.tx, tg.ty); if (!treeAt.has(i) && !occ[i]) { trees.push({ x: tg.x, z: tg.z, tx: tg.tx, ty: tg.ty, g: .05, k: Math.random() < .65 ? 0 : 1, sc: .8 + Math.random() * .4, rot: Math.random() * 6.28, alive: true }); reindex(); R.setTrees(trees); } return null; }
  if (tg.kind === "sow") { const i = tIdx(tg.tx, tg.ty); if (!fieldAt.has(i) && !occ[i]) { fields.push({ tx: tg.tx, ty: tg.ty, g: .02, farm: b.uid }); reindex(); R.setFields(fields); } return null; }
  if (tg.kind === "harvest") { tg.o.g = .02; R.setFields(fields); return "weizen"; }
  return null;
}
function maybeSnd(type, x, z) { const p = R.project(x, z, 5); if (p.vis) snd(type); }

// ================== Bevölkerung & Essen ==================
let eatT = 0, growT = 0;
function updatePeople(dt) {
  eatT += dt * (S.speed || 1); growT += dt * (S.speed || 1);
  if (eatT >= 60) { eatT = 0; let need = Math.ceil(S.pop / 10); for (const f of ["fisch", "fleisch", "brot"]) { const n = Math.min(need, freeStock(f)); addStock(f, -n); need -= n; } const was = S.hungry; S.hungry = need > 0; if (S.hungry && !was) { toast("🍽️ Deine Siedler hungern!<br>Sie arbeiten nur halb so schnell. Baue Fischer, Jäger oder eine Bäckerei.", 4); say("Die Leute haben Hunger! Wir brauchen Fisch, Wild oder Brot."); } }
  if (growT >= (happy() ? 12 : 16)) { growT = 0; if (S.pop < capacity() && !S.hungry) { const f = pickFood(); if (f) { addStock(f, -1); S.pop++; const homes = B.filter(b => b.done && BDEF[b.type].house); const h = homes[Math.floor(Math.random() * homes.length)]; const [x, z] = h ? bDoor(h) : [WORLD / 2, WORLD / 2]; spawnSettler(x, z); } } }
  while (P.length > S.pop) { const p = P.find(o => o.job === "idle") || P[P.length - 1]; P.splice(P.indexOf(p), 1); }
}
// Wachstum von Bäumen und Feldern
let growAcc = 0;
function updateGrowth(dt) {
  growAcc += dt * (S.speed || 1); if (growAcc < 1) return; const k = growAcc; growAcc = 0; let tr = false, fl = false;
  const win = seasonIdx() === 3; for (const t of trees) if (t.g < 1 && !win) { t.g = Math.min(1, t.g + k / 140); tr = true; }
  if (!win) for (const f of fields) if (f.g < 1) { f.g = Math.min(1, f.g + k / 75); fl = true; }
  for (let i = 0; i < wear.length; i++) if (wear[i] > 0) wear[i] = Math.max(0, wear[i] - k * .02);
  if (tr) R.drawTrees(); if (fl) R.setFields(fields);
}

// ================== Aufträge (Förster Hansen) ==================
function missionDone(m) {
  if (m.k === "has") return doneB(m.b).length >= m.n; if (m.k === "pop") return S.pop >= m.n; if (m.k === "chain") return m.list.every(t => doneB(t).length > 0);
  if (m.k === "stock") return stock(m.g) >= m.n; if (m.k === "soldiers") return P.filter(p => p.job === "soldier").length >= m.n; if (m.k === "beat") return (S.beat || 0) >= m.n; if (m.k === "made") return (S.made[m.g] || 0) >= m.n; return false;
}
function checkMission() {
  if (!S.goalDone && S.pop >= MAPD.goal) { S.goalDone = true; const i = MAP_ORDER.indexOf(S.mapKind); if (i + 1 > camp.unlocked - 1 && i + 1 < MAP_ORDER.length) { camp.unlocked = i + 2; localStorage.setItem(CAMP_KEY, JSON.stringify(camp)); } const nx = MAPS[MAP_ORDER[i + 1]]; captain("Großartig! " + MAPD.n + " hat " + MAPD.goal + " Siedler – Kartenziel erreicht!" + (nx ? " Eine neue Karte ist frei: " + nx.ic + " " + nx.n + ". Du findest sie unter ☰ Mehr → Neue Karte. Du kannst aber auch hier weiterbauen." : " Du hast alle Karten geschafft!")); snd("quest"); }
  const m = MISSIONS[S.mission]; if (!m || !missionDone(m)) return;
  for (const g in m.r) addStock(g, m.r[g]); const rw = Object.entries(m.r).map(([g, n]) => n + " " + GOODS[g].ic).join(" · ");
  S.mission++; setTimeout(save, 50); snd("quest"); vib([30, 50, 30]); const nx = MISSIONS[S.mission];
  captain("Sehr gut gemacht! Hier hast du " + rw + ". " + (nx ? "Nächster Auftrag: " + nx.t : "Du hast alle Aufträge geschafft – baue deine Stadt weiter aus!"));
  save();
}
function captain(text) { $("capTxt").innerHTML = text; $("captain").classList.add("on"); say(text.replace(/<[^>]+>/g, "").replace(/[🪵🪚🪨🐟🌾🥡🍞🍖⚫⛏️🔨🪑🪙·]/gu, ""), true); }
$("capOk").onclick = () => $("captain").classList.remove("on");

// ================== Jahreszeiten & Wetter ==================
const seasonIdx = () => { const k = Math.floor(S.time / SEASON_LEN) % 4; return MAPD.winter ? [3, 0, 3, 3][k] : k; };
let lastSeason = -1, rain = 0, rainT = 120 + Math.random() * 200, flash = 0;
function updateWeather(dt) {
  const s = seasonIdx(); if (s !== lastSeason) { if (lastSeason >= 0) { toast(SEASONS[s][0] + " Es wird " + SEASONS[s][1] + "!" + (s === 3 ? "<br>Felder und Bäume ruhen, der See friert zu – Fischer fangen wenig." : ""), 3.5); say(["Der Frühling ist da!", "Sommer! Jetzt wächst alles.", "Herbst. Das Laub färbt sich.", "Winter! Sorgt für genug Vorräte."][s]); } lastSeason = s; R.setSeason(s); }
  if (rain > 0) { rain -= dt; if (rain > 0 && s !== 3 && Math.random() < dt * .08) { flash = 1; setTimeout(() => snd("break"), 400 + Math.random() * 900); } }
  else { rainT -= dt; if (rainT <= 0) { rainT = 180 + Math.random() * 240; rain = 40 + Math.random() * 50; } }
  flash = Math.max(0, flash - dt * 4);
}
// ================== Pferdekarren ==================
let C = [], cid = 1;
function updateCarts(dt) {
  const want = B.filter(b => b.done && BDEF[b.type].carts).reduce((a, b) => a + BDEF[b.type].carts, 0);
  while (C.length < want) { const h = B.find(b => b.done && BDEF[b.type].carts); const [x, z] = bDoor(h); C.push({ id: cid++, x, z, a: 0, sp: 0, st: "idle", home: h.uid, load: 0 }); }
  while (C.length > want) { const c = C.pop(); if (c.load) addStock(c.g, c.load); }
  for (const c of C) {
    if (c.st === "idle") { c.sp = 0; const h = byUid(c.home); if (h) { const [x, z] = bDoor(h); walk(c, x + 8, z + 10, dt, 50); }
      for (const b of B) { if (!b.done || BDEF[b.type].store || !BDEF[b.type].out || b.out - b.outRes < 3) continue; const [x, z] = bDoor(b), st = nearestStorage(x, z); if (!st || dist(x, z, ...bDoor(st)) < 200) continue; const n = Math.min(4, b.out - b.outRes); b.outRes += n; c.st = "hin"; c.from = b.uid; c.to = st.uid; c.n = n; c.g = BDEF[b.type].out; break; } }
    else if (c.st === "hin") { const f = byUid(c.from); if (!f) { c.st = "idle"; continue; } if (walk(c, ...bDoor(f), dt, 55)) { f.out = Math.max(0, f.out - c.n); f.outRes = Math.max(0, f.outRes - c.n); c.load = c.n; c.st = "weg"; } }
    else if (c.st === "weg") { const t = byUid(c.to) || nearestStorage(c.x, c.z); if (!t) continue; if (walk(c, ...bDoor(t), dt, 55)) { addStock(c.g, c.load); c.load = 0; c.st = "idle"; } }
  }
}
// ================== Militär: Raubritter, Soldaten, Kämpfe ==================
let E = null, foes = [], fid = 500000, raidT = 0;
function setupEnemy() {
  if (!S.enemy) { // Burg so weit wie möglich vom Kontor entfernt auf freiem Gras
    let best = null, bd = 0; for (let y = 4; y < N - 7; y += 2) for (let x = 4; x < N - 7; x += 2) { let ok = true; for (let yy = y; yy < y + 3 && ok; yy++) for (let xx = x; xx < x + 3; xx++) if (tileType(xx, yy) !== GRASS) { ok = false; break; } if (!ok) continue; let tc = 0; for (let yy = y - 2; yy < y + 5; yy++) for (let xx = x - 2; xx < x + 5; xx++) if (treeAt.has(tIdx(xx, yy))) tc++; const d = Math.hypot(x - HQ_TILE[0], y - HQ_TILE[1]) - tc * 1.5 - (x < 6 || y < 6 || x > N - 9 || y > N - 9 ? 15 : 0); if (d > bd) { bd = d; best = [x, y]; } }
    S.enemy = { tx: best[0], ty: best[1], lvl: 1, alive: true, garrison: 4, beaten: 0 };
  }
  E = S.enemy; drawEnemy();
}
function drawEnemy() {
  R.removeBuilding(999999); if (!E.alive) { R.setEnemyBorder([]); return; }
  R.syncBuilding({ uid: 999999, type: "burg", tx: E.tx, ty: E.ty, done: true, prog: 1 });
  const n0 = trees.length; trees = trees.filter(t => !(t.tx >= E.tx - 3 && t.tx < E.tx + 6 && t.ty >= E.ty - 3 && t.ty < E.ty + 7)); rocks = rocks.filter(r => !(r.tx >= E.tx - 2 && r.tx < E.tx + 5 && r.ty >= E.ty - 2 && r.ty < E.ty + 6)); if (trees.length !== n0) { reindex(); R.setTrees(trees); R.setRocks(rocks); }
  const cells = [], r = 8, cx = E.tx + 1.5, cy = E.ty + 1.5; for (let a = 0; a < 6.283; a += .12) cells.push([(cx + Math.cos(a) * r) * T, (cy + Math.sin(a) * r) * T]); R.setEnemyBorder(cells);
}
const burgPos = () => [(E.tx + 1.5) * T, (E.ty + 3.4) * T];
function trainSoldier(b) {
  const f = pickFood(); if (stock("werkzeug") < 1 || !f || FOOD.reduce((a, g) => a + stock(g), 0) < 2) return toast("⛔ Du brauchst 1 🔨 und 2 Essen", 1.8);
  const p = P.find(o => o.job === "idle"); if (!p) return toast("⛔ Kein freier Siedler", 1.8);
  addStock("werkzeug", -1); addStock(f, -1); const f2 = pickFood(); if (f2) addStock(f2, -1);
  p.job = "soldier"; p.hp = 10; p.outfit = "blau"; p.home = b.uid; S.soldiers = (S.soldiers || 0) + 1; snd("buy"); toast("⚔️ Ein Soldat ist bereit!", 1.5);
}
function attack() { const sol = P.filter(p => p.job === "soldier"); if (!sol.length) return toast("⛔ Keine Soldaten", 1.5); sol.forEach(p => p.order = "attack"); toast("⚔️ " + sol.length + " Soldaten ziehen zur Raubritter-Burg!", 2.5); say("Zum Angriff!"); }
function spawnFoes(n, raid) { const [x, z] = burgPos(); for (let i = 0; i < n; i++) foes.push({ id: fid++, x: x + rnd(-20, 20), z: z + rnd(-5, 25), a: 0, sp: 0, hp: 8 + E.lvl * 2, raid, tgt: null }); }
function fight(a, b, dt, dmg) { b.hp -= dmg * dt; a.work = true; a.a = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI; if (Math.random() < dt * 1.5) maybeSnd("swing", a.x, a.z); }
function updateMilitary(dt) {
  if (!E) return;
  // Raubritter-Überfälle ab 15 Siedlern
  if (E.alive && S.pop >= 15) { raidT += dt; if (raidT > Math.max(150, 330 - E.lvl * 30)) { raidT = 0; const n = 2 + E.lvl + Math.floor(S.pop / 25); spawnFoes(n, true); toast("🏴 Die Raubritter greifen an! (" + n + ")", 3); say("Achtung! Die Raubritter kommen!"); vib([60, 40, 60]); } }
  // Gegner bewegen: Überfall auf das nächste Gebäude
  for (const f of foes) {
    f.work = false; const mySol = P.filter(p => p.job === "soldier"); let enemy = null, ed = 70; for (const p of mySol) { const d = dist(f.x, f.z, p.x, p.z); if (d < ed) { ed = d; enemy = p; } }
    if (enemy) { if (ed > 11) walk(f, enemy.x, enemy.z, dt, 36); else fight(f, enemy, dt, 1.6 + E.lvl * .2); continue; }
    if (f.raid) { if (!f.tgt || !B.includes(f.tgt)) { let bb = null, bd2 = 1e9; for (const b of B) { const [x, z] = bCenter(b), d = dist(f.x, f.z, x, z); if (d < bd2) { bd2 = d; bb = b; } } f.tgt = bb; }
      if (!f.tgt) continue; const [x, z] = bDoor(f.tgt); if (walk(f, x, z, dt, 34)) { f.work = true; f.tgt.dmg = (f.tgt.dmg || 0) + dt; if (f.tgt.dmg > 25) { const b = f.tgt; toast("🔥 " + BDEF[b.type].n + " wurde von Raubrittern zerstört!", 3); if (b.type === "hq") { b.dmg = 0; addStock("brett", -Math.floor(stock("brett") / 3)); addStock("stein", -Math.floor(stock("stein") / 3)); toast("💰 Die Raubritter plündern ein Drittel deiner Bretter und Steine!", 3); f.hp = 0; } else forceRemove(b); } } }
    else { const [x, z] = burgPos(); walk(f, x, z, dt, 30); }
  }
  // eigene Soldaten: verteidigen, angreifen, sonst Wache am Kontor
  for (const p of P) { if (p.job !== "soldier") continue; p.work = false; let foe = null, fd = p.order === "attack" ? 90 : 220; for (const f of foes) { const d = dist(p.x, p.z, f.x, f.z); if (d < fd && (p.order === "attack" || owned[tIdx(Math.floor(f.x / T), Math.floor(f.z / T))] || d < 60)) { fd = d; foe = f; } }
    if (foe) { if (fd > 11) walk(p, foe.x, foe.z, dt, 40); else fight(p, foe, dt, 2.2 + (happy() ? .4 : 0)); continue; }
    if (p.order === "attack" && E.alive) { const [x, z] = burgPos(); if (walk(p, x, z, dt, 38)) { // an der Burg: Besatzung kommt heraus
        if (E.garrison > 0) { spawnFoes(Math.min(E.garrison, 3), false); E.garrison -= Math.min(E.garrison, 3); } else if (!foes.length) beatEnemy(); } continue; }
    const k = B.find(b => b.uid === p.home) || B.find(b => b.type === "kaserne" && b.done) || B.find(b => b.type === "hq"); if (k) { const [x, z] = bDoor(k); walk(p, x + ((p.id * 31) % 50) - 25, z + 12 + ((p.id * 17) % 16), dt, 30); }
  }
  // Gefallene
  for (const f of foes) if (f.hp <= 0) { f.dead = true; S.made.sieg = (S.made.sieg || 0) + 1; }
  foes = foes.filter(f => !f.dead);
  for (const p of P.filter(o => o.job === "soldier" && o.hp <= 0)) { P.splice(P.indexOf(p), 1); S.pop--; S.soldiers = Math.max(0, (S.soldiers || 0) - 1); toast("🪦 Ein Soldat ist gefallen", 1.5); }
  if (E.alive && !foes.length && !P.some(p => p.order === "attack")) E.garrison = Math.min(4 + E.lvl * 2, E.garrison + dt * .02);
}
function beatEnemy() {
  E.alive = false; E.beaten++; S.beat = (S.beat || 0) + 1; addStock("gold", 20 + E.lvl * 10); addStock("werkzeug", 5); P.forEach(p => { if (p.job === "soldier") p.order = null; });
  snd("quest"); vib([50, 40, 50, 40, 120]); captain("Sieg! Die Raubritter sind vertrieben. Ihr Schatz gehört dir: " + (20 + E.lvl * 10) + " 🪙 und 5 🔨. Aber Vorsicht – irgendwann kommen sie stärker zurück.");
  drawEnemy(); setTimeout(() => { E.alive = true; E.lvl++; E.garrison = 4 + E.lvl * 2; drawEnemy(); toast("🏴 Die Raubritter haben ihre Burg wieder aufgebaut – stärker als zuvor!", 3); }, 600000 / Math.max(1, S.speed || 1));
}
function forceRemove(b) { for (const p of P) if (p.task && (p.task.b === b.uid || p.task.to === b.uid || p.task.from === b.uid)) freeSettler(p); fields = fields.filter(f => f.farm !== b.uid); R.setFields(fields); B = B.filter(o => o !== b); reindex(); R.removeBuilding(b.uid); if (BDEF[b.type].terr) calcTerritory(); if (sel === b) select(null); }
// ================== Platzieren & Auswählen ==================
let placing = null, sel = null;
function startPlace(type) {
  closeSheet(); if (type === "road") { placing = { type: "road" }; $("placeBar").classList.add("on"); $("placeName").textContent = "🛣️ Straßen bauen"; $("placeHint").textContent = "Tippe Felder an: Straße bauen (1 🪨) oder wieder entfernen. Träger laufen darauf 60 % schneller."; $("placeOk").textContent = "✔ Fertig"; select(null); return; }
  $("placeOk").textContent = "🏗️ Bauen"; const c = R.camState(), [tx, ty] = [Math.floor(c.x / T), Math.floor(c.z / T)]; placing = { type, tx, ty };
  $("placeBar").classList.add("on"); $("placeName").textContent = BDEF[type].ic + " " + BDEF[type].n; updatePlace(); select(null);
}
function updatePlace() { if (!placing || placing.type === "road") return; const err = canPlace(placing.type, placing.tx, placing.ty); placing.err = err; R.showGhost(placing.type, placing.tx, placing.ty, !err); $("placeHint").textContent = err ? "⛔ " + err : "✔ Passt – tippe auf „Bauen“"; const d = BDEF[placing.type]; R.showArea(...(() => { const s = d.size; return [(placing.tx + s / 2) * T, (placing.ty + s / 2) * T]; })(), d.area ? d.area * T : 0); }
function endPlace(ok) {
  if (!placing) return;
  if (placing.type === "road") { placing = null; $("placeBar").classList.remove("on"); save(); return; }
  if (ok) { if (placing.err) { toast("⛔ " + placing.err, 1.8); return; } const b = newBuilding(placing.type, placing.tx, placing.ty, false); R.syncBuilding({ ...b, prog: 0 }); snd("buy"); vib(25); if (!S.helpSeen) { S.helpSeen = true; toast("🏗️ Ein Baumeister kommt, die Träger bringen Bretter und Steine.", 3.5); } }
  placing = null; R.showGhost(null); R.showArea(0, 0, 0); $("placeBar").classList.remove("on"); save();
}
$("placeOk").onclick = () => endPlace(true); $("placeNo").onclick = () => endPlace(false);
function select(b) { sel = b; R.select(b); if (b && BDEF[b.type].area) { const [x, z] = bCenter(b); R.showArea(x, z, BDEF[b.type].area * T); } else if (!placing) R.showArea(0, 0, 0); renderInfo(); }
function statusOf(b) {
  const d = BDEF[b.type];
  if (!b.done) { const need = needsOf(b), missing = Object.keys(d.cost).filter(g => (b.got[g] || 0) + (b.inc[g] || 0) < d.cost[g] && freeStock(g) <= 0); return { ic: "🏗️", t: "Baustelle " + Math.round(progOf(b) * 100) + " %" + (!b.builder ? " · wartet auf Baumeister" : "") + (missing.length ? " · fehlt: " + missing.map(g => GOODS[g].ic).join(" ") : "") }; }
  if (d.worker && !b.worker) return { ic: "❗", t: !b.staffed && stock("werkzeug") < 1 ? "Kein Werkzeug für einen neuen Arbeiter" : "Wartet auf einen freien Siedler" };
  if (b.out >= outCap) return { ic: "📦", t: "Lager voll – Träger holen die Ware ab" };
  if (d.in && b.st !== "work") return { ic: "💤", t: "Wartet auf " + Object.keys(d.in).map(g => g === "food" ? "Essen" : GOODS[g].n).join(" + ") };
  if (b.type === "holzf" && b.st === "home" && !trees.some(t => t.alive && t.g >= 1 && dist(t.x, t.z, ...bCenter(b)) < d.area * T)) return { ic: "🌲", t: "Keine ausgewachsenen Bäume in der Nähe" };
  if (b.type === "stein" && !rocks.some(r => r.n > 0 && dist(r.x, r.z, ...bCenter(b)) < d.area * T)) return { ic: "🪨", t: "Keine Felsen mehr in der Nähe – abreißen und neu bauen" };
  return { ic: "✅", t: d.out ? "Arbeitet · " + GOODS[d.out].ic + " " + GOODS[d.out].n : "In Betrieb" };
}
function renderInfo() {
  const el = $("info"); if (!sel || !B.includes(sel)) { el.classList.remove("on"); return; } const b = sel, d = BDEF[b.type], s = statusOf(b);
  const io = d.in ? Object.keys(d.in).map(g => g === "food" ? "🍽️ " + FOOD.reduce((a, f) => a + (b.inp[f] || 0), 0) : GOODS[g].ic + " " + (b.inp[g] || 0)).join(" ") + " → " : "";
  el.innerHTML = `<div class="ih"><b>${d.ic} ${d.n}</b><button id="infoX">✕</button></div><div class="is">${s.ic} ${s.t}</div><small>${d.desc}</small>${d.out ? `<div class="is">${io}${GOODS[d.out].ic} ${b.out} / ${outCap}</div>` : ""}${b.type === "kaserne" && b.done ? `<div class="is">⚔️ ${P.filter(p => p.job === "soldier").length} Soldaten · 🏴 Raubritter Stufe ${E.lvl}${E.alive ? " · Besatzung " + Math.ceil(E.garrison) : " · vertrieben"}</div><div style="display:flex;gap:6px"><button class="buy" id="infoTrain">🪖 Soldat ausbilden<br><small>1🔨 + 2🍽️</small></button><button class="buy red" id="infoAtk" ${E.alive ? "" : "disabled"}>⚔️ Angreifen</button></div>` : ""}${b.type !== "hq" ? `<button class="buy red" id="infoDel">🧨 Abreißen</button>` : ""}`;
  el.classList.add("on"); $("infoX").onclick = () => select(null); if ($("infoDel")) $("infoDel").onclick = () => demolish(b); if ($("infoTrain")) $("infoTrain").onclick = () => { trainSoldier(b); renderInfo(); }; if ($("infoAtk")) $("infoAtk").onclick = () => attack();
}
function demolish(b) {
  if (!confirm(BDEF[b.type].n + " wirklich abreißen? Du bekommst die Hälfte der Baustoffe zurück.")) return;
  const d = BDEF[b.type]; let back = Math.floor((b.used || 0) / 2); for (const g in d.cost) { const n = Math.min(back, d.cost[g]); addStock(g, Math.floor(n)); back -= n; } for (const g in b.got) addStock(g, b.got[g]);
  for (const p of P) if (p.task && (p.task.b === b.uid || p.task.to === b.uid || p.task.from === b.uid)) { if (p.carry) addStock(p.carry, 1); freeSettler(p); }
  fields = fields.filter(f => f.farm !== b.uid); R.setFields(fields); B = B.filter(o => o !== b); reindex(); R.removeBuilding(b.uid); if (d.terr) calcTerritory(); select(null); snd("break"); save();
}

// ================== Menüs ==================
let openPanel = null;
function sheet(html, name) { $("panel").innerHTML = html; $("sheet").classList.add("on"); openPanel = name; }
function closeSheet() { $("sheet").classList.remove("on"); openPanel = null; }
window.closeTopSheet = () => { if (placing) { endPlace(false); return true; } if (openPanel) { closeSheet(); return true; } if (sel) { select(null); return true; } if ($("captain").classList.contains("on")) { $("captain").classList.remove("on"); return true; } return false; };
const head = (t, back) => `<h2>${back ? `<button data-act="more">‹</button>` : ""}<span style="flex:1;margin-left:${back ? 8 : 0}px">${t}</span><button data-act="close">✕</button></h2>`;
const costTxt = c => Object.entries(c).map(([g, n]) => `<span class="${stock(g) >= n ? "" : "neg"}">${n}${GOODS[g].ic}</span>`).join(" ");
function showBuild() {
  let h = head("🏗️ Bauen") + `<div class="bgrid">`;
  for (const k of BUILD_ORDER) { if (k === "road") { h += `<button class="bcard" data-act="place" data-k="road"><span class="bi">🛣️</span><b>Straße</b><small>1🪨 je Feld</small></button>`; continue; } const d = BDEF[k], lock = d.unlock && S.pop < d.unlock; h += `<button class="bcard ${lock ? "lock" : ""}" data-act="place" data-k="${k}" ${lock ? "disabled" : ""}><span class="bi">${d.ic}</span><b>${d.n}</b><small>${lock ? "🔒 ab " + d.unlock + " Siedlern" : costTxt(d.cost)}</small></button>`; }
  sheet(h + `</div><small style="opacity:.7">Baustoffe musst du nicht sofort haben – die Träger bringen sie, sobald sie da sind.</small>`, "build");
}
function showStock() {
  const rows = Object.keys(GOODS).map(g => `<div class="srow"><span>${GOODS[g].ic} ${GOODS[g].n}</span><b>${fmt(stock(g))}</b><small>hergestellt: ${fmt(S.made[g] || 0)}</small></div>`).join("");
  const jobs = { idle: 0, carry: 0, build: 0, work: 0 }; P.forEach(p => jobs[p.job]++);
  sheet(head("📦 Lager & Siedler") + `<div class="card"><div class="ic">👥</div><div class="tx"><b>${S.pop} / ${capacity()} Siedler</b><br><small>👷 ${jobs.work} Arbeiter · 🏗️ ${jobs.build} Baumeister · 🎒 ${jobs.carry} Träger unterwegs · 💤 ${jobs.idle} frei${S.hungry ? "<br>🍽️ <b>Hunger!</b> Alle arbeiten halb so schnell." : ""}</small></div></div>` + rows, "stock");
}
function showMissions() {
  let h = head("📜 Aufträge");
  MISSIONS.forEach((m, i) => { const st = i < S.mission ? "✅" : i === S.mission ? "👉" : "🔒"; if (i > S.mission + 2) return; h += `<div class="card" style="${i < S.mission ? "opacity:.55" : ""}"><div class="ic">${st}</div><div class="tx">${m.t}<br><small>Belohnung: ${Object.entries(m.r).map(([g, n]) => n + " " + GOODS[g].ic).join(" · ")}</small></div></div>`; });
  sheet(h, "missions");
}
function showMore() {
  sheet(head("☰ Mehr") + `<div class="mgrid"><button data-act="help"><span>❓</span>Anleitung</button><button data-act="lb"><span>🏆</span>Rangliste</button><button data-act="settings"><span>⚙️</span>Einstellungen</button><button data-act="newgame"><span>🗺️</span>Karten</button>${IS_TEST ? `<button data-act="test" style="background:linear-gradient(#8e24aa,#4a148c)"><span>🧪</span>Test</button>` : ""}</div>`, "more");
}
function showHelp() {
  sheet(head("❓ Anleitung", 1) + [
    ["🏗️", "Bauen", "Wähle ein Gebäude, tippe auf einen grünen Platz in deinem Gebiet und dann auf „Bauen“. Ein Baumeister baut, Träger bringen die Baustoffe."],
    ["🎒", "Träger", "Alle freien Siedler sind Träger. Sie bringen Waren vom Erzeuger zum Verarbeiter oder ins Lager. Mehr Siedler = schnellere Wege."],
    ["🔨", "Werkzeug", "Jeder neue Arbeiter braucht ein Werkzeug. Später stellst du es selbst her: Köhlerei + Erzmine + Werkzeugschmiede."],
    ["🍽️", "Essen", "Siedler essen Fisch, Wild oder Brot. Satte Siedler bekommen Nachwuchs, wenn Wohnhäuser Platz haben. Bei Hunger arbeiten alle halb so schnell."],
    ["🗼", "Gebiet", "Die Grenzsteine zeigen dein Gebiet. Wachtürme vergrößern es."],
    ["✋", "Steuerung", "Ein Finger: Karte verschieben. Zwei Finger: zoomen und drehen. Antippen: Gebäude auswählen."]].map(([i, t, x]) => `<div class="card"><div class="ic">${i}</div><div class="tx"><b>${t}</b><br><small>${x}</small></div></div>`).join(""), "help");
}
function showSettings() {
  const b = (k, on) => `<button class="buy ${on ? "" : "red"}" data-act="set" data-k="${k}">${on ? "An" : "Aus"}</button>`, q = { ultra: "Ultra", hoch: "Hoch", mittel: "Mittel" };
  sheet(head("⚙️ Einstellungen", 1) + [["🔊", "Geräusche", b("sound", S.sound)], ["🎵", "Musik", b("music", S.music)], ["🗣️", "Sprache (Förster Hansen)", b("voice", S.voice)], ["📳", "Vibration", b("vib", S.vib)],
    ["🖥️", "Grafik", `<button class="buy blue" data-act="gfx">${q[S.gfx]}</button>`], ["🧱", "Texturen (nach Neustart)", `<button class="buy blue" data-act="tex">${TEXN[S.tex] || "Ultra 2K"}</button>`],
    ["💎", "4K-Zusatzpaket (134 MB) – " + (has4k() ? "installiert" : "nicht geladen") + "<br><small>4K Boden: gestochen scharfer Boden. 4K alles: auch Gebäude – nur für sehr starke Handys.</small>", has4k() ? `<button class="buy red" data-act="del4k">Löschen</button>` : `<button class="buy" data-act="get4k">Laden</button>`],
    ["💾", "Spielstand wird automatisch gespeichert<br><small>alle 10 Sekunden, nach jedem fertigen Gebäude und beim Schließen · zuletzt vor ${Math.max(0, Math.round((Date.now() - lastSaved) / 1000))} s</small>", `<button class="buy" data-act="savenow">Jetzt</button>`],
    ["ℹ️", "Version " + (AND && AND.version ? AND.version() : "Web"), AND && AND.checkUpdate ? `<button class="buy blue" data-act="upd">Update?</button>` : ""]].map(([i, t, x]) => `<div class="card"><div class="ic">${i}</div><div class="tx"><b>${t}</b></div>${x}</div>`).join(""), "settings");
}
const TEXN = { "1k": "Standard 1K", "2k": "Ultra 2K", "4kb": "4K Boden", "4ka": "4K alles" };
const has4k = () => !AND || !AND.pakVersionOf ? true : !!AND.pakVersionOf("pak4k");
async function get4k() {
  if (!AND || !AND.pakDownloadTo) return toast("Nur in der App möglich", 2);
  let v = ""; try { v = (await (await fetch("pakver4k.txt")).text()).trim(); } catch (e) {} if (!v) return toast("4K-Paket nicht gefunden", 2);
  const card = e => { const el = document.querySelector('[data-act="get4k"]'); if (el) el.outerHTML = `<span id="dl4k" style="font-weight:800">${e}</span>`; else if ($("dl4k")) $("dl4k").textContent = e; };
  card("Verbinde …");
  window.onPak = (p, st, done, tot) => { if (st === "fehler") { card("❌ Abbruch – nochmal tippen"); return; } if (st === "fertig") { S.tex = "4kb"; save(); toast("💎 4K-Paket installiert! Wirkt nach dem nächsten Start.", 3); if (openPanel === "settings") showSettings(); return; } card(st === "laden" ? Math.round(done / 1048576) + " / " + Math.round(tot / 1048576) + " MB" : "Entpacken …"); };
  AND.pakDownloadTo("https://github.com/robertpahl1987-creator/eisbrecher/releases/download/daten/waldbaron-pak4k-" + v + ".zip", v, "pak4k");
}
function showMaps() {
  sheet(head("🗺️ Karten & Kampagne", 1) + `<div class="card"><div class="ic">${MAPD.ic}</div><div class="tx"><b>Jetzt: ${MAPD.n}</b><br><small>Ziel: ${MAPD.goal} Siedler ${S.goalDone ? "✅" : "(" + S.pop + ")"}</small></div></div>` + MAP_ORDER.map((k, i) => { const m = MAPS[k], open = i < camp.unlocked; return `<div class="card" style="${open ? "" : "opacity:.5"}"><div class="ic">${m.ic}</div><div class="tx"><b>${i + 1}. ${m.n}</b><br><small>${m.d}<br>Ziel: ${m.goal} Siedler</small></div><button class="buy" data-act="map" data-k="${k}" ${open ? "" : "disabled"}>${open ? "Spielen" : "🔒"}</button></div>`; }).join(""), "maps");
}
function showTest() {
  const t = (k, l) => `<button class="buy purple" style="margin:3px" data-act="tst" data-k="${k}">${l}</button>`;
  sheet(head("🧪 Test", 1) + `<div>${t("unl", "Alle Karten frei")}${t("res", "+100 von allem")}${t("pop", "+20 Siedler")}${t("houses", "Wohnraum +40")}${t("sp1", "Tempo 1×")}${t("sp5", "Tempo 5×")}${t("night", "Tageszeit +2 Min")}${t("mis", "Auftrag +1")}${t("fps", "FPS")}</div>`, "test");
}
function testAction(k) {
  if (k === "unl") { camp.unlocked = MAP_ORDER.length; localStorage.setItem(CAMP_KEY, JSON.stringify(camp)); }
  if (k === "res") for (const g in GOODS) addStock(g, 100); if (k === "pop") { S.pop += 20; const hq = B.find(b => b.type === "hq"); for (let i = 0; i < 20; i++) spawnSettler(...bDoor(hq)); }
  if (k === "houses") S.bonusHouse = (S.bonusHouse || 0) + 40; if (k === "sp1") S.speed = 1; if (k === "sp5") S.speed = 5; if (k === "night") S.dayOffset += 120; if (k === "mis") S.mission++; if (k === "fps") $("fps").style.display = $("fps").style.display === "block" ? "none" : "block";
  toast("🧪 erledigt", 1);
}
$("panel").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; initAudio(); const act = b.dataset.act, k = b.dataset.k;
  if (act === "close") return closeSheet(); if (act === "more") return showMore(); if (act === "place") return startPlace(k);
  if (act === "help") return showHelp(); if (act === "lb") return showLb(); if (act === "settings") return showSettings(); if (act === "test") return showTest(); if (act === "tst") return testAction(k);
  if (act === "set") { S[k] = !S[k]; setOpts({ sound: S.sound, music: S.music }); save(); return showSettings(); }
  if (act === "gfx") { S.gfx = { ultra: "hoch", hoch: "mittel", mittel: "ultra" }[S.gfx]; R.setQuality(S.gfx); save(); return showSettings(); }
  if (act === "tex") { const o = has4k() ? ["1k", "2k", "4kb", "4ka"] : ["1k", "2k"]; S.tex = o[(o.indexOf(S.tex) + 1) % o.length]; save(); toast("🧱 " + TEXN[S.tex] + " – wirkt nach dem nächsten Start", 2.5); return showSettings(); }
  if (act === "get4k") return get4k();
  if (act === "del4k") { if (AND && AND.pakDelete) AND.pakDelete("pak4k"); if (S.tex.startsWith("4k")) S.tex = "2k"; save(); return showSettings(); }
  if (act === "upd") return AND.checkUpdate();
  if (act === "savenow") { save(); toast("💾 Gespeichert", 1.2); return showSettings(); }
  if (act === "newgame") return showMaps();
  if (act === "map") { if (!confirm("Neue Karte „" + MAPS[k].n + "“ beginnen? Dein jetziger Spielstand geht verloren.")) return; const keep = { sound: S.sound, music: S.music, voice: S.voice, vib: S.vib, gfx: S.gfx, tex: S.tex, lbName: S.lbName, lbId: S.lbId, lbSecret: S.lbSecret, introSeen: true }; localStorage.setItem(SAVE_KEY, JSON.stringify({ ...keep, mapKind: k })); location.reload(); return; }
  if (act === "lbsave") { const n = ($("lbName").value || "").trim().slice(0, 16); if (n.length >= 2) { S.lbName = n; save(); showLb(); } return; }
});
$("sheet").addEventListener("pointerdown", e => { if (e.target.id === "sheet") closeSheet(); });
$("btnBuild").onclick = () => { initAudio(); showBuild(); }; $("btnStock").onclick = () => { initAudio(); showStock(); }; $("btnMis").onclick = () => { initAudio(); showMissions(); }; $("btnMore").onclick = () => { initAudio(); showMore(); };
$("hudRes").onclick = () => showStock(); $("mission").onclick = () => { const m = MISSIONS[S.mission]; if (m) captain(m.t); };
$("rotL").onclick = () => R.camRotate(-.5); $("rotR").onclick = () => R.camRotate(.5); $("zIn").onclick = () => R.camZoom(.8); $("zOut").onclick = () => R.camZoom(1.25);

// ================== Rangliste ==================
async function sb(fn, body) { const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
function ensureId() { if (!S.lbId) S.lbId = crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16)); if (!S.lbSecret) { let s = ""; for (let i = 0; i < 40; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]; S.lbSecret = s; } }
const score = () => S.pop * 100 + B.filter(b => b.done).length * 40 + (S.made.gold || 0) * 20 + S.mission * 150;
const rankIdx = () => { let i = 0; RANKS.forEach(([n], k) => { if (S.pop >= n) i = k; }); return i; };
async function showLb() {
  const form = `<div class="card" style="display:block"><b>Dein Name</b><br><input id="lbName" maxlength="16" value="${(S.lbName || "").replace(/"/g, "")}" placeholder="z. B. Siedler Robert"><button class="buy" style="width:100%;margin-top:8px" data-act="lbsave">Speichern</button></div>`;
  sheet(head("🏆 Rangliste", 1) + `<div class="card"><div class="ic">🏘️</div><div class="tx"><small>Punkte aus Siedlern, Gebäuden, Gold und Aufträgen. Deine Punkte: <b>${fmt(score())}</b></small></div></div>` + (S.lbName ? "" : form) + `<div id="lbList"><div class="card"><div class="tx">Lade …</div></div></div>`, "lb");
  try { if (!IS_TEST && S.lbName) { ensureId(); await sb("eb_submit", { p_id: S.lbId, p_secret: S.lbSecret, p_name: S.lbName, p_score: score(), p_zone: rankIdx() + 1 }); }
    const top = await sb("eb_top", { p_limit: 50 }); if (openPanel !== "lb") return; const me = (S.lbId || "").slice(0, 8);
    $("lbList").innerHTML = top.map((r, i) => `<div class="lb ${r.short_id === me ? "me" : ""}"><b>${i + 1}.</b><span>${r.name}</span><small>${RANKS[Math.min(RANKS.length - 1, (r.zone || 1) - 1)][1]}</small>&nbsp;<b style="width:auto">${fmt(r.score)}</b></div>`).join("") || `<div class="card"><div class="tx">Noch niemand drin – sei der Erste!</div></div>`;
  } catch (e) { if ($("lbList")) $("lbList").innerHTML = `<div class="card"><div class="tx">⚠️ Rangliste nicht erreichbar.</div></div>`; }
}

// ================== Eingabe: verschieben, zoomen, drehen, antippen ==================
let samplesLoading = false; const ov = $("ov"), pts = new Map(); let gesture = null, tapStart = null;
ov.addEventListener("pointerdown", e => { initAudio(); if (!samplesLoading) { samplesLoading = true; loadSamples(); } ov.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; if (pts.size === 2) { const [a, b] = [...pts.values()]; gesture = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; tapStart = null; } });
ov.addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId), nw = { x: e.clientX, y: e.clientY }; pts.set(e.pointerId, nw);
  if (pts.size === 1) { if (tapStart && Math.hypot(nw.x - tapStart.x, nw.y - tapStart.y) > 9) tapStart.moved = true; if (!tapStart || tapStart.moved) R.camPan(nw.x - old.x, nw.y - old.y); }
  else if (pts.size === 2 && gesture) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x); R.camZoom(gesture.d / Math.max(1, d)); R.camRotate(-(an - gesture.a)); gesture.d = d; gesture.a = an; }
});
const upPt = e => { pts.delete(e.pointerId); if (pts.size < 2) gesture = null; if (pts.size === 0 && tapStart && !tapStart.moved && performance.now() - tapStart.t < 500) tap(e.clientX, e.clientY); if (pts.size === 0) tapStart = null; };
ov.addEventListener("pointerup", upPt); ov.addEventListener("pointercancel", upPt);
ov.addEventListener("wheel", e => { R.camZoom(e.deltaY > 0 ? 1.12 : .89); e.preventDefault(); }, { passive: false });
function tap(x, y) {
  const g = R.pick(x, y); if (!g) return; const tx = Math.floor(g.x / T), ty = Math.floor(g.z / T);
  if (placing && placing.type === "road") { if (!inMap(tx, ty)) return; const i = tIdx(tx, ty); if (roads[i]) { roads[i] = 0; addStock("stein", 1); } else { if (!owned[i] || map.type[i] !== GRASS || occ[i] || treeAt.has(i) || rockAt.has(i) || fieldAt.has(i)) { toast("⛔ Hier geht keine Straße", 1.2); return; } if (stock("stein") < 1) { toast("⛔ Kein Stein mehr", 1.2); return; } addStock("stein", -1); roads[i] = 1; snd("crunch"); } drawRoads(roads, wear); return; }
  if (placing) { const s = BDEF[placing.type].size; placing.tx = tx - Math.floor((s - 1) / 2); placing.ty = ty - Math.floor((s - 1) / 2); updatePlace(); return; }
  const uid = inMap(tx, ty) ? occ[tIdx(tx, ty)] : 0; select(uid ? byUid(uid) : null);
}

// ================== HUD ==================
let hudKey = "";
function updateHud() {
  const food = FOOD.reduce((a, f) => a + stock(f), 0), r = RANKS[rankIdx()][1];
  const key = [seasonIdx(), rain > 0, S.pop, capacity(), stock("brett"), stock("stein"), stock("stamm"), food, stock("werkzeug"), stock("gold"), S.hungry, S.mission, r].join("|"); if (key === hudKey) return; hudKey = key;
  $("hudRes").innerHTML = `<span>👥 ${S.pop}/${capacity()}</span><span>🪚 ${fmt(stock("brett"))}</span><span>🪨 ${fmt(stock("stein"))}</span><span>🪵 ${fmt(stock("stamm"))}</span><span class="${S.hungry ? "neg" : ""}">🍽️ ${fmt(food)}</span><span>🔨 ${fmt(stock("werkzeug"))}</span>${stock("gold") ? `<span>🪙 ${fmt(stock("gold"))}</span>` : ""}`;
  $("rank").textContent = "🏘️ " + r + " · " + SEASONS[seasonIdx()][0] + " " + SEASONS[seasonIdx()][1] + (rain > 0 ? (seasonIdx() === 3 ? " · ❄️ Schneefall" : " · 🌧️ Regen") : ""); const m = MISSIONS[S.mission]; $("mission").style.display = m ? "block" : "none"; if (m) $("mission").textContent = "📜 " + m.t;
}
// Statussymbole über den Gebäuden
const ctx2 = $("ov").getContext("2d");
function drawOverlay() {
  const w = ov.width = innerWidth * devicePixelRatio, h = ov.height = innerHeight * devicePixelRatio; ctx2.clearRect(0, 0, w, h); ctx2.save(); ctx2.scale(devicePixelRatio, devicePixelRatio);
  ctx2.textAlign = "center"; ctx2.font = "20px system-ui";
  for (const b of B) { const s = statusOf(b); if (s.ic === "✅") continue; const [x, z] = bCenter(b), p = R.project(x, z, BDEF[b.type].size * 22); if (!p.vis) continue;
    if (!b.done) { const pr = progOf(b); ctx2.fillStyle = "rgba(0,0,0,.55)"; ctx2.fillRect(p.x - 26, p.y - 4, 52, 8); ctx2.fillStyle = "#ffca28"; ctx2.fillRect(p.x - 25, p.y - 3, 50 * pr, 6); ctx2.fillText("🏗️", p.x, p.y - 8); }
    else ctx2.fillText(s.ic, p.x, p.y); }
  ctx2.restore();
}

// ================== Start & Hauptschleife ==================
async function boot() {
  const lb = $("loadBar"), lt = $("loadTxt");
  const ok = await ensurePak(lb, lt);
  if (ok) await R.loadPak(f => { lb.style.width = Math.round(f * 100) + "%"; lt.textContent = "Grafik wird aufgebaut … " + Math.round(f * 100) + " %"; }, { ultra: S.tex !== "1k", tex4k: has4k() && S.tex === "4kb" ? "boden" : has4k() && S.tex === "4ka" ? "alles" : null });
  R.init($("gl"), S.gfx); onResize(); R.setDesert(!!MAPD.desert); R.buildTerrain(map);
  loadBuildings(); calcTerritory(); initLife(R.getScene(), R.heightAt, (x, z) => tileType(Math.floor(x / T), Math.floor(z / T)) === GRASS); drawRoads(roads, wear); setupEnemy(); R.setTrees(trees); R.setRocks(rocks); R.setFields(fields); initSettlers();
  const hq = B.find(b => b.type === "hq"); if (S.cam) R.setCam(S.cam); else if (hq) { const [x, z] = bCenter(hq); R.setCam({ x, z: z + 40, d: 560, yaw: 0 }); }
  const ls = $("loading"); if (ls) ls.remove(); booted = true;
  setOpts({ sound: S.sound, music: S.music }); if (IS_TEST) $("testTag").style.display = "block";
  if (S.mission === 0 && !S.introSeen) { S.introSeen = true; setTimeout(() => captain("Willkommen, Siedler! Ich bin Förster Hansen. Hier am Kontor beginnt deine Siedlung. " + MISSIONS[0].t + " Tippe unten auf 🏗️ Bauen."), 900); }
  requestAnimationFrame(loop);
}
const PAK_URL = v => "https://github.com/robertpahl1987-creator/eisbrecher/releases/download/daten/waldbaron-pak-" + v + ".zip";
async function ensurePak(lb, lt) {
  const A = window.Android; if (!A || !A.pakVersion) return true;
  let need = ""; try { need = (await (await fetch("pakver.txt")).text()).trim(); } catch (e) {}
  const have = A.pakVersion(); if (!need || have === need) return !!have || !need;
  const box = $("loadAct"), mb = n => Math.round(n / 1048576);
  return new Promise(res => {
    const ask = (msg, retry) => { lt.innerHTML = msg; box.innerHTML = `<button class="lbtn" id="pakGo">${retry ? "🔁 Nochmal versuchen" : "⬇️ Jetzt laden"}</button>` + (have ? `<button class="lbtn alt" id="pakOld">Mit altem Paket spielen</button>` : `<button class="lbtn alt" id="pakSkip">Ohne Paket (einfache Grafik)</button>`);
      $("pakGo").onclick = () => { box.innerHTML = ""; lt.textContent = "Verbinde …"; A.pakDownload(PAK_URL(need), need); }; ($("pakOld") || $("pakSkip")).onclick = () => { box.innerHTML = ""; res(!!have); }; };
    window.onPak = (p, st, done, tot) => { if (st === "fehler") return ask("❌ Download unterbrochen. Er wird beim nächsten Versuch fortgesetzt.", true); lb.style.width = Math.round(Math.max(0, p) * 100) + "%"; lt.textContent = st === "laden" ? `Grafik-Paket wird geladen … ${mb(done)} / ${mb(tot)} MB` : st === "entpacken" ? "Grafik-Paket wird entpackt …" : "Fertig!"; if (st === "fertig") res(true); };
    const free = +(A.freeMB ? A.freeMB() : 9999);
    ask((have ? "🌲 Neues Grafik-Paket verfügbar!" : "🌲 Einmalig das Grafik-Paket laden") + "<br><small>ca. 160 MB · WLAN empfohlen · danach offline spielbar" + (free < 500 ? "<br>⚠️ Nur noch " + free + " MB frei" : "") + "</small>");
  });
}
function toolOf(p) { if (p.job === "soldier" || p.job === "foe") return "sword"; if (!p.work) return null; if (p.job === "build") return "hammer"; if (p.job !== "work") return null; const t = (byUid(p.task.b) || {}).type; return { holzf: "axe", fischer: "rod", stein: "pick", saege: "saw", schmiede: "hammer", schreiner: "saw", jaeger: null, foerster: "pick", hof: "pick" }[t] || null; }
function onResize() { R.resize(innerWidth, innerHeight); }
addEventListener("resize", onResize);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
addEventListener("pagehide", () => save()); addEventListener("beforeunload", () => save());
let roadT = 0, last = performance.now(), jobT = 0, slowT = 0, saveT = 0, fpsA = 0, fpsN = 0;
const DAY = 600;
function loop(now) {
  requestAnimationFrame(loop);
  const dtR = Math.min(.05, (now - last) / 1000); last = now; const dt = dtR * (S.speed || 1);
  S.time += dtR;
  jobT += dtR; if (jobT > .3) { jobT = 0; assignJobs(); }
  for (const b of B) if (!b.done && b.builder && !P.find(p => p.id === b.builder)) b.builder = null;
  for (const b of B) if (b.worker && !P.find(p => p.id === b.worker)) b.worker = null;
  for (const p of P) { if (p.job === "carry") updateCarrier(p, dt); else if (p.job === "build") updateBuilder(p, dt); else if (p.job === "work") updateWorker(p, dt); else if (p.job === "idle") updateIdle(p, dt); }
  updateMilitary(dt);
  updatePeople(dtR); updateGrowth(dtR); updateWeather(dtR); updateCarts(dt);
  roadT += dtR; if (roadT > 4) { roadT = 0; drawRoads(roads, wear); }
  slowT += dtR; if (slowT > 1) { slowT = 0; checkMission(); if (sel) renderInfo(); }
  saveT += dtR; if (saveT > 10) { saveT = 0; save(); }
  const ph = ((S.time + S.dayOffset + DAY * .32) % DAY) / DAY;
  const nightLv = Math.max(0, Math.min(1, (Math.sin((ph - .25) * 6.283) * -1 - .25) * 1.6)); nightNow = nightLv;
  // Siedler in Kameranähe darstellen (max. 90)
  const c = R.camState(); const vis = P.filter(p => !p.hide).concat(foes.map(f => ({ ...f, carry: null, job: "foe", tint: 0xff7a7a, outfit: "foerster" }))).sort((a, b) => dist(a.x, a.z, c.x, c.z) - dist(b.x, b.z, c.x, c.z)).slice(0, 90);
  R.syncPeople(vis.map(p => ({ id: p.id, x: p.x, z: p.z, a: p.a, sp: p.sp, carry: p.carry, work: p.work, tool: toolOf(p), outfit: p.outfit, tint: p.tint })), dtR, now / 1000);
  syncCarts(C.map(c => ({ id: c.id, x: c.x, z: c.z, a: c.a, sp: c.sp, load: c.load, col: c.g ? parseInt(GOODS[c.g].col.slice(1), 16) : 0 })), dtR);
  syncKids(B.filter(b => b.type === "wohn" && b.done).map(b => { const [x, z] = bCenter(b); return { x, z }; }), dtR, now / 1000, nightLv); updateLife(dtR, now / 1000, seasonIdx(), nightLv);
  R.render({ t: now / 1000, dt: dtR, night: nightLv, rain: rain > 0 && seasonIdx() !== 3, flash });
  drawOverlay(); updateHud(); updateAmbient(dtR, -1, false, 1 - nightLv, now / 1000); ambience(1 - nightLv, rain > 0); setMood(nightLv > .6 ? "nacht" : "hell");
  if (toastT > 0) { toastT -= dtR; if (toastT <= 0) $("toast").classList.remove("on"); }
  fpsA += dtR; fpsN++; if (fpsA > 1) { $("fps").textContent = Math.round(fpsN / fpsA) + " fps · " + P.length + " Siedler"; fpsA = 0; fpsN = 0; }
}
window.G = { get S() { return S; }, get E() { return E; }, get foes() { return foes; }, attack, trainSoldier, capacity, pickFood, happy, get growT() { return growT; }, R, B: () => B, P: () => P, testAction, startPlace, endPlace, tap, get placing() { return placing; } };
boot();
