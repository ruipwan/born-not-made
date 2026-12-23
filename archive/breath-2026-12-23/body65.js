/* Born, Not Made. Breath v6.5: one body in the v65 look, built on geom65.js (option c: a 12 mm quilted shell, a flooded belly).
   Needs THREE, window.V65 (data65.js) and window.G65 (geom65.js). Body frame as the model: x along the cavity axis from the pod's front face,
   y up, z to the body's right. Every real surface is drawn exactly once: outer skin, rolled lip, inner skin (cavity wall), the end wall ring at
   the pod face, the pod and its parts, the neck band, the navel socket and channel, the two jet lines and ports, the S line, the keel;
   the parent's film bag, pusher cup, stub, tip, bead and helix. No back faces of a second copy, no helper geometry, no dark disc. */
(function (root) {
  "use strict";
  const G = root.G65, V = root.V65, PJ = V.parts, S = V.N.size, DEG = Math.PI / 180;
  const { clamp, lerp, sm } = G.util;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const hb = (p) => { const b = G.h2b(p[0], p[1], p[2]); return V3(b[0], b[1], b[2]); };

  /* ---------------- materials: one clear skin for every body; parts in grays with dark edges ---------------- */
  const CLIP = [];   // filled by the page with the active clipping planes; every material here shares the array
  const MATS = [];
  const reg = (m) => { m.clippingPlanes = CLIP; MATS.push(m); return m; };
  function skinMat(o = {}) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.col ?? 0x9ea6ae), transparent: true, depthWrite: false, side: o.side ?? THREE.FrontSide });
    const base = o.base ?? 0.10, rim = o.rim ?? 0.42, line = o.line ?? 0.5, dens = o.dens ?? 0.3;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float dens; varying float vD; varying vec3 vNn; varying vec3 vVv;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvD = dens; vNn = normalize(normalMatrix * normal); vVv = normalize(-(modelViewMatrix * vec4(position,1.0)).xyz);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vD; varying vec3 vNn; varying vec3 vVv;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        { float d = abs(dot(normalize(vNn), normalize(vVv))); float f = pow(1.0 - d, 2.2); float e = smoothstep(0.82, 0.97, 1.0 - d);
          vec3 c = mix(gl_FragColor.rgb * (1.0 + 0.15 * vD), vec3(0.93), clamp(f * 0.8 + e * ${line.toFixed(2)}, 0.0, 1.0));
          gl_FragColor = vec4(c, clamp(${base.toFixed(3)} + ${dens.toFixed(2)} * vD + ${rim.toFixed(2)} * f + e * ${line.toFixed(2)} * 0.75, 0.0, 0.92)); }`);
    };
    m.customProgramCacheKey = () => "skin65c" + base + rim + line + dens + (o.side ?? 0);
    return reg(m);
  }
  const solid = (c, o = {}) => reg(new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.05, transparent: !!o.op, opacity: o.op ?? 1, depthWrite: !o.op, side: o.side ?? THREE.FrontSide }));
  const lineMat = (c, op) => reg(new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op }));
  const EDGE = lineMat(0x2b2f35, 0.6);
  const edged = (m, th = 28) => { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, th), EDGE)); return m; };
  const tubeMat = solid(0xe6eaee, { op: 0.55, rough: 0.35 }), wireMat = solid(0x50555c, { rough: 0.5 });
  const SKIN = skinMat({}), INNER = skinMat({ base: 0.03, rim: 0.24, line: 0.25, col: 0xb6bfc7, dens: 0, side: THREE.DoubleSide }), LIP = skinMat({ base: 0.12, rim: 0.45, line: 0.6, col: 0xc9d0d6, dens: 0 });
  const POD_SKIN = skinMat({ base: 0.04, rim: 0.35, col: 0xb8c2ca, line: 0.5, dens: 0 });
  const BAG = skinMat({ base: 0.03, rim: 0.28, col: 0xc3cad1, line: 0.3, side: THREE.DoubleSide, dens: 0 });
  const CAPM = reg(new THREE.MeshBasicMaterial({ color: 0x5f666d, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  const CAPL = lineMat(0xd9dee3, 0.85);

  /* ---------------- the pod and every part (pod frame: x from the rear face, y up), from parts_v65.json ---------------- */
  const COLS = { cell: 0x7e858d, lead: 0x5d6168, pump_motor: 0xb3b8bf, pump_head: 0xd5d8dc, port: 0xc9ccd0, man: 0xe1e4e8, ms5837: 0xcfd4da, board: 0x939b97,
    mcu: 0x2e3135, imu: 0x2e3135, boost: 0x3d4146, cap: 0x9aa0a8, valve: 0xdfe3e7, servo: 0x8c9197, drum: 0xe4e6e9, coil: 0xa39b92, navel: 0xcdd3d8,
    screen: 0x9aa2aa, barb: 0xd2d5d9, jetcap: 0xbfc4ca, screw: 0x8f959c, oring: 0x34373c };
  const colFor = (n) => { for (const k of Object.keys(COLS)) if (n.startsWith(k)) return COLS[k]; if (n.startsWith("vbarb")) return COLS.barb; return 0xb0b4b9; };
  const MATC = {}; const matFor = (c, o) => { const k = c + JSON.stringify(o || {}); return MATC[k] || (MATC[k] = solid(c, o)); };
  function podShellGeo(r, l, f) { const pts = [new THREE.Vector2(0.01, 0)];
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 * i / 10; pts.push(new THREE.Vector2(r - f + f * Math.sin(a), f - f * Math.cos(a))); }
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 * i / 10; pts.push(new THREE.Vector2(r - f + f * Math.cos(a), l - f + f * Math.sin(a))); }
    pts.push(new THREE.Vector2(0.01, l)); const g = new THREE.LatheGeometry(pts, 64); g.rotateZ(-Math.PI / 2); return g; }
  const GEO = {};
  function partMesh(p) { let g, m = matFor(colFor(p.name));
    if (p.kind === "box") g = new THREE.BoxGeometry(...p.s);
    else if (p.kind === "cyl") { g = new THREE.CylinderGeometry(p.r, p.r, p.l, 24); if (p.axis === "x") g.rotateZ(-Math.PI / 2); if (p.axis === "z") g.rotateX(Math.PI / 2); }
    else if (p.kind === "cone") { g = new THREE.CylinderGeometry(p.r1, p.r0, p.x1 - p.x0, 32, 1, true); g.rotateZ(-Math.PI / 2); m = matFor(COLS.navel, { side: THREE.DoubleSide }); }
    else if (p.kind === "ann") { g = new THREE.LatheGeometry([[p.ri, 0], [p.ro, 0], [p.ro, p.x1 - p.x0], [p.ri, p.x1 - p.x0], [p.ri, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 40); g.rotateZ(-Math.PI / 2); g.translate(-(p.x1 - p.x0) / 2, 0, 0); }
    else if (p.kind === "torus") { g = new THREE.TorusGeometry(p.R, p.r, 8, 64); g.rotateY(Math.PI / 2); }
    else if (p.kind === "tube") { if (!p.pts || p.pts.length < 2) return null; g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.pts.map((q) => V3(...q)), false, "centripetal", 0.3), Math.max(16, p.pts.length * 8), p.r, 8, false);
      const t = new THREE.Mesh(g, p.wire ? wireMat : tubeMat); t.renderOrder = 3; return t; }
    else return null;
    const mesh = new THREE.Mesh(g, m);
    if (p.kind === "cone" || p.kind === "ann") mesh.position.set((p.x0 + p.x1) / 2, 0, 0); else mesh.position.set(...p.c);
    if (p.name === "screen") mesh.material = matFor(COLS.screen, { op: 0.55 });
    if (p.name === "valve") mesh.material = matFor(COLS.valve, { op: 0.35, rough: 0.4 });
    if (p.kind !== "torus") edged(mesh); return mesh; }
  const POD_PARTS = PJ.parts.filter((p) => p.kind !== "shell" && !p.name.startsWith("jetcap")).concat([1, -1].map((sd) => ({ name: "jetcap_rear" + sd, kind: "cyl", axis: "x", c: [-2.5, -10, sd * 18], r: 3, l: 5 })));   // v6.5: the jet caps sit on the rear face (the side caps would cut the tail skin)
  function podGroup() { const g = new THREE.Group();
    for (const p of POD_PARTS) { const m = partMesh(p); if (m) g.add(m); }
    const sh = new THREE.Mesh(podShellGeo(PJ.pod.r, PJ.pod.l, PJ.pod.fil), POD_SKIN); sh.renderOrder = 6; g.add(sh);
    return g; }

  /* ---------------- grids ---------------- */
  function gridGeo(rows, cols, closed) { const n = rows * (cols + 1), idx = [];
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols; j++) { const q = i * (cols + 1) + j, b = q + 1, c = q + cols + 1, e = c + 1; idx.push(q, c, b, b, c, e); }
    const Gm = new THREE.BufferGeometry(); Gm.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); Gm.setAttribute("dens", new THREE.BufferAttribute(new Float32Array(n), 1)); Gm.setIndex(idx); return Gm; }
  const NS = 150, NA = 120, NI = 90, NL = 9;
  const tmp = [0, 0, 0];
  function fill(geo, rows, cols, fn) { const p = geo.attributes.position.array, d = geo.attributes.dens.array; let k = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j <= cols; j++) { const dd = fn(i, j, tmp), b = G.h2b(tmp[0], tmp[1], tmp[2]); p[3 * k] = b[0]; p[3 * k + 1] = b[1]; p[3 * k + 2] = b[2]; d[k] = dd || 0; k++; }
    geo.attributes.position.needsUpdate = true; geo.attributes.dens.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); }
  const UROW = (i) => { const t = i / (NS - 1); return t < 0.08 ? 0.08 * (1 - Math.cos(Math.PI / 2 * t / 0.08)) : t; };

  /* ---------------- internal paths, hull frame (state mapped): the navel channel and socket, the jet lines, the S line ---------------- */
  function paths(st) {
    const g = st.g, out = [], Y = (x) => lerp(G.PODY, G.sec(x).z, g), M = (x) => G.mapX(x, g);
    { const pts = []; for (let k = 0; k <= 16; k++) { const x = 4 + (G.XT - 4.5) * k / 16; pts.push([M(x), Y(x), 0]); } out.push({ name: "navel channel", r: 2.5, pts, mat: "tube" }); }
    for (const side of [1, -1]) {
      const th = side > 0 ? -0.33 : Math.PI + 0.33, port = G.outerPt(st, 30 / G.cutX(th), th, [0, 0, 0]);
      const c = G.secState(st, 30), inn = [lerp(port[0], port[0], 0.5), lerp(port[1], c.cy, 0.16), lerp(port[2], 0, 0.16)];
      const cap = G.podToHull(-5, -10, side * 18);
      out.push({ name: "jet line", side, r: 2.5, port, pts: [cap, [cap[0] - 6, cap[1], side * 19], [(cap[0] + inn[0]) / 2, (cap[1] + inn[1]) / 2 - 1, side * ((18 + Math.abs(inn[2])) / 2 + 1)], inn], mat: "tube" });
    }
    { const b = G.podToHull(99.5, 22, 9), w = G.secState(st, G.XF + 1), rw = Math.min(w.c, w.b) - S.T_W / 2;
      out.push({ name: "S line", r: 2.5, pts: [b, [G.XF + 2.8, b[1] + 1, 9], [G.XF + 2.8, G.PODY + 0.9 * rw, 11], [G.XF - 4, G.PODY + rw, 12]], mat: "tube" }); }
    return out;
  }

  /* ---------------- a body ---------------- */
  function makeBody(scene) {
    const B = { g: new THREE.Group(), key: "", st: null }; scene.add(B.g);
    B.hull = new THREE.Group(); { const o = hb([0, 0, 0]); B.hull.position.copy(o); B.hull.rotation.z = -G.TILT; } B.g.add(B.hull);
    B.skinGeo = gridGeo(NS, NA); B.skin = new THREE.Mesh(B.skinGeo, SKIN); B.skin.renderOrder = 10;
    B.innGeo = gridGeo(NI, NA); B.inn = new THREE.Mesh(B.innGeo, INNER); B.inn.renderOrder = 8;
    B.lipGeo = gridGeo(NL, NA); B.lip = new THREE.Mesh(B.lipGeo, LIP); B.lip.renderOrder = 11;
    B.endGeo = gridGeo(2, NA); B.end = new THREE.Mesh(B.endGeo, INNER); B.end.renderOrder = 8;
    B.webGeo = new THREE.BufferGeometry(); B.webGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(30 * 24 * 6), 3));
    B.webs = new THREE.LineSegments(B.webGeo, lineMat(0xdfe6ec, 0.12)); B.webs.renderOrder = 9;
    B.g.add(B.skin, B.inn, B.lip, B.end, B.webs);
    // the pod, in the hull frame
    B.pod = podGroup(); B.pod.position.set(G.XT, G.PODY, 0); B.hull.add(B.pod);
    B.neck = edged(new THREE.Mesh(new THREE.CylinderGeometry(38.6, 38.6, 14, 64, 1, true).rotateZ(-Math.PI / 2), solid(0xc4c8cd, { op: 0.45, side: THREE.DoubleSide })), 30); B.neck.position.set(G.XF - 7, G.PODY, 0); B.neck.renderOrder = 5; B.hull.add(B.neck);
    B.keel = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), solid(0x8a9097, { rough: 0.7 })); B.keel.renderOrder = 4; B.g.add(B.keel);
    B.paths = new THREE.Group(); B.hull.add(B.paths);
    B.ports = new THREE.Group(); B.hull.add(B.ports);
    B.socket = edged(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 6, 24, 1, true).rotateZ(-Math.PI / 2), solid(0xcdd3d8, { side: THREE.DoubleSide })), 30); B.hull.add(B.socket);
    // the parent's own film bag, pusher cup, stub, tip, bead, helix (body frame); hidden on a body that carries none
    B.bagG = new THREE.Group(); B.g.add(B.bagG);
    B.bag = new THREE.Mesh(new THREE.BufferGeometry(), BAG); B.bag.renderOrder = 4; B.bagG.add(B.bag);
    B.cup = new THREE.Mesh(new THREE.BufferGeometry(), solid(0xdfe3e7, { op: 0.6, side: THREE.DoubleSide })); B.cup.add(new THREE.LineSegments(new THREE.BufferGeometry(), EDGE)); B.cup.renderOrder = 4; B.bagG.add(B.cup);
    B.stub = edged(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, SPECS.STUB, 20).rotateZ(-Math.PI / 2), solid(0xe6eaee)), 30); B.bagG.add(B.stub);
    B.tip = edged(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, SPECS.TIP_L, 20).rotateZ(-Math.PI / 2), solid(0xf4f6f8, { rough: 0.25 })), 30); B.bagG.add(B.tip);
    B.bead = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.7, 10, 24).rotateY(Math.PI / 2), solid(0x8f959c)); B.bagG.add(B.bead);
    B.helix = new THREE.Mesh(new THREE.BufferGeometry(), solid(0xc9d0cb)); B.bagG.add(B.helix); B.bagKey = "";
    B.caps = new THREE.Group(); B.g.add(B.caps); B.caps.visible = false; B.capKey = "";
    return B;
  }
  const SPECS = { STUB: 12, TIP_L: 15, CUP_BACK: 17 };
  function shape(B, st) {   // st: { g, host }
    const key = st.g.toFixed(4) + "|" + (st.host ? st.host.off.map((v) => v.toFixed(2)).join(",") + "," + st.host.pitch.toFixed(4) : "-");
    if (key === B.key) return; B.key = key; B.st = st;
    const open = G.OPEN(st.g);
    fill(B.skinGeo, NS, NA, (i, j, o) => { const th = 2 * Math.PI * j / NA; G.outerPt(st, UROW(i), th, o); return (1 - st.g) * (o[0] > G.XF ? 1 : 0.4); });
    B.inn.visible = B.lip.visible = B.end.visible = B.webs.visible = open > 0.01;
    if (open > 0.01) {
      fill(B.innGeo, NI, NA, (i, j, o) => { G.innerPt(st, i / (NI - 1), 2 * Math.PI * j / NA, o); return 0; });
      fill(B.lipGeo, NL, NA, (i, j, o) => { G.lipPt(st, 2 * Math.PI * j / NA, Math.PI * i / (NL - 1), o); return 0; });
      fill(B.endGeo, 2, NA, (i, j, o) => { const th = 2 * Math.PI * j / NA; if (i === 0) { o[0] = G.XF + 0.2; o[1] = G.PODY + 38.8 * Math.sin(th); o[2] = 38.8 * Math.cos(th); } else G.innerPt(st, 0, th, o); return 0; });
      const wp = B.webGeo.attributes.position.array, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0]; let q = 0;
      for (let w = 0; w < 30; w++) { const th = 2 * Math.PI * (w + 0.5) / 30;
        for (let k = 0; k < 24; k++) { G.innerPt(st, k / 24, th, a); G.innerPt(st, (k + 1) / 24, th, b); G.outerPt(st, a[0] / G.cutX(th), th, c); G.outerPt(st, b[0] / G.cutX(th), th, d);
          const m1 = G.h2b((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2), m2 = G.h2b((b[0] + d[0]) / 2, (b[1] + d[1]) / 2, (b[2] + d[2]) / 2); wp.set(m1, q); wp.set(m2, q + 3); q += 6; } }
      B.webGeo.attributes.position.needsUpdate = true; B.webGeo.computeBoundingSphere();
    }
    // keel: a lens in the belly at its lowest point (full form); drawn only once the body is grown enough to rest on it
    { const lo = KEEL; const q = G.secState(st, lo.xh), y = q.cy - q.cb + 2.2, bb = G.h2b(G.mapX(lo.xh, st.g), y, 0); B.keel.position.set(bb[0], bb[1], 0); B.keel.scale.set(9, 1.8, 7); B.keel.visible = st.g > 0.5; }
    // pod placement follows the folded tail (the pod does not move in the hull frame: mapX keeps XT..XF)
    for (const c of [...B.paths.children]) { B.paths.remove(c); c.geometry.dispose(); }
    for (const c of [...B.ports.children]) { B.ports.remove(c); c.geometry.dispose(); }
    for (const P of paths(st)) { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.pts.map((p) => V3(...p)), false, "centripetal", 0.4), 40, P.r, 8, false), tubeMat); t.renderOrder = 3; B.paths.add(t);
      if (P.port) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.45, 6, 20), matFor(0xe9edf0)); r.position.set(...P.port); const c = G.secState(st, 30), n = V3(0, P.port[1] - c.cy, P.port[2]).normalize(); r.lookAt(V3(...P.port).add(n)); B.ports.add(r); } }
    { const te = G.tailEnd(st.g), y = lerp(G.PODY, G.sec(1).z, st.g); B.socket.position.set(te + 3.2, y, 0); }
  }
  const KEEL = (() => { let lo = { y: 1e9, xh: 0 }; const p = [0, 0, 0]; for (let i = 0; i <= 300; i++) { G.outerPt({ g: 1 }, i / 300, -Math.PI / 2, p); const b = G.h2b(p[0], p[1], p[2]); if (b[1] < lo.y) lo = { y: b[1], xh: p[0] }; } return lo; })();
  // the parent's bag at s (the child's tail tip station), its cup 17 mm behind, on the line bagY; tipDy: the tip's height above the pack line
  function bagUpdate(B, s, tipDy, bagY, bagR, show) {
    B.bagG.visible = show; if (!show) return;
    const key = s.toFixed(1) + "|" + tipDy.toFixed(2); if (key === B.bagKey) return; B.bagKey = key;
    const cup = Math.max(4, s - SPECS.CUP_BACK), Rc = S.D_CUP / 2, n = 40, Np = 48, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const x = 6 + (cup - 2 - 6) * i / n, y0 = bagY(x, cup, tipDy), r = Math.min(bagR(x, y0), Rc) * (cup < 30 ? lerp(0.8, 1, (cup - 4) / 26) : 1);
      const crumple = cup < 30 ? 1.5 * Math.sin(i * 2.1) : 0;
      for (let j = 0; j <= Np; j++) { const a = 2 * Math.PI * j / Np, rr = r - Math.abs(crumple) - 0.3 * Math.abs(Math.sin(5 * a + i)); pos.push(x, y0 + rr * Math.sin(a), rr * Math.cos(a)); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < Np; j++) { const q = i * (Np + 1) + j; idx.push(q, q + Np + 1, q + 1, q + 1, q + Np + 1, q + Np + 2); }
    const gb = new THREE.BufferGeometry(); gb.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gb.setAttribute("dens", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); gb.setIndex(idx); gb.computeVertexNormals();
    B.bag.geometry.dispose(); B.bag.geometry = gb;
    const yc = S.YC + tipDy, cg = new THREE.LatheGeometry([[3.2, -1.6], [Rc * 0.55, -0.8], [Rc, 1.6], [Rc - 1.2, 2.2], [Rc * 0.55, 0.6], [3.2, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 48); cg.rotateZ(-Math.PI / 2);
    B.cup.geometry.dispose(); B.cup.geometry = cg; B.cup.position.set(cup - 1.6, yc, 0); B.cup.children[0].geometry.dispose(); B.cup.children[0].geometry = new THREE.EdgesGeometry(cg, 30);
    B.stub.position.set(cup + SPECS.STUB / 2, yc, 0); B.tip.position.set(cup + SPECS.STUB + SPECS.TIP_L / 2, yc, 0); B.bead.position.set(cup + SPECS.STUB + SPECS.TIP_L - 2, yc, 0);
    const pts = [], L = cup - 7, turns = Math.max(2, L / 9), hr = 9; for (let i = 0; i <= 200; i++) { const t = i / 200, x = 6 + t * L, a = t * turns * 2 * Math.PI, y0 = bagY(x, cup, tipDy); pts.push(V3(x, y0 + hr * Math.cos(a), hr * Math.sin(a))); }
    B.helix.geometry.dispose(); B.helix.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.7, 6, false);
  }
  // the Section view's cut faces at z = 0 (gray): the wall between the skins, the tail from the skin to the axis line
  function capsUpdate(B) {
    const st = B.st; if (!st) return; const key = B.key; if (key === B.capKey) return; B.capKey = key;
    for (const c of [...B.caps.children]) { B.caps.remove(c); c.geometry.dispose(); }
    const open = G.OPEN(st.g), o = [0, 0, 0], q = [0, 0, 0];
    for (const th of [Math.PI / 2, -Math.PI / 2]) {
      const pos = [], idx = [], ol = [], il = []; const n = 120;
      for (let i = 0; i <= n; i++) { const u = i / n; G.outerPt(st, u, th, o); const xh = G.unmapX(o[0], st.g); let inner;
        if (open > 0.01 && xh >= G.XF) { G.innerPt(st, clamp((xh - G.XF) / (G.cutXi(th) - G.XF), 0, 1), th, q); inner = q.slice(); }
        else { const c = G.secState(st, xh); inner = [o[0], xh < G.XF && xh > G.XT ? G.PODY + Math.sign(Math.sin(th)) * 36.5 : c.cy, 0]; if (xh <= G.XT) inner[1] = c.cy + Math.sign(Math.sin(th)) * 3.6; }
        const a = G.h2b(...o), b = G.h2b(...inner); pos.push(...a, ...b); ol.push(V3(...a)); il.push(V3(...b)); if (i) { const k = 2 * i; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, CAPM); m.renderOrder = 2; B.caps.add(m, new THREE.Line(new THREE.BufferGeometry().setFromPoints(ol), CAPL));
      if (open > 0.01) { const lp = []; for (let a = 0; a <= 16; a++) { G.lipPt(st, th, Math.PI * a / 16, o); lp.push(V3(...G.h2b(...o))); } B.caps.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), CAPL));
        B.caps.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(il.filter((p, i) => G.unmapX(ol[i] ? ol[i].x : 0, st.g) >= 0)), CAPL)); }
    }
  }
  root.Body65 = { makeBody, shape, bagUpdate, capsUpdate, CLIP, MATS, skinMat, solid, lineMat, edged, paths, KEEL, SPECS };
})(typeof window !== "undefined" ? window : globalThis);
