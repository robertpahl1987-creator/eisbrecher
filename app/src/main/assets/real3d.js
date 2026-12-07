// ================== Waldbaron – realistische Modelle aus dem Grafikpaket ==================
// Bäume aus echten Rinden- und Blatt-Scans, Forstarbeiter mit Skelett-Animation, Fuchs, Störche,
// Farne, Sträucher, Felsen und Requisiten auf dem Holzplatz.
import * as THREE from "./three.module.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { clone as skClone } from "./lib/SkeletonUtils.js";
import { PAK, pbr } from "./pak.js";
const WW = 1200, FOREST_Y = 1660, WH = 2060; // alte Kartenmaße (nur für Vögel/Unterholz)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- Hilfen für Blatt-Karten ----------
function cards() { return { p: [], n: [], u: [], i: [] }; }
function quad(G, o, ax, ay, uv, nf) { // o = Mitte der linken Kante, ax = Länge, ay = halbe Breite
  const b = G.p.length / 3, pts = [o.clone().sub(ay), o.clone().add(ay), o.clone().add(ax).add(ay), o.clone().add(ax).sub(ay)], [u0, v0, u1, v1] = uv;
  const uvs = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
  pts.forEach((q, k) => { G.p.push(q.x, q.y, q.z); const nn = nf(q); G.n.push(nn.x, nn.y, nn.z); G.u.push(...uvs[k]); });
  G.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
function toGeo(G) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(G.u, 2)); g.setIndex(G.i); return g; }
function trunkGeo(r0, r1, h, bend, R, seg = 12) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 8, true).translate(0, h / 2, 0), p = g.attributes.position, ph = R() * 6;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y / h; p.setX(i, p.getX(i) * (1 + Math.max(0, .35 - k) ** 2 * 3) + Math.sin(k * 3 + ph) * bend * k); p.setZ(i, p.getZ(i) * (1 + Math.max(0, .35 - k) ** 2 * 3) + Math.cos(k * 2.3 + ph) * bend * k * .6); }
  g.computeVertexNormals(); return g;
}
function branchGeo(a, b, r) { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r * .45, r, L, 7, 1, true).translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g.translate(a.x, a.y, a.z); }

// Nadelbaum: Astquirle aus Nadelzweig-Karten
function conifer(o, R) {
  const G = cards(), { h, r, c0, whorls, per, l0, l1, droop } = o, cy = (c0 + h) / 2;
  const nf = q => V(q.x, 0, q.z).normalize().multiplyScalar(.75).add(V(0, .65 + (q.y - cy) / h * .3, 0)).normalize();
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1), y = c0 + t * (h * 1.02 - c0), L = l0 + (l1 - l0) * Math.pow(t, .85);
    for (let k = 0; k < per; k++) {
      const a = k / per * 6.283 + w * 1.3 + (R() - .5) * .6, d = V(Math.cos(a), -droop * (1 - t * .6) + (R() - .5) * .1, Math.sin(a)).normalize(), side = V(-Math.sin(a), 0, Math.cos(a));
      const org = V(Math.cos(a) * r * .25, y + (R() - .5) * 2, Math.sin(a) * r * .25), hw = L * .3;
      quad(G, org, d.clone().multiplyScalar(L), side.clone().multiplyScalar(hw), [0, .2, 1, .8], nf);
      quad(G, org, d.clone().multiplyScalar(L * .9), side.clone().multiplyScalar(.45).add(V(0, .9, 0)).normalize().multiplyScalar(hw * .7), [0, .2, 1, .8], nf);
    }
  }
  for (let k = 0; k < 3; k++) { const a = k * 2.09, side = V(Math.cos(a), 0, Math.sin(a)); quad(G, V(0, h * .97, 0), V(0, l1 * 2.2, 0), side.multiplyScalar(l1 * .55), [0, .2, 1, .8], () => UP); }
  return toGeo(G);
}
// Laubbaum: Blattbüschel-Karten in einer Kronen-Hülle
function broad(o, R) {
  const G = cards(), { cx, cy, rx, ry, n, size, flat } = o, c = V(0, cy, 0);
  const nf = q => q.clone().sub(c).normalize().multiplyScalar(.8).add(V(0, .55, 0)).normalize();
  for (let i = 0; i < n; i++) {
    const u = R() * 6.283, v = Math.acos(2 * R() - 1), rr = Math.pow(R(), .4);
    const p = V(Math.sin(v) * Math.cos(u) * rx * rr, Math.cos(v) * ry * rr * (flat ? .6 : 1), Math.sin(v) * Math.sin(u) * rx * rr).add(c);
    const d = p.clone().sub(c).add(V(0, ry * .8, 0)).normalize(), e1 = V(R() - .5, R() - .5, R() - .5).cross(d).normalize(), e2 = d.clone().cross(e1).normalize();
    const s = size * (.75 + R() * .5);
    quad(G, p.clone().sub(e1.clone().multiplyScalar(s / 2)), e1.clone().multiplyScalar(s), e2.clone().multiplyScalar(s / 2), [0, 0, 1, 1], nf);
    quad(G, p.clone().sub(e1.clone().multiplyScalar(s / 2)), e1.clone().multiplyScalar(s), d.clone().multiplyScalar(s * .42), [0, 0, 1, 1], nf);
  }
  return toGeo(G);
}
const FOL_MAT = {};
// Laub: Normalen nicht für die Rückseite umdrehen (Karten wirken sonst schwarz) + etwas Durchleuchtung
export function foliageShader(m) {
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""))
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.12;"); };
  m.customProgramCacheKey = () => "laub"; return m;
}
function folMat(name) {
  if (FOL_MAT[name]) return FOL_MAT[name];
  const m = new THREE.MeshStandardMaterial({ map: PAK.fol[name], alphaTest: .45, side: THREE.DoubleSide, roughness: .78, metalness: 0 });
  foliageShader(m); return FOL_MAT[name] = m;
}
const BARK = { kiefer: "pine_bark", eiche: "jolcham_oak_bark_01", fichte: "bark_brown_02", mammut: "chinese_cedar_bark", tropen: "bark_platanus" };
// Liefert trunkGeo, crownGeo, Materialien – alles in echten Spieleinheiten (Skalierung 1)
export function realTree(style, birchBark) {
  if (!PAK.ok || style === "kristall") return null;
  const R = rng(style.length * 977);
  const D = {
    kiefer: { trunk: [2.2, 44], bend: 1.2, fol: "needles", con: { h: 48, r: 2.2, c0: 27, whorls: 7, per: 6, l0: 12, l1: 4, droop: .15 } },
    fichte: { trunk: [2, 36], bend: .4, fol: "needles_snow", con: { h: 40, r: 2, c0: 4, whorls: 11, per: 7, l0: 13, l1: 2.5, droop: .45 } },
    mammut: { trunk: [6, 84], bend: 1.5, fol: "needles", con: { h: 90, r: 6, c0: 46, whorls: 9, per: 7, l0: 15, l1: 4, droop: .3 } },
    birke:  { trunk: [1.5, 36], bend: 1.6, fol: "leaves_small", br: { cx: 0, cy: 31, rx: 8.5, ry: 11, n: 30, size: 8.5 } },
    eiche:  { trunk: [3.2, 24], bend: 1, fol: "leaves_autumn", br: { cx: 0, cy: 27, rx: 15, ry: 10, n: 40, size: 12 } },
    tropen: { trunk: [2.4, 48], bend: 2, fol: "fronds", br: { cx: 0, cy: 49, rx: 16, ry: 6, n: 30, size: 14, flat: true } }
  }[style];
  if (!D || !PAK.fol[D.fol]) return null;
  const [r, h] = D.trunk, parts = [trunkGeo(r, r * .32, h, D.bend, R)];
  if (D.br) { const b = D.br; for (let k = 0; k < 5; k++) { const a = k * 1.26 + R(); parts.push(branchGeo(V(0, h * (.55 + R() * .2), 0), V(Math.cos(a) * b.rx * .7, b.cy + (R() - .3) * b.ry * .6, Math.sin(a) * b.rx * .7), r * .45)); } }
  else for (let k = 0; k < 6; k++) { const a = k * 1.05 + R(), y = 6 + R() * (D.con.c0 - 6); if (y < D.con.c0 - 2) parts.push(branchGeo(V(0, y, 0), V(Math.cos(a) * 4, y + 2, Math.sin(a) * 4), .35)); }
  const tg = mergeGeometries(parts.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); return g; }));
  const crown = D.con ? conifer(D.con, R) : broad(D.br, R);
  const bm = style === "birke" ? birchBark : pbr(BARK[style], 1, style === "mammut" ? 6 : 3);
  return { trunk: D.trunk, trunkGeo: tg, trunkMat: bm, crownGeo: crown, crownMat: folMat(D.fol), barkName: BARK[style] };
}

// ---------- Boden & Himmel ----------
const GROUND = { kiefer: "forest_leaves_04", birke: "forest_leaves_02", eiche: "leaves_forest_ground", fichte: "snow_02", mammut: "mud_forest", tropen: "brown_mud_leaves_01", kristall: "forest_ground_04" };
const HDRI = { kiefer: "misty_pines", birke: "birchwood", eiche: "autumn_forest_01", fichte: "horn-koppe_snow", mammut: "forest_grove", tropen: "mossy_forest", kristall: "kloofendal_misty_morning" };
export function groundMats(style) {
  if (!PAK.ok) return null;
  const tile = 42;
  return {
    outer: pbr(style === "fichte" ? "snow_02" : "leafy_grass", 5000 / tile, 5000 / tile, { color: style === "fichte" ? 0xffffff : 0x8fa868 }),
    forest: pbr(GROUND[style], (WW + 200) / tile, (FOREST_Y + 100) / tile, { transparent: true, depthWrite: false }),
    path: pbr(style === "fichte" ? "snow_02" : "dirt_floor", 1, FOREST_Y / 46),
    base: pbr("forest_ground_04", 1300 / 40, 420 / 40, { color: 0xb8a890 }),
    road: pbr("gravel_road", 600 / 40, 1)
  };
}
// weicher Rand für die Waldboden-Fläche
export function edgeAlpha() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = Math.min(x, N - 1 - x, y) / 18, v = Math.max(0, Math.min(1, e)) * 255, i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c);
}
const envCache = {};
export function envFor(style, pmrem) {
  const n = HDRI[style]; if (!PAK.hdri[n]) return null;
  return envCache[n] || (envCache[n] = pmrem.fromEquirectangular(PAK.hdri[n]).texture);
}

// ---------- Forstarbeiter (Skelett-Animation) ----------
let femClips = null;
export function makeWorker(outfitId, kind) {
  const fem = kind === "frau" && PAK.char.michelle, src = fem ? PAK.char.michelle : PAK.char.soldier, anim = PAK.char.soldier; if (!src || !anim) return null;
  const root = new THREE.Group(), model = skClone(src.scene); model.scale.setScalar(12); root.add(model);
  const mat = new THREE.MeshStandardMaterial({ map: PAK.outfits[outfitId] || null, roughness: .75, metalness: .05 });
  if (fem) { model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    if (!femClips) femClips = anim.animations.map(c => { const k = c.clone(); k.tracks = k.tracks.filter(t => !t.name.endsWith(".position")); return k; });
    const mixer = new THREE.AnimationMixer(model), acts = {}; for (const c of femClips) acts[c.name.toLowerCase()] = mixer.clipAction(c);
    ["idle", "walk", "run"].forEach(k => { if (acts[k]) { acts[k].play(); acts[k].setEffectiveWeight(k === "idle" ? 1 : 0); } });
    const bones = {}; model.traverse(o => { if (o.isBone) bones[o.name.replace("mixamorig", "").replace(":", "")] = o; });
    const holder = new THREE.Group(); if (bones.RightHand) { bones.RightHand.add(holder); holder.scale.setScalar(1 / 12); }
    root.userData = { model, mixer, acts, bones, mats: [], w: { idle: 1, walk: 0, run: 0 }, holder, fem: true }; return root; }
  model.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const nm = o.material && o.material.normalMap; o.material = mat.clone(); o.material.normalMap = nm; if (/visor/i.test(o.name)) { o.material.userData.visor = true; o.material.map = null; o.material.color.set(0x263238); o.material.roughness = .15; o.material.metalness = .6; } } });
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const c of src.animations) acts[c.name.toLowerCase()] = mixer.clipAction(c);
  ["idle", "walk", "run"].forEach(k => { if (acts[k]) { acts[k].play(); acts[k].setEffectiveWeight(k === "idle" ? 1 : 0); } });
  const bones = {}; model.traverse(o => { if (o.isBone) bones[o.name.replace("mixamorig", "")] = o; });
  root.userData = { model, mixer, acts, bones, mats: [], w: { idle: 1, walk: 0, run: 0 } };
  model.traverse(o => { if (o.material) root.userData.mats.push(o.material); });
  // Werkzeughalter in der rechten Hand (Größe im Spielmaßstab)
  const hand = bones.RightHand, holder = new THREE.Group(); if (hand) { hand.add(holder); holder.scale.setScalar(1 / 12 / .01); holder.rotation.set(0, 0, 0); }
  root.userData.holder = holder;
  return root;
}
// Umriss, der nur sichtbar ist, wenn die Figur hinter Bäumen steht
export function addSilhouette(w) {
  const gm = new THREE.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: .5, depthFunc: THREE.GreaterDepth, depthWrite: false }), list = [];
  w.userData.model.traverse(o => { if (o.isSkinnedMesh) list.push(o); });
  for (const o of list) { const g = new THREE.SkinnedMesh(o.geometry, gm); g.bind(o.skeleton, o.bindMatrix); g.frustumCulled = false; g.renderOrder = 30; o.parent.add(g); (w.userData.sil = w.userData.sil || []).push(g); }
}
export function setWorkerOutfit(w, id) { const t = PAK.outfits[id]; if (!t || w.userData.fem) return; for (const m of w.userData.mats) if (!m.userData.visor) { m.map = t; m.needsUpdate = true; } }
// Bewegung: sp = Tempo, chop = Hacken/Sägen (0/1), saw = Motorsäge, sit = im Fahrzeug
export function animWorker(w, dt, t, sp, chop, saw, sit) {
  const u = w.userData, tgt = { idle: sp < 5 || sit ? 1 : 0, walk: !sit && sp >= 5 && sp < 75 ? 1 : 0, run: !sit && sp >= 75 ? 1 : 0 };
  for (const k in tgt) { u.w[k] += (tgt[k] - u.w[k]) * Math.min(1, dt * 8); if (u.acts[k]) u.acts[k].setEffectiveWeight(u.w[k]); }
  if (u.acts.walk) u.acts.walk.timeScale = Math.max(.6, sp / 45); if (u.acts.run) u.acts.run.timeScale = Math.max(.7, sp / 110);
  u.mixer.update(dt);
  const B = u.bones;
  if (chop && B.RightArm && B.Spine1) { // Arme hoch und kräftig zuschlagen bzw. Säge halten
    if (saw) { const j = Math.sin(t * 40) * .03; B.RightArm.rotation.x += 1.2 + j; B.RightForeArm.rotation.x += .5; B.LeftArm.rotation.x += -1.1 - j; B.LeftForeArm.rotation.x += -.6; B.Spine1.rotation.x += .3; }
    else { const ph = (t * 1.7) % 1, k = ph < .7 ? ph / .7 : 1 - (ph - .7) / .3, e = k * k * (3 - 2 * k); // langsam ausholen, schnell zuschlagen
      B.Spine1.rotation.x += .45 - e * .55; B.Spine.rotation.x += .15 - e * .2; B.RightArm.rotation.x += .7 + e * 1.9; B.RightForeArm.rotation.x += .2 + e * .6; B.LeftArm.rotation.x += -.6 - e * 1.7; B.LeftForeArm.rotation.x += -.4 - e * .5; }
  }
  if (sit && B.LeftUpLeg) { B.LeftUpLeg.rotation.x += -1.4; B.RightUpLeg.rotation.x += -1.4; B.LeftLeg.rotation.x += 1.4; B.RightLeg.rotation.x += 1.4; }
}

// ---------- Werkzeug-Modelle ----------
export function axeModel() {
  const a = PAK.props.wooden_axe_03; if (!a) return null; const g = a.clone(true); g.scale.setScalar(15); g.position.y = -1.2;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

// ---------- Tiere ----------
export function makeFox() {
  const src = PAK.char.fox; if (!src) return null;
  const root = new THREE.Group(), m = skClone(src.scene); m.scale.setScalar(.075); m.rotation.y = Math.PI; root.add(m);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(m), acts = {}; for (const c of src.animations) acts[c.name.toLowerCase()] = mixer.clipAction(c);
  root.userData = { mixer, acts, cur: null, legs: [] }; return root;
}
export function animFox(f, dt, sp) {
  const u = f.userData, want = sp > 40 ? "run" : sp > 2 ? "walk" : "survey";
  if (u.cur !== want && u.acts[want]) { const nx = u.acts[want]; nx.reset().play(); if (u.cur) u.acts[u.cur].crossFadeTo(nx, .3, false); u.cur = want; }
  u.mixer.update(dt);
}
export function makeBirds(scene, n = 5) {
  const src = PAK.char.stork; if (!src) return null; const birds = [];
  for (let i = 0; i < n; i++) {
    const m = src.scene.clone(true); m.scale.setScalar(.1); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); o.material.color.set(0xffffff); } });
    const mixer = new THREE.AnimationMixer(m); mixer.clipAction(src.animations[0]).setDuration(1.2 + Math.random() * .4).play(); mixer.update(Math.random() * 2);
    scene.add(m); birds.push({ m, mixer, r: 260 + Math.random() * 260, cx: WW / 2 + (Math.random() - .5) * 300, cy: FOREST_Y * .45 + (Math.random() - .5) * 400, h: 150 + Math.random() * 90, sp: .1 + Math.random() * .06, ph: Math.random() * 6.28, dir: Math.random() < .5 ? 1 : -1 });
  }
  return birds;
}
export function stepBirds(birds, dt, t) {
  for (const b of birds) { const a = b.ph + t * b.sp * b.dir, x = b.cx + Math.cos(a) * b.r, z = b.cy + Math.sin(a) * b.r * .7; b.m.position.set(x, b.h + Math.sin(t * .7 + b.ph) * 10, z); b.m.rotation.y = -a * 1 - (b.dir > 0 ? 0 : Math.PI); b.m.rotation.z = Math.sin(t + b.ph) * .1; b.mixer.update(dt); }
}

// ---------- Instanzierte Requisiten (Farne, Sträucher, Felsen …) ----------
const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
// mats: Liste von Matrix4 für die Platzierung, sub: optional Teilnetz-Index (z. B. ein einzelner Fels aus einem Set)
export function instProp(id, mats, opt = {}) {
  const src = PAK.props[id]; if (!src || !mats.length) return null;
  const g = new THREE.Group(); src.updateMatrixWorld(true); const meshes = []; src.traverse(o => { if (o.isMesh) meshes.push(o); });
  const use = opt.sub !== undefined ? meshes.filter((_, k) => opt.sub.includes(k)) : meshes;
  for (const ms of use) {
    const im = new THREE.InstancedMesh(ms.geometry, ms.material, mats.length);
    mats.forEach((M, k) => { tmpM2.multiplyMatrices(M, ms.matrixWorld); if (opt.center) { /* Teilnetz um Ursprung */ } im.setMatrixAt(k, tmpM2); });
    im.userData.keep = true; im.castShadow = !!opt.shadow; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
  }
  return g;
}
export const place = (x, z, s, ry = 0, y = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)).clone(), V(s, s, s));
// Ein einzelnes Teilnetz zentriert auf den Ursprung (für Felsen aus einem Set)
export function subCentered(id, k) {
  const src = PAK.props[id]; if (!src) return null; src.updateMatrixWorld(true); const ms = []; src.traverse(o => { if (o.isMesh) ms.push(o); });
  const m = ms[k % ms.length]; const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(V()); geo.translate(-c.x, -geo.boundingBox.min.y, -c.z); return new THREE.Mesh(geo, m.material);
}
export function scatterForest(style, trees, quality) {
  const root = new THREE.Group(); if (!PAK.ok) return root;
  const R = rng(style.length * 131 + 7), dens = quality === "mittel" ? .45 : quality === "hoch" ? .75 : 1;
  const free = (x, y, d) => Math.abs(x - 600) > 32 && y < FOREST_Y - 10 && !trees.some(t => Math.abs(t.x - x) < d && Math.abs(t.y - y) < d);
  const pts = (n, d) => { const out = []; for (let k = 0; k < n * 6 && out.length < n; k++) { const x = 20 + R() * (WW - 40), y = 20 + R() * (FOREST_Y - 40); if (free(x, y, d)) out.push([x, y]); } return out; };
  const cfg = { kiefer: { fern: 70, shrub: 30, rock: 10, dead: 2, br: 18, stump: 5 }, birke: { fern: 60, shrub: 40, rock: 6, dead: 2, br: 14, stump: 4 },
    eiche: { fern: 30, shrub: 40, rock: 8, dead: 3, br: 22, stump: 5 }, fichte: { fern: 0, shrub: 8, rock: 16, dead: 2, br: 10, stump: 4 },
    mammut: { fern: 110, shrub: 30, rock: 10, dead: 3, br: 18, stump: 6 }, tropen: { fern: 150, shrub: 50, rock: 6, dead: 2, br: 10, stump: 3 }, kristall: { fern: 30, shrub: 10, rock: 22, dead: 1, br: 6, stump: 3 } }[style];
  const add = g => g && root.add(g), n = k => Math.round(k * dens);
  add(instProp("fern_02", pts(n(cfg.fern), 5).map(([x, y]) => place(x, y, 9 + R() * 5, R() * 6.28)), { shadow: false }));
  add(instProp("shrub_03", pts(n(cfg.shrub), 5).map(([x, y]) => place(x, y, 18 + R() * 10, R() * 6.28)), { shadow: false }));
  add(instProp("shrub_04", pts(n(cfg.shrub * .4), 6).map(([x, y]) => place(x, y, 14 + R() * 6, R() * 6.28)), { shadow: false }));
  add(instProp("dry_branches_medium_01", pts(n(cfg.br), 6).map(([x, y]) => place(x, y, 10 + R() * 4, R() * 6.28)), { shadow: true }));
  add(instProp("tree_stump_01", pts(cfg.stump, 9).map(([x, y]) => place(x, y, 8 + R() * 3, R() * 6.28)), { shadow: true }));
  add(instProp("dead_tree_trunk", pts(cfg.dead, 18).map(([x, y]) => place(x, y, 10, R() * 6.28, 1)), { shadow: true }));
  // Felsen: einzelne Steine aus den Moos-Fels-Sets
  for (let k = 0; k < n(cfg.rock); k++) { const p = pts(1, 10)[0]; if (!p) break; const m = subCentered(k % 2 ? "rock_moss_set_01" : "rock_moss_set_02", k); if (!m) break; m.position.set(p[0], -.6, p[1]); m.rotation.y = R() * 6.28; m.scale.setScalar(5 + R() * 5); m.castShadow = m.receiveShadow = true; if (style === "kristall") { m.material = m.material.clone(); m.material.color.set(0xb39ddb); } root.add(m); }
  if (style === "fichte" || style === "kristall") root.traverse(o => { if (o.isMesh && o.material && o.material.map && !o.material._tinted) { o.material = o.material.clone(); o.material._tinted = true; o.material.color.set(style === "fichte" ? 0xdfe8ef : 0xc5b3ff); } });
  return root;
}
// Requisiten rund ums Sägewerk
export function baseProps() {
  const g = new THREE.Group(); if (!PAK.ok) return g;
  const one = (id, x, z, s, ry = 0, y = 0, rx = 0, rz = 0) => { const o = instProp(id, [place(x, z, s, ry, y, rx, rz)], { shadow: true }); if (o) g.add(o); };
  for (const [x, z] of [[562, 1700], [638, 1700], [470, 1748], [730, 1748]]) one("street_lamp_02", x, z, 13, x < 600 ? Math.PI / 2 : -Math.PI / 2);
  one("wooden_barrels_01", 680, 1905, 11, .4); one("barrel_03", 694, 1888, 11, 1.2); one("wine_barrel_01", 520, 1898, 10, 0, 0, Math.PI / 2, 0);
  one("wooden_crate_01", 455, 1772, 12, .2); one("wooden_crate_01", 452, 1790, 12, 1.8); one("wooden_lantern_01", 455, 1772, 12, 0, 4.5);
  one("wooden_picnic_table", 300, 1752, 11, .3); one("stone_fire_pit", 330, 1720, 11); one("wooden_ladder", 664, 1830, 12, -Math.PI / 2, 0, 0, -.25);
  one("hand_truck", 478, 1832, 11, 2.4); one("wooden_bucket_01", 700, 1722, 11); one("wooden_bucket_01", 708, 1730, 11, 1);
  one("tree_stump_02", 60, 1720, 10, .5); one("tree_stump_02", 1150, 1705, 10, 2.1); one("tree_stump_01", 250, 2030, 9, 1);
  const ax = axeModel(); if (ax) { ax.position.set(62, 4.6, 1720); ax.rotation.set(.35, .4, .1); g.add(ax); }
  one("handsaw_wood", 300, 1752, 11, .9, 7.6, 0, Math.PI / 2);
  return g;
}
