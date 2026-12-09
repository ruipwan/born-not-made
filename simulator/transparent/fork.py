#!/usr/bin/env python3
"""Builds simulator/transparent/index.html as a fork of simulator/simple/index.html.

The Simple version stays the single source: body, DexArm link meshes, print and "birth" are read from ../simple/.
This fork changes two things only:
  1. the arm is drawn in clear material, part for part on the original link meshes; the three joint motors, their reducers, encoders and the board stay opaque;
  2. no tool change: one head on the arm does the pick, the print and the air, on one air pump with one three way valve. The two saddles are gone.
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
  <p>This page is the Simple version with two changes. First, the arm is the same Rotrics DexArm, on the same link meshes, drawn in clear material part for part; only the three joint motors with their reducers and encoders, and the board, stay opaque. Nothing of the form is changed.</p>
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
  for (const [a, b] of [[210, 336], [490, 704], [994, 1206], [1790, 1928]]) for (const k of ["q0", "q1", "q2"]) { const va = F[k][a], vb = F[k][b]; for (let i = a + 1; i < b; i++) F[k][i] = va + (vb - va) * sm((i - a) / (b - a)); }
  HEAD1.ext = new Float32Array(N); for (let i = 0; i < N; i++) HEAD1.ext[i] = sm((i - 520) / 150) * (1 - sm((i - 994) / 90));      // the stem is long while the silicone side is under pressure
  F.tool = F.tool.map(() => 1); F.pP = F.pP.map(() => 0); F.pN = F.pN.map(() => 0);
  J.boxes = J.boxes.filter((b) => !/saddle/.test(b.name));
  for (const e of J.equip) { if (/^Stepper and screw/.test(e.name)) e.name = e.grp = "Three way valve: pump out to the silicone cartridges, or to the nozzle"; if (/^Air pump/.test(e.name)) e.name = e.grp = "Air pump: pump in, pump out, release (the class of the pneumatic kit of the arm, about 35 kPa)"; if (/^Silicone store/.test(e.name)) e.name = e.grp = "Silicone store, part A and part B: two cartridges of 127 mL, pressed by air"; }
  const st = (k) => J.stages.find((q) => q.key === k); st("change").name = "To the print"; st("change").text = "No tool change. The head that set the kit turns to the print; the valve turns to the silicone and the stem stretches."; st("cure").name = "Cure"; st("cure").text = "The silicone cures in the gel. One puff clears the nozzle, the stem is short again, and the same head waits at the valve of the newborn.";
  const nt = { 3: "The arm folds back into the tail. The one head stays on the arm.", 4: "The arm turns straight to the kit: no saddle, no module to fetch.", 5: "The head comes down beside the kit, the soft cup over its top.", 6: "The cup lands on the top of the kit, which waits in the gel in front of the arm.", 7: "The cup lands on the top of the kit.", 8: "Pump in: the cup holds the kit.", 11: "Release: the kit stays on the seat, held by the gel; the head lifts clear.",
    12: "No tool change: the same head turns to the print.", 13: "The valve turns to the silicone side.", 14: "Pump out: the pressure that will push the silicone stretches the stem.", 15: "The stem is long: the nozzle reaches the lowest layer and the head stays above the gel.", 16: "The head moves to the start of the print.", 17: "The nozzle is in the gel.", 18: "The nozzle moves forward through the gel to the print.",
    20: "The silicone cures in the gel (75 minutes at room temperature). The valve turns to the air side, one puff clears the nozzle, and the stem is short again.", 21: "The same head now carries the air: pump out, through the valve, through the nozzle.", 22: "The head moves forward to the newborn.", 23: "The nozzle goes to the valve on the tail end of the newborn.", 25: "The nozzle presses the tail end down in the gel: the nose rises above the lip of the opening.",
    26: "Push while inflating: the arm pushes the tail end forward to the edge of its reach while air comes in through the nozzle; the front stories pass the mouth and open, the rear stories stay inside the head, partly folded.", 27: "At full reach the arm holds the nozzle in the valve and fills the newborn to 60 percent of its full gas volume, on purpose: full, the body might not pass the mouth. The creases stay partly visible.", 28: "The head keeps the nozzle in the valve at the edge of its reach while the gas settles; then the nozzle lets go.",
    30: "Reload for the next birth: the next kit is slid along the two rails into the pick pocket. The magazine held three kits; two are left.", 31: "The newborn floats free in front of the mouth, folded and wrinkled (26 percent of the grown gas volume); the arm folds back into the tail, the head still on it." };
  J.notes = J.notes.map((t, i) => nt[i] || t.replace(/the needle lets go/g, "the nozzle lets go"));
  for (const d of J.deriv) if (d.name === "Tools, all in the tail") { d.name = "One head, no tool change"; d.value = "a nozzle on a bellows stem and a soft cup, on one air pump and one three way valve"; d.why = "Pump in draws on the cup and holds the kit. Pump out goes through the valve to the silicone cartridges, and the silicone leaves through the nozzle, or to the nozzle itself, and air leaves. The stem is long only while the silicone side is under pressure. The two saddles of the Simple version are gone; the kit magazine stays in the tail."; }
  for (const v of J.verdict) if (/tool hardware/.test(v.point)) { v.point = "No tool change; everything for the head behind the docking plane"; v.why = "One head stays on the arm. The kit magazine ends 4 mm behind the plane."; }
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
s = s.replace('KITN = ["in the kit magazine in the tail", "held by the magnet",', 'KITN = ["in the kit magazine in the tail", "held by the cup",')


# ==== the original form: the almond hull of the second prototype with three eye shaped openings in the deck; the body of the Simple version stays inside as the gel tub (floor, ramp and lower lip), so the print and the "birth" are unchanged
R('function shellMat(a0, a1, clip) {', 'const EYES = { value: [new THREE.Vector4(-0.055, 0.183, 0.055, 0.3), new THREE.Vector4(-0.33, 0.052, 0.024, 0.0)] };      // the openings in the deck, both almonds: the long one over the arm and the small one at the rear (center x, half length, half width, how much blunter the rear end is)\nconst REAR = { k: 0.2, c: -0.2 };      // the rear of the hull is opaque behind the slanted plane x = c + k z\n{ const n = Math.hypot(1, REAR.k); REAR.opq = new THREE.Plane(new THREE.Vector3(-1 / n, 0, REAR.k / n), REAR.c / n); REAR.clr = new THREE.Plane(new THREE.Vector3(1 / n, 0, -REAR.k / n), -REAR.c / n); }\nconst TUBCLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.165);\nfunction shellMat(a0, a1, clip, eyes = false) {')
R('sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 };', 'sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 }; sh.uniforms.uEye = EYES;')
R('sh.fragmentShader = "uniform float uA0; uniform float uA1;\\n" + sh.fragmentShader;', 'sh.fragmentShader = "uniform float uA0; uniform float uA1; uniform vec4 uEye[2];\\n" + sh.fragmentShader;')
R('addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: `{ float fr', 'addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: (eyes ? "{ if (vOPw.x > " + HULL.X0.toFixed(4) + ") { float tM = clamp((vOPw.x - " + HULL.X0.toFixed(4) + ") / " + (HULL.XF - HULL.X0).toFixed(4) + ", 0.0, 1.0); float sM = (1.0 - cos(3.14159265 * tM)) * 0.5; if (vOPw.z > " + HULL.ZT.toFixed(5) + " - " + (HULL.ZT - HULL.ZE).toFixed(5) + " * pow(sM, 1.8)) discard; } " + (eyes > 1 ? "for (int i = 0; i < 2; i++) { vec4 e = uEye[i]; float q = (vOPw.x - e.x) / e.y; if (abs(q) < 1.0 && abs(vOPw.y) < e.z * (1.0 - q * q) * (1.0 - e.w * q)) discard; } " : "") + "}\\n" : "") + `{ float fr')
R('m.customProgramCacheKey = () => "shell" + a0 + a1;', 'm.customProgramCacheKey = () => "shell" + a0 + a1 + "e" + (+eyes);')
R('shellMat(0.07, 0.6, clip)', 'shellMat(0.07, 0.6, [SECT, TUBCLIP])', 2)
s = s.replace('for (const r of PARTS.dockRings) r.visible = CAM === "section" || CAM === "tailcam";', 'for (const r of PARTS.dockRings) r.visible = false;')
s = s.replace('for (const r of PARTS.dockRings) r.visible = name === "section" || name === "tailcam";', 'for (const r of PARTS.dockRings) r.visible = false;')
R('function buildBody() {', """const HULL = { XR: -0.445, XF: 0.437, X0: 0.2, ZT: 0.34, ZE: 0.1393, Wm: 0.192, WF: 0.115, UM: 0.40, N: 5 };
{ const h = HULL, sm = (q) => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
  h.u = (x) => (x - h.XR) / (h.XF - h.XR);
  h.w = (x) => { const u = h.u(x); if (u <= 0 || u > 1.0001) return 0; if (u < h.UM) return h.Wm * (1 - (1 - u / h.UM) ** 2.2) ** 0.55; const t = (u - h.UM) / (1 - h.UM); return h.Wm * (1 - (1 - h.WF / h.Wm) * t ** 1.3); };
  h.zs = (x) => { const u = h.u(x); return u < h.UM ? 0.24 - 0.06 * ((h.UM - u) / h.UM) ** 2.2 : 0.24 - 0.012 * ((u - h.UM) / (1 - h.UM)) ** 2; };
  h.cut = (x) => x <= h.X0 ? 9 : h.ZT - (h.ZT - h.ZE) * ((1 - Math.cos(Math.PI * clamp((x - h.X0) / (h.XF - h.X0), 0, 1))) * 0.5) ** 1.8;      // the mouth: everything above this smooth surface is open
  h.tub = (x) => { const P = J.hull.prof, n = P.x.length; if (x <= P.x[0]) return P.zb[0]; if (x >= P.x[n - 1]) return P.zb[n - 1]; let i = 0; while (i < n - 2 && P.x[i + 1] < x) i++; const f = (x - P.x[i]) / (P.x[i + 1] - P.x[i]); return P.zb[i] + f * (P.zb[i + 1] - P.zb[i]); };
  h.zb = (x) => x < -0.245 ? 0.185 * ((-0.245 - x) / 0.2) ** 2 : x < 0.25 ? 0 : Math.max(0, h.tub(x) - 0.004);
  h.crown = (x) => 0.10 * (h.w(x) / h.Wm) ** 0.7; h.ZT = h.zs(h.X0) + h.crown(h.X0);      // the cut starts exactly on the top of the deck, so the mouth begins in a point
  h.deck = (x, y) => { const w = h.w(x); return h.zs(x) + h.crown(x) * Math.sqrt(Math.max(0, 1 - (y / w) ** 2)); };      // an elliptic arch: the deck meets the side without an edge
  h.sec = (x, ps) => { const w = h.w(x); if (ps <= Math.PI) return [x, w * Math.cos(ps), h.zs(x) + h.crown(x) * Math.sin(ps)]; const a = Math.cos(ps); return [x, w * a, h.belly(x, a)]; };      // the whole section as one closed smooth curve
  h.belly = (x, a) => { const zs = h.zs(x), zb = Math.min(h.zb(x), zs - 0.004); return zs - (zs - zb) * (1 - Math.abs(a) ** h.N) ** (1 / h.N); };      // a = y over the half width
  h.wl = (x, WL) => { const zs = h.zs(x), zb = h.zb(x), w = h.w(x); if (w <= 0 || WL <= zb || zs <= zb) return 0; if (WL >= zs) return w; return w * (1 - ((zs - WL) / (zs - zb)) ** h.N) ** (1 / h.N); };
}
function originalFormData() {      // one body, no docking; the waterplane is that of the hull
  const h = HULL, WL = J.WL, XDk = J.read.dock_x, mk = (x0, x1, n) => { const dx = (x1 - x0) / (n - 1), b = []; for (let i = 0; i < n; i++) b.push(h.wl(x0 + dx * i, WL)); return { x0, dx, b }; };
  J.scene.wp_tail = mk(h.XR, XDk - 0.0005, J.scene.wp_tail.b.length); J.scene.wp_womb = mk(XDk + 0.0005, h.XF, J.scene.wp_womb.b.length);
  J.fr.dock = J.fr.dock.map(() => 0); const one = "One body in the original form, with no seam. Water in the tank and gel in the tub from the first frame."; const st = J.stages.find((q) => q.key === "dock"); st.name = "One body"; st.text = one; J.notes = J.notes.map((t, i) => i === 0 ? one : t);
}
function buildHull() {
  { const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(R3.renderer), pl = (w, d, x, y, z, rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };      // what the glossy wall reflects: a dim room, the lamp above, pale bands along the walls at the height of the water
    env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: 0x1b1c1e, side: THREE.BackSide }))); pl(3.2, 1.6, 0, 0, 5.5, 0, 0, 0xffffff); pl(12, 1.4, 0, 5.9, 0.4, Math.PI / 2, 0, 0x9aa0a4); pl(12, 1.4, 0, -5.9, 0.4, Math.PI / 2, 0, 0x9aa0a4); pl(1.4, 12, 5.9, 0, 0.4, 0, Math.PI / 2, 0x767b7f); pl(1.4, 12, -5.9, 0, 0.4, 0, Math.PI / 2, 0x767b7f); pl(12, 12, 0, 0, -5.9, 0, 0, 0x2a2b2d);
    HULL.mirror = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, metalness: 0, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMap: pm.fromScene(env, 0.02).texture, envMapIntensity: 1.1, side: THREE.DoubleSide, clippingPlanes: [SECT, REAR.opq] }); }      // the rear wall: white, glossy, with reflections
  const h = HULL, clip = [SECT], NX = 170, NT = 64, NK = 48, xs = []; for (let i = 0; i <= NX; i++) xs.push(h.XR + 0.0015 + (h.XF - h.XR - 0.0015) * i / NX);
  const grid = (nx, nc, fn) => { const v = [], t = []; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nc; k++) v.push(...fn(i, k)); for (let i = 0; i < nx; i++) for (let k = 0; k < nc; k++) { const a = i * (nc + 1) + k, b = a + nc + 1; t.push(a, b, a + 1, b, b + 1, a + 1); } return [v, t]; };
  const [bv, bt] = grid(NX, NT, (i, k) => { const x = xs[i], c = -1 + 2 * k / NT, a = Math.sign(c) * (1 - (1 - Math.abs(c)) ** 2.4), w = h.w(x); return [x, w * a, h.belly(x, a)]; });
  const nd = NX; const [dv, dt] = grid(nd, NK, (i, k) => h.sec(xs[i], Math.PI * k / NK));
  const add = (v, t, eyes) => { const m = meshOf(v, t, shellMat(0.085, 0.62, [SECT, REAR.clr], eyes)); m.renderOrder = 7.1; m.layers.enable(1); R3.chamber.add(m); const mb = new THREE.Mesh(m.geometry, shellMat(0.085, 0.62, [SECT, REAR.clr], eyes)); mb.material.side = THREE.BackSide; mb.renderOrder = 7.05; R3.chamber.add(mb);
    { const o = new THREE.Mesh(m.geometry, HULL.mirror); o.renderOrder = 7.12; R3.chamber.add(o); (HULL.rear = HULL.rear || []).push(o); }      // the same wall behind the plane, glossy white\n    return m; };
  PARTS.hullBelly = add(bv, bt, 1); PARTS.hullDeck = add(dv, dt, 1);      // no openings in the deck; the mouth is the only opening
  const rimM = clayMat(0xe6e4dd, { sub: 0.5, clip }), loop = (pts) => { const f = []; for (const p of pts) f.push(...p); const m = loopTube(f, 0.0016, rimM, R3.chamber); m.renderOrder = 7.2; return m; };
  for (const e of []) { const pts = []; for (let k = 0; k < 96; k++) { const ph = k / 96 * 2 * Math.PI, q = Math.cos(ph), x = e.x + e.y * q, y = e.z * (1 - q * q) * (1 - e.w * q) * Math.sign(Math.sin(ph)); pts.push([x, y, h.deck(x, y) + 0.001]); } loop(pts); }
  { const pts = [], M = 140; for (let k = 0; k < M; k++) { const ps = 2 * Math.PI * k / M, f = (x) => h.sec(x, ps)[2] - h.cut(x); let lo = h.X0, hi = h.XF;      // the edge of the mouth: where the hull meets the cut, found section point by section point
      if (f(hi) <= 0) { pts.push(h.sec(hi, ps)); continue; } for (let it = 0; it < 40; it++) { const mid = 0.5 * (lo + hi); if (f(mid) > 0) hi = mid; else lo = mid; } pts.push(h.sec(0.5 * (lo + hi), ps)); } loop(pts); }
  { const pts = [], M = 120; for (let k = 0; k < M; k++) { const ps = 2 * Math.PI * k / M; let x = REAR.c; for (let it = 0; it < 30; it++) x = REAR.c + REAR.k * h.sec(x, ps)[2]; pts.push(h.sec(x, ps)); } loop(pts); }      // the line where the opaque rear begins
  if (PARTS.rim) PARTS.rim.visible = false;
}
function buildBody() {""")
R('J = j; oneHeadData(); J.read.wlz = J.WL;', 'J = j; oneHeadData(); originalFormData(); J.read.wlz = J.WL;')
R('buildWater(); buildBody(); buildArm(); buildBaby();', 'buildWater(); buildBody(); buildHull(); buildArm(); buildBaby();')
R('<title>Printing Simulator, transparent arm, one head</title>', '<title>Printing Simulator, original form, transparent arm, one head</title>')
R('Born, Not Made · the Simple version, with the arm drawn clear on its own CAD and one air driven head in place of the tool change</span>', 'Born, Not Made · the original form of the body, the arm drawn clear on its own CAD, and one air driven head in place of the tool change</span>')
R('  <h2>Transparent arm, one head</h2>\n', '''  <h2>The original form, a transparent arm, one head</h2>
  <p>The body is the form of the second prototype again: one almond shaped hull, blunt behind and drawn to a narrow front, with an arched deck that runs into the sides without an edge. The mouth is the only opening; the deck is closed. Behind a slanted line just behind the arm the hull is glossy white and opaque, and reflects the room: the stores, the battery, the pump and the controller are inside, out of sight, and the arm, the gel and the print stay in the clear part. The hull is 882 mm long, 384 mm wide and 340 mm high, the proportions of the printed second prototype. The mouth is one smooth oblique cut through the front of the hull: the edge starts in a point on top of the deck, sweeps down both sides and closes in the lower lip, in one curve; from above the mouth is an almond too. Inside the hull stands the lower body of the Simple version, cut off at 165 mm, as the gel tub: the same floor, the same ramp, the same lower lip at the same place. So the print and the “birth” are those of the Simple version, frame for frame, and the newborn leaves over the lip of the tub, which lies in the lip of the hull. The mouth is above the waterline, and the pump takes its air through it. There is no docking and no seam.</p>
''')

R('for (const k of ["tail", "chamber"]) PARTS[k].castShadow = false;', 'for (const k of ["tail", "chamber"]) PARTS[k].castShadow = false; for (const o of HULL.rear || []) o.receiveShadow = false;      // a thin wall lit from outside: no shadow of the wall on the wall')
(here / "index.html").write_text(s)
print("wrote", here / "index.html", len(s))
