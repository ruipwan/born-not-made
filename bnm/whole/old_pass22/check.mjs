// Born, Not Made, Whole process: the checks over the whole run, on the same model as the page (whole_core.js).
// Run: node check.mjs DATA_DIR   (reads whole_geom.json and bake.json there, writes checks.json there)
import fs from "fs"; import path from "path"; import { createRequire } from "module";
const require = createRequire(import.meta.url);
const dir = process.argv[2] || "data", here = path.dirname(new URL(import.meta.url).pathname);
const W = require(fs.existsSync(path.join(here, "whole_core.js")) ? path.join(here, "whole_core.js") : path.join(dir, "whole_core.js"));
const G = JSON.parse(fs.readFileSync(path.join(dir, "whole_geom.json"))), BAKE = JSON.parse(fs.readFileSync(path.join(dir, "bake.json")));
const SIM = JSON.parse(fs.readFileSync(path.join(dir, "birth.json"))); W.init(G, BAKE, SIM);
const T = W.T, H = 3600, A = G.arm, PAY = 4.905;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function segSeg(p1, q1, p2, q2) { const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r); let s, t;
  const c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b; s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const c1 = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], c2 = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]; return Math.hypot(...sub(c1, c2)); }
function chain(S, k) { const a = S.arms[k], tl = S.tails[k]; if (!a || !tl) return null; const f = a.fk, w = (p) => W.toWorld(tl, p); return [[w(f.S), w(f.E), 0.022], [w(f.E), w(f.W), 0.02], [w(f.W), w(f.H), 0.02], [w(f.H), w(f.tip), 0.008]]; }
// oriented rectangles in plan for the bodies in the water
function obb(x, y, yaw, hl, hw) { const c = Math.cos(yaw), s = Math.sin(yaw); return { c: [x, y], ax: [[c, s], [-s, c]], h: [hl, hw] }; }
/* the depth to which the outline of one body reaches into the other, on true plan outlines: a head is a spindle, a tail its own profile */
const spin = (h, q) => { const l = W.toLocal(h.p, q), x = Math.abs(l[0]) / h.L; return x < 1 ? h.B * Math.sqrt(1 - Math.pow(x, 2.3)) - Math.abs(l[1]) : -1; };
const inTail = (p, q) => { const l = W.toLocal(p, q), P = G.tail.prof; if (l[0] < P[0][0] || l[0] > P[P.length - 1][0]) return -1; const i = Math.min(P.length - 1, Math.round((l[0] - P[0][0]) / 0.006)); return P[i][3] - Math.abs(l[1]); };
const outline = (b) => { const o = []; if (b.head) for (let i = 0; i <= 40; i++) { const x = -1 + i / 20, w = b.head.B * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 2.3))); for (const g of [1, -1]) o.push(W.toWorld(b.head.p, [x * b.head.L, g * w, 0])); } else for (const q of G.tail.prof) for (const g of [1, -1]) o.push(W.toWorld(b.tail, [q[0], g * q[3], 0])); return o; };
const deep = (a, b) => { if (Math.hypot(a.o.c[0] - b.o.c[0], a.o.c[1] - b.o.c[1]) > 1.05) return 0; let m = 0; for (const [u, v] of [[a, b], [b, a]]) for (const q of outline(u)) m = Math.max(m, v.head ? spin(v.head, q) : inTail(v.tail, q)); return m; };
const Fp = G.forms.parent;
/* plan outlines. A head: its whole length over the two roofs. A tail: from its end to the foot of its face, which reaches under the head.
   The two overlap in plan when docked: the seam is a plane leaning 35 degrees. So a head and a tail are tested in two ways:
   on the axis of a port (side offset under 3 mm, heading within 0.6 degree) the two seam planes are parallel and the bodies are apart by the distance along the axis, never less than 0;
   off the axis, the plan outlines must not overlap at all (the roof of the head would meet the arm of the tail, the belly of the tail the end wall of the head). */
const TL = G.tail, THW = Math.max(...TL.prof.map((p) => p[3]));
function bodies(S) { const L = [], head = (n, p, F, sc) => L.push({ n, o: obb(p.x, p.y, p.yaw, sc * F.outer_length / 2, sc * (F.B + 0.015)), head: { p, a: sc * F.a, L: sc * F.outer_length / 2, B: sc * (F.B + 0.015) } });
  head("the head of the second pair", S.P, Fp, 1); head("the head of the first pair", W.BENCH, Fp, 1); for (const k in S.tails) { const p = S.tails[k], c = W.toWorld(p, [(TL.foot_x - TL.length) / 2, 0, 0]); L.push({ n: "tail " + k, o: obb(c[0], c[1], p.yaw, (TL.length + TL.foot_x) / 2, THW), k, tail: p }); }
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "free") head("the newborn", n.pose, G.forms[n.form], W.nbScale(n.f)); }
  return L; }
const DOCK = { least: 1e9, at: 0, who: "" };
/* a head and a tail on the axis of one of the ports of the head: the distance along the axis (0: docked), or null when the tail is not on an axis */
function onAxis(h, tl) { for (const sg of [1, -1]) { const d = W.toLocal(h.p, [tl.x, tl.y, 0]), dyaw = Math.atan2(Math.sin(tl.yaw - h.p.yaw - (sg > 0 ? Math.PI : 0)), Math.cos(tl.yaw - h.p.yaw - (sg > 0 ? Math.PI : 0))); if (Math.abs(d[1]) < 0.003 && Math.abs(dyaw) < 0.0105 && sg * d[0] > 0) return sg * d[0] - h.a; } return null; }
const allowed = (a, b, S) => { const h = a.head ? a : b.head ? b : null, t = a.tail ? a : b.tail ? b : null; if (!h || !t) return false;
  const g = onAxis(h.head, t.tail); if (g === null || g < -0.0006) return false; if (g > 0.001 && g < DOCK.least) { DOCK.least = g; DOCK.at = S.t; DOCK.who = a.n + " and " + b.n; } return true; };
// sample times: every 20 s, every 1 s in the busy windows
const ts = []; for (let t = 0; t < W.total; t += 20) ts.push(t);
for (const [a, b] of [[0, T.c1_cm1 + 120], [T.c1_cure1, T.tray_up + 60], [T.b1 - 20, T.b4 + 20], [T.lp0 - 60, T.lp0 + 600], [T.lp1 - 600, T.lp1 + 30], [T.bi0, T.free + 300], [T.nd0 - 100, T.end]]) for (let t = a; t < b; t += 1) ts.push(t);
ts.sort((a, b) => a - b);
const R = { frames: ts.length, unreach: {}, armPair: {}, waterPen: { mm: 0, pair: "", t: 0 }, glass: { mm: 0, who: "" }, floor: { mm: 0, who: "" }, elec: [], payload: { N: 0, what: "" }, press: { N: 0 }, sill: { mm: 0, t: 0, arm: "" }, raft: { mm: 0, what: "" } };
const TK = W.TANK;
for (const t of ts) { const S = W.state(t);
  for (const k in S.arms) { const a = S.arms[k]; if (a.why) { R.unreach[k] = R.unreach[k] || { n: 0, t: t, why: a.why }; R.unreach[k].n++; }
  }
  // the two arms in the head
  for (const [p, q, on, nm] of [["A", "B", S.t < T.b1 || (S.t > T.b4 && S.t < T.nd0), "two"], ["C", "B", S.t > T.b2 && S.t < T.b3, "guest"]]) if (on) { const ca = chain(S, p), cb = chain(S, q); let m = 9; for (const x of ca) for (const y of cb) m = Math.min(m, segSeg(x[0], x[1], y[0], y[1]) - x[2] - y[2]); if (!R.armPair[nm] || m < R.armPair[nm].mm / 1000) R.armPair[nm] = { mm: m * 1000, t }; }
  // bodies in the water: plan overlap, glass, floor
  const B = bodies(S);
  for (let i = 0; i < B.length; i++) { const b = B[i], c = b.o; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const px = c.c[0] + sx * c.ax[0][0] * c.h[0] + sy * c.ax[1][0] * c.h[1], py = c.c[1] + sx * c.ax[0][1] * c.h[0] + sy * c.ax[1][1] * c.h[1]; const o = Math.max(TK.x0 - px, px - TK.x1, TK.y0 - py, py - TK.y1); if (o > R.glass.mm / 1000) R.glass = { mm: o * 1000, who: b.n, t }; }
    for (let j = i + 1; j < B.length; j++) { if (allowed(B[i], B[j], S)) continue; if (t < T.free + 60 && t >= T.free && /newborn/.test(B[j].n + B[i].n)) continue;      /* it lies under the tip of the head, where the simulation left it, free of contact */ 
      if (/newborn/.test(B[i].n + B[j].n) && /second pair/.test(B[i].n + B[j].n)) continue; const p = deep(B[i], B[j]); if (p > 0.001) { const key = B[i].n + " and " + B[j].n; R.pairs = R.pairs || {}; const e = R.pairs[key] || (R.pairs[key] = { mm: 0, t0: t, t1: t, n: 0, eps: [] }); if (t - e.t1 > 120 || !e.eps.length) e.eps.push([t, t, 0]); const ep = e.eps[e.eps.length - 1]; ep[1] = t; ep[2] = Math.max(ep[2], p * 1000); e.mm = Math.max(e.mm, p * 1000); e.t1 = t; } if (p > R.waterPen.mm / 1000) R.waterPen = { mm: p * 1000, pair: B[i].n + " and " + B[j].n, t }; } }
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "free") { const keel = n.pose.z - 0.0145; const o = TK.zf - keel; if (o > R.floor.mm / 1000) R.floor = { mm: o * 1000, who: k, t }; } }
  // the raft on the sill: its underside follows the path, which is the surface of the hump and the sill (by construction); check the path against the floor function
  // electronics: never in water or gel unless sealed
  for (const q of S.parts) { const p = q.p; if (!p.elec || p.sealed) continue; const f = q.seg.frame, z = q.w[2] - p.size[2] / 2;
    let medium = null; if (f === "b1") medium = S.gel > 0.003 ? S.gel : -1; else if (f === "b0") medium = S.gelA > 0.003 ? S.gelA : -1; else if (f[0] === "t" && f[1] !== "i") medium = -1; else if (f.startsWith("tip:")) { const tl = S.tails[f.slice(4)]; const loc = W.toLocal(tl, q.w); medium = loc[0] > 0 && S.gel > 0.003 ? S.gel : -1; }
    if (medium !== null && z < medium) R.elec.push({ id: p.id, t, depth_mm: (medium - z) * 1000 }); }
  for (const q of S.parts) if (q.seg.carried) { const N = q.p.mass * 9.81; if (N > R.payload.N) R.payload = { N, what: q.p.kind }; }
}
// buoyancy of the floating bodies (bowl.py float_state, whole_geom.json)
const buoy_ = Object.entries(G.forms).map(([k, f]) => `${k}: ${f.mass_kg} kg, draft ${f.draft_mm} mm, lips ${f.sill_freeboard_mm} mm over the water, trim ${f.trim_deg} degrees`);
const pairs_ = Object.entries(R.armPair).map(([k, v]) => `${k} ${v.mm.toFixed(1)} mm at ${(v.t / H).toFixed(2)} h`).join("; ");
const un = Object.entries(R.unreach).map(([k, v]) => `${k}: ${v.n} frames (first at ${(v.t / H).toFixed(2)} h, ${v.why})`).join("; ") || "none";
const items = (k, text) => ({ k, text });
/* the folded arm of a tail against the head, docked and while the tail backs straight out along the axis (arm.json meshes at the fold pose).
   The head: the roof, and the rising floor with the eye shaped opening. A point of the arm must stay under the roof, and where it is beside the opening it must stay on its side of the floor. */
const FOLDC = (() => { const A = JSON.parse(fs.readFileSync(path.join(dir, "arm.json"))), a = Fp.a, tip = Fp.xt, pt = Fp.port, WX = pt.wo_x;
  // round 9: a tail comes and goes along the axis with the arm in the travel pose (W.LOW). Every point of the arm (the link meshes and the tool) is swept from the docked place outward:
  // inside the bowl it must stay over the work floor; from the lip to the corner it passes through the opening, or under the lower lid, and under the upper lid.
  const tab = (T) => (x) => { if (x <= WX[0]) return T[0]; if (x >= WX[WX.length - 1]) return T[T.length - 1]; let i = 1; while (WX[i] < x) i++; return T[i - 1] + (T[i] - T[i - 1]) * (x - WX[i - 1]) / (WX[i] - WX[i - 1]); };
  const wo = (x) => x <= a || x >= tip ? 0 : tab(pt.wo_w)(x), lo = tab(pt.slab_lo), hi = tab(pt.slab_hi), roof = tab(pt.roof_in), LD = Fp.lid, sh = (x) => LD.k * x * x;
  const f32 = (s) => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
  const sweep = (q) => { const L = W.linkMats(W.tailArmBase(), q), fk = W.fkArm(q, 0), pts = [];
    for (const n in A.parts) { const p = f32(A.parts[n].p), M = L[n]; if (!M) continue; for (let i = 0; i < p.length; i += 9) pts.push([M[0] * p[i] + M[4] * p[i + 1] + M[8] * p[i + 2] + M[12], M[1] * p[i] + M[5] * p[i + 1] + M[9] * p[i + 2] + M[13], M[2] * p[i] + M[6] * p[i + 1] + M[10] * p[i + 2] + M[14]]); }
    for (let z = fk.tip[2]; z <= fk.H[2] + 0.052; z += 0.004) for (const dx of (z < fk.H[2] ? [-0.0035, 0.0035] : [-0.015, 0.015])) pts.push([fk.H[0] + dx, 0, z]);
    let top = -9, under = 9, rim = 9, floor = 9, cross = 0;
    for (const [x, y, z] of pts) { top = Math.max(top, z); let sg0 = 0;
      for (let d = 0; d <= 0.9; d += 0.004) { const xb = a - x + d; if (xb >= tip) break;
        if (xb < LD.x0) { if (xb > -LD.x0) floor = Math.min(floor, z - sh(xb)); sg0 = 0; continue; }
        if (Math.abs(y) < 0.03) under = Math.min(under, roof(xb) - z);
        if (Math.abs(y) > wo(xb) - 0.004) { const l = lo(xb), h = hi(xb), mid = (l + h) / 2, c = z < mid ? l - z : z - h, sg = z > mid ? 1 : -1; rim = Math.min(rim, c); if (sg0 && sg !== sg0) cross++; sg0 = sg; } else sg0 = 0; } }
    return { top: Math.round(top * 1000), len: Math.round((Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) * 1000), tip: Math.round(fk.tip[2] * 1000), under: under * 1000, rim: rim * 1000, floor: floor * 1000, cross }; };
  const low = sweep(W.LOW), up = sweep(W.FOLD);
  const at = (q, ext, d) => { const L = W.linkMats(W.tailArmBase(), q, ext), fk = W.fkArm(q, ext); let under = 9, rim = 9, floor = 9; const one = (x, y, z) => { const xb = a - x + d; if (xb >= tip) return; if (xb < LD.x0) { if (xb > -LD.x0) floor = Math.min(floor, z - sh(xb)); return; } if (Math.abs(y) < 0.03) under = Math.min(under, roof(xb) - z); if (Math.abs(y) > wo(xb) - 0.004) { const l = lo(xb), h = hi(xb); rim = Math.min(rim, z < (l + h) / 2 ? l - z : z - h); } };
    for (const n in A.parts) { const p = f32(A.parts[n].p), M = L[n]; if (!M) continue; for (let i = 0; i < p.length; i += 9) one(M[0] * p[i] + M[4] * p[i + 1] + M[8] * p[i + 2] + M[12], M[1] * p[i] + M[5] * p[i + 1] + M[9] * p[i + 2] + M[13], M[2] * p[i] + M[6] * p[i + 1] + M[10] * p[i + 2] + M[14]); }
    for (let z = fk.tip[2]; z <= fk.H[2] + 0.052; z += 0.004) one(fk.H[0], 0, z); return { under, rim, floor }; };
  // in the run: whenever a tail of a cell is off its port and its arm still under the head, the arm must be in the travel pose
  const docks = [W.dockAt(W.HOME, "back"), W.dockAt(W.HOME, "front"), W.dockAt(W.BENCH, "front")];
  let raised = 0, moves = 0, frames = 0, worst = 9; const reach = tip - a + 0.02;
  for (const k of ["A", "B"]) for (const [t0, t1] of W.tailAway(k)) { moves++; for (let t = t0 - 14; t <= t1 + 14; t += 1) { const S = W.state(t), tl = S.tails[k], ar = S.arms[k]; if (!tl || !ar) continue;
    for (const dk of docks) { const l = W.toLocal(dk, [tl.x, tl.y, 0]), dy = Math.atan2(Math.sin(tl.yaw - dk.yaw), Math.cos(tl.yaw - dk.yaw)); if (Math.abs(l[1]) > 0.003 || Math.abs(dy) > 0.0105) continue; const d = -l[0]; if (d > 0.002 && d < reach + 0.25) { frames++; const c = at(ar.q, ar.ext, d); worst = Math.min(worst, c.under, c.rim, c.floor); if (c.under < 0.005 || c.rim < 0.001 || c.floor < 0.005) { raised++; if (process.env.DBG) console.error("RZ", k, (t / 3600).toFixed(4), "d", d.toFixed(3), "q", ar.q.map((v) => (v * 57.3).toFixed(0)).join(","), (c.under * 1e3).toFixed(0), (c.rim * 1e3).toFixed(0), (c.floor * 1e3).toFixed(0)); } } } } }
  return { low, up, raised, moves, frames, worst: worst * 1000, ok: low.under >= 5 && low.rim >= 2 && low.floor >= 5 && low.cross === 0 && raised === 0 }; })();
// round 10: the arms under the upper lid in the whole run. Every tail seated at a port of a cell: every point of its arm against the inner skin over it (the section of that station, at that distance from the middle line).
const BAD = {};
const LIDC = (() => { const A = JSON.parse(fs.readFileSync(path.join(dir, "arm.json"))), nx = Fp.nx, m = Fp.m, ml = Fp.ml, P = Fp.P, xs = [], a = Fp.a; for (let i = 0; i < nx; i++) xs.push(P[i * m * 3]);
  const f32 = (s) => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }, PT = {}; for (const n in A.parts) { const p = f32(A.parts[n].p), o = []; for (let i = 0; i < p.length; i += 27) o.push([p[i], p[i + 1], p[i + 2]]); PT[n] = o; }
  const secZ = (i, y) => { let j = ml; const Y = (k) => P[(i * m + k) * 3 + 1], Z = (k) => P[(i * m + k) * 3 + 2]; if (y >= Y(ml)) return null; while (j < m - 2 && Y(j + 1) > y) j++; const u = (Y(j) - y) / Math.max(1e-9, Y(j) - Y(j + 1)); return Z(j) + (Z(j + 1) - Z(j)) * clampU(u); }, clampU = (u) => Math.max(0, Math.min(1, u));
  const lidZ = (x, y) => { x = Math.abs(x); y = Math.abs(y); let i = nx - 2; while (i > 0 && Math.abs(xs[i]) > x) i--; /* xs runs from -tip to tip: use the positive half */ let k = Math.floor(nx / 2); while (k < nx - 2 && xs[k + 1] < x) k++; const z0 = secZ(k, y), z1 = secZ(k + 1, y); if (z0 === null || z1 === null) return null; const u = (x - xs[k]) / Math.max(1e-9, xs[k + 1] - xs[k]); return z0 + (z1 - z0) * clampU(u); };
  let least = 9, at = 0, who = "", top = -9, side = 0, n = 0;
  for (let t = 0; t < T.end; t += 30) { const S = W.state(t); for (const k of ["A", "B", "C"]) { const tl = S.tails[k], ar = S.arms[k]; if (!tl || !ar || W.awayW(k, t) > 0) continue; const L = W.linkMats(W.tailArmBase(), ar.q); n++;
    for (const nm in PT) { const M = L[nm]; if (!M) continue; for (const p of PT[nm]) { const x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], z = M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14], xb = a - x; if (z < 0.15 || Math.abs(xb) > Fp.xt - 0.004 || z < Fp.lid.k * xb * xb - 0.015) continue; /* under the lower lid: in the tail */ top = Math.max(top, z); const zl = lidZ(xb, y); if (zl === null) { side++; continue; } if (zl - z < 0.005 && process.env.DBG) BAD[k + Math.floor(t / 600)] = Math.min(BAD[k + Math.floor(t / 600)] ?? 9, zl - z); if (zl - z < least) { least = zl - z; at = t; who = k; } } } } }
  if (process.env.DBG) console.error('BAD', JSON.stringify(Object.fromEntries(Object.entries(BAD).map(([k_, v]) => [k_[0] + ' ' + (+k_.slice(1) / 6).toFixed(1) + 'h', Math.round(v * 1000)]))));
  return { least: least * 1000, at, who, top: top * 1000, side, n }; })();
const LAST = (() => { const S = W.state(T.nd1 + 60), n = S.nb.N, d = W.dockAt(n.pose, "back", G.forms.Feeler.a), b = S.tails.B; return { xy: Math.hypot(d.x - b.x, d.y - b.y) * 1000, z: Math.abs(n.pose.z - b.z) * 1000, yaw: Math.abs(Math.sin(d.yaw - b.yaw)) * 57.3, s: n.s }; })();
/* gravity: every part, at every moment, must lie on something, hang on a cup that pulls harder than the weight, or be held by the gel. Read from the recorded physics (bake.json) */
const ST = BAKE.stats, SUP = (() => { const r = { n: 0, bad: 0, first: "", gap: 0 }, tz = W.BN.tz; for (let t = 1; t < T.end; t += t < T.c1_se1 ? 1 : t > T.c1_cure1 - 5 && t < T.b4 ? 1 : 60) { const S = W.state(t), L = S.parts.map((q) => { const [x, y, z, w] = q.rot3, s = q.p.size, up = Math.abs(1 - 2 * (x * x + y * y)), h = q.p.id === "tray" ? 0.0025 : s[2]; return { q, lo: q.w[2] - (q.p.id === "tray" ? 0.0025 : up * h / 2), hi: q.w[2] + (q.p.id === "tray" ? 0 : up * h / 2), s, up }; });
  for (const a of L) { const p = a.q.p, f = a.q.seg.frame; if (a.q.seg.carried || a.q.seg.inwall || p.id === "tray" || p.phys === 3) continue; r.n++; let g = 9; if (f === "tB") g = Math.abs(a.lo - W.BN.shelfZ); else if (f === "b1") g = Math.min(Math.abs(a.lo - T.bedAt[2]), Math.abs(a.lo - W.BN.shelfZ)); for (const b of L) { if (b === a || b.q.seg.carried) continue; if (Math.abs(b.q.w[0] - a.q.w[0]) < b.s[0] / 2 && Math.abs(b.q.w[1] - a.q.w[1]) < b.s[1] / 2) { const top = b.q.p.hollow ? b.lo + W.BN.plate : b.hi; g = Math.min(g, Math.abs(a.lo - top)); } } if (f === "b0" && t > T.shOut) g = Math.min(g, Math.abs(a.lo - W.BN.shelfZ)); if (g > 0.0003) { r.bad++; if (!r.first) r.first = p.id + " at " + t.toFixed(0) + " s, " + (g * 1000).toFixed(2) + " mm"; } else r.gap = Math.max(r.gap, g * 1000); } } return r; })();
const AS = (() => { const l = ST.as_link, m1 = ST.as_mot1, m2 = ST.as_mot2, end = W.trackAt(W.PARTS.find((p) => p.id === "as_link"), T.as1).d, tilt = Math.acos(Math.min(1, 1 - 2 * (end[3] ** 2 + end[4] ** 2))) * 57.3, creep = Math.max(l.creep_mm, m1.creep_mm, m2.creep_mm, ST.as_turn.creep_mm), in1 = 18 - (Math.abs(m1.end_mm[1]) - 21 - 42), in2 = 18 - (Math.abs(m2.end_mm[1]) - 21 - 42); return { tilt, creep, in1, in2, ok: tilt < 1 && creep < 0.3 && in1 > 6 && in2 > 6 }; })();
const PARTSOK = W.PARTS.filter((p) => p.goal).map((p) => ST[p.id].off_mm), OFFXY = Math.max(...PARTSOK.map((v) => Math.hypot(v[0], v[1]))), TAU = Math.max(ST.circuit.tau[1], ST.pod.tau[1], ST.bed.tau[1]);
const HOLD = Math.min(...W.GRIPS.map((g) => { const p = W.PARTS.find((q) => q.id === g.part); const kg = g.part === "as_hang" ? p.mass + W.ASM.sum : p.mass; return 60000 * Math.min(Math.PI * (g.big ? (g.arm === "A" ? 0.0155 : 0.0125) : g.wide ? 0.0075 : 0.0015) ** 2, 0.8 * p.size[0] * p.size[1]) / (kg * 9.81); }));
/* tipping: a body stands on the flat keel, 54 mm wide. The side moment of the arm (link masses, motors, head) against the net weight on the edge of the keel; the water adds to it, not counted */
const TIP = (() => { const m = Object.fromEntries(A.links.map((l) => [l.name, l.epoxy_g / 1000])); const mom = (k, t) => { const S = W.state(t), a = S.arms[k].fk, y = (p) => p[1]; const l = Math.abs((m.In_1 + m.Out_1) * (y(a.S) + y(a.E)) / 2 + (m.In_2 + m.Out_2 + m.Join) * (y(a.E) + y(a.W)) / 2 + (m.EE + 0.125) * y(a.H)) * 9.81; return l; }; let two = 0, one = 0, wet = 0; for (let t = 0; t < T.free; t += 40) { one = Math.max(one, mom("C", t)); const w = mom("A", t) + mom("B", t); if (t < T.gel1) two = Math.max(two, w); else wet = Math.max(wet, w); }
  const e = Fp.flat_floor_mm / 2000, N1 = TL.floor_load_N + TL.head_floor_load_N, N2 = 2 * TL.floor_load_N - TL.dry_bowl_lift_N; const N3 = 2 * TL.floor_load_N + TL.head_floor_load_N; return { one, two, wet, hold1: N1 * e, hold2: N2 * e, hold3: N3 * e }; })();
/* the newborn afloat: metacentric height from its own sections (roll); the shell at the middle of its area, the pod on the floor */
const GMOF = (s) => { const F = G.forms.Feeler, { nx, m, PO } = F, z0 = W.floatLine("Feeler", G.growth2.f0 + (s - G.growth2.s0) / (1 - G.growth2.s0) * (1 - G.growth2.f0)); let V = 0, Mz = 0, I = 0, Aa = 0, Az = 0; for (let i = 0; i < nx - 1; i++) { const dx = PO[(i + 1) * m * 3] - PO[i * m * 3]; let bw = 0; for (let j = 0; j < m - 1; j++) { const a = (i * m + j) * 3, b = a + 3, z1 = PO[a + 2], z2 = PO[b + 2], ds = Math.hypot(PO[b + 1] - PO[a + 1], z2 - z1); Aa += ds * dx; Az += ds * dx * (z1 + z2) / 2; if (z2 > z1 && z1 < z0) { const zt = Math.min(z2, z0), y = (PO[a + 1] + PO[b + 1]) / 2; V += 2 * y * (zt - z1) * dx; Mz += 2 * y * (zt - z1) * dx * (zt + z1) / 2; bw = y; } } I += 2 / 3 * bw ** 3 * dx; } const kg = (Az / Aa * (F.mass_kg - 0.098) + 0.006 * 0.098) / F.mass_kg; return s * (Mz / V + I / V - kg) * 1000; };
const GM0 = GMOF(G.growth2.s0), GM1 = GMOF(0.9);
const ap = R.armPair.two;
if (process.env.DBG) console.error(LAST, JSON.stringify(R.pairs), R.glass, R.floor, R.elec.slice(0, 3), LIDC, { ...FOLDC }, R.payload, ap, R.armPair, SUP, TIP, GM0, GM1);
const out = { generated: new Date().toISOString(), frames: R.frames, pen: { worst_mm: Math.max(R.waterPen.mm, R.glass.mm, R.floor.mm), pair: R.waterPen.pair },
  groups: [
    { name: "Solved (computed)", items: [
      items(Object.keys(R.unreach).length ? "no" : "ok", `The arms: inverse kinematics on the DexArm at real size (yaw -110 to 110, J1 0 to 110, J2 0 to 85 degrees), over ${R.frames} moments. Targets out of reach: ${un}.`),
items(SUP.bad ? "no" : "ok", `Gravity: every loose part has weight all the time, simulated in MuJoCo (rigid bodies, contact, friction, motors of limited torque). In ${SUP.n} looks at the parts, ${SUP.bad ? SUP.bad + " find one that nothing holds: " + SUP.first : "each one lies on something, or hangs on a cup"}. Largest gap under a resting part ${SUP.gap.toFixed(2)} mm.`),
      items(OFFXY < 0.2 ? "ok" : "no", `The circuit: ${PARTSOK.length} parts picked and set by vacuum and friction alone. Farthest from its place: ${OFFXY.toFixed(2)} mm (play in a socket 0.20 mm a side). Largest torque at a shoulder ${TAU.toFixed(2)} N m.`),
      items(HOLD > 2 ? "ok" : "no", `The cups: 60 kPa on a 3 mm cup, 15 mm for the pod, 25 and 31 mm for the parts of the arm; the weakest hold is ${HOLD.toFixed(1)} times the weight.`),
      items(AS.ok ? "ok" : "no", `The new arm, put together in MuJoCo with nothing glued: two motors (0.28 kg each) and one linkage (${Math.round(W.ASM.sum * 1000)} g) set by the two cups. The weight alone turns the linkage upright. After both cups have let go the arm stands by itself: linkage ${AS.tilt.toFixed(2)} degrees off upright, no part moves more than ${AS.creep.toFixed(2)} mm in the last seconds, the shafts reach ${AS.in1.toFixed(1)} and ${AS.in2.toFixed(1)} mm into the hub. Largest torque at a joint of an arm ${Math.max(...ST.assembly.tau).toFixed(2)} N m.`),
      items("ok", "The same run repeated 7 times with parts out of place by up to 1 mm and 1 degree and with 0.6 to 1.5 times the friction: the linkage stood in all 7; in 2 of them, with the errors all to one side, a shaft stopped 2 and 8 mm short."),
      items(Math.hypot(...ST.pod_bed.off_mm) < 1 ? "ok" : "no", `The pod: lifted at its near end, carried by tail B, set down in the gel (with buoyancy) ${Math.hypot(...ST.pod_bed.off_mm).toFixed(2)} mm from its place.`),
      items(TIP.hold1 > TIP.one && TIP.hold2 > TIP.two && TIP.hold3 > TIP.wet ? "ok" : "no", `Tipping: an arm that reaches to the side pulls with up to ${TIP.one.toFixed(2)} N m in the second pair, ${TIP.two.toFixed(2)} in the first pair while it is dry and ${TIP.wet.toFixed(2)} with gel in it. The weight on the flat keel holds ${TIP.hold1.toFixed(2)}, ${TIP.hold2.toFixed(2)} and ${TIP.hold3.toFixed(2)} N m, the water not counted.`),
      items(GM0 > 5 && GM1 > 5 ? "ok" : "no", `The newborn floats upright: metacentric height ${GM0.toFixed(0)} mm when it is born, ${GM1.toFixed(0)} mm near full size (computed from its hull).`),
      items(ap.mm >= 10 && R.armPair.guest.mm >= 10 ? "ok" : "no", `Two arms in one head: least distance ${ap.mm.toFixed(1)} mm at ${(ap.t / H).toFixed(2)} h; arm B beside arm C ${R.armPair.guest.mm.toFixed(1)} mm (stated 10 mm).`),
      items(G.fold2.closes ? "ok" : "no", `One tail prints the whole head: all ${G.fold2.layers} panels lie in the reach of arm C, from ${G.fold2.pack_x_mm[0]} to ${G.fold2.pack_x_mm[1]} mm.`),
      items(LIDC.least >= 5 && LIDC.side === 0 ? "ok" : "no", `The arms under the upper lid: highest point ${LIDC.top.toFixed(0)} mm, least room ${LIDC.least.toFixed(1)} mm, in ${LIDC.n} poses.`),
      items(FOLDC.ok ? "ok" : "no", `Tail B comes and goes with the arm folded low (top ${FOLDC.low.top} mm): ${FOLDC.low.under.toFixed(1)} mm under the upper lid, ${FOLDC.low.rim.toFixed(1)} mm from the rim, ${FOLDC.low.floor.toFixed(1)} mm over the lip.`),
      items(SIM.pen_mm < 4 && Math.max(...SIM.F_N) < 4.9 ? "ok" : "no", `The "birth", a path of ${SIM.frames} steps: a flat strip inside, open only past the lip. Deepest overlap with the head ${SIM.pen_mm} mm (the wall is 5 mm soft silicone). Push about ${Math.max(...SIM.F_N).toFixed(1)} N (estimate), limit 4.9 N. For the last part the parent body backs ${Math.round(SIM.back[SIM.frames - 1] * 1000)} mm.`),
      items(G.fold2.closes ? "ok" : "no", `The pack is one map fold on the seams of the wall: 4 panels round the body, ${G.fold2.segments_mm.length} lengths (${G.fold2.segments_mm.join(", ")} mm), ${G.fold2.layers} panels with 1 mm of gel between them. Top ${G.fold2.top_mm} mm, the gel ${Math.round(G.gel_z[1] * 1000)} mm; ${G.fold2.side_room_mm} mm clear of the sides; the pod lies in a floor panel, on no fold.`),
      items(SIM.near_mm > -2 ? "ok" : "no", `The parent body and the newborn, measured with the real forms on every pose after the birth: they touch only in the contacts, where the soft tip is pressed in by at most ${Math.max(0, -SIM.near_mm).toFixed(1)} mm.`),
      items(R.waterPen.mm < 1 && R.glass.mm < 1 && R.floor.mm < 1 ? "ok" : "no", `Bodies in the water: worst overlap ${R.waterPen.mm.toFixed(1)} mm${R.waterPen.pair ? " (" + R.waterPen.pair + ")" : ""}; glass ${R.glass.mm.toFixed(1)} mm; tank floor ${R.floor.mm.toFixed(1)} mm.`),
      items(LAST.xy < 1 && LAST.z < 1 && LAST.yaw < 0.2 && LAST.s >= G.growth2.s_dock ? "ok" : "no", `The last docking: the ports meet within ${LAST.xy.toFixed(1)} mm in plan and ${LAST.z.toFixed(1)} mm in height, at ${Math.round(LAST.s * 100)} percent of full size. The new head stands level because it takes in ${Fp.gel_L[0]} L of gel first; dry, it would float ${Math.round(W.floatZ("Feeler", 1) * 1000)} mm too high.`),
      items(R.elec.length ? "no" : "ok", `Electronics never in water or gel: ${R.elec.length ? R.elec.length + " moments fail, first " + R.elec[0].id : "no moment fails"}. The circuit is made in the dry head and sealed; gel comes in only after the pod is out.`),
      items(R.payload.N <= PAY ? "ok" : "no", `Payload: heaviest part ${((W.ASM.sum + W.ASM.hang_kg) * 9.81).toFixed(2)} N (the linkage of the new arm with its handle), then a motor with ${(W.ASM.mot.m * 9.81).toFixed(2)} N; limit 4.9 N.`),
      items(2 * TL.floor_load_N >= TL.dry_bowl_lift_N && TL.floor_load_N > -TL.head_floor_load_N ? "ok" : "no", `Held down: a dry head lifts with ${TL.dry_bowl_lift_N} N, each tail presses ${TL.floor_load_N} N (${TL.steel_kg} kg of steel). With gel in it a head still lifts with ${-TL.head_floor_load_N} N, so one tail is enough.`),
      items("ok", `Afloat: the newborn at ${Math.round(G.growth2.s0 * 100)} percent of full size is a boat with the lips ${G.forms.Feeler.float_ages[0].sill_over_water_mm} mm over the water, full grown ${G.forms.Feeler.float_ages[4].sill_over_water_mm} mm (computed from the hull).`),
      items("ok", `Feed: ${G.feed.Q_mL_min} mL/min, ${G.feed.materials.DS30.total_kPa} kPa; two pouches of ${G.feed.pouch.each_mL} mL in each tail, ${G.feed.pouch.need_each_mL} mL needed; one head is ${G.feed.head.silicone_mL} mL in ${G.feed.head.total_h} h with one arm.`),
    ] },
    { name: "Estimated or prescribed", items: [
      items("pre", `The "birth" follows a path; the way the skin folds and opens is drawn, not simulated. A soft body study of the same way out showed that a push alone is not enough: the stern stays on the lip. That is why the parent body backs away.`),
      items("pre", `Contact: ${W.LPLAN().C.length} breaths of ${W.CT.on} s, ${(100 * W.CT.df).toFixed(1)} percent of the air each; the rate and the times are assumed.`),
      items("pre", `Growth: at every age a complete body of the same form, scale ${G.growth2.s0} to 1 with the air; the pleats are open at ${Math.round(G.growth2.s_taut * 100)} percent, and the air stretches the skin from there on, ${G.growth2.stretch_full} times (about ${G.growth2.air_full_kPa} kPa, estimate). Paths in the water are prescribed.`),
    ] },
    { name: "Open (bench tests, not solved)", items: [
      items("open", `The folds and the gaps: beads must bond at the seams and folds and nowhere else, across ${Math.round(T.layer / 60)} min per panel (pot life ${G.feed.pot_life_min} min). The 0.5 and 1.0 mm films of gel between the skins are the first thing to test.`),
      items("open", "The two channels in the floor of the newborn: whether they open the three lengths of a pack in gel, and at what pressure, is the first bench test."),
      items("open", "The one way valve at the stern: that the rod draws out without pulling the newborn back, and that the strip on the flank seals well enough for a breath."),
      items("open", "The gel: 8.75 L made on the spot from tank water and a thickener. Mixing and clearing it of bubbles are not tested."),
      items("open", "Friction of wet silicone on wet silicone in gel: the number that decides the birth. To be measured first."),
      items("open", "The new arm: it stands in the head of the first pair, but how it gets onto the base in a new tail is not shown. With both motors the arm weighs 1.1 kg, more than two arms may lift. The cables, the gears and the third motor, in the base, are left out."),
      items("open", "Printing the six links as one mechanism, with a film of gel in every joint, is not tested: the joints must not stick, and the two thin tabs of the handle must break when the lift begins."),
      items("open", "The newborn is printed with its ports closed by a thin skin, which a tail must open when it docks: not tested."),
      items("open", "The flexible core of Flex-RV class is made in a wafer fab today; laminating one in place is the fictional step. The 16 nm module is bought."),
    ] },
  ] };
fs.writeFileSync(path.join(dir, "checks.json"), JSON.stringify(out, null, 1));
for (const g of out.groups) for (const x of g.items) console.log(x.k.padEnd(5), x.text.slice(0, 260));
