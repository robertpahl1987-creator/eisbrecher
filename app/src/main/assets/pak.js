// ================== Waldbaron – Grafik-Datenpaket (echte Scans & Modelle, CC0) ==================
// Lädt PBR-Texturen (Boden, Rinde, Holz, Metall), Laub-Atlanten, glTF-Modelle (Forstarbeiter, Tiere,
// Requisiten) und HDR-Himmel aus pak/. Fehlt etwas, nutzt die Grafik die eingebauten Ersatz-Texturen.
import * as THREE from "./three.module.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { HDRLoader } from "./lib/HDRLoader.js";

export const PAK = { ok: false, tex: {}, fol: {}, props: {}, char: {}, hdri: {}, outfits: {} };
let B = "./pak/";
export function pakBase(b) { B = b; }

export async function loadPak(onProgress = () => {}, opt = {}) {
  let man;
  try { man = await (await fetch(B + "manifest.json")).json(); } catch (e) { console.warn("Kein Grafikpaket", e); return PAK; }
  const mgr = new THREE.LoadingManager(); let done = 0, total = 1;
  mgr.onProgress = (u, l, t) => { done = l; total = Math.max(total, t); onProgress(l / t); };
  const tl = new THREE.TextureLoader(mgr), gl = new GLTFLoader(mgr), hl = new HDRLoader(mgr);
  const tex = (url, srgb) => new Promise(res => tl.load(url, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, () => res(null)));
  const glb = url => new Promise(res => gl.load(url, g => res(g), undefined, e => { console.warn(url, e); res(null); }));
  const jobs = [];
  let m4 = null; if (opt.tex4k) try { m4 = (await (await fetch("./pak4k/manifest.json")).json()).tex4k; } catch (e) {}
  const BODEN = ["leafy_grass", "mossy_rock", "dirt_floor", "gravel_road", "cobblestone_floor_04", "snow_02"];
  PAK.tex4k = !!m4;
  const hi = n => m4 && m4[n] && (opt.tex4k === "alles" || BODEN.includes(n)) ? "../pak4k/tex4k" : opt.ultra && man.tex2k && man.tex2k[n] ? "tex2k" : "tex";
  PAK.ultra = !!opt.ultra;
  for (const n in man.tex) jobs.push(Promise.all([tex(`${B}${hi(n)}/${n}_d.jpg`, true), tex(`${B}${hi(n)}/${n}_n.jpg`), tex(`${B}tex/${n}_a.jpg`)]).then(([d, nn, a]) => { if (d) PAK.tex[n] = { map: d, normal: nn, arm: a }; }));
  for (const n of man.fol) jobs.push(tex(`${B}fol/${n}.webp`, true).then(t => { if (t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; PAK.fol[n] = t; } }));
  for (const n in man.props) jobs.push(glb(`${B}props/${n}.glb`).then(g => { if (g) PAK.props[n] = g.scene; }));
  for (const n of ["soldier", "fox", "stork", "parrot", "horse"]) jobs.push(glb(`${B}char/${n}.glb`).then(g => { if (g) PAK.char[n] = g; }));
  for (const n of ["klassik", "foerster", "neon", "blau", "koenig"]) jobs.push(tex(`${B}char/outfit_${n}.jpg`, true).then(t => { if (t) { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; PAK.outfits[n] = t; } }));
  for (const n of man.hdri) jobs.push(new Promise(res => hl.load(`${B}hdri/${n}.hdr`, t => { t.mapping = THREE.EquirectangularReflectionMapping; PAK.hdri[n] = t; res(); }, undefined, () => res())));
  await Promise.all(jobs);
  PAK.ok = !!PAK.char.soldier && Object.keys(PAK.tex).length > 10;
  return PAK;
}

// PBR-Material aus einem Texturset (Wiederholung rx × ry)
export function pbr(name, rx = 1, ry = rx, extra = {}) {
  const t = PAK.tex[name]; if (!t) return null;
  const cl = x => { if (!x) return null; const c = x.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
  const m = new THREE.MeshStandardMaterial({ map: cl(t.map), normalMap: cl(t.normal), roughnessMap: cl(t.arm), aoMap: cl(t.arm), roughness: 1, metalness: 0, ...extra });
  if (extra.metalness) m.metalnessMap = m.roughnessMap;
  return m;
}
