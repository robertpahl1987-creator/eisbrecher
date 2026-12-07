// ================== Waldbaron – Welt & Leben ==================
// Hügel rund um das Spielfeld, See mit Bach, Gras und Blumen, Holzfällerdorf mit Bewohnern und
// rauchenden Schornsteinen, Papageien im Regenwald, Flamingos am See.
import * as THREE from "./three.module.js";
import { PAK } from "./pak.js";
import { WW, WH, FOREST_Y } from "./data.js";
import { makeWorker, animWorker, setWorkerOutfit } from "./real3d.js";
import { cottage } from "./bldreal.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// flache Bereiche: Spielfeld, Dorf, Lkw-Straße
const FLAT = [[-50, -50, WW + 50, WH + 60], [WW + 40, 1640, WW + 440, WH + 80], [WW, 1725, 1900, 1795]];
const LAKE = { x: 600, z: -300, rx: 330, rz: 180 };
const n2 = (x, z) => Math.sin(x * .011) * Math.cos(z * .013) + .5 * Math.sin(x * .023 + 1.3) * Math.sin(z * .019 + .7) + .25 * Math.sin(x * .051 + z * .043);
function dRect(x, z) { let d = 1e9; for (const [a, b, c, e] of FLAT) { const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - e); d = Math.min(d, Math.hypot(dx, dz)); } return d; }
export function heightAt(x, z) {
  const d = dRect(x, z); let h = d <= 0 ? 0 : Math.min(1, d / 320) ** 1.6 * (55 + 45 * n2(x, z));
  const le = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2; if (le < 1.6) h = Math.min(h, -10 * (1 - le) + (le > 1 ? (le - 1) * 30 : 0));
  const sx = Math.abs(x - (WW + 75)); if (sx < 30 && z > LAKE.z && z < 1700) h = Math.min(h, -4 * (1 - sx / 30)); // Bach
  return h;
}
let water = [], wNorm, smoke = [], villagers = [], village, birds2 = [], fill;
function waterNormal() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), d = g.createImageData(N, N);
  const f = (x, y) => Math.sin(x * .19 + Math.sin(y * .07) * 2) + Math.sin(y * .23 + x * .05) * .7 + Math.sin((x + y) * .11) * .5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = f(x + 1, y) - f(x - 1, y), dy = f(x, y + 1) - f(x, y - 1), i = (y * N + x) * 4; d.data[i] = 128 + dx * 40; d.data[i + 1] = 128 + dy * 40; d.data[i + 2] = 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function grassCard(flowers) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d");
  for (let i = 0; i < 70; i++) { const x = 10 + Math.random() * 236, h = 50 + Math.random() * 75, bend = (Math.random() - .5) * 30, w = 2 + Math.random() * 3;
    const gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, "#4d6e2c"); gr.addColorStop(1, ["#9cc26a", "#7fae4e", "#b5c97a", "#8fb35a"][i % 4]);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + bend * .5, 128 - h * .5, x + bend, 128 - h); g.quadraticCurveTo(x + bend * .5 + w * .3, 128 - h * .5, x + w, 128); g.fill(); }
  if (flowers) for (let i = 0; i < 9; i++) { const x = 20 + Math.random() * 216, y = 30 + Math.random() * 40, col = ["#ffffff", "#ffd54f", "#e57373", "#ba68c8", "#64b5f6"][i % 5];
    g.strokeStyle = "#3f6b2a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 128); g.lineTo(x, y); g.stroke(); g.fillStyle = col; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k) * 4, y + Math.sin(k) * 4, 3.2, 0, 7); g.fill(); } g.fillStyle = "#ffca28"; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function grassField(root, pts, flowers, scale) {
  const geo = new THREE.PlaneGeometry(1, .5).translate(0, .25, 0), g2 = geo.clone().rotateY(Math.PI / 2), merged = new THREE.BufferGeometry();
  const pos = [...geo.attributes.position.array, ...g2.attributes.position.array], uv = [...geo.attributes.uv.array, ...g2.attributes.uv.array], nn = []; for (let i = 0; i < pos.length / 3; i++) nn.push(0, 1, 0);
  merged.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); merged.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); merged.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3)); merged.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
  const m = new THREE.MeshStandardMaterial({ map: grassCard(flowers), alphaTest: .4, side: THREE.DoubleSide, roughness: .9 });
  const im = new THREE.InstancedMesh(merged, m, pts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  pts.forEach(([x, z], i) => { const s = scale * (.7 + Math.random() * .6); M.compose(V(x, heightAt(x, z) - .2, z), Q.setFromEuler(new THREE.Euler(-.55, (Math.random() - .5) * .8, 0)), V(s * 1.6, s, s * 1.6)); im.setMatrixAt(i, M); });
  im.receiveShadow = true; im.frustumCulled = false; root.add(im);
}

export function buildWorld(scene, ground, outerMat, quality) {
  const root = new THREE.Group(); scene.add(root);
  // Gelände mit Hügeln (ersetzt die flache Bodenplatte)
  const S = 4400, seg = quality === "mittel" ? 110 : 180, geo = new THREE.PlaneGeometry(S, S, seg, seg).rotateX(-Math.PI / 2), p = geo.attributes.position;
  const cx = WW / 2, cz = WH / 2 - 200;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i) + cx, p.getZ(i) + cz));
  geo.computeVertexNormals(); ground.geometry.dispose(); ground.geometry = geo; ground.position.set(cx, 0, cz); ground.receiveShadow = true;
  // See und Bach mit spiegelndem Wasser
  wNorm = waterNormal(); wNorm.repeat.set(14, 8);
  const wm = new THREE.MeshPhysicalMaterial({ color: 0x1d3c44, roughness: .06, metalness: .1, clearcoat: 1, clearcoatRoughness: .05, normalMap: wNorm, normalScale: new THREE.Vector2(.35, .35), transparent: true, opacity: .9, envMapIntensity: .7 });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), wm); lake.scale.set(LAKE.rx * 1.08, 1, LAKE.rz * 1.08); lake.position.set(LAKE.x, -1.6, LAKE.z); root.add(lake); water.push(lake);
  const brook = new THREE.Mesh(new THREE.PlaneGeometry(26, 1700 - LAKE.z).rotateX(-Math.PI / 2), wm); brook.position.set(WW + 75, -1.4, (1700 + LAKE.z) / 2); root.add(brook);
  // Schilf am Ufer
  const reed = []; for (let i = 0; i < 160; i++) { const a = Math.random() * 6.28, r = .9 + Math.random() * .18; reed.push([LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r]); }
  grassField(root, reed, false, 14);
  // Gras und Blumen am Waldrand und auf den Hügeln
  const pts = [], fl = []; let k = 0;
  while (pts.length < (quality === "mittel" ? 500 : 1100) && k++ < 20000) { const x = -600 + Math.random() * (WW + 1300), z = -500 + Math.random() * (WH + 900), d = dRect(x, z), inBase = z > FOREST_Y + 30 && x > -20 && x < WW + 20;
    if (inBase || heightAt(x, z) < -.5) continue; if (d > 0 && d < 700) (Math.random() < .18 ? fl : pts).push([x, z]); else if (d <= 0 && z < FOREST_Y && (x < 30 || x > WW - 30)) pts.push([x, z]); }
  grassField(root, pts, false, 7); grassField(root, fl, true, 6);
  fill = root; return root;
}
// Bäume auf den Hügeln (gleiche Art wie der aktuelle Wald, ohne Spiel-Logik)
let hillTrees;
export function hillForest(scene, rt, leafCol, quality) {
  if (hillTrees) { hillTrees.forEach(m => { scene.remove(m); }); hillTrees = null; }
  if (!rt) return; const n = quality === "mittel" ? 140 : 300, list = [];
  for (let k = 0; k < n * 8 && list.length < n; k++) { const x = -900 + Math.random() * (WW + 1900), z = -800 + Math.random() * (WH + 1100); if (dRect(x, z) < 90) continue; const h = heightAt(x, z); if (h < 2) continue; list.push([x, h, z]); }
  const tr = new THREE.InstancedMesh(rt.trunkGeo, rt.trunkMat, list.length), cr = new THREE.InstancedMesh(rt.crownGeo, rt.crownMat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color();
  list.forEach(([x, h, z], i) => { const s = .9 + Math.random() * .6; M.compose(V(x, h - 1, z), Q.setFromAxisAngle(V(0, 1, 0), Math.random() * 6.28), V(s, s, s)); tr.setMatrixAt(i, M); cr.setMatrixAt(i, M); cr.setColorAt(i, c.copy(leafCol(i))); });
  for (const m of [tr, cr]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  hillTrees = [tr, cr];
}
// Holzfällerdorf: wächst mit deinen Gebäuden
const HOUSES = [[1300, 1850, 0], [1380, 1905, 1], [1470, 1850, 2], [1300, 1985, 3], [1395, 2030, 0], [1490, 1960, 1], [1560, 2040, 2], [1580, 1880, 3]];
export function buildVillage(scene, n) {
  if (!PAK.ok) return; if (village) { scene.remove(village); villagers.forEach(v => scene.remove(v.m)); villagers = []; smoke = []; }
  village = new THREE.Group(); scene.add(village);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 330).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8a74, roughness: 1, map: PAK.tex.gravel_road && PAK.tex.gravel_road.map })); road.position.set(1430, .35, 1930); road.receiveShadow = true; village.add(road);
  HOUSES.slice(0, n).forEach(([x, z, v], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = x < 1430 ? Math.PI / 2 : -Math.PI / 2; village.add(g); const ch = cottage(g, v);
    if (ch) { const w = new THREE.Vector3(); ch.getWorldPosition(w); smoke.push({ p: w, parts: [] }); }
  });
  // Bewohner spazieren über die Dorfstraße
  const outfits = ["foerster", "blau", "klassik", "koenig", "neon"];
  for (let i = 0; i < Math.min(6, n); i++) { const m = makeWorker(outfits[i % 5]); if (!m) break; m.scale.setScalar(.95); scene.add(m); villagers.push({ m, z0: 1790 + Math.random() * 280, dir: Math.random() < .5 ? 1 : -1, x: 1418 + (i % 2) * 22, wait: Math.random() * 6 }); }
  // Rauch aus den Schornsteinen
  const sm = new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, color: 0xdddddd, opacity: .5 });
  for (const s of smoke) for (let i = 0; i < 7; i++) { const sp = new THREE.Sprite(sm.clone()); sp.userData.t = i / 7; village.add(sp); s.parts.push(sp); }
}
function puff() { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
// Vögel passend zum Wald: Papageien im Regenwald, sonst keine zusätzlichen
export function zoneBirds(scene, style) {
  birds2.forEach(b => scene.remove(b.m)); birds2 = [];
  const src = style === "tropen" ? PAK.char.parrot : null; if (!src) return;
  for (let i = 0; i < 6; i++) { const m = src.scene.clone(true); m.scale.setScalar(.12); const mixer = new THREE.AnimationMixer(m); mixer.clipAction(src.animations[0]).setDuration(.6 + Math.random() * .2).play(); scene.add(m); birds2.push({ m, mixer, r: 120 + Math.random() * 200, cx: 200 + Math.random() * 800, cz: 300 + Math.random() * 1100, h: 70 + Math.random() * 40, sp: .25 + Math.random() * .15, ph: Math.random() * 6 }); }
}
export function updateWorld(t, dt, night) {
  if (wNorm) { wNorm.offset.set(t * .012, t * .008); }
  for (const v of villagers) {
    if (v.wait > 0) { v.wait -= dt; animWorker(v.m, dt, t, 0, false, false, false); }
    else { v.z0 += v.dir * dt * 22; if (v.z0 > 2070 || v.z0 < 1780) { v.dir *= -1; v.wait = 2 + Math.random() * 5; } animWorker(v.m, dt, t, 40, false, false, false); }
    v.m.position.set(v.x, 0, v.z0); v.m.rotation.y = v.dir > 0 ? Math.PI : 0; v.m.visible = night < .8;
  }
  for (const s of smoke) for (const sp of s.parts) { sp.userData.t = (sp.userData.t + dt * .12) % 1; const k = sp.userData.t; sp.position.set(s.p.x + k * 14 + Math.sin(t + k * 5) * 2, s.p.y + 2 + k * 40, s.p.z + k * 6); const sc = 4 + k * 16; sp.scale.set(sc, sc, 1); sp.material.opacity = .45 * (1 - k) * Math.min(1, k * 6); }
  for (const b of birds2) { const a = b.ph + t * b.sp; b.m.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 1.3 + b.ph) * 6, b.cz + Math.sin(a) * b.r * .8); b.m.rotation.y = -a; b.mixer.update(dt); }
}
