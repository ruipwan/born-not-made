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
const TANK = { x0: -1.65, x1: 2.15, y0: -1.30, y1: 1.74, zf: -0.015, zt: 0.57, th: 0.015 };
const HOME = { x: -0.75, y: -0.25, z: 0, yaw: 0 };      // where the body stands while it works and gives "birth": the port of tail B points to +x, into the open water
const BENCH = { x: -0.75, y: 1.44, z: 0, yaw: 0 };      // round 17: the first pair, one head and tails A and B, stands here and makes the circuit and the parts of an arm; the second pair, a head and tail C, stands at HOME and prints the next head
W.TANK = TANK; W.HOME = HOME; W.BENCH = BENCH;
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
const LANES = { body: [], body2: [], ow: [] };     // {t0, t1, label}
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
  if (f === "b0") return BENCH;
  if (f[0] === "t" && f[1] !== "i") return S.tails[f.slice(1)];
  if (f.startsWith("tip:")) { const a = S.arms[f.slice(4)]; return a ? { x: a.tipW[0], y: a.tipW[1], z: a.tipW[2], yaw: a.yawW } : null; }
  return null;
};

/* ------------------------------------------------------------------ the build of the whole run */
W.init = function (geom, bake, birth) { W.SIM = birth || W.SIM || null;
  G = geom; AR = G.arm; if (typeof process !== 'undefined' && process.env && process.env.BNM_J1MIN) W.J1MIN = +process.env.BNM_J1MIN; if (typeof process !== 'undefined' && process.env && process.env.BNM_BSHIFT) AR.base_tail = [AR.base_tail[0] + +process.env.BNM_BSHIFT, AR.base_tail[1], AR.base_tail[2]]; BOWL = G.forms.parent; W.G = G; W.BAKE = bake || {}; DRX = AR.base_tail[0] + 0.252 + ((typeof process !== 'undefined' && process.env && +process.env.BNM_DRX) || 0); W.DRX = DRX;
  W.buildPath(); build();
  TAILS.A.away = []; TAILS.C.away = []; TAILS.B.away = [[T.b1, T.b2], [T.b3, T.b4], [T.nd0, T.nd1]];
  // the rule of the arm: a tail that is not seated carries the arm folded low; the arm unfolds after the tail has seated and folds before the tail lets go (25 s each)
  ev(T.nd1 + 5, "Tail B is seated: the arm unfolds into the new head"); EVENTS.sort((p, q) => p.t - q.t);
};

/* the bench: one flat tray on the floor of the head of the first pair. The board lies in the middle inside a low dam; every part lies beside it, so nothing has to be handed over and no shelf hangs in the air */
const BN = W.BN = { tz: 0.008, tray: [0.120, 0.200], board: [0.100, 0.070, 0.0013], dam: [0.106, 0.076, 0.0125, 0.0016], plate: 0.0007, sockH: 0.0022, wall: 0.0006, slack: 0.0004, tileH: 0.0015, cupN: 0.0015, cupW: 0.0075, gripX: 0.041, shelfX: 0.165, shelfZ: 0.121, vac: 60000 };
const GRIPS = W.GRIPS = [];      // {arm, part, t0, t1, wide}: the vacuum is on
function build() {
  for (const k in LANES) LANES[k].length = 0; PARTS.length = 0; EVENTS.length = 0; GRIPS.length = 0;
  for (const k of ["A", "B", "C"]) TAILS[k] = { path: [] };
  const tp = (k, t, pose) => TAILS[k].path.push({ t, pose: Object.assign({ z: 0 }, pose) });
  tp("B", 0, dockAt(BENCH, "front"));
  for (const k of ["A", "B", "C"]) armOf(k, k);
  for (const k in ARMS) key(ARMS[k], 0, null, 0, { q: FOLD.slice() });
  const A = ARMS.A, B = ARMS.B, C = ARMS.C;
  const a = BOWL.a, fromBack = (p) => [a + p[0], p[1], p[2]], fromFront = (p) => [a - p[0], -p[1], p[2]], conv = { A: fromBack, B: fromFront, C: fromBack };
  const TZ = BN.tz, BT = TZ + BN.board[2], UP = 0.046, NEEDLE = 1;

  /* ================================================= the circuit (the head of the first pair is still dry) */
  part("tray", "printed tray, 120 x 200 mm, with a low dam round the board", [BN.tray[0], BN.tray[1], 0.004], 0.075, { phys: 1, src: "laid in before the run", dst: "stays: the flat floor of the bench" });
  const pin = (id, kind, size, mass, x, y, o = {}) => part(id, kind, size, mass, Object.assign({ phys: 1, at0: [x, y, (o.on || TZ) + size[2] / 2], src: "tray of the bench" }, o));
  pin("sheet", "polyimide board, 100 x 70 x 1.3 mm (sources A2.3, A2.4)", BN.board, 0.0129, 0, 0, { dst: "inside the dam" });
  const sites = socketSites(), nA = [0, 0], small = [];
  sites.forEach((s, i) => { const who = s.x < -0.010 ? "A" : "B", sg = who === "A" ? -1 : 1, k = nA[who === "A" ? 0 : 1]++; s.who = who;
    const px = sg * (0.010 + 0.020 * (k % 3)) , py = who === "A" ? (k < 3 ? -0.052 : 0.052) : -0.052;
    s.so = pin("so" + i, "socket for a " + s.kind + " tile, 1.27 mm lattice", [s.w + BN.slack + 2 * BN.wall, s.h + BN.slack + 2 * BN.wall, BN.sockH], 0.00012, px, py, { dst: "board, site " + (i + 1), hollow: [s.w + BN.slack, s.h + BN.slack] });
    s.ti = pin("ti" + i, s.label, [s.w, s.h, BN.tileH], 0.0003, px, py + (py < 0 ? -0.022 : 0.022), { elec: true, dst: "socket " + (i + 1) }); });
  const flex = pin("flexrv", "flexible core, Flex-RV class (fiction with a footing: Ozer et al. 2024)", [0.009, 0.006, 0.0005], 0.0001, -0.050, 0.052, { elec: true, dst: "the pads on the board" });
  const cm5 = pin("cm5", "Compute Module 5 class module, 55 x 40 x 4.7 mm (bought: a 16 nm chip cannot be made here)", [0.055, 0.040, 0.0047], 0.015, 0.030, 0.070, { elec: true, dst: "the connector in the middle of the board" });
  // one pick and place: over the part, down, vacuum on, up, over the site, down, vacuum off, up. h: the face the cup sits on, over the underside of the part
  const pp = (k, P, to, h, o = {}) => { const arm = ARMS[k], cv = conv[k], p0 = P.at0, z0 = p0[2] - P.size[2] / 2, dn = o.down || 0.0010;
    moveTo(arm, cv([p0[0], p0[1], UP])); moveTo(arm, cv([p0[0], p0[1], z0 + h + 0.004])); moveTo(arm, cv([p0[0], p0[1], z0 + h - dn]), 0, { slow: 1.4 }); const g0 = arm.t; wait(arm, 1.2);
    moveTo(arm, cv([p0[0], p0[1], UP])); moveTo(arm, cv([to[0], to[1], UP])); moveTo(arm, cv([to[0], to[1], to[2] + h + 0.004])); moveTo(arm, cv([to[0], to[1], to[2] + h - (o.press || dn)]), 0, { slow: 1.6 }); wait(arm, o.press ? 4 : 1.2); const g1 = arm.t; GRIPS.push({ arm: k, part: P.id, t0: g0, t1: g1 }); wait(arm, 0.6);
    moveTo(arm, cv([to[0], to[1], UP])); P.placed = g1; P.goal = [to[0], to[1], to[2] + P.size[2] / 2]; return g1; };
  // silver traces: each arm writes its own half of the board
  T.c1_tr0 = 40; const traces = W.TRACES = traceLines();
  const trace = (k, sg) => { const arm = ARMS[k], cv = conv[k], z = BT + 0.0008; for (const L0 of traces) { let L = L0; if (sg < 0 && Math.min(L[0][0], L[1][0]) >= 0) continue; if (sg > 0 && Math.max(L[0][0], L[1][0]) <= 0) continue; L = L.map(([x, y]) => [sg < 0 ? Math.min(x, 0) : Math.max(x, 0), y]);
      moveTo(arm, cv([L[0][0], L[0][1], z + 0.010]), NEEDLE); moveTo(arm, cv([L[0][0], L[0][1], z]), NEEDLE); for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); key(arm, arm.t + d / 0.005, cv([L[i][0], L[i][1], z]), NEEDLE, { draw: "silver" }); } const e = L[L.length - 1]; moveTo(arm, cv([e[0], e[1], z + 0.012]), NEEDLE); } };
  A.t = T.c1_tr0; trace("A", -1); foldArm(A, 6); B.t = A.t - 3; trace("B", 1); foldArm(B, 6); T.c1_tr1 = B.t;
  lane("body", T.c1_tr0, T.c1_tr1, "silver traces"); ev(T.c1_tr0, "The two arms write the silver traces, each on its own half of the board");
  T.c1_so0 = T.c1_tr1; for (const [k, what] of [["A", "so"], ["B", "so"], ["A", "ti"], ["B", "ti"]]) { const arm = ARMS[k]; arm.t = Math.max(A.t, B.t) - 3; if (what === "ti" && k === "A") T.c1_so1 = T.c1_ti0 = arm.t;
    for (const s of sites) if (s.who === k) pp(k, s[what], [s.x, s.y, what === "so" ? BT : BT + BN.plate], what === "so" ? BN.plate : BN.tileH); if (k === "A" && what === "ti") pp("A", flex, [-0.036, 0.028, BT], 0.0005); foldArm(arm, 6); }
  T.c1_ti1 = Math.max(A.t, B.t); lane("body", T.c1_so0, T.c1_so1, "sockets"); lane("body", T.c1_ti0, T.c1_ti1, "tiles into the sockets"); ev(T.c1_so0, "The arms set the sockets on the board"); ev(T.c1_ti0, "The arms drop the tiles into the sockets: power, drivers, pressure, flow");
  T.c1_cm0 = T.c1_ti1; B.t = T.c1_cm0; T.c1_press = pp("B", cm5, [0.004, 0.002, BT], 0.0047, { press: 0.0035 }) - 4; foldArm(B, 6); T.c1_cm1 = B.t; lane("body", T.c1_cm0, T.c1_cm1, "bought module"); ev(T.c1_cm0, "Arm B sets the bought module and presses it down");
  // the seal: each arm fills its own half of the dam with silicone; it cures 4 h before the pod may meet water or gel
  T.c1_se0 = T.c1_cm1 + 10; const seal = sealPath(); W.SEAL = seal; const fill = (k, sg) => { const arm = ARMS[k], cv = conv[k], z = TZ + 0.0150; let f = 0; for (const L of seal) { const y = L[0][1], q = [[sg * 0.002, y], [sg * 0.047, y]]; if (f++ % 2) q.reverse(); moveTo(arm, cv([q[0][0], q[0][1], z]), 1); key(arm, arm.t + 0.045 / 0.017 * 6, cv([q[1][0], q[1][1], z]), 1, { draw: "seal" }); } moveTo(arm, cv([sg * 0.03, 0, 0.05]), 1); foldArm(arm, 8); };
  A.t = T.c1_se0; fill("A", -1); B.t = A.t; fill("B", 1); T.c1_se1 = B.t; T.c1_cure1 = T.c1_se1 + 4 * H;
  lane("body", T.c1_se0, T.c1_se1, "seal (Ecoflex 00-30)"); lane("body", T.c1_se1, T.c1_cure1, "seal cures, 4 h", "cure"); ev(T.c1_se0, "The dam fills with silicone: the board becomes the pod. Nothing electronic ever meets water or gel");
  // arm B takes the pod at its near end (35 mm off the middle), so that it can later lay it where arm C prints, and puts it on the shelf of tail B
  const podH = 0.0122, pod = part("pod", "pod: the sealed board of the newborn (Feeler: three flow sensor tiles), 104 x 74 x 12 mm", [0.104, 0.074, podH], 0.098, { elec: true, sealed: true, phys: 1, src: "the bench", dst: "the open floor panel of the pack" });
  W.POD = pod; T.pod_seal = T.c1_se1; const wide = (arm, t0, t1) => GRIPS.push({ arm, part: "pod", t0, t1, wide: 1 }), gx = BN.gripX;
  B.t = T.c1_cure1; moveTo(B, fromFront([gx, 0, 0.06])); moveTo(B, fromFront([gx, 0, TZ + podH + 0.004])); moveTo(B, fromFront([gx, 0, TZ + podH - 0.0015]), 0, { slow: 2 }); const q0 = B.t; wait(B, 2);
  moveTo(B, fromFront([gx, 0, TZ + podH + 0.03]), 0, { slow: 3 }); moveTo(B, fromFront([gx, 0, 0.150]), 0, { slow: 1.5 }); T.shOut = B.t; wait(B, 8); moveTo(B, [BN.shelfX, 0, 0.150], 0, { slow: 2 }); moveTo(B, [BN.shelfX, 0, BN.shelfZ + podH + 0.004], 0, { slow: 2 }); moveTo(B, [BN.shelfX, 0, BN.shelfZ + podH - 0.001], 0, { slow: 3 }); wait(B, 1.5); const q1 = B.t; wide("B", q0, q1); wait(B, 1); moveTo(B, [BN.shelfX, 0, 0.150]); T.shIn = B.t; wait(B, 11); foldArm(B, 8); T.pod_up = B.t + 2;      /* the shelf goes in before the arm folds: the physics showed the cup resting on it otherwise */
  lane("body", T.c1_cure1, T.pod_up, "tail B takes the pod"); ev(T.c1_cure1, "Arm B lifts the pod onto the shelf of its own tail");
  for (const p of PARTS) if (p !== pod && p.id !== "tray" && p.phys) p.until = T.c1_se1; pod.from = T.c1_se1;
  T.tray_up = T.pod_up;
  /* ================================================= gel into the bench; tail B then leaves with the pod (with gel in it the head stays down with one tail) */
  T.gel0 = T.pod_up; T.gel1 = T.gel0 + G.forms.parent.gel_L[0] / 0.5 * 60; lane("body", T.gel0, T.gel1, "gel fills the bench"); ev(T.gel0, "Gel fills the head of the first pair");
  const F2 = dockAt(HOME, "front"), F1 = dockAt(BENCH, "front"), offX = 0.80; T.b1 = T.gel1 + 40; T.b2 = T.b1 + 330;
  tp("B", T.b1, F1); tp("B", T.b1 + 70, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b1 + 250, { x: F2.x + offX, y: F2.y, yaw: Math.PI }); tp("B", T.b2, F2);
  lane("ow", T.b1, T.b2, "tail B brings the pod", "transit"); ev(T.b1, "Tail B carries the pod to the second pair");

  /* ================================================= the head print: tail C alone. One arm lays every panel; the pack is folded so that every panel lies in its reach */
  const P3 = G.feed.head, PLY = G.fold.pack_layers, NLY = PLY.length, PL = G.fold2.pod_layer; T.layer = P3.total_h * H / NLY; W.PACK = { t2: G.fold.layer_mm / 1000, layers: NLY, list: PLY, t: G.fold.layer_mm / 1000 };
  T.hp0 = Math.max(300, T.b2 - 110 - (PL + 0.5 * 0.93) * T.layer);      /* tail C has folded its arm before tail B comes in with its arm laid forward */ C.t = 0; T.pod_in = 0; let hold = 0;
  C.t = T.hp0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() });
  T.LAY = [];
  for (let l = 0; l < NLY; l++) { const L = PLY[l], z = L[2] + 0.6 * W.PACK.t, half = layerPath(L), t0 = Math.max(C.t, T.hp0 + l * T.layer + hold), mid = l === PL ? 0.5 : 2, len = pathLen(half); T.LAY.push(t0);
    moveTo(C, fromBack([half[0][0], half[0][1], z + 0.006]), 1); C.t = Math.max(C.t, t0); key(C, C.t, fromBack([half[0][0], half[0][1], z + 0.002]), 1); let run = 0, stopped = false;
    for (let i = 1; i < half.length; i++) { const p = half[i - 1], q = half[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); run += d; key(C, C.t + d / len * T.layer * 0.93, fromBack([q[0], q[1], z + 0.002]), 1, { draw: "bead", layer: l });
      if (!stopped && run / len > mid) { stopped = true; moveTo(C, fromBack([q[0], q[1], z + 0.02]), 1); foldArm(C, 12); const tq = Math.max(C.t, T.b2 + 40);      // the lower skin of this panel is wet: the pod goes in now
        B.t = tq; moveTo(B, [BN.shelfX, 0, 0.150]); T.shOut2 = B.t; wait(B, 9); moveTo(B, [BN.shelfX, 0, BN.shelfZ + podH + 0.004]); moveTo(B, [BN.shelfX, 0, BN.shelfZ + podH - 0.0015], 0, { slow: 2 }); const r0 = B.t; wait(B, 2); const bx = L[4], zb = L[2] + 0.0012;
        moveTo(B, [BN.shelfX, 0, 0.150], 0, { slow: 2 }); T.shIn2 = B.t; wait(B, 11); moveTo(B, fromFront([bx + gx, 0, 0.108]), 0, { slow: 2 }); moveTo(B, fromFront([bx + gx, 0, zb + podH + 0.004]), 0, { slow: 2 }); moveTo(B, fromFront([bx + gx, 0, zb + podH - 0.0010]), 0, { slow: 4 }); wait(B, 4); const r1 = B.t; wide("B", r0, r1); wait(B, 2); T.pod_pressed = r1; T.pod_in = r0; 
        moveTo(B, fromFront([bx + gx, 0, 0.105])); foldArm(B, 8); T.bedAt = [bx, 0, zb]; hold += B.t + 120 - T.hp0 - (l + mid) * T.layer - (hold); hold = Math.max(0, hold); C.t = B.t + 40 + 80; ev(r0 - 20, "Arm B lays the pod into the fresh panel; tail C prints on over it"); moveTo(C, fromBack([q[0], q[1], z + 0.006]), 1); } }
    moveTo(C, fromBack([half[half.length - 1][0], half[half.length - 1][1], z + 0.006]), 1); }
  foldArm(C, 12); T.hp1 = C.t;
  lane("body2", T.hp0, T.hp1, "head print, one arm, " + (P3.silicone_mL / 1000).toFixed(2) + " L"); ev(T.hp0, "Tail C alone prints the next head, folded flat in the gel");
  pod.wallFrom = T.pod_pressed + 3;
  /* ================================================= tail B goes home; the two arms of the first pair print the links of an arm in the gel */
  T.b3 = B.t + 40; T.b4 = T.b3 + 330; tp("B", T.b3, F2); tp("B", T.b3 + 80, { x: F2.x + offX, y: F2.y, yaw: Math.PI }); tp("B", T.b3 + 260, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b4, F1);
  lane("ow", T.b3, T.b4, "tail B goes back", "transit"); ev(T.b3, "Tail B goes back to the first pair");
  // a new arm in two printed pieces: the turntable, printed where it will stand, and the linkage, all six links in one print, lying on its side, with a film of gel in every joint. The base plate of an arm is part of the floor of a tail and is printed with the tail
  const X = W.ASM = asmPlan();
  const EXT = (0.070 - AR.tools.cup) / (AR.tools.needle - AR.tools.cup);      // the epoxy mixer is 20 mm shorter, so the two arms meet in the middle at every height
  T.lp0 = T.b4 + 60; T.lp1 = T.lp0 + X.mL / 2 / 1.8 * 60; const zTop = 0.088, nz = 24;
  for (const o of X.parts) part(o.id, o.kind, o.size, o.mass, Object.assign({ phys: 3, asm: 1 }, o));
  // each arm prints its own half of every link. The order and the direction of arm B are searched layer by layer, so that the two heads stay as far apart as they can
  const secs = (z, sg) => { const R = []; for (const b of X.boxes) { if (z < b[4] || z > b[5]) continue; const x0 = Math.max(sg < 0 ? -9 : 0.004, b[0] + 0.004), x1 = Math.min(sg < 0 ? -0.004 : 9, b[1] - 0.004); if (x1 - x0 < 0.004) continue; R.push([x0, x1, Math.max(-0.154, b[2] + 0.004), Math.min(0.154, b[3] - 0.004)]); } return R; };
  const loops = (R, rt, ph, dir) => R.map((_, j) => { const r = R[(j + rt) % R.length], c = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]], o = []; for (let m = 0; m <= 4; m++) o.push(c[(((ph + dir * m) % 4) + 4) % 4]); return o; });
  const at = (P, u) => { const n = P.length, v = Math.min(n - 1e-6, u * n), j = Math.floor(v), w = (v - j) * 4, m = Math.min(3, Math.floor(w)), a0 = P[j][m], b0 = P[j][m + 1]; return [lerp(a0[0], b0[0], w - m), lerp(a0[1], b0[1], w - m)]; };
  A.t = B.t = T.lp0 - 20; for (const q of [A, B]) key(q, q.t, null, 0, { q: FOLD.slice() }); const dt = (T.lp1 - T.lp0) / nz; T.epoxyApart = 9;
  for (let i = 0; i < nz; i++) { const z = 0.010 + (zTop - 0.010) * i / nz, tz = T.lp0 + dt * i, RA = secs(z, -1), RB = secs(z, 1); if (!RA.length && !RB.length) continue; const PA = loops(RA, 0, 0, 1); let best = -1, PB = []; if (!RA.length || !RB.length) { PB = RB.length ? loops(RB, 0, 0, 1) : []; best = 9; }
    if (best < 0) for (let rt = 0; rt < RB.length; rt++) for (let ph = 0; ph < 4; ph++) for (const dir of [1, -1]) { const Q = loops(RB, rt, ph, dir); let m = 9; for (let q = 0; q <= 120 && m > best; q++) { const p1 = at(PA, q / 120); for (const e of [-0.012, 0, 0.012]) { const p2 = at(Q, clamp(q / 120 + e, 0, 1)); m = Math.min(m, Math.max(Math.abs(p1[0] - p2[0]) - 0.030, Math.abs(p1[1] - p2[1]) - 0.040)); } } if (m > best) { best = m; PB = Q; } }
    // where the two heads would come closer than 25 mm, the arms print this layer one after the other; the one that waits stands back over its own side
    const turn = best < 0.025; if (!turn) T.epoxyApart = Math.min(T.epoxyApart, best); const back = (arm, k) => moveTo(arm, conv[k]([k === "A" ? -0.125 : 0.125, 0, z + 0.020]), EXT);
    for (const [arm, k, P] of [[A, "A", PA], [B, "B", PB]]) { if (!P.length) { arm.t = Math.max(arm.t, tz); back(arm, k); continue; } const s0 = !turn ? 0 : k === "A" ? 0 : 0.52, s1 = !turn ? 1 : k === "A" ? 0.46 : 0.98; if (turn && k === "B") { arm.t = Math.max(arm.t, tz); back(arm, k); }
      P.forEach((loop, j) => { const u0 = tz + dt * (s0 + (s1 - s0) * j / P.length), u1 = tz + dt * (s0 + (s1 - s0) * (j + 1) / P.length); arm.t = Math.max(arm.t, u0); moveTo(arm, conv[k]([loop[0][0], loop[0][1], z + 0.004]), EXT); arm.t = Math.max(arm.t, u0 + 2); loop.forEach((q, m) => key(arm, Math.max(arm.t + 1, lerp(u0 + 6, u1 - 4, m / 4)), conv[k]([q[0], q[1], z]), EXT, m ? { draw: "epoxy", layer: 1000 + i } : {})); }); if (turn && k === "A") back(arm, k); } }
  foldArm(A, 12); foldArm(B, 12);
  T.lp1 = Math.max(A.t, B.t); T.lc1 = T.lp1 + 24 * H; T.dr1 = T.lc1 + G.forms.parent.gel_L[0] / 0.5 * 60;
  lane("body", T.lp0, T.lp1, "parts of an arm, epoxy, " + Math.round(X.mL) + " mL"); lane("body", T.lp1, T.lc1, "epoxy cures, 24 h", "cure"); lane("body", T.lc1, T.dr1, "gel drains"); ev(T.lp0, "The two arms print a new arm in epoxy, in two pieces: the turntable, and all six links in one print, with gel in every joint"); ev(T.lc1, "The gel drains");
  assemble(A, B, X, conv);
  T.cure0 = T.hp1; T.cure1 = T.cure0 + 16 * H; lane("body2", T.cure0, T.cure1, "cure, 16 h (Dragon Skin 30)", "cure");
  // ================================================= the "birth", as the soft body simulation gave it (soft.c, birth.json, birth.bin): the air goes into the hollow of the body, the pack opens and floats up; the cup of arm C holds the valve at
  // the tip of the stern, pushes it to the end of its reach, and from there the cord, filled by the same air, grows and pushes the body over the lip. The simulation runs faster than life (every force stays static); here it is stretched to real time.
  const SM = W.SIM; T.bi0 = T.cure1; T.bU = T.b3; T.air0 = T.bi0 + 60; const iC = SM.phase.findIndex((p) => p === 1), sPush = iC * SM.dt, sCord = SM.result.cord_from_s, sFree = SM.result.free_s, sEnd = (SM.frames - 1) * SM.dt;
  T.s1a = T.air0 + 360; T.pushEnd = T.s1a + 55; T.cordOff = T.pushEnd + 170; T.free = T.cordOff + 45; T.simK = [[T.air0, 0], [T.s1a, sPush], [T.pushEnd, sCord], [T.cordOff, sFree], [T.free, sEnd]];
  const valve = (t) => W.simAt(t).valve;
  C.t = T.air0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() }); { const v0 = valve(T.air0); moveTo(C, fromBack([v0[0], v0[1], v0[2] + 0.04])); moveTo(C, fromBack(v0)); key(C, T.air0, fromBack(v0), 0); }
  const cupAt = (p) => { const c = [Math.max(p[0], -0.120), p[1], Math.min(p[2], 0.148)]; return fromBack(c); };
  for (let k = 1; k <= 40; k++) { const t = lerp(T.air0, T.s1a, k / 40); key(C, t, cupAt(valve(t)), 0, { push: "air" }); }
  for (let k = 1; k <= 12; k++) { const t = lerp(T.s1a, T.pushEnd, k / 12); key(C, t, cupAt(valve(t)), 0, { push: "push" }); }
  T.cordBase = valve(T.pushEnd).slice(); key(C, T.cordOff, cupAt(T.cordBase), 0, { push: "cord" }); moveTo(C, fromBack([T.cordBase[0] - 0.03, 0, 0.16])); foldArm(C, 10);
  lane("body2", T.bi0, T.free, "birth, from the open side");
  ev(T.air0, "The cup of arm C sits on the valve at the stern and gives the air: the pack opens and the body floats up on the gel"); ev(T.s1a, "Arm C pushes the stern: the bow comes out on the open side"); ev(T.pushEnd, "Arm C is at the end of its reach; the cord at the stern fills and goes on pushing"); ev(T.cordOff, "The body is over the lip and swims free");

  /* ================================================= growing up beside the parent body; then tail B docks to the grown newborn */
  growPlan();
  lane("body2", T.free, T.P0, "rests", "wait"); lane("body2", T.P0, T.park, "swims its laps", "comp"); lane("body2", T.park, T.end, "stands beside the new body", "wait");
  lane("ow", T.free, T.park, "the newborn grows: beside the parent body, then alone for longer and longer", "comp"); lane("ow", T.fill0, T.fill1, "takes in gel and settles"); lane("ow", T.nd0, T.nd1, "tail B docks", "transit"); lane("ow", T.nd1, T.end, "a second body", "comp");
T.nd0 = Math.max(T.nd0, T.as1 + 60); T.nd1 = T.nd0 + 420; T.end = T.nd1 + 420; tp("B", T.nd0, F1); { const e = echelon(T.park), dk = dockAt({ x: e.x, y: e.y, z: 0, yaw: Math.PI }, "back", G.forms.Feeler.a), f = W.rot(dk.yaw, [-0.5, 0, 0]); T.preD = { x: dk.x + f[0], y: dk.y + f[1], yaw: dk.yaw }; const far = Math.max(F1.x + offX, T.preD.x + 0.15); tp("B", T.nd0 + 140, { x: far, y: F1.y, yaw: Math.PI }); tp("B", T.nd0 + 260, { x: far, y: T.preD.y, yaw: T.preD.yaw }); tp("B", T.nd0 + 300, T.preD); tp("B", T.nd1, dk); }
  ev(T.free, "The newborn floats free, small and pleated"); ev(T.P0, "The parent body swims off with one tail; the newborn falls in beside it"); LP.EXC.forEach((e, i) => { ev(e.t0, "The newborn stays alone for " + ["", "one lap", "two laps", "three laps"][e.laps]); if (!i) ev(e.t1, "The parent body comes by again and the newborn falls in beside it"); });
  ev(T.fill0, "Full grown, the skin is taut. The new head takes in gel and settles on the floor, level with a tail"); ev(T.nd0, "Tail B comes to the new head"); ev(T.nd1 + 40, "Three heads, three tails");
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
    { x: -0.036, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: power" },
    { x: -0.026, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: pump driver" },
    { x: -0.016, y: -0.026, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: valve driver" },
    { x: -0.044, y: -0.012, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, fore, port" },
    { x: -0.044, y: 0.014, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, fore, starboard" },
    { x: 0.006, y: -0.027, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: pressure" },
    { x: 0.040, y: -0.027, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, aft" },
  ];
}
function sealPath() { const L = [], n = 9; for (let i = 0; i < n; i++) { const y = -0.033 + 0.066 * i / (n - 1); L.push(i % 2 ? [[0.048, y], [-0.048, y]] : [[-0.048, y], [0.048, y]]); } return L; }
W.panelHalf = (q, x) => { const w = q[3], u = clamp((x / q[0] + 1) / 2, 0, 1) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(u)); return lerp(w[i], w[i + 1], u - i); };      // half width of a panel of the pack at x
function layerPath(q) {      // a panel by one arm: lines of 1.5 mm beads drawn at a 12 mm spacing (each drawn line stands for 8 beads), cut to the outline of the panel; q[4] is the middle of the panel in x
  const pts = [], Wd = 2 * q[1], n = Math.round(Wd / 0.012), xc = q[4]; let flip = 0;
  for (let i = 0; i <= n; i++) { const y = -Wd / 2 + 0.002 + (Wd - 0.004) * i / n; let x0 = null, x1 = null; for (let k = 0; k <= 60; k++) { const x = -q[0] + 0.001 + (2 * q[0] - 0.002) * k / 60; if (W.panelHalf(q, x) >= Math.abs(y)) { if (x0 === null) x0 = x; x1 = x; } } if (x0 === null || x1 - x0 < 0.004) continue; if (flip++ % 2) pts.push([xc + x1, y], [xc + x0, y]); else pts.push([xc + x0, y], [xc + x1, y]); }
  return pts;
}
function asmSize(n) { const b = AR.links.find((l) => l.name === n).bbox; return [b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]]; }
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
  const e0 = W.SIM.end, out = { x: HOME.x + e0[0], y: HOME.y + e0[1], z: 0, yaw: HOME.yaw + e0[3] }, side = { x: HOME.x + G.birth.exit_x + 0.06, y: HOME.y - echOff(growF(LP.join)) - 0.01, z: 0, yaw: 0 };
  const clear = { x: HOME.x + G.birth.exit_x + 0.10, y: out.y, z: 0, yaw: out.yaw * 0.5 };      // first straight out from under the tip of the head, then to the side
  if (t < LP.join) return { pose: t < T.free + 90 ? interp2(out, clear, ease((t - T.free) / 90)) : interp2(clear, side, ease((t - T.free - 90) / 230)), gap: null, away: 0 };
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


/* the new arm: where its pieces lie, their weights, and the frames of the bodies. d: the head turned half a turn (tail A at +x); R turns it back */
function asmPlan() {
  const m = Object.fromEntries(AR.links.map((l) => [l.name, l.epoxy_g / 1000])), S = AR.S, x0 = -0.010, zt = BN.tz + BN.dam[2] + 0.0005, az = zt - 0.093, R = (p) => [-p[0], -p[1], p[2]];
  const links = ["In_1", "Out_1", "In_2", "Out_2", "Join", "EE"], q = [0, 0, 85 * D2R], sum = links.reduce((a, n) => a + m[n], 0);
  const up = (p) => [x0 - p[1], p[0], p[2] + az];      // a point of the arm frame, standing, in d
  const cT = [0, -0.010, 0.126], piv = [-0.0021, -0.035, 0.217];      // the origins of the two bodies in the arm frame; the pivot of the handle lies 20 mm over the centre of mass
  const lx = 0.066, lz = 0.0565, lie = (p) => [lx - p[1], p[2] - piv[2], lz - (p[0] - piv[0])];      // the linkage lying on its side, in d
  const qUp = [0, 0, -Math.SQRT1_2, Math.SQRT1_2], qLie = [0.5, 0.5, -0.5, 0.5];
  const mot = { L: 0.042, W: 0.042, sh: 0.042, m: 0.28, y1: 0.070, out: 0.0155, y0: 0.115, cup: 0.0085 }, off = 0.041, hh = 0.0235;
  const o = { x0, zt, az, R, up, lie, cT, piv, q, links, mot, off, hh, legs: [-0.072, 0.018], lx, lz, bars: [-0.060, 0.060], barZ: lz - 0.0193, sx: x0 - S[1], sz: S[2] + az, shelfRel: -0.036, shelfC: 0.0185, sum };
  o.postZ = zt + 0.0044;      // two posts on the tray under the ledges: with one motor on its side the light turntable would tip over
  o.pad0 = [lx - piv[1], -off, lz + hh]; o.pad1 = [x0 - piv[1], -off, piv[2] + az + hh]; o.turn_kg = m.B_Rot * 0.631 + 0.012; o.hang_kg = 0.010; o.mL = (o.turn_kg + sum + o.hang_kg + 0.008) / 1.15 * 1000;
  const tw = R(up(cT)), lw = R(lie(piv)), mz = BN.shelfZ + mot.W / 2;
  o.parts = [{ id: "as_turn", kind: "turntable of the new arm, printed", size: [0.100, 0.093, 0.066], mass: o.turn_kg, at0: tw, q0: qUp, from: 0, src: "printed in the gel, where it stands", dst: "the new arm" },
    { id: "as_link", kind: "linkage of the new arm: six links printed as one mechanism", size: [0.198, 0.110, 0.038], mass: sum, at0: lw, q0: qLie, src: "printed in the gel, lying on its side", dst: "the slot of the turntable" },
    { id: "as_hang", kind: "handle that turns, printed with the linkage", size: [0.032, 0.032, 0.004], mass: o.hang_kg, at0: lw, q0: [0, 0, 1, 0], src: "printed with the linkage", dst: "stays on the arm" }];
  for (const p of o.parts) p.from = T.lp0;
  for (const [n, sg] of [["1", 1], ["2", -1]]) o.parts.push({ id: "as_mot" + n, kind: "motor " + n + " with its gears, 42 x 42 x 42 mm (bought), 0.28 kg, its shaft is the pin of the shoulder", size: [mot.L, mot.W, mot.W], mass: mot.m, elec: true, tail: "A", at0: [-(o.shelfC + o.shelfRel), -sg * 0.0225, mz], q0: [0, 0, 1, 0], sg, rel: [0.036, -sg * 0.0225, mz], from: 0, src: "the shelf of tail A, dry", dst: "the side of the turntable" });
  const B3 = (x, X, y, Y, z, Z) => { const a = R([x, y, z]), b = R([X, Y, Z]); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), z, Z]; };
  o.boxes = [B3(x0 - 0.036, x0 + 0.056, -0.050, 0.050, zt, zt + 0.0165), B3(x0 - 0.036, x0 + 0.056, 0.0205, 0.050, zt + 0.0165, zt + 0.066), B3(x0 - 0.036, x0 + 0.056, -0.050, -0.0205, zt + 0.0165, zt + 0.066), B3(o.sx - 0.021, o.sx + 0.021, 0.050, 0.092, zt + 0.004, zt + 0.013), B3(o.sx - 0.021, o.sx + 0.021, -0.092, -0.050, zt + 0.004, zt + 0.013),
    B3(lx - 0.013, lx + 0.052, 0.047, 0.098, lz - 0.0193, lz + 0.0193), B3(lx + 0.006, lx + 0.039, -0.106, 0.047, lz - 0.0193, lz + 0.0193), B3(lx - 0.013, lx, -0.071, 0.047, lz - 0.0193, lz + 0.0193), B3(lx + 0.040, lx + 0.070, -0.070, 0.047, lz - 0.0193, lz + 0.0193), B3(lx + 0.070, lx + 0.097, -0.106, -0.054, lz - 0.0193, lz + 0.0193),
    B3(o.pad0[0] - 0.016, o.pad0[0] + 0.016, -off - 0.016, -off + 0.016, o.pad0[2] - 0.004, o.pad0[2]), ...[-1, 1].map((q) => B3(o.sx - 0.010, o.sx + 0.010, q * 0.084 - 0.005, q * 0.084 + 0.005, 0.010, o.postZ)), ...o.bars.map((y) => B3(0.055, 0.150, y - 0.004, y + 0.004, 0.012, o.barZ))];
  return o;
}
/* the assembly: tail A slides its shelf in with the two motors; arm B hangs them on the two sides of the turntable, the shafts half way in; arm A lifts the linkage by its handle, the weight turns it upright, and brings it into the slot from the front; arm B pushes the two shafts through the hub */
function assemble(A, B, X, conv) {
  const c = X.R, L = (p) => conv.A(c(p)), M = (p) => conv.B(c(p)), Q = X.mot, t0 = T.as0 = T.dr1 + 30, rot = W.TOOLROT = [], mz = BN.shelfZ + Q.W, big = (arm, part, a, b) => GRIPS.push({ arm, part, t0: a, t1: b, big: 1 }), topZ = X.sz + Q.W / 2;
  A.t = t0; key(A, t0, null, 0, { q: FOLD.slice() }); B.t = t0; key(B, t0, null, 0, { q: FOLD.slice() }); moveTo(A, L([0.060, 0, 0.180]));      /* over the shelf: folded, its head would stand in the way of the motors */ T.shA0 = A.t + 1; B.t = T.shA0 + 6;
  for (const [id, sg] of [["as_mot1", 1], ["as_mot2", -1]]) { const px = X.shelfC + X.shelfRel, py = sg * 0.0225, wy = Q.y0 * sg;
    moveTo(B, M([-0.090, py, mz + 0.007])); moveTo(B, M([px, py, mz + 0.005])); moveTo(B, M([px, py, mz - 0.0012]), 0, { slow: 2 }); const g0 = B.t; wait(B, 1.5); moveTo(B, M([px, py, mz + 0.004]), 0, { slow: 3 }); moveTo(B, M([-0.070, sg * 0.045, mz + 0.010]), 0, { slow: 2 }); const r0 = B.t; moveTo(B, M([-0.085, wy, mz + 0.007]), 0, { slow: 3 }); rot.push({ arm: "B", t0: r0, t1: B.t, a: 0, b: -sg * Math.PI / 2 }); if (id === "as_mot2") T.shA1 = r0;
    moveTo(B, M([-0.085, wy, 0.103]), 0, { slow: 1.5 }); moveTo(B, M([X.sx, wy, 0.099]), 0, { slow: 2 }); moveTo(B, M([X.sx, wy, topZ + 0.0018]), 0, { slow: 2 }); wait(B, 1); moveTo(B, M([X.sx, sg * (Q.y1 + Q.out), topZ + 0.0018]), 0, { slow: 4 }); moveTo(B, M([X.sx, sg * (Q.y1 + Q.out), topZ - 0.0008]), 0, { slow: 2 }); wait(B, 1); const g1 = B.t; big("B", id, g0, g1); wait(B, 1); moveTo(B, M([X.sx, sg * (Q.y1 + Q.out), topZ + 0.02])); moveTo(B, M([-0.080, wy, 0.112])); const r1 = B.t; moveTo(B, M([-0.080, sg * 0.05, 0.150])); rot.push({ arm: "B", t0: r1, t1: B.t, a: -sg * Math.PI / 2, b: 0 }); }
  foldArm(B, 8); T.as_m = B.t;
  A.t = Math.max(T.shA1 + 11, T.as_m - 6); T.as_wait = A.t; const p0 = X.pad0, p1 = X.pad1, at = (p, z, o) => moveTo(A, L([p[0], p[1], z]), 0, o); T.as_l0 = A.t;
  at(p0, p0[2] + 0.03); at(p0, p0[2] + 0.004); at(p0, p0[2] - 0.0012, { slow: 2 }); const h0 = A.t; T.as_grip = h0; wait(A, 1.5); at(p0, p1[2] + 0.006, { slow: 6 }); T.as_up = A.t; wait(A, 5); moveTo(A, L([p1[0], p1[1], p1[2] + 0.004]), 0, { slow: 6 }); wait(A, 3); at(p1, p1[2] - 0.0004, { slow: 6 }); wait(A, 2); T.as_seat = A.t;
  B.t = A.t; for (const [id, sg] of [["as_mot1", 1], ["as_mot2", -1]]) { const y0 = sg * (Q.y1 + Q.out + Q.cup), y1 = sg * (Q.y1 + Q.cup), wy = Q.y0 * sg; const r0 = B.t; moveTo(B, M([-0.080, wy, 0.112])); rot.push({ arm: "B", t0: r0, t1: B.t, a: 0, b: -sg * Math.PI / 2 }); moveTo(B, M([X.sx, y0, topZ + 0.02])); moveTo(B, M([X.sx, y0, topZ + 0.004])); moveTo(B, M([X.sx, y0, topZ - 0.0008]), 0, { slow: 2 }); const g0 = B.t; wait(B, 1.5); key(B, B.t + 9, M([X.sx, y1, topZ - 0.0002]), 0); wait(B, 1.5); big("B", id, g0, B.t); wait(B, 1); moveTo(B, M([X.sx, y1, topZ + 0.02])); moveTo(B, M([-0.080, wy, 0.112])); const r1 = B.t; moveTo(B, M([-0.080, sg * 0.05, 0.150])); rot.push({ arm: "B", t0: r1, t1: B.t, a: -sg * Math.PI / 2, b: 0 }); }
  foldArm(B, 8); A.t = B.t; wait(A, 2); big("A", "as_hang", h0, A.t); wait(A, 1); moveTo(A, L([p1[0], p1[1], p1[2] + 0.004])); moveTo(A, L([p1[0] + 0.05, p1[1], p1[2] + 0.004])); foldArm(A, 8); T.as1 = A.t + 5;
  lane("body", T.as0, T.as1, "the new arm is put together"); ev(T.as0, "Arm B takes the two motors from the shelf of tail A and hangs them on the turntable"); ev(T.as_l0, "Arm A lifts the linkage by its handle: the weight turns it upright"); ev(T.as_seat, "Arm B pushes the two motors in: their shafts are the pins of the shoulder");
}
W.toolRot = (k, t) => { let v = 0; for (const r of W.TOOLROT || []) if (r.arm === k && t >= r.t0) v = lerp(r.a, r.b, ease((t - r.t0) / Math.max(0.1, r.t1 - r.t0))); return v; };
/* the shelf of tail A, for the motors: metres out of its place in the tail */
W.shelfA = (t) => { const w = ease((t - T.shA0) / 8) * (1 - ease((t - T.shA1) / 10)); return (BOWL.a - W.ASM.shelfC) * w; };

W.state = function (t) {
  const S = { t, tails: {}, arms: {}, parts: [], nb: {}, cells: {} };
  S.P = parentPose(t); S.tails.A = dockAt(BENCH, "back"); S.tails.C = dockAt(S.P, "back"); S.tails.B = interpPath(TAILS.B.path, t);
  for (const k in ARMS) { const a = ARMS[k], tl = S.tails[a.tail]; if (!tl) continue; const st = armAt(a, t);
    { const w = awayW(a.tail, t); if (w > 0) { const g = w * clamp(1 - Math.hypot(st.q[0] - FOLD[0], st.q[1] - FOLD[1], st.q[2] - FOLD[2]) / 0.35, 0, 1); if (g > 0) { st.q = st.q.map((v, i) => v + (LOW[i] - FOLD[i]) * g); st.tip = fkArm(st.q, st.ext).tip; st.low = g; } } }
    const f = fkArm(st.q, st.ext);
    S.arms[k] = Object.assign(st, { fk: f, tipW: toWorld(tl, f.tip), yawW: tl.yaw + st.q[0] }); }
  // parts
  // every loose part is where the rigid body engine left it (physics.js, tracks in bake.json: position and quaternion in the frame of the first pair's head, of the shelf of tail B or of the head at HOME)
  for (const p of PARTS) { if (p.from && t < p.from || p.until && t >= p.until) continue; const inwall = p.wallFrom && t >= p.wallFrom, q = inwall ? { f: "b1", d: [T.bedAt[0], 0, T.bedAt[2] + p.size[2] / 2, 0, 0, 0, 1] } : trackAt(p, t); const fr = W.frame(S, q.f), pos = q.d.slice(0, 3), carried = GRIPS.find((g) => g.part === p.id && t > g.t0 && t < g.t1);
    S.parts.push({ p, seg: { frame: q.f, carried: carried ? carried.arm : null, inwall }, frame: fr, pos, yaw: 0, rot3: q.d.slice(3), w: toWorld(fr, pos), yawW: fr.yaw }); }
  // the gel in the head: none while the circuit is made; it rises as the silicone goes in and falls again as the newborn leaves (the newborn weighs what the difference holds)
  const g0 = G.gel_z[0], g1 = G.gel_z[1], up = (a, b) => lerp(0.002, g0, Math.sqrt(clamp((t - a) / (b - a), 0, 1)));
  S.gelA = t < T.gel0 ? 0 : t < T.lp0 ? up(T.gel0, T.gel1) : t < T.lc1 ? lerp(g0, g1, clamp((t - T.lp0) / 1200, 0, 1)) : W.drainZ(t);      // the head of the first pair
  S.gel = t < T.hp0 ? g0 : t < T.s1a ? lerp(g0, g1, clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1)) : lerp(g1, g0, clamp((W.simAt(t).out - 0.1) / 0.9, 0, 1));
  S.gelN = t < T.fill0 ? 0 : lerp(0.002, g0, Math.sqrt(clamp((t - T.fill0) / (T.fill1 - T.fill0), 0, 1)));      // and in the new head at the end
  { let n = 0; while (n < T.LAY.length - 1 && t >= T.LAY[n + 1]) n++; S.print = { head: t < T.hp0 ? 0 : t >= T.hp1 ? 1 : (n + clamp((t - T.LAY[n]) / ((T.LAY[n + 1] || T.hp1) - T.LAY[n]), 0, 0.999)) / T.LAY.length, links: clamp((t - T.lp0) / (T.lp1 - T.lp0), 0, 1) }; }
  S.shelf = W.shelfAt(t); S.shelfA = W.shelfA(t); newborn(S, t);
  return S;
};
W.drainZ = (t) => lerp(0.002, G.gel_z[1], Math.sqrt(clamp(1 - (t - T.lc1) / (T.dr1 - T.lc1), 0, 1)));
/* the shelf of tail B: 0 in the tail, 1 out over the lip */
W.shelfAt = (t) => { const w = (a, b) => ease((t - a) / 8) * (1 - ease((t - b) / 10)); return Math.max(w(T.shOut, T.shIn), w(T.shOut2, T.shIn2)); };
W.SHELF_IN = 0.185;
W.trackAt = trackAt;
function trackAt(p, t) { const K = W.BAKE.tracks && W.BAKE.tracks[p.id]; if (p.tail && t < T.as0) return { f: "t" + p.tail, d: [...p.rel, 0, 0, 1, 0] }; if (!K) return { f: "b0", d: [...(p.at0 || [0, 0, BN.tz - 0.002]), ...(p.q0 || [0, 0, 0, 1])] };
  let S = K[0]; for (const s of K) if (s.t[0] <= t) S = s; const X = S.t, D = S.d; if (t <= X[0]) return { f: S.f, d: D.slice(0, 7) }; const n = X.length; if (t >= X[n - 1]) return { f: S.f, d: D.slice(7 * (n - 1), 7 * n) };
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= t) lo = m; else hi = m; } const u = (t - X[lo]) / (X[hi] - X[lo]), a = D.slice(7 * lo, 7 * lo + 7), b = D.slice(7 * hi, 7 * hi + 7), sg = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, d = a.map((v, i) => lerp(v, (i > 2 ? sg : 1) * b[i], u)), L = Math.hypot(d[3], d[4], d[5], d[6]); for (let i = 3; i < 7; i++) d[i] /= L; return { f: S.f, d }; }
/* the simulated birth at a time: the place of the valve, the air, the pressure, the force, the share that is out */
W.simT = (t) => { const K = T.simK; if (t <= K[0][0]) return 0; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; };
W.simAt = (t) => { const S = W.SIM, v = clamp(W.simT(t) / S.dt, 0, S.frames - 1), i = Math.min(S.frames - 2, Math.floor(v)), u = v - i, m = (A) => lerp(A[i], A[i + 1], u); return { i, u, valve: [0, 1, 2].map((k) => lerp(S.valve[i][k], S.valve[i + 1][k], u)), V: m(S.V_L), p: m(S.p_Pa), F: m(S.F_N), out: m(S.out) }; };
/* the one newborn: a pack in the gel, then the way out, then free */
function newborn(S, t) {
  if (t < T.hp0) return; const F0 = G.growth2.f0, put = (f, pose, extra) => { S.nb.N = Object.assign({ form: "Feeler", key: "N", f, pose, s: W.nbScale(f) }, extra); };
  if (t < T.air0) { put(0, HOME, { mode: "pack", print: S.print ? S.print.head : 0 }); return; }
  if (t < T.free) { const q = W.simAt(t); put(F0, HOME, { mode: "exit", sim: q, adv: q.out }); return; }
  const f = growF(t), n = newbornPose(t), sink = ease((t - T.fill0) / (T.fill1 - T.fill0)); n.pose = Object.assign({}, n.pose, { z: W.floatZ("Feeler", f) * (1 - sink) });
  put(f, n.pose, { mode: "free", settle: 1 - ease((t - T.free) / 240), gap: n.gap, away: n.away, help: lerp(0.9, 0.2, clamp((f - F0) / (1 - F0), 0, 1)), docked: t >= T.nd1 ? "B" : null });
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
