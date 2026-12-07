// ================== Prozedurale Texturen (Farbe + Normalen), nahtlos kachelbar ==================
import * as THREE from "./three.module.js";

const mul = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// kachelbares Wertrauschen (fbm) als Float32Array N×N, Werte 0..1
function fbm(N, seed, oct = 5, base = 4, gain = .5) {
  const R = mul(seed), out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const P = base << o, g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = R();
    const s = P / N;
    for (let y = 0; y < N; y++) { const fy = y * s, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % P) * P, r1 = ((y0 + 1) % P) * P;
      for (let x = 0; x < N; x++) { const fx = x * s, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c0 = x0 % P, c1 = (x0 + 1) % P;
        const a = g[r0 + c0] + (g[r0 + c1] - g[r0 + c0]) * sx, b = g[r1 + c0] + (g[r1 + c1] - g[r1 + c0]) * sx; out[y * N + x] += (a + (b - a) * sy) * amp; } }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function canvas(N) { const c = document.createElement("canvas"); c.width = c.height = N; return c; }
function toTex(c, color = true, rep = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); return t; }
// Höhenfeld → Normalenkarte
function normalFrom(h, N, strength) {
  const c = canvas(N), g = c.getContext("2d"), img = g.createImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = h[y * N + (x - 1 + N) % N], r = h[y * N + (x + 1) % N], u = h[((y - 1 + N) % N) * N + x], dn = h[((y + 1) % N) * N + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const len = Math.hypot(nx, ny, nz); const o = (y * N + x) * 4;
    d[o] = (nx / len * .5 + .5) * 255; d[o + 1] = (ny / len * .5 + .5) * 255; d[o + 2] = (nz / len * .5 + .5) * 255; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
function colorFrom(N, fn) { const c = canvas(N), g = c.getContext("2d"), img = g.createImageData(N, N), d = img.data; for (let i = 0; i < N * N; i++) { const [r, gg, b] = fn(i); d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); return c; }
const cache = {};

// Eis: Schneeflecken, Risse, feine Struktur (Graustufen, wird mit der Eisfarbe multipliziert)
export function iceTex(seed = 1) {
  if (cache["ice" + seed]) return cache["ice" + seed];
  const N = 512, n1 = fbm(N, seed, 6, 4), n2 = fbm(N, seed + 9, 4, 8), h = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) h[i] = n1[i] * .7 + n2[i] * .3;
  const col = colorFrom(N, i => { const s = n1[i], snow = Math.max(0, (s - .52) * 4); const v = 205 + n2[i] * 40 + snow * 25; return [v - 8 + snow * 10, v + snow * 6, 255]; });
  const g = col.getContext("2d"), R = mul(seed + 3);
  // Risse
  for (let k = 0; k < 26; k++) {
    let x = R() * N, y = R() * N, a = R() * 6.28; const len = 6 + R() * 14;
    g.lineCap = "round";
    for (let s = 0; s < len; s++) { const nx = x + Math.cos(a) * (6 + R() * 10), ny = y + Math.sin(a) * (6 + R() * 10);
      for (const [ox, oy] of [[0, 0], [-N, 0], [N, 0], [0, -N], [0, N]]) { g.strokeStyle = "rgba(70,130,180,.55)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = .8; g.beginPath(); g.moveTo(x + ox + 1, y + oy + 1); g.lineTo(nx + ox + 1, ny + oy + 1); g.stroke(); }
      x = nx; y = ny; a += (R() - .5) * .9; }
  }
  // Glitzer
  for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(255,255,255,${.5 + R() * .5})`; g.fillRect(R() * N, R() * N, 1.2, 1.2); }
  const crackH = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) h[i] -= (255 - crackH[i * 4]) / 255 * .6;
  return (cache["ice" + seed] = { map: toTex(col), normal: toTex(normalFrom(h, N, 5), false) });
}
// Schnee-Boden
export function snowTex() {
  if (cache.snow) return cache.snow;
  const N = 512, n1 = fbm(N, 21, 6, 4), n2 = fbm(N, 22, 3, 16);
  const col = colorFrom(N, i => { const v = 228 + n1[i] * 24 - n2[i] * 10; return [v - 6, v - 2, Math.min(255, v + 8)]; });
  const g = col.getContext("2d"), R = mul(5); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${.6 + R() * .4})`; g.fillRect(R() * N, R() * N, 1, 1); }
  for (let k = 0; k < 40; k++) { g.fillStyle = "rgba(150,170,190,.12)"; g.beginPath(); g.ellipse(R() * N, R() * N, 4 + R() * 8, 2 + R() * 4, R() * 3, 0, 6.28); g.fill(); }
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = n1[i] + n2[i] * .3;
  return (cache.snow = { map: toTex(col), normal: toTex(normalFrom(h, N, 6), false) });
}
// Schiffsrumpf: Stahlplatten, Schweißnähte, Nieten, Rostspuren (Graustufen)
export function hullTex() {
  if (cache.hull) return cache.hull;
  const N = 512, n = fbm(N, 31, 5, 8), h = new Float32Array(N * N);
  const col = colorFrom(N, i => { const x = i % N, y = (i / N) | 0; let v = 230 + n[i] * 25; const streak = Math.max(0, fbm.cacheS ? 0 : 0); return [v, v, v]; });
  const g = col.getContext("2d"), R = mul(7);
  // Rost- und Schmutzstreifen
  for (let k = 0; k < 60; k++) { const x = R() * N, y = R() * N, l = 20 + R() * 90; const gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, "rgba(90,50,20,.35)"); gr.addColorStop(1, "rgba(90,50,20,0)"); g.fillStyle = gr; g.fillRect(x, y, 1 + R() * 3, l); }
  // Plattennähte + Nieten
  g.strokeStyle = "rgba(30,30,30,.55)"; g.lineWidth = 2;
  for (let p = 0; p <= N; p += 64) { g.beginPath(); g.moveTo(0, p); g.lineTo(N, p); g.stroke(); }
  for (let r = 0; r < N / 64; r++) for (let p = (r % 2) * 48; p <= N; p += 96) { g.beginPath(); g.moveTo(p, r * 64); g.lineTo(p, r * 64 + 64); g.stroke(); }
  g.fillStyle = "rgba(40,40,40,.6)"; for (let y = 4; y < N; y += 64) for (let x = 0; x < N; x += 12) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.28); g.arc(x, y - 8 + 64 - 56, 0, 0, 0); g.fill(); }
  const px = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) h[i] = px[i * 4] / 255 + n[i] * .2;
  return (cache.hull = { map: toTex(col), normal: toTex(normalFrom(h, N, 3), false) });
}
// Deck: Riffelblech
export function deckTex() {
  if (cache.deck) return cache.deck;
  const N = 256, c = canvas(N), g = c.getContext("2d"), n = fbm(N, 41, 4, 8);
  const base = colorFrom(N, i => { const v = 200 + n[i] * 40; return [v, v, v]; }); g.drawImage(base, 0, 0);
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y += 16) for (let x = 0; x < N; x += 16) { const o = ((y / 16) % 2) * 8; g.save(); g.translate(x + o + 4, y + 8); g.rotate(((x / 16 + y / 16) % 2 ? .8 : -.8)); g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(-5, -1.2, 10, 2.4); g.restore(); }
  const px = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) h[i] = px[i * 4] / 255;
  return (cache.deck = { map: toTex(c), normal: toTex(normalFrom(h, N, 3), false) });
}
// Holzplanken
export function woodTex() {
  if (cache.wood) return cache.wood;
  const N = 512, n = fbm(N, 51, 5, 4), R = mul(9);
  const col = colorFrom(N, i => { const x = i % N, y = (i / N) | 0; const plank = Math.floor(y / 32); const grain = Math.sin(x * .05 + n[i] * 12 + plank * 3) * .5 + .5; const v = .55 + grain * .2 + (plank % 3) * .05 - (y % 32 < 2 ? .35 : 0); return [150 * v + 20, 100 * v + 10, 60 * v]; });
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) { const y = (i / N) | 0; h[i] = (y % 32 < 2 ? 0 : 1) + n[i] * .2; }
  return (cache.wood = { map: toTex(col), normal: toTex(normalFrom(h, N, 4), false) });
}
// Wellblech (Fabrikwände)
export function corrugatedTex() {
  if (cache.corr) return cache.corr;
  const N = 256, n = fbm(N, 61, 4, 8), h = new Float32Array(N * N);
  const col = colorFrom(N, i => { const x = i % N; const w = Math.sin(x / N * 6.283 * 16) * .5 + .5; h[i] = w; const v = 200 + w * 40 + n[i] * 15; return [v, v, v]; });
  return (cache.corr = { map: toTex(col), normal: toTex(normalFrom(h, N, 4), false) });
}
// Fels / Stein
export function rockTex(seed = 71) {
  if (cache["rock" + seed]) return cache["rock" + seed];
  const N = 256, n = fbm(N, seed, 6, 4), n2 = fbm(N, seed + 1, 3, 16);
  const col = colorFrom(N, i => { const v = 120 + n[i] * 110 - n2[i] * 30; return [v, v * .97, v * .94]; });
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = n[i] + n2[i] * .5;
  return (cache["rock" + seed] = { map: toTex(col), normal: toTex(normalFrom(h, N, 8), false) });
}
// Geldbündel
export function cashTex() {
  if (cache.cash) return cache.cash;
  const c = canvas(128), g = c.getContext("2d");
  g.fillStyle = "#7cb342"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#aed581"; g.fillRect(6, 6, 116, 116); g.fillStyle = "#558b2f"; g.fillRect(14, 14, 100, 100);
  g.fillStyle = "#c5e1a5"; g.beginPath(); g.arc(64, 64, 26, 0, 6.28); g.fill(); g.fillStyle = "#33691e"; g.font = "bold 36px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("€", 64, 66);
  g.fillStyle = "#fff8e1"; g.fillRect(0, 54, 128, 20); g.fillStyle = "#8d6e63"; g.font = "bold 12px sans-serif"; g.fillText("1000", 64, 64);
  return (cache.cash = toTex(c));
}
// Hubschrauber-Landeplatz
export function helipadTex() {
  const c = canvas(256), g = c.getContext("2d");
  g.fillStyle = "#37474f"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#ffeb3b"; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 100, 0, 6.28); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 130px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("H", 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Strahlenzeichen (Atom-Eisbrecher)
export function nukeTex() {
  const c = canvas(256), g = c.getContext("2d");
  g.fillStyle = "#ffd600"; g.beginPath(); g.arc(128, 128, 124, 0, 6.28); g.fill(); g.fillStyle = "#111";
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 100, i * 2.094 - .52, i * 2.094 + .52); g.closePath(); g.fill(); }
  g.fillStyle = "#ffd600"; g.beginPath(); g.arc(128, 128, 26, 0, 6.28); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(128, 128, 18, 0, 6.28); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Königsflagge
export function flagTex() {
  const c = canvas(256), g = c.getContext("2d"); g.fillStyle = "#1565c0"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#ffd54f";
  g.beginPath(); g.moveTo(70, 110); g.lineTo(70, 60); g.lineTo(100, 85); g.lineTo(128, 45); g.lineTo(156, 85); g.lineTo(186, 60); g.lineTo(186, 110); g.closePath(); g.fill();
  g.fillRect(0, 0, 256, 10); g.fillRect(0, 150, 256, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ================== Waldbaron-Texturen ==================
// Waldboden: Gras mit Moos, Nadeln und Laub
export function grassTex(seed = 101) {
  const k = "grass" + seed; if (cache[k]) return cache[k];
  const N = 512, n1 = fbm(N, seed, 6, 4), n2 = fbm(N, seed + 1, 4, 16);
  const col = colorFrom(N, i => { const v = .75 + n1[i] * .45 - n2[i] * .15; return [150 * v, 190 * v, 110 * v]; });
  const g = col.getContext("2d"), R = mul(seed + 5);
  for (let k2 = 0; k2 < 2600; k2++) { const x = R() * N, y = R() * N, a = R() * 6.28, l = 3 + R() * 6; g.strokeStyle = R() < .5 ? `rgba(40,80,20,${.25 + R() * .3})` : `rgba(200,230,140,${.15 + R() * .25})`; g.lineWidth = .8 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let k2 = 0; k2 < 120; k2++) { g.fillStyle = `rgba(${120 + R() * 60},${70 + R() * 40},20,.35)`; g.beginPath(); g.ellipse(R() * N, R() * N, 2 + R() * 3, 1 + R() * 2, R() * 3, 0, 6.28); g.fill(); }
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = n1[i] + n2[i] * .6;
  return (cache[k] = { map: toTex(col), normal: toTex(normalFrom(h, N, 5), false) });
}
// Erdweg
export function dirtTex() {
  if (cache.dirt) return cache.dirt;
  const N = 512, n1 = fbm(N, 131, 6, 4), n2 = fbm(N, 132, 3, 24);
  const col = colorFrom(N, i => { const v = .7 + n1[i] * .4 + n2[i] * .1; return [140 * v, 105 * v, 70 * v]; });
  const g = col.getContext("2d"), R = mul(133);
  for (let k = 0; k < 400; k++) { const v = 90 + R() * 80; g.fillStyle = `rgba(${v},${v * .9},${v * .8},.6)`; g.beginPath(); g.arc(R() * N, R() * N, .8 + R() * 2.4, 0, 6.28); g.fill(); }
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = n1[i] + n2[i];
  return (cache.dirt = { map: toTex(col), normal: toTex(normalFrom(h, N, 7), false) });
}
// Baumrinde (Graustufen, wird mit der Holzfarbe multipliziert); birke = weiß mit schwarzen Streifen
export function barkTex(birke = false) {
  const k = "bark" + birke; if (cache[k]) return cache[k];
  const N = 256, n = fbm(N, birke ? 141 : 142, 5, 4), h = new Float32Array(N * N);
  const col = colorFrom(N, i => { const x = i % N, y = (i / N) | 0; const furrow = birke ? 0 : Math.abs(Math.sin(x / N * 6.283 * 9 + n[i] * 6)); h[i] = birke ? n[i] : 1 - furrow * .8 + n[i] * .3; const v = birke ? 235 + n[i] * 20 : 120 + (1 - furrow) * 110 + n[i] * 30; return [v, v, v]; });
  if (birke) { const g = col.getContext("2d"), R = mul(9); for (let q = 0; q < 40; q++) { g.fillStyle = `rgba(20,20,20,${.5 + R() * .4})`; const y = R() * N; g.fillRect(R() * N, y, 8 + R() * 30, 1.5 + R() * 3); } }
  return (cache[k] = { map: toTex(col), normal: toTex(normalFrom(h, N, 6), false) });
}
// Laub / Nadeln (Graustufen-Struktur für die Baumkronen)
export function leafTex() {
  if (cache.leaf) return cache.leaf;
  const N = 256, n = fbm(N, 151, 5, 8), R = mul(152);
  const col = colorFrom(N, i => { const v = 170 + n[i] * 85; return [v, v, v]; });
  const g = col.getContext("2d"); for (let k = 0; k < 900; k++) { const v = R() < .5 ? 90 : 255; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.ellipse(R() * N, R() * N, 2 + R() * 3, 1 + R() * 1.5, R() * 3, 0, 6.28); g.fill(); }
  const px = g.getImageData(0, 0, N, N).data, h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = px[i * 4] / 255;
  return (cache.leaf = { map: toTex(col), normal: toTex(normalFrom(h, N, 4), false) });
}
// Karohemd
export function plaidTex(c1, c2) {
  const k = "plaid" + c1 + c2; if (cache[k]) return cache[k];
  const c = canvas(128), g = c.getContext("2d"); g.fillStyle = c1; g.fillRect(0, 0, 128, 128);
  g.globalAlpha = .55; g.fillStyle = c2; for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 12, 128); g.fillRect(0, i, 128, 12); }
  g.globalAlpha = .25; g.fillStyle = "#fff"; for (let i = 16; i < 128; i += 32) { g.fillRect(i, 0, 2, 128); g.fillRect(0, i, 128, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return (cache[k] = t);
}
// Schnittfläche eines Stamms mit Jahresringen
export function ringsTex(end) {
  const k = "rings" + end; if (cache[k]) return cache[k];
  const c = canvas(128), g = c.getContext("2d"); g.fillStyle = end; g.fillRect(0, 0, 128, 128);
  for (let r = 4; r < 64; r += 4 + Math.random() * 3) { g.strokeStyle = `rgba(90,50,20,${.25 + Math.random() * .25})`; g.lineWidth = 1 + Math.random(); g.beginPath(); g.arc(64 + Math.random() * 2, 64 + Math.random() * 2, r, 0, 6.28); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache[k] = t);
}
