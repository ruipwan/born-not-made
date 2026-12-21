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

/* ------------------------------------------------------------------ layout */
const TANK = { x0: -2.07, x1: 2.06, y0: -3.0, y1: 1.05, zf: -0.015, zt: 0.57, th: 0.015 };
const CELLS = [
  { id: 1, key: "c1", name: "Circuit", c: [-0.9, 0.3], gel: false },
  { id: 2, key: "c2", name: "Arm", c: [0.0, 0.3], gel: true },
  { id: 3, key: "c3", name: "Shells", c: [0.9, 0.3], gel: true },
];
W.TANK = TANK; W.CELLS = CELLS;
let G = null, AR = null, BOWL = null;
const LANE_Y = -0.78;
// pose: {x, y, z, yaw}; a bowl in a cell has yaw -90 degrees (bowl +x points to world -y, toward the open water)
const BYAW = -Math.PI / 2;
function rot(yaw, p) { const c = Math.cos(yaw), s = Math.sin(yaw); return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]; }
function toWorld(pose, p) { const r = rot(pose.yaw, p); return [pose.x + r[0], pose.y + r[1], (pose.z || 0) + r[2]]; }
function toLocal(pose, w) { const d = [w[0] - pose.x, w[1] - pose.y, w[2] - (pose.z || 0)]; return rot(-pose.yaw, d); }
W.rot = rot; W.toWorld = toWorld; W.toLocal = toLocal;
const bowlPose = (cell) => ({ x: CELLS[cell - 1].c[0], y: CELLS[cell - 1].c[1], z: 0, yaw: BYAW });
// a tail docked at a port: back port (bowl -x) or front port (bowl +x); the tail frame has its docking plane at x = 0 and faces +x
function dockPose(cell, port, a) { const b = bowlPose(cell); a = a ?? BOWL.a; const p = toWorld(b, [port === "back" ? -a : a, 0, 0]); return { x: p[0], y: p[1], z: 0, yaw: b.yaw + (port === "back" ? 0 : Math.PI) }; }
W.bowlPose = bowlPose; W.dockPose = dockPose;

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
const LANES = { c1: [], c2: [], c3: [], ow: [] };     // {t0, t1, label}
W.ARMS = ARMS; W.TAILS = TAILS; W.PARTS = PARTS; W.EVENTS = EVENTS; W.LANES = LANES;

function lane(k, t0, t1, label, kind) { LANES[k].push({ t0, t1, label, kind: kind || "work" }); }
function ev(t, cell, text, cam) { EVENTS.push({ t, cell, text, cam }); }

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
W.frame = function (S, f) {
  if (f === "w") return { x: 0, y: 0, z: 0, yaw: 0 };
  if (f[0] === "b") return bowlPose(+f[1]);
  if (f[0] === "t" && f[1] !== "i") return S.tails[f.slice(1)];
  if (f.startsWith("tip:")) { const a = S.arms[f.slice(4)]; return a ? { x: a.tipW[0], y: a.tipW[1], z: a.tipW[2], yaw: a.yawW } : null; }
  if (f.startsWith("nb:")) { const n = S.nb[f.slice(3)]; return n ? n.pose : null; }
  return null;
};

/* ------------------------------------------------------------------ the build of the whole run */
W.init = function (geom, bake) {
  G = geom; AR = G.arm; if (typeof process !== 'undefined' && process.env && process.env.BNM_J1MIN) W.J1MIN = +process.env.BNM_J1MIN; if (typeof process !== 'undefined' && process.env && process.env.BNM_BSHIFT) AR.base_tail = [AR.base_tail[0] + +process.env.BNM_BSHIFT, AR.base_tail[1], AR.base_tail[2]]; BOWL = G.forms.parent; W.G = G; W.BAKE = bake || {}; DRX = AR.base_tail[0] + 0.252 + ((typeof process !== 'undefined' && process.env && +process.env.BNM_DRX) || 0); W.DRX = DRX;
  build();
  // when is each tail away from a port? (for the travel pose of its arm)
  { const docks = []; for (let c = 1; c <= 3; c++) for (const pt of ["back", "front"]) docks.push(dockPose(c, pt)); const seated = (p) => docks.some((d) => Math.hypot(p.x - d.x, p.y - d.y) < 0.0015 && Math.abs(Math.atan2(Math.sin(p.yaw - d.yaw), Math.cos(p.yaw - d.yaw))) < 0.01);
    for (const k of ["A", "B", "C", "D", "E"]) { const P = TAILS[k].path, A = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (seated(a.pose) && seated(b.pose) && Math.hypot(a.pose.x - b.pose.x, a.pose.y - b.pose.y) < 0.0015) continue; if (A.length && a.t <= A[A.length - 1][1] + 1e-6) A[A.length - 1][1] = b.t; else A.push([a.t, b.t]); } TAILS[k].away = A; }
    TAILS.F.away = [[-1e9, 1e9]];
    // round 10: the rule of the arm. A tail that is not seated carries the arm folded low; the arm unfolds after the tail has seated and folds before the tail lets go (25 s each)
    for (const k of ["A", "B", "C", "D", "E"]) for (const [t0, t1] of TAILS[k].away) { const cOf = (p) => { let b = 1, d = 9; for (let c = 1; c <= 3; c++) { const q = Math.hypot(p.x - CELLS[c - 1].c[0], p.y - CELLS[c - 1].c[1]); if (q < d) { d = q; b = c; } } return b; }, p0 = interpPath(TAILS[k].path, t0), p1 = interpPath(TAILS[k].path, t1 + 1);
      if (t0 > 40) ev(t0 - 30, cOf(p0), "The arm of tail " + k + " folds low before the tail lets go", "fold"); if (t1 < T.end - 60) ev(t1 + 5, cOf(p1), "Tail " + k + " is seated: the arm unfolds into the head", "fold"); } }
};

function build() {
  for (const k in LANES) LANES[k].length = 0; PARTS.length = 0; EVENTS.length = 0;
  const F = G.feed;
  /* tails present from the first frame */
  const tailKeys = ["A", "B", "C", "D", "E", "F", "P", "N"];
  for (const k of tailKeys) TAILS[k] = { path: [] };
  const tp = (k, t, pose) => TAILS[k].path.push({ t, pose: Object.assign({ z: 0 }, pose) });
  tp("A", 0, dockPose(1, "back")); tp("B", 0, dockPose(1, "front")); tp("C", 0, dockPose(2, "back")); tp("D", 0, dockPose(2, "front")); tp("E", 0, dockPose(3, "back"));
  tp("F", 0, { x: FPOSE.x, y: FPOSE.y, yaw: 0 });          // the free tail, parked in the open water, its face toward +x
  for (const k of ["A", "B", "C", "D", "E", "F", "P"]) armOf(k, k);
  for (const k in ARMS) key(ARMS[k], 0, null, 0, { q: FOLD.slice() });
  const A = ARMS.A, B = ARMS.B, Cc = ARMS.C, Dd = ARMS.D, E = ARMS.E;

  /* bowl frame points as seen from a tail docked at a port: tail frame x = a + bowl x for the back port, a - bowl x for the front port */
  const a = BOWL.a;
  const fromBack0 = (p) => [a + p[0], p[1], p[2]], fromFront0 = (p) => [a - p[0], -p[1], p[2]];
  let BX = -0.02;      // cell 1: the board lies 20 mm toward tail A, so arm A reaches its far edge (reach band at 0.39 m from the base)
  const fromBack = (p) => fromBack0([p[0] + BX, p[1], p[2]]), fromFront = (p) => fromFront0([p[0] + BX, p[1], p[2]]);
  W.BX = BX;
  const drawer = (i, n = 6) => [DRX, -0.045 + 0.09 * (i % n) / (n - 1), 0.124];      // the drawer: a tray that slides out of the tail face over the sill (design addition, see Checks)

  /* ================================================= CELL 1: the circuit (dry bowl, tails A and B) */
  const c1 = (h) => h * H;
  T.c1_sheet = c1(0.04);
  const sheet = part("sheet", "polyimide sheet, 100 x 70 x 0.13 mm (sources A2.3, A2.4)", [0.100, 0.070, 0.0013], 0.002, { src: "drawer of tail A", dst: "tray on the floor of bowl 1" });
  const tray = [0, 0, 0.010];    // a printed tray 10 mm high on the floor: the cup reaches 5 mm lower at the middle of the bowl (reach band)
  seg(sheet, 0, T.c1_sheet, "tA", drawer(0), 0);
  // A takes the sheet from its drawer and lays it on the tray
  wait(A, T.c1_sheet - 30); moveTo(A, [drawer(0)[0], 0, 0.15]); moveTo(A, drawer(0).map((v, i) => i === 2 ? v + 0.003 : v)); const tg = wait(A, 2);
  seg(sheet, T.c1_sheet, tg, "tA", drawer(0), 0);
  moveTo(A, fromBack([0, 0, 0.06])); moveTo(A, fromBack([0, 0, tray[2] + 0.006])); const tr = wait(A, 2);
  seg(sheet, tg, tr, "tip:A", [0, 0, -0.0007], 0, { carried: "A" });
  seg(sheet, tr, 1e9, "b1", [BX, 0, tray[2] + 0.0007], 0, { bake: "sheet_drop" });
  lane("c1", 0, tr, "sheet from the drawer");
  // traces: the one nozzle writes silver lines (0.75 mm, LaserFactory class), ASSUMED 5 mm/s
  T.c1_tr0 = tr + 20; const traces = traceLines(); let t = T.c1_tr0; moveTo(A, fromBack([traces[0][0][0], traces[0][0][1], 0.03]), 1);
  for (const L of traces) { moveTo(A, fromBack([L[0][0], L[0][1], tray[2] + 0.0025]), 1); for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); key(A, A.t + d / 0.005, fromBack([q[0], q[1], tray[2] + 0.0025]), 1, { draw: "silver" }); } moveTo(A, fromBack([L[L.length - 1][0], L[L.length - 1][1], tray[2] + 0.012]), 1); }
  T.c1_tr1 = A.t; lane("c1", T.c1_tr0, T.c1_tr1, "silver traces"); ev(T.c1_tr0, 1, "Arm A writes the silver traces with the one nozzle", "c1");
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
  T.c1_so1 = A.t; lane("c1", T.c1_so0, T.c1_so1, "sockets on the lattice"); ev(T.c1_so0, 1, "Arm B brings the sockets, arm A presses them on the 1.27 mm lattice", "c1");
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
  T.c1_ti1 = A.t; lane("c1", T.c1_ti0, T.c1_ti1, "tiles into the sockets"); ev(T.c1_ti0, 1, "Arm A seats the tiles: sensors first, so the form of the newborn starts here", "c1");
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
  T.c1_cm1 = Math.max(A.t, B.t); lane("c1", T.c1_cm0, T.c1_cm1, "core: made and bought, two arms"); ev(T.c1_press - 20, 1, "Two arms: B holds the sheet flat beside the connector while A presses the bought module", "c1");
  // seal: A prints Ecoflex 00-30 over the board; it cures 4 h before the pod may meet water or gel
  T.c1_se0 = T.c1_cm1 + 20; A.t = T.c1_se0; const seal = sealPath();
  for (const L of seal) { moveTo(A, fromBack([L[0][0], L[0][1], tray[2] + 0.010]), 1); for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); key(A, A.t + d / 0.017, fromBack([q[0], q[1], tray[2] + 0.010]), 1, { draw: "seal" }); } }
  W.SEAL = seal; T.c1_se1 = A.t; moveTo(A, fromBack([0, 0, 0.08]), 0); foldArm(A, 10);
  T.c1_cure1 = T.c1_se1 + 4 * H;
  lane("c1", T.c1_se0, T.c1_se1, "seal (Ecoflex 00-30)"); lane("c1", T.c1_se1, T.c1_cure1, "seal cures, 4 h", "cure"); ev(T.c1_se0, 1, "The board is sealed in silicone: the pod. Nothing electronic ever meets water or gel", "c1");
  // B takes the pod into its drawer, undocks and drives to cell 3
  const pod = part("pod", "pod: the sealed board of the newborn (Feeler: three flow sensor tiles), 100 x 70 x 12 mm", [0.104, 0.074, 0.012], 0.085, { elec: true, sealed: true, src: "bowl 1", dst: "the fresh silicone bed in layer 2 of the pack, bowl 3" });
  W.POD = pod; T.pod_seal = T.c1_se1;
  seg(pod, T.c1_se1, T.c1_cure1 + 60, "b1", [BX, 0, tray[2] + 0.006], 0);
  B.t = T.c1_cure1; key(B, B.t, null, 0, { q: FOLD.slice() }); moveTo(B, fromFront([0, 0, 0.05])); moveTo(B, fromFront([0, 0, tray[2] + 0.0125])); const q0 = wait(B, 2);
  moveTo(B, fromFront([0, 0, 0.09])); moveTo(B, [DRX - 0.005, 0, 0.15]); moveTo(B, [DRX, 0, 0.142]); const q1 = wait(B, 2);
  seg(pod, T.c1_cure1 + 60, q0, "b1", [BX, 0, tray[2] + 0.006], 0); seg(pod, q0, q1, "tip:B", [0, 0, -0.006], 0, { carried: "B" });
  seg(pod, q1, q1 + 20, "tB", [DRX, 0, 0.136], 0); seg(pod, q1 + 20, 1e9, "tB", [-0.01, 0, 0.136], 0, { lin0: [DRX, 0, 0.136] });     // the drawer slides back in with the pod
  foldArm(B, 8); T.b_undock = B.t + 25;
  lane("c1", T.c1_cure1, T.b_undock, "B takes the pod");
  // tail B: back out of bowl 1, turn on the lane, drive, turn, dock at the front port of bowl 3
  const d1 = dockPose(1, "front"), d3 = dockPose(3, "front");
  tp("B", T.b_undock, d1);
  const out1 = { x: d1.x, y: LANE_Y, yaw: d1.yaw }, out3 = { x: d3.x, y: LANE_Y, yaw: d3.yaw };
  let tt = T.b_undock + Math.abs(d1.y - LANE_Y) / 0.02; tp("B", tt, out1);
  tt += 30; tp("B", tt, Object.assign({}, out1, { yaw: 0 })); tt += Math.abs(out3.x - out1.x) / 0.02; tp("B", tt, Object.assign({}, out3, { yaw: 0 }));
  tt += 30; tp("B", tt, out3); tt += Math.abs(d3.y - LANE_Y) / 0.02; tp("B", tt, d3); T.b_dock3 = tt;
  lane("ow", T.b_undock, T.b_dock3, "tail B carries the pod", "transit"); ev(T.b_undock, 0, "Tail B leaves bowl 1 with the pod in the drawer and drives the lane to bowl 3", "lane");
  ev(T.b_dock3, 3, "Tail B docks at the free port of bowl 3: two arms for the head print", "c3");
  key(B, T.b_dock3 + 1, null, 0, { q: FOLD.slice() });
  // A builds the next board alone (a different newborn: light and microphone tiles), shown as a lane, not in detail
  lane("c1", T.c1_se1 + 600, T.c1_se1 + 600 + 1.9 * H, "next board, for the Sun seeker (light, microphone)");

  BX = 0;
  /* ================================================= CELL 3: the head print, the pod in the wall, the cure, the birth */
  const P3 = G.feed.head;
  T.hp0 = T.b_dock3 + 300; T.hp1 = T.hp0 + P3.total_h * H; const PLY = G.fold.pack_layers || null, NLY = PLY ? PLY.length : 18; T.layer = (T.hp1 - T.hp0) / NLY;
  T.pod_in = T.hp0 + 1.5 * T.layer;          // the pod goes into layer 2 (the floor third lies at the bottom of the pack)
  // the two arms print their halves layer by layer: one pass per layer drawn from a toolpath; the bead speed is real, the passes shown are sampled
  W.PACK = { L: G.fold.two_arms.pack_x_mm[1] * 2 / 1000, W: G.fold.pack_mm[1] / 1000, Hh: G.fold.pack_mm[2] / 1000, layers: NLY, list: PLY, t: (G.fold.layer_mm || 4.4) / 1000 };
  for (const [arm, side] of [[E, -1], [B, 1]]) {
    arm.t = T.hp0 - 60; key(arm, arm.t, null, 0, { q: FOLD.slice() });
    const conv = side < 0 ? fromBack : fromFront;
    for (let l = 0; l < NLY; l++) {
      const tl0 = T.hp0 + (l + (side > 0 ? 0.5 : 0)) * T.layer * 0.97, z = PLY ? PLY[l][2] + 0.6 * W.PACK.t : (G.fold.pack_z0_mm || 0) / 1000 + (l + 0.6) * (G.fold.pack_mm[2] / 1000 / 18), half = PLY ? layerPath(side, z, PLY[l][0], 2 * PLY[l][1]) : layerPath(side, z);      // B half a layer behind E: the two heads never meet at the seam; the seam still bonds within the pot life (45 min, a layer takes 29 min)
      const tp0 = Math.max(arm.t + 2, tl0); arm.t = tp0 - 1; moveTo(arm, conv([half[0][0], half[0][1], z + 0.006]), 1);
      // the pod: B lifts it from its drawer and presses it into the fresh bed in layer 2, within the pot life (45 min, Dragon Skin 30)
      if (side > 0 && l === 1) { const tq = T.pod_in; arm.t = Math.max(arm.t, tq - 120); moveTo(arm, [DRX, 0, 0.16]); moveTo(arm, [DRX, 0, 0.1485]); const r0 = wait(arm, 2);
        pod.segs[pod.segs.length - 1].t1 = tq - 200;      // the pod lay in the drawer until now (its open ended segment hid the ones below: the first match wins)
        seg(pod, tq - 200, tq - 120, "tB", [-0.01, 0, 0.136], 0, { lin: [DRX, 0, 0.136] }); seg(pod, tq - 120, r0, "tB", [DRX, 0, 0.136], 0);
        const bed = [PLY ? Math.min(0.05, PLY[1][0] - 0.012) : 0.05, 0, PLY ? PLY[1][2] + 0.6 * W.PACK.t : (G.fold.pack_z0_mm || 0) / 1000 + G.fold.pack_mm[2] / 1000 / 18 * 1.6]; moveTo(arm, fromFront([bed[0], bed[1], 0.06])); moveTo(arm, fromFront([bed[0], bed[1], bed[2] + 0.012])); const r1 = wait(arm, 4, { press: 1.2 });
        seg(pod, r0, r1, "tip:B", [0, 0, -0.006], 0, { carried: "B" }); seg(pod, r1, r1 + 6, "b3", [bed[0], bed[1], bed[2] + 0.006], 0, { bake: "pod_bed" }); seg(pod, r1 + 6, 1e9, "nb:N3", [bed[0], bed[1], bed[2] + 0.006 - 0.004], 0, { inwall: 1 });
        moveTo(arm, fromFront([bed[0], bed[1], 0.06])); T.pod_pressed = r1; ev(r0 - 30, 3, "Tail B presses the pod into a fresh silicone bed in the wall; the next layers print over it within the pot life", "c3feed");
        moveTo(arm, conv([half[0][0], half[0][1], z + 0.006]), 1); }
      // the pass, compressed to keys every 25 mm
      const step = Math.max(1, Math.floor(half.length / 40)); let tk = Math.max(arm.t, tl0);
      key(arm, tk, conv([half[0][0], half[0][1], z + 0.002]), 1);
      for (let i = step; i < half.length; i += step) { const p = half[i - step], q = half[i]; tk += (Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.017) * (T.layer / (pathLen(half) / 0.017)) * 0.95; key(arm, tk, conv([q[0], q[1], z + 0.002]), 1, { draw: "bead", layer: l, side }); }
      moveTo(arm, conv([half[half.length - 1][0], half[half.length - 1][1], z + 0.006]), 1);
    }
    foldArm(arm, 12);
  }
  // the feed (round of 21 Dec): two pouches in the stern of each tail, filled once for both jobs; one twin gear pump; no swaps
  lane("c3", T.hp0, T.hp1, "head print, two arms, " + (P3.silicone_mL / 1000).toFixed(2) + " L"); ev(T.hp0, 3, "Tails E and B print the next head folded flat, each one half, in the gel", "c3");
  T.cure0 = T.hp1; T.cure1 = T.cure0 + 16 * H; lane("c3", T.cure0, T.cure1, "cure, 16 h (Dragon Skin 30)", "cure");
  // the birth: fill the spine and the floor third (0.98 L), B undocks and waits outside, E pushes in two strokes, B's cup draws the rest
  T.bi0 = T.cure1; T.bU = T.bi0 + 20; T.bOut = T.bU + 60; T.air0 = T.bOut + 10; T.fill1 = T.air0 + 0.98 / 0.5 * 60;      // round 9: tail B lets go first (its arm lies low and forward on the way out), then the first air        // a diaphragm pump at 0.5 L/min (bowl_design, ASSUMED class)
  // round 9: inside the bowl the small body is 2 LEN_IN long (it lies between the two arms) and comes to the full length of the start scale as it leaves. The bow leads along the path;
  // tail B backs off only until its cup can take the bow where the push of E ends, under the corner of the head, and then keeps pace with the bow.
  const ADV1 = G.birth.adv_push, ADVT = G.birth.adv_total, GR = G.growth2, LIN = G.birth.len_in, LOUT = GR.s0 * G.forms.Feeler.outer_length / 2; W.ADV = { push: ADV1, total: ADVT };
  const PX = G.birth.path_x, PZ = G.birth.path_z, PS = [0]; for (let i = 1; i < PX.length; i++) PS.push(PS[i - 1] + Math.hypot(PX[i] - PX[i - 1], PZ[i] - PZ[i - 1]));
  const tabI = (X, Y, x) => { let i = 1; while (i < X.length - 1 && X[i] < x) i++; return lerp(Y[i - 1], Y[i], clamp((x - X[i - 1]) / ((X[i] - X[i - 1]) || 1), 0, 1)); };
  const halfLen = W.exitHalfLen = (adv) => lerp(LIN, LOUT, ease(adv / ADVT)), bowX = W.bowX = (adv) => tabI(PS, PX, tabI(PX, PS, -LIN) + adv + 2 * halfLen(adv));
  // round 14: the cup of B waits in the opening just outside the lip and takes the bow as it comes over (advance ADVC); from there two arms share the load
  let ADVC = 0; { let lo = 0, hi = ADVT; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (bowX(m) < 0.298) lo = m; else hi = m; } ADVC = hi; } W.ADV.cup = ADVC; const BXC = 0.266;
  const BW_X = bowX(ADVC) - 0.006 + BXC, bwait = toWorld(bowlPose(3), [BW_X, 0, 0]);
  tp("B", T.bU, d3); tp("B", T.bOut, { x: bwait[0], y: bwait[1], yaw: d3.yaw });
  // one continuous emergence (round 7): arm E pushes the first 202 mm (the reach band of the study), then the cup of tail B holds the bow and the tail backs away; the advance is one eased curve, 1.8 mm/s on average
  T.s1a = T.fill1 + 10; T.draw1 = T.s1a + ADVT / 0.0018; T.free = T.draw1 + 40;
  const advAt = W.advAt = (t) => { const u = clamp((t - T.s1a) / (T.draw1 - T.s1a), 0, 1); return ADVT * u * u * u * (10 - 15 * u + 6 * u * u); };
  let th = T.s1a, th1 = T.draw1; for (let k = 0; k < 40; k++) { const m = (th + th1) / 2; if (advAt(m) < ADV1) th = m; else th1 = m; } T.s1b = T.s2a = T.s2b = T.draw0 = th;
  const zP = G.birth.push_tip_z, xP0 = G.birth.push_tip_x[0] + 0.04;      // round 12: the push starts 50 mm further in, so the arm leans in under the low lid
  E.t = T.s1a - 40; key(E, E.t, null, 0, { q: FOLD.slice() }); moveTo(E, fromBack([xP0 + 0.02, 0, zP + 0.03])); moveTo(E, fromBack([xP0, 0, zP])); key(E, T.s1a, fromBack([xP0, 0, zP]), 0);
  for (let k = 1; k <= 8; k++) { const t = lerp(T.s1a, th, k / 8); key(E, t, fromBack([xP0 + advAt(t), 0, zP]), 0, { push: "s1" }); } moveTo(E, fromBack([0.0, 0, zP + 0.05])); foldArm(E, 10);
  // the cup of B takes the bow where the push ends and holds it while the tail backs away
  B.t = T.bOut; key(B, B.t, null, 0, { q: LOW.slice() });
  { const bx = BXC, zc = 0.086; moveTo(B, [bx, 0, zc + 0.01]); key(B, T.s1a, [bx, 0, zc], 0); key(B, T.draw1, [bx, 0, zc], 0, { push: "draw" }); moveTo(B, [bx, 0, 0.12]); foldArm(B, 8); }
  tp("B", T.s1a, { x: bwait[0], y: bwait[1], yaw: d3.yaw }); for (let k = 1; k <= 16; k++) { const t = lerp(T.s1a, T.draw1, k / 16), w = toWorld(bowlPose(3), [BW_X + Math.max(0, bowX(advAt(t)) - bowX(ADVC)), 0, 0]); tp("B", t, { x: w[0], y: w[1], yaw: d3.yaw }); }
  const bend = toWorld(bowlPose(3), [BW_X + bowX(ADVT) - bowX(ADVC), 0, 0]);
  lane("c3", T.bi0, T.free, "birth"); ev(T.air0, 3, "The first air: the folded pack rises into a small pleated body, complete, lying low in the gel", "birth");
  ev(T.bU, 3, "Tail B lets go and backs off with the arm laid low: that opening becomes the way out", "birth"); ev(T.s1a, 3, "Arm E pushes from inside, " + Math.round(ADV1 * 1000) + " mm; the body comes to full length on the way out, and each section stands once out from under the corner", "birth"); ev(T.draw0, 3, "The cup of tail B holds the bow and the tail backs away in one calm move; the small body rests in the water", "birth");
  // after the birth: B returns, the tail shell is printed the same way (two arms), cures, and leaves over the sill
  T.bBack = T.free + 15 * 60; /* B is back at its port before the parent body starts its laps (18 min after the birth) */ tp("B", T.bBack - 120, { x: bend[0], y: bend[1], yaw: d3.yaw }); tp("B", T.bBack, d3);
  const PT = G.feed.tail_shell; T.ts0 = T.bBack + 20 * 60; T.ts1 = T.ts0 + PT.total_h * H; T.tc1 = T.ts1 + 16 * H; T.tsOut0 = T.tc1 + 10 * 60; T.tsOut1 = T.tsOut0 + 8 * 60;
  for (const [arm, side] of [[E, -1], [B, 1]]) { const conv = side < 0 ? fromBack : fromFront; arm.t = T.ts0 - 30; key(arm, arm.t, null, 0, { q: FOLD.slice() });
    const nl = 16, Lt = (T.ts1 - T.ts0) / nl;
    for (let l = 0; l < nl; l++) { const z = (l + 0.6) * 0.0044, half = layerPath(side, z, 0.12, 0.22); let tk = Math.max(arm.t + 2, T.ts0 + (l + (side > 0 ? 0.5 : 0)) * Lt * 0.97); key(arm, tk, conv([half[0][0], half[0][1], z + 0.002]), 1);
      const step = Math.max(1, Math.floor(half.length / 20)); for (let i = step; i < half.length; i += step) { tk += Lt * 0.9 * step / half.length; key(arm, tk, conv([half[i][0], half[i][1], z + 0.002]), 1, { draw: "tbead", layer: l, side }); } }
    foldArm(arm, 12); }
  W.TSPACK = { L: 0.12 * 2, W: 0.22, Hh: 16 * 0.0044 };
  lane("c3", T.bBack, T.ts0, "B returns"); lane("c3", T.ts0, T.ts1, "tail shell print, " + (PT.silicone_mL / 1000).toFixed(2) + " L"); lane("c3", T.ts1, T.tc1, "cure, 16 h", "cure"); lane("c3", T.tsOut0, T.tsOut1, "the tail shell leaves over the sill");
  ev(T.ts0, 3, "The same two arms print the tail shell for the arm of bowl 2", "c3");

  /* ================================================= CELL 2: the arm (gel bowl, tails C and D) */
  // printed links in the gel (epoxy in Carbopol, EpoMemory class), laid out on the floor; printed in two halves by C and D
  const LK = AR.links, lay = { B_Fix: [0.07, 0, 0, 0], B_Rot: [0.0, -0.095, 0, 0], In_1: [-0.035, 0.075, 0, 1], Out_1: [-0.09, 0.075, 0, 1], Join: [-0.09, -0.01, 0, 0], In_2: [-0.035, -0.02, 0, 1], Out_2: [-0.02, -0.125, 0, 1], EE: [-0.09, -0.125, 0, 0] };
  W.LINKLAY = lay; T.lp0 = 120; const epoxy_h = G.epoxy_total_mL / 1.8 / 60; /* one arm prints while the other waits folded */ T.lp1 = T.lp0 + epoxy_h * H;
  for (const [arm, side] of [[Cc, -1], [Dd, 1]]) { const conv = side < 0 ? fromBack : fromFront; arm.t = T.lp0 - 30; key(arm, arm.t, null, 0, { q: FOLD.slice() });
    const okC = (n) => !!ikArm(fromBack([lay[n][0], lay[n][1], 0.03]), 1).q && !!ikArm(fromBack([lay[n][0] + 0.02, lay[n][1] + 0.02, 0.004]), 1).q;
    const mine = Object.keys(lay).filter((n) => side < 0 ? okC(n) && n !== "B_Rot" && n !== "B_Fix" : !(okC(n) && n !== "B_Rot" && n !== "B_Fix")); const span = (T.lp1 - T.lp0) / 2, dt = span / Math.max(1, mine.length), base0 = side < 0 ? T.lp0 : T.lp0 + span;
    mine.forEach((n, i) => { const L = lay[n], t0 = base0 + i * dt; for (let k = 0; k < 6; k++) { const z = 0.004 + k * 0.008, ang = k * 1.3; key(arm, Math.max(arm.t + 2, t0 + k * dt / 6), conv([L[0] + 0.02 * Math.cos(ang), L[1] + 0.02 * Math.sin(ang), z]), 1, { draw: "epoxy", link: n }); } });
    foldArm(arm, 10); }
  lane("c2", T.lp0, T.lp1, "print the links in epoxy, " + Math.round(G.epoxy_total_mL) + " mL"); ev(T.lp0, 2, "Tails C and D print the links of a new arm in epoxy, in the gel", "c2");
  T.lc1 = T.lp1 + 24 * H; lane("c2", T.lp1, T.lc1, "epoxy gels, 24 h; the 100 degree post cure: OPEN", "cure");
  T.dr1 = T.lc1 + 4.67 / 0.1 * 60 + 600; lane("c2", T.lc1, T.dr1, "drain the gel, rinse"); ev(T.lc1, 2, "The gel is pumped out and the parts rinsed: the assembly is dry", "c2");
  // assembly from the base up. The new arm stands at bowl x NA.x facing tail C, in the posture NA.q (J1 65, J2 85 degrees): the lowest
  // posture whose wrist and elbow stay over the flat floor (searched in build/asm_search.js). For each step the arm that can reach the grip point
  // moves the piece, the other (if it can reach) backs the receiving part; a step that no cup can reach is drawn as a prescribed move and marked OPEN.
  const NA = W.NA = { x: 0.07, q: [0, 65 * D2R, 85 * D2R], qUp: [0, AR.A_REST, AR.B_REST] };
  NA.qLow = [0, 100 * D2R, 85 * D2R];      /* once its shoulder motors and board are in, the new arm lowers its own upper arm (J1 100 degrees) so the elbow comes within reach; In_1 106 g plus Join 11 g at 75 mm: about 0.09 N m on the shoulder (holding torque of a NEMA 17 class motor ASSUMED 0.3 N m or more) */
  const LMhi = W.linkMats(W.newArmBase(NA.x), NA.q), LMlo = W.linkMats(W.newArmBase(NA.x), NA.qLow), M = W.M; let LM = LMhi; NA.poses = [{ t: 0, q: NA.q }];
  const cen = (n) => { const b = AR.links.find((l) => l.name === n).bbox; return [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2]; };
  const S0 = LM._S;
  T.as0 = T.dr1 + 120; const steps = [
    ["board", "controller board (bought), into the base", 0.035, [NA.x - 0.036, 0, 0.012], "B_Fix"],
    ["motor0", "base motor (bought) into the base", 0.28, [NA.x, 0, 0.036], "B_Fix"],
    ["bear", "bearing and belt (bought)", 0.04, [NA.x, 0, 0.064], "B_Fix"],
    ["B_Rot", "turntable onto the base", 0.29, null, "B_Fix"],
    ["motor1", "shoulder motor 1 (bought) into the turntable", 0.28, [S0[0], -0.062, S0[2]], "B_Rot"],
    ["motor2", "shoulder motor 2 (bought) into the turntable", 0.28, [S0[0], 0.062, S0[2]], "B_Rot"],
    ["In_1", "upper arm onto the shaft", 0.106, null, "B_Rot"],
    ["Out_1", "parallel link 1", 0.041, null, "B_Rot"],
    ["Join", "elbow joint", 0.011, null, "In_1"],
    ["In_2", "forearm onto the elbow", 0.046, null, "Join"],
    ["Out_2", "parallel link 2", 0.033, null, "Join"],
    ["EE", "end piece", 0.073, null, "In_2"]];
  W.ASM = []; let ta = T.as0;
  const reach = (who, p, dz = 0) => { const tp = who === "C" ? fromBack([p[0], p[1], p[2] + dz]) : fromFront([p[0], p[1], p[2] + dz]); return { ok: !!ikArm(tp, 0).q, tp }; };
  // the printed base is printed in place where the arm stands
  const bf = part("lk_B_Fix", "printed link B_Fix (the base), printed in place", asmSize("B_Fix"), 0.307, { mesh: "B_Fix", src: "printed in place, bowl 2", dst: "stays: the arm stands on it" });
  seg(bf, T.lp0, 1e9, "b2", [0, 0, 0], 0, { mat: LM.B_Fix, printed: [T.lp0, T.lp1] });
  steps.forEach(([n, text, kg, tgtP, recv], i) => {
    // the posture the new arm holds for this step: the first of a short list in which a cup reaches the piece (the new arm moves itself once its shoulder motors are in)
    if (i >= 6) { const cand = [[i >= 9 ? 65 : 100, 85], [65, 85], [100, 85], [100, 60], [80, 60], [80, 40], [65, 40], [100, 40]].map(([a1, a2]) => [0, a1 * D2R, a2 * D2R]);
      let pick = cand[0]; for (const q of cand) { const L = W.linkMats(W.newArmBase(NA.x), q); if ((i >= 9 && (L._W2[2] < 0.03 || Math.abs(L._W2[0]) > 0.11)) || L._E2[2] < 0.03) continue; const c = M.ap(L[n], cen(n)), g0 = 0.004;      /* before the forearm is on, only the elbow must stay over the floor */
       
        if (["C", "D"].some((w) => reach(w, c, g0 + 0.008).ok && reach(w, c, g0 + 0.002).ok)) { pick = q; break; } }
      if (NA.poses[NA.poses.length - 1].q.some((v, k) => Math.abs(v - pick[k]) > 1e-6)) { NA.poses.push({ t: ta, q: pick }); ta += 40; } LM = W.linkMats(W.newArmBase(NA.x), pick); }
    const isLink = !tgtP, sz = asmSize(n), gh = isLink ? 0.004 : sz[2] / 2;      /* a link is taken by a printed boss on its side, 20 mm over its middle at most */
   
    const tgt = isLink ? M.ap(LM[n], cen(n)) : tgtP;
    const src = asmSource(n), grip = (pp) => [pp[0], pp[1], pp[2] + (isLink ? sz[2] / 2 : sz[2] / 2)];
    // who moves: the arm that reaches both the source and the target from above
    let who = null;
    for (const w of ["D", "C"]) { if (reach(w, tgt, gh + 0.008).ok && reach(w, tgt, gh + 0.002).ok && (src.frame !== "b2" || reach(w, src.pos, 0.03).ok)) { who = w; break; } }
    if (who && src.frame !== "b2") src.frame = "t" + who;
    const P = part("lk_" + n, n.startsWith("motor") ? "motor of the arm (bought)" : n === "board" ? "controller board (bought)" : n === "bear" ? "bearing and belt (bought)" : "printed link " + n, sz, kg,
      { mesh: isLink ? n : null, elec: n.startsWith("motor") || n === "board", src: src.frame === "b2" ? "floor of bowl 2 (printed in the gel)" : "drawer of tail " + src.frame[1], dst: "the arm, step " + (i + 1) });
    const linkMat = isLink ? LM[n] : null;
    const srcSeg = (t0, t1) => seg(P, t0, t1, src.frame, src.pos, 0, isLink ? { mat: liftMat(linkMat, src.pos, cen(n), src.lie), printed: [T.lp0, T.lp1] } : {});
    const rec = { n, text, who: who || "OPEN", holder: null, kg };
    if (!who) {
      // no cup reaches: the piece is drawn moving to its place along a straight line, marked open
      srcSeg(0, ta); seg(P, ta, ta + 60, "b2", src.frame === "b2" ? src.pos : tgt, 0, isLink ? { mat: linkMat, open: 1, ghostFrom: src.pos } : { open: 1 });
      seg(P, ta + 60, 1e9, "b2", tgt, 0, isLink ? { mat: linkMat, newarm: n } : {});
      rec.open = "no cup reaches the grip point (" + (tgt[2] * 1000).toFixed(0) + " mm high at bowl x " + (tgt[0] * 1000).toFixed(0) + " mm)";
      W.ASM.push(rec); ta += 80; return;
    }
    const mover = ARMS[who], ow = who === "C" ? "D" : "C", other = ARMS[ow];
    mover.t = Math.max(mover.t, ta); other.t = Math.max(other.t, ta);
    const sp = src.frame === "b2" ? (who === "C" ? fromBack(src.pos) : fromFront(src.pos)) : src.pos;
    const gs = [sp[0], sp[1], sp[2] + gh + 0.002];
    moveTo(mover, [gs[0], gs[1], gs[2] + 0.04]); moveTo(mover, gs); const g0 = wait(mover, 2);
    srcSeg(0, g0);
    const tw = reach(who, tgt, gh + 0.002).tp, above = reach(who, tgt, gh + 0.008).tp;
    moveTo(mover, above, 0, { slow: 1.5 });
    // the other cup backs the receiving part, if it reaches it
    const rp0 = recv === "B_Fix" ? [NA.x - 0.06, 0, 0.09] : M.ap(LM[recv], cen(recv)), rp = [rp0[0] + (ow === "C" ? -0.035 : 0.035), rp0[1], rp0[2]], hold = reach(ow, rp, 0.006); /* the holding cup takes the receiving part on its own side */
    let t1 = mover.t;
    if (hold.ok) { const ha = reach(ow, rp, 0.04).tp; moveTo(other, ha); moveTo(other, hold.tp); t1 = Math.max(mover.t, other.t); rec.holder = ow; }
    mover.t = t1; key(mover, t1 + 6, tw, 0, { press: n.startsWith("motor") ? 3.0 : 2.0 }); key(mover, t1 + 10, tw, 0, { press: n.startsWith("motor") ? 3.0 : 2.0 });
    if (hold.ok) { other.t = t1; key(other, t1 + 10, hold.tp, 0, { press: 1.5 }); }
    const off = [0, 0, -gh];
    seg(P, g0, t1, "tip:" + who, off, 0, isLink ? { carried: who, mat: centerMat(linkMat, cen(n)) } : { carried: who });
    seg(P, t1, t1 + 6, "b2", [tgt[0], tgt[1], tgt[2] + 0.004], 0, isLink ? { mat: linkMat, lin: tgt, dz: 0.004 } : { lin: tgt });
    seg(P, t1 + 6, 1e9, "b2", tgt, 0, isLink ? { mat: linkMat, newarm: n } : { bake: n.startsWith("motor") ? "motor_seat" : null });
    moveTo(mover, above); if (hold.ok) moveTo(other, reach(ow, rp, 0.05).tp);
    W.ASM.push(rec); ta = Math.max(mover.t, other.t) + 20;
  });
  foldArm(Cc, 10); foldArm(Dd, 10); T.as1 = ta;
  NA.poses.push({ t: T.as1, q: NA.qUp, dur: 300 });
  NA.qAt = (t) => { const P = NA.poses; let i = 0; while (i < P.length - 1 && P[i + 1].t <= t) i++; if (i === 0) return P[0].q; const u = (t - P[i].t) / (P[i].dur || 40); return P[i - 1].q.map((v, k) => lerp(v, P[i].q[k], ease(u))); };
  lane("c2", T.as0, T.as1, "assemble from the base up, two arms"); ev(T.as0, 2, "Two arms build the arm from the base up: each motor and each joint closes between two cups", "c2");
  lane("c2", T.as1, T.tsOut1 + 600, "the arm stands and waits for the shell", "wait");

  /* ================================================= the open water: parent P, the older newborns, the free tail F, N3 */
  W.SWIM = { v: 0.002 };
  T.nextShell0 = T.tsOut1 + 600; T.nextShell1 = T.nextShell0 + 900; T.ntOut = T.nextShell1 + 1200; T.ntDock = T.ntOut + 900; T.end = T.ntDock + 600;
  lane("c2", T.nextShell0, T.nextShell1, "shell over the arm, inflated: OPEN"); lane("c2", T.nextShell1, T.ntOut, "the new tail leaves the bowl: OPEN");
  // D undocks before the new tail leaves
  const d2f = dockPose(2, "front"); tp("D", T.nextShell1, d2f); tp("D", T.nextShell1 + 180, { x: d2f.x, y: LANE_Y + 0.1, yaw: d2f.yaw }); tp("D", T.nextShell1 + 480, { x: d2f.x - 1.05, y: LANE_Y + 0.1, yaw: d2f.yaw });      // straight back along the axis of the port first, then aside
  ev(T.nextShell0, 2, "The tail shell is drawn over the standing arm and inflated (open: no tested way yet)", "c2"); ev(T.ntDock - 200, 0, "The grown newborn docks to the new tail: a body that can print", "next");
  { const b2 = bowlPose(2), inB = toWorld(b2, [NA_X(), 0, 0]); const outW = { x: 0.75, y: -1.45, z: 0, yaw: Math.PI };
    TAILS.N.path.push({ t: 0, pose: { x: inB[0], y: inB[1], z: 0, yaw: b2.yaw + Math.PI, hidden: 1 } }, { t: T.nextShell1 + 420, pose: { x: inB[0], y: inB[1], z: 0, yaw: b2.yaw + Math.PI } }, { t: T.ntOut - 400, pose: { x: inB[0], y: -0.75, z: 0, yaw: b2.yaw + Math.PI } }, { t: T.ntOut, pose: outW }); }
  lane("ow", T.free, T.end, "parent body P with the newborn N3", "comp");
  lane("ow", 0, T.bi0, "N1 and N2 swim; P waits by bowl 3", "swim");
  W.NB = buildNewborns();
  LP = null;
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
function layerPath(side, z, Lh, Wd) {      // one arm's half of a pack layer: a serpentine of 1.5 mm beads drawn at a 12 mm spacing (each drawn line stands for 8 beads)
  Lh = Lh ?? G.fold.two_arms.pack_x_mm[1] / 1000; Wd = Wd ?? G.fold.pack_mm[1] / 1000; const pts = [], n = Math.round(Wd / 0.012);
  for (let i = 0; i <= n; i++) { const y = -Wd / 2 + Wd * i / n, rc = Math.abs(y) > 0.38 * Wd ? 0.018 : 0 /* the corners of the pack at the seam are round */, xa = side < 0 ? -Lh : 0.0025 + rc, xb = side < 0 ? -0.0025 - rc : Lh; if (i % 2) pts.push([xb, y], [xa, y]); else pts.push([xa, y], [xb, y]); }
  // in bowl coordinates: the pack lies on the floor in the middle
  return pts;
}
function NA_X() { return W.NA ? W.NA.x : 0.07; }
function centerMat(m, c) { const M = W.M, r = m.slice(); r[12] = 0; r[13] = 0; r[14] = 0; const cc = M.ap(r, c); return M.mul(M.T([-cc[0], -cc[1], -cc[2]]), r); }      // the link turned as in the arm, its centroid at the origin
function liftMat(m, pos, c, lie) { const M = W.M, r = centerMat(m, c); return M.mul(M.T([pos[0], pos[1], pos[2]]), r); }
function pathLen(p) { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; }
function asmSize(n) { if (n.startsWith("motor")) return [0.042, 0.042, 0.040]; if (n === "board") return [0.090, 0.050, 0.004]; if (n === "bear") return [0.05, 0.05, 0.012];
  const L = AR.links.find((l) => l.name === n), b = L.bbox; return [b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]]; }
function asmTarget(n) {     // where each piece ends in the standing arm (bowl 2 frame; the arm stands at the middle, facing +x)
  const mz = { board: [0.0, 0.036, 0.012], motor0: [0, -0.004, 0.036], bear: [0, -0.004, 0.064], motor1: [0, -0.062, 0.127], motor2: [0, 0.062, 0.127] };
  if (mz[n]) return mz[n];
  const L = AR.links.find((l) => l.name === n), b = L.bbox, c = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2];
  return [-c[1], c[0], c[2]];        // the link meshes point their arm along -y; turned to +x in the bowl
}
function asmSource(n) { if (n === "board" || n === "bear") return { frame: "tC", pos: [DRX, 0, 0.13] }; if (n.startsWith("motor")) return { frame: "tD", pos: [DRX, n === "motor1" ? -0.03 : n === "motor2" ? 0.03 : 0, 0.14] };
  const L = W.LINKLAY[n]; const s = asmSize(n); return { frame: "b2", pos: [L[0], L[1], L[3] ? Math.min(s[0], s[2]) / 2 : s[2] / 2], yaw: 0, lie: L[3] }; }

/* ------------------------------------------------------------------ the newborns: N1 Watcher and N2 Listener born before the run, N3 Feeler born in it */
function growthAt(course, dtmin) { const t = course.t, f = course.f; if (dtmin <= 0) return f[0]; const i = Math.min(t.length - 2, Math.floor(dtmin / (t[1] - t[0]))); const u = (dtmin - t[i]) / (t[i + 1] - t[i]); return Math.min(1, lerp(f[i], f[i + 1], clamp(u, 0, 1))); }
W.growthAt = growthAt;
function buildNewborns() {
  const NBS = {
    N1: { form: "Watcher", f0: 1.0, rate: 0 },
    N2: { form: "Listener", f0: 0.55, rate: 0.75 },     // grows alone (assumed rate of the bowl study: 0.75 episodes a minute)
    N3: { form: "Feeler", f0: 0.183 },
  };
  return NBS;
}
// P: a bowl with one tail; the head keeps the gel and stands on the tank floor, the body drives on the wheels of the tail
const STAD = { cx: 0.60, cy: -1.68, L: 0.30, r: 0.3 };      // the stadium P drives in the open water: straights at y -0.95 and -1.55
function stadium(s) {      // s: arc length (m) along the stadium, counterclockwise from the start of the lower straight; returns [x, y, heading]
  const { cx, cy, L, r } = STAD, P = 2 * (2 * L) + 2 * Math.PI * r; s = ((s % P) + P) % P;
  if (s < 2 * L) return [cx - L + s, cy - r, 0]; s -= 2 * L;
  if (s < Math.PI * r) { const a = -Math.PI / 2 + s / r; return [cx + L + r * Math.cos(a), cy + r * Math.sin(a), a + Math.PI / 2]; } s -= Math.PI * r;
  if (s < 2 * L) return [cx + L - s, cy + r, Math.PI]; s -= 2 * L;
  const a = Math.PI / 2 + s / r; return [cx - L + r * Math.cos(a), cy + r * Math.sin(a), a + Math.PI / 2];
}
W.STAD = STAD; W.stadium = stadium; W.stadLen = () => 4 * STAD.L + 2 * Math.PI * STAD.r;
function buildParent() { return []; }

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
  const S = { t, tails: {}, arms: {}, parts: [], nb: {}, cells: {}, lanes: [], text: [] };
  for (const k in TAILS) { const p = interpPath(TAILS[k].path, t); if (p) S.tails[k] = p; }
  // P and the newborns
  parentAndNewborns(S, t);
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
  // cells: gel, contents, print progress
  S.cells.c1 = { gel: 0 }; S.cells.c2 = { gel: t < T.lc1 ? G.gel_z[0] : t < T.dr1 ? lerp(G.gel_z[0], -0.01, (t - T.lc1) / (T.dr1 - T.lc1)) : -1 };
  S.cells.c3 = { gel: t < T.hp0 ? G.gel_z[0] : t < T.free ? lerp(G.gel_z[0], G.gel_z[1], clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1)) * (t < T.bi0 ? 1 : 1) : G.gel_z[0] };
  S.print = { head: clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1), tail: clamp((t - T.ts0) / (T.ts1 - T.ts0), 0, 1), links: clamp((t - T.lp0) / (T.lp1 - T.lp0), 0, 1) };
  return S;
};

/* the parent body P and the newborns over the run.
   P is a bowl with one tail; the head keeps the gel and stands on the tank floor (floor loads in whole_geom.json tail), the body drives on the wheels of the tail.
   Segments: "stad" P drives the stadium; "go" a straight move with ease between two poses; "hold" stays. N3: "ech" in echelon beside P, "go", "hold".
   Lessons (minutes after the birth): echelon 0 to 100; approach a tail face: P shows it 100 to 130, N3 repeats 130 to 160 (a boat from 39 percent);
   dock: P shows it 160 to 190, N3 repeats 190 to 220 (it can dock from 47 percent). Excursions alone after that, longer each time. */
const FPOSE = { x: -1.59, y: -0.95, z: 0, yaw: 0 };
function lessonPlan() {
  const a = BOWL.a, aN = G.forms.Feeler.a; let dL = 0; const m = (x) => T.free + x * 60 + dL;
  const fApp = (aa, gap, yawBody) => ({ x: FPOSE.x + aa + gap, y: FPOSE.y, z: 0, yaw: Math.PI });      // a bowl whose +x port faces tail F (yaw pi: its +x points to -x)
  const PH = { x: 1.25, y: -1.95, z: 0, yaw: 0 }, Q1 = { x: 0.60, y: -1.55, z: 0, yaw: Math.PI }, Q2 = { x: 0.60, y: -1.55, z: 0, yaw: 0 }; /* P backs out to the middle, turns in place there, drives to its corner */
 
  const st0 = (s) => { const q = stadium(s); return { x: q[0], y: q[1], z: 0, yaw: q[2] }; };
  const v = W.SWIM.v, J0 = T.free + 1300, sAt = (t) => 0.3 + (t - J0) * v;
  { const Ls = W.stadLen(), sT = 2 * STAD.L + Math.PI * STAD.r + STAD.L * 0.6, d = (((sT - sAt(T.free + 6000)) % Ls) + Ls) % Ls; dL = d / v; }      // the lessons start when P is on the upper straight, heading for tail F
  const P = [], N = [], PRE = 0.47;      // a body comes to a tail face, and leaves it, along the axis of the port: the roof of the head reaches 171 mm over the tail and the belly of the tail 84 mm under the head, so nothing may move sideways or turn within 255 mm of the docked place
  const seg2 = (t0, t1, A, mid, B, u) => { const tm = t0 + (t1 - t0) * u; return [{ t0, t1: tm, k: "go", a: A, b: mid }, { t0: tm, t1, k: "go", a: mid, b: B }]; };
  // P: stadium until 100 min, show the approach, back to the stadium, show the dock, stadium again
  P.push({ t0: T.free, t1: T.free + 960, k: "hold", a: W.RESTP }, { t0: T.free + 960, t1: T.free + 1100, k: "go", a: W.RESTP, b: st0(0.3) }, { t0: T.free + 1100, t1: J0, k: "hold", a: st0(0.3) }); P.push({ t0: J0, t1: m(100), k: "stad", s0: 0.3 });
  const p1 = st0(sAt(m(100))), wpt = { x: -0.85, y: STAD.cy + STAD.r, z: 0, yaw: Math.PI };
  P.push({ t0: m(100), t1: m(112), k: "go", a: p1, b: wpt }); P.push(...seg2(m(112), m(118), wpt, fApp(a, PRE), fApp(a, 0.03), 0.65)); P.push({ t0: m(118), t1: m(122), k: "hold", a: fApp(a, 0.03) });
  P.push(...seg2(m(122), m(130), fApp(a, 0.03), fApp(a, PRE), wpt, 0.35));
  P.push({ t0: m(130), t1: m(138), k: "go", a: wpt, b: Q1 }, { t0: m(138), t1: m(143), k: "go", a: Q1, b: Q2 }, { t0: m(143), t1: m(150), k: "go", a: Q2, b: PH }, { t0: m(150), t1: m(160), k: "hold", a: PH });
  P.push({ t0: m(160), t1: m(164), k: "go", a: PH, b: Q2 }, { t0: m(164), t1: m(167), k: "go", a: Q2, b: Q1 }, { t0: m(167), t1: m(170), k: "go", a: Q1, b: wpt }); P.push(...seg2(m(170), m(175), wpt, fApp(a, PRE), fApp(a, 0.0), 0.65)); P.push({ t0: m(175), t1: m(180), k: "hold", a: fApp(a, 0.0), docked: 1 });
  P.push(...seg2(m(180), m(186), fApp(a, 0.0), fApp(a, PRE), wpt, 0.35)); P.push({ t0: m(186), t1: m(194), k: "go", a: wpt, b: Q1 }, { t0: m(194), t1: m(199), k: "go", a: Q1, b: Q2 }, { t0: m(199), t1: m(206), k: "go", a: Q2, b: PH }, { t0: m(206), t1: m(220), k: "hold", a: PH });
  P.push({ t0: m(220), t1: m(224), k: "go", a: PH, b: { x: 1.25, y: -1.6, z: 0, yaw: 0 } }, { t0: m(224), t1: m(232), k: "go", a: { x: 1.25, y: -1.6, z: 0, yaw: 0 }, b: st0(0) }); const lap = W.stadLen() / v, tPark = m(232) + Math.floor((T.ntOut - 1100 - m(232) - 300) / lap) * lap + 300;      /* P leaves the stadium on its lower straight, heading +x */
  P.push({ t0: m(232), t1: tPark, k: "stad", s0: 0 });
  const park = { x: 1.25, y: -2.0, z: 0, yaw: 0 }; P.push({ t0: tPark, t1: tPark + 420, k: "go", a: "stad@" + tPark, b: "stad@" + tPark }, { t0: tPark + 420, t1: tPark + 1200, k: "go", a: "stad@" + tPark, b: park }); P.push({ t0: tPark + 1200, t1: 1e9, k: "hold", a: park });
  T.park = tPark;
  // N3: floats out, joins P in echelon; watches the demonstrations from beside the waypoint; repeats each one
  const wN = { x: -0.15, y: -2.65, z: 0, yaw: 0 };
  const ex = (() => { const w = toWorld(bowlPose(3), [G.birth.exit_x, 0, 0]); return { x: w[0], y: w[1], z: 0, yaw: -Math.PI / 2 }; })();
  const A1 = { x: 0.42, y: ex.y, z: 0, yaw: -Math.PI / 2 }, A1b = { x: 0.42, y: -0.95, z: 0, yaw: -Math.PI / 2 }, A2 = { x: -0.35, y: -1.6, z: 0, yaw: -Math.PI / 2 }, A3 = { x: -0.45, y: -2.45, z: 0, yaw: 0 };
  N.push({ t0: T.free, t1: T.free + 200, k: "go", a: ex, b: A1 }, { t0: T.free + 200, t1: T.free + 350, k: "go", a: A1, b: A1b }); N.push({ t0: T.free + 350, t1: T.free + 600, k: "go", a: A1b, b: A2 }); N.push({ t0: T.free + 600, t1: T.free + 900, k: "go", a: A2, b: A3 });
  N.push({ t0: T.free + 900, t1: T.free + 1100, k: "hold", a: A3 }, { t0: T.free + 1100, t1: J0, k: "go", a: A3, b: "ech@" + J0 }); N.push({ t0: J0, t1: m(100), k: "ech" });
  const Wm = { x: 0.6, y: -1.3, z: 0, yaw: -Math.PI / 2 };
  N.push({ t0: m(100), t1: m(112), k: "go", a: "ech@" + m(100), b: "ech@" + m(100) }); N.push({ t0: m(112), t1: m(116), k: "go", a: "ech@" + m(100), b: Wm }); N.push({ t0: m(116), t1: m(122), k: "go", a: Wm, b: wN }); N.push({ t0: m(122), t1: m(130), k: "hold", a: wN });
  N.push({ t0: m(130), t1: m(135), k: "hold", a: wN }, { t0: m(135), t1: m(140), k: "go", a: wN, b: { x: -0.8, y: -1.04, z: 0, yaw: Math.PI } });      /* waits until the parent body has passed */ N.push(...seg2(m(140), m(146), { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, fApp(aN, PRE), fApp(aN, 0.03), 0.65)); N.push({ t0: m(146), t1: m(150), k: "hold", a: fApp(aN, 0.03), lesson: "approach" });
  N.push(...seg2(m(150), m(154), fApp(aN, 0.03), fApp(aN, PRE), { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, 0.35), { t0: m(154), t1: m(160), k: "go", a: { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, b: wN }); N.push({ t0: m(160), t1: m(190), k: "hold", a: wN });
  N.push({ t0: m(190), t1: m(195), k: "hold", a: wN }, { t0: m(195), t1: m(200), k: "go", a: wN, b: { x: -0.8, y: -1.04, z: 0, yaw: Math.PI } }); N.push(...seg2(m(200), m(206), { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, fApp(aN, PRE), fApp(aN, 0.03), 0.65)); N.push({ t0: m(206), t1: m(212), k: "hold", a: fApp(aN, 0.03), lesson: "line up" });
  N.push(...seg2(m(212), m(215), fApp(aN, 0.03), fApp(aN, PRE), { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, 0.35), { t0: m(215), t1: m(220), k: "go", a: { x: -0.8, y: -1.04, z: 0, yaw: Math.PI }, b: wN }); N.push({ t0: m(220), t1: m(232), k: "hold", a: wN }, { t0: m(232), t1: m(234), k: "go", a: wN, b: "ech@" + m(234) }); N.push({ t0: m(234), t1: T.park, k: "ech" }); const wE = { x: -0.15, y: -2.65, z: 0, yaw: 0 };
  N.push({ t0: T.park, t1: T.park + 400, k: "go", a: "ech@" + T.park, b: wE }); N.push({ t0: T.park + 400, t1: 1e9, k: "hold", a: wE });
  // the end: N3 leaves P and docks to the new tail (built in bowl 2) where that tail stands in the open water
  T.lessons = { echelon: [T.free, m(100)], approachP: [m(100), m(130)], approachN: [m(130), m(160)], dockP: [m(160), m(190)], dockN: [m(190), m(220)] };
  const sP = P.filter((x) => x.k === "stad").pop(), lapE = W.stadLen() / v, EXC = []; let tc = sP.t0 + 20 + lapE;
  for (const n of [1, 1, 2, 3, 5, 8]) { const e = { t0: tc, t1: tc + n * lapE }; if (e.t1 < T.park - 60) EXC.push(e); tc = e.t1 + lapE; }
  return { P, N, EXC };
}
W.FPOSE = FPOSE;
W.AWAY = { x: -0.31, y: -2.68, z: 0, yaw: 0 };      // round 9: where the newborn stays alone while P drives whole laps: clear of the swing of P's tail
W.RESTP = { x: 1.05, y: -2.35, z: 0, yaw: 0 };      // round 9: P waits low on the right until tail B is back at its port, then drives up to the stadium
function segPose(L, t, f) { for (const s of L) if (t >= s.t0 && t < s.t1) return s; return L[L.length - 1]; }
function resolve(p, t, ctx) { return typeof p === "string" ? ctx.ech(+p.slice(4)) : p; }
function interp2(a, b, u) { let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: 0, yaw: a.yaw + dy * u }; }
let LP = null;
function parentAndNewborns(S, t) {
  if (!LP) LP = lessonPlan();
  const G3 = G.growth.course["with the parent, away alone a third of each hour"], Fp = G.forms.parent, v = W.SWIM.v;
  const nb = (k, form, pose, f, extra = {}) => { S.nb[k] = Object.assign({ form, pose, f, key: k, s: W.nbScale(f) }, extra); };
  const restP = W.RESTP;
  const Pat = (tt) => { if (tt < T.free) return restP; const sg = segPose(LP.P, tt); const u = ease((tt - sg.t0) / (sg.t1 - sg.t0));
    if (sg.k === "stad") { const s0 = sg.s0 !== undefined ? sg.s0 : 0.3 + (sg.t0 - T.free) * v; const q = stadium(s0 + (tt - sg.t0) * v); return { x: q[0], y: q[1], z: 0, yaw: q[2] }; }
    if (sg.k === "go") { const rs = (p) => typeof p === "string" ? (() => { const sgS = LP.P.filter((x) => x.k === "stad").pop(), q = stadium(sgS.s0 + (+p.slice(5) - sgS.t0) * v); return { x: q[0], y: q[1], z: 0, yaw: q[2] }; })() : p; return interp2(rs(sg.a), rs(sg.b), u); } if (sg.from) return interp2(sg.from, sg.a, ease((tt - sg.t0) / 300)); return sg.a; };
  const Pp = Pat(t); S.P = Pp; { const w = toWorld(Pp, [-Fp.a, 0, 0]); S.tails.P = { x: w[0], y: w[1], z: 0, yaw: Pp.yaw }; }
  // N1 Watcher (full grown, born before the run) and N2 Listener (growing alone): to the left of the open water; each docks once to tail F
  const fApp = (aa) => ({ x: FPOSE.x + aa, y: FPOSE.y, z: 0, yaw: Math.PI });
  const dockVisit = (home, aa, tDock, wp, wp0) => { const d = (t - tDock) / 60; if (d < -17 || d > 23) return null; const ap = fApp(aa), ap3 = Object.assign({}, ap, { x: ap.x + 0.48 });
    if (d < -12) return interp2(home, wp0, ease((d + 17) / 5)); if (d > 18) return interp2(wp0, home, ease((d - 18) / 5)); home = wp0;
    if (d < -8) return interp2(home, wp, ease((d + 12) / 4)); if (d < -4) return interp2(wp, ap3, ease((d + 8) / 4)); if (d < 0) return interp2(ap3, ap, ease((d + 4) / 4)); if (d < 6) return ap; if (d < 10) return interp2(ap, ap3, ease((d - 6) / 4)); if (d < 14) return interp2(ap3, wp, ease((d - 10) / 4)); return interp2(wp, home, ease((d - 14) / 4)); };
  const h1 = { x: -1.55 + 0.02 * Math.cos(t / 4000), y: -1.85 + 0.02 * Math.sin(t / 5400), z: 0, yaw: Math.PI + 0.03 * Math.sin(t / 3000) };
  const p1 = dockVisit(h1, G.forms.Watcher.a, 10 * H, { x: -0.85, y: -0.72, z: 0, yaw: Math.PI }, { x: -0.72, y: -1.85, z: 0, yaw: Math.PI }) || h1; p1.z = W.floatZ("Watcher", 1); nb("N1", "Watcher", p1, 1.0, { docked: Math.abs(t - 10 * H - 180) < 180 ? "F" : null });
  const f2 = Math.min(1, 0.55 + 0.45 * Math.min(1, t / (16 * H)));
  const h2 = { x: -1.55 + 0.02 * Math.sin(t / 3300), y: -2.47 + 0.02 * Math.cos(t / 2600), z: 0, yaw: Math.PI + 0.03 * Math.sin(t / 2700) };
  const p2 = dockVisit(h2, G.forms.Listener.a, 20 * H, { x: -0.30, y: -0.95, z: 0, yaw: Math.PI }, { x: -0.30, y: -2.47, z: 0, yaw: Math.PI }) || h2; p2.z = W.floatZ("Listener", f2); nb("N2", "Listener", p2, f2, { docked: Math.abs(t - 20 * H - 180) < 180 ? "F" : null });
  if (t < T.hp0) return;
  const b3 = bowlPose(3);
  if (t < T.bi0) { nb("N3", "Feeler", Object.assign({}, b3), 0, { mode: "pack", print: clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1) }); return; }
  if (t < T.free) { const f = t < T.fill1 ? 0.183 * ease(clamp((t - T.air0) / (T.fill1 - T.air0), 0, 1)) : 0.183;
    const adv = t > T.s1a ? W.advAt(Math.min(t, T.draw1)) : 0;
    nb("N3", "Feeler", Object.assign({}, b3), f, { mode: "exit", adv }); return; }
  const dtm = (t - T.free) / 60, f = growthAt(G3, dtm), g = clamp((f - 0.183) / (1 - 0.183), 0, 1);
  const exitPose = (() => { const w = toWorld(b3, [G.birth.exit_x, 0, 0]); return { x: w[0], y: w[1], z: 0, yaw: b3.yaw }; })();
  const ech = (tt) => { const fP = Pat(tt), ff = growthAt(G3, (tt - T.free) / 60), gg = clamp((ff - 0.183) / 0.817, 0, 1), gap = lerp(0.03, 0.08, gg), off = Fp.B + 0.015 + gap + W.halfWidth("Feeler", ff);
    const back = toWorld(fP, [-0.12, -off, 0]); /* on the outside of the stadium */ return { x: back[0], y: back[1], z: 0, yaw: fP.yaw, gap }; };
  let pose, gap = null, lesson = null, docked = null, away = 0;
  const sg = segPose(LP.N, t), u = ease((t - sg.t0) / (sg.t1 - sg.t0));
  if (sg.k === "ech") { const e = ech(t); pose = e; gap = e.gap;
    
    // excursions alone after the lessons, longer each time: out to the left and back
    // excursions alone: the newborn stops where it is on the lower straight and stays on its own while P drives whole laps; P comes by again
    // at the same place and the newborn falls in beside it (1, 1, 2, 3, 5, 8 laps: longer each time)
    for (const e of LP.EXC) if (t >= e.t0 && t < e.t1 + 260) { const back = t >= e.t1, ep = ech(back ? t : e.t0); away = back ? clamp(1 - (t - e.t1 - 60) / 200, 0, 1) : Math.min(1, (t - e.t0) / 300); const q = interp2(ep, W.AWAY, ease(away)); pose = { x: q.x + 0.03 * Math.sin((t - e.t0) / 400) * away, y: q.y, z: 0, yaw: q.yaw + 0.08 * Math.sin((t - e.t0) / 700) * away }; gap = null; }
  } else if (sg.k === "go") { const a = typeof sg.a === "string" ? ech(+sg.a.slice(4)) : sg.a, b = typeof sg.b === "string" ? ech(+sg.b.slice(4)) : sg.b; pose = interp2(a, b, u); }
  else { pose = sg.a; lesson = sg.lesson || null; docked = sg.docked ? "F" : null; }
  // the end: dock to the new tail
  if (t > T.ntOut) { const NT = S.tails.N; if (NT) { const dp = toWorld(NT, [G.forms.Feeler.a, 0, 0]), dpose = { x: dp[0], y: dp[1], z: 0, yaw: NT.yaw }; const pre = toWorld(NT, [G.forms.Feeler.a + 0.47, 0, 0]), ppose = { x: pre[0], y: pre[1], z: 0, yaw: NT.yaw }, up = Object.assign({}, pose, { y: -1.45 }), turned = Object.assign({}, up, { yaw: NT.yaw }), dt2 = t - T.ntOut;
      if (dt2 < 150) pose = interp2(pose, up, ease(dt2 / 150)); else if (dt2 < 300) pose = interp2(up, turned, ease((dt2 - 150) / 150)); else if (dt2 < 700) pose = interp2(turned, ppose, ease((dt2 - 300) / 400)); else { const u2 = ease((dt2 - 700) / (T.ntDock - T.ntOut - 700)); pose = interp2(ppose, dpose, u2); if (u2 >= 1) docked = "N"; } } }
  pose.z = W.floatZ("Feeler", f);
  nb("N3", "Feeler", pose, f, { mode: "free", g, help: lerp(0.9, 0.2, g), gap, away, lesson, docked });
}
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
