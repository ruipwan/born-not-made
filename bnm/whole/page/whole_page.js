/* Born, Not Made, Whole process page: the scene, the drawing of the state of whole_core.js, the timeline, the panels. */
"use strict";
const W = WC, M = WC.M;
let G = null, CHK = null, ARMJ = null;
const OBJ = { bowls: {}, tails: {}, arms: {}, parts: {}, nb: {}, feed: {}, drawers: {}, mags: {} };
const BXCLIP = { c1: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100), c2: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100), c3: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100), P: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100) };
const TLCLIP = {};
const mat4 = (a) => new THREE.Matrix4().fromArray(a);
const poseM = (p) => mat4(M.pose(p));

/* ------------------------------------------------------------------ time: display seconds <-> real seconds, slow where something changes hands */
const TL = { T: 0, total: 0, playing: true, speed: 1, knots: [], stages: [], lastStage: -1 };
function buildTime() {
  // real seconds per display second: the smallest rate of the windows that cover a moment; 3400 elsewhere (an hour in a second)
  const T = W.T, H = 3600, base = 3400;
  const win = [[0, T.c1_cm1 + 60, 9], [T.c1_cm1 + 60, T.c1_se0, 40], [T.c1_se0, T.c1_se1 + 30, 10], [T.c1_se1 + 30, T.c1_cure1, 1800], [T.c1_cure1, T.b_dock3 + 60, 22],
    [T.b_dock3 + 60, T.hp0 - 60, 200], [T.hp0 - 60, T.pod_pressed + 400, 90], [T.pod_pressed + 400, T.hp1, 2200], [T.dr1, T.as1 + 60, 10], [T.bi0, T.free + 60, 7],
    [T.free + 60, T.free + 240 * 60, 380], [T.nextShell0 - 600, T.end, 45], [T.tsOut0, T.tsOut1, 60]];
  const edges = [...new Set([0, W.total, ...win.flatMap((w) => [w[0], w[1]])])].filter((x) => x >= 0 && x <= W.total).sort((a, b) => a - b);
  TL.knots = [[0, 0]]; let d = 0;
  for (let i = 1; i < edges.length; i++) { const a = edges[i - 1], b = edges[i], mid = (a + b) / 2; let r = base; for (const w of win) if (mid >= w[0] && mid < w[1]) r = Math.min(r, w[2]); d += (b - a) / r; TL.knots.push([d, b]); }
  TL.total = d;
  const st = [["circuit", "Circuit", 0, T.b_dock3 + 60, "Two tails write a circuit on a flexible sheet, seat sockets on a lattice and tiles in the sockets, and seal the board as a pod"],
    ["shells", "Shells", T.b_dock3 + 60, T.bi0, "Tail B brings the pod to cell 3; two tails print the next head folded flat in the gel, the pod inside the wall; in cell 2 the links of a new arm print and cure"],
    ["birth", "Birth", T.bi0, T.free + 60, "The newborn leaves soft at 18 percent of its air, pushed in two strokes over the low sill and drawn the rest of the way"],
    ["parenting", "Parenting", T.free + 60, T.dr1 - 30, "Beside the parent body the newborn grows as it learns: echelon, finding a tail face, docking; then it goes off alone, longer each time"],
    ["arm", "Arm", T.dr1 - 30, T.as1 + 60, "Two tails build the arm from the base up; each motor and each joint closes between two cups; two joints no cup reaches are drawn as open moves"],
    ["next", "Next", T.as1 + 60, T.end, "The tail shell is printed and goes over the new arm; the grown newborn docks to the new tail and becomes a body that can print"]];
  TL.stages = st.map(([k, name, r0, r1, text], i) => ({ k, name, r0, r1, d0: r2d(r0), d1: r2d(r1), text, i }));
}
function d2r(d) { const K = TL.knots; if (d <= 0) return 0; for (let i = 1; i < K.length; i++) if (d <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (d - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
function r2d(r) { const K = TL.knots; if (r <= 0) return 0; for (let i = 1; i < K.length; i++) if (r <= K[i][1]) return lerp(K[i - 1][0], K[i][0], (r - K[i - 1][1]) / (K[i][1] - K[i - 1][1])); return TL.total; }

function quiltTextures(img) {
  const W = img.width, H = img.height, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.drawImage(img, 0, 0); const src = g.getImageData(0, 0, W, H).data;
  const col = g.createImageData(W, H), bump = g.createImageData(W, H);
  for (let k = 0; k < W * H; k++) { const line = src[4 * k] / 255, puff = src[4 * k + 1] / 255; const v = 236 - 38 * line - 22 * (1 - puff) * (1 - puff);          // round 3, point E: soft ribs (the puff of the channels), the seam only a quiet line
    col.data[4 * k] = v - 4; col.data[4 * k + 1] = v; col.data[4 * k + 2] = v + 4; col.data[4 * k + 3] = 255; const b = 255 * puff; bump.data[4 * k] = bump.data[4 * k + 1] = bump.data[4 * k + 2] = b; bump.data[4 * k + 3] = 255; }
  const mk = (d) => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; cv.getContext("2d").putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t; };
  return { map: mk(col), bump: mk(bump) };
}

/* ------------------------------------------------------------------ geometry */
function tailGeo() { const t = G.tail, b = atob(t.v), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); const q = new Int16Array(u8.buffer), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] * t.scale;
  const bi = atob(t.t), ui = new Uint8Array(bi.length); for (let i = 0; i < bi.length; i++) ui[i] = bi.charCodeAt(i); const idx = new Uint16Array(ui.buffer);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; }
/* the bowl: the grid of whole_geom.json is the inner face (half section, floor center to roof center); mirrored to a full ring; the outer skin is the inner offset by the wall */
function bowlBase(form) {
  const F = G.forms[form], nx = F.nx, m = F.m, P = F.P, nv = 2 * m - 2, N = nx * nv;
  const inner = new Float32Array(N * 3), zone = new Uint8Array(N), gs = new Float32Array(N), xs = new Float32Array(N);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nv; j++) { const jj = j < m ? j : nv - j, k = (i * m + jj) * 3, d = i * nv + j, sg = j < m ? 1 : -1;
    inner[3 * d] = P[k]; inner[3 * d + 1] = sg * P[k + 1]; inner[3 * d + 2] = P[k + 2]; zone[d] = F.Z[i * m + jj]; gs[d] = jj / (m - 1); xs[d] = i / (nx - 1); }
  // outward direction in the section plane, from the section's middle; the keel band thinner
  const outer = new Float32Array(N * 3);
  for (let i = 0; i < nx; i++) { let zc = 0; for (let j = 0; j < nv; j++) zc += inner[3 * (i * nv + j) + 2]; zc /= nv;
    for (let j = 0; j < nv; j++) { const d = i * nv + j, y = inner[3 * d + 1], z = inner[3 * d + 2], dy = y, dz = (z - zc) * 0.85, L = Math.hypot(dy, dz) || 1, t = z < 0.01 ? 0.0145 : 0.015;
      outer[3 * d] = inner[3 * d]; outer[3 * d + 1] = y + dy / L * t; outer[3 * d + 2] = z + dz / L * t; } }
  return { form, F, nx, nv, N, inner, outer, zone, gs, xs };
}
function gridGeo(pos, nx, nv, uvs) {
  const n1 = nv + 1, P = new Float32Array(nx * n1 * 3), UV = new Float32Array(nx * n1 * 2), idx = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j <= nv; j++) { const s = (i * nv + (j % nv)) * 3, d = i * n1 + j; P[3 * d] = pos[s]; P[3 * d + 1] = pos[s + 1]; P[3 * d + 2] = pos[s + 2]; UV[2 * d] = i / (nx - 1) * 3; UV[2 * d + 1] = j / nv * 4; }
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nv; j++) { const a = i * n1 + j, b = a + 1, c = a + n1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function setGrid(g, pos, nx, nv) { const P = g.attributes.position.array, n1 = nv + 1; for (let i = 0; i < nx; i++) for (let j = 0; j <= nv; j++) { const s = (i * nv + (j % nv)) * 3, d = i * n1 + j; P[3 * d] = pos[s]; P[3 * d + 1] = pos[s + 1]; P[3 * d + 2] = pos[s + 2]; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
function capGeo(base, i, pos) { const nv = base.nv, P = [], ix = []; const O = pos ? pos.o : base.outer, I = pos ? pos.i : base.inner;
  for (let j = 0; j <= nv; j++) { const s = (i * nv + (j % nv)) * 3; P.push(O[s], O[s + 1], O[s + 2], I[s], I[s + 1], I[s + 2]); if (j) ix.push(2 * j - 2, 2 * j - 1, 2 * j, 2 * j - 1, 2 * j + 1, 2 * j); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
let QTEX = null;
function quiltMats(clip) {
  const outerM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xffffff), roughness: 0.6, metalness: 0, clearcoat: 0.05, clearcoatRoughness: 0.7, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.FrontSide, clippingPlanes: clip, emissive: new THREE.Color(0x15181b) });
  const innerM = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xdfe6ea).convertSRGBToLinear(), roughness: 0.5, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.FrontSide, clippingPlanes: clip });
  if (QTEX) { outerM.bumpMap = QTEX.bump; outerM.bumpScale = 0.18; } QM.push(outerM); return { outerM, innerM };
}
const QM = [];
function makeBowl(form, clip) {
  const base = bowlBase(form), grp = new THREE.Group(); grp.matrixAutoUpdate = false;
  const { outerM, innerM } = quiltMats(clip);
  const og = gridGeo(base.outer, base.nx, base.nv), ig = gridGeo(base.inner, base.nx, base.nv);
  const o = new THREE.Mesh(og, outerM), i = new THREE.Mesh(ig, innerM); o.renderOrder = 7.2; i.renderOrder = 7.0; grp.add(o, i);
  const capM = clayMat(0xe9edee, { opacity: 0.7, side: THREE.DoubleSide, sub: 0.3, clip });
  const c0 = new THREE.Mesh(capGeo(base, 0), capM), c1 = new THREE.Mesh(capGeo(base, base.nx - 1), capM); c0.renderOrder = c1.renderOrder = 7.3; grp.add(c0, c1);
  R3.scene.add(grp); return { grp, base, og, ig, o, i, c0, c1, capM, outerM, innerM };
}
/* the newborn morph: zones fill in order; a vertex of a zone not yet filled lies limp and folded on the filled part (prescribed, bowl_design zones) */
const ZS = [[0, 0.06], [0.06, 0.183], [0.183, 0.389], [0.389, 0.467], [0.467, 0.683], [0.683, 1.0]];
function morph(base, f, out) {
  const F = base.F, xt = F.xt, N = base.N, I = base.inner, O = base.outer, pk = G.fold.pack_mm, pL = pk[0] / 2000, pW = pk[1] / 2000, pH = pk[2] / 1000;
  const Lx = f < 0.06 ? lerp(pL, 0.2205, W.ease(f / 0.06)) : f < 0.467 ? 0.2205 : lerp(0.2205, xt, W.ease((f - 0.389) / 0.078));
  const wRaft = f < 0.389 ? 0.0948 : F.B + 0.015;
  for (let d = 0; d < N; d++) { const z0 = ZS[base.zone[d]], u = W.ease((f - z0[0]) / (z0[1] - z0[0])), s = base.gs[d];
    for (const [src, dst] of [[I, out.i], [O, out.o]]) { const k = 3 * d, x = src[k], y = src[k + 1], z = src[k + 2];
      if (u >= 1) { dst[k] = x; dst[k + 1] = y; dst[k + 2] = z; continue; }
      let lx, ly, lz;
      if (f < 0.02) { lx = x / xt * pL; ly = Math.sign(y) * Math.min(1, Math.abs(y) / 0.16) * pW; lz = 0.003 + s * (pH - 0.006) + (src === O ? 0.0022 : 0); }
      else { lx = x / xt * Lx; const sw = clamp((s - 0.22) / 0.78, 0, 1); ly = Math.sign(y) * Math.min(Math.abs(y), wRaft - 0.006) * (1 - 0.55 * sw); lz = (f < 0.06 ? 0.02 : 0.03) + sw * (f < 0.389 ? 0.1 : 0.08) + (src === O ? 0.0024 : 0) + 0.0015 * Math.sin(sw * 14 + x * 22); }
      dst[k] = lerp(lx, x, u); dst[k + 1] = lerp(ly, y, u); dst[k + 2] = lerp(lz, z, u); } }
}
function makeNewborn(form) {
  const b = makeBowl(form, []); b.out = { i: new Float32Array(b.base.N * 3), o: new Float32Array(b.base.N * 3) }; b.lastKey = ""; b.grp.visible = false;
  // its sensors leave their marks: windows, membranes and bumps (bowl_design variation features)
  for (const ft of b.base.F.features) { const s = ft.kind === "flow" ? 0.02 : ft.kind === "camera" ? 0.015 : ft.kind === "light" ? 0.012 : 0.01;
    const g = ft.kind === "flow" ? new THREE.SphereGeometry(s, 16, 10) : new THREE.CircleGeometry(s, 24); const m = new THREE.Mesh(g, clayMat(ft.kind === "camera" || ft.kind === "light" ? 0x9aa3aa : 0xf2f2ee, { opacity: ft.kind === "flow" ? 0.6 : 0.8, side: THREE.DoubleSide, sub: 0.3 }));
    const y = ft.side * (b.base.F.B + 0.016), z = ft.z_mm / 1000; m.position.set(ft.x_mm / 1000, ft.side ? y : 0, ft.kind === "light" ? b.base.F.hs + 0.225 + b.base.F.crown + 0.016 : z);
    if (ft.kind !== "flow") { if (ft.kind === "light") m.rotation.set(0, 0, 0); else m.rotation.x = ft.side > 0 ? -Math.PI / 2 : Math.PI / 2; } else m.scale.set(1, 0.6, 0.6);
    m.userData.feat = 1; b.grp.add(m); (b.feats = b.feats || []).push(m); }
  return b;
}
function updateNewborn(b, f, mapFn) {
  const key = f.toFixed(4) + (mapFn ? mapFn.key : "");
  if (key === b.lastKey) return; b.lastKey = key; morph(b.base, f, b.out);
  if (mapFn) for (const arr of [b.out.i, b.out.o]) for (let k = 0; k < arr.length; k += 3) { const p = mapFn(arr[k], arr[k + 1], arr[k + 2]); arr[k] = p[0]; arr[k + 1] = p[1]; arr[k + 2] = p[2]; }
  setGrid(b.og, b.out.o, b.base.nx, b.base.nv); setGrid(b.ig, b.out.i, b.base.nx, b.base.nv);
  for (const [c, i] of [[b.c0, 0], [b.c1, b.base.nx - 1]]) { c.geometry.dispose(); c.geometry = capGeo(b.base, i, b.out); }
  if (b.feats) for (const m of b.feats) m.visible = f > 0.6 && !mapFn;
}
/* the exit: the raft lies on the path of its underside (bowl_design _path), the bow first; its body length maps to arc length on the path */
let PATH = null;
function buildPath() { const x = G.birth.path_x, z = G.birth.path_z, s = [0]; for (let i = 1; i < x.length; i++) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])); PATH = { x, z, s, L: s[s.length - 1] };
  let i0 = 0; while (i0 < x.length - 1 && x[i0] < -0.2305) i0++; PATH.s0 = s[i0]; }
function pathAt(sv) { const P = PATH, s = P.s; let i = 1; while (i < s.length - 1 && s[i] < sv) i++; const u = clamp((sv - s[i - 1]) / ((s[i] - s[i - 1]) || 1), 0, 1); const x = lerp(P.x[i - 1], P.x[i], u), z = lerp(P.z[i - 1], P.z[i], u), tx = P.x[i] - P.x[i - 1], tz = P.z[i] - P.z[i - 1], L = Math.hypot(tx, tz) || 1; return [x, z, -tz / L, tx / L]; }

/* ------------------------------------------------------------------ the tail: translucent milky skin, the arm, the feed, the drawer, the magazine */
let TAILG = null, ARMGEO = {};
function tailMat(clip) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xf4f3ef).convertSRGBToLinear(), roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: clip, envMapIntensity: 0.9 });
  m.onBeforeCompile = (sh) => addWater(sh, { line: 0.9, sub: 0.35, sss: 0.4, sssi: 0, grain: 0.05 }); m.customProgramCacheKey = () => "tailmilk" + (clip ? clip.length : 0); return m;
}
function makeTail(k) {
  const grp = new THREE.Group(); grp.matrixAutoUpdate = false; R3.scene.add(grp);
  const clip = [TLCLIP[k] = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100)];
  const skin = new THREE.Mesh(TAILG, tailMat(clip)); skin.renderOrder = 6.8; grp.add(skin);
  const skin2 = new THREE.Mesh(TAILG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.BackSide, clippingPlanes: clip })); skin2.renderOrder = 6.7; grp.add(skin2);
  const rim = clayMat(0xe6e4dd, { sub: 0.5 }); const pts = G.ring.map(([y, z]) => [y, z]);
  const loop = []; for (const [y, z] of pts) loop.push(new THREE.Vector3(-0.25 * Math.max(z - 0.105, 0), y, z)); for (let i = pts.length - 1; i >= 0; i--) loop.push(new THREE.Vector3(-0.25 * Math.max(pts[i][1] - 0.105, 0), -pts[i][0], pts[i][1]));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 160, 0.0022, 6, true), rim); grp.add(tube);
  // the magnets of the face (quilt.json magnets on the leaning face)
  for (const mg of G.tail.magnets) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 16).rotateZ(Math.PI / 2), clayMat(0x6f757c, { rough: 0.3 })); d.position.set(mg[0] - 0.002, mg[1], mg[2]); grp.add(d); }
  const o = { grp, skin, skin2, clip, k };
  o.feed = makeFeed(grp); o.drawer = makeDrawer(grp); o.mag = makeMagazine(grp);
  o.arm = makeArm(grp); return o;
}
function makeArm(parent) {
  const grp = new THREE.Group(); parent.add(grp); const mat = clayMat(0xeef2f4, { opacity: 0.16, side: THREE.DoubleSide, sub: 0.3, rough: 0.18 }), links = {};
  for (const n in ARMGEO) { const m = new THREE.Mesh(ARMGEO[n], mat); m.matrixAutoUpdate = false; m.renderOrder = 6.5; grp.add(m); links[n] = m; edgeLines(m, 38, 0.2, 0xdfe3ea); }
  // the motors stay opaque (three, as drawn on the Quilted page; the real count is not verified)
  const dark = clayMat(0x7d828a, { rough: 0.32, sss: 0.1 }), steel = clayMat(0xc4c8cc, { rough: 0.25 }), org = { base: new THREE.Group(), yaw: new THREE.Group() }; for (const g of [org.base, org.yaw]) { g.matrixAutoUpdate = false; grp.add(g); }
  const add = (g, geo, mt, x, y, z) => { const m = new THREE.Mesh(geo, mt); m.position.set(x, y, z); g.add(m); edgeLines(m, 30, 0.5); return m; };
  const S = G.arm.S; add(org.base, new THREE.BoxGeometry(0.042, 0.042, 0.04), dark, 0, -0.004, 0.036);
  for (const sg of [-1, 1]) { add(org.yaw, new THREE.BoxGeometry(0.038, 0.042, 0.042), dark, sg * 0.062, S[1], S[2]); add(org.yaw, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 24).rotateZ(Math.PI / 2), steel, sg * 0.034, S[1], S[2]); }
  // the one head: nozzle on its stem, soft cup beside it
  const head = new THREE.Group(); grp.add(head); const cl = clayMat(0xeef2f4, { opacity: 0.3, side: THREE.DoubleSide, sub: 0.3 }), soft = clayMat(0xe6e4dd, { opacity: 0.75, sub: 0.5 });
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.052).translate(0, 0, 0.026), cl); head.add(hb); edgeLines(hb, 30, 0.35);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 12).rotateX(Math.PI / 2).translate(0, 0, -0.5), cl); head.add(stem);
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0008, 0.012, 10).rotateX(Math.PI / 2), steel); head.add(noz);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0075, 0.012, 16, 1, true).rotateX(Math.PI / 2), soft); head.add(cup);
  return { grp, links, org, head, stem, noz, cup };
}
function poseArmObj(a, base, q, ext) {
  const L = W.linkMats(base, q); for (const n in a.links) a.links[n].matrix.copy(mat4(L[n])); a.org.base.matrix.copy(mat4(base)); a.org.yaw.matrix.copy(mat4(L._yaw));
  const f = W.fkArm(q, ext); return f;
}
function setHead(a, f, q, ext, tipW) { a.head.position.set(...f.H); a.head.rotation.set(0, 0, q[0]); const Ls = G.arm.tools.cup + (G.arm.tools.needle - G.arm.tools.cup) * ext;
  a.stem.scale.set(1, 1, Ls - 0.006); a.noz.position.set(0, 0, -Ls); a.cup.position.set(-0.028, 0, -G.arm.tools.cup + 0.014); }
/* the feed in the tail: a magazine of 50 mL 1:1 cartridges, one in the holder, the lead screw pusher on a NEMA 17, the 16 element mixer, the hose */
function makeFeed(parent) {
  const g = new THREE.Group(); g.position.set(-0.09, -0.115, 0.195); parent.add(g);
  const white = clayMat(0xf4f4f0, { opacity: 0.55, sub: 0.4, side: THREE.DoubleSide }), clear = clayMat(0xeef2f4, { opacity: 0.25, side: THREE.DoubleSide, sub: 0.3 }), dark = clayMat(0x7d828a, { rough: 0.32 }), steel = clayMat(0xc4c8cc, { rough: 0.25 }), silA = clayMat(0xe9e7df, { opacity: 0.85, sub: 0.5 }), silB = clayMat(0xb9c4cc, { opacity: 0.85, sub: 0.5 });
  const barrel = (y, m) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0118, 0.0118, 0.095, 24, 1, true).rotateZ(Math.PI / 2), white); b.position.set(0, y, 0); g.add(b); const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 1, 20).rotateZ(Math.PI / 2), m); g.add(fill); fill.position.y = y; return fill; };
  const fa = barrel(-0.0125, silA), fb = barrel(0.0125, silB);
  const pist = [-0.0125, 0.0125].map((y) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.006, 20).rotateZ(Math.PI / 2), dark); p.position.y = y; g.add(p); return p; });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.026), steel); g.add(plate);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 10).rotateZ(Math.PI / 2), steel); screw.position.set(-0.1, 0, 0); g.add(screw);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.042), dark); motor.position.set(-0.165, 0, 0); g.add(motor); edgeLines(motor, 30, 0.4);
  const man = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.026), white); man.position.set(0.053, 0, 0); g.add(man);
  const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.077, 12, 1, true).rotateZ(Math.PI / 2), clear); mixer.position.set(0.0975, 0, 0); g.add(mixer);
  // the 16 helical elements, each turned 90 degrees against the next
  const el = []; for (let i = 0; i < 16; i++) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0042, 0.0005), clayMat(i % 2 ? 0xd9d6cc : 0xaab4bb, { opacity: 0.9 })); e.position.set(0.063 + i * 0.0039, 0, 0); e.rotation.x = i * Math.PI / 2 + Math.PI / 4; g.add(e); el.push(e); }
  const flow = []; for (let i = 0; i < 24; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.0011, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 1.55) })); g.add(d); flow.push(d); }
  return { g, fa, fb, pist, plate, screw, flow, xEnd: 0.136 };
}
function makeDrawer(parent) { const g = new THREE.Group(); parent.add(g); const m = clayMat(0xeef0ee, { opacity: 0.5, side: THREE.DoubleSide, sub: 0.4 });
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.004), m); tray.position.set(0.06, 0, 0.119); g.add(tray); edgeLines(tray, 30, 0.4);
  for (const y of [-0.055, 0.055]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.003, 0.012), m); w.position.set(0.06, y, 0.125); g.add(w); }
  return { g }; }
function makeMagazine(parent) { const g = new THREE.Group(); g.position.set(-0.3, 0, 0.06); parent.add(g); const m = clayMat(0xf4f4f0, { opacity: 0.4, sub: 0.4 }), items = [];
  for (let i = 0; i < 20; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.048, 0.024), m); c.position.set(0, (i % 2 ? 1 : -1) * 0.026, (i >> 1) * 0.0255); c.scale.set(1, 0.95, 0.95); g.add(c); items.push(c); }
  return { g, items }; }

/* ------------------------------------------------------------------ parts */
function makePart(p) {
  let mesh;
  if (p.mesh && ARMGEO[p.mesh]) { mesh = new THREE.Mesh(ARMGEO[p.mesh], clayMat(0xf1f0ea, { opacity: 0.6, side: THREE.DoubleSide, sub: 0.4, rough: 0.3 })); edgeLines(mesh, 38, 0.3); mesh.userData.link = p.mesh; }
  else { const s = p.size; let hex = 0xe9ebe8, op = 0.9;
    if (/polyimide/.test(p.kind)) { hex = 0xd8a85e; op = 0.75; } else if (/socket/.test(p.kind)) hex = 0x6a6e73; else if (/tile/.test(p.kind)) hex = 0x2e3135; else if (/Compute Module/.test(p.kind)) hex = 0x5f7a6c; else if (/Flex-RV/.test(p.kind)) hex = 0xb8935a;
    else if (/pod/.test(p.kind)) { hex = 0xe4e9e6; op = 0.55; } else if (/motor/.test(p.kind)) hex = 0x7d828a; else if (/board/.test(p.kind)) hex = 0x5f7a6c; else if (/bearing/.test(p.kind)) hex = 0xc4c8cc;
    mesh = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), clayMat(hex, { opacity: op, sub: 0.3, rough: 0.4 })); edgeLines(mesh, 30, 0.35, 0xdfe3ea); }
  mesh.matrixAutoUpdate = false; mesh.renderOrder = 6.6; mesh.visible = false; R3.scene.add(mesh); return mesh;
}
/* the board's insides drawn on the pod: the pod contains the sheet, the sockets, the tiles and the module, seen through the silicone */

/* ------------------------------------------------------------------ scene */
const SC3 = {};
function buildScene() {
  buildGallery(); buildWater();
  // a soft work light over each cell (the Quilted page has one lamp; three cells need light on the work)
  for (const c of W.CELLS) { const s = new THREE.SpotLight(0xfff2e0, 14.0, 0, 0.34, 0.8, 2); s.position.set(c.c[0], c.c[1] - 0.15, 1.6); s.target.position.set(c.c[0], c.c[1], 0); R3.scene.add(s, s.target); }
  { const s = new THREE.SpotLight(0xfff2e0, 9.0, 0, 0.6, 0.85, 2); s.position.set(0.3, -1.45, 2.0); s.target.position.set(0.3, -1.45, 0); R3.scene.add(s, s.target); }
  for (const n in ARMJ.parts) { const p = ARMJ.parts[n], g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(b64f32(p.p), 3)); g.setIndex(new THREE.BufferAttribute(b64u32(p.i), 1)); g.computeVertexNormals(); ARMGEO[n] = g; }
  TAILG = tailGeo();
  for (const c of W.CELLS) { const b = makeBowl("parent", [BXCLIP["c" + c.id]]); b.grp.matrix.copy(poseM(W.bowlPose(c.id))); OBJ.bowls["c" + c.id] = b;
    if (c.gel) b.gel = makeGel(b); }
  OBJ.bowls.P = makeBowl("parent", [BXCLIP.P]); OBJ.bowls.P.gel = makeGel(OBJ.bowls.P);
  for (const k of ["A", "B", "C", "D", "E", "F", "P", "N"]) OBJ.tails[k] = makeTail(k);
  for (const k of ["N1", "N2", "N3"]) OBJ.nb[k] = makeNewborn({ N1: "Watcher", N2: "Listener", N3: "Feeler" }[k]);
  for (const p of W.PARTS) OBJ.parts[p.id] = makePart(p);
  // the print in cell 3: the folded pack grows layer by layer; the bead of the current layer is drawn from the arm programs
  const pk = W.PACK, pm = clayMat(0xf1f2ee, { opacity: 0.72, sub: 0.5, sss: 0.4, rough: 0.5 });
  SC3.pack = new THREE.Mesh(new THREE.BoxGeometry(pk.L, pk.W, 1).translate(0, 0, 0.5), pm); SC3.pack.matrixAutoUpdate = false; R3.scene.add(SC3.pack); edgeLines(SC3.pack, 30, 0.25);
  SC3.lines = new THREE.Group(); R3.scene.add(SC3.lines);
  const lm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  SC3.layerLines = []; for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 400), 3)); const l = new THREE.Line(g, lm); l.frustumCulled = false; R3.scene.add(l); SC3.layerLines.push(l); }
  const tm = clayMat(0xf1f2ee, { opacity: 0.6, sub: 0.5 }); SC3.tpack = new THREE.Mesh(new THREE.BoxGeometry(W.TSPACK.L, W.TSPACK.W, 1).translate(0, 0, 0.5), tm); SC3.tpack.matrixAutoUpdate = false; R3.scene.add(SC3.tpack);
  // silver traces and the seal in cell 1
  const sm = new THREE.LineBasicMaterial({ color: 0xdfe6ee }); SC3.silver = new THREE.LineSegments(new THREE.BufferGeometry(), sm); SC3.silver.matrixAutoUpdate = false; R3.scene.add(SC3.silver);
  SC3.tray = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.01).translate(0, 0, 0.005), clayMat(0xe9e7e1, { sub: 0.4, opacity: 0.85 })); SC3.tray.matrixAutoUpdate = false; R3.scene.add(SC3.tray);
  SC3.seal = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.074, 0.012).translate(0, 0, 0.006), clayMat(0xeef0ec, { opacity: 0.5, sub: 0.5 })); SC3.seal.matrixAutoUpdate = false; R3.scene.add(SC3.seal);
  SC3.hose = []; for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 24), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xcfd6dc, transparent: true, opacity: 0.7 })); l.frustumCulled = false; R3.scene.add(l); SC3.hose.push(l); }
  // the open tail shell move (OPEN): a ghost of the shell over the arm
  SC3.shell = new THREE.Mesh(TAILG, tailMat([])); SC3.shell.matrixAutoUpdate = false; SC3.shell.visible = false; R3.scene.add(SC3.shell);
  buildLabels();
}
function makeGel(b) { const F = b.base.F, sh = new THREE.Shape(), xs = []; for (let i = 0; i <= 40; i++) xs.push(-F.a + 0.1 + (2 * F.a - 0.2) * i / 40);
  const hw = (x) => F.B - 0.01; sh.moveTo(xs[0], -hw(xs[0])); for (const x of xs) sh.lineTo(x, -hw(x)); for (let i = xs.length - 1; i >= 0; i--) sh.lineTo(xs[i], hw(xs[i])); sh.closePath();
  // the gel surface: from the flat floor up the humps to where the floor reaches the gel level
  const g = new THREE.ShapeGeometry(sh); const m = new THREE.Mesh(g, clayMat(0xdfeaf0, { line: 0, opacity: 0.34, side: THREE.DoubleSide, sub: 0.2, rough: 0.25 })); m.renderOrder = 6; b.grp.add(m);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2 * F.a - 0.12, 2 * F.B - 0.02, 1).translate(0, 0, 0.5), clayMat(0xd5e3ec, { line: 0, opacity: 0.12, side: THREE.DoubleSide, sub: 0.2 })); body.renderOrder = 4; b.grp.add(body);
  return { top: m, body }; }

/* ------------------------------------------------------------------ labels */
const LABS = [];
function buildLabels() { const vp = $("#vp");
  const add = (txt, fn, cls = "") => { const d = document.createElement("div"); d.className = "lab " + cls; d.textContent = txt; vp.appendChild(d); LABS.push({ d, fn }); };
  for (const k of ["A", "B", "C", "D", "E", "F", "P"]) add(k === "P" ? "parent body P" : "tail " + k, (S) => S.tails[k] ? W.toWorld(S.tails[k], [-0.2, 0, 0.36]) : null);
  add("new tail", (S) => S.t > W.T.nextShell1 && S.tails.N ? W.toWorld(S.tails.N, [-0.2, 0, 0.36]) : null);
  for (const c of W.CELLS) add("cell " + c.id + " · " + c.name.toLowerCase(), () => W.toWorld(W.bowlPose(c.id), [0, 0, 0.42]), "w");
  for (const k of ["N1", "N2", "N3"]) add({ N1: "N1 Watcher", N2: "N2 Listener", N3: "N3 Feeler" }[k], (S) => S.nb[k] && (k !== "N3" || S.nb[k].mode === "free") ? [S.nb[k].pose.x, S.nb[k].pose.y, S.nb[k].pose.z + 0.4] : null, "k");
}
const _v = new THREE.Vector3();
function updateLabels(S) { if (!TEXTON) return; const w = R3.host.clientWidth, h = R3.host.clientHeight;
  for (const L of LABS) { const p = L.fn(S); if (!p) { L.d.style.display = "none"; continue; } _v.set(...p).project(R3.camera); if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { L.d.style.display = "none"; continue; }
    L.d.style.display = ""; L.d.style.left = ((_v.x + 1) / 2 * w) + "px"; L.d.style.top = ((1 - _v.y) / 2 * h) + "px"; } }

/* ------------------------------------------------------------------ apply a state */
const FP = [];      // water footprints: [x, y, halfL, halfW, yaw]
function applyState(S, now) {
  const T = W.T; FP.length = 0;
  for (const c of W.CELLS) FP.push([c.c[0], c.c[1], W.G.forms.parent.xt + 0.015, W.G.forms.parent.B + 0.015, -Math.PI / 2]);
  // tails and their arms
  for (const k in OBJ.tails) { const o = OBJ.tails[k], p = S.tails[k]; const vis = !!p && !(k === "N" && S.t < T.nextShell1); o.grp.visible = vis; if (!vis) continue;
    o.grp.matrix.copy(poseM(p)); o.grp.matrixWorldNeedsUpdate = true; FP.push([...W.toWorld(p, [-0.215, 0, 0]).slice(0, 2), 0.225, 0.157, p.yaw]);
    const a = S.arms[k]; if (a) { const f = poseArmObj(o.arm, W.tailArmBase(), a.q, a.ext); setHead(o.arm, f, a.q, a.ext); o.arm.grp.visible = true; } else { const f = poseArmObj(o.arm, W.tailArmBase(), W.FOLD, 0); setHead(o.arm, f, W.FOLD, 0); }
    // the drawer slides out over the sill when its arm takes from it (design addition of this page)
    const use = S.parts.some((q) => q.seg.frame === "t" + k && q.pos[0] > 0.05) || (a && a.tip[0] > 0.08 && a.tip[2] > 0.11 && a.tip[0] < 0.13);
    o.drawer.g.position.x = lerp(o.drawer.g.position.x, use ? 0 : -0.12, 0.25);
    feedState(o, k, S, now);
    // the cut away while a camera looks into this tail
    o.clip[0].constant = (CAM === "feed" && k === FEEDTAIL) ? 0.0 : 100; if (CAM === "feed" && k === FEEDTAIL) o.clip[0].normal.set(...W.rot(p.yaw, [0, 1, 0])), o.clip[0].constant = -(o.clip[0].normal.x * p.x + o.clip[0].normal.y * p.y) + 0.07;
  }
  // P's bowl
  { const b = OBJ.bowls.P; b.grp.visible = true; b.grp.matrix.copy(poseM(S.P)); b.grp.matrixWorldNeedsUpdate = true; FP.push([S.P.x, S.P.y, W.G.forms.parent.xt + 0.015, W.G.forms.parent.B + 0.015, S.P.yaw]);
    b.gel.top.position.z = W.G.gel_z[0]; b.gel.body.scale.z = W.G.gel_z[0]; }
  // gel in cells
  for (const c of ["c2", "c3"]) { const g = OBJ.bowls[c].gel, z = S.cells[c].gel; g.top.visible = g.body.visible = z > 0.005; g.top.position.z = z; g.body.scale.z = Math.max(0.001, z); }
  // newborns
  for (const k in OBJ.nb) { const b = OBJ.nb[k], n = S.nb[k]; b.grp.visible = !!n; if (!n) continue;
    if (n.mode === "pack") { b.grp.visible = false; continue; }
    if (n.mode === "exit") { const adv = n.adv, x0 = -0.2305, Lr = 0.441, sS = PATH.s0 + adv, mapFn = (x, y, z) => { const u = (x / b.base.F.xt + 1) / 2, sv = sS + u * Lr, q = pathAt(sv); const zz = z - (n.f < 0.1 ? 0 : 0.0); return [q[0] + q[2] * zz, y, q[1] + q[3] * zz]; }; mapFn.key = adv.toFixed(4);
      updateNewborn(b, n.f, n.f > 0.03 ? mapFn : null); b.grp.matrix.copy(poseM(n.pose)); if (n.f <= 0.03) b.grp.matrix.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0)); }
    else { updateNewborn(b, n.f, null); b.grp.matrix.copy(poseM(n.pose)); FP.push([n.pose.x, n.pose.y, (n.f < 0.389 ? 0.2205 : b.base.F.xt) + 0.01, (n.f < 0.389 ? 0.095 : b.base.F.B + 0.015) + 0.005, n.pose.yaw]); }
    b.grp.matrixWorldNeedsUpdate = true; }
  // the print: pack height, the layer being printed, the beads
  const n3 = S.nb.N3, b3 = W.bowlPose(3);
  SC3.pack.visible = !!n3 && n3.mode === "pack"; if (SC3.pack.visible) { const h = Math.max(0.0005, n3.print * W.PACK.Hh); SC3.pack.matrix.copy(poseM(b3)).multiply(new THREE.Matrix4().makeScale(1, 1, h)); SC3.pack.matrixWorldNeedsUpdate = true; }
  beadLines(S);
  SC3.tpack.visible = S.t > T.ts0 && S.t < T.tsOut1; if (SC3.tpack.visible) { const h = Math.max(0.0005, S.print.tail * W.TSPACK.Hh); let m = poseM(b3); if (S.t > T.tsOut0) { const u = W.ease((S.t - T.tsOut0) / (T.tsOut1 - T.tsOut0)); m = poseM(b3).multiply(new THREE.Matrix4().makeTranslation(0.5 * u, 0, 0.06 * u)); } SC3.tpack.matrix.copy(m.multiply(new THREE.Matrix4().makeScale(1, 1, h))); SC3.tpack.matrixWorldNeedsUpdate = true; }
  // cell 1: tray, traces, seal
  const b1 = poseM(W.bowlPose(1)).multiply(new THREE.Matrix4().makeTranslation(W.BX, 0, 0));
  SC3.tray.matrix.copy(b1); SC3.tray.matrixWorldNeedsUpdate = true; SC3.tray.visible = S.t < T.b_undock;
  silverLines(S, b1);
  SC3.seal.visible = S.t > T.c1_se0 && S.t < T.c1_cure1 + 60; if (SC3.seal.visible) { SC3.seal.matrix.copy(b1).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0105)).multiply(new THREE.Matrix4().makeScale(1, 1, clamp((S.t - T.c1_se0) / (T.c1_se1 - T.c1_se0), 0.02, 1))); SC3.seal.matrixWorldNeedsUpdate = true; }
  // parts
  for (const p of W.PARTS) OBJ.parts[p.id].visible = false;
  for (const q of S.parts) { const mesh = OBJ.parts[q.p.id]; mesh.visible = true; let m;
    if (q.seg.newarm || (q.seg.mat && !q.seg.carried && !q.seg.lin)) { m = poseM(q.frame); if (q.seg.mat) m.multiply(mat4(q.seg.mat)); if (q.seg.newarm) m = poseM(q.frame).multiply(mat4(newArmMat(S, q.seg.newarm))); }
    else if (q.seg.mat && q.seg.carried) { m = new THREE.Matrix4().makeTranslation(...q.w).multiply(new THREE.Matrix4().makeRotationZ(0)).multiply(mat4(q.seg.mat)); }
    else if (q.seg.mat && q.seg.lin) { const u = W.ease((S.t - q.seg.t0) / (q.seg.t1 - q.seg.t0)); m = poseM(q.frame).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.004 * (1 - u))).multiply(mat4(q.seg.mat)); }
    else { m = new THREE.Matrix4().makeTranslation(...q.w).multiply(new THREE.Matrix4().makeRotationZ(q.yawW)); if (q.rot3) m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...q.rot3))); }
    if (q.seg.printed && S.t < q.seg.printed[1]) { const u = clamp((S.t - q.seg.printed[0]) / (q.seg.printed[1] - q.seg.printed[0]), 0, 1); mesh.visible = u > 0.02; m.multiply(new THREE.Matrix4().makeScale(1, 1, Math.max(0.05, u))); }
    if (q.seg.inwall) mesh.visible = !(S.nb.N3 && S.nb.N3.mode !== "pack") ;
    mesh.matrix.copy(m); mesh.matrixWorldNeedsUpdate = true; }
  // the shell over the arm (OPEN): drawn as a ghost
  SC3.shell.visible = S.t > T.nextShell0 && S.t < T.nextShell1; if (SC3.shell.visible) { const b2 = W.bowlPose(2), u = W.ease((S.t - T.nextShell0) / (T.nextShell1 - T.nextShell0)); const p = W.toWorld(b2, [W.NA.x + 0.147, 0, 0]); SC3.shell.matrix.copy(poseM({ x: p[0], y: p[1], z: 0.25 * (1 - u), yaw: b2.yaw + Math.PI })); SC3.shell.matrixWorldNeedsUpdate = true; }
  // water footprints
  for (let i = 0; i < 16; i++) { const f = FP[i]; if (f) { WMASK.uFP.value[i].set(f[0], f[1], f[2], f[3]); WMASK.uFQ.value[i].set(Math.cos(f[4]), Math.sin(f[4])); } else WMASK.uFP.value[i].set(0, 0, 0, -1); }
}
function newArmMat(S, n) { return W.linkMats(W.newArmBase(W.NA.x), W.NA.qAt(S.t))[n]; }
let FEEDTAIL = "E";
function feedState(o, k, S, now) {
  const F = o.feed, T = W.T, printing = (k === "E" || k === "B") && ((S.t > T.hp0 && S.t < T.hp1) || (S.t > T.ts0 && S.t < T.ts1));
  // which cartridge: the head job uses 19 per tail, the tail shell 17 (feed numbers); 27.7 min each
  let used = 0, frac = 1;
  if (S.t > T.hp0) { const tm = (Math.min(S.t, T.hp1) - T.hp0) / 60, per = W.G.feed.cartridge_min; used = Math.floor(tm / per); frac = 1 - (tm / per - used); if (S.t >= T.hp1) { used = W.G.feed.head.cartridges_per_tail; frac = 0; } }
  if (S.t > T.ts0) { const tm = (Math.min(S.t, T.ts1) - T.ts0) / 60, per = W.G.feed.cartridge_min; used = Math.floor(tm / per) ; frac = 1 - (tm / per - used); if (S.t >= T.ts1) { used = W.G.feed.tail_shell.cartridges_per_tail; frac = 0; } }
  if (!(k === "E" || k === "B")) { used = 0; frac = 1; }
  o.feedInfo = { used, frac, printing };
  const L = 0.095 * frac; F.fa.scale.set(1, L, 1); F.fb.scale.set(1, L, 1); F.fa.position.x = F.fb.position.x = 0.0475 - L / 2; const px = 0.0475 - L - 0.003; F.pist.forEach((p) => p.position.x = px); F.plate.position.x = px - 0.005;
  for (let i = 0; i < o.mag.items.length; i++) o.mag.items[i].visible = i >= used % 20 || !(k === "E" || k === "B");
  F.flow.forEach((d, i) => { d.visible = printing; if (printing) { const u = (now * 0.08 + i / 24) % 1; d.position.set(0.059 + u * 0.077, 0.0016 * Math.sin(u * 50 + i), 0.0016 * Math.cos(u * 50 + i)); } });
}
const _lp = new THREE.Vector3();
function beadLines(S) {
  const T = W.T; let i = 0;
  for (const k of ["E", "B"]) { const l = SC3.layerLines[i++], a = W.ARMS[k], tl = S.tails[k], arr = l.geometry.attributes.position.array; let n = 0;
    const st = S.arms[k]; const cur = st && st.key && st.key.layer !== undefined && st.draw ? st.key.layer : -1;
    if (cur >= 0 && tl) { for (const kk of a.prog) { if (kk.t > S.t) break; if (kk.layer === cur && kk.draw && n < 398) { const w = W.toWorld(tl, kk.p); arr.set([w[0], w[1], w[2] + 0.001 - (W.G.arm.tools.needle - W.G.arm.tools.cup) * 0], 3 * n); n++; } } if (n) { arr.set(st.tipW, 3 * n); n++; } }
    l.geometry.setDrawRange(0, n); l.geometry.attributes.position.needsUpdate = true; l.visible = n > 1;
    // the hose from the feed in the tail to the head
    const h = SC3.hose[i - 1], ha = h.geometry.attributes.position.array; if (tl && st && st.draw) { const o = OBJ.tails[k].feed, p0 = W.toWorld(tl, [-0.09 + o.xEnd, -0.115, 0.195]), p1 = st.tipW, mid = W.toWorld(tl, [st.fk.E[0], st.fk.E[1], st.fk.E[2] + 0.03]);
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(...p0), new THREE.Vector3(...mid), new THREE.Vector3(p1[0], p1[1], p1[2] + 0.06), new THREE.Vector3(...p1)]); for (let j = 0; j < 24; j++) { c.getPoint(j / 23, _lp); ha.set([_lp.x, _lp.y, _lp.z], 3 * j); } h.geometry.attributes.position.needsUpdate = true; h.visible = true; } else h.visible = false; }
}
function silverLines(S, b1) { const T = W.T; if (S.t < T.c1_tr0 || S.t > T.b_undock) { SC3.silver.visible = false; return; }
  const pts = [], tray = 0.0115; let prev = null; for (const kk of W.ARMS.A.prog) { if (kk.t > S.t) break; if (kk.draw === "silver") { const p = [kk.p[0] - W.G.forms.parent.a - W.BX, kk.p[1], tray + 0.0007]; if (prev) pts.push(...prev, ...p); prev = p; } else prev = kk.p && kk.draw === undefined ? null : prev; }
  const st = S.arms.A; if (st && st.draw === "silver" && prev) pts.push(...prev, st.tip[0] - W.G.forms.parent.a - W.BX, st.tip[1], tray + 0.0007);
  SC3.silver.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); SC3.silver.matrix.copy(b1); SC3.silver.matrixWorldNeedsUpdate = true; SC3.silver.visible = pts.length > 0; }

/* ------------------------------------------------------------------ cameras */
let CAM = "overview", AUTO = true, CAMSNAP = true, CAMMOVE = false, camGoal = null, TEXTON = false;
const CAMS = {
  overview: () => ({ p: [0.1, -3.1, 2.45], t: [0.05, -0.4, 0.0] }),
  c1: () => { const b = W.toWorld(W.bowlPose(1), [W.BX, 0, 0.01]); return { p: [b[0] + 0.17, b[1] - 0.2, 0.3], t: b }; },
  c2: () => { const b = W.toWorld(W.bowlPose(2), [0.0, 0, 0.06]); return { p: [b[0] + 0.42, b[1] - 0.46, 0.62], t: b }; },
  c3: () => { const b = W.toWorld(W.bowlPose(3), [0, 0, 0.04]); return { p: [b[0] + 0.42, b[1] - 0.46, 0.6], t: b }; },
  feed: () => { const tl = STATE && STATE.tails[FEEDTAIL] || W.dockPose(3, "back"), t = W.toWorld(tl, [-0.02, -0.115, 0.195]), o = W.rot(tl.yaw, [0.05, -0.26, 0.09]); return { p: [t[0] + o[0], t[1] + o[1], t[2] + o[2]], t }; },
  birth: () => { const b = W.toWorld(W.bowlPose(3), [0.35, 0, 0.07]); return { p: [b[0] + 0.85, b[1] - 0.05, 0.42], t: b }; },
  follow: () => { const n = STATE && STATE.nb.N3 && STATE.nb.N3.mode === "free" ? STATE.nb.N3.pose : (STATE ? STATE.P : { x: 0.4, y: -1.2 }); const P = STATE ? STATE.P : n; const t = [(n.x + P.x) / 2, (n.y + P.y) / 2, 0.08]; const k = Math.max(1, Math.hypot(n.x - P.x, n.y - P.y) / 0.7); return { p: [t[0] + 0.45 * k, t[1] - 1.25 * k, 0.95 * k], t }; },
  section: () => { const c = +activeCell()[1], b = W.toWorld(W.bowlPose(c), [0, 0, 0.1]); return { p: [b[0] + 1.1, b[1] + 0.05, 0.3], t: b }; },
};
function setCam(name, snap = false) { if (!CAMS[name]) return; CAM = name; camGoal = CAMS[name](); document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === name)); if (snap) CAMSNAP = true; CAMMOVE = true;
  for (const k in BXCLIP) BXCLIP[k].constant = 100; const cut = { c1: "c1", c2: "c2", c3: "c3", section: activeCell(), feed: null, birth: null }[name];
  if (cut) { const c = W.CELLS[+cut[1] - 1]; BXCLIP[cut].normal.set(1, 0, 0); BXCLIP[cut].constant = -(c.c[0] + 0.0); BXCLIP[cut].normal.set(-1, 0, 0); BXCLIP[cut].constant = c.c[0] + (name === "section" ? 0 : 0.02); } }
function activeCell() { const T = W.T, t = STATE ? STATE.t : 0; return t < T.b_dock3 ? "c1" : (t > T.dr1 - 60 && t < T.as1 + 300) || (t > T.nextShell0 - 600 && t < T.ntOut) ? "c2" : "c3"; }
function setText(v) { TEXTON = v; $("#vp").classList.toggle("notext", !v); const b = $("#txtBtn"); b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); if (!v) for (const L of LABS) L.d.style.display = "none"; }
function setAuto(v) { AUTO = v; $("#autoCam").classList.toggle("on", v); $("#autoCam").setAttribute("aria-pressed", String(v)); }
function autoCam(S) { const T = W.T, t = S.t; let want = "overview";
  if (t < 200) want = "overview"; else if (t < T.c1_cure1 - 60) want = "c1"; else if (t < T.b_dock3 + 60) want = "overview";
  else if (t < T.pod_pressed - 220) want = "feed"; else if (t < T.pod_pressed + 200) want = "c3"; else if (t < T.hp1) want = "c3"; else if (t < T.bi0 - 1800) want = "overview";
  else if (t < T.free + 120) want = "birth"; else if (t < T.dr1 - 30) want = "follow"; else if (t < T.as1 + 300) want = "c2"; else if (t < T.nextShell0 - 600) want = "follow"; else if (t < T.ntOut) want = "c2"; else want = "follow";
  FEEDTAIL = t < T.hp1 + 600 ? "B" : "E"; if (want !== CAM) setCam(want); }
const CAMV = { p: new THREE.Vector3(), t: new THREE.Vector3(), gp: new THREE.Vector3(), gt: new THREE.Vector3() };
function damp(cur, goal, vel, tau, dt) { for (const a of ["x", "y", "z"]) { const om = 2 / tau, x = om * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur[a] - goal[a], tmp = (vel[a] + om * ch) * dt; vel[a] = (vel[a] - om * tmp) * ex; cur[a] = goal[a] + (ch + tmp) * ex; } }
function stepCam(dt) { if (!camGoal) return; if (!(AUTO || CAMMOVE || CAMSNAP)) return; const c = R3.camera, tg = R3.controls.target, V = CAMV; camGoal = CAMS[CAM]();
  const k = R3.host.clientWidth < 520 ? 1.55 : 1; V.gt.set(...camGoal.t); V.gp.set(camGoal.t[0] + (camGoal.p[0] - camGoal.t[0]) * k, camGoal.t[1] + (camGoal.p[1] - camGoal.t[1]) * k, camGoal.t[2] + (camGoal.p[2] - camGoal.t[2]) * k);
  if (CAMSNAP) { c.position.copy(V.gp); tg.copy(V.gt); V.p.set(0, 0, 0); V.t.set(0, 0, 0); CAMSNAP = false; return; }
  damp(c.position, V.gp, V.p, 1.2, dt); damp(tg, V.gt, V.t, 1.0, dt); if (CAMMOVE && !AUTO && c.position.distanceTo(V.gp) < 0.003) CAMMOVE = false; }

/* ------------------------------------------------------------------ timeline, lanes */
function renderTrack() {
  const tr = $("#track"); tr.innerHTML = '<div class="stg2" id="stg2"></div><div class="ph" id="ph"></div>';
  const s2 = $("#stg2"); for (const s of TL.stages) { const d = document.createElement("div"); d.className = "seg"; d.style.flex = String(s.d1 - s.d0); d.textContent = s.name; d.title = s.text; d.onclick = (e) => { e.stopPropagation(); TL.T = s.d0 + 0.02; }; s2.appendChild(d); }
  const ln = $("#lanes"); ln.innerHTML = ""; const names = { c1: "cell 1", c2: "cell 2", c3: "cell 3", ow: "open water" };
  for (const k of ["c1", "c2", "c3", "ow"]) { const n = document.createElement("div"); n.className = "ln"; n.textContent = names[k]; ln.appendChild(n);
    const lt = document.createElement("div"); lt.className = "lt"; lt.dataset.lane = k; ln.appendChild(lt);
    for (const s of W.LANES[k]) { const a = r2d(s.t0) / TL.total, b = r2d(Math.min(s.t1, W.total)) / TL.total; if (b - a <= 0) continue; const i = document.createElement("i"); i.className = s.kind; i.style.left = (a * 100) + "%"; i.style.width = Math.max(0.15, (b - a) * 100) + "%"; i.textContent = s.label; i.title = s.label + " · " + hms(s.t0) + " to " + hms(s.t1); lt.appendChild(i); }
    const cur = document.createElement("b"); lt.appendChild(cur);
    lt.addEventListener("pointerdown", (e) => { const r = lt.getBoundingClientRect(); TL.T = clamp((e.clientX - r.left) / r.width, 0, 1) * TL.total; }); }
  const ph = $("#ph"); Object.assign(ph.style, { position: "absolute", top: 0, bottom: 0, width: "2px", background: "#fff", left: "0" }); tr.style.position = "relative";
  let drag = false; const at = (e) => { const r = tr.getBoundingClientRect(); TL.T = clamp((e.clientX - r.left) / r.width, 0, 1) * TL.total; };
  tr.addEventListener("pointerdown", (e) => { drag = true; tr.setPointerCapture(e.pointerId); at(e); }); tr.addEventListener("pointermove", (e) => { if (drag) at(e); }); tr.addEventListener("pointerup", () => { drag = false; });
}
function updateTrack() { const f = TL.T / TL.total; $("#ph").style.left = (f * 100) + "%"; document.querySelectorAll(".lanes .lt b").forEach((b) => b.style.left = (f * 100) + "%"); $("#track").setAttribute("aria-valuenow", (f * 100).toFixed(1));
  document.querySelectorAll("#stg2 .seg").forEach((d, i) => d.classList.toggle("on", TL.stages[i].d0 <= TL.T && TL.T < TL.stages[i].d1)); }
function stageAt(d) { for (const s of TL.stages) if (d < s.d1) return s; return TL.stages[TL.stages.length - 1]; }

/* ------------------------------------------------------------------ readouts and panels */
const hm = (s) => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h + " h " + String(m).padStart(2, "0") + " min"; };
function lastEvent(t) { let e = null; for (const x of W.EVENTS) if (x.t <= t && (!e || x.t >= e.t)) e = x; return e; }
function crossAt(adv) { const c = G.birth.cross, a = c.advance; if (!a) return 0; let i = 0; while (i < a.length - 1 && a[i] < adv) i++; return c.push_N[i]; }
function renderReadouts(S) {
  const T = W.T, t = S.t, rows = [], sec = (h) => rows.push((rows.length ? "</div>" : "") + `<div class="rg"><h4>${esc(h)}</h4>`), row = (k, v, u = "") => rows.push(`<div class="rr"><span>${esc(k)}</span><span>${v}${u ? `<em>${esc(u)}</em>` : ""}</span></div>`);
  sec("time"); row("Real time", hms(t)); row("Stage", esc(stageAt(TL.T).name));
  sec("cell 1, circuit (dry)");
  const placed = S.parts.filter((q) => /socket|tile/.test(q.p.kind) && q.seg.frame === "b1" && q.seg.t0 > 1).length;
  row("Sockets and tiles seated", Math.min(16, placed), "of 16"); row("Clock, flexible core", "60", "kHz"); row("Clock, bought module", "2.4", "GHz");
  row("Pod", t < T.c1_se0 ? "not yet" : t < T.c1_cure1 ? "seal cures, " + hm(T.c1_cure1 - t) + " left" : t < T.pod_pressed ? "in the drawer of tail B" : "in the wall of N3");
  sec("cell 2, arm"); row("Links printed", f0(S.print.links * 100), "%"); const asm = W.ASM.filter((r, i) => t > T.as0 + i * 60).length;
  row("Assembly", t < T.as0 ? (t < T.lc1 ? "epoxy gels" : "drain, rinse") : Math.min(12, asm) + " of 12 steps"); row("Steps no cup reaches", W.ASM.filter((r) => r.open).map((r) => r.n).join(", ") || "none");
  sec("cell 3, shells"); const fi = OBJ.tails.E.feedInfo || {}, fb = OBJ.tails.B.feedInfo || {};
  row("Head print", f0(S.print.head * 100), "%"); row("Layer", S.print.head > 0 && S.print.head < 1 ? Math.min(18, 1 + Math.floor(S.print.head * 18)) + " of 18" : "-");
  row("Cartridges used, E and B", (fi.used || 0) + ", " + (fb.used || 0), "of " + G.feed.head.cartridges_per_tail + " each");
  const ds = G.feed.materials.DS30; row("Bead, flow", "1.5 mm, " + G.feed.Q_mL_min, "mL/min"); row("Feed pressure (DS30)", f2(ds.total_kPa / 100), "bar"); row("Pusher force", f0(ds.force_N), "N"); row("Mixer residence", f0(G.feed.residence_s), "s");
  if (t > T.hp1 && t < T.cure1) row("Cure", hm(T.cure1 - t) + " left");
  const n3 = S.nb.N3;
  if (n3 && t >= T.bi0) { sec("newborn N3 (Feeler)"); row("Air", f0(n3.f * 100), "%"); row("Stage", n3.f < 0.183 ? "filling" : n3.f < 0.389 ? "raft" : n3.f < 0.467 ? "dish, a boat" : n3.f < 0.999 ? "can dock" : "closed");
    if (n3.mode === "exit") { row("Push at the stern", f2(crossAt(n3.adv - 0.02)), "N"); row("Payload of the arm", "4.91", "N"); }
    if (n3.mode === "free") { row("Episodes stored", f0((n3.f - 0.183) / 0.817 * 1000), "of 1000"); row("Help from drafting (Weihs 2004)", f0(n3.help * 100), "%"); row("Gap to the parent", n3.gap === null ? "away alone" : f0(n3.gap * 1000), n3.gap === null ? "" : "mm");
      row("Lesson", n3.lesson || lessonName(t)); row("Draft", f1((W.G.water_z - n3.pose.z + 0.0145) * 1000), "mm"); } }
  sec("water"); row("Depth", "95.5", "mm"); row("Parent body P", "stands on the floor, head 11.2 N, tail 15.4 N");
  sec("penetration test"); const pc = CHK && CHK.pen ? CHK.pen : null; row("Worst over the run", pc ? f1(pc.worst_mm) : "-", "mm"); row("Pair", pc ? esc(pc.pair) : "run check.mjs");
  $("#ro").innerHTML = rows.join("") + "</div>";
}
function lessonName(t) { const L = W.T.lessons; if (!L) return "-"; for (const [k, v] of Object.entries(L)) if (t >= v[0] && t < v[1]) return { echelon: "holding the echelon", approachP: "the parent shows: approach a tail face", approachN: "the newborn repeats: approach", dockP: "the parent shows: dock", dockN: "the newborn repeats: dock" }[k]; return t > L.dockN[1] ? "goes off alone, longer each time" : "-"; }
function renderOverlay(S) { const st = stageAt(TL.T), e = lastEvent(S.t); $("#ovStage").textContent = st.name; $("#ovStep").textContent = e ? e.text : st.text; $("#ovClock").innerHTML = hms(S.t) + " <span>real time</span>";
  $("#tlClock").textContent = hms(S.t) + " of " + hms(W.total);
  const cells = [["Cell 1", "c1"], ["Cell 2", "c2"], ["Cell 3", "c3"], ["Open water", "ow"]].map(([n, k]) => { const a = W.LANES[k].filter((s) => s.t0 <= S.t && S.t < s.t1).map((s) => s.label); return `<div><b>${n}</b> · ${esc(a.join("; ") || "idle")}</div>`; });
  $("#code").innerHTML = cells.join(""); }
let TAB = "checks";
function renderProps() {
  const el = $("#props"); let h = "";
  if (TAB === "checks") { if (!CHK) h = '<p class="empty">checks.json did not load</p>'; else { for (const g of CHK.groups) { h += `<div class="ckh">${esc(g.name)}</div>`; for (const c of g.items) h += `<div class="ckrow"><span class="k ${c.k}">${esc({ ok: "ok", no: "no", open: "open", pre: "pres." }[c.k] || c.k)}</span><span>${esc(c.text)}</span></div>`; } } }
  else if (TAB === "parts") { h += '<div class="ckh">Every part: source and destination</div>'; const seen = new Set(); for (const p of W.PARTS) { const key = p.kind.replace(/\d+$/, ""); if (seen.has(key)) continue; seen.add(key); h += `<div class="ckrow"><span class="k pre">${p.elec ? (p.sealed ? "pod" : "elec") : "part"}</span><span>${esc(p.kind)}: from ${esc(p.src || "-")} to ${esc(p.dst || "-")}</span></div>`; } }
  else if (TAB === "feed") { const F = G.feed, d = F.materials.DS30; h += '<div class="ckh">Feed of the silicone (Dragon Skin 30)</div>' + [["Bead", "1.5 mm at 17 mm/s: " + F.Q_mL_min + " mL/min"], ["Mixer", F.mixer], ["Residence in the mixer", F.residence_s + " s (pot life 45 min)"], ["Pressure, mixer", d.sections_kPa.mixer + " kPa (K = 6 times the empty tube, ASSUMED)"], ["Pressure, two hoses 4 mm, 0.5 m", d.sections_kPa.hose + " kPa (ASSUMED layout)"], ["Pressure, taper and 1 mm outlet", (d.sections_kPa.taper + d.sections_kPa.outlet).toFixed(1) + " kPa (outlet " + f0(d.outlet_share * 100) + " percent of the total)"], ["Total", d.total_kPa + " kPa"], ["Pusher force", d.force_N + " N on 526 mm2 (bore ASSUMED); NEMA 17 on a 2 mm lead gives 188 to 283 N (torque and efficiency ASSUMED)"], ["Screw speed", F.screw_rpm + " rpm; piston " + F.piston_speed_mm_s + " mm/s"], ["One cartridge, 50 mL 1:1", F.cartridge_min + " min"], ["Head", F.head_kg + " kg: " + F.head.silicone_mL + " mL, " + F.head.cartridges + " cartridges (" + F.head.cartridges_per_tail + " per tail), " + F.head.total_h + " h with the swaps"], ["Tail shell", F.tail_shell_kg + " kg: " + F.tail_shell.cartridges + " cartridges, " + F.tail_shell.total_h + " h"], ["Mixer waste", "0.59 mL per mixer, at the end of each job and after a pause longer than the pot life"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
  else { const g = G.growth; h += '<div class="ckh">Growth by experience (bowl_design.json)</div>' + [["Rule", g.rule.principle], ["Episode", g.rule.episode], ["Milestones", "a boat at 39 percent, can dock at 47 percent, closed at 100 percent"], ["Time, away a third of each hour", "closed after " + g.time["with the parent, away alone a third of each hour"].closed + " min"], ["Help from drafting", "Weihs 2004, J. Biol. 3:8: up to 90 percent of the thrust for a coasting neonate in echelon, about 20 percent for a grown calf; taken as the schedule here, not computed for these bodies (open)"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
  el.innerHTML = h;
}
const SOURCES = [
  ["Langford, Ghassaei, Gershenfeld 2016, Automated assembly of electronic digital materials, ASME MSEC", "https://cba.mit.edu/docs/papers/16.07.msec.stapler.pdf"],
  ["Fredin et al. 2020, Discrete Integrated Circuit Electronics (DICE), IEEE HPEC", "https://cba.mit.edu/docs/papers/20.09.DICE.pdf"],
  ["Nisser et al. 2021, LaserFactory, CHI", "https://par.nsf.gov/servlets/purl/10283479"],
  ["Ozer et al. 2024, Bendable non-silicon RISC-V microprocessor (Flex-RV), Nature", "https://par.nsf.gov/servlets/purl/10572433"],
  ["Raspberry Pi, Compute Module 5 product page", "https://www.raspberrypi.com/products/compute-module-5/"],
  ["Bergsonne Tiles", "https://bergsonne.io/tiles"],
  ["VanWyk, MIT 863.15 CBA section, laser PCB (fiber laser: 0.18 mm trace and space)", "https://fab.cba.mit.edu/classes/863.15/section.CBA/people/VanWyk/Week5LaserPCB.html"],
  ["Zhong et al. 2023, EpoMemory, CHI", "https://par.nsf.gov/servlets/purl/10432202"],
  ["Hajash et al. 2017, Large-Scale Rapid Liquid Printing, 3D Printing and Additive Manufacturing", "https://dspace.mit.edu/handle/1721.1/122801"],
  ["medmix, MIXPAC Systems for Adhesives brochure 2021 (MBH 03-16S: 16 elements, 3.2 mm, 0.59 mL)", "https://www.ellsworth.com/globalassets/literature-library/manufacturer/medmix/medmix-brochure-mixpac-systems-for-adhesives.pdf"],
  ["Chen 1973, In-line, continuous mixing, J. Soc. Cosmetic Chemists (laminar K of a helical mixer)", "https://library.scconline.org/v024n10/38"],
  ["Smooth-On, Dragon Skin 30 product page", "https://www.smooth-on.com/products/dragon-skin-30/"],
  ["Smooth-On, Ecoflex 00-30 product page", "https://www.smooth-on.com/products/ecoflex-00-30/"],
  ["Rotrics DexArm product page", "https://www.rotrics.com/products/dexarm"],
  ["Weihs 2004, The hydrodynamics of dolphin drafting, Journal of Biology", "https://pmc.ncbi.nlm.nih.gov/articles/PMC416558"],
  ["Hawkes et al. 2017, A soft robot that navigates its environment through growth, Science Robotics", "https://escholarship.org/content/qt3nx45751/qt3nx45751.pdf"],
  ["Brodbeck, Hauser, Iida 2015, Morphological evolution of physical robots, PLoS ONE", "https://pmc.ncbi.nlm.nih.gov/articles/PMC4474803/"],
  ["Abdel-Rahman et al. 2022, Self-replicating hierarchical modular robotic swarms, Communications Engineering", "https://cba.mit.edu/docs/papers/22.11.Nature.pdf"],
  ["Rapier 3D physics engine (the bake of the loose parts)", "https://rapier.rs/"]];

/* ------------------------------------------------------------------ the macro inset: a second small view of the current work, with a scale bar */
const INSET = { cam: new THREE.PerspectiveCamera(30, 1.4, 0.001, 6) };
INSET.cam.up.set(0, 0, 1);
function insetTarget(S) {
  const T = W.T, t = S.t, arm = (k) => S.arms[k] && S.tails[k] ? S.arms[k].tipW : null;
  if (CAM === "c1" && t < T.c1_se1 + 60) { const k = S.arms.B && (S.arms.B.press || (t > T.c1_cm0 && t < T.c1_cm1)) ? "B" : "A"; return { t: arm(k), w: t > T.c1_cm0 && t < T.c1_cm1 ? 0.09 : 0.03, bar: t > T.c1_cm0 && t < T.c1_cm1 ? 0.02 : 0.005, text: t < T.c1_tr1 ? "nozzle writing a silver trace, 0.75 mm" : t < T.c1_so1 ? "socket pressed on the 1.27 mm lattice" : t < T.c1_ti1 ? "tile 4 mm, seated in its socket" : t < T.c1_cm1 ? "module pressed, the sheet held flat" : "silicone over the board: the pod" }; }
  if (CAM === "feed") { const tl = S.tails[FEEDTAIL]; if (!tl) return null; return { t: W.toWorld(tl, [-0.09 + 0.03, -0.115, 0.195]), w: 0.2, bar: 0.05, side: W.rot(tl.yaw, [0.25, -0.9, 0.35]), text: "two pistons, lead screw, 16 element mixer (3.2 mm bore)" }; }
  if ((CAM === "c3" || CAM === "section") && ((t > T.hp0 && t < T.hp1) || (t > T.ts0 && t < T.ts1))) { const k = S.arms.B && S.arms.B.draw ? "B" : "E"; const a = arm(k); return a ? { t: a, w: 0.05, bar: 0.01, text: t > T.pod_pressed - 200 && t < T.pod_pressed + 30 ? "the pod pressed into the wet bed" : "1.5 mm bead laid on the layer below" } : null; }
  if (CAM === "c2" && t > T.as0 && t < T.as1) { const k = S.arms.C && S.arms.C.press ? "C" : "D"; return { t: arm(k), w: 0.16, bar: 0.05, text: "a piece closes between two cups" }; }
  return null;
}
function renderInset(S) {
  const el = $("#inset"), tg = insetTarget(S); if (!tg || !tg.t) { el.style.display = "none"; return; } el.style.display = "";
  const r = R3.renderer, hr = R3.host.getBoundingClientRect(), er = el.getBoundingClientRect(), w = er.width - 2, h = er.height - 2, x = er.left - hr.left + 1, y = hr.bottom - er.bottom + 1;
  const c = INSET.cam; c.aspect = w / h; c.updateProjectionMatrix(); const dist = tg.w / (2 * Math.tan(15 * D2R)) / c.aspect * 1.0 + 0.0, dir = tg.side ? new THREE.Vector3(...tg.side) : new THREE.Vector3(0.55, -0.55, 0.62); dir.normalize();
  c.position.set(tg.t[0] + dir.x * dist, tg.t[1] + dir.y * dist, tg.t[2] + dir.z * dist); c.lookAt(tg.t[0], tg.t[1], tg.t[2]);
  const keep = [r.toneMapping, r.outputEncoding, r.toneMappingExposure]; r.setRenderTarget(null); r.setScissorTest(true); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setClearColor(0x050506, 1); r.clear(true, true, false);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.7; r.outputEncoding = THREE.sRGBEncoding; GAL.pts.visible = false; r.render(R3.scene, c); GAL.pts.visible = true;
  r.toneMapping = keep[0]; r.outputEncoding = keep[1]; r.toneMappingExposure = keep[2]; r.setScissorTest(false); r.setViewport(0, 0, R3.host.clientWidth, R3.host.clientHeight);
  const pxPerM = w / tg.w; $("#insetBar").style.width = Math.max(8, tg.bar * pxPerM) + "px"; $("#insetBarL").textContent = (tg.bar * 1000) + " mm"; $("#insetTxt").textContent = tg.text;
}
/* the lesson label and the echelon line (Text on only) */
let ECH = null;
function updateLesson(S) {
  if (!ECH) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)); ECH = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); ECH.frustumCulled = false; R3.scene.add(ECH); }
  const n = S.nb.N3, el = $("#lessonLab"); const on = TEXTON && n && n.mode === "free";
  ECH.visible = on && n.gap !== null && n.gap !== undefined;
  if (ECH.visible) { const P = S.P, side = W.toLocal(P, [n.pose.x, n.pose.y, 0])[1] > 0 ? 1 : -1, a = W.toWorld(P, [-0.12, side * (W.G.forms.parent.B + 0.015), 0.09]), b = W.toWorld(n.pose, [0, -side * W.halfWidth("Feeler", n.f) * Math.sign(Math.cos(n.pose.yaw - P.yaw) || 1), 0.09 - n.pose.z]);
    ECH.geometry.attributes.position.array.set([...a, b[0], b[1], 0.09]); ECH.geometry.attributes.position.needsUpdate = true; }
  if (!on) { el.style.display = "none"; return; }
  _v.set(n.pose.x, n.pose.y, 0.42).project(R3.camera); const w = R3.host.clientWidth, h = R3.host.clientHeight; if (_v.z > 1) { el.style.display = "none"; return; }
  el.style.display = ""; el.style.left = ((_v.x + 1) / 2 * w) + "px"; el.style.top = ((1 - _v.y) / 2 * h) + "px";
  el.textContent = lessonName(S.t) + (n.gap !== null && n.gap !== undefined ? " · gap " + f0(n.gap * 1000) + " mm" : "") + " · air " + f0(n.f * 100) + " %";
}

/* ------------------------------------------------------------------ loop */
let lastNow = performance.now() / 1000, lastRO = 0, STEPPED = false;
function frame() { if (!STEPPED) requestAnimationFrame(frame); tick(); }
function tick(dtOverride) {
  const now = performance.now() / 1000, dt = dtOverride ?? Math.min(0.1, now - lastNow); lastNow = now;
  if (TL.playing) { TL.T += dt * TL.speed; if (TL.T >= TL.total) TL.T = 0; }
  const t = d2r(TL.T), S = W.state(t); STATE = S; CLOCK = t; UW.uTime.value = now;
  const st = stageAt(TL.T); if (st.i !== TL.lastStage) { TL.lastStage = st.i; log("stage " + (st.i + 1) + ": " + st.name, "a"); }
  const e = lastEvent(t); if (e && e !== TL.lastEv) { TL.lastEv = e; log(e.text); }
  applyState(S, now); if (AUTO) autoCam(S); stepCam(dt);
  R3.controls.update(); cineRender(now, dt); renderInset(S); updateLabels(S); updateLesson(S);
  if (now - lastRO > 0.15 || dtOverride !== undefined) { lastRO = now; renderReadouts(S); renderOverlay(S); updateTrack(); }
}
function wireUI() {
  document.querySelectorAll("[data-cam]").forEach((b) => b.addEventListener("click", () => { setAuto(false); setCam(b.dataset.cam); }));
  $("#autoCam").onclick = () => setAuto(!AUTO); $("#txtBtn").onclick = () => setText(!TEXTON);
  $("#play").onclick = () => { TL.playing = !TL.playing; $("#play").textContent = TL.playing ? "Pause" : "Play"; $("#play").setAttribute("aria-pressed", String(TL.playing)); };
  document.querySelectorAll("[data-speed]").forEach((b) => b.onclick = () => { TL.speed = +b.dataset.speed; document.querySelectorAll("[data-speed]").forEach((x) => x.classList.toggle("on", x === b)); });
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { TAB = b.dataset.tab; document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b))); renderProps(); });
  $("#sources").innerHTML = SOURCES.map(([a, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(a)}</a></li>`).join("");
}
async function loadAll() {
  const [g, a, b, c] = await Promise.all(["whole_geom.json", "arm.json", "bake.json", "checks.json"].map((u) => fetch(u, { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).catch(() => null)));
  if (!g || !a) throw new Error("data did not load"); G = g; ARMJ = a; CHK = c; W.init(g, b || {}); buildPath();
  await new Promise((res) => { const img = new Image(); img.onload = () => { QTEX = quiltTextures(img); for (const t of [QTEX.map, QTEX.bump]) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } for (const m of QM) { m.bumpMap = QTEX.bump; m.bumpScale = 0.18; m.needsUpdate = true; } res(); }; img.onerror = res; img.src = "quilt_tex.png"; });
}
window.BNM = { go(k, f = 0.5) { const s = TL.stages.find((x) => x.k === k); if (s) { TL.T = s.d0 + (s.d1 - s.d0) * f; TL.playing = false; $("#play").textContent = "Play"; } }, at(hours) { TL.T = r2d(hours * 3600); TL.playing = false; $("#play").textContent = "Play"; },
  stages: () => TL.stages.map((s) => s.k), state: () => STATE, setAuto, setText, setCam, settle: () => { CAMSNAP = true; }, quality: () => CINE.q,
  step(n = 1, dt = 0.05) { STEPPED = true; for (let i = 0; i < n; i++) tick(dt); }, total: () => W.total };
(async function main() {
  try { initThree(); await loadAll(); buildTime(); buildScene(); wireUI(); renderTrack(); renderProps(); setCam("overview", true); setText(false); if (/[?&]step=1/.test(location.search)) { STEPPED = true; tick(0); } else requestAnimationFrame(frame); }
  catch (e) { console.error(e); $("#ovStage").textContent = "The simulator did not start"; $("#ovStep").textContent = String(e.message || e); }
})();
