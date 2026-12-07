// ================== Update 2: Station frei bauen, Mitarbeiter, Produktionsketten, Hafenstadt, Saison-Pass, Benachrichtigungen ==================
import { fmt, ITEMS, SKINS, LAND_Y, DOCK_POS, STORE, FACT } from "./data.js";
import * as R3 from "./render3d.js";
import { world as EXW } from "./extras.js";

let A;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const S = () => A.S, X = () => S().ex3;

// ---------- Produktionsketten ----------
export const CHAINS = {
  wasserwerk: { ic: "💧", name: "Wasserwerk",        desc: "Eiswasser → Mineralwasser",            items: ["wasser"],                         base: 3000,   x: 1000, z: 2650, prod: "Mineralwasser" },
  konserven:  { ic: "🥫", name: "Konservenfabrik",   desc: "Polarfisch → Fischkonserven",          items: ["fisch"],                          base: 8000,   x: 470,  z: 2650, prod: "Fischkonserven" },
  schmuck:    { ic: "💍", name: "Schmuckwerkstatt",  desc: "Kristalle, Steine, Gold → Schmuck",    items: ["kristall", "stein", "gold", "obsidian", "lava", "orichalk"], base: 60000, x: 280, z: 2650, prod: "Schmuck" },
  museum:     { ic: "🏛️", name: "Polarmuseum",       desc: "Fossilien, Zähne, Kronen, Relikte → Ausstellung", items: ["fossil", "zahn", "krone", "relikt"], base: 2e6, x: 760, z: 2655, prod: "Ausstellungsstück" }
};
export const chainMult = lv => lv ? 1.5 + lv * .5 : 1;          // Stufe 1: x2, Stufe 5: x4
export const chainCost = (k, lv) => Math.floor(CHAINS[k].base * Math.pow(6, lv));
export function itemMult(t) { const c = X().chain; for (const k in CHAINS) if (CHAINS[k].items.includes(t) && c[k]) return chainMult(c[k]); return 1; }
export function chainFor(t) { const c = X().chain; for (const k in CHAINS) if (CHAINS[k].items.includes(t) && c[k]) return k; return null; }

// ---------- Hafenstadt ----------
export const SPECIALS = [
  { id: "kneipe", lv: 2, name: "Kneipe „Zum Walross“", x: 150, z: 2725 }, { id: "schule", lv: 4, name: "Schule", x: 380, z: 2725 },
  { id: "rathaus", lv: 6, name: "Rathaus", x: 610, z: 2730 }, { id: "werfthalle", lv: 8, name: "Werft-Halle", x: 860, z: 2730 }, { id: "kirche", lv: 10, name: "Kirche", x: 1080, z: 2725 }
];
export const townLevel = () => clamp(Math.floor(Math.log10(S().total + 1)) - 1, 0, 12);
export const houses = () => Math.min(28, townLevel() * 3);
export const population = () => houses() * 4 + SPECIALS.filter(s => townLevel() >= s.lv).length * 12;
export const rentPerMin = () => Math.floor(houses() * ITEMS[A.BEST()].val * A.valMult() * 1.5);

// ---------- Saison-Pass ----------
export const seasonKey = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const LV_XP = l => Math.floor(100 * (1 + l * .15));
export function seasonLevel() { let xp = X().season.xp, l = 0; while (l < 30 && xp >= LV_XP(l)) { xp -= LV_XP(l); l++; } return { lv: l, xp, need: LV_XP(l) }; }
function reward(l) {
  if (l === 15) return { skin: "saison", txt: "Skin „Saison-Champion“" };
  if (l === 30) return { skin: "nordstern", txt: "Skin „Nordstern“" };
  if (l % 5 === 0) return { stars: 10, txt: "10 ⭐" };
  if (l % 3 === 0) return { stars: 3, txt: "3 ⭐" };
  return { money: 30 + l * 12, txt: "Geld-Paket" };
}
const XPW = [["broken", s => s.broken, 1], ["rescued", s => s.rescued, 10], ["rescues", s => s.ex2.rescues, 120], ["convoys", s => s.ex2.convoys, 150], ["kraken", s => s.ex.kraken, 200],
  ["exports", s => s.ex.exports, 80], ["mission", s => s.ex2.mission, 60], ["orders", s => s.ex.ordersDone, 40], ["subs", s => s.ex.subFinds, 40], ["bears", s => s.ex.bears, 15], ["preds", s => s.ex2.preds, 15], ["gifts", s => s.ex.gifts, 10]];

// ---------- Zustand ----------
const W = { workers: [], build: null, view: false, rentT: 0, xpT: 1 };
export const world = W;
export function init(api) {
  A = api; const s = S();
  s.ex3 = Object.assign({ layout: {}, chain: {}, season: { key: "", xp: 0, claimed: [], gold: false }, last: {}, notif: true }, s.ex3 || {});
  if (s.ex3.season.key !== seasonKey()) s.ex3.season = { key: seasonKey(), xp: 0, claimed: [], gold: false };
  R3.setLayout(s.ex3.layout);
  for (const [k, f] of XPW) if (s.ex3.last[k] === undefined) s.ex3.last[k] = f(s);
}

// ---------- Schritt ----------
export function step(dt) {
  const s = S();
  // Miete aus der Hafenstadt
  W.rentT += dt; if (W.rentT >= 10) { const r = rentPerMin() / 6; if (r > 0) { s.money += r; s.total += r; } W.rentT = 0; }
  // Saison-XP aus allen Aktivitäten
  W.xpT -= dt; if (W.xpT <= 0) { W.xpT = 1; if (s.ex3.season.key !== seasonKey()) s.ex3.season = { key: seasonKey(), xp: 0, claimed: [], gold: false };
    const before = seasonLevel().lv; for (const [k, f, w] of XPW) { const v = f(s), d = v - (s.ex3.last[k] || 0); if (d > 0) s.ex3.season.xp += d * w; s.ex3.last[k] = v; }
    const after = seasonLevel().lv; if (after > before) { A.toast("🎟️ Saison-Pass: Stufe " + after + " erreicht!<br>Belohnung im Menü abholen.", 3); A.snd("quest"); } }
  stepWorkers(dt);
}

// ---------- Mitarbeiter-Figuren ----------
function workerCount() { return clamp(3 + Object.keys(S().crew).length + Math.floor(townLevel() / 2) + Object.keys(X().chain).length, 3, 14); }
const ROUTES = [
  { a: { x: STORE.x - 62, z: 2478 }, b: { x: FACT.x - 40, z: 2478 }, carry: true },
  { a: { x: DOCK_POS.x - 50, z: 2470 }, b: { x: STORE.x, z: 2478 }, carry: true },
  { a: { x: FACT.x, z: 2470 }, b: { x: 780, z: 2462 }, carry: false }
];
function stepWorkers(dt) {
  const n = workerCount();
  while (W.workers.length < n) {
    const i = W.workers.length, town = i >= 6, r = town ? null : ROUTES[i % ROUTES.length];
    const w = { route: r, town, x: 0, z: 0, tx: 0, tz: 0, k: Math.random(), dir: 1, carry: false, a: 0, wait: 0, col: ["#ff7043", "#42a5f5", "#66bb6a", "#ffca28", "#ab47bc"][i % 5] };
    if (r) { w.x = r.a.x; w.z = r.a.z; w.tx = r.b.x; w.tz = r.b.z; w.carry = r.carry; } else { const p = townSpot(); w.x = p.x; w.z = p.z; const q = townSpot(); w.tx = q.x; w.tz = q.z; }
    W.workers.push(w);
  }
  W.workers.length = n;
  for (const w of W.workers) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz);
    if (d < 2) {
      w.wait = rnd(.6, 2);
      if (w.route) { const goB = w.dir < 0; w.dir = -w.dir; const p = goB ? w.route.b : w.route.a; w.tx = p.x + rnd(-8, 8); w.tz = p.z + rnd(-3, 3); w.carry = w.route.carry && goB; }
      else { const q = townSpot(); w.tx = q.x; w.tz = q.z; }
      continue;
    }
    const sp = 16; w.x += dx / d * sp * dt; w.z += dz / d * sp * dt; w.a = Math.atan2(dx, -dz);
  }
}
function townSpot() { const h = houses(); if (h < 2) return { x: rnd(150, 1050), z: rnd(2690, 2710) }; const i = Math.floor(Math.random() * h); return { x: 80 + (i % 14) * 75 + 10, z: (i < 14 ? 2790 : 2850) + 22 }; }

// ---------- Bau-Modus: Gebäude verschieben ----------
const MOVABLE = { fabrik2: ["🏭", "Fabrik 2", 935, 2525, 70], fabrik3: ["🏭", "Fabrik 3", 1095, 2540, 70], lager: ["🏬", "Großlager", 270, 2525, 75], leuchtturm: ["🗼", "Leuchtturm", 95, 2470, 20],
  handel: ["🏦", "Handelshaus", 600, 2575, 45], labor: ["🧪", "Labor", 930, 2600, 45], forscher: ["🔭", "Forscher", 175, 2490, 35],
  wasserwerk: ["💧", "Wasserwerk", 1000, 2650, 40], konserven: ["🥫", "Konserven", 470, 2650, 40], schmuck: ["💍", "Schmuck", 280, 2650, 40], museum: ["🏛️", "Museum", 760, 2655, 55], baum: ["🎄", "Weihnachtsbaum", 530, 2590, 26], schneemann: ["⛄", "Schneemann", 680, 2595, 12] };
function owned(id) { const s = S(); if (CHAINS[id]) return !!X().chain[id]; if (id === "lager") return !!s.bld.lager; if (id === "baum" || id === "schneemann") return new Date().getMonth() === 11; return !!s.bld[id]; }
export function pos(id) { const m = MOVABLE[id], p = X().layout[id]; return p ? { x: p.x, z: p.z } : { x: m[2], z: m[3] }; }
export function buildMode(on) {
  if (on) { W.build = { sel: null }; R3.setCamMode("oben"); R3.setFocus({ x: 600, z: 2600 }); A.setZoomTemp(1.9); A.toast("🏗️ Bau-Modus: Tippe ein Gebäude an, dann den neuen Platz.", 3); }
  else { W.build = null; R3.setCamMode(S().ex2.cam || "standard"); R3.setFocus(null); A.setZoomTemp(null); }
  const bb = document.getElementById("buildBar"); bb.style.display = on ? "flex" : "none"; bb.querySelector("span").textContent = "🏗️ Gebäude antippen, dann den neuen Platz antippen";
}
export function viewTown(on) {
  W.view = on; if (on) { R3.setCamMode("standard"); R3.setFocus({ x: 600, z: 2700 }); A.setZoomTemp(2.2); } else { R3.setCamMode(S().ex2.cam || "standard"); R3.setFocus(null); A.setZoomTemp(null); }
  const bb = document.getElementById("buildBar"); bb.style.display = on ? "flex" : "none"; bb.querySelector("span").textContent = "🏘️ Hafenstadt · " + population() + " Einwohner";
}
// Tipp im Bau-Modus. Gibt true zurück, wenn verarbeitet.
export function tap(sx, sy) {
  if (W.view) { viewTown(false); return true; }
  if (!W.build) return false;
  // Gebäude antippen?
  for (const id in MOVABLE) { if (!owned(id)) continue; const p = pos(id), q = R3.project(p.x, p.z, 20); if (Math.hypot(q.x - sx, q.y - sy) < 34) { W.build.sel = id; A.snd("pick"); return true; } }
  if (W.build.sel) {
    const g = R3.screenToGround(sx, sy); if (!g) return true;
    const id = W.build.sel, r = MOVABLE[id][4], x = Math.round(g.x / 10) * 10, z = Math.round(g.z / 10) * 10;
    let ok = x > r && x < 1200 - r && z > LAND_Y + 30 + r * .5 && z < 2900;
    const blocked = [[STORE.x, STORE.y + 10, 60], [FACT.x, FACT.y + 10, 70], [600, 2425, 50], [785, 2458, 25], [STORE.x - 62, STORE.y - 30, 28]];
    if (S().bld.exportkai) blocked.push([1000, 2420, 60]);
    for (const [bx, bz, br] of blocked) if (Math.hypot(x - bx, z - bz) < br + r) ok = false;
    for (const o in MOVABLE) if (o !== id && owned(o)) { const p = pos(o); if (Math.hypot(x - p.x, z - p.z) < MOVABLE[o][4] + r) ok = false; }
    if (!ok) { A.toast("⛔ Da ist kein Platz.", 1.2); A.vib(40); return true; }
    X().layout[id] = { x, z }; R3.setLayout(X().layout); A.snd("buy"); A.vib(20); A.save(); W.build.sel = null;
  }
  return true;
}
export function overlay(g, project) {
  if (!W.build) return;
  for (const id in MOVABLE) { if (!owned(id)) continue; const p = pos(id), q = project(p.x, p.z, 20), sel = W.build.sel === id;
    g.beginPath(); g.arc(q.x, q.y, sel ? 26 : 22, 0, 6.28); g.fillStyle = sel ? "rgba(105,240,174,.9)" : "rgba(4,22,40,.8)"; g.fill(); g.lineWidth = 3; g.strokeStyle = sel ? "#fff" : "#69f0ae"; g.stroke();
    g.font = "20px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(MOVABLE[id][0], q.x, q.y + 1); g.textBaseline = "alphabetic";
    g.font = "800 11px system-ui"; g.lineWidth = 3; g.strokeStyle = "#000"; g.strokeText(MOVABLE[id][1], q.x, q.y + 38); g.fillText(MOVABLE[id][1], q.x, q.y + 38); }
}

// ---------- Benachrichtigungen (nur in der App) ----------
const AND = () => (typeof Android !== "undefined" && Android.notify) ? Android : null;
export function onHide() {
  const a = AND(), s = S(); if (!a || !X().notif) return;
  try {
    a.cancelAll();
    const r = s.ex.resNow; if (r) { const sec = Math.round((r.end - Date.now()) / 1000); if (sec > 30) a.notify(1, sec, "🧪 Forschung fertig!", "Deine Forschung im Labor ist abgeschlossen."); }
    if (s.bld.exportkai && EXW.freighter.st === "weg") a.notify(2, Math.round(Math.max(60, EXW.freighter.t)), "🚢 Ein Frachtschiff wartet!", "Am Export-Kai liegt ein Frachter – belade ihn für den Bonus.");
    const cap = (s.bld.lager ? 24 : 8) * 3600; if (A.drones() > 0) a.notify(3, cap, "🛸 Deine Drohnen sind fertig", "Das Lager ist voll – hol dir die Einnahmen ab!");
    const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 0, 0, 0); a.notify(4, Math.round((t - Date.now()) / 1000), "🎡 Glücksrad bereit", "Dein Gratis-Dreh wartet auf dich, Kapitän!");
    a.notify(5, 26 * 3600, "🧑‍✈️ Kapitän Jansen vermisst dich", "Das Eis wird nicht von allein brechen …");
  } catch (e) {}
}
export function onShow() { const a = AND(); if (a) try { a.cancelAll(); } catch (e) {} }

// ================== Menüs ==================
export function stationExtra() {
  const s = S(), c = X().chain;
  let h = `<h3>PRODUKTIONSKETTEN</h3><div class="card"><div class="ic">⚙️</div><div class="tx"><small>Verarbeitete Waren sind mehr wert: Stufe 1 = x2, jede weitere Stufe +0,5 (max. x4).</small></div></div>`;
  for (const k in CHAINS) { const d = CHAINS[k], lv = c[k] || 0, cost = chainCost(k, lv);
    h += `<div class="card"><div class="ic">${d.ic}</div><div class="tx"><b>${d.name}</b>${lv ? " · Stufe " + lv : ""}<br><small>${d.desc}<br>${lv ? "x" + chainMult(lv).toString().replace(".", ",") : "nicht gebaut"}${lv < 5 ? " → x" + chainMult(lv + 1).toString().replace(".", ",") : ""}</small></div>
      <button class="buy" data-act="chain" data-k="${k}" ${lv >= 5 || s.money < cost ? "disabled" : ""}>${lv >= 5 ? "MAX" : "💰 " + fmt(cost)}</button></div>`; }
  const tl = townLevel(), next = SPECIALS.find(x => x.lv > tl);
  h += `<h3>HAFENSTADT</h3><div class="card"><div class="ic">🏘️</div><div class="tx"><b>Stufe ${tl} · ${population()} Einwohner</b><br><small>${houses()} Häuser · Miete: ${fmt(rentPerMin())} 💰/min<br>Die Stadt wächst mit deinem Gesamtverdienst.${next ? "<br>Nächstes Gebäude: " + next.name + " (Stufe " + next.lv + ")" : ""}</small></div></div>
    <div style="display:flex;gap:8px"><button class="buy blue" style="flex:1" data-act="town">🏘️ Stadt ansehen</button><button class="buy" style="flex:1" data-act="build">🏗️ Gebäude verschieben</button></div>`;
  return h;
}
export function showSeason() {
  const s = S(), se = X().season, L = seasonLevel();
  let h = A.head("🎟️ Saison-Pass " + se.key.split("-").reverse().join("/"), 1) + `<div class="card" style="display:block"><b>Stufe ${L.lv} / 30</b>${se.gold ? " · ⭐ Gold-Pass" : ""}<div class="prog"><div style="width:${L.lv >= 30 ? 100 : L.xp / L.need * 100}%"></div></div><small>${L.lv >= 30 ? "Maximalstufe erreicht!" : Math.floor(L.xp) + " / " + L.need + " XP"} · XP gibt es für Eis, Tiere, Rettungen, Konvois, Kraken, Frachter, Missionen und mehr. Neue Saison jeden Monat.</small></div>
    ${se.gold ? "" : `<button class="buy purple" style="width:100%;margin-bottom:8px" data-act="goldpass" ${s.stars < 100 ? "disabled" : ""}>⭐ Gold-Pass freischalten (100 ⭐): +2 ⭐ auf jeder Stufe</button>`}`;
  for (let l = 1; l <= 30; l++) { const r = reward(l), got = se.claimed.includes(l), can = L.lv >= l && !got;
    h += `<div class="card" style="${l % 5 === 0 ? "border-color:#ffd54f" : ""}"><div class="ic">${r.skin ? "🚢" : r.stars ? "⭐" : "💰"}</div><div class="tx"><b>Stufe ${l}</b><br><small>${r.txt}${se.gold ? " + 2 ⭐ (Gold)" : ""}</small></div><button class="buy" data-act="season" data-k="${l}" ${can ? "" : "disabled"}>${got ? "✅" : L.lv >= l ? "Abholen" : "🔒"}</button></div>`; }
  A.sheet(h, "season");
}
export function onAct(act, k) {
  const s = S();
  if (act === "season") { const l = +k, se = X().season; if (seasonLevel().lv >= l && !se.claimed.includes(l)) { const r = reward(l); se.claimed.push(l);
      if (r.skin && !s.skins.includes(r.skin)) s.skins.push(r.skin); if (r.stars) s.stars += r.stars; if (r.money) { const m = Math.floor(ITEMS[A.BEST()].val * A.valMult() * r.money); s.money += m; s.total += m; } if (se.gold) s.stars += 2;
      A.snd("quest"); A.vib(30); A.save(); } showSeason(); return true; }
  if (act === "goldpass") { if (s.stars >= 100 && !X().season.gold) { s.stars -= 100; X().season.gold = true; for (const l of X().season.claimed) s.stars += 2; A.snd("buy"); A.save(); } showSeason(); return true; }
  if (act === "chain") { const lv = X().chain[k] || 0, c = chainCost(k, lv); if (lv < 5 && s.money >= c) { s.money -= c; X().chain[k] = lv + 1; A.snd("buy"); A.vib(30); A.toast(CHAINS[k].ic + " " + CHAINS[k].name + (lv ? " Stufe " + (lv + 1) : " gebaut") + "!", 2); A.save(); } A.showStation(); return true; }
  if (act === "build") { A.closeSheet(); buildMode(true); return true; }
  if (act === "town") { A.closeSheet(); viewTown(true); return true; }
  if (act === "notif") { X().notif = !X().notif; A.save(); A.showSettings(); return true; }
  return false;
}
