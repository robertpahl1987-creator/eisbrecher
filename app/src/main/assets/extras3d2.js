// ================== 3D für Update 1: Forschungsschiff (Rettung), Konvoi, Eisberg-Kalben, Haie & Orcas ==================
import * as THREE from "./three.module.js";
import * as R3 from "./render3d.js";
import { world as W } from "./extras2.js";

const std = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
let root, rescueM, convoyM, calveMs = new Map(), preds = new Map(), beacon;

export function init() {
  root = new THREE.Group(); R3.ctx().scene.add(root);
  rescueM = makeResearchShip(); rescueM.visible = false; root.add(rescueM);
  convoyM = makeConvoy(); convoyM.visible = false; root.add(convoyM);
  R3.onRender(render);
}
function hull(len, wid, col, low) {
  const g = new THREE.Group(), sh = new THREE.Shape(); [[0, len / 2 + 8], [wid / 2, len / 2 - 6], [wid / 2, -len / 2], [-wid / 2, -len / 2], [-wid / 2, len / 2 - 6]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const ex = d => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2 }).rotateX(-Math.PI / 2);
  mesh(ex(6), std(low, .6), 0, -6, 0, g); mesh(ex(8), std(col, .4, .25), 0, 0, 0, g); mesh(ex(1).scale(.9, 1, .9), std(0xcfd8dc, .7), 0, 9, 0, g);
  return g;
}
function makeResearchShip() {
  const g = hull(56, 22, 0xff6f00, 0x37474f);
  mesh(new THREE.BoxGeometry(16, 10, 14), std(0xfafafa, .4), 0, 15, 8, g);
  mesh(new THREE.BoxGeometry(16.4, 2.6, 14.4), new THREE.MeshStandardMaterial({ color: 0x0d2a40, emissive: 0xffe08a, emissiveIntensity: .4 }), 0, 17, 8, g);
  mesh(new THREE.CylinderGeometry(.6, .6, 18, 6), std(0x90a4ae, .3, .7), 0, 28, 6, g);
  mesh(new THREE.SphereGeometry(3, 16, 10), std(0xffffff, .3), 0, 22, 14, g);
  // Notsignal
  beacon = mesh(new THREE.SphereGeometry(1.8, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 3 }), 0, 38, 6, g);
  const rc = mesh(new THREE.BoxGeometry(10, .6, 3), std(0xd50000), 0, 20.4, 8, g); mesh(new THREE.BoxGeometry(3, .6, 10), std(0xd50000), 0, 20.4, 8, g);
  return g;
}
function makeConvoy() {
  const g = hull(110, 30, 0x2e7d32, 0x7f0000);
  mesh(new THREE.BoxGeometry(24, 18, 26), std(0xeceff1, .4), 0, 18, 40, g);
  mesh(new THREE.BoxGeometry(24.4, 3, 26.4), new THREE.MeshStandardMaterial({ color: 0x0d2a40, emissive: 0xffe08a, emissiveIntensity: .3 }), 0, 24, 40, g);
  mesh(new THREE.CylinderGeometry(3.5, 4, 14, 14), std(0xffb300), 0, 33, 46, g);
  const cols = [0xe53935, 0x1e88e5, 0xfdd835, 0x8e24aa, 0x00897b, 0xfb8c00];
  for (let i = 0; i < 12; i++) mesh(new THREE.BoxGeometry(12, 7, 8), std(cols[i % 6], .55, .3), (i % 2 - .5) * 13, 13 + Math.floor(i / 6) * 7.2, -36 + (Math.floor(i / 2) % 3) * 17 + (i % 2) * .1, g);
  return g;
}
function makeShark() {
  const g = new THREE.Group(), m = std(0x78909c, .35, .1), w = std(0xeceff1, .5);
  mesh(new THREE.SphereGeometry(5, 16, 10), m, 0, -4, 0, g).scale.set(1, .8, 3.4);
  mesh(new THREE.SphereGeometry(4, 12, 8), w, 0, -6, -2, g).scale.set(.9, .5, 3);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(5, 0); fin.quadraticCurveTo(1, 3, -2, 9); fin.lineTo(0, 0);
  const f = mesh(new THREE.ExtrudeGeometry(fin, { depth: .8, bevelEnabled: false }).rotateY(Math.PI / 2), m, .4, -1, 2, g);
  const tail = new THREE.Group(); tail.position.set(0, -4, 16); g.add(tail); mesh(new THREE.BoxGeometry(.8, 10, 4), m, 0, 0, 2, tail);
  g.userData.tail = tail; return g;
}
function makeOrca() {
  const g = new THREE.Group(), b = std(0x111418, .3, .1), w = std(0xffffff, .4);
  mesh(new THREE.SphereGeometry(7, 18, 12), b, 0, 0, 0, g).scale.set(1, .85, 3.2);
  mesh(new THREE.SphereGeometry(6, 14, 10), w, 0, -2.5, -6, g).scale.set(.85, .55, 2.2);
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(1.6, 8, 6), w, sx * 4.8, 2.5, -13, g).scale.set(.6, .6, 1.6);
  const fin = mesh(new THREE.ConeGeometry(2.6, 12, 4), b, 0, 9, 2, g); fin.scale.set(.35, 1, 1);
  const tail = new THREE.Group(); tail.position.set(0, 0, 21); g.add(tail); mesh(new THREE.BoxGeometry(14, 1, 5), b, 0, 0, 3, tail);
  g.userData.tail = tail; return g;
}
function render(st) {
  const c = R3.ctx(), t = st.t;
  // Rettung
  const R = W.rescue; rescueM.visible = !!R;
  if (R) { rescueM.position.set(R.x, Math.sin(t * 1.2) * .6 - (R.st === "sos" ? 1.5 : 0), R.y); rescueM.rotation.set(R.st === "sos" ? .04 : 0, -R.a, R.st === "sos" ? Math.sin(t * .8) * .05 + .06 : 0);
    beacon.material.emissiveIntensity = Math.sin(t * 8) > 0 ? 4 : .2; if (R.st === "sos" && Math.random() < .15) c.fxSmoke(R.x, R.y, 40, 0, 0, 8); if (R.st === "heim" && Math.random() < .5) c.fxSpray(R.x + Math.sin(R.a) * 30, R.y - Math.cos(R.a) * 30, R.a, 1); }
  // Konvoi
  const C = W.convoy; convoyM.visible = !!C;
  if (C) { convoyM.position.set(C.x, Math.sin(t) * .6, C.y); convoyM.rotation.set(0, -C.a, Math.sin(t * .7) * .015); if (Math.random() < .25) c.fxSmoke(C.x - Math.sin(C.a) * 46, C.y + Math.cos(C.a) * 46, 50, 0, 6, 12); }
  // Kalben: Eisbrocken fällt vom Berg ins Wasser
  const seen = new Set();
  for (const k of W.calve) { let m = calveMs.get(k); if (!m) { m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: 0xe3f6ff, roughness: .3, clearcoat: .8, flatShading: true })); m.castShadow = true; m.scale.set(k.g.r * .32, k.g.r * .4, k.g.r * .28); c.zoneRoot.add(m); calveMs.set(k, m); }
    seen.add(k); const f = Math.min(1, k.t); m.position.set(k.x + Math.cos(k.a) * f * 25, k.h * (1 - f * f) - (k.t > 1 ? (k.t - 1) * 12 : 0), k.y + Math.sin(k.a) * f * 25); m.rotation.set(f * 1.2, k.a, f * .8); }
  calveMs.forEach((m, k) => { if (!seen.has(k)) { c.zoneRoot.remove(m); calveMs.delete(k); } });
  // Haie & Orcas
  const sp = new Set();
  for (const p of W.preds) { let m = preds.get(p); if (!m) { m = p.type === "hai" ? makeShark() : makeOrca(); root.add(m); preds.set(p, m); } sp.add(p);
    let y = p.type === "hai" ? -1.5 : -5, pitch = 0;
    if (p.jump > 0) { const k = 1 - p.jump / 1.4; y = -5 + Math.sin(k * Math.PI) * 30; pitch = Math.cos(k * Math.PI) * .7; }
    m.position.set(p.x, y + Math.sin(t * 3) * .4, p.y); m.rotation.set(pitch, -p.a, 0); m.userData.tail.rotation.y = Math.sin(t * (p.flee ? 14 : 7)) * .4;
    if (p.type === "hai" && Math.random() < .2) c.fxSpray(p.x + Math.sin(p.a) * 4, p.y - Math.cos(p.a) * 4, p.a + Math.PI, 1); }
  preds.forEach((m, p) => { if (!sp.has(p)) { root.remove(m); preds.delete(p); } });
}
