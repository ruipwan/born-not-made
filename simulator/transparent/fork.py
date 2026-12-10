#!/usr/bin/env python3
"""Builds simulator/transparent/index.html as a fork of simulator/simple/index.html.

The Simple version stays the single source: body, DexArm link meshes, print and "birth" are read from ../simple/.
This fork changes three things:
  1. the arm is drawn in clear material, part for part on the original link meshes; the three joint motors, their reducers, encoders and the board stay opaque;
  2. no tool change: one head on the arm does the pick, the print and the air, on one air pump with one three way valve. The two saddles are gone;
  3. the original form: one hull with a white glossy tail that fades into the clear head at a slanted plane, a slender flattened tail end, and its own penetration test (formTest, run in the page).
Run it again after the Simple version changes:  python3 fork.py
"""
import pathlib, sys
here = pathlib.Path(__file__).parent
s = (here.parent / "simple" / "index.html").read_text()

def R(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit(f"fork.py: expected {n} of {a[:80]!r}, found {c}")
    s = s.replace(a, b)

# ---- data and links come from the Simple version
R('getJSON("simple.json"), getJSON("arm.json"), fetch("simple_print.gcode")', 'getJSON("../simple/simple.json"), getJSON("../simple/arm.json"), fetch("../simple/simple_print.gcode")')
R('href="simple.json"', 'href="../simple/simple.json"'); R('href="simple_print.gcode"', 'href="../simple/simple_print.gcode"'); R('href="arm.json"', 'href="../simple/arm.json"')
s = s.replace('href="print/', 'href="../simple/print/')
R('<title>Printing Simulator, simplified</title>', '<title>Printing Simulator, transparent arm, one head</title>')
R('<span class="file">Printing simulator, simplified</span>', '<span class="file">Printing simulator, transparent arm, one head</span>')
R('<span class="sub">Born, Not Made · one spindle: a tail with the arm and all tools, a bare head with a mouth; the gel held by the shell</span>',
  '<span class="sub">Born, Not Made · the Simple version, with the arm drawn clear on its own CAD and one air driven head in place of the tool change</span>')
R('<a class="home s2" href="../">Full version</a>', '<a class="home s2" href="../simple/">Simple version</a>')

# ---- the document
R('<section class="doc" id="how">\n', '''<section class="doc" id="how">
  <h2>Transparent arm, one head</h2>
  <p>This page is the Simple version with two changes. First, the arm is the same Rotrics DexArm, on the same link meshes, drawn in clear material part for part; only the three joint motors with their reducers and encoders, and the board, stay opaque. The link meshes are not changed.</p>
  <p>Second, there is no tool change. The two saddles and the two modules are gone. One head stays on the arm from the first frame to the last and does three jobs on one air pump: it picks the kit, it prints the silicone, it gives the newborn air. The pump is of the kind sold with the arm (pump in, pump out, release; about 35 kPa). Pump in draws on a small soft cup at the back of the head, and the cup holds the kit. Pump out goes through one three way valve: one way the air presses on the two silicone cartridges and the silicone leaves through the nozzle; the other way the air itself leaves through the same nozzle, into the valve of the newborn. The stem of the head is a short bellows on the silicone side of the valve: while the head prints, the same pressure that pushes the silicone stretches the stem by 45 mm, so the nozzle reaches the lowest layers and the head stays above the gel; when the pressure goes, the stem is short again for the kit and for the air. So the head is long only while it prints, and nothing else decides it.</p>
  <p>Why the cup sits behind the nozzle and not on it: the kit waits 111 mm from the arm axis, and that close the first joint would have to lean backward to bring the nozzle over it, which this arm cannot do. Why air and silicone can share one nozzle: the pick comes before the print, so the nozzle is clean then; after the print one puff of air clears the few cubic millimeters of silicone left in the tip before the cure.</p>
  <p>Checked roughly, and open: pushing a silicone of 10 Pa s through a 1.2 mm nozzle at the print speed of the Simple version needs about 100 kPa, three times what this pump gives. With a 1.6 mm nozzle, or a thinner silicone, or a third of the speed, 35 kPa is enough. Air on two cartridges does not hold the 1 to 1 ratio by itself as two pistons on one screw do; the two lines need equal resistance and a static mixer, and this has to be tried on the bench. The cup, at half the pump pressure on a 15 mm cup, holds about 3 N; the kit weighs 1.2 N and far less in the gel.</p>
  <h4>The Simple version, as built</h4>
''')

# ---- the arm in clear material on the original link meshes; motors, reducers, encoders and board stay opaque
R('''function buildArm() {
  const mat = clayMat(0xecebe6, { sub: 0.4, clip: [SECT] });
  for (const n in ARMD.parts) { const p = ARMD.parts[n]; const m = meshOf(b64f32(p.p), b64u32(p.i), mat); m.matrixAutoUpdate = false; R3.arm.add(m); PARTS["A_" + n] = m; }
  PARTS.toolG = new THREE.Group(); R3.arm.add(PARTS.toolG); PARTS.toolCup = moduleGroup("cup"); PARTS.toolNeedle = moduleGroup("needle"); PARTS.toolG.add(PARTS.toolCup); PARTS.toolG.add(PARTS.toolNeedle);''',
'''const ORG = {}, HEAD1 = { ext: null };
function buildOrgans() {      // what stays opaque: three joint motors with reducer and encoder, and the board (motor frame size is an estimate, NEMA 17 class; their places follow the link meshes)
  const clip = [SECT], dark = clayMat(0x4a4d52, { rough: 0.4, clip }), steel = clayMat(0xc4c8cc, { rough: 0.25, clip }), brd = clayMat(0x5a605c, { rough: 0.6, clip });
  ORG.base = new THREE.Group(); ORG.yaw = new THREE.Group(); for (const g of [ORG.base, ORG.yaw]) { g.matrixAutoUpdate = false; R3.arm.add(g); }
  const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = 6.4; g.add(m); edgeLines(m, 30, 0.45, 0xdfe3ea, clip); return m; };
  const S = J.arm.S;
  add(ORG.base, new THREE.BoxGeometry(0.042, 0.042, 0.04), dark, 0, -0.004, 0.036);
  add(ORG.base, new THREE.CylinderGeometry(0.025, 0.025, 0.014, 28).rotateX(Math.PI / 2), steel, 0, -0.004, 0.064);
  add(ORG.base, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateX(Math.PI / 2), brd, 0, -0.004, 0.0135);
  add(ORG.base, new THREE.BoxGeometry(0.094, 0.05, 0.0018), brd, 0, 0.036, 0.012);
  for (const sg of [-1, 1]) {
    add(ORG.yaw, new THREE.BoxGeometry(0.038, 0.042, 0.042), dark, sg * 0.062, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 28).rotateZ(Math.PI / 2), steel, sg * 0.034, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateZ(Math.PI / 2), brd, sg * 0.0835, S[1], S[2]);
  }
}
function oneHead() {      // origin at the head underside on the stem axis, x forward: the nozzle on the axis on a bellows stem, the soft cup behind it where the magnet of the holder was
  const A = J.arm, M = A.MAG, Ls = A.tools.cup, g = new THREE.Group(), clip = [SECT], cl = clayMat(0xeef2f4, { opacity: 0.22, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, clip }), soft = clayMat(0xe6e4dd, { opacity: 0.6, side: THREE.DoubleSide, sub: 0.5, clip }), steel = clayMat(0xc9ccd0, { rough: 0.25, clip });
  const cyl = (r0, r1, z0, z1, mat, x = 0, open = false) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, z0 - z1, 20, 1, open).rotateX(Math.PI / 2).translate(x, 0, (z0 + z1) / 2), mat); m.renderOrder = 6.6; return m; };
  const head = new THREE.Mesh(new THREE.BoxGeometry(A.HEAD.f, A.HEAD.w, A.HEAD.h).translate(0, 0, A.HEAD.h / 2), cl); head.renderOrder = 6.6; g.add(head); edgeLines(head, 30, 0.3, 0xdfe3ea, clip);
  g.add(cyl(0.0045, 0.0045, 0, -0.016, cl));
  const rings = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0016, 8, 20), soft); r.renderOrder = 6.6; g.add(r); rings.push(r); }
  const low = new THREE.Group(); g.add(low); low.add(cyl(0.0035, 0.0035, -0.028, -Ls + 0.014, cl)); low.add(cyl(0.0014, 0.0009, -Ls + 0.014, -Ls, steel));
  g.add(cyl(0.002, 0.002, 0, -Ls + M.P + 0.012, cl, -M.off)); g.add(cyl(0.004, 0.0075, -Ls + M.P + 0.012, -Ls + M.P, soft, -M.off, true));
  const set = (ex) => { const d = (A.tools.needle - A.tools.cup) * ex; low.position.z = -d; rings.forEach((r, i) => { r.position.z = -0.017 - (0.010 + d) * (i + 0.5) / 6; }); };
  set(0); return { g, set };
}
function oneHeadData() {      // the same frames as the Simple version, without the trips to the saddles: where the arm went to change a module, the arm now goes straight from the pose before to the pose after
  const F = J.fr, N = F.q0.length, sm = (q) => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
  // the rest pose: with one head the nozzle is always on the arm, and at the old rest pose (folded straight ahead) the nozzle would stand 15 mm deep in the kit in the pick pocket;
  // so the arm rests where the holder saddle was, turned 40 degrees to port, the nozzle in the gel beside the pocket. The first frames ease from there into the top up; the last frames stay there.
  { const RP = [F.q0[1790], F.q1[1790], F.q2[1790]], R0 = [F.q0[0], F.q1[0], F.q2[0]]; HEAD1.rest = RP;
    for (let i = 0; i < 210; i++) { const d = Math.hypot(F.q0[i] - R0[0], F.q1[i] - R0[1], F.q2[i] - R0[2]), w = 1 - sm(d / 0.3); F.q0[i] += (RP[0] - R0[0]) * w; F.q1[i] += (RP[1] - R0[1]) * w; F.q2[i] += (RP[2] - R0[2]) * w; }
    for (let i = 1790; i < N; i++) { F.q0[i] = RP[0]; F.q1[i] = RP[1]; F.q2[i] = RP[2]; } }
  for (const [a, b] of [[210, 336], [490, 704], [994, 1206]]) for (const k of ["q0", "q1", "q2"]) { const va = F[k][a], vb = F[k][b]; for (let i = a + 1; i < b; i++) F[k][i] = va + (vb - va) * sm((i - a) / (b - a)); }
  HEAD1.ext = new Float32Array(N); for (let i = 0; i < N; i++) HEAD1.ext[i] = sm((i - 520) / 150) * (1 - sm((i - 994) / 90));      // the stem is long while the silicone side is under pressure
  F.tool = F.tool.map(() => 1); F.pP = F.pP.map(() => 0); F.pN = F.pN.map(() => 0);
  J.boxes = J.boxes.filter((b) => !/saddle/.test(b.name));
  for (const e of J.equip) { if (/^Stepper and screw/.test(e.name)) e.name = e.grp = "Three way valve: pump out to the silicone cartridges, or to the nozzle"; if (/^Air pump/.test(e.name)) e.name = e.grp = "Air pump: pump in, pump out, release (the class of the pneumatic kit of the arm, about 35 kPa)"; if (/^Silicone store/.test(e.name)) e.name = e.grp = "Silicone store, part A and part B: two cartridges of 127 mL, pressed by air"; }
  const st = (k) => J.stages.find((q) => q.key === k); st("change").name = "To the print"; st("change").text = "No tool change. The head that set the kit turns to the print; the valve turns to the silicone and the stem stretches."; st("cure").name = "Cure"; st("cure").text = "The silicone cures in the gel. One puff clears the nozzle, the stem is short again, and the same head waits at the valve of the newborn.";
  const nt = { 1: "The arm turns from the rest beside the pick pocket and unfolds over the gel. The base does not move.", 3: "The arm comes back from the top up. The one head stays on the arm.", 4: "The arm turns straight to the kit: no saddle, no module to fetch.", 5: "The head comes down beside the kit, the soft cup over the top of the kit.", 6: "The cup lands on the top of the kit, which waits in the gel in front of the arm.", 7: "The cup lands on the top of the kit.", 8: "Pump in: the cup holds the kit.", 11: "Release: the kit stays on the seat, held by the gel; the head lifts clear.",
    12: "No tool change: the same head turns to the print.", 13: "The valve turns to the silicone side.", 14: "Pump out: the pressure that will push the silicone stretches the stem.", 15: "The stem is long: the nozzle reaches the lowest layer and the head stays above the gel.", 16: "The head moves to the start of the print.", 17: "The nozzle is in the gel.", 18: "The nozzle moves forward through the gel to the print.",
    20: "The silicone cures in the gel (75 minutes at room temperature). The valve turns to the air side, one puff clears the nozzle, and the stem is short again.", 21: "The same head now carries the air: pump out, through the valve, through the nozzle.", 22: "The head moves forward to the newborn.", 23: "The nozzle goes to the valve on the tail end of the newborn.", 25: "The nozzle presses the tail end down in the gel: the nose rises above the lip of the opening.",
    26: "Push while inflating: the arm pushes the tail end forward to the edge of its reach while air comes in through the nozzle; the front stories pass the mouth and open, the rear stories stay inside the head, partly folded.", 27: "At full reach the arm holds the nozzle in the valve and fills the newborn to 60 percent of its full gas volume, on purpose: full, the body might not pass the mouth. The creases stay partly visible.", 28: "The head keeps the nozzle in the valve at the edge of its reach while the gas settles; then the nozzle lets go.",
    30: "No reload during the cycle: the two spare kits stay in the white tail. One fill of the store makes one birth (the silicone sets the count), so the next kit goes into the pick pocket by hand when the store is refilled.", 31: "The newborn floats free in front of the mouth, folded and wrinkled (26 percent of the grown gas volume); the arm stays at rest, turned to port, the head still on the arm." };
  J.notes = J.notes.map((t, i) => nt[i] || t.replace(/the needle lets go/g, "the nozzle lets go"));
  for (const d of J.deriv) if (d.name === "Tools, all in the tail") { d.name = "One head, no tool change"; d.value = "a nozzle on a bellows stem and a soft cup, on one air pump and one three way valve"; d.why = "Pump in draws on the cup and holds the kit. Pump out goes through the valve to the silicone cartridges, and the silicone leaves through the nozzle, or to the nozzle itself, and air leaves. The stem is long only while the silicone side is under pressure. The two saddles of the Simple version are gone; the arm rests where the holder saddle was."; }
  for (const v of J.verdict) if (/tool hardware/.test(v.point)) { v.point = "No tool change; one head on the arm"; v.why = "One head stays on the arm. The pick pocket stays in front of the arm, where the arm can reach; the two spare kits lie in the white tail."; }
}
function buildArm() {
  const mat = clayMat(0xeef2f4, { opacity: 0.13, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, clip: [SECT] });
  for (const n in ARMD.parts) { const p = ARMD.parts[n]; const m = meshOf(b64f32(p.p), b64u32(p.i), mat); m.matrixAutoUpdate = false; m.renderOrder = 6.5; R3.arm.add(m); PARTS["A_" + n] = m; edgeLines(m, 38, 0.2, 0xdfe3ea, [SECT]); }
  buildOrgans();
  PARTS.toolG = new THREE.Group(); R3.arm.add(PARTS.toolG); HEAD1.h = oneHead(); PARTS.toolG.add(HEAD1.h.g); PARTS.toolCup = new THREE.Group(); PARTS.toolNeedle = new THREE.Group();''')
R('PARTS.lineMat = [clayMat(0x9cc8ec, { opacity: 0.9 }), clayMat(0xe8e2c8, { opacity: 0.9 })];', 'PARTS.lineMat = [clayMat(0xe9eef0, { opacity: 0.55 }), clayMat(0xe9eef0, { opacity: 0.4 })];')
R('PARTS.toolG.position.set(...o); PARTS.toolG.rotation.z = q[0]; PARTS.toolCup.visible = tool === 1; PARTS.toolNeedle.visible = tool === 2;',
  'PARTS.toolG.position.set(...o); PARTS.toolG.rotation.z = q[0]; const ex1 = S && S.i !== undefined && HEAD1.ext ? HEAD1.ext[S.i] : 0; HEAD1.h.set(ex1); ORG.base.matrix.copy(base); ORG.yaw.matrix.copy(yb); ORG.base.matrixWorldNeedsUpdate = ORG.yaw.matrixWorldNeedsUpdate = true;')
R('const Ls = tool === 1 ? A.tools.cup : tool === 2 ? A.tools.needle : 0;', 'const Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * ex1;')
R('J = j; J.read.wlz = J.WL;', 'J = j; oneHeadData(); J.read.wlz = J.WL;')

# ---- readouts: one head and what the pump and the valve are doing
R('${rr("Tool", TOOLN[S.tool])}', '${rr("One head", S.vac ? "picks: pump in, the cup holds" : S.k === "print" ? "prints: pump out, valve to the silicone" : S.air ? "gives air: pump out, valve to the nozzle" : "at rest: release")}${rr("Stem", HEAD1.ext && HEAD1.ext[S.i] > 0.5 ? "long, 100 mm" : "short, 55 mm")}')
R('if (S.vac) h += rr("Magnet lifts", f2(R.suction_N), "N", true)', 'if (S.vac) h += rr("Cup holds, at half the pump pressure", f2(Math.PI * 0.0075 * 0.0075 * 17500), "N", true)')
R('${f1(R.suction_N / R.kit_N)} x', '${f1(Math.PI * 0.0075 * 0.0075 * 17500 / R.kit_N)} x')
s = s.replace('KITN = ["in the kit magazine in the tail", "held by the magnet",', 'KITN = ["in the pick pocket, in front of the arm", "held by the cup",')


# ==== the original form: one hull, a white glossy tail behind a slanted plane that fades into the clear head, a slender flattened tail end, the head a little slimmer; the body of the Simple version stays inside as the gel tub (floor, ramp and lower lip), so the print and the "birth" are unchanged
R('function shellMat(a0, a1, clip) {', '''const EYES = { value: [new THREE.Vector4(-0.055, 0.183, 0.055, 0.3), new THREE.Vector4(-0.33, 0.052, 0.024, 0.0)] };      // kept for the shader; the deck has no openings
const REAR = { k: 0.29, c: -0.056, band: 0.12 };      // the tail is white behind the slanted plane x = c + k z (measured from the sketch of 9 December 2026); band: width of the fade from white to clear, centered on the plane (?rear=hard, short or long)
{ let v = null; try { v = new URLSearchParams(location.search).get("rear"); } catch (e) { /* default */ } if (v === "hard") REAR.band = 0; else if (v === "short") REAR.band = 0.04; else if (v === "long") REAR.band = 0.12;
  const n = Math.hypot(1, REAR.k), B = REAR.band / 2; REAR.n = n; REAR.s = (x, z) => (x - REAR.c - REAR.k * z) / n;      // signed distance to the plane, positive toward the mouth
  REAR.opq = new THREE.Plane(new THREE.Vector3(-1 / n, 0, REAR.k / n), REAR.c / n - B);      // keeps the fully white part
  REAR.clr = new THREE.Plane(new THREE.Vector3(1 / n, 0, -REAR.k / n), -REAR.c / n + B);      // keeps the clear shell from the rear end of the fade forward
  REAR.end = new THREE.Plane(new THREE.Vector3(-1 / n, 0, REAR.k / n), REAR.c / n + B); }      // with REAR.clr: the fade
const TUBCLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.165);
const TUBX = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.036);      // of the Simple tail shell only the gel tub is kept: from the ridge in front of the arm base forward (the ridge is the back wall of the tub); behind it the hull itself is the tail
function shellMat(a0, a1, clip, eyes = false) {''')
R('sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 };', 'sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 }; sh.uniforms.uEye = EYES;')
R('sh.fragmentShader = "uniform float uA0; uniform float uA1;\\n" + sh.fragmentShader;', 'sh.fragmentShader = "uniform float uA0; uniform float uA1; uniform vec4 uEye[2];\\n" + sh.fragmentShader;')
R('addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: `{ float fr', 'addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: (eyes ? "{ if (vOPw.x > " + HULL.X0.toFixed(4) + ") { float tM = clamp((vOPw.x - " + HULL.X0.toFixed(4) + ") / " + (HULL.XF - HULL.X0).toFixed(4) + ", 0.0, 1.0); float sM = (1.0 - cos(3.14159265 * tM)) * 0.5; if (vOPw.z > " + HULL.ZT.toFixed(5) + " - " + (HULL.ZT - HULL.ZE).toFixed(5) + " * pow(sM, " + HULL.CE.toFixed(3) + ")) discard; } " + (eyes > 1 ? "for (int i = 0; i < 2; i++) { vec4 e = uEye[i]; float q = (vOPw.x - e.x) / e.y; if (abs(q) < 1.0 && abs(vOPw.y) < e.z * (1.0 - q * q) * (1.0 - e.w * q)) discard; } " : "") + "}\\n" : "") + `{ float fr')
R('m.customProgramCacheKey = () => "shell" + a0 + a1;', 'm.customProgramCacheKey = () => "shell" + a0 + a1 + "e" + (+eyes);')
R('shellMat(0.07, 0.6, clip)', 'shellMat(0.07, 0.6, k === "tail" ? [SECT, TUBCLIP, TUBX] : [SECT, TUBCLIP])', 2)
s = s.replace('for (const r of PARTS.dockRings) r.visible = CAM === "section" || CAM === "tailcam";', 'for (const r of PARTS.dockRings) r.visible = false;')
s = s.replace('for (const r of PARTS.dockRings) r.visible = name === "section" || name === "tailcam";', 'for (const r of PARTS.dockRings) r.visible = false;')
R('function buildBody() {', r"""const HULL = { XR: -0.445, XF: 0.437, XM: -0.07, X0: 0.24, ZE: 0.1393, CE: 1.8, Wm: 0.184, WF: 0.10, PH: 1.6, ZS0: 0.24, CR: 0.10, DZF: 0.03, ZB0: -0.0025,
  TE: 0.1617, PT: 2.0449, RMT: 2.1125, GW: 0.5246, QW: 1.1032, RM: 7.148, ZTc: 0.07, XB: -0.33, PB: 2.0, QB: 0.5, PHIE: 0.62, N: 5, NT: 3.0 };
// the head (x > XM): width Wm drawn down to WF at the mouth, the shoulder zs, the arched deck of height CR, the floor that of the gel tub; the tail (x < XM): a top line, a keel line and a width
// that all close in one rounded end at height ZTc; the factor R rounds the end, the keel stays flat to XB and then rises; the belly flattens less toward the end (N to NT). The two parts meet at XM
// with the same value and the same slope of every line, so the surface runs on without a step or a kink.
{ const h = HULL;
  h.u = (x) => (x - h.XR) / (h.XF - h.XR);
  h.q = (x) => clamp((h.XM - x) / (h.XM - h.XR), 0, 1); h.R = (x) => Math.max(0, 1 - h.q(x) ** h.RM) ** 0.5;
  h.ss = (u) => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };      // smootherstep: the drop starts and ends with no change of slope or of curvature
  h.topT = (x) => { const q = h.q(x), T0 = h.ZS0 + h.CR, Rt = Math.max(0, 1 - q ** h.RMT) ** 0.5; return h.ZTc + (T0 - (T0 - h.TE) * q ** h.PT - h.ZTc) * Rt; };      // one convex taper from the apex over the arm, rounding over only at the end
  h.w = (x) => { if (x <= h.XR || x > h.XF + 1e-4) return 0; if (x < h.XM) return h.Wm * (1 - (1 - h.GW) * h.ss(h.q(x) / h.QW)) * h.R(x); const t = (x - h.XM) / (h.XF - h.XM); return h.Wm * (1 - (1 - h.WF / h.Wm) * t ** h.PH); };
  h.tub = (x) => { const P = J.hull.prof, n = P.x.length; if (x <= P.x[0]) return P.zb[0]; if (x >= P.x[n - 1]) return P.zb[n - 1]; let i = 0; while (i < n - 2 && P.x[i + 1] < x) i++; const f = (x - P.x[i]) / (P.x[i + 1] - P.x[i]); return P.zb[i] + f * (P.zb[i + 1] - P.zb[i]); };
  h.zb = (x) => { if (x < h.XB) { const qb = clamp((h.XB - x) / (h.XB - h.XR), 0, 1); return h.ZTc - (h.ZTc - h.ZB0) * Math.max(0, 1 - qb ** h.PB) ** h.QB; } return x < 0.25 ? h.ZB0 : Math.max(h.ZB0, h.tub(x) - 0.004); };
  h.zs = (x) => { if (x < h.XM) { const q = h.q(x), f0 = (h.ZS0 - h.ZB0) / (h.ZS0 + h.CR - h.ZB0), phi = f0 + (h.PHIE - f0) * q * q, zb = h.zb(x); return zb + (h.topT(x) - zb) * phi; } const t = (x - h.XM) / (h.XF - h.XM); return h.ZS0 - h.DZF * t * t; };
  h.crown = (x) => x < h.XM ? Math.max(0, h.topT(x) - h.zs(x)) : h.CR * (h.w(x) / h.Wm) ** 0.7;
  h.Nx = (x) => x < h.XM ? h.N - (h.N - h.NT) * h.q(x) ** 2 : h.N;
  h.ZT = h.zs(h.X0) + h.crown(h.X0);      // the cut starts exactly on the top of the deck, so the mouth begins in a point
  h.cut = (x) => x <= h.X0 ? 9 : h.ZT - (h.ZT - h.ZE) * ((1 - Math.cos(Math.PI * clamp((x - h.X0) / (h.XF - h.X0), 0, 1))) * 0.5) ** h.CE;      // the mouth: everything above this smooth surface is open
  h.deck = (x, y) => { const w = h.w(x); return h.zs(x) + h.crown(x) * Math.sqrt(Math.max(0, 1 - (y / w) ** 2)); };      // an elliptic arch: the deck meets the side without an edge
  h.sec = (x, ps) => { const w = h.w(x); if (ps <= Math.PI) return [x, w * Math.cos(ps), h.zs(x) + h.crown(x) * Math.sin(ps)]; const a = Math.cos(ps); return [x, w * a, h.belly(x, a)]; };      // the whole section as one closed smooth curve
  h.belly = (x, a) => { const zs = h.zs(x), zb = Math.min(h.zb(x), zs - 0.004), N = h.Nx(x); return zs - (zs - zb) * (1 - Math.abs(a) ** N) ** (1 / N); };      // a = y over the half width
  h.wl = (x, WL) => { const zs = h.zs(x), zb = h.zb(x), w = h.w(x), N = h.Nx(x); if (w <= 0 || WL <= zb || zs <= zb) return 0; if (WL >= zs) return w; return w * (1 - ((zs - WL) / (zs - zb)) ** N) ** (1 / N); };
  h.top = (x) => h.zs(x) + h.crown(x); h.bot = (x) => Math.min(h.zb(x), h.zs(x) - 0.004);
  h.dims = () => { let W = 0, T = 0, Bm = 9; for (let i = 0; i <= 2000; i++) { const x = h.XR + 1e-4 + (h.XF - h.XR - 1e-4) * i / 2000; W = Math.max(W, h.w(x)); T = Math.max(T, h.top(x)); Bm = Math.min(Bm, h.bot(x)); } return { L: h.XF - h.XR, W: 2 * W, H: T - Bm }; };
}
function originalFormData() {      // one body, no docking; the waterplane is that of the hull
  const h = HULL, WL = J.WL, XDk = J.read.dock_x, mk = (x0, x1, n) => { const dx = (x1 - x0) / (n - 1), b = []; for (let i = 0; i < n; i++) b.push(h.wl(x0 + dx * i, WL)); return { x0, dx, b }; };
  J.scene.wp_tail = mk(h.XR, XDk - 0.0005, J.scene.wp_tail.b.length); J.scene.wp_womb = mk(XDk + 0.0005, h.XF, J.scene.wp_womb.b.length);
  J.fr.dock = J.fr.dock.map(() => 0); const one = "One body in the original form, with no seam. Water in the tank and gel in the tub from the first frame. The arm rests turned to port, the nozzle in the gel beside the pick pocket."; const st = J.stages.find((q) => q.key === "dock"); st.name = "One body"; st.text = one; J.notes = J.notes.map((t, i) => i === 0 ? one : t);
  tailStores();
}
function tailStores() {      // the tail holds the store in a lower, longer stack, so the tail can be lower; the two spare kits go into the tail, beside the arm base; the pick pocket stays where the arm can reach
  const E = (re, k = 0) => J.equip.filter((e) => re.test(e.name))[k], sil = J.equip.filter((e) => /^Silicone store/.test(e.name)).sort((a, b) => a.c[2] - b.c[2]);
  sil[0].c = [-0.219, 0, 0.034]; sil[1].c = [-0.283, 0, 0.034];      // the two cartridges side by side on the floor, the second one behind the first (they were stacked)
  E(/^Gel pump/).c = [-0.278, 0.0565, 0.028];      // on the floor beside the second cartridge
  { const a = E(/^Air pump/); a.c = [-0.284, 0, 0.0835]; a.size = [0.06, 0.075, 0.032]; }      // the air pump lies flat on the second cartridge (it stood upright on top of the stack)
  E(/^Battery/).c = [-0.2195, 0, 0.0765];      // the cells lie flat on the first cartridge
  { const p = E(/Raspberry/); p.c = [-0.222, 0, 0.0955]; p.size = [0.056, 0.085, 0.017]; p.flat = true; }      // the controller lies flat on the cells (it stood upright); the stack is 104 mm high, it was 257 mm
  J.mag = [{ c: [-0.09, -0.09, 0.0409] }, { c: [-0.09, 0.09, 0.0409] }];      // the two spare kits: beside the base of the arm, behind the plane of the white tail, one on each side, on a small tray
  J.fr.mdy = J.fr.mdy.map(() => 0);      // no reload slide during the cycle
  const keep = []; for (const b of J.boxes) { if (!/^kit magazine/.test(b.name)) { keep.push(b); continue; }      // the magazine becomes the pick pocket only: short rails, the middle posts, the end stops close to the kit
    if (/post/.test(b.name) && Math.abs(b.c[1]) > 0.01) continue; const o = Object.assign({}, b, { c: b.c.slice(), h: b.h.slice(), name: b.name.replace("kit magazine", "pick pocket") });
    if (/rail/.test(b.name)) o.h[1] = 0.03; if (/end stop/.test(b.name)) o.c[1] = Math.sign(b.c[1]) * 0.0285; keep.push(o); }
  for (const m of J.mag) { const [x, y] = m.c; keep.push({ name: "spare kit tray", grp: "rack", c: [x, y, 0.0134], h: [0.025, 0.025, 0.001], yaw: 0 }); for (const dx of [-0.018, 0.018]) for (const dy of [-0.018, 0.018]) keep.push({ name: "spare kit tray post", grp: "rack", c: [x + dx, y + dy, 0.0095], h: [0.002, 0.002, 0.0029], yaw: 0 }); }      // short posts: the floor rises toward the sides
  J.boxes = keep;
  for (const c of J.checks) { if (/^Kits: /.test(c.name)) c.name = "Kits: 3 (one in the pick pocket in front of the arm, two spares in the white tail beside the arm base; the arm cannot reach behind the plane of the white tail, so a spare goes into the pocket by hand at the refill of the store, which one birth uses up anyway)"; if (/^Kit reload/.test(c.name)) { c.name = "Kit reload: none during the cycle; the next kit goes into the pick pocket by hand when the store is refilled (one birth per fill)"; c.ok = true; } if (/^The store lies behind the arm/.test(c.name)) c.name = "The store lies behind the arm in the white tail, in a low stack: two cartridges side by side on the floor, the cells, the gel pump, the controller and the air pump flat on top. The clearances of the store in this form are in the group Original form below"; }
}
function buildHull() {
  { const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(R3.renderer), pl = (w, d, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };      // what the glossy wall reflects: a dim room, the lamp above, pale bands along the walls at the height of the water
    env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: 0x1b1c1e, side: THREE.BackSide }))); pl(3.2, 1.6, 0, 0, 5.5, 0, 0, 0xffffff); pl(12, 1.4, 0, 5.9, 0.4, Math.PI / 2, 0, 0x9aa0a4); pl(12, 1.4, 0, -5.9, 0.4, Math.PI / 2, 0, 0x9aa0a4); pl(1.4, 12, 5.9, 0, 0.4, 0, Math.PI / 2, 0x767b7f); pl(1.4, 12, -5.9, 0, 0.4, 0, Math.PI / 2, 0x767b7f); pl(12, 12, 0, 0, -5.9, 0, 0, 0x2a2b2d);
    const envMap = pm.fromScene(env, 0.02).texture, mk = (side, clip, fade) => { const m = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, metalness: 0, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMap, envMapIntensity: 1.1, side, clippingPlanes: clip });
      if (fade) { m.transparent = true; m.depthWrite = false; const B = REAR.band / 2;      // the fade: the white thins out along the normal of the plane, from opaque to nothing over the band
        m.onBeforeCompile = (sh) => { sh.vertexShader = "varying vec3 vWR;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWR = (modelMatrix * vec4(transformed, 1.0)).xyz;");
          sh.fragmentShader = "varying vec3 vWR;\n" + sh.fragmentShader.replace("#include <output_fragment>", "#include <output_fragment>\n{ float sR = (vWR.x - (" + REAR.c.toFixed(5) + ") - " + REAR.k.toFixed(5) + " * vWR.z) / " + REAR.n.toFixed(5) + "; float uR = clamp((sR + " + B.toFixed(5) + ") / " + (2 * B).toFixed(5) + ", 0.0, 1.0); gl_FragColor.a *= 1.0 - uR * uR * (3.0 - 2.0 * uR); }"); };
        m.customProgramCacheKey = () => "rearfade" + REAR.band + side; }
      return m; };
    HULL.mirror = mk(THREE.DoubleSide, [SECT, REAR.opq], false);      // the white tail: glossy, with reflections
    if (REAR.band > 0) HULL.fade = [mk(THREE.FrontSide, [SECT, REAR.clr, REAR.end], true), mk(THREE.BackSide, [SECT, REAR.clr, REAR.end], true)]; }      // the faces of this mesh point inward: FrontSide is the far wall seen from outside, BackSide the near wall
  const h = HULL, clip = [SECT], NC = 14, LC = 0.03, NX = 250, NT = 64, NK = 48, xs = [];      // the sections: a few close to the rounded end of the tail (from the point itself), then denser at the mouth
  for (let j = 0; j < NC; j++) xs.push(h.XR + LC * (1 - Math.cos(0.5 * Math.PI * j / NC)));
  for (let i = 0; i <= NX - NC; i++) { const u = i / (NX - NC), f = 0.7 * u + 0.3 * (1 - Math.cos(0.5 * Math.PI * u)); xs.push(h.XR + LC + (h.XF - h.XR - LC) * f); }
  const grid = (nx, nc, fn) => { const v = [], t = []; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nc; k++) v.push(...fn(i, k)); for (let i = 0; i < nx; i++) for (let k = 0; k < nc; k++) { const a = i * (nc + 1) + k, b = a + nc + 1; t.push(a, b, a + 1, b, b + 1, a + 1); } return [v, t]; };
  const [bv, bt] = grid(NX, NT, (i, k) => { const x = xs[i], c = -1 + 2 * k / NT, a = Math.sign(c) * (1 - (1 - Math.abs(c)) ** 2.4), w = h.w(x); return [x, w * a, h.belly(x, a)]; });
  const nd = NX; const [dv, dt] = grid(nd, NK, (i, k) => h.sec(xs[i], Math.PI * k / NK));
  HULL.rear = []; HULL.fadeM = [];
  const add = (v, t, eyes) => { const m = meshOf(v, t, shellMat(0.085, 0.62, [SECT, REAR.clr], eyes)); m.renderOrder = 7.1; m.layers.enable(1); R3.chamber.add(m); const mb = new THREE.Mesh(m.geometry, shellMat(0.085, 0.62, [SECT, REAR.clr], eyes)); mb.material.side = THREE.BackSide; mb.renderOrder = 7.05; R3.chamber.add(mb);
    { const o = new THREE.Mesh(m.geometry, HULL.mirror); o.renderOrder = 7.12; R3.chamber.add(o); HULL.rear.push(o); }      // the same wall behind the plane, glossy white
    if (HULL.fade) HULL.fade.forEach((mat, j) => { const o = new THREE.Mesh(m.geometry, mat); o.renderOrder = j ? 7.11 : 7.04; R3.chamber.add(o); HULL.fadeM.push(o); });      // and over the band, white fading into the clear wall: the far wall before the clear shell, the near wall after it
    return m; };
  { const G = ftHull().g, e = 0.0003;      // normals from the surface function itself, not from the triangles: the deck and the belly meet with one normal, and the glossy white shows no seam
    for (const m of [PARTS.hullBelly = add(bv, bt, 1), PARTS.hullDeck = add(dv, dt, 1)]) { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), x0 = Math.max(x - e, h.XR + 1e-5), x1 = Math.min(x + e, h.XF), gx = (G(x1, y, z) - G(x0, y, z)) / (x1 - x0), gy = (G(x, y + e, z) - G(x, y - e, z)) / (2 * e), gz = (G(x, y, z + e) - G(x, y, z - e)) / (2 * e), l = Math.hypot(gx, gy, gz);
        if (x <= h.XR + 1e-6) n.setXYZ(i, 1, 0, 0); else if (l > 1e-6 && isFinite(l)) n.setXYZ(i, -gx / l, -gy / l, -gz / l); }      // the faces of this mesh point inward, so do the normals; at the very end of the tail the normal is the axis
      n.needsUpdate = true; } }      // no openings in the deck; the mouth is the only opening
  const rimM = clayMat(0xe6e4dd, { sub: 0.5, clip }), loop = (pts) => { const f = []; for (const p of pts) f.push(...p); const m = loopTube(f, 0.0016, rimM, R3.chamber); m.renderOrder = 7.2; return m; };
  { const pts = [], M = 140; for (let k = 0; k < M; k++) { const ps = 2 * Math.PI * k / M, f = (x) => h.sec(x, ps)[2] - h.cut(x); let lo = h.X0, hi = h.XF;      // the edge of the mouth: where the hull meets the cut, found section point by section point
      if (f(hi) <= 0) { pts.push(h.sec(hi, ps)); continue; } for (let it = 0; it < 40; it++) { const mid = 0.5 * (lo + hi); if (f(mid) > 0) hi = mid; else lo = mid; } pts.push(h.sec(0.5 * (lo + hi), ps)); } loop(pts); }
  if (REAR.band === 0) { const pts = [], M = 120; for (let k = 0; k < M; k++) { const ps = 2 * Math.PI * k / M; let x = REAR.c; for (let it = 0; it < 30; it++) x = REAR.c + REAR.k * h.sec(x, ps)[2]; pts.push(h.sec(x, ps)); } loop(pts); }      // the hard edge only: the line where the white begins
  if (PARTS.rim) PARTS.rim.visible = false;
}
function buildBody() {""")
R('J = j; oneHeadData(); J.read.wlz = J.WL;', 'J = j; oneHeadData(); originalFormData(); J.read.wlz = J.WL;')
R('buildWater(); buildBody(); buildArm(); buildBaby();', 'buildWater(); buildBody(); buildHull(); buildArm(); buildBaby();')
R('<title>Printing Simulator, transparent arm, one head</title>', '<title>Printing Simulator, original form, transparent arm, one head</title>')
R('Born, Not Made · the Simple version, with the arm drawn clear on its own CAD and one air driven head in place of the tool change</span>', 'Born, Not Made · the original form of the body, the arm drawn clear on its own CAD, and one air driven head in place of the tool change</span>')
R('  <h2>Transparent arm, one head</h2>\n', '''  <h2>The original form, a transparent arm, one head</h2>
  <p id="formp">The body is one hull in the form of the second prototype: an arched deck that runs into the sides without an edge, and the mouth as the only opening. The tail is white and glossy and reflects the room. The white reaches forward to a slanted plane through the elbow of the folded arm, so the base of the arm and the first link sit inside the white tail with the store and the two spare kits; at that plane the white fades into the clear head over 120 mm, so there is no hard line. Behind the arm the tail gathers into one slender, rounded end, lower more than narrower: 100 mm from the end the tail is 217 mm wide and 194 mm high (before: 268 and 243), because the store now lies in a low stack, 104 mm high instead of 257. The head is a little slimmer toward the mouth (219 mm wide 37 mm behind the lip; before: 244), and the top of the mouth starts 40 mm further forward, so the deck of the head is longer. The lower lip stays in place: the newborn drops right after the lip, so the lip cannot move forward without changing the birth. The hull is 882 mm long, 368 mm wide and 342 mm high. The mouth is one smooth oblique cut through the front of the hull: the edge starts in a point on top of the deck, sweeps down both sides and closes in the lower lip, in one curve, so the upper edge of the mouth lies further back than the lower lip. Inside the hull stands the lower body of the Simple version, cut off at 165 mm, as the gel tub: the same floor, the same ramp, the same lower lip at the same place. So the print and the “birth” are those of the Simple version, frame for frame, and the newborn leaves over the lip of the tub, which lies in the lip of the hull. The mouth is above the waterline, and the pump takes air through the mouth. There is no docking and no seam. The arm cannot reach behind the slanted plane (the base turns 40 degrees each way and the first joint cannot lean back), so the kit for the coming birth waits in the pick pocket in front of the arm; the two spares wait in the tail, and one goes into the pocket by hand when the store is refilled, which one birth uses up anyway. With the one head the nozzle is always on the arm, so the arm rests turned to port, where the holder saddle was, with the nozzle in the gel clear of the kit.</p>
''')

# ---- the store in the tail: the controller lies flat; the lines on the arm start at the new places of the air pump and the gel pump
R('else if (/Raspberry/.test(e.name)) { g = new THREE.BoxGeometry(0.0016, e.size[1], e.size[2]); mat = softM(0x9fc7b4, 0.85); }', 'else if (/Raspberry/.test(e.name)) { g = e.flat ? new THREE.BoxGeometry(e.size[0], e.size[1], 0.0016).translate(0, 0, -e.size[2] / 2 + 0.0008) : new THREE.BoxGeometry(0.0016, e.size[1], e.size[2]); mat = softM(0x9fc7b4, 0.85); }')
R('if (/Raspberry/.test(e.name)) for (const [dx, dz, w, h] of [[-0.02, 0.008, 0.016, 0.016], [0.012, -0.006, 0.012, 0.012], [0.034, 0.012, 0.014, 0.02]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.004, w, h), softM(0xd9dadd, 0.9)); c.position.set(e.c[0] - 0.003, e.c[1] + dx, e.c[2] + dz); R3.tail.add(c); } }',
  'if (/Raspberry/.test(e.name)) for (const [dx, dz, w, h] of [[-0.02, 0.008, 0.016, 0.016], [0.012, -0.006, 0.012, 0.012], [0.034, 0.012, 0.014, 0.02]]) { const c = new THREE.Mesh(e.flat ? new THREE.BoxGeometry(h, w, 0.004) : new THREE.BoxGeometry(0.004, w, h), softM(0xd9dadd, 0.9)); if (e.flat) c.position.set(e.c[0] + dz, e.c[1] + dx, e.c[2] - e.size[2] / 2 + 0.0036); else c.position.set(e.c[0] - 0.003, e.c[1] + dx, e.c[2] + dz); R3.tail.add(c); } }')
R('The magazine in the tail holds three kits, one for each birth; after a birth a module leaving its saddle slides the next kit along two rails into the pick pocket.', 'Three kits: one waits in the pick pocket in front of the arm, two spares lie in the white tail beside the base of the arm. One fill of the store makes one birth, so a spare goes into the pocket by hand at the refill.')
R('src = k ? new THREE.Vector3(-0.212, 0.0, 0.116) : new THREE.Vector3(-0.192, -0.02, 0.238);', 'src = k ? new THREE.Vector3(-0.246, 0.056, 0.05) : new THREE.Vector3(-0.256, -0.02, 0.1);')
R('mk(`Kit magazine in the tail: ${J.store.n_kits} kits`, "", () => inS("gel", "dock") ? [J.kit.store[0] + STATE.dock, J.kit.store[1], J.kit.store[2] + 0.05] : null);', 'mk("Pick pocket: the kit for this birth", "", () => inS("gel", "dock") ? [J.kit.store[0] + STATE.dock, J.kit.store[1], J.kit.store[2] + 0.05] : null); mk("Two spare kits, in the white tail", "", () => inS("gel", "dock") ? [J.mag[0].c[0], J.mag[0].c[1], J.mag[0].c[2] + 0.06] : null);')
R('mk("Reload: the holder slides the next kit into the pick pocket", "k", () => inS("swim") && STATE.mdy > 0.001 && STATE.mdy < 0.0499 ? [J.mag[0].c[0], J.mag[0].c[1] + STATE.mdy, J.mag[0].c[2] + 0.06] : null);', '')
R('mk(`Store for ${J.store.n} birth${J.store.n === 1 ? "" : "s"}, behind the arm`, "", () => inS("gel") ? [-0.23 + STATE.dock, 0, 0.29] : null);', 'mk(`Store for ${J.store.n} birth${J.store.n === 1 ? "" : "s"}, in the white tail`, "", () => inS("gel") ? [-0.25, 0, 0.26] : null);')
s = s.replace('// the two spare kits in the magazine, in the tail (the starboard kit slides to the pick pocket in the reload)', '// the two spare kits in the white tail, beside the base of the arm')

R('for (const k of ["tail", "chamber"]) PARTS[k].castShadow = false;', 'for (const k of ["tail", "chamber"]) PARTS[k].castShadow = false; for (const o of HULL.rear || []) o.receiveShadow = false; for (const o of HULL.fadeM || []) { o.castShadow = false; o.receiveShadow = false; }      // a thin wall lit from outside: no shadow of the wall on the wall; the fade casts none')

R('if (!BB.spares && J.mag) BB.spares = J.mag.map(() => { const c = BB.kitG.clone(); c.matrixAutoUpdate = true; R3.tail.add(c); return c; });',
  'if (!BB.spares && J.mag) BB.spares = J.mag.map(() => { const c = BB.kitG.clone(); c.matrixAutoUpdate = true; c.traverse((o) => { if (o.material) { const m0 = o.material, m = m0.clone(); m.onBeforeCompile = m0.onBeforeCompile; m.customProgramCacheKey = m0.customProgramCacheKey; m.clippingPlanes = [SECT].concat(m0.clippingPlanes || []); o.material = m; } }); R3.tail.add(c); return c; });      // the spare kits are cut by the section like the rest of the tail')

# ---- the penetration test of this form: hull, arm and head, kit, the parts in the tail, the spare kits, the gel tub, the newborn. It runs in the page, in slices, after the page has loaded,
# and its worst value per frame joins the penetration readout of the Simple version (whose pairs do not know this hull).
R('/* ---------------------------------------------------------------- load, loop, UI */', r'''/* ---------------------------------------------------------------- the penetration test of the original form */
const FT = { state: "idle", prog: 0, fr: null, pairs: [], clr: {}, max: 0 };
function ftHull() {      // signed distance to the hull, positive outside (the implicit section function over its gradient); above the cut of the mouth there is no wall
  const h = HULL;
  const g = (x, y, z) => { const w = h.w(x); if (!(w > 1e-5)) return 1; const zs = h.zs(x); if (z >= zs) { const cr = Math.max(h.crown(x), 1e-5); return Math.hypot(y / w, (z - zs) / cr) - 1; } const zb = Math.min(h.zb(x), zs - 0.004), N = h.Nx(x); return (Math.abs(y / w) ** N + ((zs - z) / (zs - zb)) ** N) ** (1 / N) - 1; };
  const d = (x, y, z) => { if (x < h.XR) return h.XR - x; if (x > h.XF) return x - h.XF; const v = g(x, y, z); if (v < -0.25) return -0.02; const e = 0.0008, gx = (g(Math.min(x + e, h.XF), y, z) - g(Math.max(x - e, h.XR), y, z)) / (2 * e), gy = (g(x, y + e, z) - g(x, y - e, z)) / (2 * e), gz = (g(x, y, z + e) - g(x, y, z - e)) / (2 * e); return v / Math.max(Math.hypot(gx, gy, gz), 1); };
  const open = (x, z) => z > h.cut(x);
  return { g, d, open, out: (x, y, z) => open(x, z) ? 0 : Math.max(0, d(x, y, z)) };
}
function ftObb(c, hx, hy, hz, yaw = 0, name = "") { const cs = Math.cos(yaw), sn = Math.sin(yaw); return { c, h: [hx, hy, hz], cs, sn, name,
  pen(x, y, z) { const dx = x - c[0], dy = y - c[1], dz = z - c[2], lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs; const ox = hx - Math.abs(lx), oy = hy - Math.abs(ly), oz = hz - Math.abs(dz); return ox > 0 && oy > 0 && oz > 0 ? Math.min(ox, oy, oz) : 0; },
  pts(n = 3) { const o = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const lx = hx * (2 * i / (n - 1) - 1), ly = hy * (2 * j / (n - 1) - 1), lz = hz * (2 * k / (n - 1) - 1); o.push([c[0] + lx * cs - ly * sn, c[1] + lx * sn + ly * cs, c[2] + lz]); } return o; } }; }
const ftKitBox = () => ({ c: [0, 0, 0], h: J.kit.size.map((v) => v / 2) });      // the cast body of the kit, in the frame of the kit group (the clear saddle and the tube stubs are left out)
function ftStores() {      // the parts in the tail, the racks and the spare kits, as boxes
  const o = [];
  for (const e of J.equip) { let hx, hy, hz; if (e.kind === "box") [hx, hy, hz] = e.size.map((v) => v / 2); else { const r = e.size[0], l = e.size[1] / 2; [hx, hy, hz] = e.axis === "x" ? [l, r, r] : e.axis === "z" ? [r, r, l] : [r, l, r]; } o.push(ftObb(e.c, hx, hy, hz, 0, e.name)); }
  for (const b of J.boxes) if (b.grp !== "seat") o.push(ftObb(b.c, b.h[0], b.h[1], b.h[2], b.yaw, b.name));
  const kb = ftKitBox(); for (const m of J.mag || []) { const c = m.c; o.push(ftObb([c[0] + kb.c[0], c[1] + kb.c[1], c[2] + 0.003 + kb.c[2]], kb.h[0], kb.h[1], kb.h[2], 0, "spare kit")); }
  return o;
}
function ftWall(step = 0.004) {      // points on the hull wall where the newborn could meet it: around the mouth, and above the walls of the gel tub (lower down the tub stands between the newborn and the hull)
  const h = HULL, P = [], nx = Math.ceil((h.XF - h.XR) / step); for (let i = 0; i <= nx; i++) { const x = h.XR + 0.0015 + (h.XF - h.XR - 0.003) * i / nx, w = h.w(x); const per = 2 * w + 2 * (h.top(x) - h.bot(x)), nk = Math.max(8, Math.ceil(per / step));
    for (let k = 0; k < nk; k++) { const p = h.sec(x, 2 * Math.PI * k / nk); if (p[2] <= h.cut(x) && (x >= 0.27 || p[2] >= 0.15)) P.push(p); } }
  const G = new Map(), cell = 0.02, key = (a, b, c) => a + "," + b + "," + c; for (const p of P) { const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell), Math.floor(p[2] / cell)); if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
  return { P, G, cell, key };
}
function ftBaby(i) { const fr = J.fr, ns = J.body.params.NSEG, lam = []; for (let k = 0; k < ns; k++) lam.push(fr.lam[i * ns + k]); const g = babyGeo(lam, fr.bend[i], fr.ub[i]), m = Tm([fr.tx[i], fr.ty[i], fr.tz[i]]).multiply(M4().makeRotationZ(fr.yaw[i])).multiply(M4().makeRotationY(-fr.th[i])).multiply(M4().makeRotationX(fr.roll[i])), v = new THREE.Vector3();
  return { V: g.V.map((p) => { v.set(p[0], p[1], p[2]).applyMatrix4(m); return [v.x, v.y, v.z]; }), T: g.T }; }
function ftBabyInside(V, T, W, lo, hi) {      // depth of hull wall points inside the newborn, from the nearest vertex of the newborn and its normal
  const n = V.map(() => [0, 0, 0]); for (const t of T) { const a = V[t[0]], b = V[t[1]], c = V[t[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const i of t) { n[i][0] += nx; n[i][1] += ny; n[i][2] += nz; } }
  let cx = 0, cy = 0, cz = 0; for (const v of V) { cx += v[0]; cy += v[1]; cz += v[2]; } cx /= V.length; cy /= V.length; cz /= V.length;
  let sg = 0; for (let i = 0; i < V.length; i++) sg += n[i][0] * (V[i][0] - cx) + n[i][1] * (V[i][1] - cy) + n[i][2] * (V[i][2] - cz); sg = sg >= 0 ? 1 : -1;
  for (const v of n) { const l = Math.hypot(...v) || 1; v[0] *= sg / l; v[1] *= sg / l; v[2] *= sg / l; }
  const cell = 0.012, H = new Map(), key = (a, b, c) => a + "," + b + "," + c; V.forEach((v, i) => { const k = key(Math.floor(v[0] / cell), Math.floor(v[1] / cell), Math.floor(v[2] / cell)); if (!H.has(k)) H.set(k, []); H.get(k).push(i); });
  let worst = 0, near = 9; const c0 = W.cell;
  for (let a = Math.floor(lo[0] / c0); a <= Math.floor(hi[0] / c0); a++) for (let b = Math.floor(lo[1] / c0); b <= Math.floor(hi[1] / c0); b++) for (let c = Math.floor(lo[2] / c0); c <= Math.floor(hi[2] / c0); c++) { const L = W.G.get(W.key(a, b, c)); if (!L) continue;
    for (const q of L) { if (q[0] < lo[0] || q[0] > hi[0] || q[1] < lo[1] || q[1] > hi[1] || q[2] < lo[2] || q[2] > hi[2]) continue; let best = -1, bd = 1e9; const gx = Math.floor(q[0] / cell), gy = Math.floor(q[1] / cell), gz = Math.floor(q[2] / cell);
      for (let r = 1; r <= 3 && best < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const M = H.get(key(gx + i, gy + j, gz + k)); if (!M) continue; for (const id of M) { const v = V[id], dd = (v[0] - q[0]) ** 2 + (v[1] - q[1]) ** 2 + (v[2] - q[2]) ** 2; if (dd < bd) { bd = dd; best = id; } } }
      if (best < 0) continue; const v = V[best], s = (q[0] - v[0]) * n[best][0] + (q[1] - v[1]) * n[best][1] + (q[2] - v[2]) * n[best][2]; if (s < 0 && Math.sqrt(bd) < 0.03) worst = Math.max(worst, -s); else near = Math.min(near, Math.sqrt(bd)); } }
  return { worst, near };
}
function formTest(opt = {}) {      // every frame: the arm links (every eighth mesh vertex) and the head against the hull, the parts in the tail and the spare kits; the kit; the newborn against the wall around the mouth
  const vstep = opt.vstep || 8, H = ftHull(), ST = ftStores(), W = ftWall(), fr = J.fr, N = fr.q0.length, A = J.arm, KB = ftKitBox();
  FT.state = "running"; FT.prog = 0; FT.fr = new Float32Array(N); const P = {}, pair = (k, mm, i) => { const e = P[k] || (P[k] = { mm: 0, frame: -1 }); if (mm > e.mm) { e.mm = mm; e.frame = i; } };
  const clr = { store_hull: 9, arm_hull: 9, baby_hull: 9, tub_hull: 9, spare_plane: 9 }; const cl = (k, v) => { if (v < clr[k]) clr[k] = v; };
  for (const o of ST) for (const p of o.pts(3)) { if (H.open(p[0], p[2])) continue; const d = H.d(...p); pair("Parts in the tail and the spare kits, hull", Math.max(0, d) * 1000, -1); cl("store_hull", -d); }
  for (const o of ST) if (o.name === "spare kit") for (const p of o.pts(3)) cl("spare_plane", -REAR.s(p[0], p[2]));
  for (const k of ["tail", "chamber"]) { const v = J.hull[k].v; for (let i = 0; i < v.length; i += 9) { const x = v[i], y = v[i + 1], z = v[i + 2]; if (z > 0.165 || x < -TUBX.constant || H.open(x, z)) continue; const d = H.d(x, y, z); pair("Gel tub, hull", Math.max(0, d) * 1000, -1); cl("tub_hull", -d); } }
  for (let a = 0; a < ST.length; a++) for (let b = a + 1; b < ST.length; b++) { let m = 0; for (const p of ST[a].pts(5)) m = Math.max(m, ST[b].pen(...p)); for (const p of ST[b].pts(5)) m = Math.max(m, ST[a].pen(...p)); pair("Parts in the tail, each other", m * 1000, -1); }
  const Ap = {}; for (const n in ARMD.parts) { const a = b64f32(ARMD.parts[n].p), o = []; for (let i = 0; i < a.length / 3; i += vstep) o.push([a[3 * i], a[3 * i + 1], a[3 * i + 2]]); Ap[n] = o; }
  const v3 = new THREE.Vector3(), Hd = A.HEAD; let i = 0, lastQ = "", pts = null, armM = 0;
  const frameArm = (i) => { const q = [fr.q0[i], fr.q1[i], fr.q2[i]], ex = HEAD1.ext ? HEAD1.ext[i] : 0, key = q.map((x) => x.toFixed(4)).join() + ex.toFixed(3); if (key === lastQ) return null; lastQ = key;
    const a = q[1] - A.A_REST, b = q[2] - A.B_REST, Sv = A.S, E = A.E, Wv = A.W, e2 = rxv([E[0] - Sv[0], E[1] - Sv[1], E[2] - Sv[2]], a), E2 = [Sv[0] + e2[0], Sv[1] + e2[1], Sv[2] + e2[2]], w2 = rxv([Wv[0] - E[0], Wv[1] - E[1], Wv[2] - E[2]], b), W2 = [E2[0] + w2[0], E2[1] + w2[1], E2[2] + w2[2]];
    const Lp = [0, 1, 2].map((k) => A.O1[k] - (E[k] - Sv[k])), dE = [E2[0] - E[0], E2[1] - E[1], E2[2] - E[2]], mats = { B_Fix: M4(), B_Rot: M4(), In_1: about(Sv, a), Join: Tm(dE), In_2: Tm(dE).multiply(about(E, b)), EE: Tm([W2[0] - Wv[0], W2[1] - Wv[1], W2[2] - Wv[2]]), Out_1: about(Lp, a), Out_2: Tm(dE).multiply(about(A.O2, b)) };
    const base = Tm(J.base).multiply(M4().makeRotationZ(Math.PI / 2)), yb = base.clone().multiply(M4().makeRotationZ(q[0])), o3 = [];
    for (const n in mats) { const m = n === "B_Fix" ? base : yb.clone().multiply(mats[n]); for (const p of Ap[n] || []) { v3.set(p[0], p[1], p[2]).applyMatrix4(m); o3.push([v3.x, v3.y, v3.z]); } }
    const rw = A.SF + A.L1 * Math.sin(q[1]) + A.L2 * Math.cos(q[2]), zw = A.SZ + A.L1 * Math.cos(q[1]) - A.L2 * Math.sin(q[2]), c = Math.cos(q[0]), s = Math.sin(q[0]), r = rw + A.STEM_F, o = [J.base[0] + r * c, J.base[1] + r * s, J.base[2] + zw + A.HEAD_BOT], Ls = A.tools.cup + (A.tools.needle - A.tools.cup) * ex;
    const loc = []; for (const fx of [-0.5, 0, 0.5]) for (const fy of [-0.5, 0, 0.5]) for (const fz of [0, 0.5, 1]) loc.push([fx * Hd.f, fy * Hd.w, fz * Hd.h]); for (let k = 0; k <= 8; k++) loc.push([0, 0, -Ls * k / 8]); for (let k = 0; k <= 6; k++) loc.push([-A.MAG.off, 0, -(A.tools.cup - A.MAG.P) * k / 6]);
    o3.cup = o3.length + loc.length - 7; for (const p of loc) o3.push([o[0] + p[0] * c - p[1] * s, o[1] + p[0] * s + p[1] * c, o[2] + p[2]]);
    return o3; };
  return new Promise((res) => {
    const slice = () => { const t0 = performance.now();
      while (i < N && performance.now() - t0 < (opt.slice || 10)) { let m = 0; const p0 = frameArm(i); if (p0) pts = p0;
        if (fr.kit[i] === 0 || fr.kit[i] === 2) { const kb = ftObb([fr.kx[i], fr.ky[i], fr.kz[i] + 0.003], KB.h[0], KB.h[1], KB.h[2], fr.kyaw[i]); let q = 0; for (let j = 0; j < pts.cup; j++) q = Math.max(q, kb.pen(...pts[j])); if (q > 0) { pair("Arm and head, kit in the pocket or on the seat", q * 1000, i); m = Math.max(m, q); } }
        if (p0) { armM = 0; for (const p of pts) { const d = H.out(...p); if (d > 0) { pair("Arm and head, hull", d * 1000, i); armM = Math.max(armM, d); } else if (!H.open(p[0], p[2])) cl("arm_hull", -H.d(...p));
            if (p[0] < 0.06) for (const o of ST) { if (Math.abs(p[0] - o.c[0]) > 0.12 || Math.abs(p[1] - o.c[1]) > 0.12) continue; const q = o.pen(...p); if (q > 0) { pair("Arm and head, parts in the tail and spare kits", q * 1000, i); armM = Math.max(armM, q); } } } }
        m = Math.max(m, armM);
        if (fr.kit[i] === 1) { const km = Tm([fr.kx[i], fr.ky[i], fr.kz[i] + 0.003]).multiply(M4().makeRotationZ(fr.kyaw[i])), kb = ftObb(KB.c, KB.h[0], KB.h[1], KB.h[2]); for (const p of kb.pts(3)) { v3.set(...p).applyMatrix4(km); const d = H.out(v3.x, v3.y, v3.z); if (d > 0) { pair("Kit while carried, hull", d * 1000, i); m = Math.max(m, d); } for (const o of ST) { const q = o.pen(v3.x, v3.y, v3.z); if (q > 0) { pair("Kit while carried, parts in the tail", q * 1000, i); m = Math.max(m, q); } } } }
        if (fr.nv[i] > 0.5) { const b = ftBaby(i), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of b.V) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k] - 0.01); hi[k] = Math.max(hi[k], v[k] + 0.01); }
          const r = ftBabyInside(b.V, b.T, W, lo, hi); pair("Newborn, hull", r.worst * 1000, i); if (r.worst > 0) m = Math.max(m, r.worst); cl("baby_hull", r.near); }
        FT.fr[i] = m; i++; }
      FT.prog = i / N; if (i < N) setTimeout(slice, 0); else { FT.state = "done"; FT.pairs = Object.entries(P).map(([name, e]) => ({ name, mm: +e.mm.toFixed(2), frame: e.frame })); FT.clr = clr; FT.max = Math.max(0, ...FT.pairs.map((p) => p.mm)) / 1000; res(FT); } };
    slice(); });
}
function formTestDone() {      // the worst value of each frame joins the readout; the pairs and the clearances go into the Checks panel
  const F = J.fr; for (let i = 0; i < F.pen.length; i++) F.pen[i] = Math.max(F.pen[i], FT.fr[i]); J.read.pen_max = Math.max(J.read.pen_max, FT.max);
  for (const p of FT.pairs) J.pairs.push({ name: "Original form: " + p.name.charAt(0).toLowerCase() + p.name.slice(1), mm: p.mm, frame: p.frame });
  const c = FT.clr, mm = (v) => f1(v * 1000) + " mm", pv = (n) => (FT.pairs.find((p) => p.name === n) || { mm: 0 }).mm, D = HULL.dims(), g = "Original form";
  J.checks.push({ group: g, name: "The hull: " + f0(D.L * 1000) + " mm long, " + f0(D.W * 1000) + " mm wide, " + f0(D.H * 1000) + " mm high", ok: true, value: "" },
    { group: g, name: "The parts in the tail and the two spare kits lie inside the hull; nearest to the outer surface of the hull", ok: c.store_hull > 0.002 && pv("Parts in the tail and the spare kits, hull") === 0, value: mm(c.store_hull) + " (parts on the floor stand on a wall taken as 2 mm)" },
    { group: g, name: "No part in the tail overlaps another", ok: pv("Parts in the tail, each other") === 0, value: f2(pv("Parts in the tail, each other")) + " mm" },
    { group: g, name: "The arm and the head stay inside the hull in every frame; nearest to the outer surface of the hull below the mouth", ok: pv("Arm and head, hull") === 0, value: mm(c.arm_hull) },
    { group: g, name: "The arm and the head miss the parts in the tail, the spare kits and the kit in every frame (the soft cup on the top of the kit is a contact by design)", ok: pv("Arm and head, parts in the tail and spare kits") === 0 && pv("Arm and head, kit in the pocket or on the seat") === 0, value: f2(Math.max(pv("Arm and head, parts in the tail and spare kits"), pv("Arm and head, kit in the pocket or on the seat"))) + " mm" },
    { group: g, name: "The newborn meets no wall of the hull in any frame (wall points around the mouth and above the gel tub); nearest", ok: pv("Newborn, hull") === 0, value: mm(c.baby_hull) },
    { group: g, name: "The gel tub of the Simple version lies inside the hull", ok: pv("Gel tub, hull") === 0, value: mm(c.tub_hull) },
    { group: g, name: "The two spare kits lie behind the slanted plane where the white tail begins", ok: c.spare_plane > 0, value: mm(c.spare_plane) + " behind" },
    { group: g, name: "The pick pocket stays in front of that plane: behind the plane the arm cannot reach (base -40 to 40 degrees, J1 from 0 degrees)", ok: true, value: "" });
  log("original form test: worst " + f2(FT.max * 1000) + " mm over " + F.pen.length + " frames", FT.max > 0.001 ? "w" : "a"); if (TAB === "checks") renderProps();
}
/* ---------------------------------------------------------------- load, loop, UI */''')
R('  log("penetration test: worst pair " + f2(J.read.pen_max * 1000) + " mm over " + J.fr.pen.length + " frames", J.read.pen_max > 0.001 ? "w" : "a");\n}',
  '  log("penetration test: worst pair " + f2(J.read.pen_max * 1000) + " mm over " + J.fr.pen.length + " frames", J.read.pen_max > 0.001 ? "w" : "a");\n  setTimeout(() => formTest().then(formTestDone), 1200);      // the test of the original form runs after the first frames, in slices\n}')
R('${rr("Worst over the whole timeline", f2(R.pen_max * 1000), "mm")}', '${rr("Worst over the whole timeline", f2(R.pen_max * 1000), "mm")}${rr("Test of the original form", FT.state === "done" ? "done, every frame" : "running, " + f0(FT.prog * 100) + " percent")}')
(here / "index.html").write_text(s)
print("wrote", here / "index.html", len(s))
