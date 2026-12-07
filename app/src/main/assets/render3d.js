// ================== 3D-Darstellung (Three.js) ==================
// Welt-Koordinaten: x → X, y → Z (Station unten = großes Z), Höhe = Y. 1 Einheit ≈ 1 m.
import * as THREE from "./three.module.js";
import { ZONES, SHIPS, ITEMS, WW, WH, LAND_Y, DOCK_POS, STORE, FACT } from "./data.js";
import { iceTex, snowTex, hullTex, deckTex, woodTex, corrugatedTex, rockTex, cashTex, helipadTex, nukeTex, flagTex } from "./textures.js";
import { itemCanvas } from "./draw2d.js";

const C = c => new THREE.Color(c);
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const QUAL = { ultra: { pr: 3, sh: 4096 }, hoch: { pr: 2, sh: 2048 }, mittel: { pr: 1.25, sh: 1024 } };
const VIEW_W = 250, FOV = 34, PITCH = 58 * Math.PI / 180;
let camMode = "standard", camYawV = 0, zoom = 1, viewScale = 1, shipModel = null, lastShipKey = "", heliMesh = null, cargoMesh = null, pileMesh = null, cashMesh = null, bulbs = [], flag = null;

let renderer, scene, camera, pmrem, sun, hemi, headLight, dockLights = [], lhSpot, lhBeam;
let quality = "ultra", W = 1, H = 1, camDist = 1400;
const camT = new THREE.Vector3(DOCK_POS.x, 0, DOCK_POS.y - 100);
let water, waterMat, zoneRoot, stationRoot, buildRoot, dockRoot, ship, shipParts = {}, droneMeshes = [], timeU = { value: 0 };
let iceMeshes = [], goldMeshes = [], halo, blockSlots = [], bossMesh = null, animalModels = new Map(), freeAnimals = new Map();
let itemSprites = [], flyerSprites = [], beltSprites = [], pileSprites = [], texCache = {};
let shards, shardData = [], spray, sprayData = [], smoke = [], rings = [], wakes = [], embers, emberData = [];
let windowMats = [], zone = null, lastBld = "", lastSkin = "";
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ---------- Grundaufbau ----------
export function init(canvas, q) {
  quality = QUAL[q] ? q : "ultra";
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 20, 9000);
  pmrem = new THREE.PMREMGenerator(renderer);
  hemi = new THREE.HemisphereLight(0xdff3ff, 0x0b3a5c, .8); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.castShadow = true;
  sun.shadow.camera.left = -440; sun.shadow.camera.right = 440; sun.shadow.camera.top = 440; sun.shadow.camera.bottom = -440;
  sun.shadow.camera.near = 50; sun.shadow.camera.far = 2600; sun.shadow.bias = -0.0004; sun.shadow.normalBias = .6; sun.shadow.radius = 3; sun.shadow.blurSamples = 12;
  scene.add(sun, sun.target);
  buildWater(); buildParticles();
  ship = new THREE.Group(); scene.add(ship);
  heliMesh = makeHeli(); scene.add(heliMesh);
  headLight = new THREE.SpotLight(0xfff2cc, 0, 700, .55, .5, 1.2); headLight.position.set(0, 26, -10); headLight.target.position.set(0, 0, -300);
  ship.add(headLight, headLight.target);
  setQuality(quality);
}
export function setQuality(q) {
  quality = QUAL[q] ? q : "ultra";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL[quality].pr));
  const s = QUAL[quality].sh; sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  resize(W, H);
}
export function resize(w, h) {
  W = w; H = h; if (!renderer) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const visH = VIEW_W * viewScale * zoom / Math.min(camera.aspect, .9);
  camDist = Math.max(160, visH / (2 * Math.tan(FOV / 2 * Math.PI / 180)));
  camera.far = camDist * 4; camera.updateProjectionMatrix();
  // Schattenbereich passt sich dem Zoom an (nah = besonders scharf)
  const e = 440 * Math.max(.6, zoom * viewScale * .95), c = sun.shadow.camera;
  if (Math.abs(c.right - e) > 1) { c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix(); }
}
let layout = {}, focus = null, lhPos = [95, 2470]; const placed = [];
export function setLayout(l) { layout = l || {}; }
export const P = (id, x, z) => { const p = layout[id]; const r = p ? [p.x, p.z] : [x, z]; placed.push([r[0], r[1], 40]); return r; };
export function setFocus(f) { focus = f; }
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -8);
export function screenToGround(sx, sy) { ray.setFromCamera(new THREE.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1), camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? { x: p.x, z: p.z } : null; }
export function setCamMode(m) { camMode = m; }
export const camYaw = () => camYawV;
export function setZoom(z) { if (Math.abs(z - zoom) < .001) return; zoom = z; resize(W, H); }

// ---------- Texturen ----------
function waterNormalTex() {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), img = g.createImageData(N, N), R = mulberry(7);
  const waves = []; for (let i = 0; i < 46; i++) { const kx = Math.floor(R() * 14) - 7, ky = Math.floor(R() * 14) - 7; if (!kx && !ky) continue; waves.push([kx, ky, (0.6 + R()) / Math.hypot(kx, ky), R() * 6.28]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, a, ph] of waves) { const p = 6.2832 * (kx * x + ky * y) / N + ph, c2 = Math.cos(p) * a; dx += c2 * kx; dy += c2 * ky; }
    const nx = -dx * .09, ny = -dy * .09, l = Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
    img.data[o] = (nx / l * .5 + .5) * 255; img.data[o + 1] = (ny / l * .5 + .5) * 255; img.data[o + 2] = (1 / l * .5 + .5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function radialTex(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)", n = 128, ring = false) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d");
  const gr = g.createRadialGradient(n / 2, n / 2, ring ? n * .28 : 0, n / 2, n / 2, n / 2);
  if (ring) { gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(.4, inner); gr.addColorStop(1, outer); } else { gr.addColorStop(0, inner); gr.addColorStop(1, outer); }
  g.fillStyle = gr; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Unterwasser-Eis: türkiser Schimmer mit weißer Schaumkante
function haloTex() {
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d");
  const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, "rgba(150,250,255,.75)"); gr.addColorStop(.6, "rgba(140,245,255,.55)"); gr.addColorStop(.68, "rgba(255,255,255,.8)"); gr.addColorStop(.76, "rgba(255,255,255,.2)"); gr.addColorStop(1, "rgba(120,230,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function foamTex() {
  const n = 128, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), R = mulberry(3);
  for (let i = 0; i < 70; i++) { const a = R() * 6.28, r = R() * n * .4, x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, s = 3 + R() * 9; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function itemTex(t) { if (!texCache[t]) { const tx = new THREE.CanvasTexture(itemCanvas(t, 256)); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; texCache[t] = tx; } return texCache[t]; }
export function labelSprite(text, col = "#fff", size = 26) {
  const c = document.createElement("canvas"), g = c.getContext("2d"); g.font = `800 ${size * 4}px system-ui,sans-serif`;
  const w = g.measureText(text).width + 40; c.width = w; c.height = size * 5.2; g.font = `800 ${size * 4}px system-ui,sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = size * .7; g.strokeStyle = "rgba(0,0,0,.65)"; g.strokeText(text, w / 2, c.height / 2); g.fillStyle = col; g.fillText(text, w / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(w / c.height * size * 1.3, size * 1.3, 1); s.renderOrder = 10; return s;
}

// ---------- Meer ----------
function buildWater() {
  const nt = waterNormalTex(); nt.repeat.set(26, 30);
  waterMat = new THREE.MeshPhysicalMaterial({ color: 0x0e5d93, roughness: .04, metalness: .05, normalMap: nt, normalScale: new THREE.Vector2(.9, .9), clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.0 });
  waterMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = timeU;
    sh.fragmentShader = "uniform float uTime;\n" + sh.fragmentShader.replace("texture2D( normalMap, vNormalMapUv ).xyz",
      "(texture2D( normalMap, vNormalMapUv + vec2(uTime*0.006, uTime*0.0035) ).xyz + texture2D( normalMap, vNormalMapUv*1.63 + vec2(-uTime*0.005, uTime*0.007) ).xyz) * 0.5");
  };
  water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 10000), waterMat); water.rotation.x = -Math.PI / 2; water.position.set(WW / 2, 0, WH / 2); water.receiveShadow = true;
  scene.add(water);
}
function skyEnv(sky, sea) {
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: C(sky).multiplyScalar(1.25) }, mid: { value: C(sky) }, bot: { value: C(sea) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 top,mid,bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0. ? mix(mid,top,pow(h,.6)) : mix(mid,bot,pow(-h,.4)); gl_FragColor=vec4(c,1.); }" });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat));
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.9) })); sunDisc.position.set(40, 70, 50); s.add(sunDisc);
  const tex = pmrem.fromScene(s, .04).texture; s.traverse(o => { if (o.geometry) o.geometry.dispose(); }); return tex;
}

// ---------- Zone aufbauen ----------
export function buildZone(zi, blocks, bergs, deco, bossAlive) {
  zone = ZONES[zi];
  if (zoneRoot) { zoneRoot.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); scene.remove(zoneRoot); }
  zoneRoot = new THREE.Group(); scene.add(zoneRoot);
  if (scene.environment) scene.environment.dispose();
  scene.environment = skyEnv(zone.night ? "#2a4d7a" : zone.sky, zone.sea[0]);
  scene.background = C(zone.sky); scene.fog = new THREE.Fog(C(zone.sky), camDist * 1.05, camDist * 2.6);
  waterMat.color.set(zone.sea[0]).lerp(C(zone.sea[1]), .35); waterMat.needsUpdate = true;
  const R = mulberry(99 + zi);
  // Eisschollen: 10 Formen, je normal und golden, als Instanzen
  const it = iceTex(1 + zi), im = it.map.clone(), inn = it.normal.clone(); im.needsUpdate = inn.needsUpdate = true; im.repeat.set(1 / 64, 1 / 64); inn.repeat.set(1 / 64, 1 / 64);
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, map: im, normalMap: inn, normalScale: new THREE.Vector2(.8, .8), roughness: .32, metalness: 0, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: .7 });
  const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xffc107, normalMap: inn, roughness: .22, metalness: .85, clearcoat: 1, clearcoatRoughness: .05, emissive: 0xff8f00, emissiveIntensity: .35 });
  const counts = new Array(10).fill(0); blocks.forEach(b => { if (!b.boss) counts[b.v]++; });
  iceMeshes = []; goldMeshes = []; blockSlots = [];
  for (let v = 0; v < 10; v++) {
    const geo = floeGeo(R, zone.ice);
    const m = new THREE.InstancedMesh(geo, iceMat, Math.max(1, counts[v])); m.castShadow = true; m.receiveShadow = true; m.count = counts[v];
    const gm = new THREE.InstancedMesh(geo, goldMat, Math.max(1, counts[v])); gm.castShadow = true; gm.count = counts[v];
    m.setColorAt(0, tmpC.set(1, 1, 1)); gm.setColorAt(0, tmpC.set(1, 1, 1));
    m.frustumCulled = gm.frustumCulled = false;
    zoneRoot.add(m, gm); iceMeshes.push(m); goldMeshes.push(gm);
  }
  const ids = new Array(10).fill(0);
  blocks.forEach((b, i) => { if (b.boss) { blockSlots[i] = null; return; } blockSlots[i] = { v: b.v, id: ids[b.v]++ }; });
  // Eis unter Wasser (türkiser Schimmer)
  const haloMat = new THREE.MeshBasicMaterial({ map: haloTex(), transparent: true, depthWrite: false, color: C(zone.ice[1]).lerp(C("#7fffe8"), .35) });
  halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haloMat, blocks.length); halo.frustumCulled = false; halo.renderOrder = 1; zoneRoot.add(halo);
  for (let i = 0; i < blocks.length; i++) halo.setMatrixAt(i, ZERO);
  // Eisberge
  const bm = it.map.clone(), bn = it.normal.clone(); bm.needsUpdate = bn.needsUpdate = true; bm.repeat.set(3, 2); bn.repeat.set(3, 2);
  const bergMat = new THREE.MeshPhysicalMaterial({ color: C(zone.ice[1]).lerp(C("#ffffff"), .45), map: bm, normalMap: bn, roughness: .3, clearcoat: .8, flatShading: true, emissive: C(zone.ice[2]), emissiveIntensity: .05 });
  const bergGeos = [0, 1, 2].map(k => bergGeo(mulberry(50 + k + zi * 3)));
  for (const g of bergs) {
    const m = new THREE.Mesh(bergGeos[g.v], bergMat); m.scale.set(g.r, g.r * (.7 + (g.v * .17)), g.r); m.position.set(g.x, 0, g.y); m.rotation.y = g.rot; m.castShadow = m.receiveShadow = true; zoneRoot.add(m);
    const h = new THREE.Mesh(new THREE.CircleGeometry(g.r * 1.25, 32).rotateX(-Math.PI / 2), haloMat); h.position.set(g.x, .3, g.y); zoneRoot.add(h);
  }
  // Boss: eingefrorenes Wikingerschiff
  bossMesh = null;
  if (bossAlive) {
    bossMesh = new THREE.Group(); bossMesh.position.set(600, 0, 900);
    const sh = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 150 * (.86 + R() * .14); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 46, bevelEnabled: true, bevelThickness: 10, bevelSize: 10, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, -10, 0);
    const ice = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: .08, transparent: true, opacity: .5, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide })); ice.renderOrder = 3;
    const vik = makeViking(); vik.position.y = 6; vik.rotation.y = .5;
    bossMesh.add(vik, ice); zoneRoot.add(bossMesh);
  }
  // Deko
  embers.visible = !!zone.lava;
  for (const d of deco) {
    if (d.k === "vent") {
      const glow = new THREE.Mesh(new THREE.CircleGeometry(d.r * 2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radialTex("rgba(255,150,40,1)", "rgba(255,40,0,0)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(d.x, 1, d.y); glow.renderOrder = 2; zoneRoot.add(glow);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(d.r * .75, d.r * 1.35, 16, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x4a3530, map: rockTex(73).map, normalMap: rockTex(73).normal, roughness: .95, flatShading: true, side: THREE.DoubleSide }));
      cone.position.set(d.x, 6, d.y); cone.castShadow = cone.receiveShadow = true; zoneRoot.add(cone);
      const lava = new THREE.Mesh(new THREE.CircleGeometry(d.r * .78, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
      lava.position.set(d.x, 12, d.y); lava.userData.pulse = d.ph; zoneRoot.add(lava);
    } else if (d.k === "col" || d.k === "house") {
      const stone = new THREE.MeshStandardMaterial({ color: 0xc9d8d2, map: rockTex(77).map, normalMap: rockTex(77).normal, roughness: .85 });
      if (d.k === "col") {
        const h = 14 + d.ph * 40, c = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, h, 12), stone); c.position.set(d.x, h / 2 - 6, d.y); c.castShadow = true; zoneRoot.add(c);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(17, 4, 17), stone); cap.position.set(d.x, h - 4, d.y); cap.rotation.y = d.rot; cap.castShadow = true; zoneRoot.add(cap);
      } else {
        const grp = new THREE.Group(); grp.position.set(d.x, -4, d.y); grp.rotation.y = d.rot;
        const w = d.r, wall = (x, z, rw, rd, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(rw, h, rd), stone); m.position.set(x, h / 2, z); m.castShadow = true; grp.add(m); };
        wall(0, -w / 2, w, 4, 16 + d.ph * 14); wall(-w / 2, 0, 4, w, 10 + d.ph * 10); wall(w / 2, w / 4, 4, w / 2, 8);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(w * .22, 2.5, 6, 12, Math.PI), stone); arch.position.set(0, 16 + d.ph * 14, -w / 2); grp.add(arch);
        zoneRoot.add(grp);
      }
    }
  }
  animalModels.forEach(m => zoneRoot.remove(m)); animalModels.clear(); freeAnimals.clear();
  itemSprites.forEach(s => s.visible = false);
  zoneHooks.forEach(f => f(zi));
}
function floeGeo(R, ice) {
  const n = 6 + Math.floor(R() * 3), sh = new THREE.Shape();
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (R() - .5) * .5, r = 36 * (.82 + R() * .22); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: true, bevelThickness: 3.5, bevelSize: 3.5, bevelSegments: 2, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -6, 0);
  // Farbverlauf: oben schneeweiß, Kanten türkis, unten tiefblau
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), top = C(ice[0]), mid = C(ice[1]), bot = C(ice[2]);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = THREE.MathUtils.clamp((y + 6) / 15, 0, 1); tmpC.copy(bot).lerp(mid, Math.min(1, k * 1.25)); if (k > .9) tmpC.lerp(top, (k - .9) / .1); const n = .96 + R() * .08; col[i * 3] = tmpC.r * n; col[i * 3 + 1] = tmpC.g * n; col[i * 3 + 2] = tmpC.b * n; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function bergGeo(R) {
  // Verformung hängt nur von der Position ab → keine Risse zwischen den Dreiecken
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, a = R() * 10, b = R() * 10, c = R() * 10;
  const f = v => 1 + Math.sin(v.x * 3.1 + a) * .1 + Math.sin(v.z * 2.7 + b) * .1 + Math.sin((v.x + v.y + v.z) * 5.3 + c) * .05 + Math.sin(v.x * 9 - v.z * 7) * .025;
  for (let i = 0; i < p.count; i++) {
    tmpV.fromBufferAttribute(p, i); tmpV.multiplyScalar(f(tmpV));
    if (tmpV.y < 0) tmpV.y *= .12; else tmpV.y = Math.pow(tmpV.y, 1.35) * 1.15;
    p.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
  }
  g.computeVertexNormals(); g.userData.shared = true; return g;
}

// ---------- Schiff ----------
const SHIP_PTS = [[0, 44], [10, 34], [17, 16], [18, -10], [17, -30], [11, -36], [-11, -36], [-17, -30], [-18, -10], [-17, 16], [-10, 34]];
function hullShape(s = 1) { const sh = new THREE.Shape(); SHIP_PTS.forEach(([x, y], i) => i ? sh.lineTo(x * s, y * s) : sh.moveTo(x * s, y * s)); return sh; }
function texClone(t, r) { const m = t.map.clone(), n = t.normal.clone(); m.needsUpdate = n.needsUpdate = true; m.repeat.set(r, r); n.repeat.set(r, r); return [m, n]; }
function snowMat() { const [m, n] = texClone(snowTex(), 1 / 120); return new THREE.MeshStandardMaterial({ color: 0xffffff, map: m, normalMap: n, normalScale: new THREE.Vector2(.7, .7), roughness: .88 }); }
export function setShip(cls, acc) {
  const key = cls + JSON.stringify(acc); if (key === lastShipKey) return; lastShipKey = key;
  if (shipModel) { ship.remove(shipModel); shipModel.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  windowMats = windowMats.filter(m => !m.userData.ship);
  shipModel = makeShipModel(cls, acc); ship.add(shipModel);
  const sc = SHIPS[cls].scale; ship.scale.setScalar(sc);
  viewScale = 1 + (sc - 1) * .65; resize(W, H);
  lastSkin = ""; lastBld = "";             // Farben & Station neu anwenden (Fensterlichter)
}
function makeShipModel(cls, acc) {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body);
  const [hm, hn] = texClone(hullTex(), 1 / 42), [dm, dn] = texClone(deckTex(), 1 / 14);
  const std = (c, r = .45, m = .15) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const mats = shipParts.mats = {
    hull: new THREE.MeshStandardMaterial({ color: 0xc62828, map: hm, normalMap: hn, roughness: .38, metalness: .35 }),
    low: new THREE.MeshStandardMaterial({ color: 0x7f0000, map: hm, normalMap: hn, roughness: .55, metalness: .3 }),
    deck: new THREE.MeshStandardMaterial({ color: 0xeceff1, map: dm, normalMap: dn, roughness: .7, metalness: .2 }),
    cab: std(0xfafafa, .4, .1), stripe: std(0xffffff, .4, .1), metal: new THREE.MeshStandardMaterial({ color: 0x78909c, map: hm, normalMap: hn, roughness: .3, metalness: .75 }),
    dark: std(0x1c262b, .6, .3), yellow: std(0xffb300, .4, .3), rail: std(0xeceff1, .4, .6)
  };
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const ex = (sh, d, bev) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: !!bev, bevelThickness: bev || 0, bevelSize: bev || 0, bevelSegments: 3, curveSegments: 6 }).rotateX(-Math.PI / 2);
  add(ex(hullShape(.97), 7, 1), mats.low, 0, -6, 0);
  add(ex(hullShape(1), 8, 1.2), mats.hull, 0, 1, 0);
  add(ex(hullShape(.9), 1, 0), mats.deck, 0, 10.2, 0);
  // Eisbrecher-Bug (Stahlpanzer)
  const bow = new THREE.Shape(); [[0, 46], [11, 33], [16, 18], [-16, 18], [-11, 33]].forEach(([x, y], i) => i ? bow.lineTo(x, y) : bow.moveTo(x, y));
  add(ex(bow, 9, 1.4), mats.metal, 0, -4, 0);
  // Wasserlinie + Zierstreifen
  for (const sx of [-1, 1]) { const st = add(new THREE.BoxGeometry(1, cls >= 3 ? 3.2 : 2, 46), mats.stripe, sx * 18.4, 6.5, -2); st.rotation.y = sx * .02; }
  // Reling
  const rp = SHIP_PTS.map(([x, y]) => [x * .9, -y * .9]);
  for (let i = 0; i < rp.length; i++) {
    const a = rp[i], b = rp[(i + 1) % rp.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.abs(a[1]) > 30 && Math.abs(b[1]) > 30 && a[1] > 0) continue;   // Heck offen lassen
    const r = add(new THREE.CylinderGeometry(.35, .35, len, 6), mats.rail, (a[0] + b[0]) / 2, 14, (a[1] + b[1]) / 2); r.rotation.set(Math.PI / 2, 0, 0); r.rotation.y = 0; r.lookAt(r.position.x + (b[0] - a[0]), 14, r.position.z + (b[1] - a[1])); r.rotateX(Math.PI / 2);
    for (let k = 0; k < len; k += 5) { const t = k / len; add(new THREE.CylinderGeometry(.3, .3, 3.6, 5), mats.rail, a[0] + (b[0] - a[0]) * t, 12.3, a[1] + (b[1] - a[1]) * t); if (acc.kette && (k / 5) % 2 === 0) { const bl = add(new THREE.SphereGeometry(.75, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), a[0] + (b[0] - a[0]) * t, 14.8, a[1] + (b[1] - a[1]) * t); bulbs.push(bl); } }
  }
  // Ladefläche (Ladung wird als Blöcke gestapelt)
  add(new THREE.BoxGeometry(20, 1.2, 26), new THREE.MeshStandardMaterial({ color: 0x8a9aa3, map: dm, normalMap: dn, roughness: .6, metalness: .4 }), 0, 11.4, -16);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(1, 2.4, 26), mats.yellow, sx * 10.2, 12.2, -16);
  const cg = new THREE.BoxGeometry(5.2, 5.2, 5.2); const it = iceTex(9), [cm, cn] = [it.map.clone(), it.normal.clone()]; cm.needsUpdate = cn.needsUpdate = true; cm.repeat.set(.08, .08); cn.repeat.set(.08, .08);
  cargoMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, map: cm, normalMap: cn, roughness: .25, metalness: .1 }), 48);
  cargoMesh.castShadow = true; cargoMesh.count = 0; cargoMesh.frustumCulled = false; cargoMesh.setColorAt(0, tmpC.set(1, 1, 1)); body.add(cargoMesh);
  // Kran(e)
  const crane = (x, z) => { const c = new THREE.Group(); c.position.set(x, 12, z); body.add(c); add(new THREE.CylinderGeometry(1.4, 1.8, 10, 10), mats.yellow, 0, 5, 0, c); const arm = add(new THREE.BoxGeometry(2, 2, 22), mats.yellow, 0, 11, -9, c); arm.rotation.x = .35; add(new THREE.CylinderGeometry(.2, .2, 9, 4), mats.dark, 0, 7, -18, c); return c; };
  shipParts.cranes = [crane(-10.5, 1)]; if (cls >= 2) shipParts.cranes.push(crane(10.5, 1));
  if (cls >= 4) { shipParts.cranes.push(crane(-10, -34)); }
  // Aufbauten
  add(new THREE.BoxGeometry(26, 12, 20), mats.cab, 0, 17, 12);
  add(new THREE.BoxGeometry(32, 2, 9), mats.cab, 0, 24, 6);
  const win = new THREE.MeshStandardMaterial({ color: 0x0d2a40, roughness: .05, metalness: .5, emissive: 0xffe08a, emissiveIntensity: 0 }); win.userData.ship = true; windowMats.push(win);
  add(new THREE.BoxGeometry(26.4, 3, 20.4), win, 0, 19.5, 12);
  add(new THREE.BoxGeometry(18, 7, 12), mats.cab, 0, 28, 13);
  add(new THREE.BoxGeometry(18.4, 2.4, 12.4), win, 0, 29.5, 13);
  if (cls >= 2) { add(new THREE.BoxGeometry(12, 5, 8), mats.cab, 0, 34, 14); add(new THREE.BoxGeometry(12.4, 1.8, 8.4), win, 0, 35, 14); }
  // Mast + Radar
  const mastH = cls >= 3 ? 22 : 16;
  add(new THREE.CylinderGeometry(.8, .8, mastH, 8), mats.metal, 0, 31 + mastH / 2, 15);
  shipParts.radar = add(new THREE.BoxGeometry(12, 1, 1.6), mats.stripe, 0, 31 + mastH - 2, 15);
  if (cls >= 4) for (const sx of [-1, 1]) add(new THREE.SphereGeometry(3, 16, 12), mats.stripe, sx * 9, 33, 18);
  // Schornstein(e)
  const funnel = (x, z) => { add(new THREE.CylinderGeometry(4.5, 5, 16, 24), mats.hull, x, 30, z); add(new THREE.CylinderGeometry(4.6, 4.6, 3, 24), mats.stripe, x, 33, z); add(new THREE.CylinderGeometry(4.6, 4.6, 1.5, 24), mats.dark, x, 38.4, z); };
  const fz = cls >= 1 ? 19 : 26; shipParts.funnels = cls >= 2 ? [[-5.5, fz], [5.5, fz]] : [[0, fz]]; shipParts.funnels.forEach(([x, z]) => funnel(x, z));
  // Rettungsboote
  for (const sx of [-1, 1]) { const rb = add(new THREE.CapsuleGeometry(2.2, 8, 4, 8), std(0xff6d00, .5), sx * 15, 15, 20); rb.rotation.x = Math.PI / 2; }
  // Hubschrauber-Landeplatz
  if (cls >= 1) { add(new THREE.CylinderGeometry(9.5, 9.5, 1, 32), new THREE.MeshStandardMaterial({ map: helipadTex(), roughness: .6 }), 0, 13, 30).rotation.y = Math.PI / 2; for (const [x, z] of [[-6, 26], [6, 26], [-6, 35], [6, 35]]) add(new THREE.CylinderGeometry(.6, .6, 3, 6), mats.metal, x, 11.5, z); }
  // Atom-Zeichen
  if (cls >= 3) { const n = add(new THREE.CircleGeometry(5, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: nukeTex(), roughness: .5 }), 0, 11.3, -34); n.castShadow = false; }
  // --- Zubehör ---
  if (acc.saege) { const teeth = [[0, 46], [5.5, 40], [11, 33], [13.5, 26], [-5.5, 40], [-11, 33], [-13.5, 26]]; for (const [x, y] of teeth) { const c = add(new THREE.ConeGeometry(1.6, 5, 6), mats.metal, x * 1.03, 0, -y * 1.03); c.rotation.x = -Math.PI / 2; c.rotation.z = -Math.atan2(x, y); } }
  if (acc.nitro) for (const sx of [-1, 1]) { const t = add(new THREE.CapsuleGeometry(2, 9, 6, 12), std(0xcfd8dc, .2, .9), sx * 11, 14, 33); t.rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(1.4, 10, 8), std(0xd50000, .4, .2), sx * 11, 14, 27.5); }
  if (acc.kanone) { const k = new THREE.Group(); k.position.set(0, 11.5, -31); body.add(k); add(new THREE.CylinderGeometry(3.2, 3.8, 3, 16), mats.metal, 0, 1.5, 0, k); add(new THREE.BoxGeometry(4, 3, 5), mats.hull, 0, 4.2, 0, k); const b = add(new THREE.CylinderGeometry(.8, 1, 9, 10), mats.metal, 0, 4.5, -5, k); b.rotation.x = Math.PI / 2 - .15; shipParts.cannon = k; }
  if (acc.licht) for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(3, 2.4, 3), mats.dark, sx * 6, 33.5, 8); add(new THREE.CircleGeometry(1.1, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 2.5 }), sx * 6, 33.5, 6.45).rotation.y = Math.PI; }
  if (acc.sonar) add(new THREE.SphereGeometry(3.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffffff, .3, .1), 0, cls >= 2 ? 36.5 : 31.5, 10);
  if (acc.flagge) { flag = add(new THREE.PlaneGeometry(9, 5.6, 8, 1).translate(4.5, 0, 0), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: .8 }), 0, 31 + mastH + 1, 15); } else flag = null;
  // Positionslichter
  shipParts.red = add(new THREE.SphereGeometry(1.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2 }), -16.5, 25, 6);
  shipParts.green = add(new THREE.SphereGeometry(1.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 2 }), 16.5, 25, 6);
  shipParts.body = body; shipParts.licht = !!acc.licht;
  if (!acc.kette) bulbs = bulbs.filter(b => b.parent && b.parent.parent === grp);
  bulbs = []; body.traverse(o => { if (o.material && o.material.isMeshBasicMaterial && o.geometry.type === "SphereGeometry") bulbs.push(o); });
  return grp;
}
export function setSkin(k) {
  const key = k.id; if (key === lastSkin) return; lastSkin = key;
  const m = shipParts.mats; m.hull.color.set(k.hull); m.low.color.set(k.hull2); m.deck.color.set(k.deck); m.cab.color.set(k.cab); m.stripe.color.set(k.stripe);
}
function makeHeli() {
  const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: .35, metalness: .3 }), wh = new THREE.MeshStandardMaterial({ color: 0xeceff1, roughness: .4 }), dk = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: .4, metalness: .6 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.SphereGeometry(4, 18, 14), red, 0, 4, 0).scale.set(1, .9, 1.5);
  add(new THREE.SphereGeometry(2.8, 14, 10), new THREE.MeshStandardMaterial({ color: 0x81d4fa, roughness: .05, metalness: .4 }), 0, 4.8, -3.6).scale.set(1, .8, 1);
  add(new THREE.CylinderGeometry(.9, .5, 11, 10).rotateX(Math.PI / 2), red, 0, 4.6, 9);
  add(new THREE.BoxGeometry(.4, 3.4, 2), wh, 0, 6, 14);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.6, .5, 10), dk, sx * 3, 0, 0);
  add(new THREE.CylinderGeometry(.5, .5, 2, 6), dk, 0, 8, 0);
  const rot = new THREE.Group(); rot.position.set(0, 9, 0); g.add(rot);
  for (const r of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(26, .25, 1.4), dk); b.rotation.y = r; rot.add(b); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(13, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfd8dc, transparent: true, opacity: .12, depthWrite: false })); rot.add(disc);
  const tail = new THREE.Group(); tail.position.set(1, 6, 14); g.add(tail); for (const r of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.2, 5, .6), dk); b.rotation.x = r; tail.add(b); }
  g.userData = { rot, tail }; g.visible = false; return g;
}
function makeViking() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: .7 }), dark = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: .8 });
  const sh = new THREE.Shape(); sh.moveTo(0, 100); sh.quadraticCurveTo(40, 40, 32, -60); sh.quadraticCurveTo(0, -95, -32, -60); sh.quadraticCurveTo(-40, 40, 0, 100);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 18, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, curveSegments: 16 }).rotateX(-Math.PI / 2), wood); g.add(hull);
  for (let i = -3; i <= 3; i++) for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2, 16), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xc62828 : 0xffd54f, roughness: .5 })); s.rotation.z = Math.PI / 2; s.position.set(sx * 33, 16, i * 17); g.add(s); }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 80, 8), dark); mast.position.set(0, 50, 0); g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(70, 46), new THREE.MeshStandardMaterial({ color: 0xefebe9, side: THREE.DoubleSide, roughness: .9 })); sail.position.set(0, 58, 0); g.add(sail);
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(70, 6), new THREE.MeshStandardMaterial({ color: 0xc62828, side: THREE.DoubleSide })); st.position.set(0, 44 + i * 11, .3); g.add(st); }
  const head = new THREE.Mesh(new THREE.TorusGeometry(10, 3, 8, 16, Math.PI * 1.3), dark); head.position.set(0, 30, -100); head.rotation.y = Math.PI / 2; g.add(head);
  g.rotation.y = Math.PI; return g;
}

// ---------- Tiere ----------
function makeAnimal(type, parent) {
  const g = new THREE.Group(), m = (c, r = .6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, mat, x, y, z, s) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; g.add(o); return o; };
  if (type === "pingu") {
    add(new THREE.SphereGeometry(5, 16, 12), m(0x111418, .4), 0, 7, 0, [1, 1.5, .9]);
    add(new THREE.SphereGeometry(4.2, 16, 12), m(0xffffff, .5), 0, 6.5, -1.2, [1, 1.4, .8]);
    add(new THREE.SphereGeometry(3.4, 14, 10), m(0x111418, .4), 0, 15, 0);
    add(new THREE.ConeGeometry(1, 3, 8).rotateX(-Math.PI / 2), m(0xffa000), 0, 15, -4);
    add(new THREE.SphereGeometry(.6, 8, 6), m(0xffffff), -1.4, 16, -2.8); add(new THREE.SphereGeometry(.6, 8, 6), m(0xffffff), 1.4, 16, -2.8);
    g.userData.wings = [add(new THREE.BoxGeometry(1.2, 7, 3), m(0x111418), -5, 8, 0), add(new THREE.BoxGeometry(1.2, 7, 3), m(0x111418), 5, 8, 0)];
    add(new THREE.BoxGeometry(2.4, 1, 3), m(0xffa000), -2, .5, -1); add(new THREE.BoxGeometry(2.4, 1, 3), m(0xffa000), 2, .5, -1);
  } else {
    add(new THREE.CapsuleGeometry(5, 14, 6, 12).rotateX(Math.PI / 2), m(0x9e9e9e, .35), 0, 5, 2);
    add(new THREE.SphereGeometry(4.6, 14, 10), m(0xbdbdbd, .35), 0, 8, -9);
    add(new THREE.SphereGeometry(.8, 8, 6), m(0x111111), -1.8, 9.5, -13); add(new THREE.SphereGeometry(.8, 8, 6), m(0x111111), 1.8, 9.5, -13);
    g.userData.wings = [add(new THREE.BoxGeometry(6, 1, 3), m(0x757575), -5, 2, -2), add(new THREE.BoxGeometry(6, 1, 3), m(0x757575), 5, 2, -2)];
    add(new THREE.ConeGeometry(3.5, 6, 3).rotateX(Math.PI / 2), m(0x757575), 0, 4, 14);
  }
  (parent || zoneRoot).add(g); return g;
}

// ---------- Drohnen ----------
function makeDrone() {
  const g = new THREE.Group(), y = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: .35, metalness: .4 }), d = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: .4, metalness: .6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 12), y); b.castShadow = true; g.add(b);
  const rot = [];
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 13), d); a.position.set(x / 2, 0, z / 2); a.rotation.y = Math.atan2(x, z); g.add(a);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, .4, 18), new THREE.MeshBasicMaterial({ color: 0xe1f5fe, transparent: true, opacity: .35, depthWrite: false })); r.position.set(x, 2, z); g.add(r); rot.push(r);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), new THREE.MeshStandardMaterial({ color: 0x4fc3f7, emissive: 0x0288d1, emissiveIntensity: .4 })); box.position.y = -4.5; g.add(box);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 3 })); lamp.position.set(0, 2.5, -6); g.add(lamp);
  g.userData = { rot, box, lamp }; scene.add(g); return g;
}

// ---------- Station ----------
export function buildStation(bld, dockR) {
  const key = JSON.stringify(bld) + dockR + JSON.stringify(layout); if (key === lastBld) return; lastBld = key; placed.length = 0;
  if (stationRoot) { stationRoot.traverse(o => { if (o.geometry) o.geometry.dispose(); }); scene.remove(stationRoot); }
  if (lhBeam) scene.remove(lhBeam);
  stationRoot = new THREE.Group(); scene.add(stationRoot); windowMats = windowMats.filter(m => m.userData.ship); dockLights.forEach(l => scene.remove(l)); dockLights = [];
  const std = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const add = (geo, mat, x, y, z, p = stationRoot) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  // Land (Schnee)
  const sh = new THREE.Shape(); sh.moveTo(-2500, -LAND_Y);
  for (let x = -2500; x <= 3700; x += 20) sh.lineTo(x, -(LAND_Y + Math.sin(x * .02) * 8 + (Math.abs(x - 600) < 140 ? 30 : 0)));
  sh.lineTo(3700, -6000); sh.lineTo(-2500, -6000);
  const land = add(new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: true, bevelThickness: 4, bevelSize: 6, bevelSegments: 3, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -8, 0), snowMat(), 0, 0, 0);
  land.castShadow = false;
  // Steg
  const wt = woodTex(), wm = wt.map.clone(), wn = wt.normal.clone(); wm.needsUpdate = wn.needsUpdate = true; wm.repeat.set(.02, .03); wn.repeat.set(.02, .03);
  const wood = new THREE.MeshStandardMaterial({ color: 0xd7b894, map: wm, normalMap: wn, roughness: .85 });
  add(new THREE.BoxGeometry(80, 4, 92), wood, 600, 7, 2425);
  for (let z = 2384; z < 2470; z += 8) add(new THREE.BoxGeometry(80, .6, 1), std(0x5d4037), 600, 9.3, z);
  for (const [x, z] of [[562, 2382], [638, 2382], [562, 2420], [638, 2420]]) add(new THREE.CylinderGeometry(2.6, 2.6, 22, 10), std(0x4e342e), x, 3, z);
  // Förderband
  add(new THREE.BoxGeometry(250, 6, 18), std(0x37474f, .5, .5), 595, 11, 2468);
  add(new THREE.BoxGeometry(250, 1, 14), std(0x1c262b, .9), 595, 14.2, 2468);
  // Lager
  const store = new THREE.Group(); store.position.set(STORE.x, 8, STORE.y + 10); stationRoot.add(store);
  { const ct = corrugatedTex(), cm = ct.map.clone(), cn = ct.normal.clone(); cm.needsUpdate = cn.needsUpdate = true; cm.repeat.set(1.5, 1); cn.repeat.set(1.5, 1);
    add(new THREE.BoxGeometry(90, 26, 60), new THREE.MeshStandardMaterial({ color: 0x90a4ae, map: cm, normalMap: cn, roughness: .5, metalness: .35 }), 0, 13, 10, store); }
  add(new THREE.BoxGeometry(96, 4, 66), std(0x546e7a, .5, .3), 0, 28, 10, store);
  add(new THREE.BoxGeometry(30, 20, 2), std(0x37474f), 0, 10, -21, store);
  const sl = labelSprite("LAGER", "#e3f2fd", 13); sl.position.set(STORE.x, 52, STORE.y + 20); stationRoot.add(sl);
  // Fabriken
  const factory = (x, z, col, label) => { placed.push([x, z, 70]);
    const f = new THREE.Group(); f.position.set(x, 8, z); stationRoot.add(f);
    const ct = corrugatedTex(), cm = ct.map.clone(), cn = ct.normal.clone(); cm.needsUpdate = cn.needsUpdate = true; cm.repeat.set(2, 1); cn.repeat.set(2, 1);
    add(new THREE.BoxGeometry(120, 34, 80), new THREE.MeshStandardMaterial({ color: col, map: cm, normalMap: cn, roughness: .5, metalness: .3 }), 0, 17, 0, f);
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(13, 13, 80, 3).rotateX(-Math.PI / 2), std(0xeceff1, .5, .2), -45 + i * 30, 38, 0, f);
    const win = new THREE.MeshStandardMaterial({ color: 0x263238, emissive: 0xffd180, emissiveIntensity: .1, roughness: .2 }); windowMats.push(win);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(16, 12, 1), win, -45 + i * 30, 20, -40.5, f);
    add(new THREE.BoxGeometry(24, 26, 1), std(0x3e2723), 0, 13, -40.6, f);
    add(new THREE.CylinderGeometry(7, 8, 60, 16), std(0x616161, .6, .3), 42, 30, 20, f);
    add(new THREE.CylinderGeometry(7.2, 7.2, 5, 16), std(0xffffff), 42, 50, 20, f);
    f.userData.chimney = new THREE.Vector3(x + 42, 70, z + 20);
    const l = labelSprite(label, "#fff3e0", 13); l.position.set(x, 75, z); stationRoot.add(l);
    return f;
  };
  stationRoot.userData.chimneys = [factory(FACT.x, FACT.y + 10, 0xb71c1c, "FABRIK").userData.chimney];
  if (bld.fabrik2) stationRoot.userData.chimneys.push(factory(...P("fabrik2", 935, 2525), 0x8e2424, "FABRIK 2").userData.chimney);
  if (bld.fabrik3) stationRoot.userData.chimneys.push(factory(...P("fabrik3", 1095, 2540), 0x6d1b1b, "FABRIK 3").userData.chimney);
  // Hafenkran
  if (bld.kran) {
    const k = new THREE.Group(); k.position.set(712, 8, 2440); stationRoot.add(k); const y = std(0xffb300, .4, .4);
    for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) add(new THREE.BoxGeometry(2.5, 90, 2.5), y, x, 45, z, k);
    for (let h = 10; h < 90; h += 15) add(new THREE.BoxGeometry(18, 1.5, 18), y, 0, h, 0, k);
    const arm = new THREE.Group(); arm.position.y = 92; k.add(arm); add(new THREE.BoxGeometry(6, 6, 130), y, 0, 0, -40, arm); add(new THREE.BoxGeometry(14, 10, 14), std(0xeceff1), 0, 6, 0, arm);
    add(new THREE.CylinderGeometry(.4, .4, 50, 4), std(0x212121), 0, -25, -95, arm); add(new THREE.BoxGeometry(8, 3, 8), std(0x212121), 0, -50, -95, arm);
    stationRoot.userData.craneArm = arm;
  }
  // Großlager
  if (bld.lager) {
    const [gx, gz] = P("lager", 270, 2525); const g = new THREE.Group(); g.position.set(gx, 8, gz); stationRoot.add(g);
    add(new THREE.BoxGeometry(130, 36, 80), std(0x1e88e5, .5, .2), 0, 18, 0, g);
    const roof = add(new THREE.CylinderGeometry(46, 46, 134, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0xcfd8dc, .4, .5), 0, 42, 0, g); roof.scale.set(1, .45, 1);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(26, 24, 1), std(0x0d47a1), -40 + i * 40, 12, -40.5, g);
    const l = labelSprite("GROSSLAGER", "#e3f2fd", 12); l.position.set(gx, 80, gz); stationRoot.add(l);
  }
  // Leuchtturm
  lhSpot = null; lhBeam = null;
  if (bld.leuchtturm) {
    const [lx, lz] = P("leuchtturm", 95, 2470); lhPos = [lx, lz]; const g = new THREE.Group(); g.position.set(lx, 8, lz); stationRoot.add(g);
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(9 - i * .7, 9.6 - i * .7, 16, 20), std(i % 2 ? 0xffffff : 0xd32f2f, .5), 0, 8 + i * 16, 0, g);
    add(new THREE.CylinderGeometry(8, 8, 3, 20), std(0x263238, .4, .6), 0, 98, 0, g);
    add(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff9c4, emissive: 0xfff59d, emissiveIntensity: 3 }), 0, 105, 0, g);
    add(new THREE.ConeGeometry(9, 8, 20), std(0xd32f2f, .5), 0, 114, 0, g);
    lhBeam = new THREE.Mesh(new THREE.ConeGeometry(70, 520, 24, 1, true).translate(0, -260, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff8d0, transparent: true, opacity: .12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    lhBeam.position.set(lx, 113, lz); scene.add(lhBeam); stationRoot.userData.beam = lhBeam;
    lhSpot = new THREE.SpotLight(0xfff2cc, 0, 1600, .2, .6, 1); lhSpot.position.set(lx, 113, lz); scene.add(lhSpot, lhSpot.target); dockLights.push(lhSpot);
  }
  // Handelshaus
  if (bld.handel) {
    const [hx2, hz2] = P("handel", 600, 2575); const g = new THREE.Group(); g.position.set(hx2, 8, hz2); stationRoot.add(g);
    add(new THREE.BoxGeometry(70, 26, 40), std(0xfff8e1, .5), 0, 13, 0, g);
    for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(2.5, 2.5, 24, 10), std(0xffffff, .4), -28 + i * 14, 12, -21, g);
    add(new THREE.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffc107, .25, .9), 0, 26, 0, g);
    const l = labelSprite("HANDELSHAUS", "#fff8e1", 12); l.position.set(hx2, 70, hz2); stationRoot.add(l);
  }
  // Tannen
  const trunkM = std(0x4e342e), leafM = std(0x1b5e20, .8), snowM = std(0xffffff, .9);
  const trees = [[60, 2600], [150, 2575], [210, 2610], [380, 2600], [820, 2610], [1180, 2590], [1150, 2470], [20, 2530], [470, 2600]];
  for (const [x, z] of trees) { if (placed.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + 18)) continue; add(new THREE.CylinderGeometry(2, 3, 10, 6), trunkM, x, 13, z); for (let k = 0; k < 3; k++) { add(new THREE.ConeGeometry(17 - k * 4, 18, 9), leafM, x, 24 + k * 10, z); add(new THREE.ConeGeometry(9 - k * 2.5, 8, 9), snowM, x, 30 + k * 10, z); } }
  // Anlegezone
  dockRoot = new THREE.Group(); dockRoot.position.set(DOCK_POS.x, 0, DOCK_POS.y); stationRoot.add(dockRoot);
  const dash = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: .6 });
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; if (DOCK_POS.y + Math.sin(a) * dockR > LAND_Y - 6) continue; const d = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1, dockR * .09), dash); d.position.set(Math.cos(a) * dockR, .6, Math.sin(a) * dockR); d.rotation.y = -a; dockRoot.add(d); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; if (DOCK_POS.y + Math.sin(a) * dockR > LAND_Y - 10) continue; const b = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), std(i % 2 ? 0xff5722 : 0xffffff, .4)); b.position.set(Math.cos(a) * dockR, 2, Math.sin(a) * dockR); b.castShadow = true; b.userData.bob = i; dockRoot.add(b); }
  const dl = labelSprite("⚓ ENTLADEN", "#ffe082", 14); dl.position.set(0, 26, -dockR - 6); dockRoot.add(dl);
  // Lagerstapel (wie bei Bulldozer Master) und Geldbündel vor der Fabrik
  { const it = iceTex(9), m = it.map.clone(), n = it.normal.clone(); m.needsUpdate = n.needsUpdate = true; m.repeat.set(.1, .1); n.repeat.set(.1, .1);
    pileMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(7.4, 7.4, 7.4), new THREE.MeshStandardMaterial({ color: 0xffffff, map: m, normalMap: n, roughness: .3, metalness: .1 }), 160);
    pileMesh.castShadow = pileMesh.receiveShadow = true; pileMesh.count = 0; pileMesh.frustumCulled = false; pileMesh.setColorAt(0, tmpC.set(1, 1, 1)); stationRoot.add(pileMesh); }
  cashMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 2.4, 5.6), new THREE.MeshStandardMaterial({ map: cashTex(), roughness: .7 }), 60);
  cashMesh.castShadow = true; cashMesh.count = 0; cashMesh.frustumCulled = false; stationRoot.add(cashMesh);
  add(new THREE.BoxGeometry(40, 1.5, 26), new THREE.MeshStandardMaterial({ color: 0x5d4037, map: wm, roughness: .8 }), 785, 10.5, 2458);
  add(new THREE.BoxGeometry(44, 1.5, 44), new THREE.MeshStandardMaterial({ color: 0x5d4037, map: wm, roughness: .8 }), STORE.x - 62, 10.5, STORE.y - 30);
  // Lichter der Station (nachts)
  for (const [x, z] of [[FACT.x, FACT.y - 50], [600, 2400], [STORE.x, STORE.y - 40]]) { const p = new THREE.PointLight(0xffc870, 0, 420, 1.6); p.position.set(x, 50, z); scene.add(p); dockLights.push(p); }
  stationHooks.forEach(f => f(bld));
}

// ---------- Schnittstelle für Erweiterungen ----------
const zoneHooks = [], stationHooks = [], renderHooks = [];
export const onZone = f => zoneHooks.push(f), onStation = f => stationHooks.push(f), onRender = f => renderHooks.push(f);
export function ctx() { return { scene, zoneRoot, stationRoot, waterMat, ship, camTarget: camT, iceGeo: iceMeshes[0] && iceMeshes[0].geometry, fxSpray, fxRing, fxSmoke, labelSprite, makeAnimal }; }

// ---------- Partikel ----------
function buildParticles() {
  shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .2, metalness: 0, vertexColors: false }), 500);
  shards.castShadow = true; shards.count = 500; shards.frustumCulled = false; for (let i = 0; i < 500; i++) { shards.setMatrixAt(i, ZERO); shards.setColorAt(i, tmpC.set(1, 1, 1)); shardData.push({ on: false }); } scene.add(shards);
  const mkPts = (n, tex, size, col) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, color: col })); p.frustumCulled = false; scene.add(p); return p; };
  const dot = radialTex("rgba(255,255,255,1)", "rgba(255,255,255,0)", 64);
  spray = mkPts(700, dot, 7, 0xffffff); for (let i = 0; i < 700; i++) sprayData.push({ on: false });
  embers = mkPts(300, dot, 6, 0xffffff); for (let i = 0; i < 300; i++) emberData.push({ on: false });
  const smokeTex = radialTex("rgba(235,240,245,.75)", "rgba(235,240,245,0)", 64);
  for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); s.visible = false; s.userData = { on: false }; scene.add(s); smoke.push(s); }
  const ringTex = radialTex("rgba(255,255,255,.9)", "rgba(255,255,255,0)", 128, true);
  for (let i = 0; i < 30; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false })); r.visible = false; r.userData = { on: false }; r.renderOrder = 2; scene.add(r); rings.push(r); }
  const ft = foamTex();
  for (let i = 0; i < 90; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false })); w.visible = false; w.userData = { on: false }; w.renderOrder = 2; scene.add(w); wakes.push(w); }
}
const pick = (arr, test = o => !o.on) => arr.find(test);
export function fxShatter(x, y, r, big, gold) {
  const z = zone, n = big ? 90 : 16, cols = gold ? ["#ffd54f", "#fff59d", "#ffb300"] : z.ice;
  for (let i = 0; i < n; i++) {
    const k = shardData.findIndex(d => !d.on); if (k < 0) break;
    const a = Math.random() * 6.283, s = (big ? 120 : 50) + Math.random() * (big ? 260 : 110);
    shardData[k] = { on: true, x: x + Math.cos(a) * r * .4, y: 6, z: y + Math.sin(a) * r * .4, vx: Math.cos(a) * s, vy: 60 + Math.random() * (big ? 200 : 110), vz: Math.sin(a) * s, s: (big ? 4 : 2) + Math.random() * (big ? 9 : 5), rx: Math.random() * 6, ry: Math.random() * 6, vr: (Math.random() - .5) * 14, t: 0 };
    shards.setColorAt(k, tmpC.set(cols[Math.floor(Math.random() * cols.length)]));
  }
  shards.instanceColor.needsUpdate = true;
  for (let i = 0; i < (big ? 4 : 1); i++) fxRing(x, y, r * .8, .8 + i * .25);
  fxSpray(x, y, 0, big ? 60 : 14, true);
}
export function fxRing(x, y, r, life = .8) { const o = pick(rings, o => !o.userData.on); if (!o) return; o.userData = { on: true, x, y, r, t: 0, life }; o.visible = true; }
export function fxSpray(x, y, a, n = 2, around = false) {
  const pos = spray.geometry.attributes.position.array;
  for (let i = 0; i < n; i++) {
    const k = sprayData.findIndex(d => !d.on); if (k < 0) return;
    const aa = around ? Math.random() * 6.283 : a + (Math.random() - .5) * 2.2, s = 40 + Math.random() * 120;
    sprayData[k] = { on: true, x, y: 5, z: y, vx: Math.sin(aa) * s, vy: 40 + Math.random() * 90, vz: -Math.cos(aa) * s, t: 0, life: .5 + Math.random() * .5 };
    pos[k * 3] = x; pos[k * 3 + 1] = 5; pos[k * 3 + 2] = y;
  }
}
function fxSmoke(x, y, h, vx, vz, size = 10) { const s = pick(smoke, o => !o.userData.on); if (!s) return; s.userData = { on: true, x, y: h, z: y, vx, vz, t: 0, life: 2.2, size }; s.visible = true; }
let wakeT = 0;

// ---------- Bild für Bild ----------
export function render(st) {
  const { t, dt, ship: sh, blocks, items, flyers, drones, animals, night, turbo, storage, cargoFill, autopilot } = st;
  timeU.value = t;
  // Kamera folgt dem Schiff (sanft)
  // Kamera-Modi: standard (schräg von oben), nah (hinter dem Schiff, dreht mit), oben (Draufsicht)
  if (camMode === "nah") { let d = sh.a - camYawV; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; camYawV += d * Math.min(1, dt * 2.2); } else camYawV += (0 - camYawV) * Math.min(1, dt * 3);
  const fwx = Math.sin(camYawV), fwz = -Math.cos(camYawV);
  const vw = VIEW_W * viewScale * Math.min(zoom, 1.6);
  let tx = camMode === "nah" ? sh.x + fwx * 70 * viewScale : THREE.MathUtils.clamp(sh.x, vw * .42, WW - vw * .42), tz = camMode === "nah" ? sh.y + fwz * 70 * viewScale : THREE.MathUtils.clamp(sh.y - 25 * viewScale, 120, WH - 200);
  if (focus) { tx = focus.x; tz = focus.z; }
  camT.x += (tx - camT.x) * Math.min(1, dt * 4); camT.z += (tz - camT.z) * Math.min(1, dt * 4);
  const shake = sh.shake > 0 ? (Math.random() - .5) * 3 : 0;
  const pitch = camMode === "nah" ? 30 * Math.PI / 180 : camMode === "oben" ? 84 * Math.PI / 180 : PITCH, cd = camMode === "nah" ? camDist * .62 : camDist;
  camera.position.set(camT.x - fwx * Math.cos(pitch) * cd + shake, Math.sin(pitch) * cd, camT.z - fwz * Math.cos(pitch) * cd + shake);
  camera.lookAt(camT.x, 0, camT.z);
  // Licht: Tag/Nacht (night 0..1)
  const day = 1 - night, dusk = Math.max(0, 1 - Math.abs(night - .5) * 3.2);
  sun.position.set(camT.x - 480 + night * 900, 640, camT.z - 420); sun.target.position.set(camT.x, 0, camT.z + 40);
  sun.intensity = .3 + day * 3.1; sun.color.setRGB(1, .96 - dusk * .25, .9 - dusk * .45).lerp(tmpC.set(.55, .68, 1), night * .9);
  hemi.intensity = .12 + day * .42;
  scene.environmentIntensity = .18 + day * .55;
  const skyC = tmpC.set(zone.sky).lerp(C("#071426"), night * .88); if (dusk > 0) skyC.lerp(C("#ff9e6b"), dusk * .35);
  scene.background.copy(skyC); scene.fog.color.copy(skyC); scene.fog.near = camDist * 1.05; scene.fog.far = camDist * 2.6;
  headLight.intensity = night > .35 ? (night - .35) * (shipParts.licht ? 22000 : 9000) : 0;
  dockLights.forEach(l => { l.intensity = l === lhSpot ? night * 120000 : night * 26000; });
  windowMats.forEach(m => m.emissiveIntensity = .05 + night * 1.6);
  if (lhBeam) { const a = t * .7; lhBeam.rotation.set(0, a, 0); lhBeam.material.opacity = .02 + night * .14; if (lhSpot) lhSpot.target.position.set(lhPos[0] + Math.sin(a) * -800, 0, lhPos[1] + Math.cos(a) * -800); }
  // Schiff
  ship.position.set(sh.x, Math.sin(t * 1.6) * .7 - (turbo ? .5 : 0), sh.y);
  ship.rotation.set(Math.sin(t * 1.1) * .012 + (turbo ? -.03 : 0), -sh.a, Math.sin(t * 1.3) * .02 - sh.turn * .08);
  shipParts.radar.rotation.y = t * 3;
  // Ladung als Blöcke auf dem Deck
  { const cg = st.cargo, show = Math.min(48, cg.length > 48 ? Math.round(cargoFill * 48) : cg.length);
    for (let i = 0; i < show; i++) { const t = cg[Math.floor(i * cg.length / Math.max(show, 1))] || "wasser", L = Math.floor(i / 12), j = i % 12, x = (j % 3 - 1) * 5.9, z = -25 + Math.floor(j / 3) * 5.9;
      tmpM.compose(tmpV.set(x, 14.6 + L * 5.4, z), tmpQ.identity(), tmpS.set(1, 1, 1)); cargoMesh.setMatrixAt(i, tmpM); cargoMesh.setColorAt(i, tmpC.set(ITEMS[t] ? ITEMS[t].col : "#fff")); }
    cargoMesh.count = show; cargoMesh.instanceMatrix.needsUpdate = true; if (cargoMesh.instanceColor) cargoMesh.instanceColor.needsUpdate = true; }
  shipParts.cranes.forEach((c, i) => c.rotation.y = Math.sin(t * .4 + i * 2) * .5);
  bulbs.forEach((b, i) => b.material.color.setHSL(((i * .17 + t * .3) % 1), 1, Math.sin(t * 4 + i) > 0 ? .6 : .35));
  if (flag) { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * .6 - t * 6) * x * .12); } p.needsUpdate = true; flag.rotation.y = Math.PI / 2 + sh.a * 0; }
  // Hubschrauber
  { const hl = st.heli, on = st.acc && st.acc.heli && st.shipCls >= 1; heliMesh.visible = !!on;
    if (on) { const s2 = SHIPS[st.shipCls].scale; heliMesh.scale.setScalar(Math.max(1, s2 * .9));
      if (!hl.out) { heliMesh.position.set(sh.x - Math.sin(sh.a) * 30 * s2, ship.position.y + 13.6 * s2, sh.y + Math.cos(sh.a) * 30 * s2); heliMesh.rotation.set(0, -sh.a, 0); heliMesh.userData.rot.rotation.y += dt * 2; }
      else { heliMesh.position.set(hl.x, 13 * s2 + hl.h + Math.sin(t * 3) * 1.2, hl.y); heliMesh.rotation.set(-.12, -hl.a, 0); heliMesh.userData.rot.rotation.y += dt * 40; heliMesh.userData.tail.rotation.x += dt * 50; } } }
  const blink = Math.sin(t * 5) > 0 ? 2.5 : .3; shipParts.red.material.emissiveIntensity = blink; shipParts.green.material.emissiveIntensity = blink;
  shipParts.body.position.x = sh.shake > 0 ? (Math.random() - .5) * 1.5 : 0;
  // Schornsteinrauch + Kielwasser
  const hx = Math.sin(sh.a), hy = -Math.cos(sh.a);
  { const s2 = ship.scale.x; for (const [fx, fz] of shipParts.funnels) if (Math.random() < .3 + (turbo ? .4 : 0)) { const wx = sh.x + (Math.cos(sh.a) * fx - hx * fz) * s2, wz = sh.y + (Math.sin(sh.a) * fx - hy * fz) * s2; fxSmoke(wx, wz, 40 * s2, -hx * 12 + (Math.random() - .5) * 8, -hy * 12 + 10, (turbo ? 14 : 9) * s2); } }
  wakeT -= dt;
  if (sh.sp > 15 && wakeT <= 0) { wakeT = .045; for (const side of [-1, 1]) { const w = pick(wakes, o => !o.userData.on); if (!w) break; const px = Math.cos(sh.a) * side, py = Math.sin(sh.a) * side; w.userData = { on: true, x: sh.x - hx * 34 + px * 10, y: sh.y - hy * 34 + py * 10, vx: px * 22 * side * side, vy: py * 22, t: 0, life: 1.8, s: 16 + sh.sp * .03, rot: Math.random() * 6 }; w.visible = true; } }
  if (turbo) fxSpray(sh.x + hx * 40, sh.y + hy * 40, sh.a, 3);
  // Eisschollen
  const used = new Set();
  for (let v = 0; v < 10; v++) { iceMeshes[v].userData.dirty = false; }
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], s = blockSlots[i]; if (!s) continue;
    const m = iceMeshes[s.v], gm = goldMeshes[s.v];
    if (!b.alive) { m.setMatrixAt(s.id, ZERO); gm.setMatrixAt(s.id, ZERO); halo.setMatrixAt(i, ZERO); continue; }
    const dmg = 1 - b.hp / b.max, sc = b.r / 36, jit = b.hit > 0 ? (Math.random() - .5) * 2.5 : 0;
    const bob = Math.sin(t * 1.2 + b.x * .05 + b.y * .03) * .8 - dmg * 5;
    tmpQ.setFromEuler(tmpE.set(Math.sin(t + b.x) * .015 + (b.hit > 0 ? (Math.random() - .5) * .06 : 0), b.rot, Math.cos(t * .9 + b.y) * .015));
    tmpM.compose(tmpV.set(b.x + jit, bob, b.y + jit), tmpQ, tmpS.set(sc, 1 - dmg * .25, sc));
    if (b.gold) { gm.setMatrixAt(s.id, tmpM); m.setMatrixAt(s.id, ZERO); } else { m.setMatrixAt(s.id, tmpM); gm.setMatrixAt(s.id, ZERO); }
    const fl = b.hit > 0 ? 1.6 : 1, d2 = 1 - dmg * .45;
    (b.gold ? gm : m).setColorAt(s.id, tmpC.setRGB(fl * d2, fl * (d2 + dmg * .12), fl * (d2 + dmg * .25)));
    tmpM.compose(tmpV.set(b.x, .4, b.y), tmpQ.identity(), tmpS.set(b.r * 2.9, 1, b.r * 2.9)); halo.setMatrixAt(i, tmpM);
    // Tier auf der Scholle
    if (b.animal) { let a = animalModels.get(i); if (!a) { a = makeAnimal(b.animal); animalModels.set(i, a); } a.visible = true; a.position.set(b.x, bob + 9, b.y); a.rotation.y = b.rot + Math.sin(t * .5 + i) * .4; used.add(i); }
  }
  animalModels.forEach((a, i) => { if (!used.has(i)) { zoneRoot.remove(a); animalModels.delete(i); } });
  for (let v = 0; v < 10; v++) { const m = iceMeshes[v], gm = goldMeshes[v]; m.instanceMatrix.needsUpdate = gm.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (gm.instanceColor) gm.instanceColor.needsUpdate = true; }
  halo.instanceMatrix.needsUpdate = true;
  if (bossMesh) { const b = blocks.find(o => o.boss); if (!b || !b.alive) { zoneRoot.remove(bossMesh); bossMesh = null; } else { bossMesh.position.x = 600 + (b.hit > 0 ? (Math.random() - .5) * 3 : 0); bossMesh.position.y = Math.sin(t * .6) * 1.5; } }
  zoneRoot.children.forEach(o => { if (o.userData.pulse !== undefined) o.material.color.setRGB(1, .5 + Math.sin(t * 3 + o.userData.pulse) * .15, .15); });
  // Befreite Tiere schwimmen davon
  const seen = new Set();
  for (const a of animals) { let m = freeAnimals.get(a); if (!m) { m = makeAnimal(a.type); freeAnimals.set(a, m); } seen.add(a); m.position.set(a.x, -2 + Math.sin(t * 6) * .6, a.y); m.rotation.set(0, -a.a, 0); const w = m.userData.wings; if (w) { w[0].rotation.z = Math.sin(t * 14) * .6; w[1].rotation.z = -Math.sin(t * 14) * .6; } }
  freeAnimals.forEach((m, a) => { if (!seen.has(a)) { zoneRoot.remove(m); freeAnimals.delete(a); } });
  // Funde
  let n = 0;
  const putSprite = (pool, i, type, x, y, h, s) => { let sp = pool[i]; if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); sp.renderOrder = 5; scene.add(sp); pool[i] = sp; } if (sp.material.map !== itemTex(type)) { sp.material.map = itemTex(type); sp.material.needsUpdate = true; } sp.visible = true; sp.position.set(x, h, y); sp.scale.set(s, s, 1); };
  for (const it of items) putSprite(itemSprites, n++, it.type, it.x, it.y, 10 + Math.sin(it.t * 3) * 2.5, 28);
  for (let i = n; i < itemSprites.length; i++) itemSprites[i].visible = false;
  n = 0; for (const f of flyers) putSprite(flyerSprites, n++, f.type, f.x, f.y, 14 + f.h, 22);
  for (let i = n; i < flyerSprites.length; i++) flyerSprites[i].visible = false;
  // Förderband & Lagerhaufen
  n = 0; for (let i = 0; i < Math.min(10, storage.length); i++) putSprite(beltSprites, n++, storage[i], 470 + ((t * 40 + i * 25) % 250), 2468, 21, 16);
  for (let i = n; i < beltSprites.length; i++) beltSprites[i].visible = false;
  if (pileMesh) { const n2 = Math.min(160, storage.length);
    for (let i = 0; i < n2; i++) { const t2 = storage[storage.length - 1 - i], L = Math.floor(i / 16), j = i % 16; tmpM.compose(tmpV.set(STORE.x - 62 + (j % 4 - 1.5) * 8.2, 15.2 + L * 7.6, STORE.y - 30 + (Math.floor(j / 4) - 1.5) * 8.2), tmpQ.identity(), tmpS.set(1, 1, 1)); pileMesh.setMatrixAt(i, tmpM); pileMesh.setColorAt(i, tmpC.set(ITEMS[t2] ? ITEMS[t2].col : "#fff")); }
    pileMesh.count = n2; pileMesh.instanceMatrix.needsUpdate = true; if (pileMesh.instanceColor) pileMesh.instanceColor.needsUpdate = true; }
  if (cashMesh) { const n3 = Math.max(0, Math.min(60, Math.floor(Math.log10(st.money + 1) * 7)));
    for (let i = 0; i < n3; i++) { const L = Math.floor(i / 6), j = i % 6; tmpM.compose(tmpV.set(774 + (j % 3) * 11, 12.4 + L * 2.5, 2452 + Math.floor(j / 3) * 6.2), tmpQ.setFromEuler(tmpE.set(0, ((i * 7) % 5 - 2) * .02, 0)), tmpS.set(1, 1, 1)); cashMesh.setMatrixAt(i, tmpM); }
    cashMesh.count = n3; cashMesh.instanceMatrix.needsUpdate = true; }
  // Drohnen
  while (droneMeshes.length < drones.length) droneMeshes.push(makeDrone());
  droneMeshes.forEach((m, i) => { const d = drones[i]; m.visible = !!d; if (!d) return; m.position.set(d.x, 42 + Math.sin(t * 3 + i) * 2, d.y); m.rotation.set(0, -d.a, 0); m.userData.rot.forEach((r, k) => r.rotation.y = t * 40 + k); m.userData.box.visible = d.carry.length > 0; m.userData.lamp.material.emissiveIntensity = Math.sin(t * 8 + i) > 0 ? 3 : .2; });
  // Fabrik-Rauch, Kran
  const ch = stationRoot && stationRoot.userData.chimneys;
  if (ch && storage.length && Math.random() < .25) for (const c of ch) fxSmoke(c.x, c.z, c.y, 6 + Math.random() * 6, -4, 14);
  if (stationRoot && stationRoot.userData.craneArm) stationRoot.userData.craneArm.rotation.y = Math.sin(t * .3) * .5;
  if (dockRoot) dockRoot.children.forEach(o => { if (o.userData.bob !== undefined) o.position.y = 2 + Math.sin(t * 2 + o.userData.bob) * 1.2; });
  // Lava-Funken
  if (zone.lava) { const pos = embers.geometry.attributes.position.array, col = embers.geometry.attributes.color.array;
    for (let k = 0; k < 2; k++) { const i = emberData.findIndex(d => !d.on); if (i < 0) break; const vx = st.deco.filter(d => d.k === "vent"); if (!vx.length) break; const v = vx[Math.floor(Math.random() * vx.length)]; emberData[i] = { on: true, x: v.x + (Math.random() - .5) * v.r, y: 2, z: v.y + (Math.random() - .5) * v.r, vy: 30 + Math.random() * 60, t: 0, life: 1.5 + Math.random() }; }
    emberData.forEach((d, i) => { if (!d.on) return; d.t += dt; d.y += d.vy * dt; d.x += Math.sin(t * 3 + i) * 10 * dt; const k = d.t / d.life; if (k >= 1) { d.on = false; pos[i * 3 + 1] = -9999; return; } pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; col[i * 3] = (1 - k); col[i * 3 + 1] = (1 - k) * .45; col[i * 3 + 2] = 0; });
    embers.geometry.attributes.position.needsUpdate = embers.geometry.attributes.color.needsUpdate = true; }
  stepParticles(dt);
  renderHooks.forEach(f => f(st));
  renderer.render(scene, camera);
}
function stepParticles(dt) {
  for (let i = 0; i < shardData.length; i++) { const d = shardData[i]; if (!d.on) continue; d.t += dt; d.vy -= 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= .985; d.vz *= .985; d.rx += d.vr * dt; d.ry += d.vr * dt;
    if (d.y < -4 || d.t > 3) { d.on = false; shards.setMatrixAt(i, ZERO); if (d.y < 0 && Math.random() < .25) fxRing(d.x, d.z, 3, .5); continue; }
    tmpQ.setFromEuler(tmpE.set(d.rx, d.ry, 0)); tmpM.compose(tmpV.set(d.x, d.y, d.z), tmpQ, tmpS.set(d.s, d.s * 1.3, d.s * .8)); shards.setMatrixAt(i, tmpM); }
  shards.instanceMatrix.needsUpdate = true;
  const pos = spray.geometry.attributes.position.array, col = spray.geometry.attributes.color.array;
  for (let i = 0; i < sprayData.length; i++) { const d = sprayData[i]; if (!d.on) continue; d.t += dt; d.vy -= 320 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const k = d.t / d.life;
    if (k >= 1 || d.y < 0) { d.on = false; pos[i * 3 + 1] = -9999; continue; } pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; const c = (1 - k) * .9; col[i * 3] = c; col[i * 3 + 1] = c; col[i * 3 + 2] = c; }
  spray.geometry.attributes.position.needsUpdate = spray.geometry.attributes.color.needsUpdate = true;
  for (const s of smoke) { const d = s.userData; if (!d.on) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) { d.on = false; s.visible = false; continue; } d.x += d.vx * dt; d.z += d.vz * dt; d.y += 18 * dt; s.position.set(d.x, d.y, d.z); const sz = d.size * (1 + k * 2.5); s.scale.set(sz, sz, 1); s.material.opacity = (1 - k) * .55; }
  for (const r of rings) { const d = r.userData; if (!d.on) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) { d.on = false; r.visible = false; continue; } const s = (d.r + k * 45) * 2; r.position.set(d.x, .8, d.y); r.scale.set(s, 1, s); r.material.opacity = (1 - k) * .8; }
  for (const w of wakes) { const d = w.userData; if (!d.on) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) { d.on = false; w.visible = false; continue; } d.x += d.vx * dt; d.y += d.vy * dt; const s = d.s * (1 + k * 2.2); w.position.set(d.x, .7, d.y); w.rotation.y = d.rot; w.scale.set(s, 1, s); w.material.opacity = (1 - k) * .75; }
}

// Bildschirmposition eines Weltpunkts (für Texte und Pfeile auf der 2D-Ebene)
export function project(x, y, h = 0) { tmpV.set(x, h, y).project(camera); return { x: (tmpV.x * .5 + .5) * W, y: (-tmpV.y * .5 + .5) * H, vis: tmpV.z < 1 }; }
export function info() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; }
