// ================== 3D für Update 2: Produktionsgebäude, Hafenstadt, Mitarbeiter-Figuren ==================
import * as THREE from "./three.module.js";
import * as R3 from "./render3d.js";
import { CHAINS, SPECIALS, world as W, townLevel, houses, pos } from "./extras3.js";
import { corrugatedTex, woodTex } from "./textures.js";

const std = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
let root, town = null, lastKey = "", workers = [], getState, wins = [], smokeSpots = [];

export function init(stateFn) { getState = stateFn; root = new THREE.Group(); R3.ctx().scene.add(root); R3.onRender(render); }
function roof(w, d, h, col, parent, x, y, z) { const m = mesh(new THREE.CylinderGeometry(w * .62, w * .62, d, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(col, .7), x, y, z, parent); m.scale.set(1, h / (w * .62) * .5 + .2, 1); return m; }
function house(x, z, i, parent) {
  const cols = [0xc62828, 0xf9a825, 0x1565c0, 0x2e7d32, 0xef6c00, 0x6a1b9a, 0x00838f], col = cols[i % cols.length];
  const g = new THREE.Group(); g.position.set(x, 8, z); g.rotation.y = (i % 2) * .08 - .04; parent.add(g);
  const w = 34 + (i % 3) * 4, d = 26, h = 18 + (i % 2) * 6;
  const wt = woodTex(), m = wt.map.clone(); m.needsUpdate = true; m.repeat.set(.02, .05); m.rotation = Math.PI / 2;
  mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, map: m, roughness: .8 }), 0, h / 2, 0, g);
  const roofCols = [0x37474f, 0x8d2f2f, 0x1b5e20, 0x4e342e, 0x283593];
  roof(w + 4, d + 6, 12, roofCols[(i * 3) % 5], g, 0, h + 4, 0);
  mesh(new THREE.BoxGeometry(w * .35, 1.2, d + 7), std(0xffffff, .9), 0, h + 9.6, 0, g);   // Schnee auf dem Dachfirst
  const win = new THREE.MeshStandardMaterial({ color: 0x263238, emissive: 0xffd180, emissiveIntensity: .1 }); wins.push(win);
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(6, 6, .8), win, sx * w * .28, h * .55, -d / 2 - .3, g);
  mesh(new THREE.BoxGeometry(6, 10, .8), std(0x4e342e), 0, 5, -d / 2 - .3, g);
  mesh(new THREE.BoxGeometry(4, 10, 4), std(0x6d4c41), w * .3, h + 10, 4, g);
  smokeSpots.push([x + w * .3, z + 4, h + 26]);
}
function special(sp, parent) {
  const g = new THREE.Group(); g.position.set(sp.x, 8, sp.z); parent.add(g);
  const win = new THREE.MeshStandardMaterial({ color: 0x263238, emissive: 0xffd180, emissiveIntensity: .1 }); wins.push(win);
  if (sp.id === "kneipe") { mesh(new THREE.BoxGeometry(50, 22, 32), std(0x5d4037, .8), 0, 11, 0, g); roof(54, 38, 14, 0x1b5e20, g, 0, 26, 0); for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(8, 7, .8), win, -14 + i * 14, 12, -16.3, g); mesh(new THREE.CylinderGeometry(4, 4, 8, 14), std(0x8d6e63), 30, 4, -10, g); }
  if (sp.id === "schule") { mesh(new THREE.BoxGeometry(60, 26, 34), std(0xffb74d, .6), 0, 13, 0, g); roof(64, 40, 14, 0x5d4037, g, 0, 30, 0); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(8, 8, .8), win, -21 + i * 14, 14, -17.3, g); mesh(new THREE.CylinderGeometry(.6, .6, 22, 6), std(0x9e9e9e), 0, 47, 0, g); }
  if (sp.id === "rathaus") { mesh(new THREE.BoxGeometry(70, 30, 40), std(0xeceff1, .5), 0, 15, 0, g); roof(74, 46, 16, 0x1565c0, g, 0, 36, 0); mesh(new THREE.BoxGeometry(14, 30, 14), std(0xeceff1, .5), 0, 45, 0, g); mesh(new THREE.ConeGeometry(10, 18, 4), std(0x1565c0, .5), 0, 69, 0, g); mesh(new THREE.CircleGeometry(4, 20), std(0xffffff), 0, 50, -7.2, g).rotation.y = Math.PI; for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(7, 10, .8), win, -26 + i * 13, 15, -20.3, g); }
  if (sp.id === "werfthalle") { const ct = corrugatedTex(), cm = ct.map.clone(); cm.needsUpdate = true; cm.repeat.set(3, 1); mesh(new THREE.BoxGeometry(110, 40, 60), new THREE.MeshStandardMaterial({ color: 0x546e7a, map: cm, roughness: .5, metalness: .4 }), 0, 20, 0, g); const r = mesh(new THREE.CylinderGeometry(31, 31, 110, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), std(0x78909c, .4, .6), 0, 40, 0, g); r.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(50, 32, 1), std(0x263238), 0, 16, -30.5, g); }
  if (sp.id === "kirche") { mesh(new THREE.BoxGeometry(34, 26, 50), std(0xf5f5f5, .7), 0, 13, 0, g); roof(38, 54, 18, 0x8d2f2f, g, 0, 30, 0); mesh(new THREE.BoxGeometry(14, 40, 14), std(0xf5f5f5, .7), 0, 20, -30, g); mesh(new THREE.ConeGeometry(10, 26, 4), std(0x8d2f2f, .6), 0, 53, -30, g); mesh(new THREE.CircleGeometry(4, 16), new THREE.MeshStandardMaterial({ color: 0x4fc3f7, emissive: 0x4fc3f7, emissiveIntensity: .4 }), 0, 30, -37.1, g).rotation.y = Math.PI; }
  const l = R3.labelSprite(sp.name, "#fff8e1", 10); l.position.set(sp.x, 85, sp.z); parent.add(l);
}
function chainBuilding(k, lv, parent) {
  const d = CHAINS[k], p = pos(k), g = new THREE.Group(); g.position.set(p.x, 8, p.z); parent.add(g);
  const win = new THREE.MeshStandardMaterial({ color: 0x263238, emissive: 0xffd180, emissiveIntensity: .1 }); wins.push(win);
  const ct = corrugatedTex(), cm = ct.map.clone(), cn = ct.normal.clone(); cm.needsUpdate = cn.needsUpdate = true; cm.repeat.set(1.5, 1); cn.repeat.set(1.5, 1);
  const wall = col => new THREE.MeshStandardMaterial({ color: col, map: cm, normalMap: cn, roughness: .5, metalness: .3 });
  if (k === "wasserwerk") { mesh(new THREE.BoxGeometry(50, 22, 34), wall(0x0288d1), 0, 11, 0, g); for (const sx of [-1, 1]) mesh(new THREE.CylinderGeometry(9, 9, 34, 20), std(0xb0bec5, .3, .8), sx * 20, 17, 26, g); }
  if (k === "konserven") { mesh(new THREE.BoxGeometry(56, 24, 36), wall(0xef6c00), 0, 12, 0, g); for (let i = 0; i < 3; i++) roof(18, 38, 10, 0xeceff1, g, -18 + i * 18, 27, 0); mesh(new THREE.CylinderGeometry(4, 4.5, 30, 14), std(0x616161), 22, 30, 10, g); smokeSpots.push([p.x + 22, p.z + 10, 55]); }
  if (k === "schmuck") { mesh(new THREE.BoxGeometry(44, 22, 30), std(0x6a1b9a, .5), 0, 11, 0, g); roof(48, 36, 12, 0x311b92, g, 0, 26, 0); mesh(new THREE.OctahedronGeometry(7), new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x00e5ff, emissiveIntensity: .8, roughness: .1, metalness: .3 }), 0, 44, 0, g).userData.spin = 1; }
  if (k === "museum") { mesh(new THREE.BoxGeometry(80, 26, 44), std(0xeeeeee, .5), 0, 13, 0, g); mesh(new THREE.BoxGeometry(86, 4, 50), std(0xbdbdbd, .5), 0, 28, 0, g); const r = roof(86, 50, 14, 0xbdbdbd, g, 0, 36, 0); for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(2.4, 2.8, 26, 12), std(0xffffff, .4), -30 + i * 12, 13, -24, g); }
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(7, 6, .8), win, -12 + i * 12, 10, -18.5 - (k === "museum" ? 4 : 0), g);
  // Stufen-Sterne
  const l = R3.labelSprite(d.name + " " + "★".repeat(lv), "#fff3e0", 10); l.position.set(p.x, 66, p.z); parent.add(l);
}
function rebuild(st) {
  const s = st.S, key = JSON.stringify(s.ex3.chain) + JSON.stringify(s.ex3.layout) + townLevel();
  if (key === lastKey && town) return; lastKey = key;
  if (town) { town.traverse(o => { if (o.geometry) o.geometry.dispose(); }); root.remove(town); }
  town = new THREE.Group(); root.add(town); wins = []; smokeSpots = [];
  for (const k in CHAINS) if (s.ex3.chain[k]) chainBuilding(k, s.ex3.chain[k], town);
  const tl = townLevel(), h = houses();
  for (const sp of SPECIALS) if (tl >= sp.lv) special(sp, town);
  for (let i = 0; i < h; i++) house(80 + (i % 14) * 75 + ((i / 14 | 0) % 2) * 20, i < 14 ? 2790 : 2850, i, town);
  // Wege und Laternen
  if (h > 0) { mesh(new THREE.BoxGeometry(1150, .6, 16), std(0x9e9e9e, .95), 600, 10.4, 2760, town); for (let x = 80; x < 1150; x += 110) { mesh(new THREE.CylinderGeometry(.6, .8, 16, 6), std(0x263238, .4, .6), x, 18, 2770, town); const lamp = mesh(new THREE.SphereGeometry(1.8, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe082, emissiveIntensity: .2 }), x, 26.5, 2770, town); wins.push(lamp.material); } }
}
function makeWorker(col) {
  const g = new THREE.Group(), body = std(col, .6), skin = std(0xffcc80, .7), dark = std(0x37474f, .7);
  mesh(new THREE.CapsuleGeometry(2, 4, 4, 8), body, 0, 7, 0, g);
  mesh(new THREE.SphereGeometry(1.8, 10, 8), skin, 0, 11.5, 0, g);
  mesh(new THREE.SphereGeometry(2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffd600, .4), 0, 12.2, 0, g);
  const legs = [mesh(new THREE.CylinderGeometry(.7, .7, 4.5, 6), dark, -.9, 2.4, 0, g), mesh(new THREE.CylinderGeometry(.7, .7, 4.5, 6), dark, .9, 2.4, 0, g)];
  const box = mesh(new THREE.BoxGeometry(4, 3.4, 3), std(0x8d6e63, .8), 0, 8, -2.6, g);
  g.userData = { legs, box }; g.scale.setScalar(1.6); return g;
}
function render(st) {
  const s = getState(); if (!s || !s.S.ex3) return;
  rebuild(s);
  const night = st.night;
  wins.forEach(m => m.emissiveIntensity = .08 + night * 1.6);
  if (town) town.traverse(o => { if (o.userData && o.userData.spin) o.rotation.y = st.t * 1.5; });
  if (Math.random() < .08 && smokeSpots.length) { const [x, z, h] = smokeSpots[Math.floor(Math.random() * smokeSpots.length)]; R3.ctx().fxSmoke(x, z, h, 4, -2, 8); }
  // Mitarbeiter
  while (workers.length < W.workers.length) { const m = makeWorker(W.workers[workers.length].col); root.add(m); workers.push(m); }
  while (workers.length > W.workers.length) root.remove(workers.pop());
  workers.forEach((m, i) => { const w = W.workers[i]; m.position.set(w.x, 9, w.z); m.rotation.y = -w.a; const walk = w.wait > 0 ? 0 : Math.sin(st.t * 10 + i) * .6; m.userData.legs[0].rotation.x = walk; m.userData.legs[1].rotation.x = -walk; m.userData.box.visible = w.carry; });
}
