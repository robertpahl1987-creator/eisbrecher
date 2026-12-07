// ================== 3D für die Erweiterungen ==================
import * as THREE from "./three.module.js";
import * as R3 from "./render3d.js";
import { iceTex, rockTex, woodTex } from "./textures.js";
import { ZONES } from "./data.js";

const C = c => new THREE.Color(c);
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const std = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }

let root, zroot, driftMesh, chunkMesh, chunkData = [], giftBox, giftRib, freighter, contMesh, subMesh, krakenG = null, stationG = null;
const bears = new Map(), whales = new Map(), tugs = [], seals = [];
let bubbleT = 0, gischtT = 0, capT = 0;

export function init() {
  const c = R3.ctx();
  root = new THREE.Group(); c.scene.add(root);
  freighter = makeFreighter(); freighter.visible = false; root.add(freighter);
  subMesh = makeSub(); subMesh.visible = false; root.add(subMesh);
  // Geschenke auf Schollen
  giftBox = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 8, 9), std(0xd50000, .35, .1), 80); giftBox.castShadow = true; giftBox.frustumCulled = false; giftBox.count = 0;
  giftRib = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 8.6, 2.4), std(0xffd54f, .3, .7), 160); giftRib.frustumCulled = false; giftRib.count = 0;
  root.add(giftBox, giftRib);
  R3.onZone(buildZoneExtras); R3.onStation(buildStationExtras);
}
export function chunks(x, y, r, gold) {
  if (!chunkMesh) return;
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const k = chunkData.findIndex(d => !d.on); if (k < 0) return;
    const a = Math.random() * 6.283, s = 22 + Math.random() * 30;
    chunkData[k] = { on: true, x: x + Math.cos(a) * r * .35, y: y + Math.sin(a) * r * .35, vx: Math.cos(a) * s, vy: Math.sin(a) * s, rot: Math.random() * 6, vr: (Math.random() - .5) * 2, t: 0, life: 4 + Math.random() * 2, sc: (r / 36) * (.55 + Math.random() * .5), tilt: (Math.random() - .5) * .5 };
    chunkMesh.setColorAt(k, tmpC.set(gold ? "#ffd54f" : "#ffffff"));
  }
  if (chunkMesh.instanceColor) chunkMesh.instanceColor.needsUpdate = true;
}

// ---------- Zone ----------
function buildZoneExtras(zi) {
  const c = R3.ctx(), z = ZONES[zi];
  zroot = c.zoneRoot; bears.clear(); whales.clear(); seals.length = 0; if (krakenG) { krakenG = null; }
  const it = iceTex(1 + zi), m = it.map.clone(), n = it.normal.clone(); m.needsUpdate = n.needsUpdate = true; m.repeat.set(1 / 64, 1 / 64); n.repeat.set(1 / 64, 1 / 64);
  const mat = new THREE.MeshPhysicalMaterial({ color: C(z.ice[1]).lerp(C("#ffffff"), .4), map: m, normalMap: n, roughness: .3, clearcoat: .8, clearcoatRoughness: .12 });
  // Treibeis
  driftMesh = new THREE.InstancedMesh(c.iceGeo || new THREE.CylinderGeometry(30, 30, 12, 7), mat, 48); driftMesh.count = 0; driftMesh.castShadow = driftMesh.receiveShadow = true; driftMesh.frustumCulled = false; zroot.add(driftMesh);
  if (c.iceGeo) { const cols = c.iceGeo.attributes.color; if (cols) driftMesh.material.vertexColors = true; }
  // Eisbrocken
  const sh = new THREE.Shape(); const pts = 7; for (let i = 0; i < pts; i++) { const a = i / pts * 6.283, r = 9 * (.7 + Math.random() * .3); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const cg = new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 1, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -2.5, 0);
  chunkMesh = new THREE.InstancedMesh(cg, mat.clone(), 140); chunkMesh.material.vertexColors = false; chunkMesh.castShadow = true; chunkMesh.frustumCulled = false; chunkMesh.setColorAt(0, tmpC.set(1, 1, 1));
  chunkData = []; for (let i = 0; i < 140; i++) { chunkMesh.setMatrixAt(i, ZERO); chunkData.push({ on: false }); } zroot.add(chunkMesh);
  tugs.forEach(t => root.remove(t)); tugs.length = 0;
}

// ---------- Station: Export-Kai, Labor, Forscher-Basis, Weihnachtsdeko ----------
function buildStationExtras(bld) {
  const c = R3.ctx(), st = c.stationRoot; stationG = new THREE.Group(); st.add(stationG);
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb0bec5, map: rockTex(88).map, normalMap: rockTex(88).normal, roughness: .9 });
  if (bld.exportkai) {
    mesh(new THREE.BoxGeometry(230, 16, 40), concrete, 1000, 0, 2420, stationG);
    for (let x = 900; x <= 1100; x += 40) mesh(new THREE.CylinderGeometry(2.4, 3, 5, 10), std(0x263238, .4, .6), x, 10, 2403, stationG);
    // Containerkran
    const g = new THREE.Group(); g.position.set(1045, 8, 2425); stationG.add(g); const y = std(0x1565c0, .4, .5);
    for (const [x, z] of [[-14, -10], [14, -10], [-14, 10], [14, 10]]) mesh(new THREE.BoxGeometry(3, 70, 3), y, x, 35, z, g);
    mesh(new THREE.BoxGeometry(34, 5, 90), y, 0, 72, -25, g); mesh(new THREE.BoxGeometry(12, 8, 12), std(0xeceff1), 0, 66, -45, g);
    const l = R3.labelSprite("EXPORT-KAI", "#bbdefb", 12); l.position.set(990, 50, 2425); stationG.add(l);
  }
  if (bld.labor) {
    const [lbx, lbz] = R3.P("labor", 930, 2600); const g = new THREE.Group(); g.position.set(lbx, 8, lbz); stationG.add(g);
    mesh(new THREE.BoxGeometry(70, 22, 34), std(0xeceff1, .4), 0, 11, 0, g);
    mesh(new THREE.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xb0bec5, .2, .8), 18, 22, 0, g);
    mesh(new THREE.CylinderGeometry(.8, .8, 26, 6), std(0x90a4ae, .3, .7), -25, 35, 0, g);
    mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2 }), -25, 49, 0, g);
    for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(10, 7, 1), new THREE.MeshStandardMaterial({ color: 0x263238, emissive: 0x80deea, emissiveIntensity: .5 }), -24 + i * 13, 12, -17.2, g);
    const l = R3.labelSprite("LABOR", "#e0f7fa", 12); l.position.set(lbx, 60, lbz); stationG.add(l);
  }
  if (bld.forscher) {
    const [fbx, fbz] = R3.P("forscher", 175, 2490); const g = new THREE.Group(); g.position.set(fbx, 8, fbz); stationG.add(g);
    for (const [x, z, r] of [[0, 0, 14], [24, 8, 10], [-20, 10, 9]]) mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xff7043, .5), x, 0, z, g);
    mesh(new THREE.CylinderGeometry(.6, .6, 30, 6), std(0x90a4ae), 0, 22, 0, g);
    const fl = mesh(new THREE.PlaneGeometry(10, 6), new THREE.MeshStandardMaterial({ color: 0x1565c0, side: THREE.DoubleSide }), 5, 34, 0, g);
    mesh(new THREE.ConeGeometry(4, 8, 12).rotateX(Math.PI / 2), std(0xeceff1, .3, .5), 14, 18, -8, g);
    const l = R3.labelSprite("FORSCHER", "#ffe0b2", 12); l.position.set(fbx, 48, fbz); stationG.add(l);
  }
  if (new Date().getMonth() === 11) {
    // Weihnachtsbaum mit Lichtern, Schneemann
    const [tbx, tbz] = R3.P("baum", 530, 2590); const g = new THREE.Group(); g.position.set(tbx, 8, tbz); stationG.add(g);
    mesh(new THREE.CylinderGeometry(3, 4, 12, 8), std(0x4e342e), 0, 6, 0, g);
    for (let k = 0; k < 4; k++) mesh(new THREE.ConeGeometry(26 - k * 5.5, 22, 12), std(0x1b5e20, .8), 0, 18 + k * 13, 0, g);
    mesh(new THREE.OctahedronGeometry(5), new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffc400, emissiveIntensity: 2 }), 0, 72, 0, g);
    const cols = [0xff1744, 0xffea00, 0x2979ff, 0x00e676, 0xff9100];
    for (let i = 0; i < 40; i++) { const h = 14 + Math.random() * 50, r = (26 - (h - 14) / 13 * 5.5) * .85, a = Math.random() * 6.28; const b = mesh(new THREE.SphereGeometry(1.4, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % 5], emissive: cols[i % 5], emissiveIntensity: 1.5 }), Math.cos(a) * r * (1 - (h - 14) / 70), h, Math.sin(a) * r * (1 - (h - 14) / 70), g); b.castShadow = false; b.userData.blink = i; }
    stationG.userData.tree = g;
    const [sbx, sbz] = R3.P("schneemann", 680, 2595); const sm = new THREE.Group(); sm.position.set(sbx, 8, sbz); stationG.add(sm); const w = std(0xffffff, .9);
    mesh(new THREE.SphereGeometry(10, 16, 12), w, 0, 9, 0, sm); mesh(new THREE.SphereGeometry(7, 16, 12), w, 0, 22, 0, sm); mesh(new THREE.SphereGeometry(5, 16, 12), w, 0, 32, 0, sm);
    mesh(new THREE.ConeGeometry(1.2, 6, 8).rotateX(-Math.PI / 2), std(0xff6d00), 0, 32, -7, sm);
    mesh(new THREE.CylinderGeometry(4, 4, 6, 14), std(0x212121), 0, 39, 0, sm); mesh(new THREE.CylinderGeometry(6, 6, .8, 14), std(0x212121), 0, 36.4, 0, sm);
    mesh(new THREE.TorusGeometry(5.5, 1.2, 6, 16).rotateX(Math.PI / 2), std(0xd50000), 0, 27, 0, sm);
  }
}

// ---------- Modelle ----------
function makeBear() {
  const g = new THREE.Group(), w = std(0xf5f5f0, .85), d = std(0x111111, .4);
  mesh(new THREE.CapsuleGeometry(5, 10, 6, 12).rotateX(Math.PI / 2), w, 0, 8, 0, g);
  mesh(new THREE.SphereGeometry(4.2, 14, 10), w, 0, 11, -10, g);
  mesh(new THREE.CapsuleGeometry(1.8, 3, 4, 8).rotateX(Math.PI / 2), w, 0, 10, -14.5, g);
  mesh(new THREE.SphereGeometry(.9, 8, 6), d, 0, 10.5, -17, g);
  for (const sx of [-1, 1]) { mesh(new THREE.SphereGeometry(1.2, 8, 6), w, sx * 2.6, 14.5, -9.5, g); mesh(new THREE.SphereGeometry(.5, 6, 4), d, sx * 1.6, 12.4, -13.2, g); }
  const legs = []; for (const [x, z] of [[-3, -6], [3, -6], [-3, 6], [3, 6]]) legs.push(mesh(new THREE.CylinderGeometry(1.6, 1.8, 7, 8), w, x, 3.5, z, g));
  g.userData.legs = legs; g.scale.setScalar(1.15); return g;
}
function makeWhale() {
  const g = new THREE.Group(), b = std(0x37474f, .35, .1), wh = std(0xcfd8dc, .5);
  mesh(new THREE.SphereGeometry(10, 24, 16), b, 0, 0, 0, g).scale.set(1, .75, 3.4);
  mesh(new THREE.SphereGeometry(9, 20, 12), wh, 0, -2.5, -8, g).scale.set(.95, .6, 2.4);
  for (const sx of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(14, 1.2, 5), b, sx * 11, -3, -10, g); f.rotation.z = sx * -.4; }
  const tail = new THREE.Group(); tail.position.set(0, 0, 32); g.add(tail);
  mesh(new THREE.BoxGeometry(26, 1.4, 7), b, 0, 0, 3, tail).scale.set(1, 1, 1);
  g.userData.tail = tail; return g;
}
function makeTentacle() {
  const g = new THREE.Group(), m = std(0x8e2453, .4, .1), s = std(0xf8bbd0, .5);
  const segs = []; for (let i = 0; i < 11; i++) { const r = 7 - i * .5; const o = mesh(new THREE.SphereGeometry(r, 12, 8), m, 0, 0, 0, g); if (i % 2 === 0 && i > 1) mesh(new THREE.SphereGeometry(r * .35, 6, 4), s, 0, 0, -r * .8, o); segs.push(o); }
  g.userData.segs = segs; return g;
}
function makeKraken() {
  const g = new THREE.Group(), m = std(0x7b1fa2, .35, .1);
  const head = mesh(new THREE.SphereGeometry(32, 28, 20), m, 0, 0, 0, g); head.scale.set(1, .8, 1.15);
  for (const sx of [-1, 1]) { mesh(new THREE.SphereGeometry(7, 14, 10), std(0xffeb3b, .2), sx * 15, 12, -26, g); mesh(new THREE.SphereGeometry(3.4, 10, 8), std(0x000000, .2), sx * 15, 13, -31.5, g); }
  g.userData.head = head; g.userData.ten = []; return g;
}
function makeFreighter() {
  const g = new THREE.Group(), hullM = std(0x0d47a1, .45, .3), red = std(0xb71c1c, .6), wh = std(0xeceff1, .4);
  const sh = new THREE.Shape(); [[-90, -20], [70, -20], [92, 0], [70, 20], [-90, 20]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const ex = d => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2 }).rotateX(-Math.PI / 2);
  mesh(ex(8), red, 0, -8, 0, g); mesh(ex(10), hullM, 0, 0, 0, g);
  mesh(new THREE.BoxGeometry(170, 1, 36), std(0x546e7a, .7), -6, 11.4, 0, g);
  const brg = new THREE.Group(); brg.position.set(-75, 12, 0); g.add(brg);
  mesh(new THREE.BoxGeometry(22, 24, 34), wh, 0, 12, 0, brg); mesh(new THREE.BoxGeometry(22.4, 3, 34.4), new THREE.MeshStandardMaterial({ color: 0x0d2a40, emissive: 0xffe08a, emissiveIntensity: .3 }), 0, 20, 0, brg);
  mesh(new THREE.CylinderGeometry(4, 4.5, 16, 16), std(0xff6f00), -6, 30, 0, brg);
  // Container (werden beim Beladen aufgestapelt) – Bug zeigt nach -X
  contMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(18, 8, 9), std(0xffffff, .55, .3), 60); contMesh.castShadow = true; contMesh.frustumCulled = false; contMesh.count = 0;
  const cols = ["#e53935", "#1e88e5", "#43a047", "#fb8c00", "#8e24aa", "#00897b", "#fdd835"];
  for (let i = 0; i < 60; i++) { const L = Math.floor(i / 24), j = i % 24, x = -40 + (j % 6) * 19, z = -14 + Math.floor(j / 6) * 9.4; tmpM.compose(tmpV.set(x, 16 + L * 8.2, z), tmpQ.identity(), tmpS.set(1, 1, 1)); contMesh.setMatrixAt(i, tmpM); contMesh.setColorAt(i, tmpC.set(cols[(i * 5) % 7])); }
  g.add(contMesh); g.rotation.y = Math.PI;  // Bug nach Westen
  return g;
}
function makeTug() {
  const g = new THREE.Group(), red = std(0xd84315, .45, .2);
  const sh = new THREE.Shape(); [[0, 15], [7, 8], [7, -11], [-7, -11], [-7, 8]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  mesh(new THREE.ExtrudeGeometry(sh, { depth: 6, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 1 }).rotateX(-Math.PI / 2), red, 0, -2, 0, g);
  mesh(new THREE.BoxGeometry(9, 7, 8), std(0xfafafa, .4), 0, 8, 2, g);
  mesh(new THREE.BoxGeometry(9.2, 2, 8.2), new THREE.MeshStandardMaterial({ color: 0x0d2a40, emissive: 0xffe08a, emissiveIntensity: .2 }), 0, 10, 2, g);
  mesh(new THREE.CylinderGeometry(1.6, 1.8, 6, 10), std(0x212121), 0, 13, 6, g);
  mesh(new THREE.TorusGeometry(8.2, 1.2, 6, 20).rotateX(Math.PI / 2), std(0x212121, .9), 0, 3, 1, g).scale.set(1, 1.5, 1);
  const load = mesh(new THREE.BoxGeometry(7, 3, 5), std(0x4fc3f7, .3), 0, 6, -7, g); g.userData.load = load;
  return g;
}
function makeSub() {
  const g = new THREE.Group(), y = std(0xffd600, .35, .3);
  mesh(new THREE.CapsuleGeometry(5, 16, 8, 16).rotateX(Math.PI / 2), y, 0, 0, 0, g);
  mesh(new THREE.BoxGeometry(4, 6, 7), y, 0, 6, -1, g);
  mesh(new THREE.CylinderGeometry(.5, .5, 6, 6), std(0x424242), 0, 11, -2, g);
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(1.8, 10, 8), std(0x80deea, .1, .5), sx * 4.6, 1, -7, g);
  mesh(new THREE.BoxGeometry(10, 1, 3), y, 0, 0, 12, g);
  const crate = mesh(new THREE.BoxGeometry(7, 6, 7), std(0x8d6e63, .8), 0, -8, 0, g); g.userData.crate = crate;
  return g;
}

// ---------- Bild für Bild ----------
export function render(st, X) {
  const c = R3.ctx(), t = st.t, dt = st.dt, W = X.W;
  if (!zroot || zroot !== c.zoneRoot) return;
  // Wetter: Wellenhöhe & Spiegelungen
  c.waterMat.normalScale.set(W.wv.ns, W.wv.ns); c.waterMat.roughness = W.wv.ns < .35 ? .01 : .04;
  if (W.weather === "wind" && Math.random() < .25) { const p = c.camTarget; c.fxRing(p.x + (Math.random() - .5) * 500, p.z + (Math.random() - .5) * 700, 6, 1.2); }
  // Gischt am Bug
  const sh = st.ship, sc = c.ship.scale.x, hx = Math.sin(sh.a), hy = -Math.cos(sh.a);
  if (sh.sp > 60) { gischtT -= dt; if (gischtT <= 0) { gischtT = .03; const bx = sh.x + hx * 40 * sc, by = sh.y + hy * 40 * sc, n = Math.min(4, Math.ceil(sh.sp / 80)); c.fxSpray(bx, by, sh.a + 1.4, n); c.fxSpray(bx, by, sh.a - 1.4, n); if (Math.random() < .15) c.fxRing(bx, by, 6 * sc, .7); } }
  // Treibeis
  if (driftMesh) { driftMesh.count = Math.min(48, W.drift.length); W.drift.forEach((d, i) => { if (i >= 48) return; if (!d.alive) { driftMesh.setMatrixAt(i, ZERO); return; } const s = d.r / 36, dmg = 1 - d.hp / d.max; tmpQ.setFromEuler(tmpE.set(Math.sin(t + i) * .02, d.rot, 0)); tmpM.compose(tmpV.set(d.x + (d.hit > 0 ? (Math.random() - .5) * 2 : 0), Math.sin(t * 1.3 + i) * .8 - dmg * 4, d.y), tmpQ, tmpS.set(s, 1, s)); driftMesh.setMatrixAt(i, tmpM); }); driftMesh.instanceMatrix.needsUpdate = true; }
  // Eisbrocken
  if (chunkMesh) { for (let i = 0; i < chunkData.length; i++) { const d = chunkData[i]; if (!d.on) continue; d.t += dt; if (d.t > d.life) { d.on = false; chunkMesh.setMatrixAt(i, ZERO); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= Math.pow(.35, dt); d.vy *= Math.pow(.35, dt); d.rot += d.vr * dt;
      const sink = Math.max(0, d.t - (d.life - 1.5)) / 1.5, s = d.sc * (1 - sink * .4);
      tmpQ.setFromEuler(tmpE.set(d.tilt + Math.sin(t * 2 + i) * .08, d.rot, Math.cos(t * 1.7 + i) * .08)); tmpM.compose(tmpV.set(d.x, Math.sin(t * 2.5 + i) * .6 - sink * 7, d.y), tmpQ, tmpS.set(s, s, s)); chunkMesh.setMatrixAt(i, tmpM); }
    chunkMesh.instanceMatrix.needsUpdate = true; }
  // Eisbären
  const seenB = new Set();
  for (const br of W.bears) { let m = bears.get(br); if (!m) { m = makeBear(); zroot.add(m); bears.set(br, m); } seenB.add(br);
    let x = br.x, y = br.y, h = 9;
    if (br.swim) h = -4 + Math.sin(t * 4) * .5;
    else if (br.jump > 0 && br.from) { const k = 1 - br.jump; x = br.from.x + (br.x - br.from.x) * k; y = br.from.y + (br.y - br.from.y) * k; h = 9 + Math.sin(k * Math.PI) * 14; }
    m.position.set(x, h, y); m.rotation.y = -br.a; const walk = br.swim ? Math.sin(t * 8) : br.jump > 0 ? .5 : Math.sin(t * 2) * .15; m.userData.legs.forEach((l, i) => l.rotation.x = (i % 2 ? 1 : -1) * walk * .5); }
  bears.forEach((m, br) => { if (!seenB.has(br)) { zroot.remove(m); bears.delete(br); } });
  // Kraken
  if (W.kraken) { const k = W.kraken;
    if (!krakenG) { krakenG = makeKraken(); zroot.add(krakenG); for (let i = 0; i < 6; i++) { const te = makeTentacle(); zroot.add(te); krakenG.userData.ten.push(te); } }
    krakenG.position.set(k.x, -38 + k.rise * 26 + Math.sin(t * 1.5) * 2, k.y); krakenG.userData.head.rotation.y = Math.sin(t * .5) * .3;
    k.ten.forEach((te, i) => { const g = krakenG.userData.ten[i]; g.position.set(te.x, -te.sink * 70 - (1 - k.rise) * 60, te.y); const segs = g.userData.segs, slam = te.slam > 0 ? Math.sin((1 - te.slam / .8) * Math.PI) : 0, out = Math.atan2(te.x - k.x, -(te.y - k.y));
      segs.forEach((s, j) => { const f = j / segs.length, bend = Math.sin(t * 2 + i + f * 3) * 8 * f + slam * 40 * f * f; s.position.set(Math.sin(out) * bend, j * 5.5 * (1 - slam * .6 * f), -Math.cos(out) * bend); });
      g.children.forEach(ch => { if (ch.material) ch.material.emissive && ch.material.emissive.setRGB(te.hit > 0 ? .6 : 0, 0, 0); }); });
  } else if (krakenG) { krakenG.userData.ten.forEach(g => zroot.remove(g)); zroot.remove(krakenG); krakenG = null; }
  // Wale
  const seenW = new Set();
  for (const w of W.whales) { let m = whales.get(w); if (!m) { m = makeWhale(); zroot.add(m); whales.set(w, m); } seenW.add(w);
    const p = w.t / w.life, arc = Math.sin(Math.min(1, p * 1.1) * Math.PI);
    m.position.set(w.x, -22 + arc * 20, w.y); m.rotation.set(Math.cos(p * Math.PI) * .25, -w.a, 0); m.userData.tail.rotation.x = Math.sin(t * 2) * .3 + (p > .8 ? (p - .8) * 6 : 0);
    if (p > .25 && p < .55 && Math.random() < .5) c.fxSpray(w.x - Math.sin(w.a) * 8, w.y + Math.cos(w.a) * 8, 0, 4, true); }
  whales.forEach((m, w) => { if (!seenW.has(w)) { zroot.remove(m); whales.delete(w); } });
  // Robben auf den Eisbergen
  if (!seals.length && W.seals.length) for (const s of W.seals) { const m = c.makeAnimal("robbe", zroot); m.position.set(s.x, s.h, s.y); m.rotation.y = -s.a; m.scale.setScalar(1.3); seals.push({ m, s }); }
  seals.forEach(({ m, s }, i) => m.rotation.z = Math.sin(t * 1.5 + s.ph) * .06);
  // Frachter
  const f = W.freighter; freighter.visible = f.st !== "weg";
  if (freighter.visible) { freighter.position.set(f.x, Math.sin(t * .8) * .6, X.FR.y); freighter.rotation.z = Math.sin(t * .6) * .006; contMesh.count = Math.round(60 * f.loaded / Math.max(1, f.need)); contMesh.instanceMatrix.needsUpdate = true; if (contMesh.instanceColor) contMesh.instanceColor.needsUpdate = true;
    if (Math.random() < .3) c.fxSmoke(f.x + 75, X.FR.y + 6, 60, 10, -3, 16); }
  // Schlepper
  while (tugs.length < W.tugs.length) { const m = makeTug(); root.add(m); tugs.push(m); }
  while (tugs.length > W.tugs.length) root.remove(tugs.pop());
  tugs.forEach((m, i) => { const g = W.tugs[i]; m.position.set(g.x, Math.sin(t * 2 + i) * .4, g.y); m.rotation.set(0, -g.a, Math.sin(t * 1.6 + i) * .03); m.userData.load.visible = g.carry.length > 0; if (g.sp > 30 && Math.random() < .4) c.fxSpray(g.x + Math.sin(g.a) * 15, g.y - Math.cos(g.a) * 15, g.a + (Math.random() < .5 ? 1.3 : -1.3), 1); if (Math.random() < .15) c.fxSmoke(g.x - Math.sin(g.a) * 6, g.y + Math.cos(g.a) * 6, 18, 0, 5, 6); });
  // Versunkene Kisten: Blasen
  bubbleT -= dt; if (bubbleT <= 0) { bubbleT = .25; for (const sp of W.spots) { if (Math.abs(sp.x - c.camTarget.x) < 400 && Math.abs(sp.y - c.camTarget.z) < 600) { c.fxSpray(sp.x + (Math.random() - .5) * 10, sp.y + (Math.random() - .5) * 10, 0, 1, true); if (Math.random() < .3) c.fxRing(sp.x, sp.y, 4, 1); } } }
  // U-Boot
  if (W.sub) { const sp = W.sub.spot, k = W.sub.t; subMesh.visible = true; const depth = k < 1 ? -k * 30 : k > 4 ? -30 + (k - 4) * 30 : -30; subMesh.position.set(sp.x + 22, depth, sp.y); subMesh.rotation.y = t * .3; subMesh.userData.crate.visible = k > 3; if (k < 1 || k > 4) c.fxSpray(sp.x + 22, sp.y, 0, 2, true); }
  else subMesh.visible = false;
  // Geschenke
  if (X.xmas) { let n = 0; for (const b of st.blocks) { if (!b.gift || !b.alive || n >= 80) continue; tmpQ.setFromEuler(tmpE.set(0, b.rot, 0)); tmpM.compose(tmpV.set(b.x, 13 + Math.sin(t * 2 + b.x) * .5, b.y), tmpQ, tmpS.set(1, 1, 1)); giftBox.setMatrixAt(n, tmpM); giftRib.setMatrixAt(n * 2, tmpM);
      tmpQ.setFromEuler(tmpE.set(0, b.rot + Math.PI / 2, 0)); tmpM.compose(tmpV, tmpQ, tmpS); giftRib.setMatrixAt(n * 2 + 1, tmpM); n++; }
    giftBox.count = n; giftRib.count = n * 2; giftBox.instanceMatrix.needsUpdate = giftRib.instanceMatrix.needsUpdate = true;
    if (stationG && stationG.userData.tree) stationG.userData.tree.children.forEach(o => { if (o.userData.blink !== undefined) o.material.emissiveIntensity = Math.sin(t * 3 + o.userData.blink) > 0 ? 2.2 : .3; }); }
  else { giftBox.count = 0; giftRib.count = 0; }
}
