// ================== Waldbaron – 3D-Darstellung (Three.js) ==================
// Welt: x → X, y → Z (Holzplatz unten = großes Z), Höhe = Y. 1 Einheit ≈ 10 cm.
import * as THREE from "./three.module.js";
import { ZONES, ITEMS, VEHICLES, BUILD, WW, FOREST_Y, WH, DROP, MILL, PILE, STACK, CASH } from "./data.js";
import { PAK, loadPak, pbr } from "./pak.js";
import { foliageShader, realTree, groundMats, edgeAlpha, envFor, makeWorker, addSilhouette, setWorkerOutfit, animWorker, axeModel, makeFox, animFox, makeBirds, stepBirds, scatterForest, baseProps } from "./real3d.js";
import { BLD_REAL, realMill, M as RM } from "./bldreal.js";
import { makeVehicleReal, makeTruckReal } from "./vehreal.js";
import { buildWorld, hillForest, buildVillage, zoneBirds, updateWorld } from "./world.js";
import { initAtmo, updateAtmo, setWetMaterials } from "./atmo.js";
import { grassTex, dirtTex, barkTex, leafTex, plaidTex, ringsTex, woodTex, corrugatedTex, rockTex, snowTex, hullTex, cashTex } from "./textures.js";

const C = c => new THREE.Color(c);
const mul = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const QUAL = { ultra: { pr: 3, sh: 4096 }, hoch: { pr: 2, sh: 2048 }, mittel: { pr: 1.25, sh: 1024 } };
const VIEW_W = 230, FOV = 34, PITCH = 58 * Math.PI / 180;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const std = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function mesh(geo, mat, x, y, z, parent, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; if (parent) parent.add(m); return m; }
function pk(n, r1, r2) { const t = PAK.tex[n]; if (!t) return null; const m = t.map.clone(), nn = t.normal.clone(); m.needsUpdate = nn.needsUpdate = true; m.repeat.set(r1, r2); nn.repeat.set(r1, r2); return [m, nn]; }
const wt = (r1, r2) => pk("brown_planks_07", 3, 2) || wt(r1, r2);
const ctx = (r1, r2) => pk("corrugated_iron", 4, 2) || tc(corrugatedTex(), r1, r2);
function tc(t, r1, r2 = r1) { const m = t.map.clone(), n = t.normal.clone(); m.needsUpdate = n.needsUpdate = true; m.repeat.set(r1, r2); n.repeat.set(r1, r2); return [m, n]; }

let renderer, scene, camera, pmrem, sun, hemi, headLight;
let quality = "ultra", W = 1, H = 1, camDist = 600, zoom = 1, camMode = "standard", camYawV = 0, focus = null, timeU = { value: 0 };
const camT = new THREE.Vector3(DROP.x, 0, DROP.y);
let baseGround, ground, groundMat, zoneRoot, baseRoot, zone = null, zoneIdx = -1;
let parts = [], ghosts = [], stumps, treeRef = [], fallers = [];
let player, playerParts = {}, toolHolder, ghost, vehRoot, vehModel = null, vehId = "", carryMesh;
let logMesh, flyMesh, pileMesh, boardMesh, cashMesh, chipMesh, chipData = [], dust, dustData = [], leaves, leafData = [], fires = [], smokes = [], flies;
let realPl = null, birds = null, decor = null, gm2 = null;
export { loadPak };
let workerModels = [], animalModels = new Map(), truck, millSaw, beltLogs = [], labels = [], winMats = [], lastBld = "", outfitKey = "";

// ---------- Grundaufbau ----------
export function init(canvas, q) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000); pmrem = new THREE.PMREMGenerator(renderer);
  hemi = new THREE.HemisphereLight(0xe8f5ff, 0x3a4a20, .6); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 3); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = sc.bottom = -330; sc.right = sc.top = 330; sc.near = 50; sc.far = 2000; sun.shadow.bias = -.0004; sun.shadow.normalBias = .5; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const [gm, gn] = tc(grassTex(), 60);
  groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: gm, normalMap: gn, normalScale: new THREE.Vector2(.8, .8), roughness: .95 });
  ground = mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), groundMat, WW / 2, 0, WH / 2, scene, false);
  buildBase(); buildFx();
  player = makeCharacter(true); player.children[0].scale.setScalar(1.35); scene.add(player);
  initAtmo(scene, quality);
  if (PAK.ok) buildWorld(scene, ground, null, quality);
  if (PAK.ok) {
    realPl = makeWorker("klassik"); player.add(realPl); addSilhouette(realPl);
    player.children[0].traverse(o => { if (o.isMesh) o.visible = false; }); playerParts.rack.position.set(0, 10.5, 2.6);
    realPl.userData.holder.add(toolHolder); toolHolder.position.set(0, 0, 0); toolHolder.rotation.set(0, 0, 0); toolHolder.scale.setScalar(1);
    birds = makeBirds(scene, 5); baseRoot.add(baseProps());
    if (baseGround) { const bm = groundMats("kiefer"); baseGround.material = bm.base; }
  }
  vehRoot = new THREE.Group(); scene.add(vehRoot);
  headLight = new THREE.SpotLight(0xfff2cc, 0, 400, .7, .5, 1.2); headLight.position.set(0, 20, 0); headLight.target.position.set(0, 0, -140); player.add(headLight, headLight.target);
  setQuality(q);
}
function isIn(o, p) { while (o) { if (o === p) return true; o = o.parent; } return false; }
export function setQuality(q) {
  quality = QUAL[q] ? q : "ultra";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL[quality].pr));
  const s = QUAL[quality].sh; sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  resize(W, H);
}
let viewScale = 1;
export function resize(w, h) {
  W = w; H = h; if (!renderer) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const visH = VIEW_W * viewScale * zoom / Math.min(camera.aspect, .9);
  camDist = Math.max(160, visH / (2 * Math.tan(FOV / 2 * Math.PI / 180))); camera.far = camDist * 5; camera.updateProjectionMatrix();
  const e = 330 * Math.max(.6, zoom * viewScale), c = sun.shadow.camera; c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix();
}
export function setZoom(z) { zoom = z; resize(W, H); }
export function setCamMode(m) { camMode = m; }
export const camYaw = () => camYawV;
export function setFocus(f) { focus = f; }
export function project(x, y, h = 0) { tmpV.set(x, h, y).project(camera); return { x: (tmpV.x * .5 + .5) * W, y: (-tmpV.y * .5 + .5) * H, vis: tmpV.z < 1 }; }
export function info() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; }
export function labelSprite(text, col = "#fff", size = 12) {
  const c = document.createElement("canvas"), g = c.getContext("2d"); g.font = `800 ${size * 4}px system-ui,sans-serif`;
  const w = g.measureText(text).width + 40; c.width = w; c.height = size * 5.2; g.font = `800 ${size * 4}px system-ui,sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = size * .7; g.strokeStyle = "rgba(0,0,0,.65)"; g.strokeText(text, w / 2, c.height / 2); g.fillStyle = col; g.fillText(text, w / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(w / c.height * size * 1.3, size * 1.3, 1); s.renderOrder = 10; return s;
}
function skyEnv(sky, gr) {
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: C(sky).multiplyScalar(1.2) }, mid: { value: C(sky) }, bot: { value: C(gr) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 top,mid,bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0. ? mix(mid,top,pow(h,.6)) : mix(mid,bot,pow(-h,.4)); gl_FragColor=vec4(c,1.); }" });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat));
  const sd = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.9) })); sd.position.set(-40, 70, -50); s.add(sd);
  const tex = pmrem.fromScene(s, .04).texture; s.traverse(o => o.geometry && o.geometry.dispose()); return tex;
}

// ---------- Bäume ----------
function cone(r, h, seg = 9) { return new THREE.ConeGeometry(r, h, seg, 1).translate(0, h / 2, 0); }
function blob(r) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { tmpV.fromBufferAttribute(p, i); const k = 1 + Math.sin(tmpV.x * .9 + tmpV.y * 1.3) * .08 + Math.cos(tmpV.z * 1.1) * .06; p.setXYZ(i, tmpV.x * k, tmpV.y * k * .85, tmpV.z * k); } g.computeVertexNormals(); return g; }
// Baumteile je Stil: [Geometrie, Material-Art, x, y, z, Skalierung] – die Stammhöhe gibt die Grundgröße vor
function treeStyle(style, z) {
  const leafM = () => { const [m, n] = tc(leafTex(), 1.5); return new THREE.MeshStandardMaterial({ color: 0xffffff, map: m, normalMap: n, roughness: .85, flatShading: style !== "birke" && style !== "eiche" && style !== "tropen" }); };
  const snowM = () => std(0xffffff, .9);
  const S = { // trunk: [Radius, Höhe]
    kiefer:  { trunk: [2.2, 40], bark: false, col: "#8d5a2b", parts: [[cone(10, 14), "leaf", 0, 30, 0], [cone(8, 12), "leaf", 0, 38, 0], [blob(7), "leaf", 0, 44, 0]] },
    birke:   { trunk: [1.5, 34], bark: true, col: "#f5f5f5", parts: [[blob(7), "leaf", 0, 30, 0], [blob(6), "leaf", 4, 26, 2], [blob(5.5), "leaf", -4, 34, -2]] },
    eiche:   { trunk: [3.2, 22], bark: false, col: "#5d4037", parts: [[blob(12), "leaf", 0, 26, 0], [blob(9), "leaf", 8, 22, 3], [blob(9), "leaf", -7, 23, -4]] },
    fichte:  { trunk: [2, 14], bark: false, col: "#6d4c41", parts: [[cone(11, 14), "leaf", 0, 8, 0], [cone(9, 13), "leaf", 0, 17, 0], [cone(6.5, 12), "leaf", 0, 26, 0], [cone(4.2, 10), "snow", 0, 30, 0]] },
    mammut:  { trunk: [6, 70], bark: false, col: "#8e3b1f", parts: [[cone(12, 22), "leaf", 0, 52, 0], [cone(9, 20), "leaf", 0, 66, 0], [cone(6, 18), "leaf", 0, 79, 0]] },
    tropen:  { trunk: [2.4, 48], bark: false, col: "#4e342e", parts: [[blob(14).scale(1, .45, 1), "leaf", 0, 48, 0], [blob(9).scale(1, .5, 1), "leaf", 7, 42, 5], [blob(8).scale(1, .5, 1), "leaf", -8, 44, -4]] },
    kristall:{ trunk: [2.2, 30], bark: false, col: "#5e35b1", parts: [[new THREE.OctahedronGeometry(8, 0), "crys", 0, 34, 0], [new THREE.OctahedronGeometry(5, 0), "crys", 6, 28, 3], [new THREE.OctahedronGeometry(5, 0), "crys", -6, 30, -3]] }
  }[style];
  S.mats = { leaf: leafM(), snow: snowM(), crys: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7c4dff, emissiveIntensity: .7, roughness: .1, metalness: .3, flatShading: true }) };
  return S;
}
export function buildZone(zi, trees) {
  zone = ZONES[zi]; zoneIdx = zi;
  if (zoneRoot) { zoneRoot.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); scene.remove(zoneRoot); }
  zoneRoot = new THREE.Group(); scene.add(zoneRoot);
  const env = PAK.ok ? envFor(zone.style, pmrem) : null;
  if (scene.environment && !scene.environment.userData.cached) scene.environment.dispose();
  scene.environment = env || skyEnv(zone.sky, zone.ground); if (env) env.userData.cached = true;
  scene.background = C(zone.sky); scene.fog = new THREE.Fog(C(zone.sky), camDist * 1.2, camDist * 3);
  const GM = groundMats(zone.style);
  // Boden
  if (GM) { ground.material = GM.outer; if (zone.style === "kristall") GM.outer.color.set("#b9a6e0"); }
  else if (zone.snow) { const [m, n] = tc(snowTex(), 50); groundMat.map = m; groundMat.normalMap = n; groundMat.color.set("#ffffff"); }
  else { const [m, n] = tc(grassTex(101 + zi), 60); groundMat.map = m; groundMat.normalMap = n; groundMat.color.set(zone.ground).lerp(C("#ffffff"), .35); }
  groundMat.needsUpdate = true;
  // Waldboden unter den Bäumen
  if (GM) { GM.forest.alphaMap = edgeAlpha(); if (zone.style === "kristall") GM.forest.color.set("#c9b8ff"); const fl = mesh(new THREE.PlaneGeometry(WW + 200, FOREST_Y + 100).rotateX(-Math.PI / 2), GM.forest, WW / 2, .15, FOREST_Y / 2 - 30, zoneRoot, false); fl.renderOrder = -1; }
  else mesh(new THREE.PlaneGeometry(WW + 200, FOREST_Y + 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: zone.snow ? 0xdfe8ef : C(zone.ground).multiplyScalar(.75), map: groundMat.map, normalMap: groundMat.normalMap, roughness: 1, transparent: true, opacity: .55, depthWrite: false }), WW / 2, .15, FOREST_Y / 2 - 30, zoneRoot, false);
  // Waldweg zum Holzplatz
  if (GM) mesh(new THREE.PlaneGeometry(46, FOREST_Y).rotateX(-Math.PI / 2), GM.path, 600, .3, FOREST_Y / 2 + 20, zoneRoot, false);
  else { const [dm, dn] = tc(dirtTex(), 1, 12); mesh(new THREE.PlaneGeometry(46, FOREST_Y).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: dm, normalMap: dn, roughness: .95, color: zone.snow ? 0xcfd8dc : 0xffffff }), 600, .3, FOREST_Y / 2 + 20, zoneRoot, false); }
  gm2 = GM; if (GM) setWetMaterials([GM.forest, GM.outer, GM.path, baseGround && baseGround.material, GM.road]);
  // Bäume als Instanzen
  const st = treeStyle(zone.style, zone), n = trees.length, R = mul(7 + zi);
  const [bm, bn] = tc(barkTex(st.bark), 1, 3);
  const RT = realTree(zone.style, new THREE.MeshStandardMaterial({ color: 0xffffff, map: bm, normalMap: bn, roughness: .9 }));
  if (RT) { st.real = true; st.trunk = RT.trunk; st.parts = [[RT.crownGeo, "leaf", 0, 0, 0]]; st.mats.leaf = RT.crownMat; st.col = "#ffffff"; }
  const trunkGeo = RT ? RT.trunkGeo : new THREE.CylinderGeometry(.75, 1, 1, 9, 1).translate(0, .5, 0);
  trunkGeo.userData.keep = false;
  parts = []; ghosts = [];
  const trunk = new THREE.InstancedMesh(trunkGeo, RT ? RT.trunkMat : new THREE.MeshStandardMaterial({ color: 0xffffff, map: bm, normalMap: bn, roughness: .9 }), n);
  trunk.userData.trunk = st.trunk; parts.push({ mesh: trunk, off: [0, 0, 0], trunk: true });
  for (const [geo, mk, x, y, z] of st.parts) {
    const m = new THREE.InstancedMesh(geo, st.mats[mk], n); parts.push({ mesh: m, off: [x, y, z], kind: mk });
    const gm = st.mats[mk].clone(); gm.transparent = true; gm.opacity = st.real ? .5 : .35; gm.depthWrite = false; if (st.real) gm.alphaTest = .2; if (st.real) foliageShader(gm);
    const gh = new THREE.InstancedMesh(geo, gm, 40); gh.count = 0; gh.frustumCulled = false; zoneRoot.add(gh); ghosts.push(gh);
  }
  for (const p of parts) { p.mesh.castShadow = true; p.mesh.receiveShadow = true; p.mesh.frustumCulled = false; zoneRoot.add(p.mesh); }
  // Baumstümpfe
  const stumpGeo = new THREE.CylinderGeometry(1, 1.15, 1, 12).translate(0, .5, 0);
  const sb = RT && RT.barkName ? pk(RT.barkName, 2, .4) : null;
  stumps = new THREE.InstancedMesh(stumpGeo, [new THREE.MeshStandardMaterial({ map: sb ? sb[0] : bm, normalMap: sb ? sb[1] : null, roughness: .9 }), new THREE.MeshStandardMaterial({ map: ringsTex(ITEMS[zone.wood].end), roughness: .8 }), new THREE.MeshStandardMaterial({ color: 0x3e2723 })], n);
  stumps.castShadow = true; stumps.frustumCulled = false; zoneRoot.add(stumps);
  treeRef = trees.map((t, i) => { t.sc = t.sc || (.8 + R() * .45); t.rot = t.rot || R() * 6.28; t.ci = Math.floor(R() * zone.leaf.length); return t; });
  const leafTint = c => RT ? tmpC.set(c).lerp(C("#ffffff"), zone.style === "eiche" ? .85 : .6) : tmpC.set(c);
  zone.leafTint = leafTint;
  for (let i = 0; i < n; i++) { for (let k = 1; k < parts.length; k++) parts[k].mesh.setColorAt(i, leafTint(zone.leaf[treeRef[i].ci])); parts[0].mesh.setColorAt(i, tmpC.set(st.col)); stumps.setColorAt(i, tmpC.set(RT ? "#ffffff" : st.col)); }
  // Unterholz, Felsen, Totholz
  if (PAK.ok) { zoneRoot.add(scatterForest(zone.style, trees, quality)); hillForest(scene, RT, i => leafTint(zone.leaf[i % zone.leaf.length]).clone(), quality); zoneBirds(scene, zone.style); }
  zone.st = st;
  for (const t of trees) t.dirty = true;
  // Fallende Bäume (Animation)
  fallers.forEach(f => scene.remove(f.g)); fallers = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const tr = mesh(parts[0].mesh.geometry, parts[0].mesh.material, 0, 0, 0, g); tr.userData.trunk = true;
    for (let k = 1; k < parts.length; k++) { const m = mesh(parts[k].mesh.geometry, parts[k].mesh.material.clone(), 0, 0, 0, g); if (st.real) foliageShader(m.material); m.userData.off = parts[k].off; }
    fallers.push({ g, on: false });
  }
}
// Baum fällt um (dir = Fallrichtung in Grad, vom Spieler weg)
export function fellTree(t, dir) {
  const f = fallers.find(o => !o.on) || fallers[0]; if (!f) return;
  f.on = true; f.t = 0; f.dir = dir; f.tree = t; f.g.visible = true; f.g.position.set(t.x, 0, t.y);
  const h = zone.st.trunk[1] * t.sc, r = zone.st.trunk[0] * t.sc;
  f.g.children.forEach((m, k) => { if (m.userData.trunk) { if (zone.st.real) m.scale.setScalar(t.sc); else m.scale.set(r, h, r); } else { const o = m.userData.off; m.position.set(o[0] * t.sc, o[1] * t.sc, o[2] * t.sc); m.scale.setScalar(t.sc); m.material.color.copy(zone.leafTint(zone.leaf[t.ci])); m.material.opacity = 1; m.material.transparent = false; } });
  f.g.rotation.set(0, dir, 0);
}

// ---------- Holzplatz (Basis) ----------
function buildBase() {
  baseRoot = new THREE.Group(); scene.add(baseRoot);
  const [dm, dn] = tc(dirtTex(), 10, 4);
  baseGround = mesh(new THREE.PlaneGeometry(1300, 420).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: dm, normalMap: dn, roughness: .95 }), 600, .25, WH - 190, baseRoot, false);
  // Abgabe-Zone
  const dz = new THREE.Group(); dz.position.set(DROP.x, .5, DROP.y); baseRoot.add(dz);
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; const d = mesh(new THREE.BoxGeometry(2.2, .6, DROP.r * .1), new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: .5 }), Math.cos(a) * DROP.r, 0, Math.sin(a) * DROP.r, dz, false); d.rotation.y = -a; }
  const dl = labelSprite("⬇ ABGABE", "#ffe082", 11); dl.position.set(DROP.x, 22, DROP.y - DROP.r - 4); baseRoot.add(dl);
  // Sägewerk
  const [wm] = wt(.03, .02), wood = new THREE.MeshStandardMaterial({ color: 0xc8a27a, map: wm, roughness: .85 });
  const mill = new THREE.Group(); mill.position.set(MILL.x, 0, MILL.y); baseRoot.add(mill);
  if (PAK.ok) { realMill(mill); wood.map = null; wood.copy(RM("rough_wood", 0x9a7050)); }
  else {
  mesh(new THREE.BoxGeometry(120, 3, 70), std(0x8d6e63, .9), 0, 1.5, 0, mill);
  for (const [x, z] of [[-55, -30], [55, -30], [-55, 30], [55, 30], [0, 30], [0, -30]]) mesh(new THREE.BoxGeometry(5, 42, 5), wood, x, 22, z, mill);
  const [rm, rn] = wt(.05, .05); const roof = mesh(new THREE.CylinderGeometry(42, 42, 130, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb07a52, map: rm, normalMap: rn, roughness: .8 }), 0, 46, 0, mill); roof.scale.set(1, .35, 1);
  mesh(new THREE.BoxGeometry(100, 6, 10), std(0x455a64, .5, .5), -10, 8, -5, mill);
  }
  millSaw = mesh(new THREE.CylinderGeometry(11, 11, 1, 32).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: .2, metalness: .9 }), 30, 16, -5, mill);
  mesh(new THREE.BoxGeometry(14, 12, 14), std(0xffb300, .5, .3), 30, 7, 6, mill);
  const ml = labelSprite("SÄGEWERK", "#fff3e0", 12); ml.position.set(MILL.x, 72, MILL.y); baseRoot.add(ml);
  // Holzplatz-Zaun
  for (let x = 20; x < WW; x += 30) { if (Math.abs(x - 600) < 40) continue; mesh(new THREE.BoxGeometry(2, 10, 2), wood, x, 5, FOREST_Y + 30, baseRoot); mesh(new THREE.BoxGeometry(30, 1.6, 1.2), wood, x + 15, 8, FOREST_Y + 30, baseRoot); }
  // Paletten für Stapel
  mesh(new THREE.BoxGeometry(46, 1.5, 46), wood, PILE.x, .8, PILE.y, baseRoot); mesh(new THREE.BoxGeometry(40, 1.5, 40), wood, STACK.x, .8, STACK.y, baseRoot); mesh(new THREE.BoxGeometry(34, 1.5, 22), wood, CASH.x, .8, CASH.y, baseRoot);
  // Förderband vom Stapel zum Sägewerk
  mesh(new THREE.BoxGeometry(60, 5, 12), std(0x37474f, .5, .5), 548, 3, 1815, baseRoot);
}
const BLD_FN = {
  garage: g => { const [cm, cn] = ctx(3, 1); mesh(new THREE.BoxGeometry(90, 34, 60), new THREE.MeshStandardMaterial({ color: 0x1e88e5, map: cm, normalMap: cn, roughness: .5, metalness: .3 }), 0, 17, 0, g); const r = mesh(new THREE.CylinderGeometry(32, 32, 92, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0xb0bec5, .4, .6), 0, 40, 0, g); r.scale.set(1, .35, 1); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(32, 26, 1), std(0xeceff1, .4, .5), sx * 22, 13, -30.6, g); },
  lager: g => { const [cm, cn] = ctx(3, 1); mesh(new THREE.BoxGeometry(120, 38, 70), new THREE.MeshStandardMaterial({ color: 0x8d6e63, map: cm, normalMap: cn, roughness: .5, metalness: .3 }), 0, 19, 0, g); const r = mesh(new THREE.CylinderGeometry(40, 40, 122, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0x5d4037, .7), 0, 44, 0, g); r.scale.set(1, .35, 1); mesh(new THREE.BoxGeometry(40, 30, 1), std(0x3e2723), 0, 15, -35.6, g); },
  hobel: g => { const [wm] = wt(.03, .02); mesh(new THREE.BoxGeometry(80, 30, 50), new THREE.MeshStandardMaterial({ color: 0xd7a86e, map: wm, roughness: .8 }), 0, 15, 0, g); const r = mesh(new THREE.CylinderGeometry(30, 30, 82, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0x2e7d32, .7), 0, 36, 0, g); r.scale.set(1, .45, 1); mesh(new THREE.CylinderGeometry(3, 3, 30, 10), std(0x9e9e9e, .4, .6), 30, 45, 10, g); },
  rampe: g => { mesh(new THREE.BoxGeometry(80, 10, 40), std(0x9e9e9e, .9), 0, 5, 0, g); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(2, 30, 2), std(0x37474f, .4, .6), -36 + i * 24, 25, -18, g); mesh(new THREE.BoxGeometry(80, 3, 4), std(0xffb300, .5, .3), 0, 40, -18, g); },
  baumschule: g => { mesh(new THREE.BoxGeometry(70, 22, 40), new THREE.MeshPhysicalMaterial({ color: 0xe0f7fa, transparent: true, opacity: .35, roughness: .05, metalness: 0 }), 0, 11, 0, g, false); const r = mesh(new THREE.CylinderGeometry(24, 24, 72, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xe0f7fa, transparent: true, opacity: .35, roughness: .05 }), 0, 28, 0, g, false); r.scale.set(1, .45, 1); for (let i = 0; i < 12; i++) { mesh(new THREE.CylinderGeometry(1.5, 1.2, 3, 8), std(0x795548), -28 + (i % 6) * 11, 1.5, -10 + Math.floor(i / 6) * 20, g); mesh(cone(3, 7), std(0x43a047, .8), -28 + (i % 6) * 11, 3, -10 + Math.floor(i / 6) * 20, g); } },
  schreiner: g => { const [wm] = wt(.03, .02); mesh(new THREE.BoxGeometry(70, 28, 46), new THREE.MeshStandardMaterial({ color: 0xa1887f, map: wm, roughness: .8 }), 0, 14, 0, g); const r = mesh(new THREE.CylinderGeometry(28, 28, 72, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0x4e342e, .7), 0, 34, 0, g); r.scale.set(1, .5, 1); for (let i = 0; i < 3; i++) { const c = new THREE.Group(); c.position.set(-20 + i * 20, 0, -28); g.add(c); mesh(new THREE.BoxGeometry(7, 1.2, 7), std(0x8d5a2b), 0, 5, 0, c); mesh(new THREE.BoxGeometry(7, 8, 1.2), std(0x8d5a2b), 0, 9, 3, c); for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) mesh(new THREE.BoxGeometry(1, 5, 1), std(0x6d4c41), x, 2.5, z, c); } },
  feuerwehr: g => { mesh(new THREE.BoxGeometry(70, 26, 44), std(0xc62828, .6), 0, 13, 0, g); mesh(new THREE.BoxGeometry(74, 3, 48), std(0xeceff1, .5), 0, 27, 0, g); mesh(new THREE.BoxGeometry(12, 40, 12), std(0xc62828, .6), 30, 20, 14, g); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(26, 20, 1), std(0xeceff1, .4, .5), sx * 16, 10, -22.6, g); const tr = new THREE.Group(); tr.position.set(0, 0, -36); g.add(tr); mesh(new THREE.BoxGeometry(14, 10, 30), std(0xd50000, .4, .3), 0, 7, 0, tr); for (const [x, z] of [[-7, -9], [7, -9], [-7, 9], [7, 9]]) mesh(new THREE.CylinderGeometry(3, 3, 2, 12).rotateZ(Math.PI / 2), std(0x212121), x, 3, z, tr); },
  papier: g => { mesh(new THREE.BoxGeometry(80, 30, 50), std(0xeceff1, .6), 0, 15, 0, g); mesh(new THREE.CylinderGeometry(5, 6, 70, 14), std(0x9e9e9e, .5, .4), 30, 35, 15, g); for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(4, 4, 12, 16).rotateZ(Math.PI / 2), std(0xfafafa, .7), -30 + i * 11, 4, -30, g); },
  pellet: g => { for (let i = 0; i < 3; i++) { mesh(new THREE.CylinderGeometry(9, 9, 40, 18), std(0xb0bec5, .35, .7), -22 + i * 22, 20, 0, g); mesh(new THREE.ConeGeometry(9, 8, 18), std(0x90a4ae, .35, .7), -22 + i * 22, 44, 0, g); } mesh(new THREE.BoxGeometry(70, 12, 18), std(0xff7043, .6), 0, 6, -22, g); }
};
const ray = new THREE.Raycaster(), gPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export function pickGround(cx, cy) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(gPlane, p) ? { x: p.x, y: p.z } : null; }
let placeRing = null;
export function moveBuilding(k, x, y, r, ok) {
  const g = baseRoot.children.find(o => o.userData.bld === k && o.isGroup); if (g) { g.position.set(x, 0, y); g.rotation.y = r; }
  const l = baseRoot.children.find(o => o.userData.bld === k && o.isSprite); if (l) l.position.set(x, 60, y);
  if (!placeRing) { placeRing = new THREE.Mesh(new THREE.RingGeometry(66, 76, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x66bb6a, transparent: true, opacity: .8, depthWrite: false })); placeRing.renderOrder = 50; placeRing.material.depthTest = false; scene.add(placeRing); }
  placeRing.visible = true; placeRing.position.set(x, .8, y); placeRing.material.color.set(ok ? 0x66bb6a : 0xff5252);
}
export function buildBuildings(bld, pos = {}, force) {
  if (placeRing) placeRing.visible = false;
  const key = JSON.stringify([bld, pos]); if (key === lastBld && !force) return; lastBld = key;
  labels.forEach(l => baseRoot.remove(l)); labels = [];
  baseRoot.children.filter(o => o.userData.bld).forEach(o => baseRoot.remove(o));
  for (const k in BUILD) if (bld[k]) { const b = Object.assign({}, BUILD[k], pos[k] || {}), g = new THREE.Group(); g.position.set(b.x, 0, b.y); g.rotation.y = b.r || 0; g.userData.bld = k; baseRoot.add(g); (PAK.ok && BLD_REAL[k] ? BLD_REAL[k] : BLD_FN[k])(g); const l = labelSprite(b.name.toUpperCase(), "#fff8e1", 10); l.position.set(b.x, 60, b.y); l.userData.bld = k; baseRoot.add(l); }
  buildVillage(scene, Math.min(8, 2 + Object.values(bld).filter(Boolean).length));
  // Straße für die Lkws
  if (bld.rampe) { const [dm, dn] = tc(dirtTex(), 8, 1); const r = mesh(new THREE.PlaneGeometry(600, 34).rotateX(-Math.PI / 2), (gm2 && gm2.road) || new THREE.MeshStandardMaterial({ map: dm, normalMap: dn, color: 0x9e9e9e, roughness: .95 }), 1380, .4, 1760, baseRoot, false); r.userData.bld = "road"; }
}

// ---------- Figur ----------
let outfitCols = null;
function makeCharacter(isPlayer, cols = { shirt: "#c62828", shirt2: "#1a1a1a", pants: "#1565c0", helm: "#ff6f00" }) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const shirt = new THREE.MeshStandardMaterial({ map: plaidTex(cols.shirt, cols.shirt2), roughness: .8 }), pants = std(cols.pants, .8), skin = std(0xffcc99, .7), boot = std(0x3e2723, .6), helm = std(cols.helm, .35, .1), beard = std(0x6d4c41, .9);
  const p = {};
  p.legL = new THREE.Group(); p.legL.position.set(-1.4, 6, 0); body.add(p.legL); mesh(new THREE.CapsuleGeometry(1.2, 4, 4, 8), pants, 0, -3, 0, p.legL); mesh(new THREE.BoxGeometry(2.4, 1.4, 3.4), boot, 0, -5.6, -.5, p.legL);
  p.legR = new THREE.Group(); p.legR.position.set(1.4, 6, 0); body.add(p.legR); mesh(new THREE.CapsuleGeometry(1.2, 4, 4, 8), pants, 0, -3, 0, p.legR); mesh(new THREE.BoxGeometry(2.4, 1.4, 3.4), boot, 0, -5.6, -.5, p.legR);
  p.torso = mesh(new THREE.CapsuleGeometry(2.8, 4.5, 6, 12), shirt, 0, 9.5, 0, body);
  mesh(new THREE.BoxGeometry(5.8, .8, 3.6), std(0x5d4037), 0, 7.4, 0, body);
  p.head = new THREE.Group(); p.head.position.set(0, 15, 0); body.add(p.head);
  mesh(new THREE.SphereGeometry(2.3, 14, 12), skin, 0, 0, 0, p.head); mesh(new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, Math.PI * .45, Math.PI * .4), beard, 0, -.4, -.3, p.head);
  mesh(new THREE.SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), helm, 0, .6, 0, p.head); mesh(new THREE.CylinderGeometry(3.1, 3.1, .3, 18), helm, 0, .7, -.3, p.head);
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(.35, 6, 4), std(0x111111), sx * .8, .3, -2.1, p.head);
  p.armL = new THREE.Group(); p.armL.position.set(-3.3, 12, 0); body.add(p.armL); mesh(new THREE.CapsuleGeometry(.95, 4, 4, 8), shirt, 0, -2.6, 0, p.armL); mesh(new THREE.SphereGeometry(1, 8, 6), skin, 0, -5.4, 0, p.armL);
  p.armR = new THREE.Group(); p.armR.position.set(3.3, 12, 0); body.add(p.armR); mesh(new THREE.CapsuleGeometry(.95, 4, 4, 8), shirt, 0, -2.6, 0, p.armR); mesh(new THREE.SphereGeometry(1, 8, 6), skin, 0, -5.4, 0, p.armR);
  p.mats = { shirt, pants, helm };
  if (isPlayer) {
    toolHolder = new THREE.Group(); toolHolder.position.set(0, -5.4, 0); p.armR.add(toolHolder);
    // Kraxe für die Stämme
    p.rack = new THREE.Group(); p.rack.position.set(0, 9, 3.4); body.add(p.rack);
    mesh(new THREE.BoxGeometry(6, 9, .8), std(0x6d4c41), 0, 0, 0, p.rack);
    // Silhouette, wenn die Figur hinter Bäumen steht
    ghost = new THREE.Group(); g.add(ghost); const gm = new THREE.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: .35, depthTest: false, depthWrite: false });
    const a = mesh(new THREE.CapsuleGeometry(2.8, 9, 4, 8), gm, 0, 8, 0, ghost, false); a.renderOrder = 30; const b = mesh(new THREE.SphereGeometry(2.4, 10, 8), gm, 0, 15.5, 0, ghost, false); b.renderOrder = 30;
    // Markierung am Boden
    const ring = mesh(new THREE.RingGeometry(6, 7.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: .7, depthWrite: false }), 0, .6, 0, g, false); ring.renderOrder = 2;
    playerParts = p;
  }
  g.userData.p = p; return g;
}
export function setOutfit(o) {
  const key = o.id; if (key === outfitKey) return; outfitKey = key;
  if (realPl) setWorkerOutfit(realPl, o.id);
  const p = playerParts; p.mats.shirt.map = plaidTex(o.shirt, o.shirt2); p.mats.shirt.needsUpdate = true; p.mats.pants.color.set(o.pants); p.mats.helm.color.set(o.helm);
}
let toolTier = -1;
export function setTool(tier) {
  if (tier === toolTier) return; toolTier = tier; while (toolHolder.children.length) toolHolder.remove(toolHolder.children[0]);
  const wood = std(0x8d6e63, .7), steel = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: .25, metalness: .9 }), t = new THREE.Group(); toolHolder.add(t);
  if (realPl) { if (tier === 0) { const ax = axeModel(); if (ax) { t.rotation.set(0, 0, -Math.PI / 2); t.add(ax); return; } } t.rotation.set(0, -Math.PI / 2, 0); t.scale.setScalar(1.35); }
  if (tier === 0) { mesh(new THREE.CylinderGeometry(.4, .45, 10, 8), wood, 0, 3, -1, t).rotation.x = Math.PI / 2 - .3; const b = mesh(new THREE.BoxGeometry(.6, 3.6, 3), steel, 0, 4.2, -5.6, t); b.rotation.x = -.3; }
  else if (tier === 1) { const f = std(0xff6f00, .5); mesh(new THREE.BoxGeometry(.5, .5, 11), f, 0, 0, -5, t); mesh(new THREE.BoxGeometry(.5, 4, .5), f, 0, -2, -10.3, t); mesh(new THREE.BoxGeometry(.2, 1.4, 10), steel, 0, -3.6, -5, t); }
  else { const col = tier === 2 ? 0xff6f00 : tier === 3 ? 0x212121 : 0x00bcd4; mesh(new THREE.BoxGeometry(2.6, 3, 5), std(col, .45, .2), 0, 0, -1.5, t); mesh(new THREE.BoxGeometry(.5, 1.6, tier >= 3 ? 12 : 9), tier === 4 ? new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x00e5ff, emissiveIntensity: 2 }) : steel, 0, 0, -9.5, t); }
}

// ---------- Fahrzeuge ----------
function wheel(r, w, parent, x, y, z) { const m = mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), std(0x212121, .9), x, y, z, parent); mesh(new THREE.CylinderGeometry(r * .5, r * .5, w + .2, 10).rotateZ(Math.PI / 2), std(0xffb300, .4, .5), x, y, z, parent); return m; }
function makeVehicle(id) {
  if (PAK.ok) { const v = makeVehicleReal(id); v.traverse(o => { if (o.isMesh) o.castShadow = true; }); return v; }
  const g = new THREE.Group(), yel = std(0xffb300, .4, .3), grn = std(0x2e7d32, .45, .3), dark = std(0x263238, .5, .4), glass = new THREE.MeshStandardMaterial({ color: 0x81d4fa, roughness: .05, metalness: .3, transparent: true, opacity: .7 });
  const bed = new THREE.Group(); g.add(bed); g.userData.bed = bed; g.userData.wheels = [];
  if (id === "karre") { mesh(new THREE.BoxGeometry(10, 4, 12), std(0x43a047, .5, .3), 0, 5, -10, g); g.userData.wheels.push(wheel(2.6, 1.4, g, 0, 2.6, -17)); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.6, .6, 12), dark, sx * 3.5, 6, -2, g); bed.position.set(0, 7, -10); g.userData.cap = [2, 3, 4]; g.userData.walk = true; }
  if (id === "quad") { mesh(new THREE.BoxGeometry(10, 5, 16), std(0xc62828, .4, .3), 0, 6, -2, g); mesh(new THREE.BoxGeometry(6, 2, 8), dark, 0, 9.5, 0, g); for (const [x, z] of [[-6, -7], [6, -7], [-6, 5], [6, 5]]) g.userData.wheels.push(wheel(3, 2.6, g, x, 3, z)); const tr = new THREE.Group(); tr.position.set(0, 0, 16); g.add(tr); mesh(new THREE.BoxGeometry(12, 3, 14), std(0x546e7a, .6, .4), 0, 4, 0, tr); for (const sx of [-1, 1]) g.userData.wheels.push(wheel(2.5, 1.8, tr, sx * 7, 2.5, 0)); bed.position.set(0, 6, 16); g.userData.cap = [3, 3, 4]; g.userData.seat = [0, 9, 1]; }
  if (id === "traktor") { mesh(new THREE.BoxGeometry(14, 8, 26), grn, 0, 8, -6, g); mesh(new THREE.BoxGeometry(12, 12, 12), glass, 0, 18, 2, g); mesh(new THREE.BoxGeometry(13, 1.5, 13), grn, 0, 24.5, 2, g); for (const sx of [-1, 1]) { g.userData.wheels.push(wheel(4, 3, g, sx * 8, 4, -14)); g.userData.wheels.push(wheel(7, 4, g, sx * 9, 7, 4)); } mesh(new THREE.CylinderGeometry(1, 1, 8, 8), dark, 4, 16, -14, g); const tr = new THREE.Group(); tr.position.set(0, 0, 30); g.add(tr); mesh(new THREE.BoxGeometry(16, 3, 26), std(0x795548, .7), 0, 6, 0, tr); for (const sx of [-1, 1]) for (const z of [-8, 8]) mesh(new THREE.BoxGeometry(.8, 10, .8), dark, sx * 7.5, 11, z, tr); for (const sx of [-1, 1]) g.userData.wheels.push(wheel(3.5, 2.4, tr, sx * 9, 3.5, 0)); bed.position.set(0, 8, 30); g.userData.cap = [3, 4, 6]; }
  if (id === "forwarder") { mesh(new THREE.BoxGeometry(14, 9, 18), grn, 0, 10, -16, g); mesh(new THREE.BoxGeometry(12, 11, 10), glass, 0, 20, -18, g); mesh(new THREE.BoxGeometry(16, 4, 40), grn, 0, 7, 12, g); for (const z of [-20, -10, 8, 18]) for (const sx of [-1, 1]) g.userData.wheels.push(wheel(4.2, 3.4, g, sx * 9, 4.2, z)); for (const sx of [-1, 1]) for (const z of [0, 12, 26]) mesh(new THREE.BoxGeometry(.8, 14, .8), dark, sx * 7.6, 15, z, g); const crane = new THREE.Group(); crane.position.set(0, 12, -6); g.add(crane); mesh(new THREE.CylinderGeometry(1.6, 1.6, 6, 10), yel, 0, 3, 0, crane); const arm = mesh(new THREE.BoxGeometry(1.6, 1.6, 26), yel, 0, 10, 10, crane); arm.rotation.x = -.3; g.userData.crane = crane; bed.position.set(0, 9, 14); g.userData.cap = [3, 6, 8]; }
  if (id === "harvester") { mesh(new THREE.BoxGeometry(16, 10, 30), std(0xffb300, .45, .3), 0, 11, 4, g); mesh(new THREE.BoxGeometry(13, 12, 11), glass, 0, 22, -4, g); mesh(new THREE.BoxGeometry(14, 1.5, 12), std(0xffb300, .45, .3), 0, 28.5, -4, g); for (const z of [-8, 2, 12, 20]) for (const sx of [-1, 1]) g.userData.wheels.push(wheel(4.4, 3.6, g, sx * 9.5, 4.4, z)); const boom = new THREE.Group(); boom.position.set(0, 16, -10); g.add(boom); const b1 = mesh(new THREE.BoxGeometry(2, 2, 24), dark, 0, 2, -10, boom); b1.rotation.x = .25; const head = new THREE.Group(); head.position.set(0, -3, -22); boom.add(head); mesh(new THREE.BoxGeometry(6, 7, 5), std(0xff6f00, .4, .3), 0, 0, 0, head); mesh(new THREE.CylinderGeometry(3.2, 3.2, .4, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: .9, roughness: .2 }), 0, -4, -2, head); g.userData.boom = boom; g.userData.head = head; bed.position.set(0, 16, 12); g.userData.cap = [3, 4, 8]; }
  if (id === "heli") { mesh(new THREE.SphereGeometry(9, 18, 14), std(0xff6f00, .35, .3), 0, 0, 0, g).scale.set(1, .85, 1.6); mesh(new THREE.SphereGeometry(6, 14, 10), glass, 0, 2, -9, g); mesh(new THREE.CylinderGeometry(1.6, .8, 26, 10).rotateX(Math.PI / 2), std(0xff6f00, .35, .3), 0, 2, 24, g); const rot = new THREE.Group(); rot.position.y = 10; g.add(rot); for (const r of [0, Math.PI / 2]) { const b = mesh(new THREE.BoxGeometry(56, .4, 2.4), dark, 0, 0, 0, rot); b.rotation.y = r; } g.userData.rotor = rot; for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(1, 1, 22), dark, sx * 6, -9, 0, g); const hook = new THREE.Group(); hook.position.set(0, -14, 0); g.add(hook); mesh(new THREE.CylinderGeometry(.2, .2, 10, 4), dark, 0, 5, 0, hook); bed.position.set(0, -18, 0); g.userData.cap = [3, 4, 8]; g.userData.fly = true; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function setVehicle(id) {
  if (id === vehId) return; vehId = id;
  if (vehModel) vehRoot.remove(vehModel); vehModel = id === "fuss" ? null : makeVehicle(id); if (vehModel) vehRoot.add(vehModel);
  // Ladung: Stämme-Instanzen in der Kraxe oder auf der Ladefläche
  if (carryMesh) carryMesh.parent && carryMesh.parent.remove(carryMesh);
  const [bm] = tc(barkTex(false), .5, 1);
  carryMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.1, 1, 10).rotateZ(Math.PI / 2), [new THREE.MeshStandardMaterial({ map: bm, roughness: .9 }), new THREE.MeshStandardMaterial({ map: ringsTex("#e8c28a") }), new THREE.MeshStandardMaterial({ map: ringsTex("#e8c28a") })], 60);
  carryMesh.castShadow = true; carryMesh.count = 0; carryMesh.frustumCulled = false; carryMesh.setColorAt(0, tmpC.set(1, 1, 1));
  (vehModel ? vehModel.userData.bed : playerParts.rack).add(carryMesh);
  viewScale = id === "fuss" || id === "karre" ? 1 : id === "heli" ? 1.6 : 1.25; resize(W, H);
}

// ---------- Effekte ----------
function radial(inner, outer, n = 64) { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function buildFx() {
  const [bm] = pk("bark_brown_02", 1, .5) || tc(barkTex(false), .5, 1);
  const logGeo = new THREE.CylinderGeometry(2, 2, 14, 12).rotateZ(Math.PI / 2);
  const logMats = () => [new THREE.MeshStandardMaterial({ map: bm, roughness: .9 }), new THREE.MeshStandardMaterial({ map: ringsTex("#e8c28a"), roughness: .8 }), new THREE.MeshStandardMaterial({ map: ringsTex("#e8c28a"), roughness: .8 })];
  logMesh = new THREE.InstancedMesh(logGeo, logMats(), 300); logMesh.castShadow = true; logMesh.count = 0; logMesh.frustumCulled = false; logMesh.setColorAt(0, tmpC.set(1, 1, 1)); scene.add(logMesh);
  flyMesh = new THREE.InstancedMesh(logGeo, logMats(), 60); flyMesh.castShadow = true; flyMesh.count = 0; flyMesh.frustumCulled = false; flyMesh.setColorAt(0, tmpC.set(1, 1, 1)); scene.add(flyMesh);
  pileMesh = new THREE.InstancedMesh(logGeo, logMats(), 160); pileMesh.castShadow = true; pileMesh.count = 0; pileMesh.frustumCulled = false; pileMesh.setColorAt(0, tmpC.set(1, 1, 1)); scene.add(pileMesh);
  const [wm] = wt(.05, .2); boardMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(30, 1.6, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, map: wm, roughness: .7 }), 160); boardMesh.castShadow = true; boardMesh.count = 0; boardMesh.frustumCulled = false; boardMesh.setColorAt(0, tmpC.set(1, 1, 1)); scene.add(boardMesh);
  cashMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 2.2, 5), new THREE.MeshStandardMaterial({ map: cashTex(), roughness: .7 }), 60); cashMesh.castShadow = true; cashMesh.count = 0; cashMesh.frustumCulled = false; scene.add(cashMesh);
  chipMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, .4, .8), std(0xd7a86e, .8), 300); chipMesh.frustumCulled = false; for (let i = 0; i < 300; i++) { chipMesh.setMatrixAt(i, ZERO); chipData.push({ on: false }); } scene.add(chipMesh);
  const mkPts = (n, size, blend = THREE.AdditiveBlending) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: radial("rgba(255,255,255,1)", "rgba(255,255,255,0)"), vertexColors: true, transparent: true, depthWrite: false, blending: blend })); p.frustumCulled = false; scene.add(p); return p; };
  dust = mkPts(500, 3.5, THREE.NormalBlending); for (let i = 0; i < 500; i++) dustData.push({ on: false });
  leaves = mkPts(300, 3, THREE.NormalBlending); for (let i = 0; i < 300; i++) leafData.push({ on: false });
  flies = mkPts(80, 4); flies.userData.d = Array.from({ length: 80 }, () => ({ x: Math.random() * WW, y: Math.random() * FOREST_Y, h: 6 + Math.random() * 20, ph: Math.random() * 6 }));
  const fireT = radial("rgba(255,230,120,1)", "rgba(255,80,0,0)"), smokeT = radial("rgba(90,90,90,.6)", "rgba(90,90,90,0)");
  for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); fires.push(s); }
  for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false })); s.visible = false; s.userData = { on: false }; scene.add(s); smokes.push(s); }
  // Lkw
  truck = new THREE.Group(); scene.add(truck); truck.visible = false;
  mesh(new THREE.BoxGeometry(16, 16, 18), std(0x1565c0, .4, .3), 0, 12, -26, truck); mesh(new THREE.BoxGeometry(14, 6, 1), new THREE.MeshStandardMaterial({ color: 0x81d4fa, roughness: .05 }), 0, 16, -35.5, truck);
  mesh(new THREE.BoxGeometry(16, 3, 52), std(0x37474f, .6, .4), 0, 6, 10, truck);
  for (const z of [-28, -14, 20, 32]) for (const sx of [-1, 1]) wheel(4, 3, truck, sx * 8, 4, z);
  for (const sx of [-1, 1]) for (const z of [-8, 10, 28]) mesh(new THREE.BoxGeometry(.8, 14, .8), std(0x263238), sx * 7.6, 14, z, truck);
  truck.userData.load = new THREE.InstancedMesh(logGeo.clone().scale(1, 1, 1), logMats(), 30); truck.userData.load.count = 0; truck.userData.load.setColorAt(0, tmpC.set(1, 1, 1)); truck.userData.load.frustumCulled = false; truck.add(truck.userData.load);
  if (PAK.ok) { truck.children.filter(o => o !== truck.userData.load).forEach(o => truck.remove(o)); makeTruckReal(truck); }
  truck.rotation.y = Math.PI / 2;
}
export function fxChips(x, y, h, n = 6, col = "#d7a86e") {
  for (let i = 0; i < n; i++) { const k = chipData.findIndex(d => !d.on); if (k < 0) return; const a = Math.random() * 6.283, s = 20 + Math.random() * 50; chipData[k] = { on: true, x, y: h, z: y, vx: Math.cos(a) * s, vy: 30 + Math.random() * 50, vz: Math.sin(a) * s, r: Math.random() * 6, t: 0 }; chipMesh.setColorAt(k, tmpC.set(col)); }
  if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
}
export function fxDust(x, y, h, n = 8, col = [.85, .75, .55]) {
  const pos = dust.geometry.attributes.position.array, c = dust.geometry.attributes.color.array;
  for (let i = 0; i < n; i++) { const k = dustData.findIndex(d => !d.on); if (k < 0) return; const a = Math.random() * 6.283, s = 8 + Math.random() * 25; dustData[k] = { on: true, x, y: h, z: y, vx: Math.cos(a) * s, vy: 5 + Math.random() * 18, vz: Math.sin(a) * s, t: 0, life: .8 + Math.random() * .8, c: col }; }
}
export function fxLeaves(x, y, n = 6) {
  for (let i = 0; i < n; i++) { const k = leafData.findIndex(d => !d.on); if (k < 0) return; const col = C(zone.leaf[Math.floor(Math.random() * zone.leaf.length)]); leafData[k] = { on: true, x: x + (Math.random() - .5) * 20, y: 25 + Math.random() * 15, z: y + (Math.random() - .5) * 20, vx: (Math.random() - .5) * 10, vz: (Math.random() - .5) * 10, t: 0, life: 3 + Math.random() * 2, ph: Math.random() * 6, c: [col.r, col.g, col.b] }; }
}
export function fxSmoke(x, y, h, size = 10) { const s = smokes.find(o => !o.userData.on); if (!s) return; s.userData = { on: true, x, y: h, z: y, t: 0, life: 2.5, size }; s.visible = true; }

// ---------- Bild für Bild ----------
export function render(st) {
  const { t, dt, pl, trees, items, flyers, pile, stack, money, night, workers, animals, burning, cargo, cap, chop, rain, wind, truckSt } = st;
  timeU.value = t;
  // Kamera
  if (camMode === "nah") { let d = pl.a - camYawV; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; camYawV += d * Math.min(1, dt * 2.2); } else camYawV += -camYawV * Math.min(1, dt * 3);
  const fx = Math.sin(camYawV), fz = -Math.cos(camYawV);
  let tx = pl.x + (camMode === "nah" ? fx * 40 : 0), tz = pl.y + (camMode === "nah" ? fz * 40 : -10);
  if (focus) { tx = focus.x; tz = focus.z; }
  camT.x += (tx - camT.x) * Math.min(1, dt * 5); camT.z += (tz - camT.z) * Math.min(1, dt * 5);
  const pitch = camMode === "nah" ? 34 * Math.PI / 180 : camMode === "oben" ? 84 * Math.PI / 180 : PITCH, cd = camMode === "nah" ? camDist * .7 : camDist;
  camera.position.set(camT.x - fx * Math.cos(pitch) * cd, Math.sin(pitch) * cd + (pl.fly ? 40 : 0), camT.z - fz * Math.cos(pitch) * cd); camera.lookAt(camT.x, pl.fly ? 30 : 0, camT.z);
  // Licht
  const day = 1 - night, dusk = Math.max(0, 1 - Math.abs(night - .5) * 3.2), wet = rain ? .35 : 0;
  sun.position.set(camT.x - 420 + night * 800, 620, camT.z - 380); sun.target.position.set(camT.x, 0, camT.z + 30);
  sun.intensity = (.25 + day * 3) * (1 - wet); sun.color.setRGB(1, .95 - dusk * .25, .86 - dusk * .45).lerp(tmpC.set(.55, .68, 1), night * .9);
  hemi.intensity = .14 + day * .5; scene.environmentIntensity = .15 + day * .5;
  const sky = tmpC.set(zone.sky).lerp(C("#081426"), night * .85); if (dusk > 0) sky.lerp(C("#ff9e6b"), dusk * .3); if (rain) sky.lerp(C("#78909c"), .45);
  scene.background.copy(sky); scene.fog.color.copy(sky); scene.fog.near = camDist * (rain ? .7 : 1.2); scene.fog.far = camDist * (rain ? 2 : 3.2);
  updateWorld(t, dt, night);
  updateAtmo({ t, dt, night, dusk, rain, camT, sunPos: sun.position, zone });
  headLight.intensity = night > .35 ? (night - .35) * 6000 : 0;
  winMats.forEach(m => m.emissiveIntensity = .05 + night * 1.6);
  // Figur oder Fahrzeug
  const v = VEHICLES.find(o => o.id === vehId) || VEHICLES[0], walking = !vehModel || (vehModel.userData.walk);
  const moving = pl.sp > 5, ph = t * (6 + pl.sp * .06);
  player.position.set(pl.x, (pl.fly ? 55 : 0), pl.y); player.rotation.y = -pl.a;
  const P = playerParts; player.visible = !vehModel || vehModel.userData.walk || vehModel.userData.seat;
  if (vehModel) { vehModel.position.set(pl.x, (pl.fly ? 55 + Math.sin(t * 2) : 0), pl.y); vehModel.rotation.set(pl.fly ? .08 : 0, -pl.a, pl.fly ? -pl.turn * .2 : 0);
    if (vehModel.userData.walk) { player.position.set(pl.x + Math.sin(pl.a) * 4, 0, pl.y - Math.cos(pl.a) * 4); }
    else if (vehModel.userData.seat) { const s = vehModel.userData.seat; player.position.set(pl.x + Math.sin(pl.a) * -s[2], s[1] - 6, pl.y - Math.cos(pl.a) * -s[2]); }
    vehModel.userData.wheels.forEach(w => w.rotation.x += pl.sp * dt * .25);
    if (vehModel.userData.rotor) vehModel.userData.rotor.rotation.y += dt * 30; if (vehModel.userData.tail) vehModel.userData.tail.rotation.x += dt * 50;
    if (vehModel.userData.boom) { vehModel.userData.boom.rotation.y = chop > 0 ? Math.sin(t * 6) * .25 : 0; vehModel.userData.head.rotation.x = chop > 0 ? t * 20 : 0; }
    if (vehModel.userData.crane) vehModel.userData.crane.rotation.y = Math.sin(t * .8) * .7;
    if (moving && !pl.fly && Math.random() < .3) fxDust(pl.x - Math.sin(pl.a) * 12, pl.y + Math.cos(pl.a) * 12, 2, 2, zone.snow ? [1, 1, 1] : [.7, .6, .45]);
    if (Math.random() < .2) fxSmoke(pl.x - Math.sin(pl.a) * 6, pl.y + Math.cos(pl.a) * 6, pl.fly ? 60 : 22, 5);
  }
  const sitting = vehModel && vehModel.userData.seat;
  P.legL.rotation.x = moving && !sitting ? Math.sin(ph) * .7 : sitting ? -1.2 : 0; P.legR.rotation.x = moving && !sitting ? -Math.sin(ph) * .7 : sitting ? -1.2 : 0;
  if (chop > 0 && walking) { const sw = Math.sin(t * (toolTier >= 2 ? 30 : 12)); P.armR.rotation.x = toolTier >= 2 ? -1.2 + sw * .08 : -1.6 + sw * 1.1; P.armL.rotation.x = toolTier >= 2 ? -1.1 : -1.3 + sw * .6; }
  else if (vehModel && vehModel.userData.walk) { P.armR.rotation.x = P.armL.rotation.x = -.9; }
  else { P.armR.rotation.x = moving ? -Math.sin(ph) * .6 : 0; P.armL.rotation.x = moving ? Math.sin(ph) * .6 : 0; }
  toolHolder.visible = walking && !(vehModel && vehModel.userData.walk && chop <= 0);
  P.torso.position.y = 9.5 + (moving ? Math.abs(Math.sin(ph)) * .4 : 0);
  ghost.visible = !pl.fly && !realPl;
  if (realPl) { realPl.visible = true; if (realPl.userData.sil) realPl.userData.sil.forEach(m => m.visible = walking); animWorker(realPl, dt, t, sitting ? 0 : (vehModel && vehModel.userData.walk ? Math.max(pl.sp, 0) * .8 : pl.sp), chop > 0 && walking && !(vehModel && vehModel.userData.walk), toolTier >= 2, !!sitting); }
  // Ladung stapeln: zu Fuß in der Kraxe, sonst auf der Ladefläche
  { const cols = vehModel ? vehModel.userData.cap[0] : 1, maxL = vehModel ? vehModel.userData.cap[2] : 16, show = Math.min(60, cargo.length, cols * maxL), len = vehModel ? (vehModel.userData.fly ? 14 : 10) : 7;
    for (let i = 0; i < show; i++) { const tp = cargo[Math.floor(i * cargo.length / Math.max(show, 1))];
      if (vehModel) { tmpQ.setFromEuler(tmpE.set(0, Math.PI / 2, 0)); tmpV.set((i % cols - (cols - 1) / 2) * 2.4, 1 + Math.floor(i / cols) * 2.2, 0); }
      else { tmpQ.identity(); tmpV.set(0, (i % 8) * 2.2 - 3, 1.6 + Math.floor(i / 8) * 2.3); }
      tmpM.compose(tmpV, tmpQ, tmpS.set(len, 1, 1)); carryMesh.setMatrixAt(i, tmpM); carryMesh.setColorAt(i, tmpC.set(ITEMS[tp] ? ITEMS[tp].col : "#8d5a2b")); }
    carryMesh.count = show; carryMesh.instanceMatrix.needsUpdate = true; if (carryMesh.instanceColor) carryMesh.instanceColor.needsUpdate = true; }
  // Bäume
  const st2 = zone.st, gIdx = new Array(ghosts.length).fill(0);
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i], dxp = tr.x - camT.x, dzp = tr.y - camT.z, vis = Math.abs(dxp) < 520 && Math.abs(dzp) < 700;
    if (!vis && !tr.dirty) continue; tr.dirty = false;
    const grow = tr.grow === undefined ? 1 : tr.grow, s = tr.sc * (.25 + .75 * grow);
    if (!tr.alive || tr.burnt) {
      for (const p of parts) p.mesh.setMatrixAt(i, ZERO);
      tmpM.compose(tmpV.set(tr.x, 0, tr.y), tmpQ.setFromEuler(tmpE.set(0, tr.rot, 0)), tmpS.set(st2.trunk[0] * tr.sc * 1.05, 3.5 * tr.sc, st2.trunk[0] * tr.sc * 1.05)); stumps.setMatrixAt(i, tmpM);
      if (tr.burnt) stumps.setColorAt(i, tmpC.set("#212121"));
      continue;
    }
    stumps.setMatrixAt(i, ZERO);
    const sway = Math.sin(t * (1.2 + wind) + tr.x * .05 + tr.y * .03) * (.012 + wind * .04), hit = tr.hit > 0 ? (Math.random() - .5) * .06 : 0;
    tmpQ.setFromEuler(tmpE.set(sway + hit, tr.rot, sway * .7 - hit));
    const h = st2.trunk[1] * s, r = st2.trunk[0] * s * (zone.big ? 1 : 1);
    tmpM.compose(tmpV.set(tr.x, 0, tr.y), tmpQ, st2.real ? tmpS.set(s, s, s) : tmpS.set(r, h, r)); parts[0].mesh.setMatrixAt(i, tmpM);
    if (tr.beetle) parts[0].mesh.setColorAt(i, tmpC.set("#8d6e63")); else parts[0].mesh.setColorAt(i, tmpC.set(st2.col));
    // Kronen (vor der Figur halb durchsichtig)
    const near = !pl.fly && Math.abs(tr.x - pl.x) < 34 && tr.y - pl.y > -6 && tr.y - pl.y < 60;
    for (let k = 1; k < parts.length; k++) {
      const o = parts[k].off; tmpV.set(o[0] * s, o[1] * s, o[2] * s).applyQuaternion(tmpQ); tmpV.x += tr.x; tmpV.z += tr.y;
      tmpM.compose(tmpV, tmpQ, tmpS.set(s, s, s));
      const col = tr.fire > 0 ? "#3e2723" : tr.beetle ? "#a1887f" : zone.leafTint(zone.leaf[tr.ci]).getStyle();
      if (near && gIdx[k - 1] < 40) { parts[k].mesh.setMatrixAt(i, ZERO); const gm = ghosts[k - 1]; gm.setMatrixAt(gIdx[k - 1], tmpM); gm.setColorAt(gIdx[k - 1], tmpC.set(col)); gIdx[k - 1]++; }
      else { parts[k].mesh.setMatrixAt(i, tmpM); parts[k].mesh.setColorAt(i, tmpC.set(col)); }
    }
    if (tr.hit > 0 && Math.random() < .25) fxLeaves(tr.x, tr.y, 1);
  }
  for (const p of parts) { p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
  ghosts.forEach((g, k) => { g.count = gIdx[k]; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; });
  stumps.instanceMatrix.needsUpdate = true; if (stumps.instanceColor) stumps.instanceColor.needsUpdate = true;
  // Fallende Bäume
  for (const f of fallers) { if (!f.on) continue; f.t += dt; const k = Math.min(1, f.t / 1.1), a = k * k * (Math.PI / 2 - .05) + (k >= 1 ? Math.sin((f.t - 1.1) * 14) * Math.max(0, .06 - (f.t - 1.1) * .08) : 0);
    f.g.rotation.set(0, f.dir, 0); f.g.rotateX(a); if (f.t > 1.05 && !f.bounced) { f.bounced = true; fxDust(f.g.position.x - Math.sin(f.dir) * 20, f.g.position.z - Math.cos(f.dir) * 20, 2, 20, zone.snow ? [1, 1, 1] : [.7, .62, .5]); fxLeaves(f.g.position.x - Math.sin(f.dir) * 25, f.g.position.z - Math.cos(f.dir) * 25, 10); }
    if (f.t > 1.6) { const fade = Math.min(1, (f.t - 1.6) / .6); f.g.position.y = -fade * 8; f.g.children.forEach(m => { if (!m.userData.trunk) { m.material.transparent = true; m.material.opacity = 1 - fade; } }); }
    if (f.t > 2.2) { f.on = false; f.bounced = false; f.g.visible = false; f.g.position.y = 0; } }
  // Stämme am Boden
  let n = 0; for (const it of items) { if (n >= 300) break; tmpQ.setFromEuler(tmpE.set(0, it.rot || 0, 0)); tmpM.compose(tmpV.set(it.x, 2 + (it.h || 0), it.y), tmpQ, tmpS.set(1, 1, 1)); logMesh.setMatrixAt(n, tmpM); logMesh.setColorAt(n, tmpC.set(ITEMS[it.type].col)); n++; }
  logMesh.count = n; logMesh.instanceMatrix.needsUpdate = true; if (logMesh.instanceColor) logMesh.instanceColor.needsUpdate = true;
  n = 0; for (const f of flyers) { if (n >= 60) break; tmpQ.setFromEuler(tmpE.set(f.t * 6, f.t * 3, 0)); tmpM.compose(tmpV.set(f.x, 4 + f.h, f.y), tmpQ, tmpS.set(.6, .6, .6)); flyMesh.setMatrixAt(n, tmpM); flyMesh.setColorAt(n, tmpC.set(ITEMS[f.type].col)); n++; }
  flyMesh.count = n; flyMesh.instanceMatrix.needsUpdate = true; if (flyMesh.instanceColor) flyMesh.instanceColor.needsUpdate = true;
  // Stapel: Stämme vor dem Sägewerk (Pyramide), Bretter daneben, Geld
  n = Math.min(160, pile.length); for (let i = 0; i < n; i++) { const L = Math.floor(i / 10), j = i % 10, row = j % 5; tmpQ.setFromEuler(tmpE.set(0, 0, 0)); tmpM.compose(tmpV.set(PILE.x - 18 + row * 4.2 + (L % 2) * 2, 3 + L * 3.8, PILE.y - 8 + Math.floor(j / 5) * 15), tmpQ.setFromEuler(tmpE.set(0, Math.PI / 2, 0)), tmpS.set(1.1, 1, 1)); pileMesh.setMatrixAt(i, tmpM); pileMesh.setColorAt(i, tmpC.set(ITEMS[pile[pile.length - 1 - i]].col)); }
  pileMesh.count = n; pileMesh.instanceMatrix.needsUpdate = true; if (pileMesh.instanceColor) pileMesh.instanceColor.needsUpdate = true;
  n = Math.min(160, stack); for (let i = 0; i < n; i++) { const L = Math.floor(i / 6), j = i % 6; tmpM.compose(tmpV.set(STACK.x, 2.4 + L * 1.7, STACK.y - 14 + j * 5.6), tmpQ.setFromEuler(tmpE.set(0, (L % 2) * .04, 0)), tmpS.set(1, 1, 1)); boardMesh.setMatrixAt(i, tmpM); boardMesh.setColorAt(i, tmpC.set(ITEMS[zone.wood].end)); }
  boardMesh.count = n; boardMesh.instanceMatrix.needsUpdate = true; if (boardMesh.instanceColor) boardMesh.instanceColor.needsUpdate = true;
  n = Math.max(0, Math.min(60, Math.floor(Math.log10(money + 1) * 7))); for (let i = 0; i < n; i++) { const L = Math.floor(i / 6), j = i % 6; tmpM.compose(tmpV.set(CASH.x - 11 + (j % 3) * 10.5, 2.4 + L * 2.4, CASH.y - 3 + Math.floor(j / 3) * 6), tmpQ.setFromEuler(tmpE.set(0, ((i * 7) % 5 - 2) * .02, 0)), tmpS.set(1, 1, 1)); cashMesh.setMatrixAt(i, tmpM); }
  cashMesh.count = n; cashMesh.instanceMatrix.needsUpdate = true;
  millSaw.rotation.x += dt * (pile.length ? 25 : 2);
  if (pile.length && Math.random() < .4) fxDust(MILL.x + 30, MILL.y - 5, 14, 2);
  // Waldarbeiter
  while (workerModels.length < workers.length && PAK.ok) { const m = makeWorker("neon"); const ax = axeModel(); if (ax) { const h = new THREE.Group(); h.rotation.set(0, 0, -Math.PI / 2); h.add(ax); m.userData.holder.add(h); } const lg = new THREE.Group(); lg.position.set(0, 16, 4); m.add(lg); mesh(new THREE.CylinderGeometry(1.5, 1.5, 9, 10).rotateZ(Math.PI / 2), logMesh.material, 0, 0, 0, lg); m.userData.lg = lg; m.userData.real = true; scene.add(m); workerModels.push(m); }
  while (workerModels.length < workers.length) { const m = makeCharacter(false, { shirt: "#ff6d00", shirt2: "#ffea00", pants: "#37474f", helm: "#ffeb3b" }); const ax = new THREE.Group(); ax.position.set(0, -5.4, 0); m.userData.p.armR.add(ax); mesh(new THREE.CylinderGeometry(.4, .45, 10, 8), std(0x8d6e63), 0, 3, -1, ax).rotation.x = Math.PI / 2 - .3; mesh(new THREE.BoxGeometry(.6, 3.6, 3), std(0xcfd8dc, .25, .9), 0, 4.2, -5.6, ax); const lg = new THREE.Group(); lg.position.set(0, 13, 3); m.add(lg); mesh(new THREE.CylinderGeometry(1.5, 1.5, 9, 8).rotateZ(Math.PI / 2), std(0x8d5a2b), 0, 0, 0, lg); m.userData.lg = lg; scene.add(m); workerModels.push(m); }
  while (workerModels.length > workers.length) scene.remove(workerModels.pop());
  workerModels.forEach((m, i) => { const w = workers[i], p = m.userData.p; m.position.set(w.x, 0, w.y); m.rotation.y = -w.a; const mv = w.st !== "chop" && w.st !== "wait", ph2 = t * 9 + i;
    if (m.userData.real) { animWorker(m, dt, t + i * .37, mv ? 45 : 0, w.st === "chop", false, false); m.userData.lg.visible = w.carry.length > 0; return; }
    p.legL.rotation.x = mv ? Math.sin(ph2) * .7 : 0; p.legR.rotation.x = mv ? -Math.sin(ph2) * .7 : 0; p.armR.rotation.x = w.st === "chop" ? -1.6 + Math.sin(t * 12 + i) * 1.1 : mv ? -Math.sin(ph2) * .5 : 0; m.userData.lg.visible = w.carry.length > 0; });
  // Tiere
  const seen = new Set();
  for (const an of animals) { let m = animalModels.get(an); if (!m) { m = (an.type === "hase" && makeFox()) || makeAnimal(an.type); scene.add(m); animalModels.set(an, m); } seen.add(an);
    m.position.set(an.x, 0, an.y); m.rotation.y = -an.a; const mv = an.sp > 2; if (m.userData.mixer) { animFox(m, dt, an.sp); continue; } m.userData.legs.forEach((l, k) => l.rotation.x = mv ? Math.sin(t * 12 + k * Math.PI) * .6 : 0); if (m.userData.head) m.userData.head.rotation.x = an.graze ? .6 : 0; }
  animalModels.forEach((m, an) => { if (!seen.has(an)) { scene.remove(m); animalModels.delete(an); } });
  // Feuer
  let fi = 0; for (const tr of burning) { for (let k = 0; k < 3 && fi < fires.length; k++, fi++) { const s = fires[fi]; s.visible = true; const fl = .7 + Math.random() * .6; s.position.set(tr.x + (Math.random() - .5) * 10, 15 + k * 10 + Math.random() * 5, tr.y + (Math.random() - .5) * 10); s.scale.set(16 * fl, 22 * fl, 1); } if (Math.random() < .3) fxSmoke(tr.x, tr.y, 40, 18); }
  for (; fi < fires.length; fi++) fires[fi].visible = false;
  // Lkw
  truck.visible = truckSt.st !== "weg"; if (truck.visible) { truck.position.set(truckSt.x, 0, 1760); const L = truck.userData.load; L.count = Math.min(30, Math.round(30 * truckSt.loaded / Math.max(1, truckSt.need))); for (let i = 0; i < L.count; i++) { tmpM.compose(tmpV.set((i % 3 - 1) * 4.4, 9.5 + Math.floor(i / 3) * 1.4 * 0 + Math.floor(i / 9) * 4.2, -6 + (Math.floor(i / 3) % 3) * 14), tmpQ.setFromEuler(tmpE.set(0, Math.PI / 2, 0)), tmpS.set(1.6, 1, 1)); L.setMatrixAt(i, tmpM); L.setColorAt(i, tmpC.set(ITEMS[zone.wood].col)); } L.instanceMatrix.needsUpdate = true; if (L.instanceColor) L.instanceColor.needsUpdate = true; }
  // Glühwürmchen in der Nacht
  flies.visible = night > .5; if (flies.visible) { const pos = flies.geometry.attributes.position.array, c = flies.geometry.attributes.color.array; flies.userData.d.forEach((d, i) => { pos[i * 3] = d.x + Math.sin(t * .5 + d.ph) * 15; pos[i * 3 + 1] = d.h + Math.sin(t + d.ph) * 3; pos[i * 3 + 2] = d.y + Math.cos(t * .4 + d.ph) * 15; const b = (Math.sin(t * 3 + d.ph) * .5 + .5) * night; c[i * 3] = b; c[i * 3 + 1] = b; c[i * 3 + 2] = b * .3; }); flies.geometry.attributes.position.needsUpdate = flies.geometry.attributes.color.needsUpdate = true; }
  if (birds) { birds.forEach(b => b.m.visible = night < .6 && !rain); stepBirds(birds, dt, t); }
  stepParticles(dt, t);
  renderer.render(scene, camera);
}
function makeAnimal(type) {
  const g = new THREE.Group(), legs = [];
  if (type === "hirsch") { const b = std(0x8d5a2b, .7), w = std(0xf5e6d3, .8); mesh(new THREE.CapsuleGeometry(3, 8, 4, 10).rotateX(Math.PI / 2), b, 0, 10, 0, g); const h = new THREE.Group(); h.position.set(0, 13, -7); g.add(h); mesh(new THREE.CylinderGeometry(1.3, 1.8, 6, 8), b, 0, 2.5, -1, h).rotation.x = -.5; mesh(new THREE.SphereGeometry(2, 10, 8), b, 0, 5.5, -3, h); mesh(new THREE.ConeGeometry(1.2, 3, 8).rotateX(-Math.PI / 2), b, 0, 5, -5.5, h); for (const sx of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(.25, .3, 6, 5), std(0xd7ccc8, .6), sx * 1.6, 9, -3, h); a.rotation.z = sx * .4; const a2 = mesh(new THREE.CylinderGeometry(.2, .25, 3, 5), std(0xd7ccc8, .6), sx * 2.6, 10.5, -4, h); a2.rotation.x = .6; } mesh(new THREE.SphereGeometry(1, 6, 4), w, 0, 10, 5.5, g); g.userData.head = h; for (const [x, z] of [[-1.8, -4], [1.8, -4], [-1.8, 4], [1.8, 4]]) legs.push(mesh(new THREE.CylinderGeometry(.6, .5, 8, 6).translate(0, -4, 0), b, x, 8, z, g)); }
  else if (type === "wildschwein") { const b = std(0x4e342e, .9); mesh(new THREE.CapsuleGeometry(3.2, 6, 4, 10).rotateX(Math.PI / 2), b, 0, 6, 0, g); mesh(new THREE.ConeGeometry(2.6, 6, 10).rotateX(-Math.PI / 2), b, 0, 6, -7.5, g); mesh(new THREE.CylinderGeometry(1, 1, .8, 10).rotateX(Math.PI / 2), std(0xbcaaa4), 0, 5.6, -10.6, g); for (const sx of [-1, 1]) mesh(new THREE.ConeGeometry(.3, 2, 5), std(0xffffff), sx * 1.2, 4.6, -9.6, g).rotation.x = -2; for (const [x, z] of [[-1.8, -3], [1.8, -3], [-1.8, 3], [1.8, 3]]) legs.push(mesh(new THREE.CylinderGeometry(.6, .5, 4, 6).translate(0, -2, 0), b, x, 4, z, g)); }
  else if (type === "baer") { const b = std(0x3e2723, .9); mesh(new THREE.CapsuleGeometry(5, 9, 6, 12).rotateX(Math.PI / 2), b, 0, 9, 0, g); const h = new THREE.Group(); h.position.set(0, 12, -10); g.add(h); mesh(new THREE.SphereGeometry(4, 12, 10), b, 0, 0, 0, h); mesh(new THREE.CapsuleGeometry(1.6, 2.4, 4, 8).rotateX(Math.PI / 2), std(0x6d4c41, .9), 0, -1, -4, h); for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(1.2, 8, 6), b, sx * 2.8, 3.2, 0, h); g.userData.head = h; for (const [x, z] of [[-3, -6], [3, -6], [-3, 6], [3, 6]]) legs.push(mesh(new THREE.CylinderGeometry(1.6, 1.6, 7, 8).translate(0, -3.5, 0), b, x, 7, z, g)); }
  else { const b = std(0xbcaaa4, .9); mesh(new THREE.SphereGeometry(2.2, 10, 8), b, 0, 2.4, 0, g).scale.set(1, .9, 1.3); mesh(new THREE.SphereGeometry(1.4, 8, 6), b, 0, 3.6, -2.6, g); for (const sx of [-1, 1]) mesh(new THREE.CapsuleGeometry(.35, 2.6, 3, 6), b, sx * .5, 6, -2.6, g); mesh(new THREE.SphereGeometry(.7, 6, 4), std(0xffffff), 0, 2.8, 2.8, g); for (const [x, z] of [[-1, 1], [1, 1]]) legs.push(mesh(new THREE.BoxGeometry(.6, .6, 2.4), b, x, .6, z, g)); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData.legs = legs; return g;
}
function stepParticles(dt, t) {
  for (let i = 0; i < chipData.length; i++) { const d = chipData[i]; if (!d.on) continue; d.t += dt; d.vy -= 200 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += dt * 12; if (d.y < .3) { d.y = .3; d.vx *= .5; d.vz *= .5; d.vy = 0; } if (d.t > 2.5) { d.on = false; chipMesh.setMatrixAt(i, ZERO); continue; } tmpQ.setFromEuler(tmpE.set(d.r, d.r * .7, 0)); tmpM.compose(tmpV.set(d.x, d.y, d.z), tmpQ, tmpS.set(1.5, 1.5, 1.5)); chipMesh.setMatrixAt(i, tmpM); }
  chipMesh.instanceMatrix.needsUpdate = true;
  const pos = dust.geometry.attributes.position.array, c = dust.geometry.attributes.color.array;
  for (let i = 0; i < dustData.length; i++) { const d = dustData[i]; if (!d.on) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) { d.on = false; pos[i * 3 + 1] = -9999; continue; } d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= .96; d.vz *= .96; pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; c[i * 3] = d.c[0]; c[i * 3 + 1] = d.c[1]; c[i * 3 + 2] = d.c[2]; }
  dust.material.opacity = .8; dust.geometry.attributes.position.needsUpdate = dust.geometry.attributes.color.needsUpdate = true;
  const lp = leaves.geometry.attributes.position.array, lc = leaves.geometry.attributes.color.array;
  for (let i = 0; i < leafData.length; i++) { const d = leafData[i]; if (!d.on) continue; d.t += dt; if (d.t > d.life || d.y < .3) { d.on = false; lp[i * 3 + 1] = -9999; continue; } d.y -= 6 * dt; d.x += (d.vx + Math.sin(t * 3 + d.ph) * 6) * dt; d.z += d.vz * dt; lp[i * 3] = d.x; lp[i * 3 + 1] = d.y; lp[i * 3 + 2] = d.z; lc[i * 3] = d.c[0]; lc[i * 3 + 1] = d.c[1]; lc[i * 3 + 2] = d.c[2]; }
  leaves.geometry.attributes.position.needsUpdate = leaves.geometry.attributes.color.needsUpdate = true;
  for (const s of smokes) { const d = s.userData; if (!d.on) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) { d.on = false; s.visible = false; continue; } d.y += 14 * dt; d.x += 4 * dt; s.position.set(d.x, d.y, d.z); const sz = d.size * (1 + k * 2); s.scale.set(sz, sz, 1); s.material.opacity = (1 - k) * .6; }
}
