// ================== Waldbaron – Kartenerzeugung ==================
// Gras, Wälder, Felsen, ein See, Berge mit Erz im Nordosten und ein Hügelrand ringsum.
import { N, T, HQ_TILE } from "./data.js";

export const GRASS = 0, WATER = 1, MOUNT = 2;
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function noise(seed) {
  const R = rng(seed), g = []; for (let i = 0; i < 256; i++) g.push(R());
  const h = (x, y) => g[(Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) & 255];
  const s = t => t * t * (3 - 2 * t);
  const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi); const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  return (x, y) => v(x, y) * .6 + v(x * 2.1, y * 2.1) * .3 + v(x * 4.3, y * 4.3) * .1;
}
// Kartenrohdaten: Feldtypen, Höhen (pro Feldecke), Startbäume und Felsen
export const MAPS = {
  wald: { n: "Grünwald", ic: "🌲", goal: 30, d: "Wald, See und Berge – der Anfang." },
  insel: { n: "Möweninsel", ic: "🏝️", goal: 40, d: "Eine Insel im Meer: viel Fisch, wenig Platz." },
  gebirge: { n: "Hohe Gipfel", ic: "⛰️", goal: 50, d: "Viel Erz und Stein, enge Täler." },
  sumpf: { n: "Nebelmoor", ic: "🐸", goal: 50, d: "Viele Tümpel und dichter Wald." },
  winter: { n: "Frostland", ic: "❄️", goal: 60, d: "Lange Winter – Vorräte sind alles.", winter: true },
  fluss: { n: "Flusstal", ic: "🏞️", goal: 70, d: "Ein Fluss teilt das Land, nur an Furten kommt man hinüber." },
  oase: { n: "Wüstenoase", ic: "🌴", goal: 80, d: "Sand, Felsen und eine grüne Oase.", desert: true }
};
export const MAP_ORDER = ["wald", "insel", "gebirge", "sumpf", "winter", "fluss", "oase"];
export function makeMap(seed = 7, kind = "wald") {
  const nz = noise(seed), nz2 = noise(seed + 99), R = rng(seed + 5);
  const type = new Uint8Array(N * N), mount = new Float32Array(N * N);
  const LAKE = kind === "oase" ? { x: 40, y: 40, rx: 5, ry: 4 } : { x: 13, y: 46, rx: 8, ry: 6 }, POND = { x: 46, y: 50, rx: 4, ry: 3 }, MT = { x: 52, y: 10 };
  const dHQ = (x, y) => Math.hypot(x - HQ_TILE[0], y - HQ_TILE[1]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, edge = Math.min(x, y, N - 1 - x, N - 1 - y);
    let m = Math.max(0, 1 - Math.hypot(x - MT.x, (y - MT.y) * 1.2) / (13 + nz(x * .2, y * .2) * 6)) * 1.6;
    if (kind === "gebirge") m = Math.max(m, (nz(x * .09 + 5, y * .09 + 2) - .42) * 3.2 * Math.min(1, dHQ(x, y) / 9));
    if (kind === "insel") m = Math.max(0, m - .6);
    m = Math.max(m, edge < 3 ? (3 - edge) / 2.2 + nz2(x * .3, y * .3) * .4 : 0);
    mount[i] = m;
    const le = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2 + (nz(x * .35, y * .35) - .5) * .5, pe = ((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2;
    let wat = kind === "oase" ? le < 1 : (le < 1 || pe < 1);
    if (kind === "insel") wat = Math.hypot(x - 32, y - 33) > 25 + (nz(x * .15, y * .15) - .5) * 9;
    if (kind === "sumpf") wat = wat || (nz2(x * .21 + 9, y * .21 + 4) > .66 && dHQ(x, y) > 6);
    if (kind === "fluss") wat = Math.abs(x - (44 + Math.sin(y * .18) * 4)) < 2.2 && Math.abs(y - 20) > 2 && Math.abs(y - 46) > 2;
    type[i] = m > .55 ? MOUNT : wat ? WATER : GRASS;
  }
  // Bäume: Waldflecken nach Rauschen, rund ums Kontor frei
  const trees = [];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x; if (type[i] !== GRASS || dHQ(x, y) < 6.5) continue;
    let f = nz2(x * .14 + 3, y * .14 + 7) + (mount[i] > .2 ? .15 : 0) + (kind === "sumpf" ? .12 : 0); if (kind === "oase") f = Math.hypot(x - LAKE.x, y - LAKE.y) < 12 ? .9 : 0;
    if (f > .55 && R() < .85) trees.push({ x: (x + .5 + (R() - .5) * .5) * T, z: (y + .5 + (R() - .5) * .5) * T, tx: x, ty: y, g: .6 + R() * .4, k: R() < .7 ? 0 : 1, sc: .8 + R() * .45, rot: R() * 6.28 });
  }
  // Felsen: am Bergfuß und zwei Felsfelder
  const rocks = [], treeAt = new Set(trees.map(t => t.ty * N + t.tx));
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    const i = y * N + x; if (type[i] !== GRASS || treeAt.has(i) || dHQ(x, y) < 5) continue;
    const near = mount[i] > .25 && mount[i] < .55, field = Math.hypot(x - 42, y - 28) < 3.5 || Math.hypot(x - 22, y - 22) < 3;
    if ((near && R() < .35) || (field && R() < .55) || (kind === "oase" && R() < .015)) rocks.push({ tx: x, ty: y, x: (x + .5) * T, z: (y + .5) * T, n: 8, v: Math.floor(R() * 12), rot: R() * 6.28 });
  }
  return { type, mount, trees, rocks, LAKE, POND };
}
// Geländehöhe an einer Weltposition (Berge hoch, See tief, sonst flach)
export function heightFn(map) {
  const { mount, type } = map, nz = noise(31);
  const mAt = (x, y) => { x = Math.max(0, Math.min(N - 1, x)); y = Math.max(0, Math.min(N - 1, y)); return mount[y * N + x]; };
  const wAt = (x, y) => { x = Math.max(0, Math.min(N - 1, x)); y = Math.max(0, Math.min(N - 1, y)); return type[y * N + x] === WATER ? 1 : 0; };
  return (wx, wz) => {
    const fx = wx / T - .5, fy = wz / T - .5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
    const bl = (f) => f(x0, y0) * (1 - ax) * (1 - ay) + f(x0 + 1, y0) * ax * (1 - ay) + f(x0, y0 + 1) * (1 - ax) * ay + f(x0 + 1, y0 + 1) * ax * ay;
    const m = bl(mAt), w = bl(wAt);
    let h = Math.max(0, m - .3) ** 1.3 * 150 * (.75 + nz(wx * .01, wz * .01) * .5);
    h -= w * 9;
    return h;
  };
}
export const tileOf = (x, z) => [Math.floor(x / T), Math.floor(z / T)];
export const center = (tx, ty, size = 1) => [(tx + size / 2) * T, (ty + size / 2) * T];
