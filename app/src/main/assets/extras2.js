// ================== Update 1: Kampagne, Tutorial, Rettungseinsätze, Konvoi, Eisberg-Kalben, Haie & Orcas,
// automatische Grafik, Akku-Sparmodus, Kapitän spricht, Musik-Stimmungen ==================
import { fmt, ITEMS, ZONES, WW, LAND_Y, DOCK_POS } from "./data.js";
import { world as EXW } from "./extras.js";
import { speak as sayRaw, setMood } from "./audio.js";

let A;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const S = () => A.S, X = () => S().ex2;
let lastSay = 0;
export function say(text, force) { const now = performance.now(); if (!force && now - lastSay < 6000) return; lastSay = now; sayRaw(text); }

// ---------- Kampagne ----------
const lvSum = s => Object.values(s.lv).reduce((a, b) => a + b, 0);
export const MISSIONS = [
  { t: "Willkommen an Bord!", d: "Ich bin Kapitän Jansen. Lass uns loslegen: Brich 15 Eisschollen.", v: s => s.broken, n: 15, money: 100, stars: 1 },
  { t: "Erste Lieferung", d: "Die Fabrik wartet! Liefere 30 Funde an der Station ab.", v: s => s.ex2.delivered, n: 30, money: 300, stars: 1 },
  { t: "Werkstatt", d: "Ein gutes Schiff braucht Pflege. Kaufe 5 Ausbau-Stufen.", v: s => lvSum(s), n: 5, money: 500, stars: 2 },
  { t: "Tierschutz", d: "Im Eis stecken Pinguine und Robben fest. Rette 3 Tiere!", v: s => s.rescued, n: 3, money: 800, stars: 2 },
  { t: "Mehr Platz", d: "Unser Laderaum ist zu klein. Bring ihn auf 24 Plätze.", v: s => A.cargoCap(), n: 24, money: 1500, stars: 2 },
  { t: "Notruf!", d: "Schiffe geraten immer wieder ins Eis. Schließe einen Rettungseinsatz ab.", v: s => s.ex2.rescues, n: 1, money: 3000, stars: 3 },
  { t: "Neues Revier", d: "Weiter nördlich liegt der Gletscherfjord. Schalte ihn frei!", v: s => s.unlocked[1] ? 1 : 0, n: 1, money: 2000, stars: 3 },
  { t: "Geleitschutz", d: "Frachtschiffe brauchen einen Weg durchs Eis. Bring einen Konvoi sicher heim.", v: s => s.ex2.convoys, n: 1, money: 10000, stars: 4 },
  { t: "Ein echter Eisbrecher", d: "Zeit für ein größeres Schiff: Kaufe die Nordwind in der Werft.", v: s => s.ships.includes(1) ? 1 : 0, n: 1, money: 10000, stars: 4 },
  { t: "Die Hafenwirtschaft", d: "Bau den Export-Kai und belade einen Frachter komplett.", v: s => s.ex.exports, n: 1, money: 30000, stars: 4 },
  { t: "Unheimliche Tiefe", d: "Im Mammut-Graben lebt ein Kraken. Besiege ihn!", v: s => s.ex.kraken, n: 1, money: 2e5, stars: 6 },
  { t: "Das Wikingerschiff", d: "Im Ewigen Eis ist ein Wikingerschiff eingefroren. Befreie es!", v: s => s.boss ? 1 : 0, n: 1, money: 5e6, stars: 8 },
  { t: "Feuer und Eis", d: "Hinter dem Ewigen Eis liegt eine Vulkaninsel. Erreiche sie!", v: s => s.unlocked[5] ? 1 : 0, n: 1, money: 1e8, stars: 10 },
  { t: "Die versunkene Stadt", d: "Die Legende ist wahr! Erreiche die Versunkene Stadt.", v: s => s.unlocked[6] ? 1 : 0, n: 1, money: 1e10, stars: 15 },
  { t: "Legende der Arktis", d: "Du bist der beste Kapitän, den ich kenne. Starte eine neue Expedition!", v: s => s.ex.prestige, n: 1, money: 0, stars: 25 }
];
export function currentMission() { const i = X().mission; return i < MISSIONS.length ? MISSIONS[i] : null; }
function showCaptain(title, text, btn = "Aye, Kapitän!") {
  let d = document.getElementById("captain");
  if (!d) { d = document.createElement("div"); d.id = "captain"; document.body.appendChild(d);
    d.addEventListener("click", e => { if (e.target.closest("button")) d.classList.remove("on"); }); }
  d.innerHTML = `<div class="cap-face">🧑‍✈️</div><div class="cap-txt"><b>${title}</b><br>${text}</div><button>${btn}</button>`;
  d.classList.add("on"); say(text, true);
}
export function openMission() { const m = currentMission(); if (m) showCaptain("Mission " + (X().mission + 1) + "/" + MISSIONS.length + ": " + m.t, m.d + `<br><small>Fortschritt: ${Math.min(m.v(S()), m.n)} / ${m.n} · Belohnung: ${m.money ? fmt(m.money) + " 💰 + " : ""}${m.stars} ⭐</small>`, "Weiter"); else showCaptain("Alle Missionen geschafft!", "Ich bin stolz auf dich, Kapitän. Die Arktis gehört dir!"); }
function stepMission() {
  const s = S(), m = currentMission(); if (!m || X().tut < 99) return;
  if (m.v(s) >= m.n) {
    s.money += m.money; s.total += m.money; s.stars += m.stars; X().mission++; A.snd("quest"); A.vib([30, 50, 30]);
    const nx = currentMission();
    showCaptain("Mission geschafft: " + m.t, `Belohnung: ${m.money ? fmt(m.money) + " 💰 und " : ""}${m.stars} ⭐` + (nx ? `<br><br><b>Nächste Mission:</b> ${nx.d}` : "<br>Das war die letzte Mission!"));
    A.save();
  }
}
export function missionChip() { const m = currentMission(); if (X().tut < 99) return ""; return m ? `📖 ${m.t}: ${Math.min(Math.floor(m.v(S())), m.n)}/${m.n}` : "📖 Alle Missionen ✅"; }

// ---------- Tutorial ----------
const TUT = [
  { txt: "👆 Zieh mit dem Finger, um dein Schiff zu steuern." },
  { txt: "💥 Fahr gegen die Eisscholle, bis sie zerbricht!", target: () => nearestBlock() },
  { txt: "🦾 Sammle die Funde ein – einfach drüberfahren." },
  { txt: "⚓ Bring die Ladung zur gelben Anlegezone!", target: () => ({ x: DOCK_POS.x, y: DOCK_POS.y }) },
  { txt: "⬆️ Super! Kauf jetzt unten bei „Ausbau“ eine Verbesserung.", btn: "btnUp" }
];
function nearestBlock() { let b0 = null, bd = 1e9; A.near(A.ship.x, A.ship.y, 400, b => { if (!b.alive || b.boss) return; const d = Math.hypot(b.x - A.ship.x, b.y - A.ship.y); if (d < bd) { bd = d; b0 = b; } }); return b0; }
let tutStart = null;
function stepTutorial() {
  const s = S(), x = X(); if (x.tut >= 99) { const h = document.getElementById("help"); if (h.dataset.t) { tutHint(""); h.dataset.t = ""; } return; }
  if (!tutStart) tutStart = { x: A.ship.x, y: A.ship.y, broken: s.broken, del: x.delivered };
  const done = [() => Math.hypot(A.ship.x - tutStart.x, A.ship.y - tutStart.y) > 80, () => s.broken > tutStart.broken, () => s.cargo.length >= 3 || x.delivered > tutStart.del, () => x.delivered > tutStart.del, () => lvSum(s) >= 1][x.tut];
  if (done && done()) { x.tut++; A.snd("pick"); if (x.tut >= TUT.length) { x.tut = 99; tutHint(""); openMission(); A.save(); return; } }
  const st = TUT[x.tut]; tutHint(st.txt, st.btn);
}
function tutHint(txt, btn) {
  const h = document.getElementById("help"); if (!txt) { h.style.opacity = 0; document.querySelectorAll(".pulse").forEach(e => e.classList.remove("pulse")); return; }
  if (h.dataset.t !== txt) { h.innerHTML = txt; h.dataset.t = txt; say(txt.replace(/^[^A-Za-zÄÖÜ]+/, "")); }
  h.style.opacity = 1; document.querySelectorAll(".pulse").forEach(e => { if (e.id !== btn) e.classList.remove("pulse"); }); if (btn) document.getElementById(btn).classList.add("pulse");
}

// ---------- Zustand ----------
const W = { rescue: null, rescueT: 90, convoy: null, convoyT: 200, calve: [], calveT: 50, preds: [], predT: 30, fps: [], autoT: 0, eco: false, wasFull: false, krakenWas: false };
export const world = W;
export function init(api) {
  A = api; const s = S();
  s.ex2 = Object.assign({ mission: 0, tut: (s.total > 500 || s.helpSeen) ? 99 : 0, delivered: 0, rescues: 0, convoys: 0, preds: 0, cam: "standard", voice: true, eco: false, autoGfx: false }, s.ex2 || {});
  if (navigator.getBattery) navigator.getBattery().then(b => { W.bat = b; }).catch(() => {});
}
export function onDeliver() { X().delivered++; }
export function onZone() { W.rescue = null; W.convoy = null; W.preds = []; W.calve = []; W.rescueT = rnd(60, 120); W.convoyT = rnd(150, 240); }

// ---------- Schritt ----------
export function step(dt, t) {
  stepTutorial(); stepMission();
  if (X().tut >= 99) { stepRescue(dt); stepConvoy(dt); }
  stepCalve(dt); stepPreds(dt);
  // Sprüche des Kapitäns
  const full = S().cargo.length >= A.cargoCap(); if (full && !W.wasFull) say("Laderaum voll, Kapitän! Zurück zur Station."); W.wasFull = full;
  const kr = !!EXW.kraken; if (kr && !W.krakenWas) say("Achtung! Ein Kraken! Ramm seine Tentakel!", true); W.krakenWas = kr;
  // Musik-Stimmung
  const z = A.zone(), danger = kr || (W.rescue && W.rescue.st === "sos" && W.rescue.t < 30);
  setMood(danger ? "gefahr" : z.lava ? "vulkan" : z.ruins ? "atlantis" : (z.night || A.night() > .6) ? "nacht" : "hell");
}

// ---------- Rettungseinsatz ----------
function stepRescue(dt) {
  const s = S(), R = W.rescue, sh = A.ship;
  if (!R) {
    W.rescueT -= dt; if (W.rescueT > 0) return;
    W.rescueT = rnd(200, 320);
    const cand = A.blocks().filter(b => b.alive && !b.boss && b.y < 2000 && b.y > 150 && Math.hypot(b.x - sh.x, b.y - sh.y) > 380 && Math.hypot(b.x - sh.x, b.y - sh.y) < 900);
    if (!cand.length) return;
    const c = cand[Math.floor(Math.random() * cand.length)], ring = [];
    A.near(c.x, c.y, 100, (b, i) => { if (b.boss) return; const d = Math.hypot(b.x - c.x, b.y - c.y); if (d < 34) { b.alive = false; b.resp = 9999; b.hole = true; } else if (d < 82) { if (!b.alive) { b.alive = true; b.hp = b.max; } ring.push(b); } });
    W.rescue = { st: "sos", x: c.x, y: c.y, a: Math.random() * 6, t: 150, ring, max: ring.length };
    A.toast("🆘 Notruf! Ein Forschungsschiff steckt im Eis fest!<br>Brich es frei, bevor die Zeit abläuft!", 4); A.vib([100, 80, 100]); say("Notruf! Ein Forschungsschiff steckt im Eis fest!", true);
    return;
  }
  if (R.st === "sos") {
    R.t -= dt;
    for (const b of R.ring) if (!b.alive) b.resp = Math.max(b.resp, 4);
    const left = R.ring.filter(b => b.alive).length; R.left = left;
    const pd = Math.hypot(sh.x - R.x, sh.y - R.y); if (pd < 40) { sh.x += (sh.x - R.x) / pd * (40 - pd); sh.y += (sh.y - R.y) / pd * (40 - pd); }
    if (left === 0) {
      const z = A.zone(), m = Math.floor(ITEMS[A.BEST()].val * A.valMult() * 120); s.money += m; s.total += m; s.stars += 4; X().rescues++;
      R.st = "heim"; A.toast("🛟 Gerettet!<br>+" + fmt(m) + " 💰 · +4 ⭐", 4); A.snd("quest"); A.vib([40, 60, 40]); say("Großartig! Die Besatzung ist frei. Danke, Kapitän!", true);
      A.blocks().forEach(b => { if (b.hole) { b.hole = false; b.resp = rnd(40, 80); } });
    } else if (R.t <= 0) { R.st = "weg"; A.toast("🆘 Zu spät – ein anderes Schiff hat geholfen.", 3); A.blocks().forEach(b => { if (b.hole) { b.hole = false; b.resp = rnd(20, 40); } }); }
  } else if (R.st === "heim") {
    const dx = DOCK_POS.x + 160 - R.x, dy = DOCK_POS.y - R.y, d = Math.hypot(dx, dy); R.a = Math.atan2(dx, -dy); R.x += dx / d * 70 * dt; R.y += dy / d * 70 * dt;
    if (d < 40) W.rescue = null;
  } else if (R.st === "weg") { R.y -= 60 * dt; R.a = 0; if (R.y < -50) W.rescue = null; }
}

// ---------- Konvoi ----------
function stepConvoy(dt) {
  const s = S(), C = W.convoy, sh = A.ship;
  if (!C) {
    W.convoyT -= dt; if (W.convoyT > 0) return; W.convoyT = rnd(360, 520);
    const x = rnd(250, WW - 250);
    W.convoy = { st: "wartet", x, y: 90, a: Math.PI, t: 300, trail: [{ x, y: 120 }], idx: 0, blocked: false };
    A.toast("🚢 Ein Konvoi wartet am Nordrand!<br>Fahr hin und bahne ihm den Weg zur Station.", 4); say("Ein Frachter wartet im Norden auf Geleitschutz!", true);
    return;
  }
  C.t -= dt;
  const pd = Math.hypot(sh.x - C.x, sh.y - C.y);
  if (C.st === "wartet" && pd < 160) { C.st = "folgt"; A.toast("🚢 Der Konvoi folgt deiner Spur!<br>Brich ihm den Weg frei.", 3); }
  if (C.st === "folgt") {
    const last = C.trail[C.trail.length - 1]; if (Math.hypot(sh.x - last.x, sh.y - last.y) > 14) C.trail.push({ x: sh.x, y: sh.y });
    const tg = C.trail[Math.min(C.idx, C.trail.length - 1)];
    // Weg frei?
    let block = false; const hx = Math.sin(C.a), hy = -Math.cos(C.a);
    A.near(C.x + hx * 40, C.y + hy * 40, 60, b => { if (b.alive && Math.hypot(b.x - (C.x + hx * 38), b.y - (C.y + hy * 38)) < b.r * .8 + 18) block = true; });
    for (const d of EXW.drift) if (d.alive && Math.hypot(d.x - (C.x + hx * 38), d.y - (C.y + hy * 38)) < d.r + 18) block = true;
    if (pd < 34) block = true;
    C.blocked = block;
    if (!block && pd < 420) { const dx = tg.x - C.x, dy = tg.y - C.y, d = Math.hypot(dx, dy) || 1; if (d < 10 && C.idx < C.trail.length - 1) C.idx++; else { const ta = Math.atan2(dx, -dy); let da = ta - C.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; C.a += clamp(da, -1.6 * dt, 1.6 * dt); C.x += Math.sin(C.a) * 55 * dt; C.y -= Math.cos(C.a) * 55 * dt; } }
    if (Math.hypot(C.x - DOCK_POS.x, C.y - DOCK_POS.y) < 170) {
      const m = Math.floor(ITEMS[A.BEST()].val * A.valMult() * 250); s.money += m; s.total += m; s.stars += 6; X().convoys++;
      A.toast("🚢 Konvoi sicher angekommen!<br>+" + fmt(m) + " 💰 · +6 ⭐", 4); A.snd("quest"); say("Der Konvoi ist sicher angekommen. Ausgezeichnet!", true);
      C.st = "da";
    }
  }
  if (C.st === "da") { C.x += 80 * dt; C.a = Math.PI / 2; if (C.x > WW + 150) W.convoy = null; return; }
  // Schiff kann nicht durch den Konvoi fahren
  if (pd < 30 + 14 * A.shipScale()) { sh.x += (sh.x - C.x) / pd * (30 + 14 * A.shipScale() - pd); sh.y += (sh.y - C.y) / pd * (30 + 14 * A.shipScale() - pd); }
  if (C.t <= 0) { A.toast("🚢 Der Konvoi hat aufgegeben und dreht um.", 3); C.st = "da"; }
}

// ---------- Eisberg-Kalben ----------
function stepCalve(dt) {
  W.calveT -= dt; const sh = A.ship, bergs = A.bergs();
  if (W.calveT <= 0 && bergs.length) {
    W.calveT = rnd(45, 90);
    let g = null, bd = 1e9; for (const b of bergs) { const d = Math.hypot(b.x - sh.x, b.y - sh.y); if (d < bd && d < 700) { bd = d; g = b; } }
    if (g) { const a = Math.random() * 6.28; W.calve.push({ x: g.x + Math.cos(a) * g.r * .8, y: g.y + Math.sin(a) * g.r * .8, a, g, t: 0, h: g.r * .9, splashed: false }); }
  }
  for (let i = W.calve.length - 1; i >= 0; i--) {
    const c = W.calve[i]; c.t += dt;
    if (!c.splashed && c.t > 1) {
      c.splashed = true; A.R3.fxRing(c.x, c.y, 20, 1.6); A.R3.fxRing(c.x, c.y, 40, 2.2); A.R3.fxSpray(c.x, c.y, 0, 50, true); A.snd("break");
      const d = Math.hypot(sh.x - c.x, sh.y - c.y);
      if (d < 260) { const f = (1 - d / 260) * 70; sh.x += (sh.x - c.x) / d * f; sh.y += (sh.y - c.y) / d * f; sh.shake = .5; A.vib(150); A.toast("🏔️ Der Eisberg kalbt! Welle!", 2); say("Vorsicht, der Eisberg kalbt!"); }
      // neue Treibeis-Schollen
      const z = A.zone();
      for (let k = 0; k < 4; k++) { if (EXW.drift.length >= 48) { const j = EXW.drift.findIndex(o => !o.alive); if (j >= 0) EXW.drift.splice(j, 1); else break; }
        const hp = z.hp * 1.2; EXW.drift.push({ x: c.x + rnd(-30, 30), y: c.y + rnd(-30, 30), r: 18 + Math.random() * 10, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, hp, max: hp, alive: true, resp: 0, hit: 0, drops: [A.pickItem(z, Math.random), A.BEST()] }); }
    }
    if (c.t > 3) W.calve.splice(i, 1);
  }
}

// ---------- Haie & Orcas ----------
function stepPreds(dt) {
  const z = A.zone(), sh = A.ship, sc = A.shipScale();
  W.predT -= dt;
  if (W.predT <= 0 && W.preds.length < 2 && !z.lava) {
    W.predT = rnd(40, 80); const orca = !z.ruins && Math.random() < .4, a = Math.random() * 6.28;
    W.preds.push({ type: orca ? "orca" : "hai", x: clamp(sh.x + Math.cos(a) * 320, 40, WW - 40), y: clamp(sh.y + Math.sin(a) * 320, 120, LAND_Y - 120), a: 0, carry: 0, life: 70, flee: false, jump: 0, jumpT: rnd(4, 9) });
  }
  for (let i = W.preds.length - 1; i >= 0; i--) {
    const p = W.preds[i]; p.life -= dt;
    let tx, ty, sp = 70;
    if (p.flee) { sp = 140; tx = p.x + Math.sin(p.a) * 100; ty = p.y - Math.cos(p.a) * 100; p.life = Math.min(p.life, 3); }
    else {
      let it = null, bd = 500; for (const o of A.items()) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; it = o; } }
      if (it) { tx = it.x; ty = it.y; if (bd < 14 && p.carry < 4) { A.items().splice(A.items().indexOf(it), 1); p.carry++; if (!W.predWarned) { W.predWarned = true; A.toast((p.type === "hai" ? "🦈 Ein Hai" : "🐋 Ein Orca") + " schnappt sich deine Funde!<br>Ramm ihn, um ihn zu verscheuchen!", 3); } } }
      else { tx = p.x + Math.sin(p.a + Math.sin(p.life) * .5) * 80; ty = p.y - Math.cos(p.a + Math.sin(p.life) * .5) * 80; sp = 45; }
      if (Math.hypot(sh.x - p.x, sh.y - p.y) < 50 * sc) { p.flee = true; p.a = Math.atan2(p.x - sh.x, -(p.y - sh.y)); S().stars++; X().preds++; A.floatTxt(p.x, p.y, (p.type === "hai" ? "🦈" : "🐋") + " verscheucht! +1 ⭐", "#b3e5fc", 20); A.snd("star"); A.vib(40);
        for (let k = 0; k < p.carry; k++) A.items().push({ x: p.x, y: p.y, type: A.BEST(), t: 0, vx: rnd(-60, 60), vy: rnd(-60, 60) }); p.carry = 0; }
    }
    const dx = tx - p.x, dy = ty - p.y, ta = Math.atan2(dx, -dy); let da = ta - p.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; p.a += clamp(da, -2.5 * dt, 2.5 * dt);
    p.x += Math.sin(p.a) * sp * dt; p.y -= Math.cos(p.a) * sp * dt;
    // nicht durchs Eis schwimmen (unter Schollen durch ist erlaubt, aber nicht an Land)
    p.y = Math.min(p.y, LAND_Y - 60);
    if (p.type === "orca") { p.jumpT -= dt; if (p.jumpT <= 0 && p.jump <= 0) { p.jump = 1.4; p.jumpT = rnd(5, 10); } if (p.jump > 0) { p.jump -= dt; if (p.jump <= 0 || p.jump > 1.35) A.R3.fxSpray(p.x, p.y, 0, 12, true); } }
    if (p.life <= 0) W.preds.splice(i, 1);
  }
}

// ---------- Leistung: automatische Grafik & Akku-Sparmodus ----------
export function perf(dt, fpsNow) {
  const x = X(); W.autoT += dt;
  if (!x.autoGfx && W.autoT > 6 && W.autoT < 16) W.fps.push(1 / Math.max(dt, .001));
  if (!x.autoGfx && W.autoT >= 16 && W.fps.length > 20) {
    x.autoGfx = true; const avg = W.fps.reduce((a, b) => a + b, 0) / W.fps.length;
    if (avg < 28 && S().gfx !== "mittel") { A.setGfx("mittel"); A.toast("🖥️ Grafik automatisch auf „Mittel“ gestellt, damit es flüssig läuft.", 3); }
    else if (avg < 40 && S().gfx === "ultra") { A.setGfx("hoch"); A.toast("🖥️ Grafik automatisch auf „Hoch“ gestellt, damit es flüssig läuft.", 3); }
    A.save();
  }
}
export const battery = () => W.bat ? Math.round(W.bat.level * 100) + " %" + (W.bat.charging ? " ⚡" : "") : "unbekannt";
export function overlay(g, project, OW, OH) {
  const arrow = (x, y, col, label) => {
    const p = project(x, y, 0);
    if (p.x > 20 && p.x < OW - 20 && p.y > 130 && p.y < OH - 120) return p;
    const cx = OW / 2, cy = OH / 2, a = Math.atan2(p.y - cy, p.x - cx), ex = clamp(cx + Math.cos(a) * OW, 46, OW - 46), ey = clamp(cy + Math.sin(a) * OH, 170, OH - 140);
    g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = col; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 0); g.lineTo(-10, -14); g.lineTo(-4, 0); g.lineTo(-10, 14); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.font = "800 12px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 3; g.strokeText(label, ex, ey + 28); g.fillText(label, ex, ey + 28); return null;
  };
  const txt = (p, t, col) => { g.font = "800 14px system-ui"; g.textAlign = "center"; g.lineWidth = 3.5; g.strokeStyle = "#000"; g.strokeText(t, p.x, p.y); g.fillStyle = col; g.fillText(t, p.x, p.y); };
  const R = W.rescue;
  if (R && R.st === "sos") { const p = arrow(R.x, R.y, "#ff5252", "🆘 " + Math.ceil(R.t) + " s"); const q = project(R.x, R.y, 60); txt(q, "🆘 " + Math.floor(R.t / 60) + ":" + String(Math.ceil(R.t % 60)).padStart(2, "0") + " · Eis: " + R.left, "#ff8a80"); }
  const C = W.convoy;
  if (C && (C.st === "wartet" || C.st === "folgt")) { arrow(C.x, C.y, "#ffd54f", "🚢 Konvoi"); const q = project(C.x, C.y, 70); txt(q, (C.blocked && C.st === "folgt" ? "⛔ Eis im Weg! · " : "🚢 ") + Math.ceil(C.t) + " s", C.blocked ? "#ff8a80" : "#ffe082"); }
  // Tutorial-Pfeil
  if (X().tut < 99) { const st = TUT[X().tut]; const tg = st.target && st.target(); if (tg) { const p = arrow(tg.x, tg.y, "#69f0ae", ""); if (p) { const q = project(tg.x, tg.y, 30 + Math.sin(performance.now() / 200) * 6); g.fillStyle = "#69f0ae"; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x, q.y + 16); g.lineTo(q.x - 12, q.y); g.lineTo(q.x - 5, q.y); g.lineTo(q.x - 5, q.y - 16); g.lineTo(q.x + 5, q.y - 16); g.lineTo(q.x + 5, q.y); g.lineTo(q.x + 12, q.y); g.closePath(); g.fill(); g.stroke(); } } }
}
