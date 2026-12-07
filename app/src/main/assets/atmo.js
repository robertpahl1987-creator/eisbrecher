// ================== Waldbaron – Licht & Wetter ==================
// Wolkenschatten, Morgennebel, Sonnenstrahlen durchs Laub, nasser Boden mit Pfützen, Schneefall.
import * as THREE from "./three.module.js";

let root, clouds, mist = [], beams = [], snow, puddles, wetMats = [], wet = 0;
const blobTex = (n, soft, seed = 1) => {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) { const x = r() * 512, y = r() * 512, rad = 40 + r() * soft;
    for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const beamTex = () => {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d");
  const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(.5, "rgba(255,255,255,1)"); h.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = h; g.fillRect(0, 0, 64, 256); g.globalCompositeOperation = "destination-in";
  const v = g.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(.25, "rgba(0,0,0,1)"); v.addColorStop(1, "rgba(0,0,0,.15)"); g.fillStyle = v; g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
};

export function initAtmo(scene, quality) {
  root = new THREE.Group(); scene.add(root);
  // Wolkenschatten: dunkle, weiche Flecken ziehen über den Boden
  const ct = blobTex(26, 120, 7); ct.repeat.set(3, 3);
  clouds = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b1a10, alphaMap: ct, transparent: true, opacity: .32, depthWrite: false }));
  clouds.position.y = .8; clouds.renderOrder = 2; root.add(clouds);
  // Bodennebel
  const mt = blobTex(18, 140, 3);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xeef3f6, alphaMap: mt, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.userData = { ox: (Math.random() - .5) * 700, oz: (Math.random() - .5) * 700, h: 4 + Math.random() * 10, sp: 4 + Math.random() * 6, ph: Math.random() * 6 }; m.renderOrder = 3; mist.push(m); root.add(m);
  }
  // Sonnenstrahlen
  const bt = beamTex();
  for (let i = 0; i < (quality === "mittel" ? 4 : 8); i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(18 + Math.random() * 16, 260), new THREE.MeshBasicMaterial({ color: 0xfff1c9, map: bt, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.geometry.translate(0, 130, 0); m.userData = { ox: (Math.random() - .5) * 600, oz: (Math.random() - .5) * 600, ph: Math.random() * 6 }; beams.push(m); root.add(m);
  }
  // Schnee
  const N = quality === "mittel" ? 900 : 2000, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 900; pos[i * 3 + 1] = Math.random() * 260; pos[i * 3 + 2] = (Math.random() - .5) * 900; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const sc = document.createElement("canvas"); sc.width = sc.height = 32; const g = sc.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  snow = new THREE.Points(sg, new THREE.PointsMaterial({ size: 3.2, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, color: 0xffffff })); snow.visible = false; snow.frustumCulled = false; root.add(snow);
  // Pfützen (erscheinen bei Regen)
  const pg = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  puddles = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0x3a4650, roughness: .04, metalness: .85, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.8 }), 40);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  for (let i = 0; i < 40; i++) { const onPath = i < 22, x = onPath ? 600 + (Math.random() - .5) * 34 : 80 + Math.random() * 1040, z = onPath ? 200 + Math.random() * 1500 : 1700 + Math.random() * 320, s = 5 + Math.random() * 9; M.compose(new THREE.Vector3(x, .45, z), Q, new THREE.Vector3(s, 1, s * (.5 + Math.random() * .5))); puddles.setMatrixAt(i, M); }
  puddles.renderOrder = 1; puddles.frustumCulled = false; root.add(puddles);
}
// Böden, die bei Regen nass glänzen und dunkler werden
export function setWetMaterials(list) { wetMats = list.filter(Boolean).map(m => ({ m, r: m.roughness, c: m.color.clone() })); }

export function updateAtmo(o) {
  if (!root) return;
  const { t, dt, night, dusk, rain, camT, sunPos, zone } = o, day = 1 - night;
  // Nässe baut sich langsam auf und trocknet langsam ab
  wet += ((rain ? 1 : 0) - wet) * Math.min(1, dt * (rain ? .25 : .06));
  for (const w of wetMats) { w.m.roughness = w.r * (1 - wet * .6); w.m.color.copy(w.c).multiplyScalar(1 - wet * .28); }
  puddles.material.opacity = wet * .9;
  // Wolken ziehen mit dem Wind
  clouds.position.x = camT.x; clouds.position.z = camT.z;
  const ct = clouds.material.alphaMap; ct.offset.set(t * .004 + camT.x / 1066, t * .0025 + camT.z / 1066);
  clouds.material.opacity = (zone.night ? .15 : .4) * day * (rain ? .4 : 1);
  // Bodennebel: morgens, abends und bei Regen
  const morning = Math.max(dusk, rain ? .55 : 0, zone.style === "tropen" ? .35 : 0, zone.style === "fichte" ? .25 : 0);
  for (const m of mist) { const u = m.userData; m.position.set(camT.x + u.ox + Math.sin(t * .05 + u.ph) * 40 + t * u.sp % 200 - 100, u.h, camT.z + u.oz + Math.cos(t * .04 + u.ph) * 40); m.material.opacity = morning * .38 * (.7 + .3 * Math.sin(t * .2 + u.ph)); m.visible = m.material.opacity > .01; }
  // Sonnenstrahlen fallen schräg durchs Kronendach
  const sunDir = tmpV.copy(sunPos).sub(camT).normalize(), bo = day * (1 - (rain ? 1 : 0)) * (zone.night ? .25 : 1) * (.55 + dusk * .9);
  for (const b of beams) { const u = b.userData; b.position.set(camT.x + u.ox, 0, camT.z + u.oz); b.quaternion.setFromUnitVectors(UP, sunDir); b.rotateY(Math.sin(u.ph) * .5); b.material.opacity = bo * (.07 + .05 * Math.sin(t * .3 + u.ph)) * (b.position.z < 1660 ? 1 : 0); b.visible = b.material.opacity > .005; }
  // Schneefall im Bergwald
  snow.visible = zone.style === "fichte" || (zone.snow && !rain);
  if (snow.visible) { const p = snow.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * (14 + (i % 7) * 2); p[i] += Math.sin(t + i) * dt * 4; if (p[i + 1] < 0) p[i + 1] += 260; } snow.geometry.attributes.position.needsUpdate = true; snow.position.set(camT.x, 0, camT.z); }
}
const tmpV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
