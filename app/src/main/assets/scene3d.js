// ================== Waldbaron – 3D-Szene für das Aufbauspiel ==================
import * as THREE from "./three.module.js";
import { PAK, loadPak, pbr } from "./pak.js";
import { N, T, WORLD, GOODS, BDEF } from "./data.js";
import { GRASS, WATER, MOUNT, heightFn } from "./mapgen.js";
import { realTree, envFor, makeWorker, animWorker, axeModel, subCentered, foliageShader, instProp, place } from "./real3d.js";
import { BLD_REAL, realMill, cottage, M, add, box, gableRoof, windowAt, barnDoor, lamp, chimney, stoneBase, timberFrame, steel, lampMat } from "./bldreal.js";
import { barkTex } from "./textures.js";
import { initAtmo, updateAtmo, setWetMaterials } from "./atmo.js";
export { loadPak };

let renderer, scene, camera, sun, hemi, W = 1, H = 1, quality = "ultra", H_ = null, map = null;
const cam = { x: 660, z: 700, dist: 520, yaw: 0, pitch: 1.0, tx: 660, tz: 700, tdist: 520 };
const QUAL = { ultra: { pr: 2, sh: 2048 }, hoch: { pr: 1.5, sh: 2048 }, mittel: { pr: 1, sh: 1024 } };
const tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
export const heightAt = (x, z) => H_ ? H_(x, z) : 0;
export const getScene = () => scene;
// Jahreszeit: 0 Frühling, 1 Sommer, 2 Herbst, 3 Winter
let season = 1, terrMat = null;
const CROWN = [[[.28, .45, .62], [.92, .55, .78]], [[.3, .25, .9], [.25, .25, .92]], [[.09, .75, .72], [.12, .8, .7]], [[.55, .05, .95], [.1, .15, .75]]];
let desert = false; export function setDesert(d) { desert = d; }
export function setSeason(s) { season = s; drawTrees(); if (terrMat) terrMat.color.set(desert ? (s === 3 ? 0xe8dcc4 : 0xf4e2c0) : [0xc4d08c, 0xb7c690, 0xc9b98a, 0xf2f4f6][s]); const w = scene.userData.water; if (w) { w.material.color.set(s === 3 ? 0xdfe9ef : 0x1f4650); w.material.roughness = s === 3 ? .35 : .05; w.material.opacity = s === 3 ? .98 : .92; } }

export function init(canvas, q) {
  quality = QUAL[q] ? q : "ultra";
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fc3d8); scene.fog = new THREE.Fog(0x9fc3d8, 900, 2400);
  camera = new THREE.PerspectiveCamera(42, 1, 5, 6000);
  hemi = new THREE.HemisphereLight(0xdfefff, 0x4a5a30, .55); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1dc, 3); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
  const sc = sun.shadow.camera; sc.left = -520; sc.right = 520; sc.top = 520; sc.bottom = -520; sc.near = 10; sc.far = 2600; sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
  setQuality(quality);
  const pmrem = new THREE.PMREMGenerator(renderer); const env = PAK.ok ? envFor("kiefer", pmrem) : null; if (env) { scene.environment = env; scene.environmentIntensity = .8; }
  initAtmo(scene, quality);
}
export function setQuality(q) { quality = QUAL[q] ? q : "ultra"; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL[quality].pr)); sun.shadow.mapSize.set(QUAL[quality].sh, QUAL[quality].sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } resize(W, H); }
export function resize(w, h) { W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

// ---------- Kamera ----------
export function camPan(dx, dy) { const k = cam.dist / H * 1.25, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.tx -= (dx * c + dy * s) * k; cam.tz -= (-dx * s + dy * c) * k; clampCam(); }
export function camZoom(f) { cam.tdist = Math.max(160, Math.min(1500, cam.tdist * f)); }
export function camRotate(a) { cam.yaw += a; }
export function camTo(x, z) { cam.tx = x; cam.tz = z; clampCam(); }
export function camState() { return { x: cam.tx, z: cam.tz, d: cam.tdist, yaw: cam.yaw }; }
export function setCam(s) { if (!s) return; cam.tx = cam.x = s.x; cam.tz = cam.z = s.z; cam.tdist = cam.dist = s.d; cam.yaw = s.yaw || 0; }
function clampCam() { cam.tx = Math.max(60, Math.min(WORLD - 60, cam.tx)); cam.tz = Math.max(60, Math.min(WORLD - 60, cam.tz)); }
const ray = new THREE.Raycaster(); let terrain;
export function pick(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
  if (terrain) { const hit = ray.intersectObject(terrain, false)[0]; if (hit) return { x: hit.point.x, z: hit.point.z }; }
  const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? { x: p.x, z: p.z } : null;
}
export function project(x, z, h = 0) { tmpV.set(x, heightAt(x, z) + h, z).project(camera); return { x: (tmpV.x * .5 + .5) * W, y: (-tmpV.y * .5 + .5) * H, vis: tmpV.z < 1 && tmpV.x > -1.2 && tmpV.x < 1.2 && tmpV.y > -1.2 && tmpV.y < 1.2 }; }

// ---------- Gelände ----------
export function buildTerrain(m) {
  map = m; H_ = heightFn(m);
  const seg = quality === "mittel" ? 128 : 192, ext = 600, S = WORLD + ext * 2;
  const geo = new THREE.PlaneGeometry(S, S, seg, seg).rotateX(-Math.PI / 2); geo.translate(WORLD / 2, 0, WORLD / 2);
  const p = geo.attributes.position, rock = new Float32Array(p.count), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), out = Math.max(0, -x, -z, x - WORLD, z - WORLD);
    let h = H_(Math.max(1, Math.min(WORLD - 1, x)), Math.max(1, Math.min(WORLD - 1, z))) + out * .35 + (out > 0 ? Math.sin(x * .02) * Math.cos(z * .017) * out * .1 : 0);
    p.setY(i, h); rock[i] = Math.min(1, Math.max(0, (h - 14) / 40));
    const wet = h < -1 ? 1 : 0; col[i * 3] = 1 - wet * .35; col[i * 3 + 1] = 1 - wet * .3; col[i * 3 + 2] = 1 - wet * .25;
  }
  geo.computeVertexNormals(); geo.setAttribute("rock", new THREE.BufferAttribute(rock, 1)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const tile = 36, mat = pbr(desert ? "dirt_floor" : "leafy_grass", S / tile, S / tile, { vertexColors: true, color: desert ? 0xf4e2c0 : 0xb7c690 }) || new THREE.MeshStandardMaterial({ color: 0x6f8f3a, vertexColors: true });
  const rk = PAK.tex.mossy_rock;
  if (rk) { const rm = rk.map.clone(), rn = rk.normal.clone(); rm.repeat.set(S / 50, S / 50); rn.repeat.copy(rm.repeat); rm.needsUpdate = rn.needsUpdate = true;
    mat.onBeforeCompile = sh => { sh.uniforms.rockMap = { value: rm };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float rock; varying float vRock; varying vec2 vRUv;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRock = rock; vRUv = uv * " + (S / 50).toFixed(1) + ";");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D rockMap; varying float vRock; varying vec2 vRUv;").replace("#include <map_fragment>", "#include <map_fragment>\nvec4 rc = texture2D(rockMap, vRUv); diffuseColor.rgb = mix(diffuseColor.rgb, rc.rgb * vec3(1.05,1.0,.95), smoothstep(.0,.7,vRock));"); };
    mat.customProgramCacheKey = () => "gelaende"; }
  terrain = new THREE.Mesh(geo, mat); terrMat = mat; terrain.receiveShadow = true; scene.add(terrain);
  // Wasser
  const wn = waterNormal(); wn.repeat.set(10, 10);
  const wm = new THREE.MeshPhysicalMaterial({ color: 0x1f4650, roughness: .05, metalness: .1, clearcoat: 1, clearcoatRoughness: .04, normalMap: wn, normalScale: new THREE.Vector2(.3, .3), transparent: true, opacity: .92, envMapIntensity: 1 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, WORLD).rotateX(-Math.PI / 2), wm); water.position.set(WORLD / 2, -2.2, WORLD / 2); water.userData.wn = wn; scene.add(water); scene.userData.water = water;
  setWetMaterials([mat]);
  buildTrees(); buildRocks(); buildBorder();
}
function waterNormal() {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), d = g.createImageData(n, n);
  const f = (x, y) => Math.sin(x * .19 + Math.sin(y * .07) * 2) + Math.sin(y * .23 + x * .05) * .7 + Math.sin((x + y) * .11) * .5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d.data[i] = 128 + (f(x + 1, y) - f(x - 1, y)) * 40; d.data[i + 1] = 128 + (f(x, y + 1) - f(x, y - 1)) * 40; d.data[i + 2] = 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- Bäume (Instanzen) ----------
let treeKinds = [], treeList = [], fallers = [];
const MAXT = 2600;
function buildTrees() {
  const bb = barkTex(true), birch = new THREE.MeshStandardMaterial({ map: bb.map, normalMap: bb.normal, roughness: .85 });
  for (const st of ["kiefer", "birke"]) {
    const rt = realTree(st, birch);
    let tg, tmM, cg, cm; if (rt) { tg = rt.trunkGeo; tmM = rt.trunkMat; cg = rt.crownGeo; cm = rt.crownMat; } else { tg = new THREE.CylinderGeometry(1, 2, 40, 8).translate(0, 20, 0); tmM = new THREE.MeshStandardMaterial({ color: 0x5d4037 }); cg = new THREE.ConeGeometry(12, 34, 9).translate(0, 38, 0); cm = new THREE.MeshStandardMaterial({ color: 0x2e7d32 }); }
    const tr = new THREE.InstancedMesh(tg, tmM, MAXT), cr = new THREE.InstancedMesh(cg, cm, MAXT);
    for (const m of [tr, cr]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); }
    cr.setColorAt(0, tmpC.set(1, 1, 1));
    treeKinds.push({ tr, cr, rt });
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.visible = false; scene.add(g); const a = new THREE.Mesh(tg, tmM), b = new THREE.Mesh(cg, cm.clone()); if (rt) foliageShader(b.material); a.castShadow = b.castShadow = true; g.add(a, b); fallers.push({ g, k: treeKinds.length - 1, on: false }); }
  }
}
// trees: [{x,z,g,k,sc,rot,alive}] – nach Änderungen neu setzen
export function setTrees(trees) { treeList = trees; drawTrees(); }
export function drawTrees() {
  const cnt = [0, 0];
  for (const t of treeList) { if (!t.alive && t.alive !== undefined) continue; const k = t.k || 0, K = treeKinds[k]; if (!K || cnt[k] >= MAXT) continue;
    const s = (t.sc || 1) * (.15 + .85 * Math.min(1, t.g)); tmpM.compose(tmpV.set(t.x, heightAt(t.x, t.z) - .5, t.z), tmpQ.setFromAxisAngle(UP, t.rot || 0), tmpS.set(s, s, s));
    K.tr.setMatrixAt(cnt[k], tmpM); K.cr.setMatrixAt(cnt[k], tmpM); { const c = CROWN[season][k], v = (t.rot % 1) * .1; K.cr.setColorAt(cnt[k], tmpC.setHSL(c[0] + v * .3, c[1], c[2] - v)); } cnt[k]++; }
  treeKinds.forEach((K, k) => { K.tr.count = K.cr.count = cnt[k]; K.tr.instanceMatrix.needsUpdate = K.cr.instanceMatrix.needsUpdate = true; if (K.cr.instanceColor) K.cr.instanceColor.needsUpdate = true; });
}
const UP = new THREE.Vector3(0, 1, 0);
export function fellTree(t, dirA) { const f = fallers.find(o => !o.on && o.k === (t.k || 0)); if (!f) return; f.on = true; f.t = 0; f.g.visible = true; const s = t.sc || 1; f.g.position.set(t.x, heightAt(t.x, t.z), t.z); f.g.scale.setScalar(s); f.g.rotation.set(0, dirA, 0); f.g.children[1].material.color.setHSL(.3, .25, .9); }

// ---------- Felsen ----------
let rockMeshes = [], rockList = [];
function buildRocks() { if (!PAK.ok) return; for (let v = 0; v < 12; v++) { const m = subCentered(v % 2 ? "rock_moss_set_01" : "rock_moss_set_02", v); if (!m) continue; const im = new THREE.InstancedMesh(m.geometry, m.material, 400); im.castShadow = im.receiveShadow = true; im.count = 0; im.frustumCulled = false; scene.add(im); rockMeshes.push(im); } }
export function setRocks(rocks) { rockList = rocks; drawRocks(); }
export function drawRocks() {
  if (!rockMeshes.length) return; const cnt = rockMeshes.map(() => 0);
  for (const r of rockList) { if (r.n <= 0) continue; const v = r.v % rockMeshes.length, s = 5 + r.n * .9; tmpM.compose(tmpV.set(r.x, heightAt(r.x, r.z) - 1, r.z), tmpQ.setFromAxisAngle(UP, r.rot), tmpS.set(s, s * .8, s)); rockMeshes[v].setMatrixAt(cnt[v]++, tmpM); }
  rockMeshes.forEach((m, v) => { m.count = cnt[v]; m.instanceMatrix.needsUpdate = true; });
}

// ---------- Gebietsgrenze (Grenzsteine) ----------
let border, eborder;
function buildBorder() { border = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.4, 1.8, 5, 6).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .8, emissive: 0x332200, emissiveIntensity: .2 }), 3000); border.count = 0; border.castShadow = true; border.frustumCulled = false; scene.add(border); }
export function setEnemyBorder(cells) { if (!eborder) { eborder = new THREE.InstancedMesh(border.geometry, new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: .7, emissive: 0x440000, emissiveIntensity: .4 }), 800); eborder.frustumCulled = false; eborder.castShadow = true; scene.add(eborder); } let c = 0; for (const [x, z] of cells) { if (c >= 800) break; tmpM.compose(tmpV.set(x, heightAt(x, z), z), tmpQ.identity(), tmpS.set(1, 1, 1)); eborder.setMatrixAt(c++, tmpM); } eborder.count = c; eborder.instanceMatrix.needsUpdate = true; }
export function setBorder(owned) {
  let c = 0; const isO = (x, y) => x >= 0 && y >= 0 && x < N && y < N && owned[y * N + x];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isO(x, y) && (!isO(x + 1, y) || !isO(x - 1, y) || !isO(x, y + 1) || !isO(x, y - 1)) && (x + y) % 2 === 0 && c < 3000) { const wx = (x + .5) * T, wz = (y + .5) * T; tmpM.compose(tmpV.set(wx, heightAt(wx, wz), wz), tmpQ.identity(), tmpS.set(1, 1, 1)); border.setMatrixAt(c++, tmpM); }
  border.count = c; border.instanceMatrix.needsUpdate = true;
}

// ---------- Felder (Weizen) ----------
let wheat;
function wheatTex() { const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d"); for (let i = 0; i < 60; i++) { const x = 3 + Math.random() * 122, h = 30 + Math.random() * 30; g.strokeStyle = "#a88f3a"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 64); g.lineTo(x + (Math.random() - .5) * 6, 64 - h); g.stroke(); g.fillStyle = ["#e8c552", "#d9b23d", "#f0d36b"][i % 3]; g.beginPath(); g.ellipse(x, 64 - h, 1.8, 5, 0, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function setFields(fields) {
  if (!wheat) { const g = new THREE.PlaneGeometry(T * .9, 9).translate(0, 4.5, 0), parts = []; for (let k = 0; k < 6; k++) parts.push(g.clone().translate(0, 0, -T * .4 + k * T * .16)); const geo = new THREE.BufferGeometry(); const mg = parts.reduce((a, b) => a.concat([b]), []); wheat = new THREE.InstancedMesh(mergeQuick(mg), new THREE.MeshStandardMaterial({ map: wheatTex(), alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }), 400); wheat.count = 0; wheat.receiveShadow = true; wheat.frustumCulled = false; scene.add(wheat); fieldSoil = new THREE.InstancedMesh(new THREE.PlaneGeometry(T * .94, T * .94).rotateX(-Math.PI / 2), pbr("mud_forest", 1, 1, { color: 0x9a7a5a }) || new THREE.MeshStandardMaterial({ color: 0x6d4c41 }), 400); fieldSoil.count = 0; fieldSoil.receiveShadow = true; fieldSoil.frustumCulled = false; scene.add(fieldSoil); }
  let c = 0; for (const f of fields) { const wx = (f.tx + .5) * T, wz = (f.ty + .5) * T, y = heightAt(wx, wz); tmpM.compose(tmpV.set(wx, y + .25, wz), tmpQ.identity(), tmpS.set(1, 1, 1)); fieldSoil.setMatrixAt(c, tmpM); tmpM.compose(tmpV.set(wx, y, wz), tmpQ.identity(), tmpS.set(1, Math.max(.02, f.g), 1)); wheat.setMatrixAt(c, tmpM); c++; }
  wheat.count = fieldSoil.count = c; wheat.instanceMatrix.needsUpdate = fieldSoil.instanceMatrix.needsUpdate = true;
}
let fieldSoil;
function mergeQuick(list) { const pos = [], uv = [], nor = [], idx = []; let o = 0; for (const g of list) { const p = g.attributes.position.array, u = g.attributes.uv.array; for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(0, 1, 0); } uv.push(...u); for (const i of g.index.array) idx.push(i + o); o += p.length / 3; } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; }

// ---------- Gebäude ----------
const bModels = new Map();
function fitTo(g, size) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), s = (size * T * .92) / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 1); g.scale.setScalar(s); const c = b.getCenter(new THREE.Vector3()); g.position.x -= c.x * s; g.position.z -= c.z * s; return g; }
const MODEL = {
  hq: g => { stoneBase(g, 120, 90, 6); box(g, 120, 34, 90, M("rustic_stone_wall", 0xe0dccf), 0, 23, 0, 22); gableRoof(g, 120, 90, 40, .6, M("clay_roof_tiles", 0xffffff), M("rustic_stone_wall", 0xe0dccf), 6, "x"); for (const [x, z] of [[-60, -45], [60, -45], [-60, 45], [60, 45]]) { add(g, new THREE.CylinderGeometry(12, 13, 70, 16), M("rustic_stone_wall", 0xd6d0c0), x, 35, z); add(g, new THREE.ConeGeometry(15, 26, 16), M("grey_roof_01", 0xffffff), x, 83, z); } barnDoor(g, 0, -45, 26, 24, 0x5a3420); for (const x of [-34, 34]) windowAt(g, x, 26, -45.5, 10, 12); add(g, new THREE.CylinderGeometry(.8, .8, 50, 6), steel(0x555), 60, 120, -45); const fl = add(g, new THREE.PlaneGeometry(22, 14), new THREE.MeshStandardMaterial({ color: 0x2e7d32, side: THREE.DoubleSide, roughness: .8 }), 71, 138, -45); fl.userData.flag = true; },
  wohn: (g, v) => cottage(g, v),
  burg: g => { MODEL.hq(g); g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(.55); } if (o.userData.flag) o.material.color.set(0x8e0000); }); },
  holzf: g => { cottage(g, 1); for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(2.6, 2.6, 22, 10).rotateX(Math.PI / 2), M("pine_bark", 0xa08060), 30 + (i % 2) * 5.4, 2.6 + Math.floor(i / 2) * 4.6, 10); add(g, new THREE.CylinderGeometry(4, 4.4, 5, 14), M("pine_bark", 0x9c7a5a), -30, 2.5, 18); const ax = axeModel(); if (ax) { ax.position.set(-30, 5, 18); ax.rotation.set(.4, .5, .1); g.add(ax); } },
  foerster: g => { cottage(g, 3); for (let i = 0; i < 6; i++) add(g, new THREE.ConeGeometry(2.5, 7, 8), M("forest_leaves_02", 0x5aa040), -26 + (i % 3) * 7, 3.5, 22 + Math.floor(i / 3) * 7); },
  saege: g => realMill(g),
  stein: g => { cottage(g, 2); for (let i = 0; i < 6; i++) box(g, 8, 6, 8, M("rustic_stone_wall", 0xcfcac0), 28 + (i % 3) * 9, 3 + Math.floor(i / 3) * 6, 14, 8); },
  fischer: g => { cottage(g, 1); box(g, 12, 1.4, 44, M("weathered_planks", 0xa08868), 0, 2, 36, 12); for (const z of [20, 36, 52]) for (const x of [-5, 5]) box(g, 1.4, 8, 1.4, M("rough_wood", 0x6a4a30), x, -1, z, 6); },
  jaeger: g => { cottage(g, 3); box(g, 1.4, 16, 1.4, M("rough_wood", 0x6a4a30), 28, 8, 12, 6); box(g, 14, 1.2, 1.2, M("rough_wood", 0x6a4a30), 28, 15, 12, 6); },
  hof: g => { BLD_REAL.lager(g); },
  muehle: g => windmill(g),
  baecker: g => { cottage(g, 0); chimney(g, -12, 30, -6, 14); box(g, 14, 10, 10, M("red_brick_03", 0xffffff), 28, 5, -10, 8); },
  koehler: g => { const k = add(g, new THREE.SphereGeometry(18, 20, 12, 0, 6.283, 0, 1.6), M("mud_forest", 0x5a4a40), 0, 0, 0); k.scale.y = .8; for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(2.4, 2.4, 20, 8).rotateZ(Math.PI / 2), M("pine_bark", 0x9a7a5a), 30, 2.4 + i * 4.6 * (i < 3 ? 1 : 0), -10 + (i % 3) * 5); },
  mine: g => { const st = M("rustic_stone_wall", 0xbdb6a8), wd = M("rough_wood", 0x5a3a24); box(g, 60, 34, 30, st, 0, 17, 10, 18); box(g, 26, 26, 4, new THREE.MeshStandardMaterial({ color: 0x0b0b0b }), 0, 13, -5.5, 10); for (const x of [-14, 14]) box(g, 4, 30, 4, wd, x, 15, -7, 8); box(g, 34, 4, 5, wd, 0, 30, -7, 8); for (let z = -40; z < -5; z += 6) box(g, 16, 1, 2, wd, 0, .5, z, 6); for (const x of [-4, 4]) box(g, 1, 1, 36, steel(0x777), x, 1.2, -23, 6); },
  schmiede: g => { BLD_REAL.hobel(g); chimney(g, -20, 30, 0, 18); },
  schreiner: g => BLD_REAL.schreiner(g),
  markt: g => market(g),
  lager: g => BLD_REAL.lager(g),
  turm: g => { const st = M("rustic_stone_wall", 0xd8d2c4); add(g, new THREE.CylinderGeometry(14, 17, 80, 14), st, 0, 40, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; box(g, 6, 8, 6, st, Math.cos(a) * 15, 84, Math.sin(a) * 15, 8); } add(g, new THREE.ConeGeometry(18, 30, 14), M("grey_roof_01", 0xffffff), 0, 103, 0); windowAt(g, 0, 50, -15.5, 6, 9); },
  kirche: g => { const pl = M("plastered_wall", 0xf4efe6); stoneBase(g, 60, 110, 4); box(g, 60, 40, 110, pl, 0, 24, 0, 22); gableRoof(g, 60, 110, 44, .9, M("grey_roof_01", 0xffffff), pl, 4, "z"); box(g, 26, 90, 26, pl, 0, 45, -60, 20); add(g, new THREE.ConeGeometry(19, 60, 4).rotateY(Math.PI / 4), M("grey_roof_01", 0xffffff), 0, 120, -60); for (const z of [-30, 0, 30]) for (const x of [-30.5, 30.5]) windowAt(g, x, 26, z, 8, 18, 0xffffff, x > 0 ? 1 : -1, x > 0 ? -Math.PI / 2 : Math.PI / 2); barnDoor(g, 0, -73, 14, 22, 0x5a3420); }
};
function windmill(g) {
  const st = M("rustic_stone_wall", 0xe8e2d4); add(g, new THREE.CylinderGeometry(16, 22, 64, 18), st, 0, 32, 0); add(g, new THREE.ConeGeometry(19, 26, 18), M("roof_planks", 0xffffff), 0, 77, 0);
  barnDoor(g, 0, -20, 10, 16, 0x5a3420); windowAt(g, 0, 44, -18.5, 6, 8);
  const hub = new THREE.Group(); hub.position.set(0, 70, -21); g.add(hub); g.userData.spin = hub; add(hub, new THREE.CylinderGeometry(2.5, 2.5, 6, 10).rotateX(Math.PI / 2), M("rough_wood", 0x4a3020));
  for (let k = 0; k < 4; k++) { const a = new THREE.Group(); a.rotation.z = k * Math.PI / 2; hub.add(a); box(a, 2, 54, 1.4, M("rough_wood", 0x5a3a24), 0, 27, -2, 8); box(a, 10, 40, .5, M("weathered_planks", 0xf2ecdc), 5.5, 32, -2.5, 10); }
}
function market(g) {
  box(g, 120, 1.5, 120, M("cobblestone_floor_04", 0xffffff), 0, .75, 0, 14);
  const cols = [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825];
  for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.set(i % 2 ? 30 : -30, 0, i < 2 ? -28 : 28); g.add(s); box(s, 34, 9, 14, M("brown_planks_07", 0xc09060), 0, 4.5, 0, 12); for (const [x, z] of [[-16, -7], [16, -7], [-16, 7], [16, 7]]) box(s, 1.4, 20, 1.4, M("rough_wood", 0x6a4a30), x, 10, z, 6); const aw = box(s, 38, 1, 18, new THREE.MeshStandardMaterial({ color: cols[i], roughness: .8 }), 0, 20, 0, 10); aw.rotation.x = .2; for (let k = 0; k < 4; k++) add(s, new THREE.SphereGeometry(2.2, 8, 6), new THREE.MeshStandardMaterial({ color: [0xff7043, 0xffee58, 0x8d6e63, 0x81c784][k] }), -10 + k * 7, 10.5, 0); }
  add(g, new THREE.CylinderGeometry(9, 10, 5, 18), M("rustic_stone_wall", 0xd0ccc0), 0, 2.5, 0); add(g, new THREE.CylinderGeometry(7.5, 7.5, .6, 18), new THREE.MeshStandardMaterial({ color: 0x4fa3c7, roughness: .05, metalness: .3 }), 0, 4.6, 0);
}
// b = {uid,type,tx,ty,done,prog,v}
export function syncBuilding(b) {
  let e = bModels.get(b.uid); const d = BDEF[b.type], size = d.size;
  if (!e) {
    const root = new THREE.Group(); const [cx, cz] = [(b.tx + size / 2) * T, (b.ty + size / 2) * T]; root.position.set(cx, heightAt(cx, cz), cz); root.rotation.y = b.rot || 0; scene.add(root);
    const inner = new THREE.Group(); root.add(inner); (MODEL[b.type] || MODEL.wohn)(inner, b.v || 0); inner.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); fitTo(inner, size);
    const site = new THREE.Group(); root.add(site); const sw = size * T * .96;
    add(site, new THREE.BoxGeometry(sw, 1.2, sw), M("rough_wood", 0xb09070), 0, .6, 0); const pm = M("rough_wood", 0x8a6a4a);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(site, new THREE.CylinderGeometry(.6, .6, 30, 5), pm, x * sw * .46, 15, z * sw * .46);
    for (const y of [10, 20]) for (const s of [-1, 1]) { add(site, new THREE.BoxGeometry(sw * .92, .8, .8), pm, 0, y, s * sw * .46); add(site, new THREE.BoxGeometry(.8, .8, sw * .92), pm, s * sw * .46, y, 0); }
    e = { root, inner, site, spin: null }; inner.traverse(o => { if (o.userData.spin) e.spin = o.userData.spin; if (o.userData.flag) e.flag = o; }); bModels.set(b.uid, e);
  }
  const p = b.done ? 1 : Math.max(.03, b.prog || 0); e.inner.scale.y = e.inner.scale.x * p; e.site.visible = !b.done;
  e.root.rotation.y = b.rot || 0;
}
export function removeBuilding(uid) { const e = bModels.get(uid); if (e) { scene.remove(e.root); bModels.delete(uid); } }
// Platzier-Vorschau
let ghost;
export function showGhost(type, tx, ty, ok, rot = 0) {
  if (!ghost) { ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x66bb6a, transparent: true, opacity: .45, depthWrite: false })); ghost.renderOrder = 20; scene.add(ghost); }
  if (!type) { ghost.visible = false; return; }
  const s = BDEF[type].size, cx = (tx + s / 2) * T, cz = (ty + s / 2) * T; ghost.visible = true; ghost.scale.set(s * T, 14, s * T); ghost.position.set(cx, heightAt(cx, cz) + 7, cz); ghost.material.color.set(ok ? 0x66bb6a : 0xff5252);
}
let selRing;
export function select(b) {
  if (!selRing) { selRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.12, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: .9, depthTest: false })); selRing.renderOrder = 30; scene.add(selRing); }
  if (!b) { selRing.visible = false; return; } const s = BDEF[b.type].size, cx = (b.tx + s / 2) * T, cz = (b.ty + s / 2) * T; selRing.visible = true; selRing.scale.setScalar(s * T * .78); selRing.position.set(cx, heightAt(cx, cz) + 1, cz);
}
// Arbeitsradius anzeigen
let areaRing;
export function showArea(cx, cz, r) { if (!areaRing) { areaRing = new THREE.Mesh(new THREE.RingGeometry(.97, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthTest: false })); areaRing.renderOrder = 29; scene.add(areaRing); } if (!r) { areaRing.visible = false; return; } areaRing.visible = true; areaRing.scale.setScalar(r); areaRing.position.set(cx, heightAt(cx, cz) + 1.2, cz); }

// ---------- Siedler ----------
const people = new Map(); const OUTF = ["klassik", "foerster", "blau", "koenig", "neon"];
let logGeo, boxGeo;
function carryMesh(good) {
  const g = GOODS[good]; if (!logGeo) { logGeo = new THREE.CylinderGeometry(1.4, 1.4, 11, 8).rotateZ(Math.PI / 2); boxGeo = new THREE.BoxGeometry(7, 5, 5); }
  const m = new THREE.Mesh(g.log ? logGeo : boxGeo, g.log ? (M("pine_bark", 0xa08060)) : new THREE.MeshStandardMaterial({ color: g.col, roughness: .7 })); m.castShadow = true; return m;
}
// list: [{id, x, z, a, sp, carry, work, tool, outfit}]
export function syncPeople(list, dt, t) {
  const seen = new Set();
  for (const p of list) {
    let e = people.get(p.id);
    if (!e) { const m = makeWorker(p.outfit || OUTF[p.id % 5]); if (!m) continue; m.scale.setScalar(.6); if (p.tint) m.traverse(o => { if (o.material && o.material.color && !o.material.userData.visor) o.material.color.set(p.tint); }); scene.add(m); const back = new THREE.Group(); back.position.set(0, 15, 3.2); m.add(back); e = { m, back, good: null, tool: false }; people.set(p.id, e); }
    seen.add(p.id); const m = e.m; m.visible = !p.hide;
    m.position.set(p.x, heightAt(p.x, p.z), p.z); m.rotation.y = p.a;
    if (e.good !== (p.carry || null)) { e.back.clear(); if (p.carry) e.back.add(carryMesh(p.carry)); e.good = p.carry || null; }
    if ((p.tool || null) !== e.tool && m.userData.holder) { m.userData.holder.clear(); if (p.tool) { const h = new THREE.Group(); h.rotation.set(0, 0, -Math.PI / 2); h.add(toolModel(p.tool)); m.userData.holder.add(h); } e.tool = p.tool || null; }
    if (m.visible) animWorker(m, dt, t + p.id * .37, p.sp, !!p.work, false, false);
  }
  for (const [id, e] of people) if (!seen.has(id)) { scene.remove(e.m); people.delete(id); }
}

function toolModel(k) {
  if (k === "axe") { const a = axeModel(); if (a) return a; }
  const g = new THREE.Group(), wd = M("rough_wood", 0x8a6040), st = steel(0x8a9094);
  if (k === "rod") { add(g, new THREE.CylinderGeometry(.15, .3, 26, 5).translate(0, 13, 0), wd); const l = add(g, new THREE.CylinderGeometry(.03, .03, 16, 3).translate(0, -8, 0), new THREE.MeshBasicMaterial({ color: 0xeeeeee })); l.position.y = 26; }
  else if (k === "sword") { add(g, new THREE.BoxGeometry(.5, 3.5, .8).translate(0, 1.7, 0), M("rough_wood", 0x3a2a1a)); add(g, new THREE.BoxGeometry(3.4, .5, .9).translate(0, 3.6, 0), steel(0xb0a060)); add(g, new THREE.BoxGeometry(.25, 13, 1.3).translate(0, 10.5, 0), steel(0xdfe4e6)); }
  else if (k === "saw") { add(g, new THREE.BoxGeometry(.6, 3, 1).translate(0, 1.5, 0), wd); add(g, new THREE.BoxGeometry(.2, 2.6, 9).translate(0, 2, 5), st); }
  else { add(g, new THREE.CylinderGeometry(.3, .3, 8, 6).translate(0, 4, 0), wd); add(g, new THREE.BoxGeometry(k === "pick" ? 7 : 3, 1.6, 1.6).translate(0, 8, 0), st); }
  return g;
}
// ---------- Darstellung pro Bild ----------
export function render(st) {
  const { t, dt, night, rain, flash = 0 } = st;
  cam.x += (cam.tx - cam.x) * Math.min(1, dt * 8); cam.z += (cam.tz - cam.z) * Math.min(1, dt * 8); cam.dist += (cam.tdist - cam.dist) * Math.min(1, dt * 6);
  const pitch = .62 + (cam.dist - 160) / 1340 * .35, gy = heightAt(cam.x, cam.z);
  camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(pitch) * cam.dist, gy + Math.sin(pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * Math.cos(pitch) * cam.dist);
  camera.lookAt(cam.x, gy, cam.z);
  const day = 1 - night, dusk = Math.max(0, 1 - Math.abs(night - .5) * 3.2);
  sun.position.set(cam.x - 500 + night * 900, 900, cam.z - 400); sun.target.position.set(cam.x, 0, cam.z);
  sun.intensity = (.2 + day * 3) * (rain ? .45 : 1); sun.color.setRGB(1, .95 - dusk * .25, .86 - dusk * .45).lerp(tmpC.set(.55, .68, 1), night * .9);
  hemi.intensity = .25 + day * .5 + flash * 3; scene.environmentIntensity = .25 + day * .6;
  const sky = tmpC.set(0x9fc3d8).lerp(new THREE.Color(0x081426), night * .85); if (dusk > 0) sky.lerp(new THREE.Color(0xff9e6b), dusk * .3); if (rain) sky.lerp(new THREE.Color(0x78909c), .45);
  scene.background.copy(sky); scene.fog.color.copy(sky); scene.fog.near = 700 + cam.dist * .6; scene.fog.far = 2000 + cam.dist;
  lampMat().emissiveIntensity = .2 + night * 2.4;
  const w = scene.userData.water; if (w) w.userData.wn.offset.set(t * .01, t * .007);
  for (const f of fallers) if (f.on) { f.t += dt; const k = Math.min(1, f.t / 1.3); f.g.rotation.x = -(k * k) * 1.5; if (f.t > 2.2) { f.on = false; f.g.visible = false; } }
  for (const [, e] of bModels) { if (e.spin) e.spin.rotation.z += dt * 1.2; if (e.flag) e.flag.rotation.y = Math.sin(t * 2) * .25; }
  updateAtmo({ t, dt, night, dusk, rain, camT: new THREE.Vector3(cam.x, 0, cam.z), sunPos: sun.position, zone: { style: season === 3 && !desert ? "fichte" : "kiefer", night: false, snow: season === 3 && !desert } });
  renderer.render(scene, camera);
}
export function info() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; }
