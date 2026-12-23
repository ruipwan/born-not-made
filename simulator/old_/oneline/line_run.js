/* line_run.js: the run of the page "One line": what the line does, when. No drawing here, so the same file is tested in Node.
   The physics is line.c, compiled to WebAssembly; it is computed live, every birth is a new one. Units: m, s, N. */
(function (root) {
"use strict";
const PIT = 0.0025, H = 1 / 900, SUB = 15, SOFT = 3e-5, STIFF = 0.02, CL = 0.007, KP = 96;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.get = () => s; return f; }
/* the code of a line: outline, and how soft the line is from the rim (0) to the middle (1). A child gets the row of the parent, read with small errors */
function firstCode() { return { a1: 0.15, a2: 0.15, b: 0.075, m: [1, 0, 0, 0] }; }
function misread(g, r) { const n = () => (r() + r() + r() - 1.5) * 1.15; return { a1: clamp(g.a1 * (1 + 0.07 * n()), 0.13, 0.168), a2: clamp(g.a2 * (1 + 0.07 * n()), 0.13, 0.168), b: clamp(g.b * (1 + 0.06 * n()), 0.066, 0.083), m: [1, clamp(g.m[1] + 0.2 * n(), -0.32, 0.32), clamp(g.m[2] + 0.17 * n(), -0.26, 0.26), clamp(g.m[3] + 0.12 * n(), -0.18, 0.18)] }; }
function softness(g, u) { return clamp(g.m[0] + g.m[1] * Math.cos(Math.PI * u) + g.m[2] * Math.cos(2 * Math.PI * u) + g.m[3] * Math.cos(3 * Math.PI * u), 0.45, 1.3); }
/* the line in the flat: from the middle to the rim in one spiral; the roof is the same way back */
function spiral(g) {
  const { a1, a2, b } = g, R1 = (a1 * a1 + b * b) / (2 * b), R2 = (a2 * a2 + b * b) / (2 * b), c1 = R1 - b, c2 = R2 - b, n = Math.floor(b / PIT), N = n * KP, X = new Float32Array(N), Y = new Float32Array(N), D = new Float32Array(N), L = new Float32Array(N);
  for (let k = 0; k < N; k++) { const d = Math.max(0.0008, b - PIT * (k / KP + 0.25)), t = (k % KP) / KP, up = t < 0.5, q = up ? 4 * t - 1 : 3 - 4 * t, s = Math.sign(q) * (1 - Math.pow(1 - Math.abs(q), 1.25)), t1 = Math.sqrt(Math.max((R1 - d) ** 2 - c1 * c1, 0)), t2 = Math.sqrt(Math.max((R2 - d) ** 2 - c2 * c2, 0)), x = s < 0 ? s * t2 : s * t1; const y = x < 0 ? Math.sqrt(Math.max((R2 - d) ** 2 - x * x, 0)) - c2 : Math.sqrt(Math.max((R1 - d) ** 2 - x * x, 0)) - c1; X[k] = x; Y[k] = (up ? 1 : -1) * Math.max(y, 0); D[k] = d; }
  for (let it = 0; it < 3; it++) { let px = X[0], py = Y[0]; for (let k = 1; k < N - 1; k++) { const x = X[k], y = Y[k]; X[k] = 0.5 * x + 0.25 * (px + X[k + 1]); Y[k] = 0.5 * y + 0.25 * (py + Y[k + 1]); px = x; py = y; } }
  for (let k = 1; k < N; k++) L[k] = L[k - 1] + Math.hypot(X[k] - X[k - 1], Y[k] - Y[k - 1]);
  return { N, X, Y, D, L, count: (front) => { let a = 0, e = N; while (a < e) { const m = (a + e) >> 1; if (D[m] >= front + 0.0006) a = m + 1; else e = m; } return a; } };
}
const STAGES = [["rest", "Rest", 3], ["stiff", "Stiff", 3], ["wind", "Wind", 24], ["bead", "Bead", 3.5], ["push", "Push", 6], ["breath", "First breath", 8], ["joined", "Joined", 9], ["over", "Handed on", 5], ["apart", "Apart", 4], ["grow", "Grow", 10]];
class Run {
  constructor(w, seed = 1) { this.w = w; if (w._initialize) w._initialize(); this.NJ = w.dim(0); this.NI = w.dim(1); this.NG = w.dim(3); this.reset(seed); }
  f32(p, n) { return new Float32Array(this.w.memory.buffer, p, n); }
  P(m) { return this.f32(this.w.ptr_p(m), 3 * this.w.nv(m)); } id(m) { return new Int32Array(this.w.memory.buffer, this.w.ptr_id(m), 2 * this.NJ * this.NI); } X(m) { return this.f32(this.w.ptr_X(m), this.NJ * this.NI); } Y(m) { return this.f32(this.w.ptr_Y(m), this.NJ * this.NI); } D(m) { return this.f32(this.w.ptr_D(m), this.NJ * this.NI); }
  cord(r) { return this.f32(this.w.ptr_cord(r), 3 * this.w.cordn(r)); }
  setCode(m, g) { for (let i = 0; i < this.NG; i++) this.w.setcode(m, i, softness(g, i / (this.NG - 1))); }
  reset(seed) { const w = this.w; this.seed = seed; this.r = rng(seed * 7919 + 13); this.gen = 1; this.t = 0; this.moved = 0; this.log = []; w.friction(0.12); w.turnoff(1); w.cordoff(0); w.cordoff(1); w.driveto(-1, 0, 0, 0, 0);
    let g = firstCode(); if (seed !== 1) for (let i = 0; i < 4; i++) g = misread(g, this.r); this.line = [g]; this.g = [g, null]; this.sp = [spiral(g), null]; this.front = [0, 0]; this.setCode(0, g); w.make(0, g.a1, g.a2, g.b, 0, 0.745, 0.012); w.hold(0, 0.02); w.setair(0, 0);
    for (let k = 0; k < 90; k++) { w.setair(0, ease(k / 70)); w.advance(SUB, H); }
    const n = 28, x0 = -w.get(0, 6) * 0.95; w.cordnew(0, n, CL, SOFT, 0.01, x0, 0, 0.012, 1, 0); w.cordbase(0, 2, 0, 0, 0, 1, 0, 0); for (let k = 0; k < 40; k++) w.advance(SUB, H);
    this.air = [1, 0]; this.phase = 0; this.phaseN = 0; this.laid = 0; this.beadAt = -1; this.go("rest"); }
  go(k) { this.stage = k; this.ts = 0; this.dur = STAGES.find((s) => s[0] === k)[2]; this.first = true; }
  sample(m, l, x, y) { const X = this.X(m), Y = this.Y(m), id = this.id(m), P = this.P(m), { NJ, NI } = this; x = clamp(x, X[0], X[(NJ - 1) * NI]); let a = 0, e = NJ - 1; while (e - a > 1) { const q = (a + e) >> 1; if (X[q * NI] <= x) a = q; else e = q; } const u = (x - X[a * NI]) / (X[(a + 1) * NI] - X[a * NI]), wd = Y[a * NI + NI - 1] * (1 - u) + Y[(a + 1) * NI + NI - 1] * u, t = clamp((y / wd + 1) / 2 * (NI - 1), 0, NI - 1.0001), i = Math.floor(t), v = t - i, o = [0, 0, 0]; for (const [j, ii, g] of [[a, i, (1 - u) * (1 - v)], [a + 1, i, u * (1 - v)], [a, i + 1, (1 - u) * v], [a + 1, i + 1, u * v]]) { const k = 3 * id[(l * NJ + j) * NI + ii]; o[0] += g * P[k]; o[1] += g * P[k + 1]; o[2] += g * P[k + 2]; } return o; }
  rear(m) { const id = this.id(m), P = this.P(m), o = [0, 0, 0]; for (let i = 0; i < this.NI; i++) for (let c = 0; c < 3; c++) o[c] += P[3 * id[i] + c] / this.NI; return o; }
  /* the arm slides through the bead until it has a length, no faster than v */
  reach(L, v = 1.2) { const d = L - this.w.cordlen(0); this.w.feed(0, clamp(d, -v / 60, v / 60)); }
  /* the cord follows the newborn: given out as it is pulled, never pushed after it (a pushed cord turns the newborn round) */
  follow(d) { const L = d * 1.006 + 0.003, l = this.w.cordlen(0); if (L > l) this.w.feed(0, Math.min(L - l, 0.6 / 60)); }
  breathe(m, ph, depth = 0.16) { this.air[m] = 1 - depth * (0.5 - 0.5 * Math.cos(ph)); this.w.setair(m, this.air[m]); }
  /* keep and give back a whole state: the memory of the engine and the numbers of the run */
  save() { const o = {}; for (const k of Object.keys(this)) if (!["w", "r", "sp"].includes(k)) o[k] = this[k]; return { mem: new Uint8Array(this.w.memory.buffer).slice(), js: JSON.stringify(o), sp: this.sp.slice(), r: this.r.get() }; }
  load(q) { new Uint8Array(this.w.memory.buffer).set(q.mem); for (const k of ["again", "free", "turn"]) this[k] = undefined; Object.assign(this, JSON.parse(q.js)); this.sp = q.sp.slice(); this.r = rng(q.r); }
  /* one picture: 1/60 s */
  tick() {
    const w = this.w, s = this.stage, dt = 1 / 60, F = this.first; this.first = false; const u = clamp(this.ts / this.dur, 0, 1); this.phase += dt * 2 * Math.PI / 4.6; let next = null;
    if (s !== "push" && s !== "breath") this.breathe(0, this.phase); 
    if (s === "rest") { if (u >= 1) next = "stiff"; }
    else if (s === "stiff") { w.cordstiff(0, Math.exp(lerp(Math.log(SOFT), Math.log(STIFF), ease(u * 1.3)))); this.reach(0.085, 0.16); if (u >= 1 && w.cordlen(0) < 0.1) next = "wind"; }
    else if (s === "wind") {
      if (F) { this.again = 0; const g = misread(this.g[0], this.r), f = 0.52 * g.b; this.g[1] = g; this.sp[1] = spiral(g); this.front[1] = f; this.setCode(1, g); w.make(1, g.a1, g.a2, g.b, f, 0.745, 0.012); w.kinem(1, 1); w.setair(1, 0); this.air[1] = 0; this.kN = this.sp[1].count(f); this.lenN = this.sp[1].L[this.kN - 1]; this.lx = Math.min(this.g[0].a1 - 0.03 - w.get(1, 5), 0.03); this.tip0 = Array.from(this.cord(0).slice(0, 3)); }
      w.lieon(1, 0, this.lx, 0, 0); const q = clamp((this.ts - 1) / (this.dur - 1), 0, 1), S = this.sp[1], z = q * 2 * this.lenN; this.laid = q; const layer = z > this.lenN ? 1 : 0, want = layer ? 2 * this.lenN - z : z; let a = 0, e = this.kN - 1; while (e - a > 1) { const m = (a + e) >> 1; if (S.L[m] <= want) a = m; else e = m; } this.at = layer ? 2 * this.kN - 1 - a : a; this.layer = layer; this.k = a;
      const p = this.sample(1, layer, S.X[a], S.Y[a]); p[2] += 0.0035; const h = ease(this.ts); const tp = h < 1 ? p.map((v, i) => lerp(this.tip0[i], v, h)) : p; w.cordtip(0, 1, tp[0], tp[1], tp[2]); const r = this.rear(0); this.reach(Math.hypot(tp[0] - r[0], tp[1] - r[1], tp[2] - r[2]) * 1.012 - 0.004, 3); this.tipNow = tp; if (q >= 1) next = "bead"; }
    else if (s === "bead") { w.lieon(1, 0, this.lx, 0, 0); if (F) this.tip0 = this.tipNow.slice(); const r1 = this.rear(1), r = this.rear(0), h = ease(this.ts / 1.1), tp = [lerp(this.tip0[0], r1[0] - 0.004, h), lerp(this.tip0[1], r1[1], h), lerp(this.tip0[2], r1[2] + 0.004, h) + 0.012 * Math.sin(Math.PI * h)]; w.cordtip(0, 1, tp[0], tp[1], tp[2]); this.reach(Math.hypot(tp[0] - r[0], tp[1] - r[1], tp[2] - r[2]) * 1.01 - 0.004, 3); this.beadAt = clamp((this.ts - 1.2) / 1.9, 0, 1); if (u >= 1) next = "push"; }
    else if (s === "push") { if (F) { if (!this.again) { w.kinem(1, 0); w.hold(1, 0.0015); w.cordtip(0, 3, 0, 0, 0); this.fmax = 0; this.air1 = 0; } else { this.air1 = this.air[1]; } this.xr0 = this.rear(1); } if (this.again) { this.air[1] = this.air1 * (1 - ease(this.ts / 1.5)); w.setair(1, this.air[1]); w.cordstiff(0, Math.exp(lerp(Math.log(SOFT), Math.log(STIFF), ease(this.ts)))); } const goal = this.g[0].a1 + 0.016 + 0.016 * this.again - w.get(1, 6) * 0.95, x = lerp(this.xr0[0], goal, ease(u * 1.08)); w.driveto(1, x, 0, 0, 0.8); const r1 = this.rear(1), r = this.rear(0); this.reach(Math.hypot(r1[0] - r[0], r1[1] - r[1]) * 1.012 - 0.004, 3); this.fmax = Math.max(this.fmax, w.driveforce()); if (u >= 1) { this.x0 = w.get(1, 0); next = "breath"; } }
    else if (s === "breath") { if (F) { w.driveto(-1, 0, 0, 0, 0); } w.cordstiff(0, Math.exp(lerp(Math.log(STIFF), Math.log(SOFT), ease(this.ts / 1.2)))); const a = ease((this.ts - 0.5) / 5); this.air[1] = a; w.setair(1, a); const r1 = this.rear(1), r = this.rear(0), d = Math.hypot(r1[0] - r[0], r1[1] - r[1]); this.follow(d);
      const out = r1[0] > this.g[0].a1 * 0.93, back = w.get(1, 0) < this.x0 - 0.012; if (!out && (back || this.ts > 10) && this.again < 3) { this.again++; next = "push"; } else if (u >= 1 && (out || this.ts > 14)) { this.log.push({ gen: this.gen, by: +(1000 * (w.get(1, 0) - this.x0)).toFixed(0), again: this.again, out, force: +this.fmax.toFixed(2) }); next = "joined"; } }
    else if (s === "joined") { this.breathe(1, this.phase); const r1 = this.rear(1), r = this.rear(0), d = Math.hypot(r1[0] - r[0], r1[1] - r[1]); this.follow(d); this.swim(0.12); if (u >= 1) next = "over"; }
    else if (s === "over") { this.breathe(1, this.phase); if (F) { w.cordbase(0, 0, 0, 0, 0, 0, 0, 0); const r1 = this.rear(1), y = w.get(1, 2); w.cordnew(1, 3, CL, SOFT, 0.01, r1[0], r1[1], r1[2] + 0.006, Math.cos(y), Math.sin(y)); w.cordbase(1, 3, 0, 0, 0, 1, 0, 0); this.free = 0; this.Lout = w.cordlen(0); } if (this.ts > 0.6 && !this.free) { const v = this.Lout / 3.2 / 60, L = w.cordlen(0); if (L > 0.02) { w.reel(0, v); if (w.cordlen(1) < 0.1) w.feed(1, v); } else { w.cordoff(0); w.cordtip(0, 0, 0, 0, 0); this.free = 1; } } if (u >= 1 && this.free) { next = "apart"; this.phaseN = this.phase; } }
    else if (s === "apart") { this.phaseN += dt * 2 * Math.PI / 3.6; this.breathe(1, this.phaseN); this.swim(0.2); if (u >= 1) next = "grow"; }
    else if (s === "grow") { if (F) this.f0 = this.front[1]; this.phaseN += dt * 2 * Math.PI / lerp(3.6, 4.6, u); this.breathe(1, this.phaseN); this.swim(0.3); this.front[1] = this.f0 * (1 - ease(u * 1.04)); if (this.front[1] < 1e-5) this.front[1] = 0; w.regrow(1, this.front[1]); if (w.cordlen(1) < 0.1 + 0.09 * u) w.feed(1, 0.012 / 60); if (u >= 1) { this.adopt(); next = "rest"; } }
    w.advance(SUB, H); this.ts += dt; this.t += dt; if (next) this.go(next);
  }
  /* every breath out of the newborn is a small jet at its rear tip: it moves ahead and turns away from the parent, until it is far enough */
  swim(far) { const w = this.w, x = w.get(1, 0), y = w.get(1, 1), d = Math.hypot(x, y), yaw = w.get(1, 2), ph = this.stage === "joined" || this.stage === "over" ? this.phase : this.phaseN, out = Math.max(0, Math.sin(ph)); if (d > this.g[0].a1 + far) return; let e = Math.atan2(y, x) - yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; const k = 0.0011 * out * Math.max(0.15, Math.cos(e)); w.impulse(1, k * Math.cos(yaw), k * Math.sin(yaw)); w.spin(1, 0.012 * out * clamp(e, -1, 1)); }
  adopt() { const w = this.w; this.turn = { x: w.get(1, 0), y: w.get(1, 1), yaw: w.get(1, 2) }; w.adopt(); w.hold(0, 0.02); this.g = [this.g[1], null]; this.sp = [this.sp[1], null]; this.front = [0, 0]; this.gen++; this.line.push(this.g[0]); this.phase = this.phaseN; this.beadAt = -1; this.laid = 0; }
  ok() { const p = this.P(0); let m = 0; for (let i = 0; i < p.length; i++) { if (!(Math.abs(p[i]) < 3)) return false; } return true; }
}
root.LINE = { Run, STAGES, PIT, KP, spiral, softness, firstCode, misread, ease, clamp, lerp };
if (typeof module !== "undefined") module.exports = root.LINE;
})(typeof window !== "undefined" ? window : globalThis);
