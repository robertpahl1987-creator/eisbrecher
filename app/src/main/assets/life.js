// ================== Waldbaron – Leben in der Welt ==================
// Wildpferde, Füchse, Vogelschwärme, Pferdekarren, spielende Kinder, Straßen und Trampelpfade.
import * as THREE from "./three.module.js";
import { clone as skClone } from "./lib/SkeletonUtils.js";
import { PAK } from "./pak.js";
import { N, T, WORLD } from "./data.js";
import { makeWorker, animWorker, makeFox, animFox } from "./real3d.js";
import { M } from "./bldreal.js";

let scene, H, isLand, animals = [], birds = [], carts = new Map(), kids = [], roadMesh, pathMesh;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1), tmpV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function initLife(sc, heightAt, landFn) {
  scene = sc; H = heightAt; isLand = landFn;
  // Wildpferde in kleinen Herden, Füchse im Wald
  const horse = PAK.char.horse;
  for (let h = 0; h < 2; h++) { const cx = h ? WORLD * .72 : WORLD * .25, cz = h ? WORLD * .62 : WORLD * .3;
    for (let i = 0; i < 4; i++) { const a = makeHorse(); if (!a) break; animals.push({ ...a, kind: "pferd", x: cx + (Math.random() - .5) * 120, z: cz + (Math.random() - .5) * 120, hx: cx, hz: cz, a: Math.random() * 6, sp: 0, t: Math.random() * 8 }); } }
  for (let i = 0; i < 5; i++) { const m = makeFox(); if (!m) break; scene.add(m); m.scale.setScalar(.7); animals.push({ m, kind: "fuchs", x: Math.random() * WORLD, z: Math.random() * WORLD, hx: 0, hz: 0, a: 0, sp: 0, t: Math.random() * 6 }); }
  // Vogelschwarm
  const st = PAK.char.stork; if (st) for (let i = 0; i < 9; i++) { const m = st.scene.clone(true); m.scale.setScalar(.07); m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(0xffffff); } }); const mx = new THREE.AnimationMixer(m); mx.clipAction(st.animations[0]).setDuration(1 + Math.random() * .3).play(); mx.update(Math.random()); scene.add(m); birds.push({ m, mx, ox: (Math.random() - .5) * 90, oz: (Math.random() - .5) * 90, oh: Math.random() * 20 }); }
  // Straßen und Pfade
  const rm = M("cobblestone_floor_04", 0xffffff), pm = new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 1, transparent: true, opacity: .55, depthWrite: false, map: PAK.tex.dirt_floor && PAK.tex.dirt_floor.map });
  roadMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2), rm, N * N); roadMesh.count = 0; roadMesh.receiveShadow = true; roadMesh.frustumCulled = false; scene.add(roadMesh);
  pathMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(T * .55, 12).rotateX(-Math.PI / 2), pm, N * N); pathMesh.count = 0; pathMesh.frustumCulled = false; pathMesh.renderOrder = 1; scene.add(pathMesh);
}
function makeHorse() {
  const src = PAK.char.horse; if (!src) return null; const m = src.scene.clone(true); m.scale.setScalar(.055);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); o.material.color.setHSL(.07, .45, .22 + Math.random() * .2); } });
  const g = new THREE.Group(); g.add(m); scene.add(g); const mx = new THREE.AnimationMixer(m); const act = mx.clipAction(src.animations[0]); act.play(); return { m: g, mx, act };
}
// roads: Uint8Array N*N (1 = Straße), wear: Float32Array (Trampelpfade)
export function drawRoads(roads, wear) {
  let r = 0, p = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, wx = (x + .5) * T, wz = (y + .5) * T;
    if (roads[i]) { tmpM.compose(tmpV.set(wx, H(wx, wz) + .35, wz), tmpQ.identity(), tmpS.set(1, 1, 1)); roadMesh.setMatrixAt(r++, tmpM); }
    else if (wear[i] > 25) { const s = Math.min(1, wear[i] / 120); tmpM.compose(tmpV.set(wx, H(wx, wz) + .3, wz), tmpQ.setFromAxisAngle(UP, i), tmpS.set(s, 1, s)); pathMesh.setMatrixAt(p++, tmpM); } }
  roadMesh.count = r; pathMesh.count = p; roadMesh.instanceMatrix.needsUpdate = pathMesh.instanceMatrix.needsUpdate = true;
}
// Pferdekarren: list [{id,x,z,a,sp,load}]
export function syncCarts(list, dt) {
  const seen = new Set();
  for (const c of list) { let e = carts.get(c.id);
    if (!e) { const h = makeHorse(); if (!h) continue; const cart = new THREE.Group(); h.m.add(cart); cart.position.set(0, 0, 16);
      const wd = M("weathered_planks", 0xb08a60); const bed = new THREE.Mesh(new THREE.BoxGeometry(11, 2, 14), wd); bed.position.y = 5.5; cart.add(bed);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1, 14).rotateZ(Math.PI / 2), M("rough_wood", 0x5a3a24)); w.position.set(s * 6.2, 3.4, 0); cart.add(w); const sd = new THREE.Mesh(new THREE.BoxGeometry(.8, 3, 14), wd); sd.position.set(s * 5.3, 8, 0); cart.add(sd); }
      for (const s of [-1, 1]) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 16, 5).rotateX(Math.PI / 2 - .15), M("rough_wood", 0x5a3a24)); sh.position.set(s * 3.5, 6, -9); cart.add(sh); }
      const load = new THREE.Group(); load.position.y = 7; cart.add(load); cart.traverse(o => { if (o.isMesh) o.castShadow = true; });
      e = { ...h, load, n: -1 }; carts.set(c.id, e); }
    seen.add(c.id); e.m.position.set(c.x, H(c.x, c.z), c.z); e.m.rotation.y = c.a + Math.PI; e.act.timeScale = c.sp > 1 ? .55 : 0; e.mx.update(dt);
    if (e.n !== c.load) { e.load.clear(); for (let k = 0; k < c.load; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3, 5), new THREE.MeshStandardMaterial({ color: c.col || 0xb08060, roughness: .8 })); b.position.set((k % 2 - .5) * 5, Math.floor(k / 2) * 3 + 1.5, (Math.floor(k / 2) % 2 - .5) * 5); e.load.add(b); } e.n = c.load; } }
  for (const [id, e] of carts) if (!seen.has(id)) { scene.remove(e.m); carts.delete(id); }
}
// Kinder spielen bei den Wohnhäusern: homes [{x,z}]
export function syncKids(homes, dt, t, night) {
  while (kids.length < Math.min(homes.length, 14)) { const m = makeWorker(["blau", "neon", "foerster", "klassik"][kids.length % 4]); if (!m) break; m.scale.setScalar(.38); scene.add(m); kids.push({ m, a: Math.random() * 6, r: 14 + Math.random() * 10, sp: 1 + Math.random() }); }
  kids.forEach((k, i) => { const h = homes[i]; k.m.visible = !!h && night < .6; if (!h) return; const a = k.a + t * .5 * k.sp, x = h.x + Math.cos(a) * k.r, z = h.z + 30 + Math.sin(a) * k.r * .6; k.m.position.set(x, H(x, z), z); k.m.rotation.y = -a + (k.sp > 0 ? Math.PI : 0); animWorker(k.m, dt, t + i, 60, false, false, false); });
}
export function updateLife(dt, t, season, night) {
  for (const a of animals) {
    a.t -= dt;
    if (a.t <= 0) { a.t = 3 + Math.random() * 8; if (Math.random() < .5) { a.sp = 0; } else { a.sp = a.kind === "fuchs" ? 22 : 14; const tx = a.kind === "fuchs" ? Math.random() * WORLD : a.hx + (Math.random() - .5) * 160, tz = a.kind === "fuchs" ? Math.random() * WORLD : a.hz + (Math.random() - .5) * 160; a.a = Math.atan2(tx - a.x, tz - a.z); } }
    if (a.sp) { const nx = a.x + Math.sin(a.a) * a.sp * dt, nz = a.z + Math.cos(a.a) * a.sp * dt; if (isLand(nx, nz)) { a.x = nx; a.z = nz; } else { a.a += Math.PI * .7; } }
    a.m.position.set(a.x, H(a.x, a.z), a.z); a.m.rotation.y = a.a + (a.kind === "pferd" ? Math.PI : 0); a.m.visible = night < .85;
    if (a.kind === "fuchs") animFox(a.m, dt, a.sp); else { a.act.timeScale = a.sp ? .35 : 0; a.mx.update(dt); }
  }
  // Vögel ziehen Kreise, im Winter sind sie weg
  const cx = WORLD / 2 + Math.cos(t * .05) * 300, cz = WORLD / 2 + Math.sin(t * .04) * 260;
  birds.forEach((b, i) => { b.m.visible = season !== 3 && night < .6; const a = t * .25 + i * .7; b.m.position.set(cx + b.ox + Math.cos(a) * 40, 150 + b.oh, cz + b.oz + Math.sin(a) * 40); b.m.rotation.y = -t * .25 - i * .7; b.mx.update(dt); });
}
