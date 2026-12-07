// 2D-Symbole (Album, Menüs, Bildschirmtexte)
import { ITEMS } from "./data.js";

export function drawItemShape(g, t) {
  const it = ITEMS[t] || { col: "#8d6e63", end: "#d7a86e" };
  if (t === "brett") { g.fillStyle = "#d7a86e"; for (let i = 0; i < 3; i++) { g.fillRect(-11, -6 + i * 4.5, 22, 3.6); g.strokeStyle = "#8d6e63"; g.lineWidth = .6; g.strokeRect(-11, -6 + i * 4.5, 22, 3.6); } return; }
  if (t === "moebel") { g.fillStyle = "#8d5a2b"; g.fillRect(-7, -2, 14, 3); g.fillRect(-7, -11, 3, 20); g.fillRect(4, 0, 3, 9); g.fillRect(-7, 6, 3, 3); return; }
  // Stamm schräg von der Seite mit Schnittfläche
  g.save(); g.rotate(-.35);
  const gr = g.createLinearGradient(0, -6, 0, 6); gr.addColorStop(0, it.col); gr.addColorStop(.5, shade(it.col, 1.25)); gr.addColorStop(1, shade(it.col, .6));
  g.fillStyle = gr; g.fillRect(-11, -6, 20, 12);
  g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = .7; for (let i = -8; i < 8; i += 4) { g.beginPath(); g.moveTo(i, -6); g.lineTo(i + 2, 6); g.stroke(); }
  g.fillStyle = it.end; g.beginPath(); g.ellipse(9, 0, 4, 6, 0, 0, 6.28); g.fill(); g.strokeStyle = shade(it.col, .7); g.lineWidth = 1; g.stroke();
  g.strokeStyle = "rgba(90,50,20,.5)"; g.lineWidth = .6; for (const r of [1.5, 3, 4.5]) { g.beginPath(); g.ellipse(9, 0, r * .66, r, 0, 0, 6.28); g.stroke(); }
  g.fillStyle = shade(it.col, .85); g.beginPath(); g.ellipse(-11, 0, 4, 6, 0, Math.PI / 2, Math.PI * 1.5); g.fill();
  g.restore();
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const r = Math.min(255, ((n >> 16) & 255) * f), gg = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f); return `rgb(${r | 0},${gg | 0},${b | 0})`; }
const cache = {};
export function itemCanvas(t, px = 128) {
  const k = t + "@" + px; if (cache[k]) return cache[k];
  const c = document.createElement("canvas"); c.width = c.height = px; const g = c.getContext("2d");
  g.scale(px / 30, px / 30); g.translate(15, 15); drawItemShape(g, t);
  return (cache[k] = c);
}
