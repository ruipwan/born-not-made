/* Born, Not Made, Whole process: the shared model of the page (browser and Node).
   Layout, schedule, arm programs, part paths, soft body states and the collision test all live here, so the page and
   the check script (check.mjs) evaluate the same state. Real time in seconds; world frame x right, y away from the viewer,
   z up, meters, z = 0 on the inner floor of a docked body (the tank floor at -0.015, the water at 0.0805). */
(function (root) {
"use strict";
const W = {};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const H = 3600, D2R = Math.PI / 180;
W.clamp = clamp; W.lerp = lerp; W.ease = ease;

/* ------------------------------------------------------------------ layout: one body in one tank (22 Dec: one head, one pair of tails, nothing else) */
const TANK = { x0: -1.65, x1: 2.15, y0: -1.30, y1: 1.32, zf: -0.015, zt: 0.57, th: 0.015 };
const HOME = { x: -0.75, y: -0.25, z: 0, yaw: 0 };      // where the body stands while it works and gives "birth": the port of tail B points to +x, into the open water
W.TANK = TANK; W.HOME = HOME;
let G = null, AR = null, BOWL = null;
function rot(yaw, p) { const c = Math.cos(yaw), s = Math.sin(yaw); return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]; }
function toWorld(pose, p) { const r = rot(pose.yaw, p); return [pose.x + r[0], pose.y + r[1], (pose.z || 0) + r[2]]; }
function toLocal(pose, w) { const d = [w[0] - pose.x, w[1] - pose.y, w[2] - (pose.z || 0)]; return rot(-pose.yaw, d); }
W.rot = rot; W.toWorld = toWorld; W.toLocal = toLocal;
// a tail docked at a port of a head at pose b: back port (head -x) or front port (head +x); the tail frame has its docking plane at x = 0 and faces the head
function dockAt(b, port, a) { a = a ?? BOWL.a; const p = toWorld(b, [port === "back" ? -a : a, 0, 0]); return { x: p[0], y: p[1], z: b.z || 0, yaw: b.yaw + (port === "back" ? 0 : Math.PI) }; }
W.dockAt = dockAt;

/* ------------------------------------------------------------------ the arm (Quilted page geometry, ranges of pentest.py) */
function fkArm(q, ext) {     // joint positions and tool tip in the tail frame
  const A = AR, B = A.base_tail, d = [Math.cos(q[0]), Math.sin(q[0])];
  const S = [B[0] + A.SF * d[0], B[1] + A.SF * d[1], B[2] + A.SZ];
  const E = [S[0] + A.L1 * Math.sin(q[1]) * d[0], S[1] + A.L1 * Math.sin(q[1]) * d[1], S[2] + A.L1 * Math.cos(q[1])];
  const Wr = [E[0] + A.L2 * Math.cos(q[2]) * d[0], E[1] + A.L2 * Math.cos(q[2]) * d[1], E[2] - A.L2 * Math.sin(q[2])];
  const Hd = [Wr[0] + A.STEM_F * d[0], Wr[1] + A.STEM_F * d[1], Wr[2] + A.HEAD_BOT];
  const Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * (ext || 0);
  return { B, S, E, W: Wr, H: Hd, tip: [Hd[0], Hd[1], Hd[2] - Ls], d };
}
function ikArm(p, ext) {     // tool tip p in the tail frame -> q, or null with the reason
  const A = AR, B = A.base_tail, dx = p[0] - B[0], dy = p[1] - B[1], r = Math.hypot(dx, dy), yaw = Math.atan2(dy, dx);
  const Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * (ext || 0);
  const rw = r - A.STEM_F, zw = p[2] - B[2] + Ls - A.HEAD_BOT, u = rw - A.SF, v = zw - A.SZ, dd = Math.hypot(u, v);
  const R = A.ranges_deg, ok = (q1, q2) => q1 >= Math.max(R.J1[0], W.J1MIN || 0) * D2R - 1e-6 && q1 <= R.J1[1] * D2R + 1e-6 && q2 >= R.J2[0] * D2R - 1e-6 && q2 <= R.J2[1] * D2R + 1e-6;
  if (Math.abs(yaw) > R.yaw[1] * D2R) return { q: null, why: "yaw" };
  if (dd > A.L1 + A.L2 || dd < Math.abs(A.L1 - A.L2)) return { q: null, why: "distance" };
  const phi = Math.atan2(u, v), beta = Math.acos(clamp((A.L1 * A.L1 + dd * dd - A.L2 * A.L2) / (2 * A.L1 * dd), -1, 1));
  for (const q1 of [phi - beta, phi + beta]) { const ex = A.L1 * Math.sin(q1), ez = A.L1 * Math.cos(q1), q2 = Math.atan2(-(v - ez), u - ex); if (ok(q1, q2)) return { q: [yaw, q1, q2], why: "" }; }
  return { q: null, why: "joint range" };
}
W.fkArm = fkArm; W.ikArm = ikArm;
const FOLD = [0, 30 * D2R, 75 * D2R];      // round 12: the seated arm rests leaning in (top 299 mm), so the upper lid can be low
let DRX = 0.105;      // where a part lies on the drawer of a tail, in the frame of the tail: 252 mm in front of the arm base (set in init from the place of the base)      // folded inside the tail: forearm down, tip 25 mm behind the face, 50 mm high

/* ------------------------------------------------------------------ schedule: real time in hours, built once by build() */
const T = {};    // named times (s)
W.T = T;
const ARMS = {};          // key -> {tail, prog: [{t, p, ext, q?}], notes}
const TAILS = {};         // key -> {path: [{t, pose}]}
const PARTS = [];         // {id, kind, size, mass, segs: [{t0, t1, frame, pos, yaw, bake?}]}
const EVENTS = [];        // {t, cell, text} for the log and the auto camera
const LANES = { body: [], ow: [] };     // {t0, t1, label}
W.ARMS = ARMS; W.TAILS = TAILS; W.PARTS = PARTS; W.EVENTS = EVENTS; W.LANES = LANES;

function lane(k, t0, t1, label, kind) { LANES[k].push({ t0, t1, label, kind: kind || "work" }); }
function ev(t, text) { EVENTS.push({ t, text }); }

/* a part: kind and size (m), mass (kg), electronic or not, sealed or not */
function part(id, kind, size, mass, o = {}) { const p = Object.assign({ id, kind, size, mass, segs: [], elec: false, sealed: false }, o); PARTS.push(p); return p; }
function seg(p, t0, t1, frame, pos, yaw, o = {}) { p.segs.push(Object.assign({ t0, t1, frame, pos, yaw: yaw || 0 }, o)); }

/* arm programs: a cursor per arm; moves in the tail frame of the arm's tail */
function armOf(key, tail) { ARMS[key] = { key, tail, prog: [], t: 0, hold: null }; return ARMS[key]; }
function key(a, t, p, ext = 0, o = {}) { const last = a.prog[a.prog.length - 1]; if (last && a.t > last.t + 1e-3 && t > a.t + 1e-3) a.prog.push({ t: a.t, p: last.p ? last.p.slice() : null, ext: last.ext, q: last.q ? last.q.slice() : undefined }); a.prog.push(Object.assign({ t, p: p ? p.slice() : null, ext }, o)); a.t = t; }
const SPEED = 0.05;     // m/s of the tool tip, ASSUMED (the DexArm prints at 150 mm/s per its distributor sheet; moves here are slower)
function moveTo(a, p, ext = 0, o = {}) { let last = a.prog[a.prog.length - 1]; if (a.t > last.t + 1e-3) { a.prog.push({ t: a.t, p: last.p ? last.p.slice() : null, ext: last.ext, q: last.q ? last.q.slice() : undefined }); last = a.prog[a.prog.length - 1]; } /* hold where it is until its next move begins */ const lp = last.p || tipOfQ(last.q, last.ext); const d = Math.hypot(p[0] - lp[0], p[1] - lp[1], p[2] - lp[2]); const dt = Math.max(1.5, d / SPEED) * (o.slow || 1);
  let ok = true; for (let k = 1; k < 10 && ok; k++) { const u = k / 10; ok = !!ikArm([lerp(lp[0], p[0], u), lerp(lp[1], p[1], u), lerp(lp[2], p[2], u)], lerp(last.ext || 0, ext, u)).q; }
  if (!ok && !o.draw) { const s2 = ikArm(p, ext); if (s2.q) { key(a, a.t + dt, null, ext, Object.assign({}, o, { q: s2.q, jointMove: 1 })); a.prog[a.prog.length - 1].pAfter = p.slice(); return a.t; } }      /* the straight line leaves the reach: move in joint space, which stays inside the ranges */
  key(a, a.t + dt, p, ext, o); return a.t; }
function wait(a, dt) { const last = a.prog[a.prog.length - 1]; key(a, a.t + dt, last.p, last.ext, { q: last.q }); return a.t; }
function foldArm(a, dt = 8) { key(a, a.t + dt, null, 0, { q: FOLD.slice() }); }
function tipOfQ(q, ext) { return fkArm(q, ext).tip; }
W.FOLD = FOLD;
// round 9: the travel pose. The corners of the eye stand at mid height, so a tail comes and goes with the arm laid low and forward: top 238 mm, the tool tip 110 mm up
const LOW = [0, 68.5 * D2R, 0]; W.LOW = LOW;
function awayW(k, t) { const A = TAILS[k] && TAILS[k].away; if (!A) return 0; let w = 0; for (const [t0, t1] of A) { if (t >= t0 - 5 && t <= t1 + 5) return 1; if (t > t0 - 30 && t < t0) w = Math.max(w, ease((t - (t0 - 30)) / 25)); if (t > t1 && t < t1 + 30) w = Math.max(w, ease((t1 + 30 - t) / 25)); } return w; }
W.awayW = awayW; W.tailAway = (k) => (TAILS[k] && TAILS[k].away) || [];

/* ------------------------------------------------------------------ frames: where a part's pose is expressed */
// "w" world; "b1".."b3" bowl frames; "tA".."tF", "tP", "tN" tail frames; "tip:A" the tool tip of arm A; "nb:N3" the newborn's frame
// "w" world; "b1" the head of the body; "tA", "tB" the frames of the two tails; "tip:A" the tool tip of arm A
W.frame = function (S, f) {
  if (f === "w") return { x: 0, y: 0, z: 0, yaw: 0 };
  if (f === "b1") return S.P;
  if (f[0] === "t" && f[1] !== "i") return S.tails[f.slice(1)];
  if (f.startsWith("tip:")) { const a = S.arms[f.slice(4)]; return a ? { x: a.tipW[0], y: a.tipW[1], z: a.tipW[2], yaw: a.yawW } : null; }
  return null;
};

/* ------------------------------------------------------------------ the build of the whole run */
W.init = function (geom, bake) {
  G = geom; AR = G.arm; if (typeof process !== 'undefined' && process.env && process.env.BNM_J1MIN) W.J1MIN = +process.env.BNM_J1MIN; if (typeof process !== 'undefined' && process.env && process.env.BNM_BSHIFT) AR.base_tail = [AR.base_tail[0] + +process.env.BNM_BSHIFT, AR.base_tail[1], AR.base_tail[2]]; BOWL = G.forms.parent; W.G = G; W.BAKE = bake || {}; DRX = AR.base_tail[0] + 0.252 + ((typeof process !== 'undefined' && process.env && +process.env.BNM_DRX) || 0); W.DRX = DRX;
  W.buildPath(); build();
  TAILS.A.away = []; TAILS.B.away = [[T.bU, T.nd1]];
  // the rule of the arm: a tail that is not seated carries the arm folded low; the arm unfolds after the tail has seated and folds before the tail lets go (25 s each)
  ev(T.bU - 30, "The arm of tail B folds low"); ev(T.nd1 + 5, "Tail B is seated: the arm unfolds into the new head"); EVENTS.sort((p, q) => p.t - q.t);
};

function build() {
  for (const k in LANES) LANES[k].length = 0; PARTS.length = 0; EVENTS.length = 0;
  for (const k of ["A", "B"]) TAILS[k] = { path: [] };
  const tp = (k, t, pose) => TAILS[k].path.push({ t, pose: Object.assign({ z: 0 }, pose) });
  tp("B", 0, dockAt(HOME, "front"));      // tail A never leaves the head: its pose follows the body
  for (const k of ["A", "B"]) armOf(k, k);
  for (const k in ARMS) key(ARMS[k], 0, null, 0, { q: FOLD.slice() });
  const A = ARMS.A, B = ARMS.B;

  /* head frame points as seen from a tail docked at a port: tail frame x = a + head x for the back port, a - head x for the front port */
  const a = BOWL.a;
  const fromBack0 = (p) => [a + p[0], p[1], p[2]], fromFront0 = (p) => [a - p[0], -p[1], p[2]];
  let BX = -0.02;      // the board lies 20 mm toward tail A, so arm A reaches its far edge
  const fromBack = (p) => fromBack0([p[0] + BX, p[1], p[2]]), fromFront = (p) => fromFront0([p[0] + BX, p[1], p[2]]);
  W.BX = BX;
  const drawer = (i, n = 6) => [DRX, -0.045 + 0.09 * (i % n) / (n - 1), 0.124];      // the drawer: a tray that slides out of the tail face over the lip

  /* ================================================= the circuit (the head is still dry) */
  const c1 = (h) => h * H;
  T.c1_sheet = c1(0.04);
  const sheet = part("sheet", "polyimide sheet, 100 x 70 x 0.13 mm (sources A2.3, A2.4)", [0.100, 0.070, 0.0013], 0.002, { src: "drawer of tail A", dst: "tray on the floor of the head" });
  const tray = [0, 0, 0.010];    // a printed tray 10 mm high on the floor: the cup reaches 5 mm lower at the middle of the bowl (reach band)
  seg(sheet, 0, T.c1_sheet, "tA", drawer(0), 0);
  // A takes the sheet from its drawer and lays it on the tray
  wait(A, T.c1_sheet - 30); moveTo(A, [drawer(0)[0], 0, 0.15]); moveTo(A, drawer(0).map((v, i) => i === 2 ? v + 0.003 : v)); const tg = wait(A, 2);
  seg(sheet, T.c1_sheet, tg, "tA", drawer(0), 0);
  moveTo(A, fromBack([0, 0, 0.06])); moveTo(A, fromBack([0, 0, tray[2] + 0.006])); const tr = wait(A, 2);
  seg(sheet, tg, tr, "tip:A", [0, 0, -0.0007], 0, { carried: "A" });
  seg(sheet, tr, 1e9, "b1", [BX, 0, tray[2] + 0.0007], 0, { bake: "sheet_drop" });
  lane("body", 0, tr, "sheet from the drawer");
  // traces: the one nozzle writes silver lines (0.75 mm, LaserFactory class), ASSUMED 5 mm/s
  T.c1_tr0 = tr + 20; const traces = traceLines(); let t = T.c1_tr0; moveTo(A, fromBack([traces[0][0][0], traces[0][0][1], 0.03]), 1);
  for (const L of traces) { moveTo(A, fromBack([L[0][0], L[0][1], tray[2] + 0.0025]), 1); for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); key(A, A.t + d / 0.005, fromBack([q[0], q[1], tray[2] + 0.0025]), 1, { draw: "silver" }); } moveTo(A, fromBack([L[L.length - 1][0], L[L.length - 1][1], tray[2] + 0.012]), 1); }
  T.c1_tr1 = A.t; lane("body", T.c1_tr0, T.c1_tr1, "silver traces"); ev(T.c1_tr0, "Arm A writes the silver traces with the one nozzle");
  W.TRACES = traces;
  // sockets on the 1.27 mm lattice: B brings each strip from the drawer to the overlap, A presses them (the floor takes the press: one arm)
  const sockets = socketSites(); T.c1_so0 = T.c1_tr1 + 10;
  B.t = T.c1_so0 - 40; key(B, B.t, null, 0, { q: FOLD.slice() });
  let ti = T.c1_so0;
  sockets.forEach((s, i) => {
    const P = part("so" + i, "socket for a " + s.kind + " tile, 1.27 mm lattice", [s.w + 0.0016, s.h + 0.0016, 0.0022], 0.0004, { src: "tape in the drawer of tail B", dst: "board, socket " + (i + 1) });
    seg(P, 0, ti, "tB", drawer(i), 0);
    // B: drawer -> overlap point (bowl x +0.03, y offset) and lets go onto a hand over pad
    B.t = Math.max(B.t, ti); moveTo(B, [drawer(i)[0], drawer(i)[1], 0.15]); moveTo(B, drawer(i).map((v, k) => k === 2 ? v + 0.0025 : v)); const g0 = wait(B, 1.5);
    seg(P, ti, g0, "tB", drawer(i), 0);
    const hand = [0.03, -0.04 + 0.01 * (i % 3), tray[2] + 0.004];
    moveTo(B, fromFront([hand[0], hand[1], 0.05])); moveTo(B, fromFront([hand[0], hand[1], hand[2] + 0.0025])); const g1 = wait(B, 1.5);
    seg(P, g0, g1, "tip:B", [0, 0, -0.0012], 0, { carried: "B" }); seg(P, g1, g1 + 1, "b1", [hand[0] + BX, hand[1], hand[2]], 0, { bake: "socket_drop" });
    moveTo(B, fromFront([hand[0], hand[1], 0.06])); foldArm(B, 6);
    // A: takes it from the pad and presses it on its lattice site
    A.t = Math.max(A.t, g1 + 24); moveTo(A, fromBack([hand[0], hand[1], 0.04])); moveTo(A, fromBack([hand[0], hand[1], hand[2] + 0.0025])); const g2 = wait(A, 1.5);
    seg(P, g1 + 1, g2, "b1", [hand[0] + BX, hand[1], hand[2]], 0);
    const site = [s.x, s.y, tray[2] + 0.0013 + 0.0011];
    moveTo(A, fromBack([site[0], site[1], 0.04])); moveTo(A, fromBack([site[0], site[1], site[2] + 0.0025])); const g3 = wait(A, 3, { press: 1.5 });
    seg(P, g2, g3, "tip:A", [0, 0, -0.0012], 0, { carried: "A" }); seg(P, g3, 1e9, "b1", [site[0] + BX, site[1], site[2]], 0, { bake: "socket_seat" });
    moveTo(A, fromBack([site[0], site[1], 0.035])); moveTo(A, fromBack([-0.11, 0, 0.07]));
    ti = Math.max(B.t, A.t + 2);
  });
  T.c1_so1 = A.t; lane("body", T.c1_so0, T.c1_so1, "sockets on the lattice"); ev(T.c1_so0, "Arm B brings the sockets, arm A presses them on the 1.27 mm lattice");
  // tiles: A picks each from tape in its own drawer with the cup and seats it (one arm)
  T.c1_ti0 = A.t + 10; A.t = T.c1_ti0;
  sockets.forEach((s, i) => {
    if (s.kind === "core") return;
    const P = part("ti" + i, s.label, [s.w, s.h, 0.0015], 0.0003, { elec: true, src: "tape in the drawer of tail A", dst: "socket " + (i + 1) });
    const dpos = drawer(i + 2); seg(P, 0, A.t, "tA", dpos, 0);
    moveTo(A, [dpos[0], dpos[1], 0.15]); moveTo(A, dpos.map((v, k) => k === 2 ? v + 0.002 : v)); const g0 = wait(A, 1.5);
    seg(P, A.t - 1.5 - 3, g0, "tA", dpos, 0);
    const site = [s.x, s.y, tray[2] + 0.0013 + 0.0022 + 0.00075];
    moveTo(A, fromBack([site[0], site[1], 0.04])); moveTo(A, fromBack([site[0], site[1], site[2] + 0.002])); const g1 = wait(A, 2.5);
    seg(P, g0, g1, "tip:A", [0, 0, -0.00075], 0, { carried: "A" }); seg(P, g1, 1e9, "b1", [site[0] + BX, site[1], site[2]], 0, { bake: "tile_seat" });
    moveTo(A, fromBack([site[0], site[1], 0.035]));
  });
  T.c1_ti1 = A.t; lane("body", T.c1_ti0, T.c1_ti1, "tiles into the sockets"); ev(T.c1_ti0, "Arm A seats the tiles: sensors first, so the form of the newborn starts here");
  // the core: the flexible core laminated (A); the bought module: B carries it, A presses, B holds the sheet flat beside the connector
  const core = sockets.find((s) => s.kind === "core" && s.w > 0.02);
  const flex = part("flexrv", "flexible core, Flex-RV class (fiction with a footing: Ozer et al. 2024)", [0.009, 0.006, 0.0005], 0.0001, { elec: true, src: "drawer of tail A", dst: "the pads on the board" });
  seg(flex, 0, A.t, "tA", drawer(5), 0); moveTo(A, [drawer(5)[0], drawer(5)[1], 0.15]); moveTo(A, drawer(5).map((v, k) => k === 2 ? v + 0.001 : v)); const f0 = wait(A, 1.5);
  seg(flex, A.t - 5, f0, "tA", drawer(5), 0);
  const fs = [-0.036, 0.028, tray[2] + 0.0013 + 0.00025]; moveTo(A, fromBack([fs[0], fs[1], 0.04])); moveTo(A, fromBack([fs[0], fs[1], fs[2] + 0.0005])); const f1 = wait(A, 6, { press: 2.0 });
  seg(flex, f0, f1, "tip:A", [0, 0, -0.00025], 0, { carried: "A" }); seg(flex, f1, 1e9, "b1", [fs[0] + BX, fs[1], fs[2]], 0); moveTo(A, fromBack([fs[0], fs[1], 0.05]));
  const cm5 = part("cm5", "Compute Module 5 class module, 55 x 40 x 4.7 mm (bought: a 16 nm chip cannot be made here)", [0.055, 0.040, 0.0047], 0.015, { elec: true, src: "drawer of tail B", dst: "the two connectors on the board" });
  moveTo(A, fromBack([-0.11, 0, 0.07])); T.c1_cm0 = A.t + 5; B.t = Math.max(B.t, T.c1_cm0); /* A steps back while B carries the module in */ seg(cm5, 0, B.t, "tB", drawer(3), 0);
  moveTo(B, [drawer(3)[0], drawer(3)[1], 0.16]); moveTo(B, drawer(3).map((v, k) => k === 2 ? v + 0.0047 : v)); const m0 = wait(B, 1.5);
  seg(cm5, B.t - 5, m0, "tB", drawer(3), 0);
  const ms = [core.x, core.y, tray[2] + 0.0013 + 0.0015 + 0.00235];
  moveTo(B, fromFront([ms[0], ms[1], 0.05])); moveTo(B, fromFront([ms[0], ms[1], ms[2] + 0.0055])); const m1 = wait(B, 2);
  seg(cm5, m0, m1, "tip:B", [0, 0, -0.00235], 0, { carried: "B" }); seg(cm5, m1, m1 + 1.2, "b1", [ms[0] + BX, ms[1], ms[2] + 0.003], 0, { bake: "cm5_drop" });
  // B moves to hold the sheet flat beside the connector; A comes and presses
  const hold = [ms[0] + 0.046, 0.028, tray[2] + 0.0013 + 0.0006];      // the corner of the sheet beside the module: the two heads stand 16 mm apart
  moveTo(B, fromFront([hold[0], hold[1], 0.03])); moveTo(B, fromFront([hold[0], hold[1], hold[2] + 0.0008])); const hb = B.t;
  A.t = Math.max(A.t, m1 + 3); moveTo(A, fromBack([ms[0], ms[1], 0.04])); moveTo(A, fromBack([ms[0], ms[1], ms[2] + 0.003 + 0.0023])); const p0 = Math.max(A.t, hb);
  A.t = p0; key(A, p0 + 6, fromBack([ms[0], ms[1], ms[2] + 0.0023]), 0, { press: 4.0 }); key(A, p0 + 9, fromBack([ms[0], ms[1], ms[2] + 0.0023]), 0, { press: 4.0 });
  seg(cm5, m1 + 1.2, p0, "b1", [ms[0] + BX, ms[1], ms[2] + 0.003], 0); seg(cm5, p0, p0 + 6, "b1", [ms[0] + BX, ms[1], ms[2] + 0.003], 0, { lin: [ms[0] + BX, ms[1], ms[2]] }); seg(cm5, p0 + 6, 1e9, "b1", [ms[0] + BX, ms[1], ms[2]], 0);
  B.t = Math.max(B.t, p0); key(B, p0 + 9, fromFront([hold[0], hold[1], hold[2] + 0.0008]), 0, { press: 1.0 });
  T.c1_press = p0; moveTo(A, fromBack([ms[0], ms[1], 0.05])); moveTo(B, fromFront([hold[0], hold[1], 0.05])); foldArm(B, 8);
  T.c1_cm1 = Math.max(A.t, B.t); lane("body", T.c1_cm0, T.c1_cm1, "core: made and bought, two arms"); ev(T.c1_press - 20, "Two arms: B holds the sheet flat beside the connector while A presses the bought module");
  // seal: A prints Ecoflex 00-30 over the board; it cures 4 h before the pod may meet water or gel
  T.c1_se0 = T.c1_cm1 + 20; A.t = T.c1_se0; const seal = sealPath();
  for (const L of seal) { moveTo(A, fromBack([L[0][0], L[0][1], tray[2] + 0.010]), 1); for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); key(A, A.t + d / 0.017, fromBack([q[0], q[1], tray[2] + 0.010]), 1, { draw: "seal" }); } }
  W.SEAL = seal; T.c1_se1 = A.t; moveTo(A, fromBack([0, 0, 0.08]), 0); foldArm(A, 10);
  T.c1_cure1 = T.c1_se1 + 4 * H;
  lane("body", T.c1_se0, T.c1_se1, "seal (Ecoflex 00-30)"); lane("body", T.c1_se1, T.c1_cure1, "seal cures, 4 h", "cure"); ev(T.c1_se0, "The board is sealed in silicone: the pod. Nothing electronic ever meets water or gel");
  // B takes the pod into its drawer
  const pod = part("pod", "pod: the sealed board of the newborn (Feeler: three flow sensor tiles), 100 x 70 x 12 mm", [0.104, 0.074, 0.012], 0.085, { elec: true, sealed: true, src: "the head", dst: "the open floor panel of the pack" });
  W.POD = pod; T.pod_seal = T.c1_se1;
  seg(pod, T.c1_se1, T.c1_cure1 + 60, "b1", [BX, 0, tray[2] + 0.006], 0);
  B.t = T.c1_cure1; key(B, B.t, null, 0, { q: FOLD.slice() }); moveTo(B, fromFront([0, 0, 0.05])); moveTo(B, fromFront([0, 0, tray[2] + 0.0125])); const q0 = wait(B, 2);
  moveTo(B, fromFront([0, 0, 0.09])); moveTo(B, [DRX - 0.005, 0, 0.15]); moveTo(B, [DRX, 0, 0.142]); const q1 = wait(B, 2);
  seg(pod, T.c1_cure1 + 60, q0, "b1", [BX, 0, tray[2] + 0.006], 0); seg(pod, q0, q1, "tip:B", [0, 0, -0.006], 0, { carried: "B" });
  seg(pod, q1, q1 + 20, "tB", [DRX, 0, 0.136], 0); seg(pod, q1 + 20, 1e9, "tB", [-0.01, 0, 0.136], 0, { lin0: [DRX, 0, 0.136] });     // the drawer slides back in with the pod
  foldArm(B, 8); T.pod_up = B.t;
  // the tray leaves with arm A, so nothing lies in the way when the gel comes in
  const tp0 = part("tray", "printed tray, 120 x 90 x 10 mm", [0.120, 0.090, 0.010], 0.06, { src: "floor of the head", dst: "drawer of tail A" }); seg(tp0, 0, T.pod_up + 5, "b1", [BX, 0, 0.005], 0);
  A.t = T.pod_up + 5; key(A, A.t, null, 0, { q: FOLD.slice() }); moveTo(A, fromBack([0, 0, 0.05])); moveTo(A, fromBack([0, 0, 0.0105])); { const g = wait(A, 2); seg(tp0, T.pod_up + 5, g, "b1", [BX, 0, 0.005], 0); moveTo(A, fromBack([0, 0, 0.09])); moveTo(A, [DRX - 0.005, 0, 0.15]); moveTo(A, [DRX, 0, 0.135]); const h = wait(A, 2); seg(tp0, g, h, "tip:A", [0, 0, -0.0055], 0, { carried: "A" }); seg(tp0, h, h + 20, "tA", [DRX, 0, 0.1295], 0); seg(tp0, h + 20, 1e9, "tA", [-0.01, 0, 0.1295], 0, { lin0: [DRX, 0, 0.1295] }); }
  foldArm(A, 8); T.tray_up = A.t + 25;
  // sealed in, the sheet, the sockets, the tiles and the module are the pod: they no longer exist as loose parts
  for (const p of PARTS) if (p !== pod && p.id !== "tray") for (const q of p.segs) q.t1 = Math.min(q.t1, T.c1_se1);
  BX = 0;
  /* ================================================= the gel: tank water and a thickener, pumped into the empty head */
  T.gel0 = T.tray_up + 30; T.gel1 = T.gel0 + G.forms.parent.gel_L[0] / 0.5 * 60;      // 0.5 L/min, the diaphragm pump of the bowl study (ASSUMED class)
  lane("body", T.gel0, T.gel1, "gel fills the head"); ev(T.gel0, "Gel fills the head: " + G.forms.parent.gel_L[0] + " L of tank water with a thickener");

  /* ================================================= the head print, the pod in the wall, the cure */
  const P3 = G.feed.head;
  T.hp0 = T.gel1 + 300; T.hp1 = T.hp0 + P3.total_h * H; const PLY = G.fold.pack_layers || null, NLY = PLY ? PLY.length : 18; T.layer = (T.hp1 - T.hp0) / NLY;
  T.pod_in = T.hp0 + (G.fold2.pod_layer + 0.5) * T.layer;          // the pod goes into layer 2 (the floor third lies at the bottom of the pack)
  // the two arms print their halves layer by layer: one pass per layer drawn from a toolpath; the bead speed is real, the passes shown are sampled
  W.PACK = { t2: G.fold.layer_mm / 1000, L: G.fold.two_arms.pack_x_mm[1] * 2 / 1000, W: G.fold.pack_mm[1] / 1000, Hh: G.fold.pack_mm[2] / 1000, layers: NLY, list: PLY, t: (G.fold.layer_mm || 4.4) / 1000 };
  for (const [arm, side] of [[A, -1], [B, 1]]) {
    arm.t = T.hp0 - 60; key(arm, arm.t, null, 0, { q: FOLD.slice() });
    const conv = side < 0 ? fromBack : fromFront;
    for (let l = 0; l < NLY; l++) {
      const tl0 = T.hp0 + (l + (side > 0 ? 0.5 : 0)) * T.layer * 0.97, z = PLY ? PLY[l][2] + 0.6 * W.PACK.t : (G.fold.pack_z0_mm || 0) / 1000 + (l + 0.6) * (G.fold.pack_mm[2] / 1000 / 18), half = layerPath(side, PLY[l]);      // B half a layer behind A: the two heads never meet at the seam; B comes to the seam about 28 min after A, inside the pot life of 45 min
      const tp0 = Math.max(arm.t + 2, tl0); arm.t = tp0 - 1; moveTo(arm, conv([half[0][0], half[0][1], z + 0.006]), 1);
      // the pod: B lifts it from its drawer and presses it into the fresh bed in layer 2, within the pot life (45 min, Dragon Skin 30)
      if (side > 0 && l === G.fold2.pod_layer) { const tq = T.pod_in; arm.t = Math.max(arm.t, tq - 120); moveTo(arm, [DRX, 0, 0.16]); moveTo(arm, [DRX, 0, 0.1485]); const r0 = wait(arm, 2);
        pod.segs[pod.segs.length - 1].t1 = tq - 200;      // the pod lay in the drawer until now (its open ended segment hid the ones below: the first match wins)
        seg(pod, tq - 200, tq - 120, "tB", [-0.01, 0, 0.136], 0, { lin: [DRX, 0, 0.136] }); seg(pod, tq - 120, r0, "tB", [DRX, 0, 0.136], 0);
        const bed = [0.012, 0, PLY[l][2] + 0.0015]; moveTo(arm, fromFront([bed[0], bed[1], 0.06])); moveTo(arm, fromFront([bed[0], bed[1], bed[2] + 0.012])); const r1 = wait(arm, 4, { press: 1.2 });
        seg(pod, r0, r1, "tip:B", [0, 0, -0.006], 0, { carried: "B" }); seg(pod, r1, r1 + 6, "b1", [bed[0], bed[1], bed[2] + 0.006], 0, { bake: "pod_bed" }); seg(pod, r1 + 6, 1e9, "b1", [bed[0], bed[1], bed[2] + 0.006 - 0.004], 0, { inwall: 1 });
        moveTo(arm, fromFront([bed[0], bed[1], 0.06])); T.pod_pressed = r1; ev(r0 - 30, "Arm B presses the pod into a fresh silicone bed in the wall; the next layers print over it");
        moveTo(arm, conv([half[0][0], half[0][1], z + 0.006]), 1); }
      // the pass, compressed to keys every 25 mm
      const step = Math.max(1, Math.floor(half.length / 40)); let tk = Math.max(arm.t, tl0);
      key(arm, tk, conv([half[0][0], half[0][1], z + 0.002]), 1);
      for (let i = step; i < half.length; i += step) { const p = half[i - step], q = half[i]; tk += (Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.017) * (T.layer / (pathLen(half) / 0.017)) * 0.95; key(arm, tk, conv([q[0], q[1], z + 0.002]), 1, { draw: "bead", layer: l, side }); }
      moveTo(arm, conv([half[half.length - 1][0], half[half.length - 1][1], z + 0.006]), 1);
      if (l < NLY - 1) { const xb = side * 0.095, y1 = half[half.length - 1][1], y0 = layerPath(side, PLY[l + 1])[0][1]; moveTo(arm, conv([xb, y1, z + 0.02]), 1); moveTo(arm, conv([xb, y0, z + 0.02]), 1); }      // back to the start of the next panel on its own side: the two heads never cross in the middle
    }
    foldArm(arm, 12);
  }
  // the feed (round of 21 Dec): two pouches in the stern of each tail, filled once for both jobs; one twin gear pump; no swaps
  lane("body", T.hp0, T.hp1, "head print, two arms, " + (P3.silicone_mL / 1000).toFixed(2) + " L"); ev(T.hp0, "Both arms print the next head folded flat in the gel, one half each");
  T.cure0 = T.hp1; T.cure1 = T.cure0 + 16 * H; lane("body", T.cure0, T.cure1, "cure, 16 h (Dragon Skin 30)", "cure");
  // ================================================= the "birth" from one side (22 Dec): tail B lets go and leaves the port open. The cup of arm A sits on the valve at the stern of the folded newborn and gives
  // the air. The body fills from the bow: the part that has come over the lip swells to full width outside, the rest waits gathered inside. Arm A follows the stern to the end of its reach (+33 mm);
  // from there the cord (a sleeve at the stern, filled by the same air) grows and keeps pushing until the weight outside draws the last part over the lip. Nothing pulls from outside.
  const BI = G.birth, d3 = dockAt(HOME, "front"), yE = STAD.cy + STAD.r + echOff(1);
  T.bi0 = T.cure1; T.bU = T.bi0 + 40; T.bOut = T.bU + 60; T.bPark = T.bOut + 120; const PARKB = W.PARKB = { x: 1.55, y: yE, yaw: Math.PI };
  tp("B", T.bU, d3); tp("B", T.bOut, { x: d3.x + 0.85, y: d3.y, yaw: Math.PI }); tp("B", T.bPark, PARKB);
  T.air0 = T.bPark + 10; T.s1a = T.air0 + 60; T.draw1 = T.s1a + BI.adv_total / 0.0014; T.free = T.draw1 + 20;
  const advAt = W.advAt = (t) => { const u = clamp((t - T.s1a) / (T.draw1 - T.s1a), 0, 1); return BI.adv_total * u * u * u * (10 - 15 * u + 6 * u * u); };
  const when = (adv) => { let lo = T.s1a, hi = T.draw1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (advAt(m) < adv) lo = m; else hi = m; } return hi; };
  T.pushEnd = when(BI.adv_push); T.cordOff = when(BI.adv_lip);
  const valve = W.valveAt = (t) => { const st = W.pathAt(W.sOfX(BI.stern0) + advAt(t)), up = ease((t - T.air0) / (T.s1a - T.air0)); return [st[0] - 0.006, 0, st[1] + 0.035 - (BI.z_float - 0.006) * (1 - up) * (advAt(t) > 0 ? 0 : 1)]; };
  A.t = T.air0 - 40; key(A, A.t, null, 0, { q: FOLD.slice() }); { const v0 = valve(T.air0); moveTo(A, fromBack([v0[0], 0, v0[2] + 0.05])); moveTo(A, fromBack(v0)); key(A, T.air0, fromBack(v0), 0); }
  for (let k = 1; k <= 4; k++) { const t = lerp(T.air0, T.s1a, k / 4); key(A, t, fromBack(valve(t)), 0, { push: "air" }); }
  for (let k = 1; k <= 14; k++) { const t = lerp(T.s1a, T.pushEnd, k / 14); key(A, t, fromBack(valve(t)), 0, { push: "push" }); }
  { const h = valve(T.pushEnd); key(A, T.cordOff, fromBack(h), 0, { push: "cord" }); moveTo(A, fromBack([h[0] - 0.03, 0, h[2] + 0.05])); foldArm(A, 10); }
  lane("body", T.bi0, T.free, "birth, from one side"); lane("ow", T.bU, T.bPark, "tail B backs away", "transit");
  ev(T.bU, "Tail B lets go and leaves the port open; the body keeps one tail"); ev(T.air0, "The cup of arm A sits on the valve at the stern: the first air, and the folded head rises in the gel");
  ev(T.s1a, "The newborn comes out on the open side, little by little: each part fills once it is over the lip"); ev(T.pushEnd, "Arm A is at the end of its reach; the cord at the stern fills and goes on pushing"); ev(T.cordOff, "The stern is over the lip: the cup lets go of the cord");

  /* ================================================= growing up beside the parent body; then tail B docks to the grown newborn */
  growPlan();
  lane("body", T.free, T.P0, "rests", "wait"); lane("body", T.P0, T.park, "swims its laps", "comp"); lane("body", T.park, T.end, "stands beside the new body", "wait");
  lane("ow", T.free, T.park, "the newborn grows: beside the parent body, then alone for longer and longer", "comp"); lane("ow", T.fill0, T.fill1, "takes in gel and settles"); lane("ow", T.nd0, T.nd1, "tail B docks", "transit"); lane("ow", T.nd1, T.end, "a second body", "comp");
  tp("B", T.nd0, PARKB); { const e = echelon(T.park); tp("B", T.nd1, dockAt({ x: e.x, y: e.y, z: 0, yaw: Math.PI }, "back", G.forms.Feeler.a)); }
  ev(T.free, "The newborn floats free, small and pleated"); ev(T.P0, "The parent body swims off with one tail; the newborn falls in beside it"); LP.EXC.forEach((e, i) => { ev(e.t0, "The newborn stays alone for " + ["", "one lap", "two laps", "three laps"][e.laps]); if (!i) ev(e.t1, "The parent body comes by again and the newborn falls in beside it"); });
  ev(T.fill0, "Full grown, the skin is taut. The new head takes in gel and settles on the floor, level with a tail"); ev(T.nd0, "Tail B comes to the new head"); ev(T.nd1 + 40, "One pair of tails, two bodies");
  W.total = T.end;
}

/* ------------------------------------------------------------------ geometry helpers of the jobs */
function traceLines() {          // silver traces on the 100 x 70 sheet: a bus between the socket rows and a stub to each site, from a 2.54 mm grid of the lattice
  const L = [], s = socketSites();
  L.push([[-0.044, -0.012], [0.044, -0.012]]); L.push([[-0.044, 0.012], [0.044, 0.012]]);
  for (const k of s) { const y = k.y > 0 ? 0.012 : -0.012; L.push([[k.x, y], [k.x, k.y - Math.sign(k.y) * k.h / 2]]); }
  L.push([[-0.044, -0.012], [-0.044, 0.012]]);
  return L;
}
function socketSites() {
  return [
    { x: -0.036, y: 0.028, w: 0.009, h: 0.006, kind: "core", label: "core pads" },
    { x: -0.005, y: 0.000, w: 0.055, h: 0.040, kind: "core", label: "module connectors" },
    { x: -0.036, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: power" },
    { x: -0.026, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: pump driver" },
    { x: -0.016, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: valve driver" },
    { x: -0.006, y: -0.026, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: pressure" },
    { x: -0.044, y: -0.012, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, fore, port" },
    { x: -0.046, y: 0.017, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, fore, starboard" },
    { x: 0.040, y: -0.028, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, aft" },
  ].map((s) => s.kind === "core" && s.w > 0.02 ? Object.assign(s, { y: 0.0 }) : s);
}
function sealPath() { const L = [], n = 9; for (let i = 0; i < n; i++) { const y = -0.033 + 0.066 * i / (n - 1); L.push(i % 2 ? [[0.048, y], [-0.048, y]] : [[-0.048, y], [0.048, y]]); } return L; }
W.panelHalf = (q, x) => { const w = q[3], u = clamp((x / q[0] + 1) / 2, 0, 1) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(u)); return lerp(w[i], w[i + 1], u - i); };      // half width of a panel of the pack at x
function layerPath(side, q) {      // one arm's half of a panel: lines of 1.5 mm beads drawn at a 12 mm spacing (each drawn line stands for 8 beads), cut to the outline of the panel
  const pts = [], Wd = 2 * q[1], n = Math.round(Wd / 0.012); let flip = 0;
  for (let i = 0; i <= n; i++) { const y = -Wd / 2 + 0.002 + (Wd - 0.004) * i / n; let x0 = null, x1 = null; for (let k = 0; k <= 60; k++) { const x = side < 0 ? -q[0] + (q[0] - 0.0025) * k / 60 : 0.0025 + (q[0] - 0.0025) * k / 60; if (W.panelHalf(q, x) >= Math.abs(y)) { if (x0 === null) x0 = x; x1 = x; } } if (x0 === null || x1 - x0 < 0.004) continue; if (flip++ % 2) pts.push([x1, y], [x0, y]); else pts.push([x0, y], [x1, y]); }
  return pts;
}
function pathLen(p) { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; }
/* ------------------------------------------------------------------ the newborns: N1 Watcher and N2 Listener born before the run, N3 Feeler born in it */
function growthAt(course, dtmin) { const t = course.t, f = course.f; if (dtmin <= 0) return f[0]; const i = Math.min(t.length - 2, Math.floor(dtmin / (t[1] - t[0]))); const u = (dtmin - t[i]) / (t[i + 1] - t[i]); return Math.min(1, lerp(f[i], f[i + 1], clamp(u, 0, 1))); }
W.growthAt = growthAt;

/* ------------------------------------------------------------------ the laps: P swims a stadium, the newborn beside it on the outside. s: arc length from the start of the lower straight; s < 0 is the way there from HOME */
const STAD = { cx: 0.0, cy: 0.10, L: 0.25, r: 0.35 }, V = 0.002, RAMP = 400;
const LAP = 4 * STAD.L + 2 * Math.PI * STAD.r; W.STAD = STAD; W.stadLen = () => LAP;
function stadium(s) { const { cx, cy, L, r } = STAD; if (s < 0) return { x: cx - L + s, y: cy - r, z: 0, yaw: 0 }; const n = Math.floor(s / LAP) * 2 * Math.PI; s %= LAP;
  if (s < 2 * L) return { x: cx - L + s, y: cy - r, z: 0, yaw: n }; s -= 2 * L;
  if (s < Math.PI * r) { const a = -Math.PI / 2 + s / r; return { x: cx + L + r * Math.cos(a), y: cy + r * Math.sin(a), z: 0, yaw: n + a + Math.PI / 2 }; } s -= Math.PI * r;
  if (s < 2 * L) return { x: cx + L - s, y: cy + r, z: 0, yaw: n + Math.PI }; s -= 2 * L;
  const a = Math.PI / 2 + s / r; return { x: cx - L + r * Math.cos(a), y: cy + r * Math.sin(a), z: 0, yaw: n + a + Math.PI / 2 }; }
let LP = null; W.LPLAN = () => LP;
function growPlan() {
  const S0 = STAD.cx - STAD.L - HOME.x;      // the way from HOME to the lap
  T.P0 = T.free + 360; const sP = 3 * STAD.L + Math.PI * STAD.r, tFull = 440 * 60, n = Math.ceil(((tFull - 360) * V - S0 - sP) / LAP), D = S0 + n * LAP + sP;      // whole laps until the newborn is full grown, then the middle of the upper straight
  T.park = T.P0 + D / V + RAMP; LP = { S0, D, n, EXC: [] };
  const tAt = (s) => T.P0 + RAMP / 2 + (s + S0) / V, sN = STAD.L + 0.12; let k = 2;
  for (const m of [1, 1, 2, 3, 3]) { const e = { laps: m, t0: tAt(sN + k * LAP), t1: tAt(sN + (k + m) * LAP) }; if (e.t1 < T.park - 0.9 * LAP / V) LP.EXC.push(e); k += m + 1; }
  LP.join = tAt(HOME.x + G.birth.exit_x + 0.06 + 0.12 - (STAD.cx - STAD.L));
  T.fill0 = T.park + 60; T.fill1 = T.fill0 + 8.75 / 0.5 * 60; T.nd0 = T.fill1 + 60; T.nd1 = T.nd0 + 160; T.end = T.nd1 + 420;
}
function parentPose(t) { if (t <= T.P0) return HOME; const te = t - T.P0, TT = T.park - T.P0; let d;      // speed V with a slow start and a slow stop
  if (te < RAMP) d = V * te * te / (2 * RAMP); else if (te < TT - RAMP) d = V * (te - RAMP / 2); else { const q = Math.max(0, TT - te); d = LP.D - V * q * q / (2 * RAMP); } return stadium(d - LP.S0); }
W.parentPose = parentPose;
const growF = (t) => growthAt(G.growth.course["with the parent, away alone a third of each hour"], (t - T.free) / 60); W.growF = growF;
const gapOf = (f) => lerp(0.03, 0.08, clamp((f - 0.183) / 0.817, 0, 1)), echOff = (f) => G.forms.parent.B + 0.015 + gapOf(f) + W.halfWidth("Feeler", f);
function echelon(t) { const fP = parentPose(t), f = growF(t), b = toWorld(fP, [-0.12, -echOff(f), 0]); return { x: b[0], y: b[1], z: 0, yaw: fP.yaw }; }      // on the outside of the lap
W.AWAY = { x: 0.0, y: -0.98, z: 0, yaw: 0 };      // where the newborn stays alone while the parent body swims whole laps
function newbornPose(t) {
  const out = { x: HOME.x + G.birth.exit_x, y: HOME.y, z: 0, yaw: 0 }, side = { x: out.x + 0.06, y: HOME.y - echOff(growF(LP.join)) - 0.01, z: 0, yaw: 0 };
  if (t < LP.join) return { pose: interp2(out, side, ease((t - T.free - 30) / 280)), gap: null, away: 0 };
  const e = echelon(Math.min(t, T.park)); if (t < LP.join + 90) return { pose: interp2(side, e, ease((t - LP.join) / 90)), gap: null, away: 0 };
  for (const x of LP.EXC) if (t >= x.t0 && t < x.t1 + 300) { const back = t >= x.t1, ep = back ? e : echelon(x.t0), w = back ? 1 - ease((t - x.t1) / 300) : ease((t - x.t0) / 300), aw = Object.assign({}, W.AWAY, { yaw: Math.round(ep.yaw / (2 * Math.PI)) * 2 * Math.PI });
    const q = interp2(ep, aw, w); return { pose: { x: q.x + 0.04 * Math.sin((t - x.t0) / 400) * w, y: q.y, z: 0, yaw: q.yaw + 0.08 * Math.sin((t - x.t0) / 700) * w }, gap: null, away: w }; }
  return { pose: e, gap: gapOf(growF(t)), away: 0 };
}

/* ------------------------------------------------------------------ the way out: the line of the keel, and the form of the body along it (shared by the page and the check) */
let PATH = null;
W.buildPath = function () { const x = G.birth.path_x, z = G.birth.path_z, n = x.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
  // the direction a soft body takes over a corner: the mean of the path over 60 mm to each side
  const nx = [], nz = []; for (let i = 0; i < n; i++) { let tx = 0, tz = 0; for (let k = Math.max(1, i - 12); k <= Math.min(n - 1, i + 12); k++) { tx += x[k] - x[k - 1]; tz += z[k] - z[k - 1]; } const L = Math.hypot(tx, tz) || 1; nx.push(-tz / L); nz.push(tx / L); }
  PATH = { x, z, s, nx, nz }; };
const bis = (A, v) => { let lo = 0, hi = A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; } return lo; };
W.sOfX = (v) => { const P = PATH, i = bis(P.x, v); return lerp(P.s[i], P.s[i + 1], clamp((v - P.x[i]) / (P.x[i + 1] - P.x[i]), 0, 1)); };
W.pathAt = (v) => { const P = PATH, i = bis(P.s, v), u = clamp((v - P.s[i]) / (P.s[i + 1] - P.s[i]), 0, 1); return [lerp(P.x[i], P.x[i + 1], u), lerp(P.z[i], P.z[i + 1], u), lerp(P.nx[i], P.nx[i + 1], u), lerp(P.nz[i], P.nz[i + 1], u)]; };
const tab = (X, Y, x) => { const i = clamp(bis(X, x), 0, X.length - 2); return lerp(Y[i], Y[i + 1], clamp((x - X[i]) / (X[i + 1] - X[i]), 0, 1)); };
/* the body at an advance: inside gathered (narrow, low, at 0.80 of the length), outside at the full size of the start scale. air: 0 the folded pack, 1 risen */
W.exitForm = function (form, adv, air) {
  const F = G.forms[form], BI = G.birth, s0 = G.growth2.s0, Fp = G.forms.parent, pt = Fp.port, pk = G.fold.pack_mm, Lh = F.outer_length / 2, Hf = F.outer_top + 0.0145, u = ease(air);
  const gL = (x) => ease((x - 0.28) / 0.20), gW = (x) => ease((x - 0.35) / 0.23), dIn = lerp(pk[0] / 2000 / (s0 * Lh), BI.dens, u), wIn = lerp(pk[1] / 2000, BI.wid_in, u) / F.outer_half_width, hIn = lerp(pk[2] / 1000 / (s0 * Hf), G.growth2.h_exit, u);
  const N = 80, tabS = [W.sOfX(BI.stern0) + adv]; for (let k = 0; k < N; k++) { const x = W.pathAt(tabS[k])[0]; tabS.push(tabS[k] + 2 / N * s0 * Lh * lerp(dIn, 1, gL(x))); }
  const hOf = (x) => lerp(hIn, 1, ease((x - 0.29) / 0.33));      // it stands up in one slow curve, always under the upper lid (tested in check.mjs)
  return { u, s0, Lh, sAt: (q) => { const v = clamp(q, 0, 1) * N, i = Math.min(N - 1, Math.floor(v)); return lerp(tabS[i], tabS[i + 1], v - i); }, sy: (x) => lerp(wIn, s0, gW(x)), hOf, zoff: (x) => -(BI.z_float - 0.006) * (1 - u) * (x < 0.2 ? 1 : 0), amp: 0.55 + 0.45 * u }; };
/* a point of the body (x, y, z of the full form; n its normal, dd the depth of the pleat there) in the frame of the head */
W.exitPoint = function (ex, x, y, z, nx, ny, nz, dd) { const P = W.pathAt(ex.sAt((x / ex.Lh + 1) / 2)); P[2] *= 0.45; { const l = Math.hypot(P[2], P[3]); P[2] /= l; P[3] /= l; }      /* a soft body sags over the lip: its sections stay near upright */
  const h = ex.hOf(P[0]), up = ex.s0 * h * (z + 0.0145) - nz * dd * h, al = -nx * dd; return [P[0] + P[2] * up + P[3] * al, ex.sy(P[0]) * y - ny * dd, P[1] + P[3] * up - P[2] * al + ex.zoff(P[0])]; };

/* ------------------------------------------------------------------ evaluation */
function interpPath(path, t) { if (!path.length) return null; if (t <= path[0].t) return path[0].pose; for (let i = 1; i < path.length; i++) if (t < path[i].t) { const a = path[i - 1], b = path[i], u = ease((t - a.t) / Math.max(1e-6, b.t - a.t)); let dy = b.pose.yaw - a.pose.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; return { x: lerp(a.pose.x, b.pose.x, u), y: lerp(a.pose.y, b.pose.y, u), z: 0, yaw: a.pose.yaw + dy * u }; } return path[path.length - 1].pose; }
W.interpPath = interpPath;
function armAt(a, t) {
  const P = a.prog; let i = 0; if (t <= P[0].t) i = 0; else { let lo = 0, hi = P.length - 1; if (t >= P[hi].t) { lo = hi; } else { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].t <= t) lo = m; else hi = m; } } i = lo; }
  const k0 = P[i], k1 = P[Math.min(i + 1, P.length - 1)], u = k1 === k0 ? 0 : clamp((t - k0.t) / Math.max(1e-6, k1.t - k0.t), 0, 1);
  const lin = k1.draw ? u : ease(u);
  const q0 = k0.q || solve(k0), q1 = k1.q || solve(k1);
  let q, tip, why = "";
  if (k0.p && k1.p) { tip = k0.p.map((v, j) => lerp(v, k1.p[j], lin)); const ext = lerp(k0.ext, k1.ext, lin); const s = ikArm(tip, ext); if (s.q) q = s.q; else { q = q0.map((v, j) => lerp(v, q1[j], lin)); why = s.why; } return { q, ext, tip, why, draw: k1.draw && u > 0 && u < 1 ? k1.draw : null, press: k1.press && u >= 0 ? k1.press : 0, key: k1, push: k1.push || null, u }; }
  q = q0.map((v, j) => lerp(v, q1[j], ease(u))); const ext = lerp(k0.ext, k1.ext, ease(u));
  return { q, ext, tip: fkArm(q, ext).tip, why, draw: null, press: 0, key: k1, u };
}
const solveCache = new WeakMap();
function solve(k) { if (solveCache.has(k)) return solveCache.get(k); const s = ikArm(k.p, k.ext); const q = s.q || FOLD.slice(); if (!s.q) k.unreach = s.why; solveCache.set(k, q); return q; }
W.armAt = armAt;


W.state = function (t) {
  const S = { t, tails: {}, arms: {}, parts: [], nb: {}, cells: {} };
  S.P = parentPose(t); S.tails.A = dockAt(S.P, "back"); S.tails.B = interpPath(TAILS.B.path, t);
  newborn(S, t);
  for (const k in ARMS) { const a = ARMS[k], tl = S.tails[a.tail]; if (!tl) continue; const st = armAt(a, t);
    { const w = awayW(a.tail, t); if (w > 0) { const g = w * clamp(1 - Math.hypot(st.q[0] - FOLD[0], st.q[1] - FOLD[1], st.q[2] - FOLD[2]) / 0.35, 0, 1); if (g > 0) { st.q = st.q.map((v, i) => v + (LOW[i] - FOLD[i]) * g); st.tip = fkArm(st.q, st.ext).tip; st.low = g; } } }
    const f = fkArm(st.q, st.ext);
    S.arms[k] = Object.assign(st, { fk: f, tipW: toWorld(tl, f.tip), yawW: tl.yaw + st.q[0] }); }
  // parts
  for (const p of PARTS) { let sg = null; for (const s of p.segs) if (t >= s.t0 && t < s.t1) { sg = s; break; } if (!sg) continue;
    const fr = W.frame(S, sg.frame); if (!fr) continue; let pos = sg.pos, yaw = sg.yaw, rot3 = null;
    if (sg.lin) { const u = ease((t - sg.t0) / Math.max(1e-6, sg.t1 - sg.t0)); pos = pos.map((v, j) => lerp(v, sg.lin[j], u)); }
    if (sg.lin0) { const u = ease((t - sg.t0) / 20); pos = sg.lin0.map((v, j) => lerp(v, sg.pos[j], u)); }
    if (sg.bake && W.BAKE[sg.bake]) { const B = W.BAKE[sg.bake], k = clamp(Math.floor((t - sg.t0) * B.hz), 0, B.n - 1); const o = B.d.slice(7 * k, 7 * k + 7); pos = [pos[0] + o[0], pos[1] + o[1], pos[2] + o[2]]; rot3 = [o[3], o[4], o[5], o[6]]; }
    S.parts.push({ p, seg: sg, frame: fr, pos, yaw, rot3, w: toWorld(fr, pos), yawW: fr.yaw + yaw }); }
  // the gel in the head: none while the circuit is made; it rises as the silicone goes in and falls again as the newborn leaves (the newborn weighs what the difference holds)
  const g0 = G.gel_z[0], g1 = G.gel_z[1];
  S.gel = t < T.gel0 ? 0 : t < T.gel1 ? lerp(0.002, g0, Math.sqrt((t - T.gel0) / (T.gel1 - T.gel0))) : t < T.hp0 ? g0 : t < T.s1a ? lerp(g0, g1, clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1)) : lerp(g1, g0, W.advAt(t) / G.birth.adv_total);
  S.gelN = t < T.fill0 ? 0 : lerp(0.002, g0, Math.sqrt(clamp((t - T.fill0) / (T.fill1 - T.fill0), 0, 1)));      // and in the new head at the end
  S.print = { head: clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1) };
  return S;
};
/* the one newborn: a pack in the gel, then the way out, then free */
function newborn(S, t) {
  if (t < T.hp0) return; const F0 = G.growth2.f0, put = (f, pose, extra) => { S.nb.N = Object.assign({ form: "Feeler", key: "N", f, pose, s: W.nbScale(f) }, extra); };
  if (t < T.air0) { put(0, HOME, { mode: "pack", print: clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1) }); return; }
  if (t < T.free) { const air = clamp((t - T.air0) / (T.s1a - T.air0), 0, 1), adv = W.advAt(t); put(0.06 * air + (F0 - 0.06) * adv / G.birth.adv_total, HOME, { mode: "exit", adv, air }); return; }
  const f = growF(t), n = newbornPose(t), sink = ease((t - T.fill0) / (T.fill1 - T.fill0)); n.pose = Object.assign({}, n.pose, { z: W.floatZ("Feeler", f) * (1 - sink) });
  put(f, n.pose, { mode: "free", gap: n.gap, away: n.away, help: lerp(0.9, 0.2, clamp((f - F0) / (1 - F0), 0, 1)), docked: t >= T.nd1 ? "B" : null });
}
W.interp2 = interp2;
function interp2(a, b, u) { let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: 0, yaw: a.yaw + dy * u }; }
/* growth (whole_geom.json growth2): a newborn is a complete small body; scale from the air fraction; the skin stored in pleats */
W.nbScale = function (f) { const g = G.growth2; return g.s0 + (1 - g.s0) * clamp((f - g.f0) / (1 - g.f0), 0, 1); };
W.halfWidth = function (form, f) { return W.nbScale(f) * (G.forms[form].B + 0.015); };
W.floatLine = function (form, f) {      // the water line in the frame of the unscaled body (z over the inner floor): the hull of the form, scaled, carries the mass; under the least scale the sills lie at the water line
  const F = G.forms[form], s = W.nbScale(f), need = F.mass_kg / (s * s * s), H = F.hull; if (need >= H.L[H.L.length - 1]) return H.z[H.z.length - 1];
  let i = 1; while (i < H.L.length - 1 && H.L[i] < need) i++; return lerp(H.z[i - 1], H.z[i], clamp((need - H.L[i - 1]) / ((H.L[i] - H.L[i - 1]) || 1), 0, 1)); };
W.floatZ = function (form, f) { return G.water_z - W.nbScale(f) * W.floatLine(form, f); };      // z of the inner floor datum when afloat


if (typeof module !== "undefined" && module.exports) module.exports = W; else root.WC = W;
})(typeof window !== "undefined" ? window : globalThis);

/* ------------------------------------------------------------------ 4 x 4 matrices (column major, as three.js) and the link transforms of a DexArm (poseArm of the Quilted page) */
(function (W) {
  const m4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const T = (v) => { const m = m4(); m[12] = v[0]; m[13] = v[1]; m[14] = v[2]; return m; };
  const Rz = (t) => { const c = Math.cos(t), s = Math.sin(t), m = m4(); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  const Rx = (t) => { const c = Math.cos(t), s = Math.sin(t), m = m4(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
  const Q = (q) => { const [x, y, z, w] = q, m = m4(); m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[4] = 2 * (x * y - z * w); m[5] = 1 - 2 * (x * x + z * z); m[6] = 2 * (y * z + x * w); m[8] = 2 * (x * z + y * w); m[9] = 2 * (y * z - x * w); m[10] = 1 - 2 * (x * x + y * y); return m; };
  const ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const pose = (p) => mul(T([p.x, p.y, p.z || 0]), Rz(p.yaw));
  W.M = { m4, mul, T, Rz, Rx, Q, ap, pose };
  const about = (p, a) => mul(mul(T(p), Rx(a)), T([-p[0], -p[1], -p[2]]));
  const rxv = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]; };
  W.linkMats = function (base, q) {
    const A = W.G.arm, a = q[1] - A.A_REST, b = q[2] - A.B_REST, S = A.S, E = A.E, Wv = A.W;
    const e2 = rxv([E[0] - S[0], E[1] - S[1], E[2] - S[2]], a), E2 = [S[0] + e2[0], S[1] + e2[1], S[2] + e2[2]];
    const w2 = rxv([Wv[0] - E[0], Wv[1] - E[1], Wv[2] - E[2]], b), W2 = [E2[0] + w2[0], E2[1] + w2[1], E2[2] + w2[2]];
    const Lp = [0, 1, 2].map((i) => A.O1[i] - (E[i] - S[i])), dE = [E2[0] - E[0], E2[1] - E[1], E2[2] - E[2]];
    const yb = mul(base, Rz(q[0]));
    const L = { B_Fix: m4(), B_Rot: m4(), In_1: about(S, a), Join: T(dE), In_2: mul(T(dE), about(E, b)), EE: T([W2[0] - Wv[0], W2[1] - Wv[1], W2[2] - Wv[2]]), Out_1: about(Lp, a), Out_2: mul(T(dE), about(A.O2, b)) };
    const out = {}; for (const n in L) out[n] = n === "B_Fix" ? base.slice() : mul(yb, L[n]);
    out._yaw = yb; out._E2 = ap(yb, E2); out._W2 = ap(yb, W2); out._S = ap(yb, S); return out;
  };
  W.tailArmBase = () => mul(T(W.G.arm.base_tail), Rz(Math.PI / 2));
  W.newArmBase = (x) => mul(T([x, 0, 0]), Rz(-Math.PI / 2));
})(typeof module !== "undefined" && module.exports ? module.exports : (typeof window !== "undefined" ? window.WC : globalThis.WC));
