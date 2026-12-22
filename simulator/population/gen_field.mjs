// Born, Not Made, Population: the field. Places for bodies, spread evenly round the supply places. Writes field.json. Run: node gen_field.mjs
import fs from "fs"; import path from "path";
const here = path.dirname(new URL(import.meta.url).pathname);
let s = 11; const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LX = 50, LY = 38, D = 1.90, CLEAR = 3.05, EDGE = 1.0;
const st = [[-16, 9.5], [0, 10.5], [16, 9.5], [-8.5, 0], [8.5, 0], [-16, -9.5], [0, -10.5], [16, -9.5]];
const P = []; const N = 545;
while (P.length < N) { const p = [(R() - .5) * (LX - 2 * EDGE), (R() - .5) * (LY - 2 * EDGE)]; if (st.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > CLEAR)) P.push(p); }
for (let it = 0; it < 1500; it++) { const F = P.map(() => [0, 0]); let worst = 9;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d = Math.hypot(dx, dy) || 1e-6; worst = Math.min(worst, d); if (d < 2.3) { const k = (2.3 - d) * .22 / d; F[i][0] += dx * k; F[i][1] += dy * k; F[j][0] -= dx * k; F[j][1] -= dy * k; } }
  for (let i = 0; i < N; i++) { const p = P[i]; p[0] += F[i][0]; p[1] += F[i][1]; for (const q of st) { const dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy); if (d < CLEAR) { p[0] = q[0] + dx / d * CLEAR; p[1] = q[1] + dy / d * CLEAR; } }
    p[0] = Math.max(-LX / 2 + EDGE, Math.min(LX / 2 - EDGE, p[0])); p[1] = Math.max(-LY / 2 + EDGE, Math.min(LY / 2 - EDGE, p[1])); }
  if (it % 100 === 0 || it === 1499) console.log(it, worst.toFixed(3)); }
// heading: round the nearest supply place, softened by the others, so neighbors lie nearly side by side
const yaw = P.map((p) => { let cx = 0, cy = 0; for (const q of st) { const dx = p[0] - q[0], dy = p[1] - q[1], d2 = dx * dx + dy * dy, w = Math.exp(-d2 / 18), a = 2 * (Math.atan2(dy, dx) + Math.PI / 2); cx += w * Math.cos(a); cy += w * Math.sin(a); } cx += .02; const a = Math.atan2(cy, cx) / 2 + (R() - .5) * .2; return a + (R() < .5 ? Math.PI : 0); });
// places too near each other for two long bodies are found by the test, with the true outlines
const BL = 0.80, BW = 0.21, caps = (i) => [-1, -.5, 0, .5, 1].map((k) => [P[i][0] + k * (BL - BW) * Math.cos(yaw[i]), P[i][1] + k * (BL - BW) * Math.sin(yaw[i])]);
const gap = (i, j) => { let m = 9; for (const a of caps(i)) for (const b of caps(j)) m = Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1]) - 2 * BW); return m; };
for (let it = 0; it < 400; it++) { let bad = 0; for (let i = 0; i < N; i++) { let g = 9, best = yaw[i]; const nb = []; for (let j = 0; j < N; j++) if (j !== i && Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < 2.2) nb.push(j); const ev = () => Math.min(9, ...nb.map((j) => gap(i, j))); g = ev(); if (g < .12) { bad++; const y0 = yaw[i]; for (let k = 0; k < 12; k++) { yaw[i] = y0 + (R() - .5) * 1.6; const g2 = ev(); if (g2 > g) { g = g2; best = yaw[i]; } } yaw[i] = best; } } if (!bad) { console.log("clear after", it); break; } if (it === 399) console.log("still close", bad); }
let gm = 9; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) gm = Math.min(gm, Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < 2.2 ? gap(i, j) : 9); console.log("least gap between two double tail bodies at rest, m", gm.toFixed(3));
fs.writeFileSync(path.join(here, "field.json"), JSON.stringify({ size: [LX, LY], berths: 6, berth_r: 1.42, stations: st, sites: P.map((p, i) => [+p[0].toFixed(3), +p[1].toFixed(3), +yaw[i].toFixed(3)]) }));
