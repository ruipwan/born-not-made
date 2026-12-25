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
const HOME = { x: -0.57, y: -0.25, z: 0, yaw: 0 };      // where the body stands while it works and gives "birth": the port of tail B points to +x, into the open water
const BENCH = { x: -0.57, y: 1.44, z: 0, yaw: 0 };      // round 17: the first pair, one head and tails A and B, stands here and makes the circuit and the parts of an arm; the second pair, a head and tail C, stands at HOME and prints the next head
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
/* round 24: at rest the forearm lies level and the tool stands over the platform, clear of what lies there. FOLD stays the key word of the arm programs (and sets their times); REST is the pose */
const REST = [0, 0, 15 * D2R], isFold = (q) => Math.abs(q[1] - FOLD[1]) < 1e-9 && Math.abs(q[2] - FOLD[2]) < 1e-9, poseOf = (q) => isFold(q) ? [q[0], REST[1], REST[2]] : q;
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
W.FOLD = REST;
// round 9: the travel pose. The corners of the eye stand at mid height, so a tail comes and goes with the arm laid low and forward: top 238 mm, the tool tip 110 mm up
const LOW = [0, 70.5 * D2R, 0]; W.LOW = LOW; W.LOWX = -0.4;      // and the tool drawn 14 mm into the head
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
W.init = function (geom, bake, birth, birthTail) { W.SIM = birth || W.SIM || null; if (W.SIM) W.SIM.f0 = W.SIM.V0 / W.SIM.VF; W.SIMT = birthTail || W.SIMT || null;      /* the ways out: the head, the tail */
  G = geom; AR = G.arm; if (typeof process !== 'undefined' && process.env && process.env.BNM_J1MIN) W.J1MIN = +process.env.BNM_J1MIN; if (typeof process !== 'undefined' && process.env && process.env.BNM_BSHIFT) AR.base_tail = [AR.base_tail[0] + +process.env.BNM_BSHIFT, AR.base_tail[1], AR.base_tail[2]]; BOWL = G.forms.parent; W.G = G; W.BAKE = bake || {}; DRX = AR.base_tail[0] + 0.252 + ((typeof process !== 'undefined' && process.env && +process.env.BNM_DRX) || 0); W.DRX = DRX;
  W.buildPath(); build();
  TAILS.A.away = []; TAILS.C.away = []; TAILS.B.away = [[T.b1, T.b2], [T.b3, T.b4], [T.b5, T.b6], [T.b7, T.b8], [T.ub0, T.ub3]]; TAILS.D.away = [[T.dl0, T.nd1]];
  // the rule of the arm: a tail that is not seated carries the arm folded low; the arm unfolds after the tail has seated and folds before the tail lets go (25 s each)
  EVENTS.sort((p, q) => p.t - q.t);
};

/* the bench: one flat tray on the floor of the head of the first pair. The board lies in the middle inside a low dam; every part lies beside it, so nothing has to be handed over and no shelf hangs in the air */
const BN = W.BN = { tz: 0.008, tray: [0.120, 0.200], board: [0.100, 0.070, 0.0013], dam: [0.106, 0.076, 0.0125, 0.0016], plate: 0.0007, sockH: 0.0022, wall: 0.0006, slack: 0.0004, tileH: 0.0015, cupN: 0.0015, cupW: 0.0075, deckX: [-0.030, 0.065], deckW: 0.150, deckZ: 0.110, podX: 0.030, motX: 0.040, motY: 0.045, rib: 0.0016, podDX: 0.0269, podY: 0.0385, crank: 0.12, drop: 0.025, vac: 60000 };
const GRIPS = W.GRIPS = [];      // {arm, part, t0, t1, wide}: the vacuum is on
function build() {
  for (const k in LANES) LANES[k].length = 0; PARTS.length = 0; EVENTS.length = 0; GRIPS.length = 0; W.TOOLROT = []; W.CRANKS = [];
  for (const k of ["A", "B", "C", "D"]) TAILS[k] = { path: [] };
  const tp = (k, t, pose) => TAILS[k].path.push({ t, pose: Object.assign({ z: 0 }, pose) });
  tp("B", 0, dockAt(BENCH, "front"));
  for (const k of ["A", "B", "C", "D"]) armOf(k, k);
  for (const k in ARMS) key(ARMS[k], 0, null, 0, { q: FOLD.slice() });
  const A = ARMS.A, B = ARMS.B, C = ARMS.C;
  const a = BOWL.a, fromBack = (p) => [a + p[0], p[1], p[2]], fromFront = (p) => [a - p[0], -p[1], p[2]], conv = { A: fromBack, B: fromFront, C: fromBack };
  const TZ = BN.tz, BT = TZ + BN.board[2], UP = 0.046, NEEDLE = 1;

  /* ================================================= the circuit (the head of the first pair is still dry) */
  part("tray", "printed tray, 120 x 200 mm, with a low dam round the board", [BN.tray[0], BN.tray[1], 0.004], 0.075, { phys: 1, src: "laid in before the run", dst: "stays: the flat floor of the bench" });
  const pin = (id, kind, size, mass, x, y, o = {}) => part(id, kind, size, mass, Object.assign({ phys: 1, at0: [x, y, (o.on || TZ) + size[2] / 2], src: "tray of the bench" }, o));
  /* round 25: a rib in the middle of the dam makes two boards out of one job: the right half becomes the pod of the head, the left half the pod of the tail */
  for (const [id, sg, what] of [["sheet", 1, "the pod of the head"], ["sheet2", -1, "the pod of the tail"]]) pin(id, "polyimide board, 49 x 70 x 1.3 mm (sources A2.3, A2.4), one half", [0.049, BN.board[1], BN.board[2]], 0.0063, sg * BN.podDX, 0, { dst: what });
  const sites = socketSites(), nA = [0, 0], small = [];
  sites.forEach((s, i) => { const who = s.x < -0.010 ? "A" : "B", sg = who === "A" ? -1 : 1, k = nA[who === "A" ? 0 : 1]++; s.who = who;
    const px = sg * (0.008 + 0.0155 * k), py = -0.052;
    s.so = pin("so" + i, "socket for a " + s.kind + " tile, 1.27 mm lattice", [s.w + BN.slack + 2 * BN.wall, s.h + BN.slack + 2 * BN.wall, BN.sockH], 0.00012, px, py, { dst: "board, site " + (i + 1), hollow: [s.w + BN.slack, s.h + BN.slack] });
    s.ti = pin("ti" + i, s.label, [s.w, s.h, BN.tileH], 0.0003, px, py + (py < 0 ? -0.022 : 0.022), { elec: true, dst: "socket " + (i + 1) }); });
  const flex = pin("flexrv", "flexible core, Flex-RV class (fiction with a footing: Ozer et al. 2024)", [0.009, 0.006, 0.0005], 0.0001, -0.050, 0.052, { elec: true, dst: "the pads on the board of the tail" });
  const cm5 = pin("cm5", "Compute Module 5 class module, 40 x 55 x 4.7 mm (bought: a 16 nm chip cannot be made here)", [0.040, 0.055, 0.0047], 0.015, 0.030, 0.0705, { elec: true, dst: "the connector on the board of the head" });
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
    for (const s of sites) if (s.who === k) pp(k, s[what], [s.x, s.y, what === "so" ? BT : BT + BN.plate], what === "so" ? BN.plate : BN.tileH); if (k === "A" && what === "ti") pp("A", flex, [-BN.podDX, 0.008, BT], 0.0005); foldArm(arm, 6); }
  T.c1_ti1 = Math.max(A.t, B.t); lane("body", T.c1_so0, T.c1_so1, "sockets"); lane("body", T.c1_ti0, T.c1_ti1, "tiles into the sockets"); ev(T.c1_so0, "The arms set the sockets on the board"); ev(T.c1_ti0, "The arms drop the tiles into the sockets: power, drivers, pressure, flow");
  T.c1_cm0 = T.c1_ti1; B.t = T.c1_cm0; T.c1_press = pp("B", cm5, [BN.podDX, 0.0065, BT], 0.0047, { press: 0.0035 }) - 4; foldArm(B, 6); T.c1_cm1 = B.t; lane("body", T.c1_cm0, T.c1_cm1, "bought module"); ev(T.c1_cm0, "Arm B sets the bought module and presses it down");
  // the seal: each arm fills its own half of the dam with silicone; it cures 4 h before the pod may meet water or gel
  T.c1_se0 = T.c1_cm1 + 10; const seal = sealPath(); W.SEAL = seal; const fill = (k, sg) => { const arm = ARMS[k], cv = conv[k], z = TZ + 0.0150; let f = 0; for (const L of seal) { const y = L[0][1], q = [[sg * 0.0035, y], [sg * 0.047, y]]; if (f++ % 2) q.reverse(); moveTo(arm, cv([q[0][0], q[0][1], z]), 1); key(arm, arm.t + 0.045 / 0.017 * 6, cv([q[1][0], q[1][1], z]), 1, { draw: "seal" }); } moveTo(arm, cv([sg * 0.03, 0, 0.05]), 1); foldArm(arm, 8); };
  A.t = T.c1_se0; fill("A", -1); B.t = A.t; fill("B", 1); T.c1_se1 = B.t; T.c1_cure1 = T.c1_se1 + 4 * H;
  lane("body", T.c1_se0, T.c1_se1, "seal (Ecoflex 00-30)"); lane("body", T.c1_se1, T.c1_cure1, "seal cures, 4 h", "cure"); ev(T.c1_se0, "The dam fills with silicone, and the rib in the middle parts the board into two pods: one for the head, one for the tail. Nothing electronic ever meets water or gel");
  // the crank: a short bar on the tool with a second cup at its end, 120 mm off the axis. Turned back by joint 4 the cup reaches the platform of the own tail, which stands too near for the straight tool; turned forward it reaches farther out
  const Z_ = BN.deckZ, cr = (arm, cup, an, o) => moveTo(arm, [cup[0] - BN.crank * Math.cos(an), cup[1] - BN.crank * Math.sin(an), cup[2] + BN.drop], 0, o), turn = (arm, w, a, b, dt = 9) => { moveTo(arm, w); const t0 = arm.t; wait(arm, dt); W.TOOLROT.push({ arm: arm.key, t0, t1: arm.t, a, b }); };
  const podH = 0.0122, PS = [0.0505, 0.074, podH], pod = part("pod", "pod of the head: compute module, power, pump driver, pressure, flow; 50 x 74 x 12 mm", PS, 0.062, { elec: true, sealed: true, phys: 1, sx: BN.podDX, src: "the bench", dst: "the open floor panel of the new head" }),
    pod2 = part("pod2", "pod of the tail: flexible core, power, pump driver, flow; 50 x 74 x 12 mm", PS, 0.054, { elec: true, sealed: true, phys: 1, sx: -BN.podDX, src: "the bench, the same job", dst: "the open belly panel of the new tail" });
  W.POD = pod; T.pod_seal = T.c1_se1; const wide = (arm, t0, t1, id = "pod") => GRIPS.push({ arm, part: id, t0, t1, wide: 1 }), PX = BN.podX, PI = Math.PI;
  B.t = T.c1_cure1; const cr0 = B.t, pt = TZ + podH;
  for (const [id, bx, py] of [["pod", BN.podDX, BN.podY], ["pod2", -BN.podDX, -BN.podY]]) { const lx = a - bx; cr(B, [lx, 0, 0.06], 0); cr(B, [lx, 0, pt + 0.004], 0); cr(B, [lx, 0, pt - 0.0015], 0, { slow: 2 }); const q0 = B.t; wait(B, 2);
    cr(B, [lx, 0, pt + 0.03], 0, { slow: 3 }); cr(B, [a + 0.05, 0, 0.145], 0, { slow: 1.5 }); turn(B, [a + 0.05 - BN.crank, 0, 0.170], 0, PI); cr(B, [PX, py, 0.145], PI, { slow: 2 }); cr(B, [PX, py, Z_ + podH + 0.004], PI, { slow: 2 }); cr(B, [PX, py, Z_ + podH - 0.001], PI, { slow: 3 }); wait(B, 1.5); wide("B", q0, B.t, id); wait(B, 1); cr(B, [PX, py, 0.145], PI); turn(B, [a + 0.05 - BN.crank, 0, 0.170], PI, 0, 6); }
  W.CRANKS.push({ arm: "B", t0: cr0, t1: B.t }); foldArm(B, 8); T.pod_up = B.t + 2;
  lane("body", T.c1_cure1, T.pod_up, "tail B takes the pods"); ev(T.c1_cure1, "Arm B lifts the two pods, turns the crank back, and puts both on the platform of the own tail");
  for (const p of PARTS) if (p !== pod && p !== pod2 && p.id !== "tray" && p.phys) p.until = T.c1_se1; pod.from = pod2.from = T.c1_se1;
  T.tray_up = T.pod_up;
  /* ================================================= gel into the bench; tail B then leaves with the pod (with gel in it the head stays down with one tail) */
  T.gel0 = T.pod_up; T.gel1 = T.gel0 + G.forms.parent.gel_L[0] / 0.5 * 60; lane("body", T.gel0, T.gel1, "gel fills the bench"); ev(T.gel0, "Gel fills the head of the first pair");
  const F2 = dockAt(HOME, "front"), F1 = dockAt(BENCH, "front"), offX = 0.80; T.b1 = T.gel1 + 40; T.b2 = T.b1 + 330;
  tp("B", T.b1, F1); tp("B", T.b1 + 70, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b1 + 250, { x: F2.x + offX, y: F2.y, yaw: Math.PI }); tp("B", T.b2, F2);
  lane("ow", T.b1, T.b2, "tail B brings the pod", "transit"); ev(T.b1, "Tail B carries the pods to the second pair");

  /* ================================================= the head print: tail C alone. The newborn is printed in its folded form, without air, lying in the bowl under the surface of the gel: the first state of the computed sheet (fold.json, print), in 14 drawn layers.
     The tool lays the rear half of every layer; for the front half a bar of 220 mm on the tool holds the nozzle, the same bar that pushes later */
  const P3 = G.feed.head, PLY = W.SIM.print.lay, NLY = PLY.length, PL = 1; T.layer = P3.total_h * H / NLY; W.PACK = { t2: G.fold.layer_mm / 1000, layers: NLY, list: PLY, t: G.fold.layer_mm / 1000 }; W.BARS = [0.10, 0.22];
  { const q = layerHalves(PLY[PL]), f = 0.5 * pathLen(q[0]) / (pathLen(q[0]) + pathLen(q[1])); T.hp0 = Math.max(300, T.b2 - 110 - (PL + f * 0.93) * T.layer); }      /* tail C has folded its arm before tail B comes in with its arm laid forward */ C.t = 0; T.pod_in = 0; let hold = 0;
  C.t = T.hp0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() });
  T.LAY = [];
  // arm B takes a pod from the own platform with the crank turned back, turns it forward and presses the pod into the wet panel
  const layPod = (id, py, tq, bx, zb) => { const lx = a - bx, zh = lx - BN.crank < 0.12 ? 0.098 : 0.115;      // near to itself the arm carries lower
    B.t = tq; turn(B, [a + 0.05 - BN.crank, 0, 0.170], 0, PI, 6); cr(B, [PX, py, 0.145], PI); cr(B, [PX, py, Z_ + podH + 0.004], PI); cr(B, [PX, py, Z_ + podH - 0.0015], PI, { slow: 2 }); const r0 = B.t; wait(B, 2);
    cr(B, [PX, py, 0.145], PI, { slow: 2 }); turn(B, [a + 0.05 - BN.crank, 0, 0.170], PI, 0); cr(B, [lx, 0, zh], 0, { slow: 2 }); cr(B, [lx, 0, zb + podH + 0.004], 0, { slow: 2 }); cr(B, [lx, 0, zb + podH - 0.0010], 0, { slow: 4 }); wait(B, 4); const r1 = B.t; wide("B", r0, r1, id); wait(B, 2);
    cr(B, [lx, 0, zh], 0); W.CRANKS.push({ arm: "B", t0: tq, t1: B.t }); foldArm(B, 8); return [r0, r1]; };
  const EZ = (z) => clamp(1 - (z - 0.02) / 0.035, -1.5, 1), bar = W.BARS[1];      // the tool slides in as the print grows, so the arm reaches the whole length at every height
  for (let l = 0; l < NLY; l++) { const L = PLY[l], z = L[2] + 0.6 * W.PACK.t, two = layerHalves(L), len = pathLen(two[0]) + pathLen(two[1]), mid = l === PL ? 0.5 : 2, t0 = Math.max(C.t, T.hp0 + l * T.layer + hold); T.LAY.push(t0); let run = 0, stopped = false;
    two.forEach((half, h) => { if (half.length < 2) return; const zt = h ? z + BN.drop : z, off = h ? bar : 0, at = (p, dz) => fromBack([p[0] - off, p[1], zt + dz]), e = EZ(zt), o = h ? { bar: off } : {}; moveTo(C, at(half[0], h ? 0.012 : 0.006), e); if (!h) C.t = Math.max(C.t, t0); const b0 = C.t; if (h) wait(C, 3); key(C, C.t, at(half[0], 0.002), e, o);
      for (let i = 1; i < half.length; i++) { const p = half[i - 1], q = half[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); run += d; key(C, C.t + d / len * T.layer * 0.93, at(q, 0.002), e, Object.assign({ draw: "bead", layer: l }, o));
        if (!h && !stopped && run / len > mid * pathLen(two[0]) / len) { stopped = true; moveTo(C, at(q, 0.02), e); foldArm(C, 12); const tq = Math.max(C.t, T.b2 + 40);      // the floor of the newborn is wet: the pod goes in now
          const bx = W.SIM.print.pod[0], zb = W.SIM.print.pod[2] - 0.0061; [T.pod_in, T.pod_pressed] = layPod("pod", BN.podY, tq, bx, zb); const r0 = T.pod_in;
          T.bedAt = [bx, 0, zb]; hold += B.t + 120 - T.hp0 - l * T.layer - run / len * T.layer - (hold); hold = Math.max(0, hold); C.t = B.t + 40 + 80; ev(r0 - 20, "Arm B lays the pod into the floor of the folded newborn, through the open port; tail C prints on"); moveTo(C, at(q, 0.006), e); } }
      moveTo(C, at(half[half.length - 1], h ? 0.012 : 0.006), e); if (h) { W.CRANKS.push({ arm: "C", t0: b0, t1: C.t }); wait(C, 3); } }); }
  foldArm(C, 12); T.hp1 = C.t;
  lane("body2", T.hp0, T.hp1, "head print, one arm, " + (P3.silicone_mL / 1000).toFixed(2) + " L"); ev(T.hp0, "Tail C alone prints the next head, in its folded form, under the surface of the gel");
  pod.wallFrom = T.pod_pressed + 3; pod.bed = T.bedAt;
  /* ================================================= tail B goes home; the two arms of the first pair print the links of an arm in the gel */
  T.b3 = B.t + 40; T.b4 = T.b3 + 330; tp("B", T.b3, F2); tp("B", T.b3 + 80, { x: F2.x + offX, y: F2.y, yaw: Math.PI }); tp("B", T.b3 + 260, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b4, F1);
  lane("ow", T.b3, T.b4, "tail B goes back", "transit"); ev(T.b3, "Tail B goes back to the first pair");
  // a new arm in two printed pieces: the turntable, printed where it will stand, and the linkage, all six links in one print, lying on its side, with a film of gel in every joint. The base plate of an arm is part of the floor of a tail and is printed with the tail
  const X = W.ASM = asmPlan();
  const EXT = (0.070 - AR.tools.cup) / (AR.tools.needle - AR.tools.cup), EXZ = (z) => EXT + clamp((0.031 - z) / 0.035, 0, 1 - EXT);      // in the lowest layers the tool slides out further, so the wrist stays over the platform of the tail
           // the epoxy mixer is 20 mm shorter, so the two arms meet in the middle at every height
  T.lp0 = T.b4 + 60; T.lp1 = T.lp0 + X.mL / 2 / 1.8 * 60; const zTop = 0.092, nz = 25; for (const o of X.parts) if (!o.tail) o.from = T.lp0;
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
      P.forEach((loop, j) => { const u0 = tz + dt * (s0 + (s1 - s0) * j / P.length), u1 = tz + dt * (s0 + (s1 - s0) * (j + 1) / P.length); arm.t = Math.max(arm.t, u0); moveTo(arm, conv[k]([loop[0][0], loop[0][1], z + 0.004]), EXZ(z)); arm.t = Math.max(arm.t, u0 + 2); loop.forEach((q, m) => key(arm, Math.max(arm.t + 1, lerp(u0 + 6, u1 - 4, m / 4)), conv[k]([q[0], q[1], z]), EXZ(z), m ? { draw: "epoxy", layer: 1000 + i } : {})); }); if (turn && k === "A") back(arm, k); } }
  foldArm(A, 12); foldArm(B, 12);
  T.lp1 = Math.max(A.t, B.t); T.lc1 = T.lp1 + 24 * H; T.dr1 = T.lc1 + G.forms.parent.gel_L[0] / 0.5 * 60;
  lane("body", T.lp0, T.lp1, "parts of an arm, epoxy, " + Math.round(X.mL) + " mL"); lane("body", T.lp1, T.lc1, "epoxy cures, 24 h", "cure"); lane("body", T.lc1, T.dr1, "gel drains"); ev(T.lp0, "The two arms print a new arm in epoxy, in two pieces: the turntable, and all six links in one print, with gel in every joint"); ev(T.lc1, "The gel drains");
  assemble(A, B, X, conv);
  T.cure0 = T.hp1; T.cure1 = T.cure0 + 16 * H; lane("body2", T.cure0, T.cure1, "cure, 16 h (Dragon Skin 30)", "cure");
  // ================================================= the "birth" (own solver: branch workdata, bnm/whole/fold/open; fold.json, fold.bin). Computed as one open soft sheet, from the gel to the full grown form.
  // The newborn is a small folded copy of the parent, open at both ends like the parent. Air goes into its double wall only: it rises and floats, the bow shows first. The arm pushes softly at the lower lip of the rear opening, and the bowl is the slide: its curved side leads up to the lip.
  // Past the roof of the head the folds let go: the front opening opens first. The parent body backs away, and the newborn grows. Nothing else moves
  const SM = W.SIM; T.bi0 = T.cure1; T.bU = T.b3; T.air0 = T.bi0 + 60; const i1 = SM.phase.indexOf(1), i2 = SM.phase.indexOf(2), iE = SM.frames - 1, kS = SM.hand.findIndex((v) => v > 0.06);
  T.simK = []; { const take = (k, v) => k ? Math.max((SM.V_L[k] - SM.V_L[k - 1]) / W.PUMP * 60, SM.step_mm[k] / v) : 0;      // no step faster than the pump, and no point of the skin faster than 4 mm a second in the gel, 6 on the way out
    let t = T.air0; for (let k = 0; k < SM.frames; k++) { if (k <= i1) { t += take(k, 4); T.simK.push([t, k]); T.s1a = t; continue; } if (k === i2) T.pushEnd = T.simK[T.simK.length - 1][0]; t += Math.max(k < i2 ? 11 : 7, take(k, 6)); T.simK.push([t, k]); if (k === kS) { T.sw0 = t; t += 26; T.sw1 = t; T.simK.push([t, k]); } } T.free = t; }
  // arm C behind the newborn, with one bar of 220 mm that reaches under the overhanging end of the newborn to the lip of its opening. First stroke: the bar held in its middle. Then the tool slides back along the bar, and the second stroke goes to the lip of the bowl
  W.RODS = []; W.barAt = (t) => t < T.bi0 ? W.BARS[1] : lerp(W.BARS[0], W.BARS[1], clamp((t - T.sw0) / 13, 0, 1)); { const reach = (hx, last) => { let best = null; for (let e = 0; e >= -1.5; e -= 0.1) for (let z = 0.105; z <= 0.215; z += 0.005) { const p = fromBack([hx, 0, z]), s = ikArm(p, e); if (!s.q) continue; const c = last ? 60 * Math.abs(z - last.z) + 4 * Math.abs(e - last.e) + 3 * Math.abs(z - 0.125) : Math.abs(z - 0.13) + 0.1 * Math.abs(e); if (!best || c < best.c) best = { c, z, e, p }; } return best; };
    let kH = SM.hand.findIndex((v, k) => k > i1 && v >= Math.max(...SM.hand) - 0.001); if (kH < 0) kH = i2 - 1; const at = (k) => T.simK.find((q) => q[1] === k)[0], tool = (k, b) => SM.hand[k] - 0.006 - W.BARS[b], put = (t, hx) => { const b = reach(hx, W._l); if (!b) return; W._l = b; key(C, t, b.p, b.e); }; W._l = null;
    C.t = T.air0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() }); key(C, T.air0 - 12, null, -1.5, { q: [0, 0, 0.6] }); put(T.s1a - 6, tool(i1, 0));
    for (let k = i1; k <= kS; k++) put(k === kS ? T.sw0 : at(k), tool(k, 0));
    put(T.sw0 + 13, tool(kS, 1)); put(T.sw1, tool(kS, 1)); for (let k = kS + 1; k <= kH; k++) put(at(k), tool(k, 1)); T.hand1 = at(kH); put(T.hand1 + 14, tool(kS, 1)); W.CRANKS.push({ arm: "C", t0: T.s1a - 6, t1: T.hand1 + 14 }); C.t = T.hand1 + 18; foldArm(C, 12); if (C.t < T.free) { key(C, T.free, null, 0, { q: FOLD.slice() }); C.t = T.free; } }
  T.mid = T.simK[SM.out.findIndex((v) => v > 0.55)][0];
  lane("body2", T.bi0, T.free, "birth, from the open side");
  ev(T.air0, "The newborn lies folded in the gel, open at both ends. Air goes into its double wall, little by little: it rises and floats, and the bow shows first"); ev(T.s1a, "The arm pushes softly at the lower lip of the rear opening; the curved side of the bowl leads the newborn up to the lip"); ev(T.mid, "More than half is out: past the roof of the head the folds let go, and the front opening opens"); ev(T.pushEnd, "The parent body backs away, the newborn floats free");

  /* ================================================= growing up beside the parent body; then the new tail with the new arm docks to the new head */
  growPlan();
  /* ================================================= the tail of the new robot: tail C prints the shell in the same gel, with the same skin and the same way out as the head */
  const ST = W.SIMT, TP = ST.ply, NT = TP.length, TL_ = T.tlayer = ST.mL / 1.8 * 60 / NT, PT = 1; W.PREST = Object.assign({}, stadium(LP.D - LP.S0), { yaw: 0 }); const F3 = dockAt(W.PREST, "front");
  T.tp0 = T.rest + 120; T.TLAY = []; C.t = T.tp0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() });
  for (let l = 0; l < NT; l++) { const L = TP[l], z = L[2] + 0.6 * W.PACK.t, half = layerPath(L), len = pathLen(half), mid = l === PT ? 0.5 : 2; moveTo(C, fromBack([half[0][0], half[0][1], z + 0.006]), 1); T.TLAY.push(C.t); key(C, C.t + 2, fromBack([half[0][0], half[0][1], z + 0.002]), 1); let run = 0, stopped = false;
    for (let i = 1; i < half.length; i++) { const p = half[i - 1], q = half[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]); run += d; key(C, C.t + d / len * TL_ * 0.97, fromBack([q[0], q[1], z + 0.002]), 1, { draw: "bead", layer: 100 + l });
      if (!stopped && run / len > mid) { stopped = true; moveTo(C, fromBack([q[0], q[1], z + 0.02]), 1); foldArm(C, 12); T.b6 = C.t + 100; T.b5 = T.b6 - 330; const bx = L[4], zb = L[2] + 0.0012;      // tail B left the first pair in time and comes in when arm C is folded
        tp("B", T.b5, F1); tp("B", T.b5 + 80, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b5 + 250, { x: F3.x + offX, y: F3.y, yaw: Math.PI }); tp("B", T.b6, F3); key(B, T.b6 + 25, null, 0, { q: FOLD.slice() }); [T.pod2_in, T.pod2_pressed] = layPod("pod2", -BN.podY, T.b6 + 40, bx, zb); T.bedAt2 = [bx, 0, zb];
        T.b7 = B.t + 40; T.b8 = T.b7 + 330; tp("B", T.b7, F3); tp("B", T.b7 + 80, { x: F3.x + offX, y: F3.y, yaw: Math.PI }); tp("B", T.b7 + 260, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.b8, F1); C.t = B.t + 120; moveTo(C, fromBack([q[0], q[1], z + 0.006]), 1); } }
    moveTo(C, fromBack([half[half.length - 1][0], half[half.length - 1][1], z + 0.006]), 1); }
  pod2.wallFrom = T.pod2_pressed + 3; pod2.bed = T.bedAt2; lane("ow", T.b5, T.b6, "tail B brings the second pod", "transit"); lane("ow", T.b7, T.b8, "tail B goes back", "transit");
  foldArm(C, 12); T.tp1 = C.t; T.tcure1 = T.tp1 + 16 * H;
  { const i1 = ST.phase.indexOf(1), i2 = ST.phase.indexOf(2); T.d_air0 = T.tcure1 + 60; T.d_s1a = T.d_air0 + 110; T.d_pushEnd = T.d_s1a + 150; T.d_free = T.d_pushEnd + 50; T.simK2 = [[T.d_air0, 0], [T.d_s1a, i1 - 1], [T.d_pushEnd, i2 - 1], [T.d_free, ST.frames - 1]]; }
  const LT = W.SIMT.rod_m || 0.12, tipT = (v, c) => [v[0] - c * LT, v[1], v[2] - c * 0.050], crT = (v) => ease((v[0] + 0.02) / 0.20), holdT = (t) => { const v = W.simAt2(t).valve, c = crT(v), p = tipT(v, c); return fromBack([Math.max(p[0], -0.120), p[1], clamp(p[2] + 0.012 * (1 - c), 0.030, 0.150)]); };
  C.t = T.d_air0 - 40; key(C, C.t, null, 0, { q: FOLD.slice() }); { const p = holdT(T.d_air0); moveTo(C, [p[0], p[1], p[2] + 0.05]); moveTo(C, p, 0.5); key(C, T.d_air0, p, 0.5); }
  for (let k = 1; k <= 52; k++) { const t = k <= 12 ? lerp(T.d_air0, T.d_s1a, k / 12) : lerp(T.d_s1a, T.d_pushEnd, (k - 12) / 40); key(C, t, holdT(t), 0.5, { push: k <= 12 ? "air" : "push" }); }
  { const p = holdT(T.d_pushEnd); W.RODS.push({ t0: T.d_air0, t1: T.d_pushEnd + 8, c: (t) => crT(W.simAt2(Math.min(t, T.d_pushEnd)).valve) * (1 - ease((t - T.d_pushEnd - 2) / 6)) }); moveTo(C, [p[0] - 0.03, p[1], p[2] + 0.02]); foldArm(C, 10); }
  /* ================================================= the tail grows with the own pump; the floor of the first head rises; tail B makes room; the new tail docks there; the new arm pushes itself in; the new tail docks to the new head */
  T.d_park = T.d_free + 440 * 60 * ST.mL / P3.silicone_mL; T.d_sink = T.d_park + 600;
  /* the first meal: the new tail docks at the head of tail C; the two pouches of tail C are squeezed and the silicone runs through two channels in the floor of the head into the pouches of the new tail: enough for one head */
  T.fd0 = T.d_sink + 20; T.fd1 = T.fd0 + 200; T.feed0 = T.fd1 + 30; T.feed1 = T.feed0 + 36 * 60; T.fd2 = T.feed1 + 30; T.fd3 = T.fd2 + 140; T.nm0 = T.fd1; T.nm1 = T.nm0 + 600; const F4 = dockAt({ x: W.PREST.x - ST.back[ST.frames - 1], y: W.PREST.y, z: 0, yaw: 0 }, "front");
  T.fl0 = T.fd2; T.fl1 = T.fl0 + 1450;      /* 12.1 L at 0.5 L a minute */ T.ub0 = T.fl1 + 10; T.ub1 = T.ub0 + 200; T.dm0 = T.ub0 + 150; T.dm1 = T.dm0 + 420;
  const D = ARMS.D, F1b = F1, wait0 = { x: 1.50, y: 1.15, yaw: Math.PI };
  tp("B", T.ub0, F1); tp("B", T.ub0 + 70, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.ub1, wait0);
  T.cl0 = T.dm1 + 40; { const r0 = 0.213, r1 = 0.389, zb = 0.098, bx = AR.base_tail[0], O = W.CLIMB = { x0: 0.3525, st: [] }; let dx = O.x0; const way = W.BAKE && W.BAKE.stats && W.BAKE.stats.climb && W.BAKE.stats.climb.way;      // the way of the base as the rigid body engine left it: distance to the seat -> height over the seat, pitch (front up is negative)
    O.at = (d) => { if (!way) return [0.012 * ease(d / 0.045), 0]; const q = clamp(d / 0.005, 0, way.length - 1.001), i = Math.floor(q), u = q - i, a = way[i], b = way[i + 1]; return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; }; const cupZ = (d, r) => { const [h, f] = O.at(d); return zb + Math.sin(f) * r + Math.cos(f) * (0.012 - h); };      // the cup stays on the floor while the base sinks and tips
    D.prog.length = 0; D.t = T.cl0; const P1 = [bx + r0, 0, zb], q0 = X.q, q1 = ikArm(P1, 0).q; key(D, D.t, null, -1.5, { q: q0.slice() }); key(D, D.t + 5, null, -0.9, { q: q0.map((v, i) => (v + q1[i]) / 2) }); key(D, D.t + 5, P1, 0);      // the tool is drawn into the head while the arm stands folded
    for (let k = 0; k < 2; k++) { if (k) key(D, D.t + 10, [bx + r0, 0, cupZ(dx, r0)], 0);      /* let go and slide the cup back over the floor, never lifted: stretched out, the arm would tip over */ wait(D, 2.5); const t0 = D.t; for (let q = 1; q <= 24; q++) { const u = q / 24, r = lerp(r0, r1, ease(u)), d = dx - (r - r0); key(D, t0 + 16 * u, [bx + r, 0, cupZ(d, r)], 0, { draw: "slide" }); } O.st.push({ t0, t1: D.t, d0: dx, r0 }); dx -= r1 - r0; wait(D, 1.5); }
    key(D, D.t + 1.5, [bx + r1 - 0.012, 0, zb + 0.024], 0); key(D, D.t + 4, [bx + 0.300, 0, zb + 0.040], 0); foldArm(D, 8); T.cl1 = D.t + 4;
    A.t = T.cl0 - 30; key(A, A.t, null, 0, { q: FOLD.slice() }); key(A, T.cl0 - 15, null, 0, { q: [0.9, FOLD[1] + 0.002, FOLD[2]] }); key(A, T.cl1, null, 0, { q: [0.9, FOLD[1] + 0.002, FOLD[2]] }); key(A, T.cl1 + 12, null, 0, { q: FOLD.slice() }); }      // arm A turns aside inside the own tail
  T.dl0 = T.cl1 + 40; T.fl2 = T.dl0 + 60; T.fill0 = Math.max(T.nm1, T.dl0 - 900); T.fill1 = T.fill0 + 8.75 / 0.5 * 60; T.nd0 = T.dl0; T.nd1 = T.nd0 + 640; T.lap0 = T.nd1 + 60; T.lap1 = T.lap0 + 1500;
  { const s0 = { x: ST.end[0], y: HOME.y, yaw: Math.PI }, s1 = { x: 0.80, y: HOME.y, yaw: Math.PI }; tp("D", T.d_free, s0); tp("D", T.d_free + 160, s1); tp("D", T.fd0, s1); tp("D", T.fd1, F4); tp("D", T.fd2, F4); tp("D", T.fd3, s1); tp("D", T.dm0, s1); tp("D", T.dm0 + 180, { x: 0.86, y: 0.55, yaw: Math.PI }); tp("D", T.dm0 + 320, { x: F1.x + 0.80, y: F1.y, yaw: Math.PI }); tp("D", T.dm1, F1);
    const dk = dockAt({ x: NWAIT.x, y: NWAIT.y, z: 0, yaw: 0 }, "front", G.forms.Feeler.a); T.preD = { x: dk.x + 0.40, y: dk.y, yaw: dk.yaw };
    tp("D", T.dl0, F1); tp("D", T.dl0 + 110, { x: F1.x + 0.80, y: F1.y, yaw: Math.PI }); tp("D", T.dl0 + 250, { x: F1.x + 0.80, y: 0.50, yaw: Math.PI }); tp("D", T.dl0 + 390, { x: T.preD.x, y: 0.28, yaw: Math.PI }); tp("D", T.nd1 - 120, T.preD); tp("D", T.nd1, dk);
    T.ub2 = T.dl0 + 260; T.ub3 = T.ub2 + 200; tp("B", T.ub2, wait0); tp("B", T.ub2 + 110, { x: F1.x + offX, y: F1.y, yaw: Math.PI }); tp("B", T.ub3, F1); }
  { const L = PLY[0], z = L[2] + 0.6 * W.PACK.t, half = layerHalves(L)[0].slice(0, 12), aN = G.forms.Feeler.a, fr = (p) => [aN + p[0], p[1], p[2]];      /* the new robot has one tail, so the pack lies on the side of the tail, as at tail C */ D.t = T.lap1 + 20; key(D, D.t, null, 0, { q: FOLD.slice() }); moveTo(D, fr([half[0][0], half[0][1], z + 0.02]), 1); T.next0 = D.t; const len = pathLen(half); for (let i = 1; i < half.length; i++) { const p = half[i - 1], q = half[i]; key(D, D.t + Math.hypot(q[0] - p[0], q[1] - p[1]) / len * 420, fr([q[0], q[1], z + 0.002]), 1, { draw: "bead", layer: 200 }); } T.end = Math.max(D.t + 60, T.ub3 + 60); }
  lane("body2", T.free, T.P0, "rests", "wait"); lane("body2", T.P0, T.rest, "swims one lap with the newborn", "comp"); lane("body2", T.tp0, T.tp1, "tail print, one arm, " + (ST.mL / 1000).toFixed(2) + " L"); lane("body2", T.tp1, T.tcure1, "cure, 16 h", "cure"); lane("body2", T.d_air0, T.d_free, "birth of the tail"); lane("body2", T.d_free, T.end, "rests", "wait");
  lane("ow", T.free, T.grown, "the new head unfolds with the own pump", "comp"); lane("ow", T.d_free, T.d_park, "the new tail grows with the own pump", "comp"); lane("ow", T.dm0, T.dm1, "the new tail fetches the arm", "transit"); lane("ow", T.nd0, T.nd1, "the new tail docks", "transit"); lane("ow", T.fd0, T.fd1, "to tail C", "transit"); lane("ow", T.feed0, T.feed1, "first meal, 642 mL"); lane("ow", T.lap0, T.lap1, "the new robot swims one lap", "comp"); lane("ow", T.lap1, T.end, "the next head begins");
  lane("body", T.fl0, T.fl1, "the floor rises"); lane("body", T.cl0, T.cl1, "the new arm moves in");
  ev(T.free, "The new head floats free: full grown skin, still folded"); ev(T.P0, "The parent body swims one lap; the newborn swims alongside, and fold by fold it opens"); ev(T.rest, "The lap is done: the new head is full grown, both rest side by side");
  ev(T.tp0, "Tail C prints again: the shell of the tail that the new head still needs"); ev(T.b5, "Tail B comes a second time, with the pod of the tail"); ev(T.pod2_in - 20, "Arm B lays the pod of the tail into the wet belly panel; tail C prints on over the pod"); ev(T.fd0, "The new tail, full grown, docks at the head of tail C"); ev(T.feed0, "The first meal: the wall of tail C squeezes the pouches, and silicone for one head runs through the floor into the new tail"); ev(T.d_air0, "The tail goes the same way as the head: the folds open and the flat body reaches over the lip"); ev(T.d_s1a, "Arm C pushes the stern, the air follows"); ev(T.d_free, "The new tail floats free, small and pleated, and fills with the own small pump");
  ev(T.fl0, "The floor of the first head is a double wall: gel fills the wall and lifts the new arm level with the platform of a tail"); ev(T.d_park, "The new tail, full grown, takes in water and settles"); ev(T.ub0, "Tail B makes room"); ev(T.dm0, "The new tail comes to the first head; the new head takes in gel and settles"); ev(T.cl0, "The new arm holds on to the floor with the cup and pushes: the arm slides backward into the new tail, on to the seat"); ev(T.dl0, "The new tail leaves with the arm folded low"); ev(T.nd1 + 5, "The new tail is seated: the new robot is complete"); ev(T.lap0, "The new robot swims one lap round the parent pair, alone"); ev(T.lap1, "Back at rest"); ev(T.next0, "The new arm lays the first line of the next head");
  for (const k in ARMS) ARMS[k].prog.sort((p, q) => p.t - q.t); W.TOOLROT.sort((p, q) => p.t0 - q.t0); TAILS.B.path.sort((p, q) => p.t - q.t);      // the second trip of tail B was planned after the assembly
  W.total = T.end;
}

/* ------------------------------------------------------------------ geometry helpers of the jobs */
function traceLines() {          // silver traces, each half for itself: a bus over the tiles, a stub to each tile, and a line to the core
  const L = [], s = socketSites(), y = -0.0175; for (const g of [-1, 1]) { L.push([[g * 0.007, y], [g * 0.045, y]]); L.push([[g * BN.podDX, y], [g * BN.podDX, 0.004]]); }
  for (const k of s) L.push([[k.x, y], [k.x, k.y + k.h / 2]]);
  return L;
}
function socketSites() {      // left: the board of the tail; right: the board of the head
  return [
    { x: -0.041, y: -0.0275, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: power, tail" },
    { x: -0.029, y: -0.0275, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: pump driver, tail" },
    { x: -0.017, y: -0.0275, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, tail" },
    { x: 0.012, y: -0.0275, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: power, head" },
    { x: 0.022, y: -0.0275, w: 0.004, h: 0.008, kind: "T48", label: "tile T48: pump driver, head" },
    { x: 0.032, y: -0.0275, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: pressure, head" },
    { x: 0.042, y: -0.0275, w: 0.004, h: 0.004, kind: "T44", label: "tile T44: flow sensor, head" },
  ];
}
function sealPath() { const L = [], n = 9; for (let i = 0; i < n; i++) { const y = -0.033 + 0.066 * i / (n - 1); L.push(i % 2 ? [[0.048, y], [-0.048, y]] : [[-0.048, y], [0.048, y]]); } return L; }
W.panelHalf = (q, x) => { const w = q[3], u = clamp((x / q[0] + 1) / 2, 0, 1) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(u)); return lerp(w[i], w[i + 1], u - i); };      // half width of a panel of the pack at x
/* the same lines in two halves: the rear one for the tool, the front one for the nozzle on the bar */
function layerHalves(q) { const p = layerPath(q), A = [[], []]; for (let i = 0; i < p.length; i += 2) { const y = p[i][1], xl = Math.abs(y) < 0.09 ? 0.02 : Math.abs(y) < 0.125 ? 0.012 : 0, x0 = Math.min(p[i][0], p[i + 1][0]), x1 = Math.max(p[i][0], p[i + 1][0]); [[x0, Math.min(x1, xl)], [Math.max(x0, xl), x1]].forEach(([a, b], h) => { if (b - a < 0.004) return; const L = A[h]; if ((L.length / 2) % 2) L.push([b, y], [a, y]); else L.push([a, y], [b, y]); }); } return A; }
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
const STAD = { cx: 0.0, cy: 0.10, L: 0.25, r: 0.35 }, V = 0.002, RAMP = 400, LAP = 4 * STAD.L + 2 * Math.PI * STAD.r; W.STAD = STAD;
function stadium(s) { const { cx, cy, L, r } = STAD; if (s < 0) return { x: cx - L + s, y: cy - r, z: 0, yaw: 0 }; const n = Math.floor(s / LAP) * 2 * Math.PI; s %= LAP;
  if (s < 2 * L) return { x: cx - L + s, y: cy - r, z: 0, yaw: n }; s -= 2 * L;
  if (s < Math.PI * r) { const a = -Math.PI / 2 + s / r; return { x: cx + L + r * Math.cos(a), y: cy + r * Math.sin(a), z: 0, yaw: n + a + Math.PI / 2 }; } s -= Math.PI * r;
  if (s < 2 * L) return { x: cx + L - s, y: cy + r, z: 0, yaw: n + Math.PI }; s -= 2 * L;
  const a = Math.PI / 2 + s / r; return { x: cx - L + r * Math.cos(a), y: cy + r * Math.sin(a), z: 0, yaw: n + a + Math.PI / 2 }; }
let LP = null; W.LPLAN = () => LP;
const NWAIT = { x: 0.88, y: -0.6956 };      // where the new head waits for the tail (y is set by growPlan: the line of the echelon)
/* the last lap: the whole new robot, 1.25 m long, once round the parent pair, head first. off: the middle of the robot lies behind the middle of the head */
const LL = W.LL = { xl: -0.69, xr: 0.70, cy: -0.05, R: 0.645, off: 0.1525, xf: 0.50 };
function lastLap(s) { const { xl, xr, cy, R, off, xf } = LL, x0 = NWAIT.x + off, L1 = x0 - xl, A = Math.PI * R, L3 = xr - xl; let x, y, yaw; const S = s;
  if (s < L1) { x = x0 - s; y = cy - R; yaw = 0; } else if ((s -= L1) < A) { const a = -Math.PI / 2 - s / R; x = xl + R * Math.cos(a); y = cy + R * Math.sin(a); yaw = -s / R; } else if ((s -= A) < L3) { x = xl + s; y = cy + R; yaw = -Math.PI; } else if ((s -= L3) < A) { const a = Math.PI / 2 - s / R; x = xr + R * Math.cos(a); y = cy + R * Math.sin(a); yaw = -Math.PI - s / R; } else { s -= A; x = xr - s; y = cy - R; yaw = -2 * Math.PI; }
  return { x: x - off * Math.cos(yaw), y: y - off * Math.sin(yaw), z: 0, yaw }; }      // the head is ahead of the middle; at yaw 0 the robot swims to -x
const lapLen = () => NWAIT.x + LL.off - LL.xl + 2 * Math.PI * LL.R + LL.xr - LL.xl + LL.xr - LL.xf;
/* after the "birth": the newborn fills with the own small pump all the time. The parent body swims one lap with the newborn at the side, then both rest side by side */
const X1 = () => HOME.x - W.SIM.back[W.SIM.frames - 1];      // where the parent body stands after it has backed away
function growPlan() { const S0 = STAD.cx - STAD.L - X1(), D = S0 + LAP + STAD.L; T.P0 = T.free + 360; T.rest = T.P0 + D / V + RAMP; T.park = T.free + 440 * 60; T.grown = T.free + W.growTime(); LP = { S0, D };
  LP.join = T.P0 + RAMP / 2 + (HOME.x + G.birth.exit_x + 0.18 - X1()) / V;
  NWAIT.y = echelon(T.park).y; LL.cy = NWAIT.y + LL.R; T.nm0 = T.lap0 = 1e12; }
function parentPose(t) { if (T.d_pushEnd && t > T.d_pushEnd) { const q = stadium(LP.D - LP.S0); return { x: q.x - W.simAt2(t).back, y: q.y, z: 0, yaw: 0 }; } if (t <= T.pushEnd) return HOME; if (t <= T.free) return { x: HOME.x - W.simAt(t).back, y: HOME.y, z: 0, yaw: 0 }; if (t <= T.P0) return { x: X1(), y: HOME.y, z: 0, yaw: 0 }; const te = t - T.P0, TT = T.rest - T.P0; let d;      // speed V with a slow start and a slow stop
  if (te < RAMP) d = V * te * te / (2 * RAMP); else if (te < TT - RAMP) d = V * (te - RAMP / 2); else { const q = Math.max(0, TT - te); d = LP.D - V * q * q / (2 * RAMP); } return stadium(d - LP.S0); }
W.parentPose = parentPose;
const growF = (t) => W.SIM.f0 + (1 - W.SIM.f0) * clamp((t - T.free - 40) / (T.grown - T.free - 40), 0, 1);      // it glides clear of the parent first W.growF = growF;      // air in the wall over the air of the full form
const gapOf = (f) => lerp(0.03, 0.08, clamp((f - 0.183) / 0.817, 0, 1)), echOff = (f) => G.forms.parent.B + 0.015 + gapOf(f) + W.halfWidth("Feeler", f);
function echelon(t) { const fP = parentPose(t), f = growF(t), b = toWorld(fP, [-0.12, -echOff(f), 0]); return { x: b[0], y: b[1], z: 0, yaw: fP.yaw }; }      // on the outside of the lap
const smooth = (u) => { u = clamp(u, 0, 1); const r = 0.12; return u < r ? u * u / (2 * r) / (1 - r) : u > 1 - r ? 1 - (1 - u) * (1 - u) / (2 * r) / (1 - r) : (u - r / 2) / (1 - r); };      // slow start, steady, slow stop
function newbornPose(t) { const e0 = W.SIM.end, out = { x: HOME.x + e0[0], y: HOME.y + e0[1], z: 0, yaw: e0[3] }, clear = { x: HOME.x + G.birth.exit_x + 0.10, y: out.y, z: 0, yaw: 0 }, side = { x: HOME.x + G.birth.exit_x + 0.06, y: HOME.y - echOff(growF(LP.join)) - 0.01, z: 0, yaw: 0 };      // first straight out from under the tip of the head, then to the side
  if (t < LP.join) return { pose: t < T.free + 90 ? interp2(out, clear, ease((t - T.free) / 90)) : interp2(clear, side, ease((t - T.free - 90) / 230)), gap: null };
  const e = echelon(Math.min(t, T.park)); if (t > T.lap0) return { pose: lastLap(lapLen() * smooth((t - T.lap0) / (T.lap1 - T.lap0))), gap: null }; if (t > T.nm0) return { pose: { x: lerp(e.x - 0.98, NWAIT.x, ease((t - T.nm0) / (T.nm1 - T.nm0))), y: e.y, z: 0, yaw: e.yaw }, gap: null };
  if (t > T.park) { const g = ease((t - T.park) / 420); return { pose: { x: e.x - 0.98 * g, y: e.y, z: 0, yaw: e.yaw }, gap: null }; }      // full grown, the new head drifts aside and leaves the water before the port free for the tail; later the head crosses to the other side and waits there
  if (t < LP.join + 90) return { pose: interp2(side, e, ease((t - LP.join) / 90)), gap: null }; return { pose: e, gap: gapOf(growF(t)) }; }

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
  const q0 = k0.q ? poseOf(k0.q) : solve(k0), q1 = k1.q ? poseOf(k1.q) : solve(k1);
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
  const o = { x0, zt, az, R, up, lie, cT, piv, q, links, mot, off, hh, legs: [-0.072, 0.018], lx, lz, bars: [-0.060, 0.060], barZ: lz - 0.0193, sx: x0 - S[1], sz: S[2] + az, sum };
  o.postZ = zt + 0.0044;      // two posts on the tray under the ledges: with one motor on its side the light turntable would tip over
  o.pad0 = [lx - piv[1], -off, lz + hh]; o.pad1 = [x0 - piv[1], -off, piv[2] + az + hh]; o.turn_kg = m.B_Rot * 0.631 + 0.012 + 0.014; o.m3 = { y: 0.038, z: 0.1635 };      /* round 25: a ledge over the back wall carries the third motor: it drops over the square end of a shaft that is printed in the wall and turns a small wheel on the ring of the seat */ o.hang_kg = 0.010; o.mL = (o.turn_kg + sum + o.hang_kg + 0.008) / 1.15 * 1000;
  const tw = R(up(cT)), lw = R(lie(piv)), mz = BN.deckZ + mot.W / 2;
  o.parts = [{ id: "as_turn", kind: "turntable of the new arm, printed", size: [0.100, 0.093, 0.066], mass: o.turn_kg, at0: tw, q0: qUp, from: 0, src: "printed in the gel, where it stands", dst: "the new arm" },
    { id: "as_link", kind: "linkage of the new arm: six links printed as one mechanism", size: [0.198, 0.110, 0.038], mass: sum, at0: lw, q0: qLie, src: "printed in the gel, lying on its side", dst: "the slot of the turntable" },
    { id: "as_hang", kind: "handle that turns, printed with the linkage", size: [0.032, 0.032, 0.004], mass: o.hang_kg, at0: lw, q0: [0, 0, 1, 0], src: "printed with the linkage", dst: "stays on the arm" }];
  for (const p of o.parts) p.from = T.lp0;
  for (const [n, sg] of [["1", 1], ["2", -1]]) o.parts.push({ id: "as_mot" + n, kind: "motor " + n + " with its gears, 42 x 42 x 42 mm (bought), 0.28 kg, its shaft is the pin of the shoulder", size: [mot.L, mot.W, mot.W], mass: mot.m, elec: true, tail: "A", at0: [BN.motX - BOWL.a, -sg * BN.motY, mz], rel: [BN.motX, -sg * BN.motY, mz], q0: [0, 0, Math.sin(-sg * Math.PI / 4), Math.cos(-sg * Math.PI / 4)], sg, from: 0, src: "the platform of tail A, dry", dst: "the side of the turntable" });
  o.parts.push({ id: "as_mot3", kind: "motor 3, the same again (bought), 0.28 kg: turns the arm on its seat", size: [mot.L, mot.W, mot.W], mass: mot.m, elec: true, tail: "A", at0: [BN.motX - BOWL.a, 0, mz], rel: [BN.motX, 0, mz], q0: [0, 0, 0, 1], sg: 0, from: 0, src: "the platform of tail A, dry", dst: "the ledge at the back of the turntable" });
  const B3 = (x, X, y, Y, z, Z) => { const a = R([x, y, z]), b = R([X, Y, Z]); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), z, Z]; };
  o.boxes = [B3(x0 - 0.036, x0 + 0.056, -0.050, 0.050, zt, zt + 0.0165), B3(x0 - 0.036, x0 + 0.056, 0.0205, 0.050, zt + 0.0165, zt + 0.066), B3(x0 - 0.036, x0 + 0.056, -0.050, -0.0205, zt + 0.0165, zt + 0.066), B3(o.sx - 0.021, o.sx + 0.021, 0.050, 0.092, zt + 0.004, zt + 0.013), B3(o.sx - 0.021, o.sx + 0.021, -0.092, -0.050, zt + 0.004, zt + 0.013), B3(x0 - 0.063, x0 - 0.0135, -0.0245, 0.0245, zt + 0.066, zt + 0.0705),
    B3(lx - 0.013, lx + 0.052, 0.047, 0.098, lz - 0.0193, lz + 0.0193), B3(lx + 0.006, lx + 0.039, -0.106, 0.047, lz - 0.0193, lz + 0.0193), B3(lx - 0.013, lx, -0.071, 0.047, lz - 0.0193, lz + 0.0193), B3(lx + 0.040, lx + 0.070, -0.070, 0.047, lz - 0.0193, lz + 0.0193), B3(lx + 0.070, lx + 0.097, -0.106, -0.054, lz - 0.0193, lz + 0.0193),
    B3(o.pad0[0] - 0.016, o.pad0[0] + 0.016, -off - 0.016, -off + 0.016, o.pad0[2] - 0.004, o.pad0[2]), ...[-1, 1].map((q) => B3(o.sx - 0.010, o.sx + 0.010, q * 0.084 - 0.005, q * 0.084 + 0.005, 0.010, o.postZ)), ...o.bars.map((y) => B3(0.055, 0.150, y - 0.004, y + 0.004, 0.012, o.barZ))];
  return o;
}
/* the assembly: the two motors stand on the platform of tail A. Arm A takes them one by one with the crank turned back, turns the crank forward and hangs them on the two sides of the turntable, the shafts half way in; then arm A lifts the linkage by its handle with the straight cup, the weight turns it upright, and brings it into the slot from the front; arm B pushes the two shafts through the hub */
function assemble(A, B, X, conv) {
  const c = X.R, L = (p) => conv.A(c(p)), M = (p) => conv.B(c(p)), Q = X.mot, t0 = T.as0 = T.dr1 + 30, rot = W.TOOLROT, mz = BN.deckZ + Q.W, big = (arm, part, a, b, crank) => GRIPS.push({ arm, part, t0: a, t1: b, big: 1, crank }), topZ = X.sz + Q.W / 2;
  const SAG = (typeof process !== "undefined" && +process.env.SAG) || 0.0029;      // the arm gives by about a millimetre under a motor at the end of the crank
  const cr = (cup, an, o) => moveTo(A, [cup[0] - BN.crank * Math.cos(an), cup[1] - BN.crank * Math.sin(an), cup[2] + BN.drop], 0, o);
  A.t = t0; key(A, t0, null, 0, { q: FOLD.slice() }); B.t = t0; key(B, t0, null, 0, { q: FOLD.slice() });
  for (const [id, sg] of [["as_mot1", 1], ["as_mot2", -1]]) { const px = BN.motX, py = -sg * BN.motY, wy = Q.y0 * sg, an = -sg * Math.PI, at = (y, z) => L([X.sx, y, z]);
    moveTo(A, [px + 0.045 + BN.crank - 0.02, 0, mz + 0.014 + BN.drop]); { const u0 = A.t; wait(A, 8); rot.push({ arm: "A", t0: u0, t1: A.t, a: 0, b: an }); } cr([px + 0.03, py, mz + 0.012], an); cr([px, py, mz + 0.005], an); cr([px, py, mz - 0.0012], an, { slow: 2 }); const g0 = A.t; wait(A, 1.5); cr([px, py, mz + 0.006], an, { slow: 3 }); cr([px + 0.045, py, mz + 0.006], an, { slow: 2 });
    const r0 = A.t; key(A, A.t + 10, [px + 0.045 + BN.crank - 0.02, -0.3 * py, mz + 0.006 + BN.drop], 0); rot.push({ arm: "A", t0: r0, t1: A.t, a: an, b: 0 });      // the tool goes to the middle while the crank turns, so the motor stays clear of the wall of the bowl
   
    cr(at(wy, 0.140), 0, { slow: 1.5 }); cr(at(wy, topZ + SAG), 0, { slow: 2 }); wait(A, 1); cr(at(sg * (Q.y1 + Q.out), topZ + SAG), 0, { slow: 4 }); cr(at(sg * (Q.y1 + Q.out), topZ - 0.0008), 0, { slow: 2 }); wait(A, 1); const g1 = A.t; big("A", id, g0, g1, 1); wait(A, 1); cr(at(sg * (Q.y1 + Q.out), topZ + 0.02), 0); cr(at(wy, 0.140), 0); }
  {      // the third motor last: up from the middle of the row, over the turntable, down on the ledge of the back wall
    T.as_m3 = A.t; const px = BN.motX, an = -Math.PI, z3 = X.zt + X.m3.z - 0.093 + Q.W, at3 = (z) => L([X.x0 - X.m3.y, 0, z]); moveTo(A, [px + 0.045 + BN.crank - 0.02, 0, mz + 0.014 + BN.drop]); { const u0 = A.t; wait(A, 8); rot.push({ arm: "A", t0: u0, t1: A.t, a: 0, b: an }); } cr([px + 0.03, 0, mz + 0.012], an); cr([px, 0, mz + 0.005], an); cr([px, 0, mz - 0.0012], an, { slow: 2 }); const g0 = A.t; wait(A, 1.5); cr([px, 0, mz + 0.006], an, { slow: 3 }); cr([px + 0.045, 0, mz + 0.006], an, { slow: 2.5 });      // far enough out of the row before the crank turns: the corner of the motor sweeps past motor 1
    const r0 = A.t; moveTo(A, [px + 0.045 + BN.crank, 0, mz + 0.006 + BN.drop], 0); if (A.t < r0 + 10) wait(A, r0 + 10 - A.t); rot.push({ arm: "A", t0: r0, t1: A.t, a: an, b: 0 }); cr(at3(0.156), 0, { slow: 1.5 }); cr(at3(z3 + 0.006), 0, { slow: 2 }); cr(at3(z3 - 0.0008), 0, { slow: 3 }); wait(A, 1.5); big("A", "as_mot3", g0, A.t, 1); wait(A, 1); cr(at3(z3 + 0.02), 0); cr(at3(0.156), 0); }
  moveTo(A, [0.180, 0, 0.180]); rot.push({ arm: "A", t0: A.t, t1: A.t + 8, a: 0, b: Math.PI }); wait(A, 8); W.CRANKS.push({ arm: "A", t0, t1: A.t }); wait(A, 3); T.as_m = A.t;
  A.t = T.as_m; T.as_wait = A.t; const p0 = X.pad0, p1 = X.pad1, at = (p, z, o) => moveTo(A, L([p[0], p[1], z]), 0, o); T.as_l0 = A.t;
  at(p0, p0[2] + 0.03); at(p0, p0[2] + 0.004); at(p0, p0[2] - 0.0012, { slow: 2 }); const h0 = A.t; T.as_grip = h0; wait(A, 1.5); at(p0, p1[2] + 0.006, { slow: 6 }); T.as_up = A.t; wait(A, 5); moveTo(A, L([p1[0], p1[1], p1[2] + 0.004]), 0, { slow: 6 }); wait(A, 3); at(p1, p1[2] - 0.0004, { slow: 6 }); wait(A, 2); T.as_seat = A.t;
  B.t = A.t; for (const [id, sg] of [["as_mot1", 1], ["as_mot2", -1]]) { const y0 = sg * (Q.y1 + Q.out + Q.cup), y1 = sg * (Q.y1 + Q.cup), wy = Q.y0 * sg; const r0 = B.t; moveTo(B, M([-0.080, wy, 0.112])); rot.push({ arm: "B", t0: r0, t1: B.t, a: 0, b: -sg * Math.PI / 2 }); moveTo(B, M([X.sx, y0, topZ + 0.02])); moveTo(B, M([X.sx, y0, topZ + 0.004])); moveTo(B, M([X.sx, y0, topZ - 0.0008]), 0, { slow: 2 }); const g0 = B.t; wait(B, 1.5); key(B, B.t + 9, M([X.sx, y1, topZ - 0.0002]), 0); wait(B, 1.5); big("B", id, g0, B.t); wait(B, 1); moveTo(B, M([X.sx, y1, topZ + 0.02])); moveTo(B, M([-0.080, wy, 0.112])); const r1 = B.t; moveTo(B, M([-0.080, sg * 0.05, 0.150])); rot.push({ arm: "B", t0: r1, t1: B.t, a: -sg * Math.PI / 2, b: 0 }); }
  foldArm(B, 8); A.t = B.t; wait(A, 2); big("A", "as_hang", h0, A.t); wait(A, 1); moveTo(A, L([p1[0], p1[1], p1[2] + 0.004])); moveTo(A, L([p1[0] + 0.05, p1[1], p1[2] + 0.004])); foldArm(A, 8); T.as1 = A.t + 5;
  lane("body", T.as0, T.as1, "the new arm is put together"); ev(T.as0, "Three equal motors stand on the platform of tail A: arm A hangs two of them on the sides of the turntable"); ev(T.as_m3, "The third motor drops on to the ledge at the back: it will turn the arm on its seat"); ev(T.as_l0, "Arm A lifts the linkage by its handle: the weight turns it upright"); ev(T.as_seat, "Arm B pushes the two motors in: their shafts are the pins of the shoulder");
}
W.toolRot = (k, t) => { let v = 0; for (const r of W.TOOLROT || []) if (r.arm === k && t >= r.t0) v = lerp(r.a, r.b, ease((t - r.t0) / Math.max(0.1, r.t1 - r.t0))); return v; };
/* 0: the crank lies folded against the tool; 1: it stands out and its cup is in use */
W.crankAt = (k, t) => { let v = 0; for (const c of W.CRANKS) if (c.arm === k) v = Math.max(v, ease((t - c.t0) / 3) * (1 - ease((t - c.t1) / 3))); return v; };

W.state = function (t) {
  const S = { t, tails: {}, arms: {}, parts: [], nb: {}, cells: {} };
  S.P = parentPose(t); S.tails.A = dockAt(BENCH, "back"); S.tails.C = dockAt(S.P, "back"); S.tails.B = interpPath(TAILS.B.path, t); newTail(S, t);
  for (const k in ARMS) { const a = ARMS[k], tl = S.tails[a.tail]; if (!tl || (k === "D" && t < T.cl0)) continue; const st = armAt(a, t);
    { const w = awayW(a.tail, t); if (w > 0) { const g = w * clamp(1 - Math.hypot(st.q[0] - REST[0], st.q[1] - REST[1], st.q[2] - REST[2]) / 0.35, 0, 1); if (g > 0) { st.q = st.q.map((v, i) => v + (LOW[i] - REST[i]) * g); st.ext = (st.ext || 0) + (W.LOWX - (st.ext || 0)) * g; st.tip = fkArm(st.q, st.ext).tip; st.low = g; } } }
    const f = fkArm(st.q, st.ext);
    const sh = k === "D" ? W.climbAt(t) : null; S.arms[k] = Object.assign(st, { fk: f, shift: sh, tipW: toWorld(tl, sh ? (() => { const B = AR.base_tail, x = f.tip[0] - B[0], z = f.tip[2] - B[2] - 0.093, c = Math.cos(sh[2]), n = -Math.sin(sh[2]); return [B[0] + sh[0] + c * x + n * z, f.tip[1], B[2] + 0.093 + sh[1] - n * x + c * z]; })() : f.tip), yawW: tl.yaw + st.q[0] }); }
  // parts
  // every loose part is where the rigid body engine left it (physics.js, tracks in bake.json: position and quaternion in the frame of the first pair's head, of tail B or of the head at HOME)
  const lift = S.lift = W.liftAt(t);
  for (const p of PARTS) { if (p.from && t < p.from || p.until && t >= p.until || p.asm && t >= T.cl0) continue; const inwall = p.wallFrom && t >= p.wallFrom, q = inwall ? { f: "b1", d: [p.bed[0], 0, p.bed[2] + p.size[2] / 2, 0, 0, 0, 1] } : W.trackAt(p, t); const fr = W.frame(S, q.f), pos = q.d.slice(0, 3); if (q.f === "b0") pos[2] += lift; if (p.id === "pod" && t > T.pod_in && t < T.pod_pressed) { const c = W.podAt(S, t), u = clamp((t - T.pod_in) / (T.pod_pressed - T.pod_in), 0, 1); pos[0] = c[0]; pos[1] = c[1]; pos[2] = c[2] - p.size[2] / 2 + lerp(0.0015, 0.0010, u); } const carried = GRIPS.find((g) => g.part === p.id && t > g.t0 && t < g.t1);
    S.parts.push({ p, seg: { frame: q.f, carried: carried ? carried.arm : null, inwall }, frame: fr, pos, yaw: 0, rot3: q.d.slice(3), w: toWorld(fr, pos), yawW: fr.yaw }); }
  // the gel in the head: none while the circuit is made; it rises as the silicone goes in and falls again as the newborn leaves (the newborn weighs what the difference holds)
  const g0 = G.gel_z[0], g1 = G.gel_z[1], up = (a, b) => lerp(0.002, g0, Math.sqrt(clamp((t - a) / (b - a), 0, 1)));
  S.gelA = t < T.gel0 ? 0 : t < T.lp0 ? up(T.gel0, T.gel1) : t < T.lc1 ? lerp(g0, g1, clamp((t - T.lp0) / 1200, 0, 1)) : W.drainZ(t);      // the head of the first pair
  S.gel = t < T.hp0 ? g0 : t < T.air0 ? lerp(g0, g1, clamp((t - T.hp0) / (T.hp1 - T.hp0), 0, 1)) : t < T.tp0 ? lerp(g1, g0, clamp((W.simAt(t).out - 0.1) / 0.9, 0, 1)) : t < T.d_s1a ? lerp(g0, (g0 + g1) / 2, clamp((t - T.tp0) / (T.tp1 - T.tp0), 0, 1)) : lerp((g0 + g1) / 2, g0, clamp((W.simAt2(t).out - 0.1) / 0.9, 0, 1));
  S.gelN = t < T.fill0 ? 0 : lerp(0.002, g0, Math.sqrt(clamp((t - T.fill0) / (T.fill1 - T.fill0), 0, 1)));      // and in the new head at the end
  { let n = 0; while (n < T.LAY.length - 1 && t >= T.LAY[n + 1]) n++; S.print = { head: t < T.hp0 ? 0 : t >= T.hp1 ? 1 : (n + clamp((t - T.LAY[n]) / ((T.LAY[n + 1] || T.hp1) - T.LAY[n]), 0, 0.999)) / T.LAY.length, links: clamp((t - T.lp0) / (T.lp1 - T.lp0), 0, 1) }; }
  S.rod = 0; for (const r of W.RODS || []) if (t >= r.t0 && t <= r.t1) S.rod = Math.max(S.rod, r.c(t));
  S.crank = {}; for (const k in S.arms) S.crank[k] = { w: W.crankAt(k, t), an: W.toolRot(k, t) }; newborn(S, t);
  return S;
};
W.drainZ = (t) => lerp(0.002, G.gel_z[1], Math.sqrt(clamp(1 - (t - T.lc1) / (T.dr1 - T.lc1), 0, 1)));

/* the new tail: a pack in the gel, the way out, then a small complete tail that grows (scale from the air, afloat on the own hull), takes in water and stands level with the others */
function newTail(S, t) { if (t < T.tp0) return; const pose = () => ({ x: S.P.x, y: S.P.y, z: 0, yaw: 0 }); if (t < T.d_air0) { let n = 0; while (n < T.TLAY.length - 1 && t >= T.TLAY[n + 1]) n++; S.nt = { mode: "pack", pose: pose(), print: t >= T.tp1 ? 1 : (n + clamp((t - T.TLAY[n]) / ((T.TLAY[n + 1] || T.tp1) - T.TLAY[n]), 0, 0.999)) / T.TLAY.length }; return; }
  if (t < T.d_free) { S.nt = { mode: "exit", sim: W.simAt2(t), pose: { x: stadium(LP.D - LP.S0).x, y: S.P.y, z: 0, yaw: 0 } }; return; }
  const f = G.growth2.f0 + (1 - G.growth2.f0) * clamp((t - T.d_free) / (T.d_park - T.d_free), 0, 1), s = W.tailScale(f), h = W.SIMT.hull, need = W.SIMT.mass_kg / (s * s * s); let i = 1; while (i < h.L.length - 1 && h.L[i] < need) i++; const zl = lerp(h.z[i - 1], h.z[i], clamp((need - h.L[i - 1]) / ((h.L[i] - h.L[i - 1]) || 1), 0, 1)), z = (G.water_z - s * zl) * (1 - ease((t - T.d_park) / (T.d_sink - T.d_park)));
  S.tails.D = Object.assign({}, t > T.nd1 ? dockAt(newbornPose(t).pose, "front", G.forms.Feeler.a) : interpPath(TAILS.D.path, t), { z }); S.meal = clamp((t - T.feed0) / (T.feed1 - T.feed0), 0, 1); S.nt = { mode: "free", f, s, pose: S.tails.D, settle: 1 - ease((t - T.d_free) / 90) }; }
/* the floor of the first head: how far the tray and the new arm are lifted */
W.LIFT = 0.089; W.liftAt = (t) => W.LIFT * (T.fl0 ? ease((t - T.fl0) / (T.fl1 - T.fl0)) * (1 - ease((t - T.fl2) / 1450)) : 0);
/* the new arm on the way into the seat: how far the base stands from the seat, over it, and the pitch (tried in MuJoCo: climb_mj.mjs) */
W.climbAt = (t) => { const O = W.CLIMB; if (t >= T.cl1) return null; let d = O.x0; for (const s of O.st) if (t >= s.t0) d = s.d0 - (Math.min(ARMS.D && t < s.t1 ? armAt(ARMS.D, t).tip[0] - AR.base_tail[0] : 0.389, 0.389) - s.r0); const [h, f] = O.at(Math.max(0, d)); return [d, h, -f]; };
const PODT = { pod: 16754.19, pod2: 87073.4 }, PODX = [-0.06389, 0, 0.05659];      // when and where the simulation laid the pods
W.trackAt = (p, t) => { if (!PODT[p.id] || !T.pod_in) return trackAt(p, t); const t1 = p.id === "pod" ? T.pod_in : T.pod2_in, d0 = t1 - PODT[p.id], K = W.BAKE.tracks && W.BAKE.tracks[p.id], tb = K && K[K.length - 1].t[0]; if (!K || t < tb + d0) return trackAt(p, Math.min(t, tb - 1)); const r = trackAt(p, t - d0); if (p.id === "pod" && r.f === "b1" && t >= T.pod_pressed) { r.d = r.d.slice(); r.d[0] += T.bedAt[0] - PODX[0]; r.d[2] += T.bedAt[2] + 0.0061 - PODX[2]; } return r; };
/* the pod of the head hangs on the cup of the crank: its place follows from the arm (the simulation had the bed elsewhere) */
W.podAt = (S, t) => { const a = S.arms.B, r = W.toolRot("B", t), c = W.toWorld(S.tails.B, [a.tip[0] + BN.crank * Math.cos(r), a.tip[1] + BN.crank * Math.sin(r), a.tip[2] - BN.drop]); return W.toLocal(W.frame(S, "b1"), c); };
function trackAt(p, t) { const K = W.BAKE.tracks && W.BAKE.tracks[p.id]; if (p.tail && t < T.as0) return { f: "t" + p.tail, d: [...p.rel, ...p.q0] }; if (!K) return { f: "b0", d: [...(p.at0 || [0, 0, BN.tz - 0.002]), ...(p.q0 || [0, 0, 0, 1])] };
  let S = K[0]; for (const s of K) if (s.t[0] <= t) S = s; const X = S.t, D = S.d; if (t <= X[0]) return { f: S.f, d: D.slice(0, 7) }; const n = X.length; if (t >= X[n - 1]) return { f: S.f, d: D.slice(7 * (n - 1), 7 * n) };
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= t) lo = m; else hi = m; } const u = (t - X[lo]) / (X[hi] - X[lo]), a = D.slice(7 * lo, 7 * lo + 7), b = D.slice(7 * hi, 7 * hi + 7), sg = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, d = a.map((v, i) => lerp(v, (i > 2 ? sg : 1) * b[i], u)), L = Math.hypot(d[3], d[4], d[5], d[6]); for (let i = 3; i < 7; i++) d[i] /= L; return { f: S.f, d }; }
/* the simulated birth at a time: the place of the valve, the air, the pressure, the force, the share that is out */
W.simT = (t, K = T.simK) => { if (t <= K[0][0]) return 0; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; };
W.simAt2 = (t) => W.simAt(t, W.SIMT, T.simK2);
W.simAt = (t, S = W.SIM, K = T.simK) => { const v = clamp(W.simT(t, K), 0, S.frames - 1), i = Math.min(S.frames - 2, Math.floor(v)), u = v - i, m = (A) => lerp(A[i], A[i + 1], u); return { i, u, valve: [0, 1, 2].map((k) => lerp(S.valve[i][k], S.valve[i + 1][k], u)), back: m(S.back), V: m(S.V_L), p: m(S.p_Pa), F: m(S.F_N), out: m(S.out) }; };
/* the one newborn: a pack in the gel, then the way out, then free */
function newborn(S, t) {
  if (t < T.hp0) return; const F0 = W.SIM.f0, put = (f, pose, extra) => { S.nb.N = Object.assign({ form: "Feeler", key: "N", f, pose, s: W.nbScale(f) }, extra); };
  if (t < T.air0) { put(0, HOME, { mode: "pack", print: S.print ? S.print.head : 0 }); return; }
  if (t < T.free) { const q = W.simAt(t); put(F0, HOME, { mode: "exit", sim: q, adv: q.out }); return; }
  const f = growF(t), n = newbornPose(t), sink = ease((t - T.fill0) / (T.fill1 - T.fill0)); n.pose = Object.assign({}, n.pose, { z: W.floatZ("Feeler", f) * (1 - sink) });
  put(f, n.pose, { mode: "free", settle: 1 - ease((t - T.free) / 90), gap: n.gap, docked: t >= T.nd1 ? "D" : null });
}
W.interp2 = interp2;
function interp2(a, b, u) { let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: 0, yaw: a.yaw + dy * u }; }
/* growth (whole_geom.json growth2): a newborn is a complete small body; scale from the air fraction; the skin stored in pleats */
W.tailScale = function (f) { const g = G.growth2; return g.s0 + (1 - g.s0) * clamp((f - g.f0) / (1 - g.f0), 0, 1); };      // the new tail: still the older rule, a scale that is prescribed
/* the new head: read from the computed frames of the soft sheet (fold.json grow) */
W.growAt = function (f) { const V = W.SIM.grow.V, v = f * W.SIM.VF; let lo = 0, hi = V.length - 1; if (v >= V[hi] - 1e-6) return hi; if (v <= V[0]) return 0; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (V[m] <= v) lo = m; else hi = m; } return lo + (v - V[lo]) / Math.max(1e-9, V[hi] - V[lo]); };
W.growGet = function (k, f) { const A = W.SIM.grow[k], u = W.growAt(f), i = Math.min(A.length - 2, Math.floor(u)); return lerp(A[i], A[i + 1], u - i); };
W.PUMP = 1.65; W.WALL_L = 9.1;      // L/min, free flow of a disc pump of 5 g (The Lee Company, BL series, data sheet); litres of air in the wall of the full form
W.growTime = () => 2116.73;      // s, a little more than half an hour, while the parent swims one lap. The wall needs only a few litres more, so the pump runs in short pushes and the folds have time to let go
W.nbScale = function (f) { const L = W.SIM.grow.L; return f >= 1 ? 1 : Math.min(1, W.growGet("L", f) / L[L.length - 1]); };
W.halfWidth = function (form, f) { return Math.max(W.growGet("B", f), W.nbScale(f) * G.forms[form].B) + 0.015; };
W.floatLine = function (form, f) {      // the water line in the frame of the unscaled body (z over the inner floor): the hull of the form, scaled, carries the mass; under the least scale the sills lie at the water line
  const F = G.forms[form], s = W.nbScale(f), need = F.mass_kg / (s * s * s), H = F.hull; if (need >= H.L[H.L.length - 1]) return H.z[H.z.length - 1];
  let i = 1; while (i < H.L.length - 1 && H.L[i] < need) i++; return lerp(H.z[i - 1], H.z[i], clamp((need - H.L[i - 1]) / ((H.L[i] - H.L[i - 1]) || 1), 0, 1)); };
W.floatZ1 = () => { const F = G.forms.Feeler, H = F.hull; let i = 1; while (i < H.L.length - 1 && H.L[i] < F.mass_kg) i++; return G.water_z - lerp(H.z[i - 1], H.z[i], clamp((F.mass_kg - H.L[i - 1]) / ((H.L[i] - H.L[i - 1]) || 1), 0, 1)); };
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
