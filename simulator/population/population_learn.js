/* Born, Not Made, Population: the small model in every robot (browser and Node). No page code, no central control.
   Task: from five numbers felt in one contact, say how large the need of the other is, as a distribution over 8 levels.
   Net: 5 in, one tanh layer, softmax out. Adult 24 hidden units, newborn 4. Plain SGD.
   Distillation after Hinton, Vinyals, Dean 2015 (arXiv 1503.02531): soft targets at temperature T, gradient times T squared. */
(function (root) {
"use strict";
const IN = 5, OUT = 8, BIG = 24, SMALL = 4, TEMP = 2, MEM = 128, LESSON = 12, LR = 0.06, BATCH = 32;
const count = (H) => H * (IN + 1) + OUT * (H + 1);
function rng(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = (R) => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());

/* ---- what a contact feels like. ASSUMED: this rule is invented here, no robot has been measured.
   n: need of the other, 0 to 1. a, b: two traits of the body of the other (form, temper). me: form of the own body, the own skin changes what is felt. e: five random numbers, the noise. */
function feel(n, a, b, me, e, x) { const g = 1 + 0.5 * (me - 0.5), s = 0.15, N = 2 * n - 1, A = 2 * a - 1, B = 2 * b - 1;
  x[0] = g * 1.6 * N * A + s * e[0];       // pressure: rises with need in one form of body, falls in the other
  x[1] = g * 1.6 * N * B + s * e[1];       // rhythm of the pump: the same, by temper
  x[2] = g * A + s * e[2];                 // stiffness of the skin: tells the form
  x[3] = g * B + s * e[3];                 // warmth: tells the temper
  x[4] = g * 0.4 * N + s * e[4]; return x; }      // how long the other holds on: a weak direct sign

/* ---- the net: one flat array, weights in, bias in, weights out, bias out */
function net(H, R) { const w = new Float32Array(count(H)), k = H * IN; for (let i = 0; i < k; i++) w[i] = gauss(R) * 0.7; for (let i = 0; i < H; i++) w[k + i] = gauss(R) * 0.5; for (let i = 0; i < H * OUT; i++) w[k + H + i] = gauss(R) * 0.1; return { H, w }; }
const copy = (m) => ({ H: m.H, w: m.w.slice() });
/* the model grows: new hidden units with no say yet, so what is known stays the same (Net2Net idea, Chen et al. 2015) */
function widen(m, H, R) { const q = net(H, R), h = m.H; for (let i = 0; i < h; i++) { for (let j = 0; j < IN; j++) q.w[i * IN + j] = m.w[i * IN + j]; q.w[H * IN + i] = m.w[h * IN + i]; } const o = H * IN + H, p = h * IN + h; for (let k = 0; k < OUT; k++) { for (let i = 0; i < H; i++) q.w[o + k * H + i] = i < h ? m.w[p + k * h + i] : 0; q.w[o + H * OUT + k] = m.w[p + h * OUT + k]; } return q; }
const hid = new Float64Array(64), z = new Float64Array(OUT), pr = new Float64Array(OUT), er = new Float64Array(OUT);
function run(m, x) { const H = m.H, w = m.w, o = H * IN + H; for (let i = 0; i < H; i++) { let s = w[H * IN + i]; for (let j = 0; j < IN; j++) s += w[i * IN + j] * x[j]; hid[i] = Math.tanh(s); } for (let k = 0; k < OUT; k++) { let s = w[o + H * OUT + k]; for (let i = 0; i < H; i++) s += w[o + k * H + i] * hid[i]; z[k] = s; } }
function soft(T, p) { let mx = -1e9, s = 0; for (let k = 0; k < OUT; k++) if (z[k] > mx) mx = z[k]; for (let k = 0; k < OUT; k++) s += p[k] = Math.exp((z[k] - mx) / T); for (let k = 0; k < OUT; k++) p[k] /= s; return p; }
function guess(m, x) { run(m, x); soft(1, pr); let s = 0; for (let k = 0; k < OUT; k++) s += pr[k] * (k + 0.5) / OUT; return s; }      // mean of the distribution
const level = (n) => Math.min(OUT - 1, Math.max(0, Math.floor(n * OUT)));
/* one step on one item: {x, k} the true level, told by the other after the touch; or {x, p} the soft output of a teacher */
function learn(m, it) { const H = m.H, w = m.w, o = H * IN + H; run(m, it.x); let f = 1; if (it.p) { soft(TEMP, pr); for (let k = 0; k < OUT; k++) er[k] = pr[k] - it.p[k]; f = TEMP; /* T squared times the 1/T of the gradient */ } else { soft(1, pr); for (let k = 0; k < OUT; k++) er[k] = pr[k] - (k === it.k ? 1 : 0); }
  const lr = LR * f; for (let i = 0; i < H; i++) { let g = 0; for (let k = 0; k < OUT; k++) g += er[k] * w[o + k * H + i]; g *= (1 - hid[i] * hid[i]) * lr; for (let j = 0; j < IN; j++) w[i * IN + j] -= g * it.x[j]; w[H * IN + i] -= g; } for (let k = 0; k < OUT; k++) { const e = er[k] * lr; for (let i = 0; i < H; i++) w[o + k * H + i] -= e * hid[i]; w[o + H * OUT + k] -= e; } }

/* ---- the memory: 128 things learned, own touches and lessons together. When full, a new one takes the place of a random old one. Every item keeps o, the robot that first felt it */
const mind = (H, R) => ({ net: net(H, R), mem: [], n: 0 });
function keep(q, it, R) { if (q.mem.length < MEM) q.mem.push(it); else q.mem[Math.floor(R() * MEM)] = it; }
function rehearse(q, R, n = BATCH) { const m = q.mem; if (m.length) for (let i = 0; i < n; i++) learn(q.net, m[Math.floor(R() * m.length)]); }
/* what a teacher gives in one contact: 12 felt patterns out of the own memory, each with the full soft output of the teacher. hard: the control, the same patterns with only the most likely level */
function lesson(q, R, hard) { const L = []; for (let i = 0; i < LESSON && q.mem.length; i++) { const { x, o } = q.mem[Math.floor(R() * q.mem.length)]; run(q.net, x); if (hard) { let k = 0; for (let j = 1; j < OUT; j++) if (z[j] > z[k]) k = j; L.push({ x, k, o }); } else L.push({ x, p: soft(TEMP, new Float64Array(OUT)), o }); } return L; }

/* ---- the measure. 256 bodies that are never in the water, needs spread evenly. Empathy = 1 minus (mean squared error of the guess / mean squared error of always saying one half). 0: no better than that, 1: perfect */
const noise = (R) => [gauss(R), gauss(R), gauss(R), gauss(R), gauss(R)], TEST = (() => { const R = rng(90210), T = []; for (let i = 0; i < 256; i++) T.push({ n: (i + 0.5) / 256, a: R(), b: R(), e: noise(R) }); return T; })(), tx = new Float64Array(IN);
function empathy(m, me) { let e = 0, e0 = 0; for (const t of TEST) { feel(t.n, t.a, t.b, me, t.e, tx); const d = guess(m, tx) - t.n; e += d * d; e0 += (t.n - 0.5) ** 2; } return 1 - e / e0; }

const API = { IN, OUT, BIG, SMALL, TEMP, MEM, LESSON, LR, BATCH, count, rng, noise, feel, net, copy, widen, guess, level, learn, mind, keep, rehearse, lesson, empathy };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.LEARN = API;
})(typeof window !== "undefined" ? window : globalThis);
