#!/usr/bin/env python3
"""Builds simulator/printarm/index.html as a fork of simulator/transparent/index.html (the Original form).

A fiction: the parent prints a whole new arm, part for part, in its own gel, from the CAD of its own DexArm.
Everything is printed except the three motors, which the head takes from the pick pocket and sets into the
half printed parts. Each finished part leaves through the mouth and sinks to the floor of the tank; at the end
the parts come together and the new arm moves on its three motors.
The body, the white tail, the clear arm, the one head, the tank and the console are those of the Original form.
Run it again after the Original form changes:  python3 fork.py
"""
import pathlib, sys
here = pathlib.Path(__file__).parent
s = (here.parent / "transparent" / "index.html").read_text()

def R(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit(f"fork.py: expected {n} of {a[:80]!r}, found {c}")
    s = s.replace(a, b)

# ---- the document head and header
R('<title>Printing Simulator, original form, transparent arm, one head</title>', '<title>Print robotic arm, a fiction</title>')
R('<span class="file">Printing simulator, transparent arm, one head</span>', '<span class="file">Print robotic arm</span>')
R('Born, Not Made · the original form of the body, the arm drawn clear on its own CAD, and one air driven head in place of the tool change</span>',
  'Born, Not Made · a fiction: the parent prints a new arm, everything but the three motors</span>')
R('    <a class="home s2" href="../simple/">Simple version</a>\n', '    <a class="home s2" href="../transparent/">Original form</a>\n')

# ---- cameras, panels, editor
R('<button class="btn" data-cam="print">Print</button>', '<button class="btn" data-cam="print">Print</button><button class="btn" data-cam="paprint">Close</button><button class="btn" data-cam="pafloor">New arm</button>')
R('''        <button role="tab" aria-selected="false" data-tab="birth">Birth</button>
        <button role="tab" aria-selected="false" data-tab="masses">Masses</button>
        <button role="tab" aria-selected="false" data-tab="kit">Kit</button>
        <button role="tab" aria-selected="false" data-tab="growth">Growth</button>''',
  '''        <button role="tab" aria-selected="false" data-tab="parts">Parts</button>''')
R('<span id="gcName">simple_print.gcode</span>', '<span id="gcName">print_arm.plan</span>')
R('const CAMS = {\n', 'const CAMS = {\n  pafloor: () => ({ p: [PA.nb[0] - 0.12, -1.0, 0.46], t: [PA.nb[0], 0, 0.13] }),\n  paprint: () => ({ p: [0.3, -0.42, 0.34], t: [0.15, 0, 0.05] }),\n')

# ---- hooks
R('function applyState(S, now) {', 'function applyState0(S, now) {')
R('function autoCam(S) {', 'function autoCam0(S) {')
R('function renderReadouts(S) {', 'function renderReadouts0(S) {')
R('function renderCode(S) {', 'function renderCode0(S) {')
R('function renderProps() {', 'function renderProps0() {')
R('function renderDoc() {', 'function renderDoc() { return; }\nfunction renderDoc0() {')
R('buildBaby(); buildGallery();', 'buildBaby(); paBuild(); buildGallery();')

# ---- the document below the console
a = s.index('<section class="doc" id="how">'); b = s.index('</section>', a) + len('</section>')
s = s[:a] + '''<section class="doc" id="how">
  <h2>Print robotic arm</h2>
  <p>A fiction, told with the real parts. The parent body of the Original form prints a whole new arm in its own gel: the base, the turntable, the upper arm, the elbow, the forearm, the two parallel links and the wrist plate, each from the CAD of the parent's own Rotrics DexArm, at full size. Only the three motors are not printed. The one head takes them from the pick pocket in front of the arm and sets them into the half printed parts, and the print closes over them.</p>
  <p>This cannot be built. A printed link would not carry the arm's load, the bearings, the screws, the wires and the chips on the board are drawn as if printed, the base is too large for the gel tub and is printed in two halves, how a finished part leaves through the mouth is not designed, and the assembly at the end is drawn, not simulated. It is here for the logic: a machine that can print every part of its own arm except its motors, so the motors become the one thing it has to be given. Builders of self copying printers call such bought parts vitamins.</p>
  <p>What is computed: the volume of every part from its closed CAD mesh, the print time of every part at the deposition rate of the Simple version's print (its silicone volume over its print time), and the arm's angles for every frame of the nozzle and the cup from the arm's own lengths. The penetration test of the Original form runs over these frames: it reports where the arm meets the hull.</p>
  <p>Kept from the Original form: the hull, the white tail fading into the clear head, the gel tub, the clear arm with its opaque motors and board, the one head with its nozzle and soft cup, the tank and the lamp.</p>
</section>''' + s[b:]

# ---- the fiction itself
JS = r'''
/* ==================================================================== Print robotic arm, a fiction (fork of the Original form) */
const PA = { cx: 0.17, z0: 0.004, nb: [0.78, 0, TANK.zf + 0.003], parts: [], motors: [], rest: [0, 0, 1.4835], pocket: [-0.004, 0, 0.0409], rate: 0, FPS: 36, plan: [] };
const PA_LIST = [["Out_2", "Lower link", "the lower parallel link"], ["Out_1", "Upper link", "the upper parallel link"], ["In_2", "Forearm", "the forearm"], ["EE", "Wrist", "the wrist plate"],
  ["Join", "Elbow", "the elbow"], ["In_1", "Upper arm", "the upper arm"], ["B_Rot", "Turntable", "the turntable"], ["B_Fix", "Base, half 1", "the base, first half", -1], ["B_Fix", "Base, half 2", "the base, second half", 1]];
const paSm = (q) => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
function paFK(q, ext) { const A = J.arm, rw = A.SF + A.L1 * Math.sin(q[1]) + A.L2 * Math.cos(q[2]), zw = A.SZ + A.L1 * Math.cos(q[1]) - A.L2 * Math.sin(q[2]), r = rw + A.STEM_F, Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * ext;
  return [J.base[0] + r * Math.cos(q[0]), J.base[1] + r * Math.sin(q[0]), J.base[2] + zw + A.HEAD_BOT - Ls]; }
function paIK(p, ext) {      // the nozzle tip at p: base angle from the plan, then the two links in their vertical plane, elbow up
  const A = J.arm, dx = p[0] - J.base[0], dy = p[1] - J.base[1], q0 = Math.atan2(dy, dx), Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * ext;
  const r = Math.hypot(dx, dy) - A.STEM_F - A.SF, z = p[2] - J.base[2] - A.HEAD_BOT + Ls - A.SZ; let d = Math.hypot(r, z); d = clamp(d, Math.abs(A.L1 - A.L2) + 1e-3, A.L1 + A.L2 - 1e-3);
  const al = Math.atan2(z, r) + Math.acos(clamp((A.L1 * A.L1 + d * d - A.L2 * A.L2) / (2 * A.L1 * d), -1, 1)), v2x = r - A.L1 * Math.cos(al), v2z = z - A.L1 * Math.sin(al);
  return [q0, Math.PI / 2 - al, Math.atan2(-v2z, v2x)]; }
function paCupIK(c) { const q0 = Math.atan2(c[1] - J.base[1], c[0] - J.base[0]), M = J.arm.MAG.off; return paIK([c[0] + M * Math.cos(q0), c[1] + M * Math.sin(q0), c[2]], 0); }      // the soft cup sits behind the nozzle
function paLerpQ(a, b, u) { return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; }
function paArmMats(q, at) {      // the matrices of the link meshes for an arm standing at 'at', as poseArm does for the parent
  const A = J.arm, a = q[1] - A.A_REST, b = q[2] - A.B_REST, Sv = A.S, E = A.E, W = A.W;
  const e2 = rxv([E[0] - Sv[0], E[1] - Sv[1], E[2] - Sv[2]], a), E2 = [Sv[0] + e2[0], Sv[1] + e2[1], Sv[2] + e2[2]];
  const w2 = rxv([W[0] - E[0], W[1] - E[1], W[2] - E[2]], b), W2 = [E2[0] + w2[0], E2[1] + w2[1], E2[2] + w2[2]];
  const Lp = [0, 1, 2].map((i) => A.O1[i] - (E[i] - Sv[i])), dE = [E2[0] - E[0], E2[1] - E[1], E2[2] - E[2]];
  const mats = { B_Fix: M4(), B_Rot: M4(), In_1: about(Sv, a), Join: Tm(dE), In_2: Tm(dE).multiply(about(E, b)), EE: Tm([W2[0] - W[0], W2[1] - W[1], W2[2] - W[2]]), Out_1: about(Lp, a), Out_2: Tm(dE).multiply(about(A.O2, b)) };
  const base = Tm(at).multiply(M4().makeRotationZ(Math.PI / 2)), yb = base.clone().multiply(M4().makeRotationZ(q[0]));
  return (n) => n === "B_Fix" ? base.clone() : yb.clone().multiply(mats[n]); }
function paVol(g) { const p = g.attributes.position.array, ix = g.index.array; let v = 0; for (let t = 0; t < ix.length; t += 3) { const a = 3 * ix[t], b = 3 * ix[t + 1], c = 3 * ix[t + 2];
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return Math.abs(v) / 6; }
function paBuild() {
  const st0 = J.stages.find((q) => q.key === "print"); PA.rate = J.read.sil_L * 1e-3 / st0.real;      // m3/s: the silicone of the Simple version over its print time
  const ROTS = [M4(), M4().makeRotationZ(Math.PI / 2), M4().makeRotationX(Math.PI / 2), M4().makeRotationY(Math.PI / 2), M4().makeRotationZ(Math.PI / 2).multiply(M4().makeRotationX(Math.PI / 2)), M4().makeRotationX(Math.PI / 2).multiply(M4().makeRotationZ(Math.PI / 2))];
  const YMAX = 0.094, ZMAX = 0.096;      // the gel tub: 96 mm wide, gel 100 mm deep
  // the three motors, in the frames of the link meshes (as the opaque organs of the parent arm)
  const S_ = J.arm.S, MOT = [{ part: 7, c: [0, -0.004, 0.036], h: [0.042, 0.042, 0.04], disc: [0, -0.004, 0.064], axis: "z", name: "Base motor" },
    { part: 6, c: [-0.062, S_[1], S_[2]], h: [0.038, 0.042, 0.042], disc: [-0.034, S_[1], S_[2]], axis: "x", name: "Shoulder motor" }, { part: 6, c: [0.062, S_[1], S_[2]], h: [0.038, 0.042, 0.042], disc: [0.034, S_[1], S_[2]], axis: "x", name: "Elbow motor" }];
  const dark = clayMat(0x4a4d52, { rough: 0.4, clip: [SECT] }), steel = clayMat(0xc4c8cc, { rough: 0.25, clip: [SECT] });
  PA_LIST.forEach(([n, short, long, half], k) => {
    const src = ARMD.parts[n]; let V = b64f32(src.p), T = b64u32(src.i);
    if (half) { const NV = [], NT = [], P = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];      // cut the base in two at x = 0: every triangle clipped to its side of the plane
      for (let t = 0; t < T.length; t += 3) { const tri = [P(T[t]), P(T[t + 1]), P(T[t + 2])], poly = [];
        for (let e = 0; e < 3; e++) { const a = tri[e], b = tri[(e + 1) % 3], da = half * a[0], db = half * b[0]; if (da >= 0) poly.push(a); if ((da >= 0) !== (db >= 0)) { const u = da / (da - db); poly.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]); } }
        if (poly.length < 3) continue; const b0 = NV.length / 3; for (const q of poly) NV.push(...q); for (let k = 1; k < poly.length - 1; k++) NT.push(b0, b0 + k, b0 + k + 1); }
      V = new Float32Array(NV); T = NT; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); g.setIndex(Array.from(T)); g.computeVertexNormals();
    let best = null; for (const Rm of ROTS) { const b = g.clone().applyMatrix4(Rm); b.computeBoundingBox(); const s = new THREE.Vector3(); b.boundingBox.getSize(s); const bad = Math.max(0, s.y - YMAX) + Math.max(0, s.z - ZMAX), sc = bad * 10 + s.x; if (!best || sc < best.sc) best = { sc, bad, Rm, bb: b.boundingBox.clone(), s }; b.dispose(); }
    const bb = best.bb, c = new THREE.Vector3(); bb.getCenter(c);
    const lying = Tm([PA.cx - c.x, -c.y, PA.z0 - bb.min.z]).multiply(best.Rm.clone());
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100), clip = [SECT, plane];
    const mat = clayMat(0xf2f3f1, { opacity: 0.62, side: THREE.DoubleSide, sub: 0.4, rough: 0.3, clip }), m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 7.3; m.visible = false; R3.scene.add(m); edgeLines(m, 38, 0.5, 0xffffff, clip);
    PA.parts.push({ k, n, short, long, half, mesh: m, plane, lying, size: best.s.clone(), zb: PA.z0, h: best.s.z, x0: PA.cx - best.s.x / 2, x1: PA.cx + best.s.x / 2, hy: best.s.y / 2, vol: paVol(g), motors: [], fit: best.bad === 0 });
  });
  MOT.forEach((M, j) => { const g = new THREE.Group(); g.matrixAutoUpdate = false; R3.scene.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(...M.h), dark); box.position.set(...M.c); g.add(box); edgeLines(box, 30, 0.45, 0xdfe3ea, [SECT]);
    const d = new THREE.Mesh(M.axis === "z" ? new THREE.CylinderGeometry(0.025, 0.025, 0.014, 28).rotateX(Math.PI / 2) : new THREE.CylinderGeometry(0.024, 0.024, 0.014, 28).rotateZ(Math.PI / 2), steel); d.position.set(...M.disc); g.add(d);
    for (const o of [box, d]) o.renderOrder = 6.4;
    const P = PA.parts[M.part]; PA.motors.push(Object.assign({ g, j, pocket: [PA.pocket[0], PA.pocket[1] + (j - 1) * 0.048, PA.pocket[2] - 0.0409 + M.h[2] / 2 + 0.004] }, M)); P.motors.push(j); });
  // floor places: two rows, each part turned across the tank
  { let xa = 0.5, xb = 0.5; PA.parts.forEach((P, i) => { const row = i % 2 ? -1 : 1, w = P.size.y + 0.03, x = (row > 0 ? xa : xb) + w / 2; if (row > 0) xa += w; else xb += w;
    const Rz = M4().makeRotationZ(Math.PI / 2); const ctr = new THREE.Vector3(PA.cx, 0, PA.z0 + P.h / 2);
    P.floor = Tm([x, row * 0.15, TANK.zf + 0.002 + P.h / 2]).multiply(Rz).multiply(Tm([-ctr.x, -ctr.y, -ctr.z])).multiply(P.lying); }); }
  paFrames();
  for (const mt of [BB.kitG]) if (mt) mt.visible = false;
}
/* ---- the timeline: stages and frames, so the console, the track and the penetration test run on it as on the Original form */
function paFrames() {
  const F = J.fr, N0 = F.q0.length, ns = J.body.params.NSEG, ib = 119, st = [], add = (o) => st.push(o);
  const real = (P, u) => P.vol * u / PA.rate;
  add({ key: "pa_start", name: "One body", pa: "start", disp: 4, real: 60, text: "The Original form, with gel in the tub. The three motors wait in the pick pocket in front of the arm. Everything else of a new arm will be printed." });
  PA.parts.forEach((P, k) => {
    const dsp = 3 + 6 * Math.sqrt(P.vol / 0.00117), nm = P.motors.length;
    if (!nm) add({ key: "pa_print" + k, name: "Print " + P.short, pa: "print", part: k, u0: 0, u1: 1, disp: dsp, real: real(P, 1), text: `The head prints ${P.long} from the CAD of its own arm, layer by layer in the gel: ${f0(P.vol * 1e6)} cm³, about ${hms(real(P, 1))} at the rate of the Simple version.` });
    else { add({ key: "pa_print" + k + "a", name: "Print " + P.short, pa: "print", part: k, u0: 0, u1: 0.5, disp: dsp / 2, real: real(P, 0.5), text: `The head prints ${P.long} to half its height, and leaves room for ${nm > 1 ? "two motors" : "a motor"}.` });
      P.motors.forEach((j) => add({ key: "pa_motor" + j, name: PA.motors[j].name, pa: "motor", part: k, motor: j, disp: 5, real: 45, text: `${PA.motors[j].name}: not printed. The head shortens its stem, the soft cup takes the motor from the pick pocket and sets it into the half printed part.` }));
      add({ key: "pa_print" + k + "b", name: "Close over", pa: "print", part: k, u0: 0.5, u1: 1, disp: dsp / 2, real: real(P, 0.5), text: `The print closes over the ${nm > 1 ? "motors" : "motor"}. ${P.long[0].toUpperCase() + P.long.slice(1)} is whole: ${f0(P.vol * 1e6)} cm³.` }); }
    add({ key: "pa_out" + k, name: "Out", pa: "out", part: k, disp: 2.6, real: 60, text: `${P.short} leaves through the mouth and sinks to the floor of the tank. How it gets out is not designed; it is drawn as a glide.` });
  });
  add({ key: "pa_assemble", name: "Put together", pa: "assemble", disp: 8, real: 600, text: "The parts come together on the floor of the tank: a fiction, drawn, not simulated. Who joins them is open." });
  add({ key: "pa_alive", name: "It moves", pa: "alive", disp: 10, real: 30, text: "The new arm moves on its three motors, the only parts it was given." });
  // frames
  let i = 0; const Q = [], X = []; const qr = PA.rest;
  for (const s of st) { const n = Math.max(8, Math.round(s.disp * PA.FPS)); s.i0 = i; s.i1 = i + n; i += n;
    for (let j = 0; j < n; j++) { const f = j / (n - 1); let q = qr, ext = 0;
      if (s.pa === "print") { const P = PA.parts[s.part], g = clamp((f - 0.1) / 0.8, 0, 1), u = lerp(s.u0, s.u1, g), passes = Math.max(6, Math.round(P.size.x * 180 * (s.u1 - s.u0))),
          tri = (x) => { const y = x % 1; return y < 0.5 ? 2 * y : 2 - 2 * y; }, tip = [lerp(P.x0 + 0.004, P.x1 - 0.004, tri(g * passes)), P.hy * 0.8 * Math.sin(2 * Math.PI * g * passes * 0.37), P.zb + u * P.h + 0.001];
        const qp = paIK(tip, 1); if (f < 0.1) { const w = paSm(f / 0.1); q = paLerpQ(qr, paIK([P.x0 + 0.004, 0, P.zb + s.u0 * P.h + 0.03], 1), w); ext = w; }
        else if (f > 0.9) { const w = paSm((f - 0.9) / 0.1); q = paLerpQ(qp, qr, w); ext = 1 - w; } else { q = qp; ext = 1; } }
      else if (s.pa === "motor") { const M = PA.motors[s.motor], P = PA.parts[s.part], at = paMotorAt(M, P), pk = M.pocket.slice(), top = M.h[2] / 2, hi = 0.06;
        const K = [[0, qr], [0.18, paCupIK([pk[0], pk[1], pk[2] + top + hi])], [0.28, paCupIK([pk[0], pk[1], pk[2] + top])], [0.34, paCupIK([pk[0], pk[1], pk[2] + top])], [0.42, paCupIK([pk[0], pk[1], pk[2] + top + hi])],
          [0.6, paCupIK([at[0], at[1], at[2] + top + hi])], [0.72, paCupIK([at[0], at[1], at[2] + top])], [0.8, paCupIK([at[0], at[1], at[2] + top])], [0.88, paCupIK([at[0], at[1], at[2] + top + hi])], [1, qr]];
        let a = 0; while (a < K.length - 2 && f > K[a + 1][0]) a++; q = paLerpQ(K[a][1], K[a + 1][1], paSm((f - K[a][0]) / (K[a + 1][0] - K[a][0]))); }
      Q.push(q); X.push(ext); } }
  const N = i, out = {};
  for (const k of Object.keys(F)) { const v = F[k]; if (!v || typeof v.length !== "number") { out[k] = v; continue; }
    if (v.length === N0) { const a = new Array(N); for (let j = 0; j < N; j++) a[j] = v[ib]; out[k] = a; }
    else if (v.length === N0 * ns) { const a = new Array(N * ns); for (let j = 0; j < N; j++) for (let m = 0; m < ns; m++) a[j * ns + m] = v[ib * ns + m]; out[k] = a; } else out[k] = v; }
  for (let j = 0; j < N; j++) { out.q0[j] = Q[j][0]; out.q1[j] = Q[j][1]; out.q2[j] = Q[j][2]; out.nv[j] = 0; out.kit[j] = 0; out.note[j] = -1; out.pen[j] = 0; out.dock[j] = 0; out.tool[j] = 1; out.vac[j] = 0; out.air[j] = 0; out.pr[j] = 0; }
  J.fr = out; J.read.wl = new Array(N).fill(J.read.wl[ib]); HEAD1.ext = Float32Array.from(X); J.pairs = []; J.read.pen_max = 0;
  J.stages = st; J.notes = [];
  // the plan in the editor, and the checks
  PA.plan = st.map((s) => s.pa === "print" ? `PRINT  ${PA.parts[s.part].short.padEnd(13)} ${f0(PA.parts[s.part].vol * 1e6 * (s.u1 - s.u0)).padStart(5)} cm3  ${hms(s.real)}` : s.pa === "motor" ? `PLACE  ${PA.motors[s.motor].name.padEnd(13)} from the pick pocket` : s.pa === "out" ? `OUT    ${PA.parts[s.part].short}` : "; " + s.name);
  const vt = PA.parts.reduce((a, P) => a + P.vol, 0);
  J.checks = PA.parts.map((P) => ({ group: "Printed, from the CAD of the parent's own arm", name: `${P.short}: ${f0(P.size.x * 1000)} × ${f0(P.size.y * 1000)} × ${f0(P.size.z * 1000)} mm lying in the tub, ${f0(P.vol * 1e6)} cm³, ${hms(P.vol / PA.rate)}`, ok: P.fit, value: P.fit ? "" : "does not fit the tub" }))
    .concat([{ group: "Printed, from the CAD of the parent's own arm", name: `All parts: ${f0(vt * 1e6)} cm³, ${hms(vt / PA.rate)} of printing at ${f1(PA.rate * 1e9)} mm³/s, the rate of the Simple version (its silicone over its print time); the parts are printed solid`, ok: true, value: "" }])
    .concat(PA.motors.map((M) => ({ group: "Not printed: the three motors", name: `${M.name}, ${f0(M.h[0] * 1000)} × ${f0(M.h[1] * 1000)} × ${f0(M.h[2] * 1000)} mm, from the pick pocket (motor size an estimate, NEMA 17 class)`, ok: true, value: "" })))
    .concat([
      { group: "Fiction, not checked", name: "The base, 128 × 145 × 94 mm, does not fit the 96 mm wide tub whole; it is printed in two halves, split down the middle", ok: true, value: "" },
      { group: "Fiction, not checked", name: "A printed link would not carry the arm's own load; the strength of the parts is not computed", ok: false, value: "" },
      { group: "Fiction, not checked", name: "Bearings, screws, belts, wires and the chips on the board are drawn as if printed", ok: false, value: "" },
      { group: "Fiction, not checked", name: "How a finished part leaves through the mouth is not designed; it is drawn as a glide", ok: false, value: "" },
      { group: "Fiction, not checked", name: "The assembly on the floor of the tank is drawn, not simulated", ok: false, value: "" },
      { group: "Fiction, not checked", name: "The arm's angles come from its own lengths (two links, elbow up); joint limits are not applied; near the base the upper arm leans slightly back", ok: false, value: "" }]);
  J.limits = ["A fiction: see the checks."];
}
function paMotorAt(M, P) { const v = new THREE.Vector3(...M.c).applyMatrix4(P.lying); return [v.x, v.y, v.z]; }
/* ---- every frame: the parts, the motors, the new arm */
const PA_V = new THREE.Vector3(), PA_Q = new THREE.Quaternion(), PA_S = new THREE.Vector3(), PA_V2 = new THREE.Vector3(), PA_Q2 = new THREE.Quaternion();
function paBlend(A, B, u, lift = 0) { const a = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3(), b = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
  A.decompose(a, qa, sa); B.decompose(b, qb, sb); a.lerp(b, u); a.z += lift * Math.sin(Math.PI * u); qa.slerp(qb, u); return M4().compose(a, qa, sa); }
function paOutPath(P, f) {      // up out of the gel, forward, through the mouth, down to its place on the floor
  const L = P.lying, K = [[0, [0, 0, 0]], [0.15, [0, 0, 0.15]], [0.45, [0.19, 0, 0.15]], [0.6, [0.4, 0, 0.12]]];
  if (f <= 0.6) { let a = 0; while (a < K.length - 2 && f > K[a + 1][0]) a++; const u = paSm((f - K[a][0]) / (K[a + 1][0] - K[a][0])), d = [0, 1, 2].map((m) => lerp(K[a][1][m], K[a + 1][1][m], u)); return Tm(d).multiply(L); }
  return paBlend(Tm([0.4, 0, 0.12]).multiply(L), P.floor, paSm((f - 0.6) / 0.4)); }
function paApply(S) {
  if (!PA.parts.length) return;
  const si = S.st.i, f = S.st.f, stg = TL.stages, cur = stg[si];
  const firstIdx = (pred) => stg.findIndex(pred), qNew = cur.pa === "alive" ? [0.55 * Math.sin(2 * Math.PI * f), 0.25 + 0.25 * Math.sin(2 * Math.PI * f * 1.5 - 1), 1.1 - 0.35 * Math.sin(2 * Math.PI * f * 1.2)] : PA.rest;
  const asm = paArmMats(qNew, PA.nb), iA = firstIdx((s) => s.pa === "assemble");
  for (const P of PA.parts) {
    const i0 = firstIdx((s) => s.pa === "print" && s.part === P.k), iO = firstIdx((s) => s.pa === "out" && s.part === P.k); let M = null, clipZ = 100;
    if (si < i0) { P.mesh.visible = false; continue; }
    if (si < iO) { M = P.lying; if (cur.pa === "print" && cur.part === P.k) clipZ = P.zb + P.h * lerp(cur.u0, cur.u1, clamp((f - 0.1) / 0.8, 0, 1)) + 0.0005;
      else { const last = stg.slice(i0, si + 1).filter((s) => s.pa === "print" && s.part === P.k).pop(); if (last && last.u1 < 1) clipZ = P.zb + P.h * last.u1 + 0.0005; } }
    else if (si === iO) M = paOutPath(P, f);
    else if (si < iA) M = P.floor;
    else if (si === iA) { const k = P.k, n = PA.parts.length, w = paSm((f * (n + 3) - (n - 1 - k)) / 4); M = paBlend(P.floor, asm(P.n), w, 0.12); }
    else M = asm(P.n);
    P.mesh.visible = true; P.mesh.matrix.copy(M); P.mesh.matrixWorldNeedsUpdate = true; P.plane.constant = clipZ; P.cur = M; }
  for (const Mo of PA.motors) { const P = PA.parts[Mo.part], iM = firstIdx((s) => s.pa === "motor" && s.motor === Mo.j); let W;
    if (si < iM || (si === iM && f < 0.31)) W = Tm([Mo.pocket[0] - Mo.c[0], Mo.pocket[1] - Mo.c[1], Mo.pocket[2] - Mo.c[2]]);
    else if (si === iM && f < 0.79) { const c0 = Math.cos(S.q0), s0 = Math.sin(S.q0), Mg = J.arm.MAG.off, cup = [ARM.tip[0] - Mg * c0, ARM.tip[1] - Mg * s0, ARM.tip[2] - Mo.h[2] / 2]; W = Tm([cup[0] - Mo.c[0], cup[1] - Mo.c[1], cup[2] - Mo.c[2]]); }
    else W = (P.cur || P.lying).clone();
    if (si === iM && f >= 0.79) W = P.lying.clone();
    Mo.g.matrix.copy(W); Mo.g.matrixWorldNeedsUpdate = true; }
  if (BB.kitG) BB.kitG.visible = false; if (BB.spares) BB.spares.forEach((c) => { c.visible = false; });
}
function applyState(S, now) { applyState0(S, now); paApply(S); }
function autoCam(S) { const p = S.st.s.pa, want = p === "start" ? "overview" : p === "print" || p === "motor" ? "paprint" : p === "out" ? (S.st.f < 0.55 ? "opening" : "pafloor") : "pafloor"; if (want !== CAM) setCam(want); }
function renderReadouts(S) {
  const D = 180 / Math.PI, mm = (x) => f0(x * 1000), s = S.st.s, P = s.part !== undefined ? PA.parts[s.part] : null; let h = "";
  h += `<div class="rg"><h4>Parent arm, fixed base</h4>${rr("Base, J1, J2", `${f1(S.q0 * D)}, ${f1(S.q1 * D)}, ${f1(S.q2 * D)}`, "deg")}${rr("Tool tip x, y, z", `${mm(ARM.tip[0])}, ${mm(ARM.tip[1])}, ${mm(ARM.tip[2])}`, "mm")}${rr("One head", s.pa === "print" ? "prints: long stem, valve to the print line" : s.pa === "motor" ? "picks: short stem, the soft cup holds" : "at rest")}</div>`;
  let done = 0; for (const Q of PA.parts) { const iO = TL.stages.findIndex((x) => x.pa === "out" && x.part === Q.k); if (S.st.i >= iO) done += Q.vol; }
  if (s.pa === "print") { const u = lerp(s.u0, s.u1, clamp((S.st.f - 0.1) / 0.8, 0, 1)); h += `<div class="rg"><h4>Printing</h4>${rr("Part", P.short)}${rr("Lying in the tub", `${mm(P.size.x)} × ${mm(P.size.y)} × ${mm(P.size.z)}`, "mm")}${rr("Layer", f0(u * 100), "%", true)}${rr("Volume of the part", f0(P.vol * 1e6), "cm³")}${rr("Print time of the part", hms(P.vol / PA.rate))}</div>`; done += P.vol * u; }
  else if (s.pa === "motor") { const M = PA.motors[s.motor]; h += `<div class="rg"><h4>Not printed</h4>${rr("Motor", M.name)}${rr("Into", P.short)}${rr("Size, an estimate", `${mm(M.h[0])} × ${mm(M.h[1])} × ${mm(M.h[2])}`, "mm")}</div>`; }
  const vt = PA.parts.reduce((a, Q) => a + Q.vol, 0), placed = PA.motors.filter((M) => S.st.i > TL.stages.findIndex((x) => x.pa === "motor" && x.motor === M.j)).length;
  h += `<div class="rg"><h4>The new arm</h4>${rr("Printed so far", `${f0(done * 1e6)} of ${f0(vt * 1e6)}`, "cm³")}${rr("All printing", hms(vt / PA.rate))}${rr("Deposition rate", f1(PA.rate * 1e9), "mm³/s")}${rr("Motors placed", `${placed} of 3`)}${rr("Printed", "everything but the motors")}</div>`;
  $("#ro").innerHTML = h;
}
function renderCode(S) { const cur = S.st.i, a = Math.max(0, cur - 4); $("#code").innerHTML = PA.plan.slice(a, a + 10).map((l, i) => `<div class="${a + i === cur ? "cur" : ""}"><span class="ln">${a + i + 1}</span><span class="${l[0] === ";" ? "cm" : "g1"}">${esc(l)}</span></div>`).join(""); $("#gcPos").textContent = `step ${cur + 1} / ${PA.plan.length}`; }
function renderProps() {
  if (TAB !== "parts") return renderProps0();
  $("#props").innerHTML = `<div class="pnl"><h3>The new arm, part for part</h3><dl class="kv">${PA.parts.map((P) => `<dt>${esc(P.short)}</dt><dd>${f0(P.vol * 1e6)} cm³, ${hms(P.vol / PA.rate)}${P.motors.length ? ", with " + P.motors.map((j) => PA.motors[j].name.toLowerCase()).join(" and ") : ""}</dd>`).join("")}</dl><p>Printed: every part of the arm's CAD. Not printed: the three motors. Times at ${f1(PA.rate * 1e9)} mm³/s, solid parts.</p></div>`; }
'''
R('/* ---------------------------------------------------------------- labels */', JS + '/* ---------------------------------------------------------------- labels */')
(here / "index.html").write_text(s)
print("printarm/index.html", len(s))
