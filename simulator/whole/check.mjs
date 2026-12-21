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
function bodies(S) { const L = [];
  for (const c of W.CELLS) L.push({ n: "bowl " + c.id, o: obb(c.c[0], c.c[1], -Math.PI / 2, Fp.xt + 0.015, Fp.B + 0.015), cell: c.id });
  for (const k in S.tails) { const p = S.tails[k]; if (k === "N" && S.t < T.nextShell1 + 420) continue; /* inside bowl 2 until it leaves (the open move) */ const c = W.toWorld(p, [-(G.tail.length + 0.072) / 2, 0, 0]); L.push({ n: k === "P" ? "tail of P" : k === "N" ? "new tail" : "tail " + k, o: obb(c[0], c[1], p.yaw, (G.tail.length - 0.072) / 2, 0.155), k }); } /* the tail face leans back 14 degrees above the sill, as the hood of the port leans out: in plan the hood (56 mm plus the 15 mm wall) overhangs the face line; the plan rectangle of a tail starts 72 mm behind the docking plane */
  L.push({ n: "bowl of P", o: obb(S.P.x, S.P.y, S.P.yaw, Fp.xt + 0.015, Fp.B + 0.015), P: 1 });
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "pack" || n.mode === "exit") continue; const F = G.forms[n.form], hl = n.f < 0.389 ? 0.2205 : F.xt + 0.015, hw = n.f < 0.389 ? 0.095 : F.B + 0.015; L.push({ n: k + " " + n.form, o: obb(n.pose.x, n.pose.y, n.pose.yaw, hl, hw), nb: k, docked: n.docked }); }
  return L; }
const allowed = (a, b, S) => { // pairs that touch by design: a docked tail and its bowl; a newborn docked to a tail
  const nm = [a.n, b.n].sort().join("|");
  for (const c of W.CELLS) for (const k of ["A", "B", "C", "D", "E"]) { const tl = S.tails[k]; if (!tl) continue; const d = W.dockPose(c.id, "back"), f = W.dockPose(c.id, "front"); if ((Math.hypot(tl.x - d.x, tl.y - d.y) < 0.002 || Math.hypot(tl.x - f.x, tl.y - f.y) < 0.002) && nm === ["bowl " + c.id, "tail " + k].sort().join("|")) return true; }
  if (nm === ["bowl of P", "tail of P"].sort().join("|")) return true;
  if (nm === ["bowl 2", "new tail"].sort().join("|") && S.t < T.ntOut) return true; /* the new tail leaving bowl 2 over the sill: an open move, listed under Open */
  for (const x of [a, b]) if (x.nb && x.docked) { const y = x === a ? b : a; if ((x.docked === "F" && y.n === "tail F") || (x.docked === "N" && y.n === "new tail")) return true; }
  if ((a.P || b.P) && (a.n === "tail F" || b.n === "tail F")) return S.t > T.lessons.dockP[0] && S.t < T.lessons.dockP[1];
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
      /* a raft floats with its deck 10 mm over the water, under the hood of a port: against a bowl it meets the waterline outline (sill line plus the wall), not the hood */
      const raft = (x) => x.nb && S.nb[x.nb].f < 0.389, bw = (x) => x.n.startsWith("bowl"); if (raft(B[i]) && bw(B[j])) ob = Object.assign({}, ob, { h: [Fp.a + 0.015, ob.h[1]] }); if (raft(B[j]) && bw(B[i])) oa = Object.assign({}, oa, { h: [Fp.a + 0.015, oa.h[1]] });
      const p = obbPen(oa, ob); if (p > R.waterPen.mm / 1000) R.waterPen = { mm: p * 1000, pair: B[i].n + " and " + B[j].n, t }; } }
  for (const k in S.nb) { const n = S.nb[k]; if (n.mode === "free") { const keel = n.pose.z - 0.0145; const o = TK.zf - keel; if (o > R.floor.mm / 1000) R.floor = { mm: o * 1000, who: k, t }; } }
  // the raft on the sill: its underside follows the path, which is the surface of the hump and the sill (by construction); check the path against the floor function
  // electronics: never in water or gel unless sealed
  for (const q of S.parts) { const p = q.p; if (!p.elec || p.sealed) continue; const f = q.seg.frame, z = q.w[2] - p.size[2] / 2;
    let medium = null; if (f === "b2") medium = S.cells.c2.gel; else if (f === "b3") medium = S.cells.c3.gel; else if (f === "b1") medium = -1; else if (f[0] === "t" && f[1] !== "i") medium = -1; else if (f.startsWith("tip:")) { const tl = S.tails[f.slice(4)]; const loc = W.toLocal(tl, q.w); medium = loc[0] > 0 ? ({ A: -1, B: -1, C: S.cells.c2.gel, D: S.cells.c2.gel, E: S.cells.c3.gel }[f.slice(4)] ?? -1) : -1; }
    if (medium !== null && z < medium) R.elec.push({ id: p.id, t, depth_mm: (medium - z) * 1000 }); }
  for (const q of S.parts) if (q.seg.carried) { const N = q.p.mass * 9.81; if (N > R.payload.N) R.payload = { N, what: q.p.kind }; }
}
// buoyancy of the floating bodies (bowl.py float_state, whole_geom.json)
const buoy = Object.entries(G.forms).map(([k, f]) => `${k}: ${f.mass_kg} kg, draft ${f.draft_mm} mm, sills ${f.sill_freeboard_mm} mm over the water, trim ${f.trim_deg} degrees`);
const pairs = Object.entries(R.armPair).map(([k, v]) => `${k} ${v.mm.toFixed(1)} mm at ${(v.t / H).toFixed(2)} h`).join("; ");
const un = Object.entries(R.unreach).map(([k, v]) => `${k}: ${v.n} frames (first at ${(v.t / H).toFixed(2)} h, ${v.why})`).join("; ") || "none";
const open = W.ASM.filter((r) => r.open);
const items = (k, text) => ({ k, text });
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
      items("ok", "Buoyancy from displaced volume (bowl.py float_state): " + buoy.join("; ") + ". The raft at 18 percent floats with 30.1 mm draft and 8.1 N reserve. The parent body P keeps the gel and stands on the floor (head 11.2 N as on the Quilted page; tail " + G.tail.floor_load_N + " N: 8.27 kg less " + G.tail.buoyancy_kg + " kg of water displaced by the new hull, the Quilted tail displaced 6.7 kg). The fairing under each sill is one skin and floods: it displaces nothing."),
      items("ok", `Feed: ${G.feed.Q_mL_min} mL/min for a 1.5 mm bead at 17 mm/s; ${G.feed.residence_s} s in the mixer; ${G.feed.materials.DS30.total_kPa} kPa for Dragon Skin 30 (mixer K 6 and hoses ASSUMED). Each tail: two pouches of ${G.feed.pouch.each_mL} mL (need ${G.feed.pouch.need_each_mL} mL each for both jobs), one twin gear pump at ${G.feed.pump.rpm} rpm and ${G.feed.pump.torque_Nm} N m (displacement, efficiency and motor ASSUMED). Head ${G.feed.head_kg} kg: ${G.feed.head.silicone_mL} mL, ${G.feed.head.total_h} h with two arms. A plunger for the same volume would be ${G.feed.plunger_alternative.for_both_jobs.overall_length_mm} mm long: the tail is 442 mm.`),
    ] },
    { name: "Prescribed (from the design data, tested for overlap)", items: [
      items("pre", "The folded pack, the unfolding to the raft, the passage over the sill and the growth are prescribed from bowl_design.json: zones fill in order, a zone not yet filled lies limp on the filled part; the raft's underside follows the computed path over the sill (no bending stiffness), so it touches the hump and the sill and never passes into them."),
      items("pre", "The strokes of arm E (cup on the valve boss, then the stern) and the draw by tail B follow the push band of the study; the push curve shown is the study's (largest 3.75 N, payload 4.91 N). The bowl is 20 mm longer than in the study (431 mm, the artist's request), so the strokes start 10 mm further back."),
      items("pre", "The parent body and the newborns move on prescribed paths (a stadium, approaches to tail F, excursions); the overlap test above runs on those paths."),
    ] },
    { name: "Open (bench tests, not solved)", items: [
      items("open", `Assembly of the arm: ${open.length} of 12 steps have no cup that reaches the grip point (${open.map((r) => r.n + ": " + r.open).join("; ")}). They are drawn as straight moves and marked open. The tip of a DexArm stands at most about 166 mm high at the middle of the bowl; the elbow of a standing DexArm is near 280 mm.`),
      items("open", `Near the base the arm holds the tool tip at most about 62 mm high at the docking plane of the same tail; the sill is 105 mm. This page adds a drawer that slides out of the tail face over the sill, so the parts are taken 100 to 120 mm in front of the face; worst remaining crossing under the sill: ${R.sill.mm.toFixed(0)} mm (${R.sill.arm || "-"}).`),
      items("open", "The epoxy links gel 24 h at room temperature; EpoMemory then cures 5 h at 100 degrees, which cannot happen in the water. The silver traces are not laser soldered here (no laser in the tail)."),
      items("open", "The tail shell drawn over the standing arm and inflated, and the new tail leaving bowl 2 over the sill: no tested way; drawn as a ghost."),
      items("open", "The drafting help (90 percent at birth falling to 20 percent) is the dolphin number of Weihs 2004, used as a schedule, not computed for these bodies in 95.5 mm of water."),
      items("open", "The flexible core of Flex-RV class is made in a wafer fab (PragmatIC FlexLogIC) today; laminating one in place is the fictional step. The 16 nm module is bought."),
      items("open", "Bench tests of the bowl study still stand: the raft over a quilted sill, the limp walls through the port, two halves of one pack printed by two arms bonding at the seam, the leaning cuff on the magnets."),
    ] }] };
fs.writeFileSync(path.join(dir, "checks.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ pen: out.pen, unreach: R.unreach, armPair: R.armPair, glass: R.glass, floor: R.floor, elec: R.elec.slice(0, 3), payload: R.payload, press: R.press, sill: R.sill }, null, 1));
