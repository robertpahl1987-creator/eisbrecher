// ================== Waldbaron – detaillierte Fahrzeuge ==================
// Lack mit Klarlack, Reifen mit Profil, Felgen mit Radmuttern, Kabinen mit Glas, Sitz und Lenkrad,
// Scheinwerfer, Rundumleuchten, Auspuff, Hydraulikzylinder, Kräne mit Greifer, Harvester-Kopf.
import * as THREE from "./three.module.js";
import { M as PM } from "./bldreal.js";

const C = {};
const paint = col => C["p" + col] || (C["p" + col] = new THREE.MeshPhysicalMaterial({ color: col, roughness: .34, metalness: .3, clearcoat: .9, clearcoatRoughness: .15 }));
const chrome = () => C.chrome || (C.chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecee, roughness: .12, metalness: 1 }));
const black = () => C.black || (C.black = new THREE.MeshStandardMaterial({ color: 0x1c1f21, roughness: .55, metalness: .4 }));
const plastic = () => C.plast || (C.plast = new THREE.MeshStandardMaterial({ color: 0x2a2d2f, roughness: .7 }));
const glassM = () => C.glass || (C.glass = new THREE.MeshPhysicalMaterial({ color: 0x9fc6d6, roughness: .04, metalness: 0, transparent: true, opacity: .38, clearcoat: 1, depthWrite: false }));
const lightM = () => C.light || (C.light = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 1.4, roughness: .1 }));
const beaconM = () => C.beacon || (C.beacon = new THREE.MeshStandardMaterial({ color: 0xff9100, emissive: 0xff6d00, emissiveIntensity: 1.6, roughness: .2, transparent: true, opacity: .9 }));
const seatM = () => C.seat || (C.seat = new THREE.MeshStandardMaterial({ color: 0x33373a, roughness: .9 }));
function treadTex() {
  if (C.tread) return C.tread; const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#808080"; g.fillRect(0, 0, 64, 256); g.fillStyle = "#202020";
  for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(28, y + 14); g.lineTo(28, y + 24); g.lineTo(0, y + 10); g.fill(); g.beginPath(); g.moveTo(64, y + 16); g.lineTo(36, y + 30); g.lineTo(36, y + 40); g.lineTo(64, y + 26); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return C.tread = t;
}
const tireM = () => C.tire || (C.tire = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: .92, bumpMap: treadTex(), bumpScale: 2.2 }));
function add(p, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; }
const bx = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
// abgerundeter Quader (Motorhaube, Kabine, Tank)
function rbox(p, w, h, d, r, mat, x, y, z) {
  const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); s.lineTo(w / 2, b); s.quadraticCurveTo(w / 2, h / 2, a, h / 2); s.lineTo(-a, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); s.lineTo(-w / 2, -b); s.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSize: r * .8, bevelThickness: r, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(d - r * 2) / 2);
  return add(p, g, mat, x, y, z);
}
// Rad: Reifen mit Profil, Felge, Radmuttern – dreht sich um die x-Achse
export function tire(p, r, w, x, y, z, rimCol = 0xffb300) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const tg = new THREE.CylinderGeometry(r, r, w, 28, 1).rotateZ(Math.PI / 2), uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * r * .9);
  add(g, tg, tireM()); add(g, new THREE.TorusGeometry(r * .82, r * .16, 8, 28).rotateY(Math.PI / 2), tireM(), 0, 0, 0);
  const rim = paint(rimCol), side = Math.sign(x) || 1;
  add(g, new THREE.CylinderGeometry(r * .62, r * .62, w * 1.02, 20).rotateZ(Math.PI / 2), rim);
  add(g, new THREE.CylinderGeometry(r * .22, r * .26, w * 1.12, 12).rotateZ(Math.PI / 2), chrome());
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; add(g, new THREE.CylinderGeometry(r * .05, r * .05, w * 1.16, 6).rotateZ(Math.PI / 2), chrome(), 0, Math.cos(a) * r * .38, Math.sin(a) * r * .38); }
  return g;
}
// Fahrerkabine mit Rahmen, Glas, Dach, Sitz, Lenkrad, Spiegeln, Arbeitsscheinwerfern
function cab(p, w, h, d, col, x, y, z, beacon = true) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); const fr = paint(col);
  bx(g, w, 1.6, d, black(), 0, .8, 0);
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(g, 1.1, h, 1.1, fr, px * (w / 2 - .5), h / 2, pz * (d / 2 - .5));
  add(g, new THREE.BoxGeometry(w - 1, h - 1.6, d - 1), glassM(), 0, h / 2 + .4, 0).castShadow = false;
  rbox(g, w + 1.2, 1.6, d + 1.6, .6, fr, 0, h + .6, 0);
  bx(g, w * .55, 1.6, 4, seatM(), 0, 3, d * .15); bx(g, w * .55, 5, 1.2, seatM(), 0, 5.5, d * .15 + 2);
  add(g, new THREE.TorusGeometry(1.3, .22, 6, 16).rotateX(-1.1), black(), 0, 6.2, -d / 2 + 3);
  for (const s of [-1, 1]) { bx(g, .3, .3, 3, black(), s * (w / 2 + 1.2), h * .7, -d / 2 + 1); bx(g, .4, 2.2, 1.6, chrome(), s * (w / 2 + 2.6), h * .7, -d / 2 - .2); }
  for (const s of [-1, 1]) bx(g, 1.6, 1, .8, lightM(), s * (w / 2 - 1.5), h + 1.6, -d / 2);
  if (beacon) add(g, new THREE.CylinderGeometry(.9, .9, 1.4, 12), beaconM(), w / 2 - 2, h + 2.1, d / 2 - 2).userData.beacon = true;
  return g;
}
function exhaust(p, x, y, z, h = 9) { add(p, new THREE.CylinderGeometry(.6, .6, h, 10), chrome(), x, y + h / 2, z); add(p, new THREE.CylinderGeometry(.75, .6, 1.4, 10), black(), x, y + h + .2, z); }
function hyd(p, a, b, r = .6) { // Hydraulikzylinder zwischen zwei Punkten
  const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const c = add(p, new THREE.CylinderGeometry(r, r, L * .55, 10).translate(0, L * .275, 0), paint(0x37474f)); c.position.copy(a); c.quaternion.copy(q);
  const rod = add(p, new THREE.CylinderGeometry(r * .45, r * .45, L * .5, 8).translate(0, L * .75, 0), chrome()); rod.position.copy(a); rod.quaternion.copy(q);
}
function stakes(p, w, zs, h, col) { for (const z of zs) for (const s of [-1, 1]) { bx(p, 1, h, 1, paint(col), s * w / 2, h / 2 + 1, z); } }
function lights(p, w, y, z) { for (const s of [-1, 1]) { bx(p, 2, 1.4, .6, lightM(), s * w / 2, y, z); bx(p, 2.6, 2, .6, black(), s * w / 2, y, z + .35); } }

export function makeVehicleReal(id) {
  const g = new THREE.Group(), bed = new THREE.Group(); g.add(bed); g.userData.bed = bed; g.userData.wheels = []; const W = g.userData.wheels;
  if (id === "karre") { // Schubkarre: Stahlwanne, Holme, Luftreifen
    const tub = paint(0x2e7d32); const t = add(g, new THREE.CylinderGeometry(7, 4.5, 5, 4, 1, true).rotateY(Math.PI / 4), tub, 0, 6, -10); t.scale.set(1, 1, 1.3); t.material.side = THREE.DoubleSide;
    add(g, new THREE.BoxGeometry(6.2, .4, 8), tub, 0, 3.6, -10);
    for (const s of [-1, 1]) { const h = bx(g, .7, .7, 22, PM("rough_wood", 0x9c6b3e), s * 3.4, 5.4, -4); h.rotation.x = .12; bx(g, .5, 4, .5, black(), s * 3, 2, -4); }
    W.push(tire(g, 2.8, 1.6, 0, 2.8, -17, 0xc62828)); bed.position.set(0, 7, -10); g.userData.cap = [2, 3, 4]; g.userData.walk = true;
  }
  if (id === "quad") { // Quad: Kotflügel, Lenker, Gepäckträger, Anhänger
    const red = paint(0xc62828); rbox(g, 9, 3, 15, 1.2, red, 0, 7, -2); rbox(g, 5, 2.4, 7, 1, seatM(), 0, 9.6, 1);
    for (const z of [-7, 5]) for (const s of [-1, 1]) { const f = rbox(g, 4.2, 1.2, 7.4, .5, red, s * 6, 7.4, z); }
    bx(g, 10, .5, .5, chrome(), 0, 11.5, -6.5); bx(g, .8, 3.5, .8, black(), 0, 9.6, -6); lights(g, 4, 7, -9.6);
    for (const [x, z] of [[-6, -7], [6, -7], [-6, 5], [6, 5]]) W.push(tire(g, 3.2, 2.8, x, 3.2, z, 0x9e9e9e));
    const tr = new THREE.Group(); tr.position.set(0, 0, 17); g.add(tr); bx(tr, 13, 1, 15, PM("metal_plate", 0x78909c, { metalness: .6 }), 0, 4, 0); for (const s of [-1, 1]) bx(tr, .6, 3, 15, PM("metal_plate", 0x78909c, { metalness: .6 }), s * 6.4, 5.8, 0); bx(tr, .6, .6, 8, black(), 0, 3.4, -10);
    for (const s of [-1, 1]) W.push(tire(tr, 2.6, 2, s * 7.6, 2.6, 0, 0x9e9e9e)); bed.position.set(0, 6, 17); g.userData.cap = [3, 3, 4]; g.userData.seat = [0, 9.5, 1];
  }
  if (id === "traktor") { // Traktor: Motorhaube, große Hinterräder, Kabine, Frontgewichte, Rückewagen
    const gr = paint(0x2e7d32); rbox(g, 9, 8, 20, 1.6, gr, 0, 10, -9); bx(g, 8.4, 6, 1, PM("metal_plate", 0x444, { metalness: .7 }), 0, 10, -19.2);
    for (let i = 0; i < 4; i++) bx(g, 9, 1.3, 2.2, paint(0x212121), 0, 5 + i * 1.5, -21.4);
    lights(g, 6, 13, -19.4); exhaust(g, 3.4, 14, -12, 10);
    for (const s of [-1, 1]) { rbox(g, 5, 1.2, 15, .5, gr, s * 9.2, 14.4, 6); }
    cab(g, 13, 13, 13, 0x2e7d32, 0, 8, 5);
    for (const s of [-1, 1]) { W.push(tire(g, 4.2, 3.2, s * 7.4, 4.2, -14, 0xffb300)); W.push(tire(g, 7.6, 4.6, s * 9.4, 7.6, 6, 0xffb300)); }
    const tr = new THREE.Group(); tr.position.set(0, 0, 32); g.add(tr); bx(tr, 15, 1.4, 26, PM("metal_plate", 0x5d4037, { metalness: .5 }), 0, 6, 0); bx(tr, 1.2, 1.2, 12, black(), 0, 5, -17);
    stakes(tr, 14, [-10, 0, 10], 11, 0xffb300); for (const s of [-1, 1]) W.push(tire(tr, 3.8, 2.6, s * 9, 3.8, 0, 0xffb300));
    bed.position.set(0, 8, 32); g.userData.cap = [3, 4, 6]; g.userData.seat = [0, 8, 7];
  }
  if (id === "forwarder") { // Forwarder: Knicklenker, 8 Räder, Kabine, Rungenkorb, Kran mit Greifer
    const gr = paint(0x2e7d32), yel = paint(0xffb300);
    rbox(g, 13, 8, 18, 1.4, gr, 0, 11, -16); cab(g, 12, 12, 10, 0x2e7d32, 0, 15, -18); exhaust(g, 4.5, 15, -10, 8); lights(g, 9, 11, -25.2);
    bx(g, 14, 4, 40, gr, 0, 8, 12); bx(g, 4, 4, 6, black(), 0, 8, -6);
    for (const z of [-20, -11, 8, 18]) for (const s of [-1, 1]) W.push(tire(g, 4.4, 3.6, s * 9, 4.4, z, 0x2e7d32));
    stakes(g, 15, [2, 14, 26], 14, 0x2e7d32); bx(g, 16, 14, 1.4, PM("metal_plate", 0x37474f, { metalness: .6 }), 0, 17, -1);
    const crane = new THREE.Group(); crane.position.set(0, 12, -6); g.add(crane); add(crane, new THREE.CylinderGeometry(2, 2.4, 6, 14), yel, 0, 3, 0);
    const a1 = new THREE.Group(); a1.position.set(0, 6, 0); a1.rotation.x = -.5; crane.add(a1); bx(a1, 1.8, 1.8, 18, yel, 0, 0, 9); hyd(a1, new THREE.Vector3(0, -2, 2), new THREE.Vector3(0, -.6, 12));
    const a2 = new THREE.Group(); a2.position.set(0, 0, 18); a2.rotation.x = 1.1; a1.add(a2); bx(a2, 1.5, 1.5, 15, yel, 0, 0, 7.5);
    const gp = new THREE.Group(); gp.position.set(0, 0, 15); a2.add(gp); add(gp, new THREE.CylinderGeometry(.6, .6, 3, 8), black(), 0, -1.5, 0);
    for (const s of [-1, 1]) { const j = bx(gp, 4, .6, 1.4, black(), s * 1.6, -4, 0); j.rotation.z = s * .9; }
    g.userData.crane = crane; bed.position.set(0, 9, 14); g.userData.cap = [3, 6, 8]; g.userData.seat = [0, 14.8, -16.5];
  }
  if (id === "harvester") { // Harvester: 8 Räder, Kabine mit Schutzgitter, Ausleger, Fällkopf mit Kette und Walzen
    const ye = paint(0xf5a623); rbox(g, 15, 9, 30, 1.6, ye, 0, 11, 4); bx(g, 14, 2, 30, black(), 0, 6, 4);
    cab(g, 13, 13, 11, 0xf5a623, 0, 15.5, -5); exhaust(g, 5, 15, 14, 9); lights(g, 11, 14, -11);
    for (const x of [-4, 0, 4]) bx(g, .4, 13, .4, black(), x, 23, -10.8);
    for (const z of [-8, 2, 12, 20]) for (const s of [-1, 1]) W.push(tire(g, 4.6, 3.8, s * 9.5, 4.6, z, 0xf5a623));
    const boom = new THREE.Group(); boom.position.set(0, 16, -10); g.add(boom); add(boom, new THREE.CylinderGeometry(2.4, 2.8, 4, 14), ye, 0, 0, 0);
    const b1 = bx(boom, 2.2, 2.2, 24, ye, 0, 2, -10); b1.rotation.x = .25; hyd(boom, new THREE.Vector3(0, -1, -2), new THREE.Vector3(0, 1.5, -14), .8);
    const head = new THREE.Group(); head.position.set(0, -3, -22); boom.add(head);
    rbox(head, 6, 7, 5, .8, paint(0xff6f00), 0, 0, 0); for (const s of [-1, 1]) { add(head, new THREE.CylinderGeometry(1.4, 1.4, 4, 12), black(), s * 3.6, 0, -1); const k = bx(head, 3.5, .5, 1.4, black(), s * 2.5, 2.5, -2.4); k.rotation.z = s * .6; }
    add(head, new THREE.CylinderGeometry(3.2, 3.2, .4, 24).rotateX(Math.PI / 2), chrome(), 0, -4, -2);
    g.userData.boom = boom; g.userData.head = head; bed.position.set(0, 16, 12); g.userData.cap = [3, 4, 8]; g.userData.seat = [0, 15.3, -3.4];
  }
  if (id === "heli") { // Hubschrauber: Rumpf, Cockpitglas, Heckausleger, Heckrotor, Kufen, Seilhaken
    const or = paint(0xff6f00), wh = paint(0xf5f5f5);
    const body = add(g, new THREE.SphereGeometry(9, 24, 18), or, 0, 0, 0); body.scale.set(1, .85, 1.6);
    const st = add(g, new THREE.SphereGeometry(9.1, 24, 18, 0, 6.283, 1.5, .35), wh, 0, 0, 0); st.scale.set(1, .85, 1.6);
    const cp = add(g, new THREE.SphereGeometry(6.4, 18, 12, 0, 6.283, 0, 1.6), glassM(), 0, 1, -9); cp.scale.set(1, .9, 1.1); cp.castShadow = false;
    add(g, new THREE.CylinderGeometry(1.8, .7, 28, 12).rotateX(Math.PI / 2), or, 0, 2, 25);
    const fin = bx(g, .6, 8, 5, or, 0, 6, 38); fin.rotation.x = -.3; bx(g, 9, .5, 3, or, 0, 3, 37);
    const tr = new THREE.Group(); tr.position.set(.8, 6, 39); g.add(tr); for (const r of [0, Math.PI / 2]) { const b = bx(tr, .2, 9, 1, black(), 0, 0, 0); b.rotation.x = r; } g.userData.tail = tr;
    add(g, new THREE.CylinderGeometry(2.4, 3.2, 3, 14), black(), 0, 8, 0);
    const rot = new THREE.Group(); rot.position.y = 10; g.add(rot); add(rot, new THREE.CylinderGeometry(1.4, 1.4, 1.6, 12), chrome());
    for (let k = 0; k < 4; k++) { const b = bx(rot, 30, .35, 2.4, black(), 15, 0, 0); const p2 = new THREE.Group(); p2.rotation.y = k * Math.PI / 2; rot.add(p2); p2.add(b); }
    g.userData.rotor = rot;
    for (const s of [-1, 1]) { add(g, new THREE.CylinderGeometry(.6, .6, 24, 8).rotateX(Math.PI / 2), chrome(), s * 6, -9.5, 0); for (const z of [-6, 6]) bx(g, .6, 4, .6, chrome(), s * 5, -7.5, z); }
    for (const s of [-1, 1]) bx(g, 1, 1, .5, beaconM(), s * 4, -2, 12);
    const hook = new THREE.Group(); hook.position.set(0, -14, 0); g.add(hook); add(hook, new THREE.CylinderGeometry(.15, .15, 10, 4), black(), 0, 5, 0); add(hook, new THREE.TorusGeometry(1, .3, 6, 12), chrome(), 0, -.5, 0);
    bed.position.set(0, -18, 0); g.userData.cap = [3, 4, 8]; g.userData.fly = true;
  }
  return g;
}
// Holz-Lkw: Fahrerhaus mit Kühlergrill, Kran, Rungen-Anhänger
export function makeTruckReal(t) {
  const bl = paint(0x1565c0);
  rbox(t, 16, 13, 13, 1.6, bl, 0, 14, -27); add(t, new THREE.PlaneGeometry(13, 6), glassM(), 0, 17.5, -33.65).rotation.y = Math.PI;
  bx(t, 14, 5, .8, chrome(), 0, 8.6, -33.7); lights(t, 12, 6.6, -33.9); bx(t, 16, 2, 1.6, black(), 0, 4, -33.8);
  exhaust(t, 8.6, 10, -20, 14); for (const s of [-1, 1]) bx(t, .5, 3, 2, chrome(), s * 9.6, 16, -32);
  bx(t, 16, 3, 56, black(), 0, 6.5, 6); bx(t, 15, 1.2, 46, PM("metal_plate", 0x546e7a, { metalness: .6 }), 0, 8.6, 9);
  stakes(t, 15, [-10, 6, 22, 30], 14, 0x37474f);
  for (const z of [-28, -14, 20, 32]) for (const s of [-1, 1]) tire(t, 4, 3, s * 8, 4, z, 0xb0bec5);
  t.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
