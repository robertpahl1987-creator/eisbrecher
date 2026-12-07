// ================== Waldbaron – realistische Gebäude aus echten Material-Scans ==================
// Bretterwände, Wellblech, Dachziegel, Natursteinsockel, Fenster mit Glas, Scheunentore, Rolltore,
// Dachrinnen, Schornsteine, Lampen. Jedes Gebäude ist ein eigenes kleines Bauwerk.
import * as THREE from "./three.module.js";
import { PAK } from "./pak.js";

const MC = {};
// Material aus einem Texturset; UVs der Geometrie sind in Weltmaß (texturgröße = ts Einheiten)
export function M(name, color = 0xffffff, extra = {}) {
  const key = name + "|" + color + "|" + JSON.stringify(extra); if (MC[key]) return MC[key];
  const t = PAK.tex[name];
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, ...extra });
  if (t) { m.map = t.map; m.normalMap = t.normal; if (t.arm) { m.roughnessMap = t.arm; m.aoMap = t.arm; if (extra.metalness) m.metalnessMap = t.arm; } }
  return MC[key] = m;
}
const glass = () => MC.glass || (MC.glass = new THREE.MeshPhysicalMaterial({ color: 0x223844, roughness: .06, metalness: .1, transmission: 0, reflectivity: .9, clearcoat: 1, envMapIntensity: 1.6 }));
const lampMat = () => MC.lamp || (MC.lamp = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc860, emissiveIntensity: 1.6 }));
const steel = (c = 0x6d7478) => M("metal_plate", c, { metalness: .75, roughness: .55 });

// Quader mit Welt-UVs (Textur wiederholt sich je ts Einheiten statt zu strecken)
export function boxUV(w, h, d, ts = 20) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / ts, uv.getY(i) * dims[f][1] / ts); }
  return g;
}
function add(g, geo, mat, x, y, z, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; }
const box = (g, w, h, d, mat, x, y, z, ts = 20, cast = true) => add(g, boxUV(w, h, d, ts), mat, x, y, z, cast);

// Satteldach mit Überstand, First und Giebeldreiecken
function gableRoof(g, w, d, y, pitch, roofMat, gableMat, over = 4, axis = "x") {
  const L = (axis === "x" ? w : d) + over * 2, span = (axis === "x" ? d : w) / 2 + over, rise = span * pitch, slope = Math.hypot(span, rise), ang = Math.atan2(rise, span);
  for (const s of [-1, 1]) {
    const r = add(g, boxUV(axis === "x" ? L : 1.6, 1.6, axis === "x" ? 1.6 : L, 16), roofMat, 0, 0, 0);
    r.geometry = boxUV(axis === "x" ? L : slope, 1.6, axis === "x" ? slope : L, 16);
    if (axis === "x") { r.position.set(0, y + rise / 2, s * span / 2); r.rotation.x = s * ang; } else { r.position.set(s * span / 2, y + rise / 2, 0); r.rotation.z = -s * ang; }
  }
  // First
  const ridge = add(g, boxUV(axis === "x" ? L : 2.4, 2.4, axis === "x" ? 2.4 : L, 10), steel(0x5b5f62), 0, y + rise + .6, 0);
  // Giebel
  const sh = new THREE.Shape(); const half = (axis === "x" ? d : w) / 2; sh.moveTo(-half, 0); sh.lineTo(half, 0); sh.lineTo(0, rise * (half / span)); sh.lineTo(-half, 0);
  const gg = new THREE.ShapeGeometry(sh); const uv = gg.attributes.uv, p = gg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 20, p.getY(i) / 20);
  for (const s of [-1, 1]) { const m = add(g, gg, gableMat, 0, y, 0); m.material = gableMat; m.material.side = THREE.DoubleSide; if (axis === "x") { m.position.x = s * w / 2; m.rotation.y = Math.PI / 2; } else { m.position.z = s * d / 2; } }
  return rise;
}
// Pultdach
function shedRoof(g, w, d, y, rise, mat, over = 4) { const L = Math.hypot(d + over * 2, rise), r = add(g, boxUV(w + over * 2, 1.4, L, 16), mat, 0, y + rise / 2, 0); r.rotation.x = -Math.atan2(rise, d + over * 2); }
// Fenster mit Rahmen, Sprossen und Fensterbank (auf der Wandseite z = zf, Blick nach -z)
function windowAt(g, x, y, z, w = 9, h = 10, frame = 0xf2efe6, face = -1, rotY = 0) {
  const wg = new THREE.Group(); wg.position.set(x, y, z); wg.rotation.y = rotY; g.add(wg); const fm = M("rough_wood", frame);
  add(wg, new THREE.PlaneGeometry(w, h), glass(), 0, 0, face * .55, false).rotation.y = face > 0 ? 0 : Math.PI;
  for (const [bw, bh, bx, by] of [[w + 1.6, 1.2, 0, h / 2 + .2], [w + 1.6, 1.2, 0, -h / 2 - .2], [1.2, h, -w / 2 - .2, 0], [1.2, h, w / 2 + .2, 0], [.6, h, 0, 0], [w, .6, 0, 0]]) box(wg, bw, bh, 1.2, fm, bx, by, face * .7, 10, false);
  box(wg, w + 3, .8, 2.6, M("rustic_stone_wall", 0xd0ccc4), 0, -h / 2 - 1, face * 1.3, 10, false);
}
// Scheunentor mit Querstreben (Z-Form)
function barnDoor(g, x, z, w, h, col = 0x7a4a2a, face = -1) {
  const dg = new THREE.Group(); dg.position.set(x, 0, z); g.add(dg); const pm = M("weathered_planks", col), fm = M("rough_wood", col);
  box(dg, w, h, 1, pm, 0, h / 2, face * .6, 16);
  for (const yy of [h * .15, h * .85]) box(dg, w, 1.6, 1, fm, 0, yy, face * 1.3, 10);
  const br = box(dg, 1.6, Math.hypot(w, h * .7), 1, fm, 0, h / 2, face * 1.3, 10); br.rotation.z = Math.atan2(w, h * .7);
  box(dg, w + 6, 1.4, 2, steel(), 0, h + 1.5, face * 1.6, 10);
}
function rollDoor(g, x, z, w, h, face = -1) { const m = M("corrugated_iron", 0xc9cfd2, { metalness: .5, roughness: .5 }); const d = box(g, w, h, .8, m, x, h / 2, z + face * .5, 10); d.geometry = boxUV(w, h, .8, 8); box(g, w + 2, 3, 3, steel(0x4a4f52), x, h + 1.5, z + face * 1.5, 10); }
function lamp(g, x, y, z, face = -1) { box(g, 1, 1, 3, steel(0x333), x, y, z + face * 1.5, 5); const l = add(g, new THREE.SphereGeometry(1.1, 10, 8), lampMat(), x, y - 1, z + face * 3, false); l.userData.lamp = true; }
function gutter(g, w, y, z) { box(g, w, 1, 1.4, steel(0x8a8f92), 0, y, z, 10, false); box(g, .9, y, .9, steel(0x8a8f92), w / 2 - 1, y / 2, z, 10, false); }
function chimney(g, x, y, z, h = 14) { box(g, 5, h, 5, M("red_brick_03", 0xffffff), x, y + h / 2, z, 12); box(g, 6, 1, 6, M("rustic_stone_wall", 0xbbbbbb), x, y + h, z, 10); }
function stoneBase(g, w, d, h = 4) { box(g, w + 1.5, h, d + 1.5, M("rustic_stone_wall", 0xd8d3c8), 0, h / 2, 0, 18); }
function timberFrame(g, w, d, h, y0, col = 0x4a3020) { const m = M("rough_wood", col); for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) box(g, 2.6, h, 2.6, m, x, y0 + h / 2, z, 10); for (const z of [-d / 2, d / 2]) box(g, w + 2.6, 2.4, 2.6, m, 0, y0 + h, z, 10); }

export const PRO = !!PAK; // Kennung
// ---------- die einzelnen Gebäude ----------
export const BLD_REAL = {
  // Fahrzeughalle: blaues Wellblech, zwei Rolltore, Pultdach
  garage: g => {
    stoneBase(g, 90, 60, 3); const wall = M("corrugated_iron", 0x2f6fb5, { metalness: .45, roughness: .55 });
    box(g, 90, 32, 60, wall, 0, 19, 0, 10); shedRoof(g, 90, 60, 35, 8, M("rusty_corrugated_iron", 0x9aa0a4, { metalness: .4 }));
    for (const sx of [-1, 1]) { rollDoor(g, sx * 22, -30, 32, 25); lamp(g, sx * 22, 30, -30); }
    windowAt(g, 45.2, 22, 0, 12, 7, 0xdddddd, 1, Math.PI / 2); gutter(g, 92, 34, -31);
  },
  // Lagerhalle: lange Holzscheune, rostiges Wellblechdach, offenes Tor mit Bretterstapeln
  lager: g => {
    stoneBase(g, 120, 70); const wall = M("brown_planks_07", 0xb08a68); timberFrame(g, 120, 70, 34, 4);
    box(g, 120, 34, 70, wall, 0, 21, 0, 22); gableRoof(g, 120, 70, 38, .45, M("rusty_corrugated_iron", 0xffffff, { metalness: .35 }), wall, 5, "x");
    barnDoor(g, -22, -35, 30, 26); barnDoor(g, 22, -35, 30, 26, 0x6a3c22);
    for (const x of [-50, 50]) windowAt(g, x, 22, -35.2, 10, 9);
    for (let i = 0; i < 4; i++) box(g, 24, 2.2, 12, M("old_planks_02", 0xd2b48c), 46, 1.5 + i * 2.3, -44 + (i % 2), 10);
  },
  // Hobelwerk: Holzwände, Ziegeldach, Späne-Zyklon und Abluftrohr
  hobel: g => {
    stoneBase(g, 80, 50); const wall = M("old_planks_02", 0xd8b48a); timberFrame(g, 80, 50, 26, 4, 0x3d2817);
    box(g, 80, 26, 50, wall, 0, 17, 0, 20); gableRoof(g, 80, 50, 30, .55, M("grey_roof_01", 0xffffff), wall, 4, "x");
    barnDoor(g, -14, -25, 24, 20, 0x2e5d3a); windowAt(g, 16, 18, -25.2, 9, 8); windowAt(g, 30, 18, -25.2, 9, 8); lamp(g, -14, 23, -25);
    const cy = M("metal_plate", 0xc0c6c9, { metalness: .8, roughness: .35 });
    add(g, new THREE.CylinderGeometry(7, 7, 14, 20), cy, 48, 30, 12); add(g, new THREE.ConeGeometry(7, 12, 20).rotateX(Math.PI), cy, 48, 17, 12);
    add(g, new THREE.CylinderGeometry(1.6, 1.6, 30, 12), cy, 34, 40, 12).rotation.z = 1.2; for (const [x, z] of [[44, 8], [52, 8], [44, 16], [52, 16]]) box(g, 1.2, 24, 1.2, steel(), x, 12, z, 10);
  },
  // Lkw-Rampe: Betonrampe mit Stahlportal und Kran
  rampe: g => {
    box(g, 80, 10, 40, M("concrete_floor_02", 0xc8c8c8), 0, 5, 0, 24); box(g, 80, .6, 40, M("metal_plate", 0x9da3a6, { metalness: .6 }), 0, 10.3, 0, 12);
    const st = M("metal_plate", 0xffc928, { metalness: .6, roughness: .45 });
    for (let i = 0; i < 4; i++) box(g, 2.4, 36, 2.4, st, -36 + i * 24, 28, -18, 10);
    box(g, 82, 3.4, 3.4, st, 0, 46, -18, 10); const hook = new THREE.Group(); hook.position.set(10, 44, -18); g.add(hook);
    box(hook, 6, 4, 5, steel(0x333), 0, 0, 0, 6); add(hook, new THREE.CylinderGeometry(.25, .25, 18, 6), steel(0x222), 0, -10, 0, false);
    for (let x = -36; x <= 36; x += 8) box(g, 4, 1.2, 1.2, M("rough_wood", 0xffd54f), x, 10.9, 19.4, 6, false);
  },
  // Baumschule: Gewächshaus aus Glas mit Stahlrahmen, Setzlinge in Beeten
  baumschule: g => {
    const fr = steel(0xe8ecee), gl = new THREE.MeshPhysicalMaterial({ color: 0xe6f6f8, transparent: true, opacity: .22, roughness: .05, metalness: 0, clearcoat: 1, depthWrite: false });
    box(g, 72, 2, 42, M("rustic_stone_wall", 0xcfcac0), 0, 1, 0, 16); add(g, new THREE.BoxGeometry(70, 20, 40), gl, 0, 12, 0, false);
    const r = add(g, new THREE.CylinderGeometry(24, 24, 70, 3, 1, true).rotateZ(Math.PI / 2), gl, 0, 22, 0, false); r.scale.set(1, .45, 1);
    for (let x = -35; x <= 35; x += 10) { box(g, 1, 20, 1, fr, x, 12, -20, 6); box(g, 1, 20, 1, fr, x, 12, 20, 6); box(g, 1, 1, 40, fr, x, 22, 0, 6); }
    box(g, 70, 1, 1, fr, 0, 22, -20, 6); box(g, 70, 1, 1, fr, 0, 22, 20, 6); box(g, 70, 1, 1, fr, 0, 33, 0, 6);
    for (let i = 0; i < 12; i++) { const x = -28 + (i % 6) * 11, z = -10 + Math.floor(i / 6) * 20; box(g, 9, 2, 9, M("mud_forest", 0xffffff), x, 3, z, 8, false); add(g, new THREE.ConeGeometry(3, 7, 9), M("forest_leaves_02", 0x6aa84f), x, 7.5, z); }
  },
  // Schreinerei: Fachwerkhaus mit Putz, Ziegeldach, Schornstein, Stühle vor der Tür
  schreiner: g => {
    stoneBase(g, 70, 46); const pl = M("plastered_wall", 0xf1ebdf); box(g, 70, 26, 46, pl, 0, 17, 0, 22);
    const fw = M("rough_wood", 0x4a2f1c); for (let x = -35; x <= 35; x += 11.6) { box(g, 2.2, 26, 1.2, fw, x, 17, -23.4, 8); box(g, 2.2, 26, 1.2, fw, x, 17, 23.4, 8); }
    for (const y of [5, 17, 29]) { box(g, 72, 2.2, 1.2, fw, 0, y, -23.4, 8); box(g, 72, 2.2, 1.2, fw, 0, y, 23.4, 8); }
    for (const sx of [-1, 1]) { const d = box(g, 1.6, 16, 1.2, fw, sx * 17, 12, -23.6, 8); d.rotation.z = sx * .6; }
    gableRoof(g, 70, 46, 30, .7, M("clay_roof_tiles", 0xffffff), pl, 4, "x"); chimney(g, 20, 36, 6, 16);
    barnDoor(g, 0, -23, 14, 18, 0x5a3420); windowAt(g, -24, 19, -23.8, 8, 8, 0x3b2616); windowAt(g, 24, 19, -23.8, 8, 8, 0x3b2616); lamp(g, 0, 22, -23);
    for (let i = 0; i < 3; i++) { const c = new THREE.Group(); c.position.set(-20 + i * 20, 0, -32); g.add(c); const wd = M("brown_planks_07", 0x9c6a3c); box(c, 7, 1.2, 7, wd, 0, 5, 0, 8); box(c, 7, 8, 1.2, wd, 0, 9, 3, 8); for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(c, 1, 5, 1, wd, x, 2.5, z, 8); }
  },
  // Waldfeuerwehr: rote Halle, Schlauchturm aus Backstein, Löschfahrzeug
  feuerwehr: g => {
    stoneBase(g, 70, 44, 3); const red = M("plastered_wall", 0xc23a2e); box(g, 70, 24, 44, red, 0, 15, 0, 20);
    shedRoof(g, 70, 44, 27, 5, M("corrugated_iron", 0x8a8f92, { metalness: .5 }));
    box(g, 12, 46, 12, M("red_brick_03", 0xffffff), 30, 23, 14, 14); gableRoof(g, 12, 12, 46, .9, M("clay_roof_tiles", 0xffffff), M("red_brick_03"), 1.5, "x");
    for (const sx of [-1, 1]) { rollDoor(g, sx * 16, -22, 26, 18); lamp(g, sx * 16, 22, -22); }
    const tr = new THREE.Group(); tr.position.set(0, 0, -38); g.add(tr); const tm = M("plastered_wall", 0xd81b13, { roughness: .35, metalness: .3 });
    box(tr, 14, 9, 30, tm, 0, 7.5, 0, 12); box(tr, 13, 6, 8, tm, 0, 14, -11, 12); add(tr, new THREE.PlaneGeometry(11, 4), glass(), 0, 14.5, -15.1, false).rotation.y = Math.PI;
    box(tr, 12, 1, 18, steel(0xc0c0c0), 0, 12.6, 4, 8); for (const [x, z] of [[-7, -9], [7, -9], [-7, 9], [7, 9]]) add(tr, new THREE.CylinderGeometry(3, 3, 2.2, 16).rotateZ(Math.PI / 2), M("rubber", 0x1a1a1a, { roughness: .9 }), x, 3, z);
    add(tr, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2979ff, emissive: 0x2962ff, emissiveIntensity: 2 }), 0, 17.6, -11, false);
  },
  // Papierfabrik: Backstein, Sheddach, hoher Schornstein, Papierrollen
  papier: g => {
    stoneBase(g, 80, 50); const br = M("red_brick_03", 0xffffff); box(g, 80, 30, 50, br, 0, 19, 0, 14);
    for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.set(-30 + i * 20, 34, 0); g.add(s); const r = box(s, 20, 1.4, 52, M("corrugated_iron", 0x9aa0a4, { metalness: .5 }), 0, 4, 0, 10); r.rotation.z = .45; add(s, new THREE.PlaneGeometry(50, 8).rotateY(Math.PI / 2), glass(), 8.5, 4, 0, false).rotation.z = -.2; }
    add(g, new THREE.CylinderGeometry(4, 6, 76, 18), br, 32, 38, 16); for (const y of [20, 50, 74]) add(g, new THREE.TorusGeometry(5.2 - y / 40, .6, 6, 18).rotateX(Math.PI / 2), steel(0x444), 32, y, 16);
    for (let x = -30; x <= 30; x += 15) windowAt(g, x, 20, -25.2, 9, 11, 0xdcdcdc);
    for (let i = 0; i < 4; i++) { add(g, new THREE.CylinderGeometry(4, 4, 12, 20).rotateZ(Math.PI / 2), M("white_plaster_02", 0xfafafa), -30 + i * 11, 4, -34); }
  },
  // Pelletwerk: Edelstahl-Silos mit Leiter, Förderband, Betonsockel
  pellet: g => {
    box(g, 76, 3, 30, M("concrete_floor_02", 0xc0c0c0), 0, 1.5, 0, 20); const sm = M("metal_plate", 0xe6eaec, { metalness: .5, roughness: .35 });
    for (let i = 0; i < 3; i++) { const x = -22 + i * 22; add(g, new THREE.CylinderGeometry(9, 9, 40, 28), sm, x, 23, 0); add(g, new THREE.ConeGeometry(9.2, 8, 28), sm, x, 47, 0); for (let y = 8; y < 42; y += 8) add(g, new THREE.TorusGeometry(9.15, .35, 6, 28).rotateX(Math.PI / 2), steel(0x7a8084), x, y, 0, false); box(g, 1.8, 40, .4, steel(0xffc928), x, 23, -9.3, 4); }
    const cv = new THREE.Group(); cv.position.set(0, 0, -22); g.add(cv); box(cv, 70, 10, 16, M("green_metal_rust", 0xffffff, { metalness: .5 }), 0, 6, 0, 12); box(cv, 64, 1, 10, M("rubber", 0x222222), 0, 11.5, 0, 6);
  }
};
// Sägewerk am Holzplatz: offene Fachwerkhalle mit Rostdach
export function realMill(mill) {
  const wood = M("rough_wood", 0x8a6040);
  box(mill, 120, 3, 70, M("concrete_floor_02", 0xbdbdbd), 0, 1.5, 0, 20);
  for (const [x, z] of [[-55, -30], [55, -30], [-55, 30], [55, 30], [0, 30], [0, -30], [-27, -30], [27, -30], [-27, 30], [27, 30]]) box(mill, 4.2, 40, 4.2, wood, x, 22, z, 12);
  for (const z of [-30, 30]) box(mill, 118, 3.2, 4.2, wood, 0, 42, z, 12);
  for (const x of [-55, 0, 55]) { box(mill, 4, 3, 64, wood, x, 42, 0, 12); for (const s of [-1, 1]) { const b = box(mill, 1.8, 18, 1.8, wood, x, 33, s * 22, 10); b.rotation.x = s * .7; } }
  gableRoof(mill, 120, 64, 43.5, .35, M("rusty_corrugated_iron", 0xffffff, { metalness: .35 }), wood, 5, "x");
  box(mill, 120, 18, 2, M("weathered_planks", 0x9a7350), 0, 12, 33, 16);
  box(mill, 100, 6, 10, steel(0x46505a), -10, 8, -5, 10);
}
// Wohnhaus im Holzfällerdorf (4 Varianten), gibt die Schornstein-Spitze für den Rauch zurück
export function cottage(g, v) {
  const W = [[46, 34, 0xf0e8da, "plastered_wall", "clay_roof_tiles"], [40, 30, 0xb08a68, "brown_planks_07", "grey_roof_01"], [50, 36, 0xffffff, "red_brick_03", "roof_tiles"], [42, 32, 0xd9cdb8, "weathered_planks", "clay_roof_tiles"]][v % 4];
  const [w, d, col, wall, roof] = W, wm = M(wall, col); stoneBase(g, w, d, 3);
  box(g, w, 20, d, wm, 0, 13, 0, 20);
  if (v % 2 === 0) timberFrame(g, w, d, 20, 3, 0x3b2616);
  gableRoof(g, w, d, 23, .75, M(roof, 0xffffff), wm, 3.5, "x");
  barnDoor(g, -w / 4, -d / 2, 8, 13, [0x6d3b1f, 0x2e5d3a, 0x7a2a22, 0x37474f][v % 4]); windowAt(g, w / 5, 14, -d / 2 - .2, 7, 7, 0xffffff); windowAt(g, -w / 5, 14, d / 2 + .2, 7, 7, 0xffffff, 1);
  lamp(g, -w / 4, 16, -d / 2);
  // Holzstapel und Zaun vor dem Haus
  for (let i = 0; i < 3; i++) box(g, 12, 2.4, 4, M("pine_bark", 0x9c7a5a), w / 2 + 6, 1.2 + i * 2.4, -d / 4 + (i % 2), 6);
  const fw = M("rough_wood", 0x8a6a4a); for (let x = -w / 2; x <= w / 2; x += 8) box(g, 1.2, 7, 1.2, fw, x, 3.5, -d / 2 - 12, 6); box(g, w, 1, .8, fw, 0, 5.5, -d / 2 - 12, 6); box(g, w, 1, .8, fw, 0, 2.5, -d / 2 - 12, 6);
  const top = new THREE.Object3D(); top.position.set(w / 4, 23 + d / 2 * .75 + 6, 3); g.add(top); chimney(g, w / 4, 23 + d / 4, 3, d / 2 * .75 + 4); return top;
}
export { add, box, gableRoof, shedRoof, windowAt, barnDoor, rollDoor, lamp, gutter, chimney, stoneBase, timberFrame, glass, steel, lampMat };
