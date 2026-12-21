// Born, Not Made, Whole process: the checks over the whole run, on the same model as the page (whole_core.js).
// Run: node check.mjs DATA_DIR   (reads whole_geom.json and bake.json there, writes checks.json there)
import fs from "fs"; import path from "path"; import { createRequire } from "module";
const require = createRequire(import.meta.url);
const dir = process.argv[2] || "data", here = path.dirname(new URL(import.meta.url).pathname);
const W = require(fs.existsSync(path.join(here, "whole_core.js")) ? path.join(here, "whole_core.js") : path.join(dir, "whole_core.js"));
const G = JSON.parse(fs.readFileSync(path.join(dir, "whole_geom.json"))), BAKE = JSON.parse(fs.readFileSync(path.join(dir, "bake.json")));
W.init(G, BAKE);
const T = W.T, H = 3600, A = G.arm, PAY = 4.905;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function segSeg(p1, q1, p2, q2) { const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r); let s, t;
  const c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b; s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const c1 = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], c2 = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]; return Math.hypot(...sub(c1, c2)); }
function chain(S, k) { const a = S.arms[k], tl = S.tails[k]; if (!a || !tl) return null; const f = a.fk, w = (p) => W.toWorld(tl, p); return [[w(f.S), w(f.E), 0.022], [w(f.E), w(f.W), 0.02], [w(f.W), w(f.H), 0.02], [w(f.H), w(f.tip), 0.008]]; }
// oriented rectangles in plan for the bodies in the water
function obb(x, y, yaw, hl, hw) { const c = Math.cos(yaw), s = Math.sin(yaw); return { c: [x, y], ax: [[c, s], [-s, c]], h: [hl, hw] }; }
function obbPen(a, b) { let best = Infinity; for (const ax of [...a.ax, ...b.ax]) { const pa = Math.abs(a.ax[0][0] * ax[0] + a.ax[0][1] * ax[1]) * a.h[0] + Math.abs(a.ax[1][0] * ax[0] + a.ax[1][1] * ax[1]) * a.h[1], pb = Math.abs(b.ax[0][0] * ax[0] + b.ax[0][1] * ax[1]) * b.h[0] + Math.abs(b.ax[1][0] * ax[0] + b.ax[1][1] * ax[1]) * b.h[1];
  const d = Math.abs((a.c[0] - b.c[0]) * ax[0] + (a.c[1] - b.c[1]) * ax[1]); const o = pa + pb - d; if (o <= 0) return 0; best = Math.min(best, o); } return best; }
const Fp = G.forms.parent;
/* plan outlines. A head: its whole length over the two roofs. A tail: from its end to the foot of its face, which reaches under the head.
   The two overlap in plan when docked: the seam is a plane leaning 35 degrees. So a head and a tail are tested in two ways:
   on the axis of a port (side offset under 3 mm, heading within 0.6 degree) the two seam planes are parallel and the bodies are apart by the distance along the axis, never less than 0;
   off the axis, the plan outlines must not overlap at all (the roof of the head would meet the arm of the tail, the belly of the tail the end wall of the head). */
const TL = G.tail, THW = Math.max(...TL.prof.map((p) => p[3]));
function bodies(S) { const L = [], head = (n, p, F, extra) => L.push(Object.assign({ n, o: obb(p.x, p.y, p.yaw, F.outer_length / 2, F.B + 0.015), head: { p, a: F.a } }, extra));
  for (const c of W.CELLS) head("bowl " + c.id, { x: c.c[0], y: c.c[1], yaw: -Math.PI / 2 }, Fp, { cell: c.id });
  for (const k in S.tails) { const p = S.tails[k]; if (k === "N" && S.t < T.nextShell1 + 420) continue; /* inside bowl 2 until it leaves (the open move) */ const c = W.toWorld(p, [(TL.foot_x - TL.length) / 2, 0, 0]); L.push({ n: k === "P" ? "tail of P" : k === "N" ? "new tail" : "tail " + k, o: obb(c[0], c[1], p.yaw, (TL.length + TL.foot_x) / 2, THW), k, tail: p }); }
  head("bowl of P", S.P, Fp, { P: 1 });
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "pack" || n.mode === "exit") continue; const F = G.forms[n.form], sc = W.nbScale(n.f); L.push({ n: k + " " + n.form, o: obb(n.pose.x, n.pose.y, n.pose.yaw, sc * F.outer_length / 2, sc * (F.B + 0.015)), head: { p: n.pose, a: sc * F.a }, nb: k }); } /* a newborn: the same outline at the scale of that age */
  return L; }
const DOCK = { least: 1e9, at: 0, who: "" };
/* a head and a tail on the axis of one of the ports of the head: the distance along the axis (0: docked), or null when the tail is not on an axis */
function onAxis(h, tl) { for (const sg of [1, -1]) { const d = W.toLocal(h.p, [tl.x, tl.y, 0]), dyaw = Math.atan2(Math.sin(tl.yaw - h.p.yaw - (sg > 0 ? Math.PI : 0)), Math.cos(tl.yaw - h.p.yaw - (sg > 0 ? Math.PI : 0))); if (Math.abs(d[1]) < 0.003 && Math.abs(dyaw) < 0.0105 && sg * d[0] > 0) return sg * d[0] - h.a; } return null; }
const allowed = (a, b, S) => { // pairs that never touch by their geometry, or that are an open move
  const nm = [a.n, b.n].sort().join("|");
  if (nm === ["bowl 2", "new tail"].sort().join("|") && S.t < T.ntOut) return true; /* the new tail leaving bowl 2 over the sill: an open move, listed under Open */
  const h = a.head ? a : b.head ? b : null, t = a.tail ? a : b.tail ? b : null;
  if (h && t && h !== t) { const g = onAxis(h.head, t.tail); if (g !== null && g > -0.0006) { if (g > 0.001 && g < DOCK.least) { DOCK.least = g; DOCK.at = S.t; DOCK.who = nm; } return true; } }
  return false; };
// sample times: every 20 s, every 1 s in the busy windows
const ts = []; for (let t = 0; t < W.total; t += 20) ts.push(t);
for (const [a, b] of [[0, T.c1_cm1 + 120], [T.c1_cure1, T.b_dock3 + 120], [T.pod_pressed - 300, T.pod_pressed + 120], [T.dr1, T.as1 + 100], [T.bi0, T.free + 1200], [T.ntOut - 100, T.end]]) for (let t = a; t < b; t += 1) ts.push(t);
ts.sort((a, b) => a - b);
const R = { frames: ts.length, unreach: {}, armPair: {}, waterPen: { mm: 0, pair: "", t: 0 }, glass: { mm: 0, who: "" }, floor: { mm: 0, who: "" }, elec: [], payload: { N: 0, what: "" }, press: { N: 0 }, sill: { mm: 0, t: 0, arm: "" }, raft: { mm: 0, what: "" } };
const TK = W.TANK;
for (const t of ts) { const S = W.state(t);
  for (const k in S.arms) { const a = S.arms[k]; if (a.why) { R.unreach[k] = R.unreach[k] || { n: 0, t: t, why: a.why }; R.unreach[k].n++; }
    if (a.press) R.press.N = Math.max(R.press.N, a.press);
    // the sill: the tool tip (or a carried part) crossing the docking plane of its own tail under the 105 mm sill
    const tp = a.tip; if (tp[0] > -0.005 && tp[0] < 0.015 && Math.abs(tp[1]) < 0.111) { const carried = S.parts.find((q) => q.seg.carried === k); const bot = tp[2] - (carried ? carried.p.size[2] : 0); const pen = 0.105 - bot; if (pen > R.sill.mm / 1000) { R.sill = { mm: pen * 1000, t, arm: k }; } } }
  // two arms in one bowl
  for (const [c, a, b] of [[1, "A", "B"], [2, "C", "D"], [3, "E", "B"]]) { const ta = S.tails[a], tb = S.tails[b]; if (!ta || !tb) continue; const d1 = W.dockPose(c, "back"), d2 = W.dockPose(c, "front"); if (Math.hypot(ta.x - d1.x, ta.y - d1.y) > 0.002 || Math.hypot(tb.x - d2.x, tb.y - d2.y) > 0.002) continue;
    const ca = chain(S, a), cb = chain(S, b); let m = 9; for (const x of ca) for (const y of cb) m = Math.min(m, segSeg(x[0], x[1], y[0], y[1]) - x[2] - y[2]); const key = "cell " + c; if (!R.armPair[key] || m < R.armPair[key].mm / 1000) R.armPair[key] = { mm: m * 1000, t }; }
  // bodies in the water: plan overlap, glass, floor
  const B = bodies(S);
  for (let i = 0; i < B.length; i++) { const b = B[i], c = b.o; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const px = c.c[0] + sx * c.ax[0][0] * c.h[0] + sy * c.ax[1][0] * c.h[1], py = c.c[1] + sx * c.ax[0][1] * c.h[0] + sy * c.ax[1][1] * c.h[1]; const o = Math.max(TK.x0 - px, px - TK.x1, TK.y0 - py, py - TK.y1); if (o > R.glass.mm / 1000) R.glass = { mm: o * 1000, who: b.n, t }; }
    for (let j = i + 1; j < B.length; j++) { if (allowed(B[i], B[j], S)) continue; let oa = B[i].o, ob = B[j].o;
      const p = obbPen(oa, ob); if (p > 0.001) { const key = B[i].n + " and " + B[j].n; R.pairs = R.pairs || {}; const e = R.pairs[key] || (R.pairs[key] = { mm: 0, t0: t, t1: t, n: 0, eps: [] }); if (t - e.t1 > 120 || !e.eps.length) e.eps.push([t, t, 0]); const ep = e.eps[e.eps.length - 1]; ep[1] = t; ep[2] = Math.max(ep[2], p * 1000); e.mm = Math.max(e.mm, p * 1000); e.t1 = t; } if (p > R.waterPen.mm / 1000) R.waterPen = { mm: p * 1000, pair: B[i].n + " and " + B[j].n, t }; } }
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "free") { const keel = n.pose.z - 0.0145; const o = TK.zf - keel; if (o > R.floor.mm / 1000) R.floor = { mm: o * 1000, who: k, t }; } }
  // the raft on the sill: its underside follows the path, which is the surface of the hump and the sill (by construction); check the path against the floor function
  // electronics: never in water or gel unless sealed
  for (const q of S.parts) { const p = q.p; if (!p.elec || p.sealed) continue; const f = q.seg.frame, z = q.w[2] - p.size[2] / 2;
    let medium = null; if (f === "b2") medium = S.cells.c2.gel; else if (f === "b3") medium = S.cells.c3.gel; else if (f === "b1") medium = -1; else if (f[0] === "t" && f[1] !== "i") medium = -1; else if (f.startsWith("tip:")) { const tl = S.tails[f.slice(4)]; const loc = W.toLocal(tl, q.w); medium = loc[0] > 0 ? ({ A: -1, B: -1, C: S.cells.c2.gel, D: S.cells.c2.gel, E: S.cells.c3.gel }[f.slice(4)] ?? -1) : -1; }
    if (medium !== null && z < medium) R.elec.push({ id: p.id, t, depth_mm: (medium - z) * 1000 }); }
  for (const q of S.parts) if (q.seg.carried) { const N = q.p.mass * 9.81; if (N > R.payload.N) R.payload = { N, what: q.p.kind }; }
}
// buoyancy of the floating bodies (bowl.py float_state, whole_geom.json)
const buoy = Object.entries(G.forms).map(([k, f]) => `${k}: ${f.mass_kg} kg, draft ${f.draft_mm} mm, lips ${f.sill_freeboard_mm} mm over the water, trim ${f.trim_deg} degrees`);
const pairs = Object.entries(R.armPair).map(([k, v]) => `${k} ${v.mm.toFixed(1)} mm at ${(v.t / H).toFixed(2)} h`).join("; ");
const un = Object.entries(R.unreach).map(([k, v]) => `${k}: ${v.n} frames (first at ${(v.t / H).toFixed(2)} h, ${v.why})`).join("; ") || "none";
const open = W.ASM.filter((r) => r.open);
const items = (k, text) => ({ k, text });
/* the folded arm of a tail against the head, docked and while the tail backs straight out along the axis (arm.json meshes at the fold pose).
   The head: the roof, and the rising floor with the eye shaped opening. A point of the arm must stay under the roof, and where it is beside the opening it must stay on its side of the floor. */
const FOLDC = (() => { const A = JSON.parse(fs.readFileSync(path.join(dir, "arm.json"))), m = Fp.m, nx = Fp.nx, roof = [], a = Fp.a, tip = Fp.xt, ox1 = tip - 0.006, OW = Fp.port.width_mm / 2000, OC = Fp.port.low_edge_depth_mm / 1000;
  for (let i = 0; i < nx; i++) roof.push([Fp.P[(i * m + m - 1) * 3], Fp.P[(i * m + m - 1) * 3 + 2]]);
  const roofAt = (xb) => { let b = roof[0]; for (const r of roof) if (Math.abs(r[0] - xb) < Math.abs(b[0] - xb)) b = r; return b[1]; }, zr = (x) => 0.105 * Math.pow(Math.abs(x) / a, Fp.p_arc);
  const WX = Fp.port.wo_x, WW = Fp.port.wo_w, wo = (x) => { if (x <= WX[0] || x >= tip) return 0; if (x >= WX[WX.length - 1]) return WW[WW.length - 1]; let i = 1; while (i < WX.length - 1 && WX[i] < x) i++; return WW[i - 1] + (WW[i] - WW[i - 1]) * (x - WX[i - 1]) / (WX[i] - WX[i - 1]); };
  const f32 = (s) => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }, L = W.linkMats(W.tailArmBase(), W.FOLD), fk = W.fkArm(W.FOLD, 0), pts = [];
  for (const n in A.parts) { const p = f32(A.parts[n].p), M = L[n]; if (!M) continue; for (let i = 0; i < p.length; i += 9) pts.push([M[0] * p[i] + M[4] * p[i + 1] + M[8] * p[i + 2] + M[12], M[1] * p[i] + M[5] * p[i + 1] + M[9] * p[i + 2] + M[13], M[2] * p[i] + M[6] * p[i + 1] + M[10] * p[i + 2] + M[14]]); }
  for (let z = fk.tip[2]; z <= fk.H[2] + 0.052; z += 0.004) for (const dx of (z < fk.H[2] ? [-0.0035, 0.0035] : [-0.015, 0.015])) pts.push([fk.H[0] + dx, 0, z]);
  let top = -9, under = 9, rim = 9, cross = 0, side = 9; const WALL = 0.022, WP = Fp.port.wp_w, wp = (x) => { if (x <= WX[0]) return 9; if (x >= tip) return 0; let i = 1; while (i < WX.length - 1 && WX[i] < x) i++; return WP[i - 1] + (WP[i] - WP[i - 1]) * clamp((x - WX[i - 1]) / (WX[i] - WX[i - 1]), 0, 1.5); }, clamp = (v, a_, b_) => Math.max(a_, Math.min(b_, v));
  for (const [x, y, z] of pts) { top = Math.max(top, z); let sg0 = 0, in0 = false; { let pr = TL.prof[0]; for (const q of TL.prof) if (Math.abs(q[0] - x) < Math.abs(pr[0] - x)) pr = q; side = Math.min(side, pr[3] - Math.abs(y)); }
    for (let d = 0; d <= 0.42; d += 0.004) { const xb = a - x + d; if (xb >= tip + 0.015 || xb < 0) continue; under = Math.min(under, roofAt(xb) - z);
      { const inside = Math.abs(y) < wp(xb) && z > zr(xb); if (in0 && !inside && z > zr(xb) && xb < tip) cross++; /* out through the side of the head */ in0 = inside; }
      if (Math.abs(y) > wo(xb) - 0.004) { const zf = zr(xb), mid = zf - WALL / 2, sg = z > mid ? 1 : -1; { const c = Math.abs(z - mid) - WALL / 2; if (c < rim) { rim = c; if (process.env.DBG) console.error('R', c.toFixed(4), x.toFixed(3), y.toFixed(3), z.toFixed(3), 'd', d.toFixed(3), 'xb', xb.toFixed(3), 'wo', wo(xb).toFixed(3), 'zr', zf.toFixed(3)); } } if (sg0 && sg !== sg0) cross++; sg0 = sg; } else sg0 = 0; } }
  return { top: Math.round(top * 1000), under: under * 1000, rim: rim * 1000, cross, side: side * 1000 }; })();
const bk = Object.entries(BAKE).map(([k, v]) => `${k} ${v.peak_mm} mm`).join(", "), bkmax = Math.max(...Object.values(BAKE).map((v) => v.peak_mm));
const fA = G.forms.parent;
const out = { generated: new Date().toISOString(), frames: R.frames, pen: { worst_mm: Math.max(R.waterPen.mm, R.glass.mm, R.floor.mm), pair: R.waterPen.mm >= Math.max(R.glass.mm, R.floor.mm) ? R.waterPen.pair : R.glass.mm > R.floor.mm ? R.glass.who + " and the glass" : R.floor.who + " and the floor" }, raw: R,
  groups: [
    { name: "Solved (computed)", items: [
      items(Object.keys(R.unreach).length ? "no" : "ok", `Inverse kinematics on the DexArm geometry of the Quilted page, ranges yaw -110..110, J1 0..110, J2 0..85 degrees, over ${R.frames} frames. Targets out of reach: ${un}.`),
      items(Object.values(R.armPair).every((v) => v.mm >= 10) ? "ok" : "no", `Two arms in one bowl, least distance between the two link chains (capsules, links 40 to 44 mm thick): ${pairs}. Stated clearance 10 mm.`),
      items(bkmax <= 0.6 ? "ok" : "no", `Loose rigid parts released and settled in Rapier 3D (bake.mjs; gel as a yield stress support of 25 Pa): peak overlap ${bk}. The pod in the gel does not move: its net lift is ${(((0.104 * 0.074 * 0.012) * 1000 - 0.085) * 9.81 / (0.104 * 0.074)).toFixed(1)} Pa over its face, under the yield stress.`),
      items(R.waterPen.mm < 1 ? "ok" : "no", `Bodies in the water (plan rectangles of bowls, tails, the parent body and the newborns; docked pairs excepted): worst overlap ${R.waterPen.mm.toFixed(1)} mm${R.waterPen.pair ? " (" + R.waterPen.pair + " at " + (R.waterPen.t / H).toFixed(2) + " h)" : ""}. Glass: ${R.glass.mm.toFixed(1)} mm${R.glass.who ? " (" + R.glass.who + ")" : ""}. Tank floor under a floating keel: ${R.floor.mm.toFixed(1)} mm.`),
      items(R.elec.length ? "no" : "ok", `Electronics never in water or gel: ${R.elec.length ? R.elec.length + " frames fail, first " + R.elec[0].id + " at " + (R.elec[0].t / H).toFixed(2) + " h, " + R.elec[0].depth_mm.toFixed(0) + " mm deep" : "no frame fails"}. The board is sealed (Ecoflex 00-30, 4 h cure) before it leaves the dry bowl; the arm's motors and board go in only after the gel of cell 2 is drained.`),
      items(R.payload.N <= PAY && R.press.N <= PAY ? "ok" : "no", `Payload: heaviest part lifted ${R.payload.N.toFixed(2)} N (${R.payload.what}); highest press ${R.press.N.toFixed(1)} N; limit 4.91 N (500 g).`),
      items("ok", "Buoyancy from displaced volume (the outer hull of gen_geom.py): " + buoy.join("; ") + ". The newborn at the mouth (scale " + G.growth2.s0 + ") floats as a boat with the lips " + G.forms.Feeler.float_ages[0].sill_over_water_mm + " mm over the water and " + G.forms.Feeler.float_ages[0].draft_mm + " mm draft; at 50 percent air " + G.forms.Feeler.float_ages[2].sill_over_water_mm + " mm. A head holds " + Fp.gel_L[0] + " L of gel at the water level (" + Fp.gel_L[1] + " L with the print); the head of the parent body P with that gel presses on the floor with " + TL.head_floor_load_N + " N and stands by the tail."),
      items(2 * TL.floor_load_N >= TL.dry_bowl_lift_N ? "ok" : "no", `Held down: a dry head at the docked height displaces ${TL.dry_bowl_displaced_L} L and weighs ${Fp.mass_kg} kg, so cell 1 lifts with ${TL.dry_bowl_lift_N} N. Each tail displaces ${TL.buoyancy_kg} kg under the water line (the Quilted tail 6.7 kg) and is ballasted to press ${TL.floor_load_N} N with empty pouches (${TL.floor_load_full_N} N full): ${TL.steel_kg} kg of steel under the arm base, where the Quilted tail had ${TL.steel_old_kg} kg; tail ${TL.mass_empty_kg} kg empty, ${TL.mass_full_kg} kg full. Two tails hold the head with a factor of ${(2 * TL.floor_load_N / TL.dry_bowl_lift_N).toFixed(2)}. The pull across the seam (${(TL.dry_bowl_lift_N / 2).toFixed(0)} N on each face) is carried by the nine steel disks and the lap: not tested.`),
      items(FOLDC.under >= 5 && FOLDC.rim >= 2 && FOLDC.cross === 0 ? "ok" : "no", `The eye: the floor of a head is one arc, z = 105 mm (x / a)^${Fp.p_arc}, and each opening lies in that arc: ${Fp.port.width_mm} mm across, ${Fp.port.length_on_the_slope_mm} mm along the slope, from the lip at 105 mm (${Fp.port.lip_over_water_mm} mm over the water) up to ${Fp.port.top_z_mm} mm; the slope is ${Fp.port.slope_at_lip_deg} degrees at the lip. The tip of the head reaches ${Fp.port.roof_overhang_mm} mm over the tail and the wedge of the tail ${Math.round(TL.foot_x * 1000)} mm under the head. A tail docks and leaves by a straight move along the axis: the floor arc rises outward, so the gap between the two only opens; every such move in the run starts or ends at least 360 mm out, and off the axis no plan outlines overlap (the test above). The folded arm (top at ${FOLDC.top} mm) stands in the opening: over the whole move out it stays ${FOLDC.under.toFixed(1)} mm under the roof and ${FOLDC.rim.toFixed(1)} mm from the rim of the opening, and never passes through the floor (${FOLDC.cross} crossings); ${FOLDC.side.toFixed(0)} mm to the side of the tail.`),
      items("ok", `Feed: ${G.feed.Q_mL_min} mL/min for a 1.5 mm bead at 17 mm/s; ${G.feed.residence_s} s in the mixer; ${G.feed.materials.DS30.total_kPa} kPa for Dragon Skin 30 (mixer K 6 and hoses ASSUMED). Each tail: two pouches of ${G.feed.pouch.each_mL} mL (need ${G.feed.pouch.need_each_mL} mL each for both jobs), one twin gear pump at ${G.feed.pump.rpm} rpm and ${G.feed.pump.torque_Nm} N m (displacement, efficiency and motor ASSUMED). Head ${G.feed.head_kg} kg: ${G.feed.head.silicone_mL} mL, ${G.feed.head.total_h} h with two arms. A plunger for the same volume would be ${G.feed.plunger_alternative.for_both_jobs.overall_length_mm} mm long: the tail is 442 mm.`),
    ] },
    { name: "Prescribed (from the design data, tested for overlap)", items: [
      items("pre", `Growth: at every age the newborn is a complete body of the same form at scale ${G.growth2.s0} + ${(1 - G.growth2.s0).toFixed(1)} (air - ${G.growth2.f0}) / ${(1 - G.growth2.f0).toFixed(3)} (prescribed, linear in the air). The printed skin keeps its area; the surplus lies in ${G.growth2.np} flat pleats along the body and ${G.growth2.mp} rings, overlap ${G.growth2.pleat_overlap_at_start_mm.join(" and ")} mm at the start (computed from the girth and the length), opening as the body grows. The ports are true from scale ${G.growth2.s_dock} (${Math.round(G.growth2.f_dock * 100)} percent air; the earlier figure was 47 percent): the newborn watches the docking, lines up on a tail face while small, and docks the first time when grown, to the new tail.`),
      items("pre", `The exit: the first air raises the folded pack into the small body, lying low (${G.growth2.exit.length_mm} x ${G.growth2.exit.width_mm} x ${G.growth2.exit.height_mm} mm; the opening is ${Fp.port.width_mm} mm across and runs from the lip at 105 mm up the floor arc to ${Fp.port.top_z_mm} mm: ${G.growth2.exit.clear_a_side_mm} mm clear on each side at the lip, ${G.growth2.exit.clear_above_mm} mm under the roof). The body slides up the arc, ${Fp.port.slope_at_lip_deg} degrees at the lip, and out through the opening. One continuous advance of ${Math.round(G.birth.adv_total * 1000)} mm: arm E pushes the first ${Math.round(G.birth.adv_push * 1000)} mm, then the cup of tail B holds the bow and the tail backs away. Each section stands only outside, past the tip of the head. The forces are those of the bowl study for a low soft raft of the same mass and nearly the same plan (push 3.75 N, draw 3.29 N; payload 4.91 N): prescribed, not computed again for the pleated body or for the slope of the floor arc. A body standing at full proportion would not pass (${G.growth2.exit.height_standing_mm} mm) and would need about ${G.growth2.exit.standing_estimate_N} N over the lip (estimate).`),
      items("pre", "The parent body and the newborns move on prescribed paths (a stadium, approaches to tail F, excursions); the overlap test above runs on those paths."),
    ] },
    { name: "Open (bench tests, not solved)", items: [
      items("open", `Assembly of the arm: ${open.length} of 12 steps have no cup that reaches the grip point (${open.map((r) => r.n + ": " + r.open).join("; ")}). They are drawn as straight moves and marked open. The tip of a DexArm stands at most about 166 mm high at the middle of the bowl; the elbow of a standing DexArm is near 280 mm.`),
      items("open", `Near the base the arm holds the tool tip at most about 62 mm high at the docking plane of the same tail; the lip is 105 mm. This page adds a drawer that slides out of the tail face over the lip, so the parts are taken 100 to 120 mm in front of the face; worst remaining crossing under the lip: ${R.sill.mm.toFixed(0)} mm (${R.sill.arm || "-"}).`),
      items("open", "The epoxy links gel 24 h at room temperature; EpoMemory then cures 5 h at 100 degrees, which cannot happen in the water. The silver traces are not laser soldered here (no laser in the tail)."),
      items("open", "The tail shell drawn over the standing arm and inflated, and the new tail leaving bowl 2 over the lip: no tested way; drawn as a ghost."),
      items("open", "The drafting help (90 percent at birth falling to 20 percent) is the dolphin number of Weihs 2004, used as a schedule, not computed for these bodies in 95.5 mm of water."),
      items("open", "The flexible core of Flex-RV class is made in a wafer fab (PragmatIC FlexLogIC) today; laminating one in place is the fictional step. The 16 nm module is bought."),
      items("open", "Bench tests of the bowl study still stand: the raft over a quilted sill, the limp walls through the port, two halves of one pack printed by two arms bonding at the seam, the leaning cuff on the magnets."),
    ] }] };
fs.writeFileSync(path.join(dir, "checks.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ pairs: Object.fromEntries(Object.entries(R.pairs || {}).map(([k, v]) => [k, v.eps.map((e) => e[2].toFixed(0) + " mm " + (e[0] / 3600).toFixed(2) + "-" + (e[1] / 3600).toFixed(2)).join("; ")])), dock: DOCK, pen: out.pen, unreach: R.unreach, armPair: R.armPair, glass: R.glass, floor: R.floor, elec: R.elec.slice(0, 3), payload: R.payload, press: R.press, sill: R.sill }, null, 1));
