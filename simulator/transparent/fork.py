#!/usr/bin/env python3
"""Builds simulator/transparent/index.html as a fork of simulator/simple/index.html.

The Simple version stays the single source for the body, the DexArm link meshes, the print and the "birth"
(simple.json, arm.json and the G-code are read from ../simple/). This script only changes how the parent
body is drawn: the arm housings become clear, three motors, their reducers and the board stay dark, one soft
skin runs from the tail floor over the arm to the wrist, and the wall mists with the heat of the motors.
Run it again after the Simple version changes:  python3 fork.py
"""
import pathlib, sys
here = pathlib.Path(__file__).parent
s = (here.parent / "simple" / "index.html").read_text()

def R(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit(f"fork.py: expected {n} of {a[:70]!r}, found {c}")
    s = s.replace(a, b)

# ---- data and links come from the Simple version
R('getJSON("simple.json"), getJSON("arm.json"), fetch("simple_print.gcode")', 'getJSON("../simple/simple.json"), getJSON("../simple/arm.json"), fetch("../simple/simple_print.gcode")')
R('href="simple.json"', 'href="../simple/simple.json"'); R('href="simple_print.gcode"', 'href="../simple/simple_print.gcode"'); R('href="arm.json"', 'href="../simple/arm.json"')
s = s.replace('href="print/', 'href="../simple/print/')
R('<title>Printing Simulator, simplified</title>', '<title>Printing Simulator, semi transparent</title>')
R('<span class="file">Printing simulator, simplified</span>', '<span class="file">Printing simulator, semi transparent</span>')
R('<span class="sub">Born, Not Made · one spindle: a tail with the arm and all tools, a bare head with a mouth; the gel held by the shell</span>',
  '<span class="sub">Born, Not Made · the Simple version with the arm rebuilt clear: only the motors stay, and one skin runs from the tail floor over the arm</span>')
R('<a class="home s2" href="../">Full version</a>', '<a class="home s2" href="../simple/">Simple version</a>')
R('<button class="btn on" id="audTgl"', '<button class="btn on" id="skinTgl" aria-pressed="true" title="The arm as one organic clear body, or part for part in clear acrylic">Arm: organic</button><button class="btn on" id="audTgl"')

# ---- the document: what this version changes
R('<section class="doc" id="how">\n', '''<section class="doc" id="how">
  <h2>Semi transparent: the arm as an organ of the body</h2>
  <p>This page is the Simple version, unchanged in its body, its print and its “birth”. Only the arm is rebuilt. Of the Rotrics DexArm three things stay: the three joint motors with their reducers and encoders, and the board. Every housing and link is redrawn clear, in the form and at the size of the original link meshes. One soft clear skin runs from the tail floor over the base, the turret and both links to the wrist, so the arm is no longer an object standing in the tail; the arm is a fold of the body's own skin.</p>
  <p>Why a skin, from the machine itself: clear plastic is about 20 times softer than aluminum and cracks at sharp corners, so the base cannot stand on a small plate and is rooted in the tail floor over a wide flare; the arm works above and in a water based gel, so its joints and motors need a seal, and a sleeve with pleats at the joints is how a moving arm is sealed. The skin holds a little air pressure to keep the gel out. When the arm folds, the skin has less room and tightens; when the arm stretches, the skin slackens; a pressure switch tops the air up. That is the breath: it follows the arm, nothing drives it for show.</p>
  <p>Heat, checked: the print does almost no mechanical work. The firmware feeds each motor 0.6 A and half of that when still, so the three motors give about 5 W while moving and 1.5 W while holding, and the controller about 4 W. That is too little to need a cooling organ. It is enough for two signs: the wall that the tank cools mists over while the arm works, and a motor in a closed clear housing may reach about 50 °C during the long print, which is where clear resin begins to soften. Both figures are estimates, to be measured on the real arm.</p>
  <p>The lips: six oblique cuts with soft lips in the upper flanks of the tail, above the waterline. They are oblique for a reason. When the base turns, the arm twists the tail, and a twisted shell is pulled along lines at 45 degrees to its axis; a cut across that pull opens, and a cut along the pull stays shut. So the lips of one flank open when the arm turns away from that flank, and all of them open a little when the arm reaches forward into the head. Each lip is tied by one tendon to the turret end on its side: the motor that turns the arm is the motor that opens the lips, there is no other. Open, they let the warm damp air of the tail out, so the mist on the wall thins where the arm has just worked. Drawn from the geometry of the tendons; the openings are estimates.</p>
  <h4>The Simple version, as built</h4>
''')

# ---- shell: a little milk in the wall (semi transparent), and mist where the tank cools the wall
R('function shellMat(a0, a1, clip) {', """const FOGU = { value: 0 };
const SLIT = { A: 0.045, W: 0.012, zc: 0.16, list: [], open: 0, u4: { value: [] }, uR: { value: [] } };      // six oblique lips in the upper flanks of the tail, above the waterline: x, angle from the top, hand, half opening
for (const x of [-0.18, -0.125, -0.07]) for (const sg of [1, -1]) { SLIT.u4.value.push(new THREE.Vector4(x, sg * 0.95, sg, 0)); SLIT.uR.value.push(0.15); }
const SLITGL = "{ float phS = atan(vOPw.y, vOPw.z - 0.16); for (int i = 0; i < 6; i++) { vec4 s = uSl[i]; float dx = vOPw.x - s.x; float ds = (phS - s.y) * uSlR[i]; float u = (dx + s.z * ds) * 0.70711; float v = (ds - s.z * dx) * 0.70711; float q = u / 0.045; if (abs(q) < 1.0 && abs(v) < s.w * (1.0 - q * q)) discard; } }\\n";
function shellMat(a0, a1, clip, fogK = 1, slits = false) {""")
R('addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: `{ float fr', 'addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: (slits ? SLITGL : "") + `{ float fr')
R('sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 };', 'sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 }; sh.uniforms.uFog = FOGU; sh.uniforms.uFogK = { value: fogK }; sh.uniforms.uSl = SLIT.u4; sh.uniforms.uSlR = SLIT.uR;')
R('sh.fragmentShader = "uniform float uA0; uniform float uA1;\\n" + sh.fragmentShader;', 'sh.fragmentShader = "uniform float uA0; uniform float uA1; uniform float uFog; uniform float uFogK; uniform vec4 uSl[6]; uniform float uSlR[6];\\n" + sh.fragmentShader;')
R('float aS = clamp(uA0 * 0.55 + uA1 * 0.75 * fr, 0.0, 1.0);', 'float aS = clamp(uA0 * 0.55 + uA1 * 0.75 * fr, 0.0, 1.0); aS = clamp(aS + uFog * uFogK * (0.3 + 0.7 * smoothstep(uWL + 0.035, uWL - 0.01, vWPw.z)), 0.0, 1.0);')
R('m.customProgramCacheKey = () => "shell" + a0 + a1;', 'm.customProgramCacheKey = () => "shell" + a0 + a1 + "f" + fogK + (slits ? "s" : "");')
R('const m = meshOf(H[k].v, capless(H[k].v, H[k].t, J.read.dock_x), shellMat(0.07, 0.6, clip));', 'const m = meshOf(H[k].v, capless(H[k].v, H[k].t, J.read.dock_x), shellMat(0.105, 0.62, clip, 1, k === "tail"));')
R('const mb = new THREE.Mesh(m.geometry, shellMat(0.07, 0.6, clip));', 'const mb = new THREE.Mesh(m.geometry, shellMat(0.105, 0.62, clip, 1, k === "tail"));')

# ---- the arm: clear housings, dark motors, one skin
R('''function buildArm() {
  const mat = clayMat(0xecebe6, { sub: 0.4, clip: [SECT] });
  for (const n in ARMD.parts) { const p = ARMD.parts[n]; const m = meshOf(b64f32(p.p), b64u32(p.i), mat); m.matrixAutoUpdate = false; R3.arm.add(m); PARTS["A_" + n] = m; }''',
'''const ORG = {}, SKIN = { on: true, p: 260, puff: 0, vol: 0, last: 0, NS: 60, NR: 30 };
function buildOrgans() {      // what stays of the arm: three joint motors with reducer and encoder, and the board (motor frame size is an estimate: NEMA 17 class)
  const clip = [SECT], dark = clayMat(0x4a4d52, { rough: 0.4, clip }), steel = clayMat(0xc4c8cc, { rough: 0.25, clip }), brd = clayMat(0x5a605c, { rough: 0.6, clip });
  ORG.base = new THREE.Group(); ORG.yaw = new THREE.Group(); for (const g of [ORG.base, ORG.yaw]) { g.matrixAutoUpdate = false; R3.arm.add(g); }
  const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = 6.4; g.add(m); edgeLines(m, 30, 0.45, 0xdfe3ea, clip); return m; };
  const A = J.arm, S = A.S;
  add(ORG.base, new THREE.BoxGeometry(0.042, 0.042, 0.04), dark, 0, -0.004, 0.036);                                   // base motor, shaft up
  add(ORG.base, new THREE.CylinderGeometry(0.025, 0.025, 0.014, 28).rotateX(Math.PI / 2), steel, 0, -0.004, 0.064);  // base reducer
  add(ORG.base, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateX(Math.PI / 2), brd, 0, -0.004, 0.075);    // base encoder board
  add(ORG.base, new THREE.BoxGeometry(0.094, 0.05, 0.0018), brd, 0, 0.036, 0.012);                                    // the board, in the rear of the base
  for (const sg of [-1, 1]) {      // the two arm motors sit in the turret, left and right of the shoulder
    add(ORG.yaw, new THREE.BoxGeometry(0.038, 0.042, 0.042), dark, sg * 0.062, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 28).rotateZ(Math.PI / 2), steel, sg * 0.034, S[1], S[2]);
    add(ORG.yaw, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20).rotateZ(Math.PI / 2), brd, sg * 0.0835, S[1], S[2]);
  }
  // the skin: one tube of rings from the tail floor to the wrist, rebuilt for every pose
  const { NS, NR } = SKIN, g = new THREE.BufferGeometry(), idx = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((NS + 1) * (NR + 1) * 3), 3));
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(idx);
  SKIN.mesh = new THREE.Mesh(g, shellMat(0.34, 1.0, clip, 0.5)); SKIN.mesh.matrixAutoUpdate = false; SKIN.mesh.frustumCulled = false; SKIN.mesh.renderOrder = 6.8; R3.arm.add(SKIN.mesh);
}
function skinUpdate(q, S, E2, W2, yb, now) {
  // sections in the frame of the link meshes (x across, the links move in the y, z plane, forward is minus y): center, half width across, half width in the plane, corner exponent, share of the base yaw undone
  const A = J.arm, sub = (a, b) => [a[1] - b[1], a[2] - b[2]], nrm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const u1 = nrm(sub(E2, S)), n1 = [u1[1], -u1[0]], u2 = nrm(sub(W2, E2)), n2 = [u2[1], -u2[0]], L1 = A.L1, L2 = A.L2;
  const P = (o, u, t, n, d) => [o[1] + u[0] * t + n[0] * d, o[2] + u[1] * t + n[1] * d];
  const sec = [      // [y, z], ax, ap, e, fix, pleat
    [[-0.008, -0.004], 0.090, 0.082, 3.2, 1, 0], [[-0.006, 0.016], 0.076, 0.079, 3.6, 1, 0], [[-0.005, 0.07], 0.069, 0.077, 4, 1, 0], [[-0.006, 0.096], 0.074, 0.07, 3.4, 0.6, 1],
    [[-0.0105, 0.128], 0.096, 0.053, 2.6, 0, 0], [[-0.011, 0.16], 0.09, 0.05, 2.4, 0, 0.6],
    [P(S, u1, 0.07, n1, 0.012), 0.036, 0.044, 2, 0, 1], [P(S, u1, 0.6 * L1, n1, 0.012), 0.032, 0.04, 2, 0, 0],
    [P(E2, u1, 0.012, n1, 0.004), 0.033, 0.046, 2, 0, 1], [P(E2, u2, 0.32 * L2, n2, 0.018), 0.03, 0.044, 2, 0, 0.5], [P(E2, u2, 0.7 * L2, n2, 0.018), 0.029, 0.042, 2, 0, 0], [P(W2, u2, -0.012, n2, 0.012), 0.027, 0.036, 2, 0, 0]];
  const n = sec.length, curve = new THREE.CatmullRomCurve3(sec.map((c) => new THREE.Vector3(0, c[0][0], c[0][1])), false, "catmullrom", 0.5);
  const { NS, NR, mesh } = SKIN, pos = mesh.geometry.attributes.position, k = 1 + 0.05 * SKIN.puff, sp = (v, e) => Math.sign(v) * Math.abs(v) ** (2 / e), cq = Math.cos(-q[0]), sq = Math.sin(-q[0]);
  let vol = 0, prev = null, w = 0;
  for (let i = 0; i <= NS; i++) { const t = i / NS, f = t * (n - 1), a = Math.min(n - 2, Math.floor(f)), g = f - a, h = g * g * (3 - 2 * g), mix = (j) => sec[a][j] + (sec[a + 1][j] - sec[a][j]) * h;
    const c = curve.getPoint(t), tg = curve.getTangent(t), ny = tg.z, nz = -tg.y, pl = 1 + 0.035 * mix(5) * Math.sin(f * 2 * Math.PI * 5) * (0.6 + 0.4 * SKIN.puff);
    const grow = a < 4 ? 1 + (k - 1) * 0.3 : k, ax = mix(1) * grow * pl, ap = mix(2) * grow * pl, e = mix(3), fix = mix(4);
    if (prev) vol += Math.PI * ax * ap * c.distanceTo(prev); prev = c;
    for (let j = 0; j <= NR; j++) { const ph = j / NR * 2 * Math.PI, X = ax * sp(Math.cos(ph), e), D = ap * sp(Math.sin(ph), e); let x = X, y = c.y + D * ny, z = c.z + D * nz;
      if (fix > 0) { const xr = x * cq - y * sq, yr = x * sq + y * cq; x += (xr - x) * fix; y += (yr - y) * fix; }      // near the floor the skin does not turn with the base
      pos.setXYZ(w++, x, y, z); } }
  pos.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.matrix.copy(yb); mesh.matrixWorldNeedsUpdate = true; mesh.visible = SKIN.on; SKIN.vol = vol;
  // the air under the skin: a slow leak at the wrist collar, faster while the arm moves; a pressure switch tops up between 200 and 300 Pa; a folded arm leaves less room
  const dt = Math.min(0.1, Math.max(0, now - SKIN.last)); SKIN.last = now; const mv = STATE && SIG.mv ? SIG.mv[STATE.i] : 0;
  if (SKIN.fillT > 0) { SKIN.fillT -= dt; SKIN.p = Math.min(300, SKIN.p + dt * 170); } else { SKIN.p -= dt * (3.2 + 9 * mv); if (SKIN.p < 200) SKIN.fillT = 0.6; }
  const fold = clamp((q[2] - q[1] + 0.4) / 1.6, 0, 1); SKIN.pNow = SKIN.p + 40 * fold; SKIN.puff = clamp((SKIN.pNow - 200) / 140, 0, 1);
}
function buildSlits() {      // the lips: found once on the tail wall by rays from the tail axis; each lip is tied by a tendon to the turret end on its side
  R3.tail.updateMatrixWorld(true); const rc = new THREE.Raycaster(), mesh = PARTS.tail, inv = new THREE.Matrix4().copy(R3.tail.matrixWorld).invert(), NU = 16;
  const hit = (x, ph) => { const o = new THREE.Vector3(x, 0, SLIT.zc).applyMatrix4(R3.tail.matrixWorld), d = new THREE.Vector3(0, Math.sin(ph), Math.cos(ph)); rc.set(o, d); const h = rc.intersectObject(mesh, false)[0]; return h ? { p: h.point.clone().applyMatrix4(inv), r: h.distance, n: d } : null; };
  SLIT.rimM = clayMat(0xe6e4dd, { sub: 0.5, clip: [SECT] }); SLIT.lineM = litLine(new THREE.LineBasicMaterial({ color: 0xdfe3ea, transparent: true, opacity: 0.3, depthWrite: false }));
  SLIT.u4.value.forEach((s, i) => { const c = hit(s.x, s.y); if (!c) return; SLIT.uR.value[i] = c.r;
    const rows = [-1, 0, 1].map((kv) => { const pts = []; for (let j = 0; j <= NU; j++) { const u = (j / NU * 2 - 1) * SLIT.A, v = kv * SLIT.W, dx = (u - s.z * v) * 0.70711, ds = (s.z * u + v) * 0.70711, h = hit(s.x + dx, s.y + ds / c.r); pts.push(h ? h.p : c.p.clone()); } return pts; });
    const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)); const ten = new THREE.Line(tg, SLIT.lineM); ten.frustumCulled = false; R3.tail.add(ten);
    SLIT.list.push({ s, c: c.p, n: c.n, rows, lips: [null, null], w: 0, ten }); });
  const F = J.fr; poseArm([F.q0[0], F.q1[0], F.q2[0]], 0, { air: 0 }, 0); slitsUpdate(true);
}
function slitsUpdate(rest) {
  if (!SLIT.list.length || !ARM.joints[1]) return; const E = ARM.joints[1], ends = [1, -1].map((sg) => new THREE.Vector3(sg * 0.09, -0.0105, 0.13).applyMatrix4(ORG.yaw.matrix)); let open = 0;
  for (const L of SLIT.list) { const e = ends[L.s.z > 0 ? 0 : 1], dT = e.distanceTo(L.c), dE = E.distanceTo(L.c); if (rest) { L.dT0 = dT; L.dE0 = dE; }
    const target = clamp(0.4 * Math.max(0, dT - L.dT0) + 0.07 * Math.max(0, dE - L.dE0), 0, SLIT.W); L.w += (target - L.w) * 0.15; L.s.w = L.w; open += L.w / SLIT.W / SLIT.list.length;
    for (let k = 0; k < 2; k++) { const sg = k ? 1 : -1, pts = []; for (let j = 0; j <= 16; j++) { const q = j / 8 - 1, b = 1 - q * q, a = L.rows[1][j]; pts.push(a.clone().lerp(L.rows[1 + sg][j], L.w * b / SLIT.W).addScaledVector(L.n, 0.0012 + 0.25 * L.w * b)); }
      if (L.lips[k]) { R3.tail.remove(L.lips[k]); L.lips[k].geometry.dispose(); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0016, 6, false), SLIT.rimM); m.renderOrder = 7.2; R3.tail.add(m); L.lips[k] = m; }
    const tp = L.ten.geometry.attributes.position; tp.setXYZ(0, e.x, e.y, e.z); tp.setXYZ(1, L.c.x, L.c.y, L.c.z); tp.needsUpdate = true; }
  SLIT.open = open;
}
function buildArm() {
  const mat = clayMat(0xeef2f4, { opacity: 0.13, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, clip: [SECT] });
  for (const n in ARMD.parts) { const p = ARMD.parts[n]; const m = meshOf(b64f32(p.p), b64u32(p.i), mat); m.matrixAutoUpdate = false; m.renderOrder = 6.5; R3.arm.add(m); PARTS["A_" + n] = m; (SKIN.edges = SKIN.edges || []).push(edgeLines(m, 38, 0.2, 0xdfe3ea, [SECT])); }
  buildOrgans();''')
R('PARTS.lineMat = [clayMat(0x9cc8ec, { opacity: 0.9 }), clayMat(0xe8e2c8, { opacity: 0.9 })];', 'PARTS.lineMat = [clayMat(0xe9eef0, { opacity: 0.55 }), clayMat(0xe9eef0, { opacity: 0.4 })];')
R('  // the lines along the arm: air (blue) and gel (pale), from the tail equipment to the head\n',
  '  ORG.base.matrix.copy(base); ORG.yaw.matrix.copy(yb); ORG.base.matrixWorldNeedsUpdate = ORG.yaw.matrixWorldNeedsUpdate = true; skinUpdate(q, Sv, E2, W2, yb, now); for (const n of ["B_Fix", "B_Rot", "Join"]) PARTS["A_" + n].visible = !SKIN.on; for (const e of SKIN.edges) e.visible = !SKIN.on;\n  // the lines along the arm, under the skin: air and gel, from the tail equipment to the head\n')

# ---- body signs: computed once from the frames, in process time
R('function evalState(T) {', '''const SIG = {};
function buildSigns() {      // lumped heat in the closed tail: controller 4 W, motors 1.5 W holding and about 5.5 W moving while the arm works, the inflator about 8 W while it runs; 1.4 W per K to the tank and the room at 22 °C
  const F = J.fr, N = F.q0.length, Ta = new Float32Array(N), Pw = new Float32Array(N), mv = new Float32Array(N), Tm = new Float32Array(N); let T = 22 + 4 / 1.4;
  for (let pass = 0; pass < 2; pass++) for (const s of J.stages) { const dt = s.real / Math.max(1, s.i1 - s.i0), on = !["dock", "float", "swim", "grow"].includes(s.key);
    for (let i = s.i0; i < s.i1; i++) { const j = Math.min(i + 1, s.i1 - 1), d = Math.abs(F.q0[j] - F.q0[i]) + Math.abs(F.q1[j] - F.q1[i]) + Math.abs(F.q2[j] - F.q2[i]);
      mv[i] = s.key === "print" ? 1 : d > 2e-4 ? 1 : 0; const pm = on ? 1.5 + 4 * mv[i] : 0, P = 4 + pm + (F.air[i] ? 8 : 0);
      Ta[i] = T; Pw[i] = P; Tm[i] = T + (pm / 3) / 0.08; const n = Math.max(1, Math.ceil(dt / 20)); for (let k = 0; k < n; k++) T += (dt / n) * (P - 1.4 * (T - 22)) / 1800; } }
  for (let i = N - 2; i > 0; i--) mv[i] = Math.max(mv[i], 0.92 * mv[i + 1] * 0 + 0);      // kept as is: one frame resolution
  Object.assign(SIG, { Ta, Pw, mv, Tm });
}
function evalState(T) {''')
R('buildWater(); buildBody(); buildArm(); buildBaby();', 'buildSigns(); buildWater(); buildBody(); buildArm(); buildSlits(); buildBaby();')
R('  UW.uTime.value = now; STATE = S;\n}', '  UW.uTime.value = now; STATE = S;\n  S.Ta = SIG.Ta[S.i]; S.fog = clamp((S.Ta - 22 - 1.5) / 4.5, 0, 1); slitsUpdate(); FOGU.value += (S.fog * 0.2 * (1 - 0.5 * SLIT.open) - FOGU.value) * 0.08;\n}')
R('  h += `<div class="rg"><h4>Arm, fixed base</h4>', '''  h += `<div class="rg"><h4>Body signs, from the machine</h4>${rr("Motors and board, now", f1(SIG.Pw[S.i]), "W", SIG.mv[S.i] > 0)}${rr("Air in the tail", f1(S.Ta), "°C")}${rr("Motor in its clear housing, estimate", f0(SIG.Tm[S.i]), "°C", SIG.Tm[S.i] > 48)}${rr("Mist on the cooled wall", f0(S.fog * 100), "%")}${bar(S.fog)}${rr("Lips on the tail, port and starboard", SLIT.list.length ? `${f0(Math.max(...SLIT.list.filter((l) => l.s.z > 0).map((l) => l.w)) * 2000)}, ${f0(Math.max(...SLIT.list.filter((l) => l.s.z < 0).map((l) => l.w)) * 2000)}` : "0, 0", "mm open", SLIT.open > 0.02)}${rr("Air under the skin", f0(SKIN.pNow || 0), "Pa", SKIN.fillT > 0)}${rr("Skin, volume", f2(SKIN.vol * 1000), "L")}${rr("Gel, tide against the start", (S.gel - J.fr.gel[0] >= 0 ? "+" : "") + f1((S.gel - J.fr.gel[0]) * 1000), "mm")}</div>`;
  h += `<div class="rg"><h4>Arm, fixed base</h4>''')
R('  mk("Tail", "", () => [-0.16 + STATE.dock, 0, 0.36]);', '''  mk("Tail", "", () => [-0.16 + STATE.dock, 0, 0.36]);
  mk("One skin from the tail floor to the wrist; the motors are the only arm parts kept", "", () => inS("gel", "print", "cure") && ARM.joints[1] ? [ARM.joints[1].x + STATE.dock, ARM.joints[1].y, ARM.joints[1].z + 0.07] : null);''')
R('$("#audTgl").addEventListener("click", () => setAudience(!SHOWAUD));', '$("#audTgl").addEventListener("click", () => setAudience(!SHOWAUD)); const setArmLook = (v) => { SKIN.on = v; const b = $("#skinTgl"); b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); b.textContent = v ? "Arm: organic" : "Arm: acrylic"; }; $("#skinTgl").addEventListener("click", () => setArmLook(!SKIN.on)); setArmLook(_qs.get("arm") !== "acrylic");')

(here / "index.html").write_text(s)
print("wrote", here / "index.html", len(s))
