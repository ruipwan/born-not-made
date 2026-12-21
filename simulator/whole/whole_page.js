/* Born, Not Made, Whole process page: the scene, the drawing of the state of whole_core.js, the timeline, the panels. */
"use strict";
const W = WC, M = WC.M;
let G = null, CHK = null, ARMJ = null;
const OBJ = { bowls: {}, tails: {}, arms: {}, parts: {}, nb: {}, feed: {}, drawers: {}, mags: {} };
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
    [T.free + 60, T.free + 240 * 60, 220], [T.nextShell0 - 600, T.end, 45], [T.tsOut0, T.tsOut1, 60]];
  const edges = [...new Set([0, W.total, ...win.flatMap((w) => [w[0], w[1]])])].filter((x) => x >= 0 && x <= W.total).sort((a, b) => a - b);
  TL.knots = [[0, 0]]; let d = 0;
  for (let i = 1; i < edges.length; i++) { const a = edges[i - 1], b = edges[i], mid = (a + b) / 2; let r = base; for (const w of win) if (mid >= w[0] && mid < w[1]) r = Math.min(r, w[2]); d += (b - a) / r; TL.knots.push([d, b]); }
  TL.total = d;
  const st = [["circuit", "Circuit", 0, T.b_dock3 + 60, "Two tails write a circuit on a flexible sheet, seat sockets on a lattice and tiles in the sockets, and seal the board as a pod"],
    ["shells", "Shells", T.b_dock3 + 60, T.bi0, "Tail B brings the pod to cell 3; two tails print the next head folded flat in the gel, the pod inside the wall; in cell 2 the links of a new arm print and cure"],
    ["birth", "Birth", T.bi0, T.free + 60, "The newborn leaves soft at 18 percent of full air, pushed up the floor arc, over the lip and out under the corner of the eye, then drawn the rest of the way"],
    ["arm", "Arm", Math.max(T.dr1 - 30, T.free + 60), T.as1 + 60, "Two tails build the arm from the base up; each motor and each joint closes between two cups. The newborn already floats beside the parent body"],
["parenting", "Parenting", Math.max(T.as1 + 60, T.free + 60), T.nextShell0 - 600, "Beside the parent body the newborn grows while learning: echelon, finding a tail face, docking; then come trips alone, longer each time. Meanwhile cell 3 prints the tail shell and cures it"],
    ["next", "Next", T.nextShell0 - 600, T.end, "The cured tail shell leaves cell 3 and goes over the new arm; the grown newborn docks to the new tail and becomes a body that can print"]];
  TL.stages = st.map(([k, name, r0, r1, text], i) => ({ k, name, r0, r1, d0: r2d(r0), d1: r2d(r1), text, i }));
}
function d2r(d) { const K = TL.knots; if (d <= 0) return 0; for (let i = 1; i < K.length; i++) if (d <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (d - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
function r2d(r) { const K = TL.knots; if (r <= 0) return 0; for (let i = 1; i < K.length; i++) if (r <= K[i][1]) return lerp(K[i - 1][0], K[i][0], (r - K[i - 1][1]) / (K[i][1] - K[i - 1][1])); return TL.total; }

/* ------------------------------------------------------------------ the skins of this page: one clear material for every head, one milky material for every tail */
const SKIN_GLSL = `uniform float uA0; uniform float uA1; uniform float uQ; uniform float uWr; uniform float uMilk; uniform float uBack; varying vec2 vQuv; varying float vLimp;
/* the quilt: rows of channels 24 mm wide along the body, their cross seams staggered; the height of the puff, 0 on a seam */
float quiltH(vec2 u) { float row = u.y / 0.024; float r = floor(row); float cx = u.x / 0.085 + 0.5 * mod(r, 2.0); float fx = fract(cx); return sin(3.14159 * fract(row)) * smoothstep(0.0, 0.05, fx) * smoothstep(1.0, 0.95, fx); }
float quiltFade() { return 1.0 - smoothstep(0.18, 0.55, fwidth(vQuv.y) / 0.024); }
`;
function skinMat(a0, a1, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.hex ?? 0xe6ecee).convertSRGBToLinear(), roughness: o.rough ?? 0.13, metalness: 0, transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  if (o.clip) m.clippingPlanes = o.clip;
  const U = { uA0: { value: a0 }, uA1: { value: a1 }, uQ: { value: o.quilt ?? 0 }, uWr: { value: 0 }, uMilk: { value: o.milk ?? 0 }, uBack: { value: o.back ?? 1 } }; m.userData.U = U;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    addWater(sh, { line: o.line ?? 1.0, sub: 0.5, sss: o.sss ?? 0.3, sssi: 0.0, grain: 0, pre: `{ vec3 Vn = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normal, Vn)), 2.6);
      vec3 nW = inverseTransformDirection(normal, viewMatrix); vec3 vW = inverseTransformDirection(Vn, viewMatrix); vec3 Rw = reflect(-vW, nW);
      float box = smoothstep(0.6, 0.97, Rw.z);                                     /* a soft box overhead, seen in the skin */
      float litS = spotK(vWPw) * uLI; float seam = uQ * quiltFade() * (1.0 - smoothstep(0.0, 0.16, quiltH(vQuv)));
      float aG = clamp(uA0 * 0.55 + uA1 * 0.75 * fr + 0.07 * seam, 0.0, 1.0); float aM = clamp(uA0 + uA1 * fr, 0.0, 1.0); float aS = mix(aG, aM, uMilk);
      float lm = 0.9 * vLimp; float aL = clamp(0.5 + 0.42 * fr, 0.0, 1.0);                      /* a wall without air: two skins lie on each other and scatter, milky; filled, it is clear */
      vec3 bodyS = totalDiffuse * mix(mix(0.04 + 0.4 * aS, aS, uMilk), aL, lm); aS = mix(aS, aL, lm);
      vec3 rimS = vec3(0.92, 0.96, 1.0) * litS * (0.021 * fr + 0.027 * box * (0.12 + 0.88 * fr) * (1.0 - 0.45 * uMilk) + 0.005 * seam);
      float kb = gl_FrontFacing ? 1.0 : uBack;                                     /* the far side of the same shell, seen through the near side: fainter, so one body reads as one shell */
      gl_FragColor = vec4(bodyS + totalSpecular + rimS, aS) * kb; }\n` });
    sh.vertexShader = "attribute float aLimp; varying vec2 vQuv; varying float vLimp;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvQuv = uv; vLimp = aLimp;");
    sh.fragmentShader = SKIN_GLSL + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    { float hq = 0.0; float kq = 0.0;
      if (uQ > 0.0) { hq += quiltH(vQuv) * 0.0011 * uQ * quiltFade() * (1.0 - 0.6 * vLimp); }
      if (uWr > 0.0) { hq += (fbm(vQuv * vec2(7.0, 10.0)) + 0.4 * fbm(vQuv * vec2(15.0, 6.0) + 3.7)) * 0.0045 * uWr * vLimp; }     /* a limp skin lies in low, slow wrinkles */
      if (uQ > 0.0 || uWr > 0.0) { vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal); vec3 R2 = cross(normal, sx); float det = dot(sx, R1);
        vec3 gq = sign(det) * (dFdx(hq) * R1 + dFdy(hq) * R2); normal = normalize(abs(det) * normal - gq); } }\n`); };
  m.customProgramCacheKey = () => "skin" + (o.line ?? 1) + (o.clip ? o.clip.length : 0); return m;
}

/* ------------------------------------------------------------------ geometry */
function tailGeo() { const t = G.tail, b = atob(t.v), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); const q = new Int16Array(u8.buffer), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] * t.scale;
  const bi = atob(t.t), ui = new Uint8Array(bi.length); for (let i = 0; i < bi.length; i++) ui[i] = bi.charCodeAt(i); const idx = new Uint16Array(ui.buffer);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; }
/* where the tail mesh meets its middle plane: the line drawn on the cut when the near half of a tail is taken away */
function tailSection() { const p = TAILG.attributes.position.array, ix = TAILG.index.array, out = [];
  for (let k = 0; k < ix.length; k += 3) { const q = []; for (let e = 0; e < 3; e++) { const a = ix[k + e] * 3, b = ix[k + (e + 1) % 3] * 3, ya = p[a + 1], yb = p[b + 1]; if ((ya > 0) !== (yb > 0)) { const u = ya / (ya - yb); q.push(lerp(p[a], p[b], u), 0, lerp(p[a + 2], p[b + 2], u)); } } if (q.length === 6) out.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); return g; }
/* the bowl: the grid of whole_geom.json is the inner face (half section, floor center to roof center). The section is resampled with a Catmull Rom curve to twice the points, so no band of the grid shows in the light; mirrored to a full ring; the outer skin is the inner one offset by the wall along the normal of the section */
const SJ = 2;
function bowlBase(form) {
  const F = G.forms[form], nx = F.nx, m0 = F.m, m = (m0 - 1) * SJ + 1, nv = 2 * m - 2, N = nx * nv;
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const resample = (P) => { const get = (i, j, c) => { const jj = j < 0 ? -j : j > m0 - 1 ? 2 * (m0 - 1) - j : j, v = P[(i * m0 + jj) * 3 + c]; return c === 1 && jj !== j ? -v : v; }, H = new Float32Array(nx * m * 3);
    for (let i = 0; i < nx; i++) for (let jj = 0; jj < m; jj++) { const j0 = Math.min(m0 - 2, Math.floor(jj / SJ)), t = jj / SJ - j0, k = (i * m + jj) * 3; for (let c = 0; c < 3; c++) H[k + c] = cr(get(i, j0 - 1, c), get(i, j0, c), get(i, j0 + 1, c), get(i, j0 + 2, c), t); if (jj === 0 || jj === m - 1) H[k + 1] = 0; if (H[k + 1] < 0) H[k + 1] = 0; }
    return H; };
  // the inner skin and the outer skin of the one double wall (whole_geom.json P and PO: parallel everywhere, 15 mm apart)
  const H = resample(F.P), HO = resample(F.PO), arc = new Float32Array(nx * m);
  for (let i = 0; i < nx; i++) for (let jj = 1; jj < m; jj++) { const k = (i * m + jj) * 3; arc[i * m + jj] = arc[i * m + jj - 1] + Math.hypot(H[k + 1] - H[k - 2], H[k + 2] - H[k - 1]); }
  const inner = new Float32Array(N * 3), outer = new Float32Array(N * 3), zone = new Uint8Array(N), gs = new Float32Array(N), xs = new Float32Array(N), uv = new Float32Array(N * 2), mid = Math.floor(nx / 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nv; j++) { const jj = j < m ? j : nv - j, k = (i * m + jj) * 3, d = i * nv + j, sg = j < m ? 1 : -1;
    inner[3 * d] = H[k]; inner[3 * d + 1] = sg * H[k + 1]; inner[3 * d + 2] = H[k + 2]; outer[3 * d] = HO[k]; outer[3 * d + 1] = sg * HO[k + 1]; outer[3 * d + 2] = HO[k + 2];
    zone[d] = F.Z[i * m0 + Math.min(m0 - 1, Math.round(jj / SJ))]; gs[d] = jj / (m - 1); xs[d] = i / (nx - 1); uv[2 * d] = F.PO[(i * m0 + m0 - 1) * 3]; uv[2 * d + 1] = sg * arc[mid * m + jj]; }
  // unit normals of the smooth outer skin, outward: the pleats of a young body are set along them
  const nrm = new Float32Array(N * 3); { let cx = 0, cy = 0, cz = 0; for (let d = 0; d < N; d++) { cx += outer[3 * d] / N; cy += outer[3 * d + 1] / N; cz += outer[3 * d + 2] / N; }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nv; j++) { const d = i * nv + j, a = (Math.max(0, i - 1) * nv + j) * 3, b = (Math.min(nx - 1, i + 1) * nv + j) * 3, c = (i * nv + (j + nv - 1) % nv) * 3, e = (i * nv + (j + 1) % nv) * 3;
      const ux = outer[b] - outer[a], uy = outer[b + 1] - outer[a + 1], uz = outer[b + 2] - outer[a + 2], vx = outer[e] - outer[c], vy = outer[e + 1] - outer[c + 1], vz = outer[e + 2] - outer[c + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; if (x * (outer[3 * d] - cx) + y * (outer[3 * d + 1] - cy) + z * (outer[3 * d + 2] - cz) < 0) { x = -x; y = -y; z = -z; } nrm[3 * d] = x; nrm[3 * d + 1] = y; nrm[3 * d + 2] = z; } }
  return { form, F, nx, nv, m, N, inner, outer, nrm, zone, gs, xs, uv, jl: F.ml * SJ };
}
/* a skin over the grid: every quad, or the quads a cut keeps */
function gridGeo(base, pos, keep) {
  const { nx, nv, uv } = base, n1 = nv + 1, P = new Float32Array(nx * n1 * 3), UV = new Float32Array(nx * n1 * 2), idx = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j <= nv; j++) { const s = i * nv + (j % nv), d = i * n1 + j; P[3 * d] = pos[3 * s]; P[3 * d + 1] = pos[3 * s + 1]; P[3 * d + 2] = pos[3 * s + 2]; UV[2 * d] = uv[2 * s]; UV[2 * d + 1] = j === nv ? uv[1] : uv[2 * s + 1]; }
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nv; j++) { if (keep && !keep(i, j)) continue; const a = i * n1 + j, b = a + 1, c = a + n1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(UV, 2)); g.setAttribute("aLimp", new THREE.BufferAttribute(new Float32Array(nx * n1), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function setGrid(g, pos, nx, nv, limp) { const P = g.attributes.position.array, LA = g.attributes.aLimp.array, n1 = nv + 1; for (let i = 0; i < nx; i++) for (let j = 0; j <= nv; j++) { const s = (i * nv + (j % nv)) * 3, d = i * n1 + j; P[3 * d] = pos[s]; P[3 * d + 1] = pos[s + 1]; P[3 * d + 2] = pos[s + 2]; if (limp) LA[d] = limp[s / 3]; } g.attributes.position.needsUpdate = true; g.attributes.aLimp.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
/* the edge of a skin: the two ports of a whole bowl, or the line of a cut. Each edge is a pair of grid points */
function skinEdges(base, keep) { const { nx, nv } = base, E = [], K = (i, j) => i >= 0 && i < nx - 1 && (!keep || keep(i, (j + nv) % nv)), id = (i, j) => i * nv + ((j + nv) % nv);
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nv; j++) { if (!K(i, j)) continue; if (!K(i - 1, j)) E.push(id(i, j), id(i, j + 1)); if (!K(i + 1, j)) E.push(id(i + 1, j), id(i + 1, j + 1)); if (!K(i, j - 1)) E.push(id(i, j), id(i + 1, j)); if (!K(i, j + 1)) E.push(id(i, j + 1), id(i + 1, j + 1)); }
  return E; }
/* the wall seen on its edge: a band from the inner skin to the outer one along every edge (the solid of a section drawing) */
function edgeBand(E, O, I) { const n = E.length / 2, P = new Float32Array(n * 12), ix = []; for (let e = 0; e < n; e++) ix.push(4 * e, 4 * e + 1, 4 * e + 2, 4 * e + 1, 4 * e + 3, 4 * e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(ix); setBand(g, E, O, I); return g; }
function setBand(g, E, O, I) { const P = g.attributes.position.array, n = E.length / 2; for (let e = 0; e < n; e++) { const a = 3 * E[2 * e], b = 3 * E[2 * e + 1]; P.set([O[a], O[a + 1], O[a + 2], O[b], O[b + 1], O[b + 2], I[a], I[a + 1], I[a + 2], I[b], I[b + 1], I[b + 2]], 12 * e); } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
function edgeLineGeo(E, O, I) { const n = E.length / 2, P = new Float32Array(n * 12); for (let e = 0; e < n; e++) { const a = 3 * E[2 * e], b = 3 * E[2 * e + 1]; P.set([O[a], O[a + 1], O[a + 2], O[b], O[b + 1], O[b + 2], I[a], I[a + 1], I[a + 2], I[b], I[b + 1], I[b + 2]], 12 * e); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); return g; }
/* one drawn skin set: outer and inner skin and the band on the edge */
function skinSet(base, O, I, keep, mats, cutLine) {
  const g = new THREE.Group(), og = gridGeo(base, O, keep), ig = gridGeo(base, I, keep), E = skinEdges(base, keep);
  const o = new THREE.Mesh(og, mats.outerM), i = new THREE.Mesh(ig, mats.innerM); o.renderOrder = 7.2; i.renderOrder = 7.0; o.layers.enable(1); g.add(i, o);
  const bg = edgeBand(E, O, I), band = new THREE.Mesh(bg, cutLine ? mats.cutM : mats.bandM); band.renderOrder = 7.3; g.add(band);
  let line = null; if (cutLine) { line = new THREE.LineSegments(edgeLineGeo(E, O, I), litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 1.6)); line.renderOrder = 7.4; g.add(line); }
  return { g, og, ig, bg, E, o, i, band, line };
}
/* the edge of a port: one fine lip, 2.6 mm, on the outer skin all the way round (the seam line when a tail sits there) */
function holeOf(base) { const F = base.F, nx = base.nx, nv = base.nv, m = base.m, JHs = F.jh * SJ, H = F.hole; return { JHs, is: (i, j) => { if (!(H[i] && H[i + 1])) return false; const jj = j < m ? j : nv - j, j2 = (j + 1) <= m - 1 ? j + 1 : nv - (j + 1); return Math.max(jj, j2) <= JHs; } }; }
/* the fine lip round an opening: along the edge of the hole, on the outer skin; end: +1 or -1 */
function lipLoop(base, O, end, half = 0) { const F = base.F, nx = base.nx, nv = base.nv, JHs = F.jh * SJ, idx = []; for (let i = 0; i < nx; i++) if (F.hole[i] && (end > 0 ? i > nx / 2 : i < nx / 2)) idx.push(i);
  if (!idx.length) return []; const a = [], b = [], i0 = idx[0] - 1, i1 = idx[idx.length - 1] + 1, pt = (i, j) => new THREE.Vector3(O[3 * (i * nv + j)], O[3 * (i * nv + j) + 1], O[3 * (i * nv + j) + 2]);
  for (const i of idx) { a.push(pt(i, JHs)); b.push(pt(i, nv - JHs)); }
  // one end of the opening is the lip (the middle of the floor at the station before it); the other is the tip of the head, where the roof closes the ring
  const lipI = end > 0 ? i0 : i1, tipI = end > 0 ? Math.min(nx - 1, i1) : Math.max(0, i0), pL = pt(lipI, 0), pT = pt(tipI, base.m - 1); if (end < 0) { a.reverse(); b.reverse(); }
  return half > 0 ? [pL, ...a, pT] : half < 0 ? [pL, ...b, pT] : [pL, ...a, pT, ...b.slice().reverse()]; }
function lipTube(base, O, end, mat, half = 0) { const raw = lipLoop(base, O, end, half), pts = raw.filter((p, i) => i === 0 || p.distanceTo(raw[i - 1]) > 0.002); if (!half && pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.002) pts.pop(); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !half, "catmullrom", 0.5), pts.length * 3, 0.0014, 6, !half), mat); m.renderOrder = 7.35; return m; }
function bowlMats() { return { outerM: skinMat(0.11, 0.7, { quilt: 1, back: 0.4 }), innerM: skinMat(0.0, 0.16, { quilt: 0, line: 0, back: 0.5 }), bandM: skinMat(0.1, 0.5, { line: 0 }), cutM: clayMat(0xeef1f2, { opacity: 0.82, side: THREE.DoubleSide, sub: 0.3, rough: 0.35, line: 0 }) }; }      // the wall on its edge at a port: clear like the skin; on a cut: white, the solid of a section drawing
/* a bowl of a cell or of the parent body. cutSide: +1 or -1 takes away that side (local y) and the roof over it for a camera that looks into the cell; the floor stays */
function makeBowl(form, cutSide = 0) {
  const base = bowlBase(form), grp = new THREE.Group(); grp.matrixAutoUpdate = false; const mats = bowlMats();
  const hole = holeOf(base), full = skinSet(base, base.outer, base.inner, (i, j) => !hole.is(i, j), mats, false); grp.add(full.g);
  const rimM = clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0 }); full.g.add(lipTube(base, base.outer, 1, rimM), lipTube(base, base.outer, -1, rimM));
  let cut = null;
  if (cutSide) { const { nv, m, jl } = base;      // the near side goes, up from the top of the trough; the trough (the floor, the humps, the fairing under them) stays whole
    const keep = (i, j) => { if (hole.is(i, j)) return false; const near = cutSide > 0 ? j < m - 1 : j >= m - 1; if (!near) return true; const jj = j < m ? j : nv - j, j2 = (j + 1) < m ? j + 1 : nv - (j + 1); return Math.max(jj, j2) <= jl - 8; };
    cut = skinSet(base, base.outer, base.inner, keep, mats, true); cut.g.visible = false; grp.add(cut.g);
    cut.g.add(lipTube(base, base.outer, 1, rimM, -cutSide), lipTube(base, base.outer, -1, rimM, -cutSide)); }
  R3.scene.add(grp); const b = { grp, base, full, cut, mats, isCut: false };
  b.setCut = (v) => { v = !!v && !!cut; if (v === b.isCut) return; b.isCut = v; full.g.visible = !v; cut.g.visible = v; };
  return b;
}
/* growth (whole_geom.json growth2, the same formula as gen_geom.py): a newborn is a complete small body of its form at scale s(air); the printed skin, whose area never changes, is stored in pleats:
   folds along the body and rings across it, set inward along the normal; the depth for each scale is solved in gen_geom.py from the constant area. Both skins move together: one wall at every age.
   ex (in the bowl and through the mouth): the body lies along the path of the keel; Sx, Sy scale the plan, hOf(x) gives the height factor of a section at bowl x (low inside, standing where the roof of the port allows) */
function growAmp(F, s) { const g = F.grow; if (s >= 1) return 0; let i = 1; while (i < g.s.length - 1 && g.s[i] < s) i++; return lerp(g.A[i - 1], g.A[i], clamp((s - g.s[i - 1]) / (g.s[i] - g.s[i - 1]), 0, 1)); }
function morph(base, f, out, ex) {
  const F = base.F, GR = G.growth2, { nx, nv, N, nrm } = base, s = W.nbScale(f), A = growAmp(F, s) * (ex ? ex.amp : 1), Lh = F.outer_length / 2, stp = (u) => { u -= Math.floor(u); const r = u < 0.78 ? u / 0.78 : (1 - u) / 0.22; return r * r * (3 - 2 * r); };      // a flat pleat: the skin rises slowly to the fold and drops over the edge
  for (let d = 0; d < N; d++) { const i = (d / nv) | 0, j = d - i * nv, jm = j < nv / 2 ? j : nv - j, dd = A * (GR.st1 * (1 - stp(GR.np * jm / nv + 0.5)) + GR.st2 * (1 - stp(GR.mp * Math.abs(i - (nx - 1) / 2) / (nx - 1) + 0.5))), nxx = nrm[3 * d], ny = nrm[3 * d + 1], nz = nrm[3 * d + 2]; out.l[d] = Math.min(1, dd / 0.016) * 0.5;
    for (let q = 0; q < 2; q++) { const src = q ? base.outer : base.inner, dst = q ? out.o : out.i, k = 3 * d, x = src[k], y = src[k + 1], z = src[k + 2];
      if (!ex) { dst[k] = s * x - nxx * dd; dst[k + 1] = s * y - ny * dd; dst[k + 2] = s * z - nz * dd; continue; }
      const sv = ex.s0 + clamp((x / Lh + 1) / 2, 0, 1) * 2 * ex.Sx * Lh, P = pathAt(sv), h = ex.hOf(P[0]), up = s * h * (z + 0.0145) - nz * dd * h, al = -nxx * dd;
      dst[k] = P[0] + P[2] * up + P[3] * al; dst[k + 1] = ex.Sy * y - ny * dd; dst[k + 2] = P[1] + P[3] * up - P[2] * al; } }
}
function makeNewborn(form) {
  const base = bowlBase(form), grp = new THREE.Group(); grp.matrixAutoUpdate = false; const mats = bowlMats(); 
  const out = { i: new Float32Array(base.N * 3), o: new Float32Array(base.N * 3), l: new Float32Array(base.N) }, hole = holeOf(base), full = skinSet(base, base.outer, base.inner, (i, j) => !hole.is(i, j), mats, false); grp.add(full.g); R3.scene.add(grp);
  const b = { grp, base, full, mats, out, lastKey: "", feats: [] }; grp.visible = false;
  // its sensors leave their marks: windows, membranes and bumps (bowl_design variation features). Each sits on a point of the outer skin and moves with it
  for (const ft of base.F.features) { const s = ft.kind === "flow" ? 0.02 : ft.kind === "camera" ? 0.015 : ft.kind === "light" ? 0.012 : 0.01;
    const g = ft.kind === "flow" ? new THREE.SphereGeometry(s, 20, 14) : new THREE.CircleGeometry(s, 28); const m = new THREE.Mesh(g, clayMat(ft.kind === "camera" || ft.kind === "light" ? 0x9aa3aa : 0xf2f2ee, { opacity: ft.kind === "flow" ? 0.7 : 0.85, side: THREE.DoubleSide, sub: 0.3, line: 0 }));
    let best = 0, bd = 1e9; const O = base.outer, zt = ft.kind === "light" ? 9 : ft.z_mm / 1000; for (let d = 0; d < base.N; d++) { const y = O[3 * d + 1]; if (ft.side && y * ft.side <= 0) continue; const e = ft.kind === "light" ? Math.hypot(O[3 * d] - ft.x_mm / 1000, y) - O[3 * d + 2] : Math.hypot(O[3 * d] - ft.x_mm / 1000, O[3 * d + 2] - zt); if (e < bd) { bd = e; best = d; } }
    if (ft.kind === "flow") m.scale.set(1, 0.6, 0.6); else if (ft.kind !== "light") m.rotation.x = ft.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    m.userData.d = best; m.userData.off = ft.kind === "flow" ? [0, 0, 0] : ft.kind === "light" ? [0, 0, 0.001] : [0, ft.side * 0.001, 0]; m.renderOrder = 7.5; grp.add(m); b.feats.push(m); }
  return b;
}
function updateNewborn(b, f, ex) {
  const key = f.toFixed(4) + (ex ? ex.key : "");
  if (key === b.lastKey) return; b.lastKey = key; morph(b.base, f, b.out, ex);
  setGrid(b.full.og, b.out.o, b.base.nx, b.base.nv, b.out.l); setGrid(b.full.ig, b.out.i, b.base.nx, b.base.nv, b.out.l); setBand(b.full.bg, b.full.E, b.out.o, b.out.i);
  const s = W.nbScale(f); for (const m of [b.mats.outerM, b.mats.innerM]) m.userData.U.uWr.value = 0; b.mats.outerM.userData.U.uQ.value = W.ease((s - 0.8) / 0.2);      // the quilt shows as the skin comes taut
  for (const m of b.feats) { const d = m.userData.d, o = m.userData.off; m.visible = s > 0.9 && !ex; m.position.set(b.out.o[3 * d] + o[0], b.out.o[3 * d + 1] + o[1], b.out.o[3 * d + 2] + o[2]); }
}
/* the form of the body in the bowl and through the mouth: from the folded pack (the first air) to the small body lying low, then out along the path; a section stands as far as the roof of the port above it allows */
function exitForm(b, n) { const F = b.base.F, GR = G.growth2, Fp = G.forms.parent, s0 = GR.s0, pk = G.fold.pack_mm, u = W.ease(n.f / GR.f0), Lh = F.outer_length / 2, Hfull = F.outer_top + 0.0145;
  const SxIn = lerp(pk[0] / 2000 / Lh, Math.min(s0, G.birth.len_in / Lh), u), Sx = lerp(SxIn, s0, W.ease(n.adv / G.birth.adv_total)), SyIn = lerp(pk[1] / 2000 / F.outer_half_width, Math.min(s0, G.birth.wid_in / F.outer_half_width), u), Sy = lerp(SyIn, s0, W.ease(n.adv / G.birth.adv_total)), hIn = lerp(pk[2] / 1000 / (s0 * Hfull), GR.h_exit, u);
  const RX = Fp.port.wo_x, RZ = Fp.port.roof_in, roofIn = (x) => { let k = 1; while (k < RX.length - 1 && RX[k] < x) k++; return lerp(RZ[k - 1], RZ[k], clamp((x - RX[k - 1]) / (RX[k] - RX[k - 1]), 0, 1)); }, full = s0 * Hfull;
  const hOf = (x) => { if (x <= Fp.a) return hIn; const under = roofIn(Math.min(x, Fp.xt)) - 0.035 - pathZ(Math.min(x, Fp.xt)), room = x < Fp.xt ? under : lerp(under, full, clamp((x - Fp.xt) / 0.10, 0, 1)); return clamp(lerp(hIn, room / full, clamp((x - Fp.a) / 0.12, 0, 1)), Math.min(hIn, room / full), 1); };      // past the lip the section lies under the upper lid (35 mm clear); beyond the corner it stands
  return { Sx, Sy, hOf, amp: 0.55 + 0.45 * u, s0: sOfX(-SxIn * Lh) + n.adv, key: "x" + n.adv.toFixed(4) + u.toFixed(3) }; }
/* the exit: the raft lies on the path of its underside (bowl_design _path), the bow first; its body length maps to arc length on the path */
let PATH = null;
function buildPath() { const x = G.birth.path_x, z = G.birth.path_z, n = x.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
  // the direction the soft raft takes over a corner: the mean of the path over 60 mm to each side (a mat does not fold on an edge)
  const nx = [], nz = []; for (let i = 0; i < n; i++) { let tx = 0, tz = 0; for (let k = Math.max(1, i - 12); k <= Math.min(n - 1, i + 12); k++) { tx += x[k] - x[k - 1]; tz += z[k] - z[k - 1]; } const L = Math.hypot(tx, tz) || 1; nx.push(-tz / L); nz.push(tx / L); }
  PATH = { x, z, s, nx, nz, L: s[n - 1] }; let i0 = 0; while (i0 < n - 1 && x[i0] < -0.2305) i0++; PATH.s0 = s[i0]; }
function sOfX(x) { const P = PATH; let i = 1; while (i < P.x.length - 1 && P.x[i] < x) i++; return lerp(P.s[i - 1], P.s[i], clamp((x - P.x[i - 1]) / ((P.x[i] - P.x[i - 1]) || 1), 0, 1)); }
function pathZ(x) { const P = PATH; let i = 1; while (i < P.x.length - 1 && P.x[i] < x) i++; return lerp(P.z[i - 1], P.z[i], clamp((x - P.x[i - 1]) / ((P.x[i] - P.x[i - 1]) || 1), 0, 1)); }
function pathAt(sv) { const P = PATH, s = P.s; let i = 1; while (i < s.length - 1 && s[i] < sv) i++; const u = clamp((sv - s[i - 1]) / ((s[i] - s[i - 1]) || 1), 0, 1); return [lerp(P.x[i - 1], P.x[i], u), lerp(P.z[i - 1], P.z[i], u), lerp(P.nx[i - 1], P.nx[i], u), lerp(P.nz[i - 1], P.nz[i], u)]; }

/* ------------------------------------------------------------------ the tail: a white skin, the arm, the feed, the drawer */
let TAILG = null, TAILSEC = null, ARMGEO = {};
function makeTail(k) {
  const grp = new THREE.Group(); grp.matrixAutoUpdate = false; R3.scene.add(grp);
  const clip = [TLCLIP[k] = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100)];
  // a white body: milky, glossy, nearly opaque; what is inside shows only as a faint shadow. The skin writes depth and is drawn before the clear heads
  const skin = new THREE.Mesh(TAILG, skinMat(0.86, 0.14, { milk: 1, hex: 0xf7f6f2, rough: 0.2, side: THREE.DoubleSide, clip, line: 0, sss: 0.7 })); skin.material.depthWrite = true; skin.renderOrder = 6.8; skin.layers.enable(1); grp.add(skin);
  const sec = new THREE.LineSegments(TAILSEC, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 1.6)); sec.renderOrder = 6.9; sec.visible = false; grp.add(sec);
  // the seam: one fine lip round the edge of the face (it lies in the rebate of the lip of the port; docked, the two read as one line)
  const T = G.tail, loop = T.lip.map((p) => new THREE.Vector3(p[0], p[1], p[2] + 0.001));
  const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, "centripetal", 0.5), 3 * loop.length, 0.0012, 6, true), clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0, clip })); lip.renderOrder = 6.85; grp.add(lip);
  // the nine steel disks in the wall of the face
  for (const mg of T.magnets) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 16).rotateZ(Math.PI / 2), clayMat(0x8a9097, { rough: 0.3, line: 0 })); d.position.set(mg[0], mg[1], mg[2] + 0.001); d.rotation.y = Math.PI / 2 - 0.85; grp.add(d); }
  const o = { grp, skin, sec, clip, k, isCut: false };
  o.feed = makeFeed(grp); o.drawer = makeDrawer(grp);
  o.arm = makeArm(grp, k === "E" || k === "B"); return o;
}
const onL2 = (o) => { o.traverse((x) => x.layers.enable(2)); return o; };     // layer 2: what the macro inset draws (the work piece and the tool tips, nothing else)
function makeArm(parent, mixer) {
  const grp = new THREE.Group(); parent.add(grp); const mat = clayMat(0xeef2f4, { opacity: 0.16, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, line: 0 }), links = {};
  for (const n in ARMGEO) { const m = new THREE.Mesh(ARMGEO[n], mat); m.matrixAutoUpdate = false; m.renderOrder = 6.5; grp.add(m); links[n] = m; edgeLines(m, 38, 0.26, 0xdfe3ea); }
  // the motors stay opaque (three, as drawn on the Quilted page; the real count is not verified)
  const dark = clayMat(0x7d828a, { rough: 0.32, sss: 0.1, line: 0 }), steel = clayMat(0xc4c8cc, { rough: 0.25, line: 0 }), org = { base: new THREE.Group(), yaw: new THREE.Group() }; for (const g of [org.base, org.yaw]) { g.matrixAutoUpdate = false; grp.add(g); }
  const add = (g, geo, mt, x, y, z) => { const m = new THREE.Mesh(geo, mt); m.position.set(x, y, z); g.add(m); edgeLines(m, 30, 0.5); return m; };
  const S = G.arm.S; add(org.base, new THREE.BoxGeometry(0.042, 0.042, 0.04), dark, 0, -0.004, 0.036);
  for (const sg of [-1, 1]) { add(org.yaw, new THREE.BoxGeometry(0.038, 0.042, 0.042), dark, sg * 0.062, S[1], S[2]); add(org.yaw, new THREE.CylinderGeometry(0.024, 0.024, 0.014, 24).rotateZ(Math.PI / 2), steel, sg * 0.034, S[1], S[2]); }
  // the one head: nozzle on its stem, soft cup beside it
  const head = new THREE.Group(); grp.add(head); const cl = clayMat(0xeef2f4, { opacity: 0.3, side: THREE.DoubleSide, sub: 0.3, line: 0 }), soft = clayMat(0xe6e4dd, { opacity: 0.8, sub: 0.5, line: 0 });
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.052).translate(0, 0, 0.026), cl); head.add(hb); edgeLines(hb, 30, 0.35);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 16).rotateX(Math.PI / 2).translate(0, 0, -0.5), cl); head.add(stem);
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0008, 0.012, 12).rotateX(Math.PI / 2), steel); head.add(noz);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0075, 0.012, 20, 1, true).rotateX(Math.PI / 2), soft); head.add(cup);
  const a = { grp, links, org, head, stem, noz, cup, mix: null };
  if (mixer) { a.mix = makeMixer(); head.add(a.mix.g); }
  onL2(head); return a;
}
function poseArmObj(a, base, q, ext) {
  const L = W.linkMats(base, q); for (const n in a.links) a.links[n].matrix.copy(mat4(L[n])); a.org.base.matrix.copy(mat4(base)); a.org.yaw.matrix.copy(mat4(L._yaw));
  const f = W.fkArm(q, ext); return f;
}
function setHead(a, f, q, ext, printing) { a.head.position.set(...f.H); a.head.rotation.set(0, 0, q[0]); const Ls = G.arm.tools.cup + (G.arm.tools.needle - G.arm.tools.cup) * ext;
  a.stem.scale.set(1, 1, Ls - 0.006); a.noz.position.set(0, 0, -Ls); a.cup.position.set(-0.028, 0, -G.arm.tools.cup + 0.014);
  if (a.mix) { const on = ext > 0.9; a.mix.g.visible = on; a.stem.visible = a.noz.visible = !on; a.mix.g.position.set(0, 0, -Ls); a.mix.bead.visible = on && !!printing; } }
/* the mixer on the head (feed numbers of gen_geom.py: the two components come up two hoses and meet here): 16 helical elements in a 3.2 mm bore, each a ribbon turned half a turn, each set a quarter turn against the last and of the other hand; then the taper and the 1 mm outlet. The two tones fold into one: the number of layers doubles with every element */
const MIXG = { z0: 0.015, el: 0.00375, n: 16, r: 0.0016 };
function mixTexture() { const w = 64, h = 1024, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), im = g.createImageData(w, h), A = [246, 243, 232], B = [70, 92, 114];      // across: round the bore; down: from the inlet to the outlet
  for (let y = 0; y < h; y++) { const e = y / h * MIXG.n, i = Math.floor(e), bands = Math.pow(2, Math.min(i, 9)), con = clamp(1 - (i - 1.5) / 4.5, 0, 1); for (let x = 0; x < w; x++) { const v = x / w, ph = (v + 0.5 * (e - i) * (i % 2 ? -1 : 1) + 0.25 * i) * bands; const s = Math.sin(2 * Math.PI * ph), t = 0.5 + 0.5 * con * clamp(s * (w / bands / 3), -1, 1), k = 4 * (y * w + x); for (let q = 0; q < 3; q++) im.data[k + q] = B[q] + (A[q] - B[q]) * t; im.data[k + 3] = 255; } }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
let MIXTEX = null;
function makeMixer() {
  const g = new THREE.Group(), Mx = MIXG, L = Mx.n * Mx.el, tone = (hex, o = {}) => clayMat(hex, Object.assign({ line: 0, sub: 0.3, rough: 0.35 }, o)), TA = 0xf6f3e8, TB = 0x5d7389, TM = 0x98a1a7;
  MIXTEX = MIXTEX || mixTexture();
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(Mx.r * 0.86, Mx.r * 0.86, L, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, Mx.z0 + L / 2), new THREE.MeshStandardMaterial({ map: MIXTEX, roughness: 0.4 })); g.add(fl);
  // the ribbons
  const P = [], ix = [], ns = 10; for (let i = 0; i < Mx.n; i++) { const hand = i % 2 ? -1 : 1, a0 = i * Math.PI / 2, v0 = P.length / 3; for (let s = 0; s <= ns; s++) { const t = s / ns, a = a0 + hand * Math.PI * t, z = Mx.z0 + L - (i + t) * Mx.el, c = Math.cos(a) * Mx.r, sn = Math.sin(a) * Mx.r; P.push(c, sn, z, -c, -sn, z); if (s) { const b = v0 + 2 * s; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); rg.setIndex(ix); rg.computeVertexNormals(); g.add(new THREE.Mesh(rg, tone(0x3f4449, { side: THREE.DoubleSide, rough: 0.3 })));
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, L + 0.004, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, Mx.z0 + L / 2), tone(0xeef2f4, { opacity: 0.22, side: THREE.DoubleSide })); wall.renderOrder = 6.9; g.add(wall);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.001, 0.01, 24).rotateX(Math.PI / 2).translate(0, 0, 0.01), tone(TM, { opacity: 0.9 })));           // the taper
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.00085, 0.005, 16).rotateX(Math.PI / 2).translate(0, 0, 0.0025), tone(0xc4c8cc, { rough: 0.25 })));   // the outlet, 1 mm bore
  const top = Mx.z0 + L; g.add(new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.014, 0.007).translate(0, 0, top + 0.0035), tone(0xf4f4f0, { opacity: 0.85 })));     // the inlet block: two ports
  for (const sg of [-1, 1]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.008, 14).rotateX(Math.PI / 2).translate(0, sg * 0.004, top + 0.011), tone(sg > 0 ? TA : TB)));
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.00085, 14, 10).translate(0, 0, -0.0002), tone(TM)); g.add(bead);
  return { g, bead, top: top + 0.015 };
}
/* a tube that follows moving points (hoses, the bead being laid) */
function dynTube(n, rad, mat, nr = 6) { const P = new Float32Array((n + 1) * nr * 3), ix = []; for (let i = 0; i < n; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr, c = a + nr, e = b + nr; ix.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; R3.scene.add(m);
  const t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), ax = new THREE.Vector3(1, 0, 0);
  m.userData.set = (pts, cnt) => { cnt = Math.min(cnt ?? pts.length, n + 1); if (cnt < 2) { m.visible = false; return; } for (let i = 0; i <= n; i++) { const q = Math.min(i, cnt - 1), a = pts[Math.max(0, q - 1)], b = pts[Math.min(cnt - 1, q + 1)], p = pts[q]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (t.lengthSq() < 1e-14) t.set(1, 0, 0); t.normalize(); u.crossVectors(t, Math.abs(t.z) > 0.9 ? ax : up).normalize(); v.crossVectors(t, u);
      for (let j = 0; j < nr; j++) { const an = j / nr * 2 * Math.PI, c = Math.cos(an) * rad, s = Math.sin(an) * rad; P.set([p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s], (i * nr + j) * 3); } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); m.visible = true; };
  return m; }
/* the feed of a tail (whole_geom.json feed): two soft pouches in the stern, component A and component B; one motor on one shaft with two equal gear pump heads, on the floor beside the arm base; two hoses to the one mixer at the tool. Nothing else */
const TONE_A = 0xf6f3e8, TONE_B = 0x5d7389, PUMP = [-0.225, 0, 0.012];      // the pump: the middle of its motor, on the floor behind the arm base, under the front of the pouches (frame of the tail)
function makeFeed(parent) {
  const g = new THREE.Group(); parent.add(g); const Pc = G.feed.pouch, n = Pc.n, nr = Pc.nr, R = Pc.rings, pouch = [];
  for (const sg of [1, -1]) { const P = new Float32Array(n * nr * 3), ix = []; for (let i = 0; i < n * nr; i++) { P[3 * i] = R[3 * i]; P[3 * i + 1] = sg * R[3 * i + 1]; P[3 * i + 2] = R[3 * i + 2]; }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr, c = a + nr, e = b + nr; if (sg > 0) ix.push(a, c, b, b, c, e); else ix.push(a, b, c, b, e, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, clayMat(sg > 0 ? TONE_A : TONE_B, { sub: 0.4, rough: 0.5, line: 0 })); g.add(m); pouch.push(m); }
  let z1 = -9; for (let i = 2; i < R.length; i += 3) z1 = Math.max(z1, R[i]);
  const dark = clayMat(0x7d828a, { rough: 0.32, line: 0 }), steel = clayMat(0xc4c8cc, { rough: 0.25, line: 0 }), hx = (h) => PUMP[0] - 0.03 - h * 0.018;
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.042), dark); motor.position.set(PUMP[0], PUMP[1], PUMP[2] + 0.021); g.add(motor); edgeLines(motor, 30, 0.4);
  [0, 1].forEach((h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.034, 0.034), steel); m.position.set(hx(h), PUMP[1], PUMP[2] + 0.021); g.add(m); edgeLines(m, 30, 0.4); });
  // two short suction hoses, each from the low front of its pouch to its pump head
  [1, -1].forEach((sg, h) => { const a = new THREE.Vector3(-0.275, sg * 0.03, 0.075), b = new THREE.Vector3(hx(h), sg * 0.017, PUMP[2] + 0.03), c = new THREE.CatmullRomCurve3([a, new THREE.Vector3(hx(h), sg * 0.034, 0.055), b]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.004, 6), clayMat(sg > 0 ? TONE_A : TONE_B, { sub: 0.4, rough: 0.35, line: 0 }))); });
  onL2(g); const out = [0, 1].map((h) => [hx(h), (h ? -1 : 1) * 0.017, PUMP[2] + 0.012]);       // where the two delivery hoses leave, in the frame of the tail
  return { g, pouch, z1, out };
}
/* the drawer: one thin tray that slides out of the face over the sill, so the arm can take what lies on it (the arm cannot reach inside its own tail) */
function makeDrawer(parent) { const g = new THREE.Group(); parent.add(g); const m = clayMat(0xeef0ee, { opacity: 0.5, side: THREE.DoubleSide, sub: 0.4, line: 0 });
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.003), m); tray.position.set(W.DRX - 0.045, 0, 0.1195); g.add(tray); edgeLines(tray, 30, 0.4);
  return { g }; }

/* ------------------------------------------------------------------ parts */
function makePart(p) {
  let mesh;
  if (p.mesh && ARMGEO[p.mesh]) { mesh = new THREE.Mesh(ARMGEO[p.mesh], clayMat(0xf1f0ea, { opacity: 0.6, side: THREE.DoubleSide, sub: 0.4, rough: 0.3 })); edgeLines(mesh, 38, 0.3); mesh.userData.link = p.mesh; }
  else { const s = p.size; let hex = 0xe9ebe8, op = 0.9;
    if (/^pod/.test(p.kind)) { hex = 0xe9edea; op = 0.5; } else if (/polyimide/.test(p.kind)) { hex = 0xd8a85e; op = 0.75; } else if (/socket/.test(p.kind)) hex = 0x6a6e73; else if (/tile/.test(p.kind)) hex = 0x2e3135; else if (/Compute Module/.test(p.kind)) hex = 0x5f7a6c; else if (/Flex-RV/.test(p.kind)) hex = 0xb8935a;
    else if (/pod/.test(p.kind)) { hex = 0xe4e9e6; op = 0.55; } else if (/motor/.test(p.kind)) hex = 0x7d828a; else if (/board/.test(p.kind)) hex = 0x5f7a6c; else if (/bearing/.test(p.kind)) hex = 0xc4c8cc;
    mesh = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), clayMat(hex, { opacity: op, sub: 0.3, rough: 0.4 })); edgeLines(mesh, 30, 0.35, 0xdfe3ea);
    if (/^pod/.test(p.kind)) {      // the pod: the board seen through its silicone (sheet, module, core, tiles)
      const add = (w, d, h, x, y, hx) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), clayMat(hx, { sub: 0, rough: 0.45, line: 0 })); c.position.set(x, y, -s[2] / 2 + 0.002 + h / 2); mesh.add(c); };
      add(0.1, 0.07, 0.0006, 0, 0, 0xd8a85e); add(0.04, 0.055, 0.004, -0.022, 0, 0x5f7a6c); add(0.02, 0.012, 0.0012, 0.02, 0.02, 0xb8935a); for (let i = 0; i < 6; i++) add(0.0044, 0.0044, 0.0026, 0.012 + (i % 3) * 0.012, -0.024 + Math.floor(i / 3) * 0.012, 0x2e3135); } }
  mesh.matrixAutoUpdate = false; mesh.renderOrder = 6.6; mesh.visible = false; R3.scene.add(mesh); onL2(mesh); return mesh;
}
/* the board's insides drawn on the pod: the pod contains the sheet, the sockets, the tiles and the module, seen through the silicone */

/* ------------------------------------------------------------------ scene */
const SC3 = {}, LAMPS = [];
/* the light: a pool on each cell (two lamps along its length), one on the open water, and a weak fill; the rest falls off to black. The same lamps light the standard materials (spot lights) and the shaders of the room (spotK) */
const LAMP0 = [];
function buildLamps() {
  const L = [[0, -0.7, 3.0, 0.1, 0.95, 0.8]];
  for (const c of W.CELLS) for (const dy of [-0.34, 0.34]) L.push([c.c[0], c.c[1] + dy, 2.0, 0.95, 0.3, 0.8]);
  L.push([-0.25, -1.4, 2.7, 1.5, 0.64, 0.85]);
  L.forEach(([x, y, z, w, ang, pen], i) => { CU.uLs.value[i].set(x, y, z, w); CU.uLCs.value[i].set(Math.cos(ang), Math.cos(ang * (1 - pen))); LAMP0.push([x, y, z, w]);
    const s = i === 0 ? R3.spot : new THREE.SpotLight(0xfff2e0, 1, 0, ang, pen, 2); s.intensity = CU.uLI.value * w; s.angle = ang; s.penumbra = pen; s.position.set(x, y, z); s.target.position.set(x, y, 0); if (i) R3.scene.add(s, s.target); LAMPS.push(s); });
  R3.spot.castShadow = false; R3.renderer.shadowMap.enabled = false;
  // the key of the macro inset: off in the room, on while the inset is drawn (so the count of lights never changes)
  SC3.key = new THREE.DirectionalLight(0xffffff, 0); R3.scene.add(SC3.key, SC3.key.target);
  for (const l of [...LAMPS, R3.bounce, SC3.key]) l.layers.enable(2);
}
/* the light goes where the camera looks: in a cell view the other cells sink into the dark; the lamp over the open water follows the parent and the newborn */
function stepLamps(S, dt, snap) {
  const k = snap ? 1 : 1 - Math.exp(-dt * 2.2), cell = { c1: 1, c2: 2, c3: 3, feed: +(CUT.bowl || "c3")[1], birth: 3, section: +activeCell()[1] }[CAM] || 0, wk = [1, 1, 1, 1, 1]; let wp = [LAMP0[7][0], LAMP0[7][1]];
  if (cell) { for (let c = 1; c <= 3; c++) wk[c] = c === cell ? 1.0 : 0.03; wk[4] = CAM === "birth" ? 0.8 : 0.03; wk[0] = 0.2; if (CAM === "birth") { wp = [W.CELLS[2].c[0], W.CELLS[2].c[1] - 0.75]; wk[4] = 0.75; } }
  if (CAM === "follow") { wk[1] = wk[2] = wk[3] = 0.05; wk[0] = 0.5; const n = S.nb.N3 && S.nb.N3.mode === "free" ? S.nb.N3.pose : S.P; wp = [(S.P.x + n.x) / 2, (S.P.y + n.y) / 2]; }
  for (let i = 0; i < 8; i++) { const u = CU.uLs.value[i], g = i === 0 ? 0 : i === 7 ? 4 : Math.ceil(i / 2), w = LAMP0[i][3] * wk[g]; u.w += (w - u.w) * k; if (i === 7) { u.x += (wp[0] - u.x) * k; u.y += (wp[1] - u.y) * k; LAMPS[i].position.set(u.x, u.y, u.z); LAMPS[i].target.position.set(u.x, u.y, 0); } LAMPS[i].intensity = CU.uLI.value * u.w; }
  const bn = cell ? 0.07 : CAM === "follow" ? 0.2 : 0.4; R3.bounce.intensity += (bn - R3.bounce.intensity) * k;
  // the glass walls between the camera and the tank are not drawn (like the near side of a bowl in a cell view)
  const cp = R3.camera.position, T = TANK; for (const m of GAL.walls) { const o = m.position; m.visible = !(Math.abs(o.x - T.x0) < 0.1 ? cp.x < T.x0 : Math.abs(o.x - T.x1) < 0.1 ? cp.x > T.x1 : o.y < (T.y0 + T.y1) / 2 ? cp.y < T.y0 : cp.y > T.y1); }
}
function roundRect(L, Wd, r) { const s = new THREE.Shape(), x = L / 2, y = Wd / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); return s; }
/* a folded pack in the gel: the head (or the tail shell) as it is printed, layer on layer; the outline of every finished layer is drawn */
function makePack(L, Wd, layers) { const sh = roundRect(L, Wd, 0.014), geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  const m = new THREE.Mesh(geo, clayMat(0xf3f4f1, { opacity: 0.78, sub: 0.5, sss: 0.4, rough: 0.45, line: 0 })); m.matrixAutoUpdate = false; m.renderOrder = 6.4; R3.scene.add(m);
  const pts = sh.getPoints(10), P = []; for (let k = 1; k <= layers; k++) for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; P.push(a.x, a.y, k / layers, b.x, b.y, k / layers); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const ln = new THREE.LineSegments(lg, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), 1.0)); ln.matrixAutoUpdate = false; ln.renderOrder = 6.45; ln.frustumCulled = false; R3.scene.add(ln);
  onL2(m); onL2(ln); return { m, ln, per: pts.length * 2, layers }; }
/* round 14: the pack as a lens: one slab for each layer, as long as the round floor allows at that height */
function makeLens(list, t) { const V = [], Ln = []; for (const [xh, yh, zb] of list) { const z0 = zb, z1 = zb + t, c = [[-xh, -yh], [xh, -yh], [xh, yh], [-xh, yh]];
    const q = (a, b, c2, d) => V.push(...a, ...b, ...c2, ...a, ...c2, ...d); q([c[0][0], c[0][1], z1], [c[1][0], c[1][1], z1], [c[2][0], c[2][1], z1], [c[3][0], c[3][1], z1]); q([c[0][0], c[0][1], z0], [c[3][0], c[3][1], z0], [c[2][0], c[2][1], z0], [c[1][0], c[1][1], z0]);
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; q([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]); Ln.push(a[0], a[1], z1, b[0], b[1], z1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, clayMat(0xf3f4f1, { opacity: 0.78, sub: 0.5, sss: 0.4, rough: 0.45, line: 0 })); m.matrixAutoUpdate = false; m.renderOrder = 6.4; m.frustumCulled = false; R3.scene.add(m);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(Ln, 3)); const ln = new THREE.LineSegments(lg, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), 1.0)); ln.matrixAutoUpdate = false; ln.renderOrder = 6.45; ln.frustumCulled = false; R3.scene.add(ln);
  onL2(m); onL2(ln); return { m, ln, lens: true, layers: list.length }; }
function setPack(p, mat, frac, Hh) { if (p.lens) { const k = Math.floor(frac * p.layers + 1e-6); p.m.matrix.copy(mat); p.m.matrixWorldNeedsUpdate = true; p.ln.matrix.copy(mat); p.ln.matrixWorldNeedsUpdate = true; p.m.geometry.setDrawRange(0, 36 * k); p.ln.geometry.setDrawRange(0, 8 * k); return; } const h = Math.max(0.0005, frac * Hh); p.m.matrix.copy(mat).multiply(new THREE.Matrix4().makeScale(1, 1, h)); p.m.matrixWorldNeedsUpdate = true; p.ln.matrix.copy(mat).multiply(new THREE.Matrix4().makeScale(1.001, 1.001, Hh)); p.ln.matrixWorldNeedsUpdate = true; p.ln.geometry.setDrawRange(0, p.per * Math.floor(frac * p.layers + 1e-6)); }
function buildScene() {
  buildGallery(); buildWater(); buildLamps(); CINE.haze.uniforms.uAir.value = 0.007; CINE.haze.uniforms.uWat.value = 0.006;
  for (const n in ARMJ.parts) { const p = ARMJ.parts[n], g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(b64f32(p.p), 3)); g.setIndex(new THREE.BufferAttribute(b64u32(p.i), 1)); g.computeVertexNormals(); ARMGEO[n] = g; }
  TAILG = tailGeo(); TAILSEC = tailSection();
  for (const c of W.CELLS) { const b = makeBowl("parent", 1); b.grp.matrix.copy(poseM(W.bowlPose(c.id))); OBJ.bowls["c" + c.id] = b; if (c.gel) b.gel = makeGel(b); }
  OBJ.bowls.P = makeBowl("parent", 0); OBJ.bowls.P.gel = makeGel(OBJ.bowls.P);
  for (const k of ["A", "B", "C", "D", "E", "F", "P", "N"]) OBJ.tails[k] = makeTail(k);
  for (const k of ["N1", "N2", "N3"]) OBJ.nb[k] = makeNewborn({ N1: "Watcher", N2: "Listener", N3: "Feeler" }[k]);
  for (const p of W.PARTS) OBJ.parts[p.id] = makePart(p);
  // the print in cell 3: the folded pack grows layer by layer; the bead of the current layer is drawn from the arm programs
  SC3.pack = W.PACK.list ? makeLens(W.PACK.list, W.PACK.t) : makePack(W.PACK.L, W.PACK.W, W.PACK.layers); SC3.tpack = makePack(W.TSPACK.L, W.TSPACK.W, 16);
  const lm = litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), 1.4);
  SC3.layerLines = []; SC3.beads = []; SC3.hoses = []; const beadM = clayMat(0xdfe3e2, { sub: 0.5, rough: 0.3, line: 0 });
  for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 400), 3)); const l = new THREE.Line(g, lm); l.frustumCulled = false; l.renderOrder = 6.5; R3.scene.add(l); SC3.layerLines.push(onL2(l));
    SC3.beads.push(onL2(dynTube(48, 0.00075, beadM, 6)));
    SC3.hoses.push([onL2(dynTube(28, 0.0026, clayMat(0xf6f3e8, { sub: 0.4, rough: 0.35, line: 0 }), 6)), onL2(dynTube(28, 0.0026, clayMat(0x5d7389, { sub: 0.4, rough: 0.35, line: 0 }), 6))]); }
  // silver traces and the seal in cell 1
  const sm = new THREE.LineBasicMaterial({ color: 0xf2f6fa }); SC3.silver = new THREE.LineSegments(new THREE.BufferGeometry(), sm); SC3.silver.matrixAutoUpdate = false; SC3.silver.frustumCulled = false; R3.scene.add(onL2(SC3.silver));
  SC3.tray = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.01).translate(0, 0, 0.005), clayMat(0xe9e7e1, { sub: 0.4, opacity: 0.9, line: 0 })); SC3.tray.matrixAutoUpdate = false; R3.scene.add(onL2(SC3.tray)); edgeLines(SC3.tray, 30, 0.4);
  SC3.seal = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.074, 0.012).translate(0, 0, 0.006), clayMat(0xeef0ec, { opacity: 0.45, sub: 0.5, line: 0, rough: 0.25 })); SC3.seal.matrixAutoUpdate = false; SC3.seal.renderOrder = 6.7; R3.scene.add(onL2(SC3.seal));
  // the open tail shell move (OPEN): a ghost of the shell over the arm
  SC3.shell = new THREE.Mesh(TAILG, skinMat(0.3, 0.5, { milk: 1, hex: 0xf6f5f1, rough: 0.2, line: 0 })); SC3.shell.matrixAutoUpdate = false; SC3.shell.visible = false; SC3.shell.renderOrder = 6.8; R3.scene.add(SC3.shell);
  buildLabels();
}
/* the gel in a bowl: it fills the trough of the hull up to its level. Its sides are the inner skin below the level; its top is flat */
function makeGel(b) { const base = b.base, { nx, nv, m, inner } = base, grp = new THREE.Group(); b.grp.add(grp);
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), side = new THREE.Mesh(b.full.ig, clayMat(0xcfe0ea, { line: 0, opacity: 0.13, side: THREE.DoubleSide, sub: 0, rough: 0.3, clip: [clip] })); side.renderOrder = 4; grp.add(side);
  const P = new Float32Array(nx * 2 * 3), ix = []; for (let i = 0; i < nx - 1; i++) ix.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(P, 3)); tg.setIndex(ix); const top = new THREE.Mesh(tg, clayMat(0xd9e8f0, { line: 0, opacity: 0.3, side: THREE.DoubleSide, sub: 0, rough: 0.12 })); top.renderOrder = 6; top.frustumCulled = false; grp.add(top);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nx * 2 * 3 * 2), 3)); const ln = new THREE.LineSegments(lg, litLine(new THREE.LineBasicMaterial({ color: 0xdfeef6, transparent: true, opacity: 0.55, depthWrite: false }), 1.2)); ln.renderOrder = 6.1; ln.frustumCulled = false; grp.add(ln);
  const g = { grp, clip, z: -1 };
  g.set = (z) => { grp.visible = z > 0.005; if (!grp.visible || Math.abs(z - g.z) < 0.0004) return; g.z = z; clip.constant = z; const LP = lg.attributes.position.array; let nl = 0, prev = null;
    for (let i = 0; i < nx; i++) { let w = 0; for (let j = 0; j < m - 1; j++) { const a = (i * nv + j) * 3, c = a + 3; if (inner[a + 2] <= z && inner[c + 2] > z) { w = lerp(inner[a + 1], inner[c + 1], (z - inner[a + 2]) / (inner[c + 2] - inner[a + 2])); break; } }
      const x = inner[i * nv * 3], on = w > 0 && inner[i * nv * 3 + 2] < z; if (!on) w = 0; P.set([x, -w, z, x, w, z], 6 * i);
      if (prev && (prev[1] > 0 || w > 0)) { LP.set([prev[0], -prev[1], z, x, -w, z, prev[0], prev[1], z, x, w, z], 12 * nl); nl++; } prev = [x, w]; }
    tg.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true; lg.setDrawRange(0, nl * 4); };
  return g; }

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
/* the title block: no label may lie on it */
function ovRect() { const o = $(".ov"), r = o.getBoundingClientRect(), hr = R3.host.getBoundingClientRect(), R = { x0: r.left - hr.left - 8, y0: r.top - hr.top - 8, x1: r.right - hr.left + 8, y1: r.bottom - hr.top + 8 }; R.hit = (x, y, hw, up) => x + hw > R.x0 && x - hw < R.x1 && y > R.y0 && y - up < R.y1; return R; }
function updateLabels(S) { if (!TEXTON) return; const w = R3.host.clientWidth, h = R3.host.clientHeight, ov = ovRect(), lesson = S.nb.N3 && S.nb.N3.mode === "free";
  for (const L of LABS) { const p = L.fn(S); if (!p || (lesson && L.d.textContent === "N3 Feeler")) { L.d.style.display = "none"; continue; } _v.set(...p).project(R3.camera); const x = (_v.x + 1) / 2 * w, y = (1 - _v.y) / 2 * h;
    if (_v.z > 1 || x < 46 || x > w - 46 || y < 30 || y > h - 4 || ov.hit(x, y, 50, 28)) { L.d.style.display = "none"; continue; }
    L.d.style.display = ""; L.d.style.left = x + "px"; L.d.style.top = y + "px"; } }

/* ------------------------------------------------------------------ apply a state */
const FP = [];      // water footprints: [x, y, halfL, halfW, yaw]
const CUT = { bowl: null, tails: [] };      // what the current camera takes away: one bowl (its near side and roof), one tail (its near half)
function applyState(S, now) {
  const T = W.T; FP.length = 0;
  for (const c of W.CELLS) FP.push([c.c[0], c.c[1], W.G.forms.parent.xt + 0.015, W.G.forms.parent.B + 0.015, -Math.PI / 2]);
  for (const k of ["c1", "c2", "c3"]) OBJ.bowls[k].setCut(CUT.bowl === k);
  // tails and their arms
  for (const k in OBJ.tails) { const o = OBJ.tails[k], p = S.tails[k]; const vis = !!p && !(k === "N" && S.t < T.nextShell1); o.grp.visible = vis; if (!vis) continue;
    o.grp.matrix.copy(poseM(p)); o.grp.matrixWorldNeedsUpdate = true; FP.push([...W.toWorld(p, [-0.215, 0, 0]).slice(0, 2), 0.225, 0.157, p.yaw]);
    const a = S.arms[k], printing = !!(a && a.draw && a.key && a.key.layer !== undefined); if (a) { const f = poseArmObj(o.arm, W.tailArmBase(), a.q, a.ext); setHead(o.arm, f, a.q, a.ext, printing); o.arm.grp.visible = true; } else { const f = poseArmObj(o.arm, W.tailArmBase(), W.FOLD, 0); setHead(o.arm, f, W.FOLD, 0, false); }
    // the drawer slides out over the sill when its arm takes from it (design addition of this page)
    const use = S.parts.some((q) => q.seg.frame === "t" + k && q.pos[0] > 0.05) || (a && a.tip[0] > 0.08 && a.tip[2] > 0.11 && a.tip[0] < 0.13);
    o.drawer.g.position.x = lerp(o.drawer.g.position.x, use ? 0 : -0.14, 0.25);
    feedState(o, k, S, now);
    // the near half of the skin taken away while the Feed camera looks into this tail: the plane through the middle, the far half stays
    const cut = CUT.tails.includes(k); o.sec.visible = cut; if (cut) { const n = W.rot(p.yaw, [0, 1, 0]); o.clip[0].normal.set(n[0], n[1], 0); o.clip[0].constant = -(n[0] * p.x + n[1] * p.y); } else o.clip[0].constant = 100;
  }
  // P's bowl
  { const b = OBJ.bowls.P; b.grp.visible = true; b.grp.matrix.copy(poseM(S.P)); b.grp.matrixWorldNeedsUpdate = true; FP.push([S.P.x, S.P.y, W.G.forms.parent.xt + 0.015, W.G.forms.parent.B + 0.015, S.P.yaw]); b.gel.set(W.G.gel_z[0]); }
  // gel in cells
  for (const c of ["c2", "c3"]) OBJ.bowls[c].gel.set(S.cells[c].gel);
  // newborns
  for (const k in OBJ.nb) { const b = OBJ.nb[k], n = S.nb[k]; b.grp.visible = !!n; if (!n) continue;
    if (n.mode === "pack") { b.grp.visible = false; continue; }
    if (n.mode === "exit") { updateNewborn(b, Math.max(n.f, 0.0001), exitForm(b, n)); b.grp.matrix.copy(poseM(n.pose)); }
    else { updateNewborn(b, n.f, null); b.grp.matrix.copy(poseM(n.pose)); const s = W.nbScale(n.f); FP.push([n.pose.x, n.pose.y, s * b.base.F.outer_length / 2 - 0.01, s * (b.base.F.B + 0.015), n.pose.yaw]); }
    b.grp.matrixWorldNeedsUpdate = true; }
  // the print: pack height, the layer being printed, the beads
  const n3 = S.nb.N3, b3 = W.bowlPose(3);
  SC3.pack.m.visible = SC3.pack.ln.visible = !!n3 && (n3.mode === "pack" || (n3.mode === "exit" && n3.f < 0.004)); if (SC3.pack.m.visible) setPack(SC3.pack, poseM(b3), n3.mode === "pack" ? n3.print : 1, W.PACK.Hh);
  beadLines(S);
  SC3.tpack.m.visible = SC3.tpack.ln.visible = S.t > T.ts0 && S.t < T.tsOut1; if (SC3.tpack.m.visible) { let m = poseM(b3); if (S.t > T.tsOut0) { const u = W.ease((S.t - T.tsOut0) / (T.tsOut1 - T.tsOut0)); m = poseM(b3).multiply(new THREE.Matrix4().makeTranslation(0.5 * u, 0, 0.06 * u)); } setPack(SC3.tpack, m, S.print.tail, W.TSPACK.Hh); }
  // cell 1: tray, traces, seal
  const b1 = poseM(W.bowlPose(1)).multiply(new THREE.Matrix4().makeTranslation(W.BX, 0, 0));
  SC3.tray.matrix.copy(b1); SC3.tray.matrixWorldNeedsUpdate = true; SC3.tray.visible = S.t < T.b_undock;
  silverLines(S, b1);
  SC3.seal.visible = S.t > T.c1_se0 && S.t < T.c1_cure1 + 60; if (SC3.seal.visible) { SC3.seal.matrix.copy(b1).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0105)).multiply(new THREE.Matrix4().makeScale(1, 1, clamp((S.t - T.c1_se0) / (T.c1_se1 - T.c1_se0), 0.02, 1))); SC3.seal.matrixWorldNeedsUpdate = true; }
  // parts
  for (const p of W.PARTS) OBJ.parts[p.id].visible = false;
  for (const q of S.parts) { const mesh = OBJ.parts[q.p.id]; mesh.visible = true; let m;
    if (q.seg.newarm || (q.seg.mat && !q.seg.carried && !q.seg.lin)) { m = poseM(q.frame); if (q.seg.mat) m.multiply(mat4(q.seg.mat)); if (q.seg.newarm) m = poseM(q.frame).multiply(mat4(newArmMat(S, q.seg.newarm))); }
    else if (q.seg.mat && q.seg.carried) { m = new THREE.Matrix4().makeTranslation(...q.w).multiply(mat4(q.seg.mat)); }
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
const FEEDTAIL = "B";      // the Feed camera looks into tail B: its feed lies on the side the cell cameras see
function feedState(o, k, S, now) {
  const F = o.feed, T = W.T, Fd = W.G.feed, pr = k === "E" || k === "B", printing = pr && ((S.t > T.hp0 && S.t < T.hp1) || (S.t > T.ts0 && S.t < T.ts1));
  // what one pouch still holds: filled once, drawn down by the head print and then by the tail shell print (whole_geom.json feed)
  let used = 0; if (pr) { used += Fd.head.per_component_mL * clamp((S.t - T.hp0) / (T.hp1 - T.hp0), 0, 1) + Fd.tail_shell.per_component_mL * clamp((S.t - T.ts0) / (T.ts1 - T.ts0), 0, 1); }
  const left = Fd.pouch.each_mL - used, frac = left / Fd.pouch.each_mL; o.feedInfo = { left, frac, printing, pr };
  for (const m of F.pouch) { const sz = 0.12 + 0.88 * frac; m.scale.z = sz; m.position.z = (PUMP[2] + 0.05) * (1 - sz); }      // a pouch that empties goes flat on its shelf
}
const _lp = new THREE.Vector3();
function beadLines(S) {
  const T = W.T; let i = 0;
  for (const k of ["E", "B"]) { const l = SC3.layerLines[i], bd = SC3.beads[i], hs = SC3.hoses[i]; i++; const a = W.ARMS[k], tl = S.tails[k], arr = l.geometry.attributes.position.array; let n = 0;
    const st = S.arms[k]; const cur = st && st.key && st.key.layer !== undefined && st.draw ? st.key.layer : -1;
    if (cur >= 0 && tl) { for (const kk of a.prog) { if (kk.t > S.t) break; if (kk.layer === cur && kk.draw && n < 398) { const w = W.toWorld(tl, kk.p); arr.set([w[0], w[1], w[2] + 0.001], 3 * n); n++; } } if (n) { arr.set(st.tipW, 3 * n); n++; } }
    l.geometry.setDrawRange(0, n); l.geometry.attributes.position.needsUpdate = true; l.visible = n > 1;
    // the last stretch of the bead as a round bead, 1.5 mm (the macro inset shows it at its size)
    if (n > 1) { const pts = [], n0 = Math.max(0, n - 48); for (let q = n0; q < n; q++) pts.push([arr[3 * q], arr[3 * q + 1], arr[3 * q + 2] - 0.00025]); bd.userData.set(pts); } else bd.visible = false;
    // the two hoses from the manifold in the tail to the mixer on the head, one for each component
    const mx = OBJ.tails[k].arm.mix; if (tl && st && mx && mx.g.visible && OBJ.tails[k].grp.visible) { const fk = st.fk, top = [st.tip[0], st.tip[1], st.tip[2] + mx.top], yawH = st.q[0];
      for (let h = 0; h < 2; h++) { const sg = h ? -1 : 1, off = W.rot(yawH, [0, sg * 0.004, 0]), P0 = OBJ.tails[k].feed.out[h], c = new THREE.CatmullRomCurve3([P0, [P0[0] + 0.05, sg * 0.05, 0.02], [fk.B ? fk.B[0] : -0.147, sg * 0.062, 0.03], [fk.S[0] - 0.01, fk.S[1] + sg * 0.012 - 0.03, fk.S[2] + 0.06], [fk.E[0], fk.E[1] + sg * 0.01, fk.E[2] + 0.035], [fk.W[0], fk.W[1] + sg * 0.008, fk.W[2] + 0.04], [top[0] + off[0], top[1] + off[1], top[2] + 0.02], [top[0] + off[0], top[1] + off[1], top[2] - 0.004]].map((p) => new THREE.Vector3(...W.toWorld(tl, p))), false, "centripetal");
        const pts = []; for (let j = 0; j <= 28; j++) { c.getPoint(j / 28, _lp); pts.push([_lp.x, _lp.y, _lp.z]); } hs[h].userData.set(pts); } } else { hs[0].visible = hs[1].visible = false; } }
}
function silverLines(S, b1) { const T = W.T; if (S.t < T.c1_tr0 || S.t > T.b_undock) { SC3.silver.visible = false; return; }
  const pts = [], tray = 0.0115; let prev = null; for (const kk of W.ARMS.A.prog) { if (kk.t > S.t) break; if (kk.draw === "silver") { const p = [kk.p[0] - W.G.forms.parent.a - W.BX, kk.p[1], tray + 0.0007]; if (prev) pts.push(...prev, ...p); prev = p; } else prev = kk.p && kk.draw === undefined ? null : prev; }
  const st = S.arms.A; if (st && st.draw === "silver" && prev) pts.push(...prev, st.tip[0] - W.G.forms.parent.a - W.BX, st.tip[1], tray + 0.0007);
  SC3.silver.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); SC3.silver.matrix.copy(b1); SC3.silver.matrixWorldNeedsUpdate = true; SC3.silver.visible = pts.length > 0; }

/* ------------------------------------------------------------------ cameras: every view is taken from outside the bodies and framed on what it shows */
let CAM = "overview", AUTO = true, CAMSNAP = true, CAMMOVE = false, camGoal = null, TEXTON = false;
const _f = { d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Vector3(), up: new THREE.Vector3(0, 0, 1) };
/* the camera stands in the direction dir from the points and as near as keeps them all inside the given share of the picture; shift moves the subject in the picture (in half pictures, to the right and up) */
function fitCam(dir, pts, o = {}) {
  const F = _f, cam = R3.camera, fov = o.fov ?? (tall() ? 40 : 30), tv = Math.tan(fov * D2R / 2), th = tv * cam.aspect, fw = o.fill ?? 0.8, fh = o.fillV ?? 0.78, sh = o.shift || [0, 0];
  F.d.set(...dir).normalize(); F.r.crossVectors(F.up, F.d).normalize(); F.u.crossVectors(F.d, F.r);
  F.c.set(0, 0, 0); for (const p of pts) { F.c.x += p[0] / pts.length; F.c.y += p[1] / pts.length; F.c.z += p[2] / pts.length; }
  let D = 1;
  for (let it = 0; it < 6; it++) { D = 0; for (const p of pts) { F.q.set(p[0], p[1], p[2]).sub(F.c); const a = F.q.dot(F.r), b = F.q.dot(F.u), z = F.q.dot(F.d); D = Math.max(D, z + Math.abs(a) / (th * fw), z + Math.abs(b) / (tv * fh)); }
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { F.q.set(p[0], p[1], p[2]).sub(F.c); const z = D - F.q.dot(F.d), a = F.q.dot(F.r) / z, b = F.q.dot(F.u) / z; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    F.c.addScaledVector(F.r, (x0 + x1) / 2 * D).addScaledVector(F.u, (y0 + y1) / 2 * D); }
  F.c.addScaledVector(F.r, -sh[0] * th * D).addScaledVector(F.u, -sh[1] * tv * D);
  return { p: [F.c.x + F.d.x * D, F.c.y + F.d.y * D, F.c.z + F.d.z * D], t: [F.c.x, F.c.y, F.c.z], fov };
}
const boxPts = (x0, x1, y0, y1, z0, z1) => { const P = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) P.push([x, y, z]); return P; };
const bodyPts = (p, hl, hw, zt = 0.36) => { const P = []; for (const a of [-hl, hl]) for (const b of [-hw, hw]) for (const z of [0, zt]) P.push(W.toWorld(p, [a, b, z])); return P; };
const cellPts = (id) => { const c = W.CELLS[id - 1].c; return boxPts(c[0] - 0.2, c[0] + 0.2, c[1] - 0.66, c[1] + 0.66, 0, 0.44); };
const tall = () => R3.camera.aspect < 1.1;
const FOLLOW = { x: 0.2, y: -0.98 };
const CAMS = {
  overview: () => { const S = STATE; let x0 = -1.1, x1 = 1.1, y0 = -1.2;      // the three cells and every body in the water at this moment, with margin
    if (S) { const P = [S.P, ...Object.values(S.tails), ...Object.values(S.nb).map((n) => n && n.mode !== "pack" && n.mode !== "exit" ? n.pose : null)]; for (const p of P) if (p) { x0 = Math.min(x0, p.x - 0.45); x1 = Math.max(x1, p.x + 0.45); y0 = Math.min(y0, p.y - 0.45); } } else { x0 = -1.8; x1 = 1.5; y0 = -2.2; }
    return fitCam(tall() ? [0.1, -0.55, 0.83] : [0.08, -0.88, 0.47], [...boxPts(-1.1, 1.1, -0.42, 1.03, 0, 0.5), ...boxPts(x0, x1, y0, -0.4, 0, 0.2)], { fill: 0.96, fillV: 0.93, fov: tall() ? 30 : 15 }); },
  c1: () => fitCam(tall() ? [0.5, -0.62, 0.6] : [0.78, -0.18, 0.6], cellPts(1), { fill: 0.98, fillV: 1.2 }),
  c2: () => fitCam(tall() ? [0.5, -0.62, 0.6] : [0.78, -0.18, 0.6], cellPts(2), { fill: 0.98, fillV: 1.2 }),
  c3: () => fitCam(tall() ? [0.5, -0.62, 0.6] : [0.78, -0.18, 0.6], cellPts(3), { fill: 0.98, fillV: 1.2 }),
  feed: () => { const tl = STATE && STATE.tails[FEEDTAIL] || W.dockPose(3, "back"), c = W.toWorld(tl, [-0.215, 0, 0]), pts = bodyPts({ x: c[0], y: c[1], z: 0, yaw: tl.yaw }, 0.235, 0.17, 0.36);
    pts.push(W.toWorld(tl, [0.22, 0.1, 0]), W.toWorld(tl, [0.22, -0.1, 0.3])); const side = W.rot(tl.yaw, [0.3, -1, 0]); return fitCam([side[0], side[1], tall() ? 0.9 : 0.55], pts, tall() ? { fill: 0.9, fillV: 0.6, shift: [0, 0.3] } : { fill: 0.86, fillV: 0.78, shift: [-0.1, 0.22] }); },
  birth: () => { const c = W.CELLS[2].c; return fitCam(tall() ? [0.8, -0.5, 0.5] : [1, -0.3, 0.42], boxPts(c[0] - 0.2, c[0] + 0.2, c[1] - 1.5, c[1] + 0.25, 0, 0.45), { fill: 0.92, fillV: 0.86 }); },
  follow: () => { const S = STATE, n = S && S.nb.N3 && S.nb.N3.mode === "free" ? S.nb.N3 : null, pts = [];
    if (!S) return fitCam([-0.3, 0.74, 0.6], boxPts(-0.6, 0.9, -2.0, -1.3, 0, 0.36));
    pts.push(...bodyPts(S.P, 0.42, 0.19, 0.39)); if (S.tails.P) pts.push(...bodyPts(S.tails.P, 0.02, 0.16, 0.33), W.toWorld(S.tails.P, [-0.45, 0.15, 0]), W.toWorld(S.tails.P, [-0.45, -0.15, 0.3]));
    if (n) pts.push(...bodyPts(n.pose, 0.42 * n.s, 0.19 * n.s, 0.39 * n.s)); if (S.t > W.T.ntDock - 900 && S.tails.N) pts.push(...bodyPts(S.tails.N, 0.02, 0.16, 0.33), W.toWorld(S.tails.N, [-0.45, 0, 0.2]));
    // the camera looks across the line from the parent to the newborn: the two lie side by side in the picture and neither hides the other
    let hx = FOLLOW.x, hy = FOLLOW.y; if (n) { const dx = n.pose.x - S.P.x, dy = n.pose.y - S.P.y, L = Math.hypot(dx, dy); if (L > 0.05) { hx = -dy / L; hy = dx / L; if (hx * FOLLOW.x + hy * FOLLOW.y < 0) { hx = -hx; hy = -hy; } } } FOLLOW.x = hx; FOLLOW.y = hy;
    const e = tall() ? 1.1 : 0.95; return fitCam([hx, hy, e], pts, { fill: 0.78, fillV: 0.7 }); },
  section: () => { const c = +activeCell()[1]; return fitCam([1, -0.02, 0.1], cellPts(c), { fill: 0.86, fillV: 0.7 }); },
};
function setCam(name, snap = false) { if (!CAMS[name]) return; CAM = name; camGoal = CAMS[name](); document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === name)); if (snap) CAMSNAP = true; CAMMOVE = true; setCut(); $("#vp").classList.toggle("ovlow", name === "overview"); }
function setCut() { CUT.bowl = { c1: "c1", c2: "c2", c3: "c3", section: activeCell(), birth: "c3", feed: STATE && STATE.t < W.T.b_undock ? "c1" : "c3" }[CAM] || null; CUT.tails = CAM === "feed" ? [FEEDTAIL] : []; }
function activeCell() { const T = W.T, t = STATE ? STATE.t : 0; return t < T.b_dock3 ? "c1" : (t > T.dr1 - 60 && t < T.as1 + 300) || (t > T.nextShell0 - 600 && t < T.ntOut) ? "c2" : "c3"; }
function setText(v) { TEXTON = v; $("#vp").classList.toggle("notext", !v); const b = $("#txtBtn"); b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); if (!v) for (const L of LABS) L.d.style.display = "none"; }
function setAuto(v) { AUTO = v; $("#autoCam").classList.toggle("on", v); $("#autoCam").setAttribute("aria-pressed", String(v)); }
function autoCam(S) { const T = W.T, t = S.t; let want = "overview";
  if (t < 200) want = "overview"; else if (t < T.c1_cure1 - 60) want = "c1"; else if (t < T.b_dock3 + 60) want = "overview";
  else if (t < T.pod_pressed - 220) want = "feed"; else if (t < T.pod_pressed + 200) want = "c3"; else if (t < T.hp1) want = "c3"; else if (t < T.bi0 - 1800) want = "overview";
  else if (t < T.free + 120) want = "birth"; else if (t < T.dr1 - 30 && T.dr1 - T.free > 900) want = "follow"; else if (t < T.as1 + 300 && t > T.dr1 - 600) want = "c2"; else if (t < T.nextShell0 - 600) want = "follow"; else if (t < T.ntOut) want = "c2"; else want = "follow";
  if (want !== CAM) setCam(want); }
const CAMV = { p: new THREE.Vector3(), t: new THREE.Vector3(), gp: new THREE.Vector3(), gt: new THREE.Vector3() };
function damp(cur, goal, vel, tau, dt) { for (const a of ["x", "y", "z"]) { const om = 2 / tau, x = om * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur[a] - goal[a], tmp = (vel[a] + om * ch) * dt; vel[a] = (vel[a] - om * tmp) * ex; cur[a] = goal[a] + (ch + tmp) * ex; } }
function stepCam(dt) { if (!camGoal) return; if (!(AUTO || CAMMOVE || CAMSNAP)) return; const c = R3.camera, tg = R3.controls.target, V = CAMV; camGoal = CAMS[CAM](); setCut();
  V.gt.set(...camGoal.t); V.gp.set(...camGoal.p); if (camGoal.fov && Math.abs(c.fov - camGoal.fov) > 0.01) { c.fov = CAMSNAP ? camGoal.fov : c.fov + (camGoal.fov - c.fov) * Math.min(1, dt * 3); c.updateProjectionMatrix(); }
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
  row("Left in a pouch, E and B", f0(fi.left ?? G.feed.pouch.each_mL) + ", " + f0(fb.left ?? G.feed.pouch.each_mL), "of " + G.feed.pouch.each_mL + " mL");
  const ds = G.feed.materials.DS30; row("Bead, flow", "1.5 mm, " + G.feed.Q_mL_min, "mL/min"); row("Feed pressure (DS30)", f2(ds.total_kPa / 100), "bar"); row("Pump, shaft", f1(G.feed.pump.rpm) + " rpm, " + G.feed.pump.torque_Nm, "N m"); row("Mixer residence", f0(G.feed.residence_s), "s");
  if (t > T.hp1 && t < T.cure1) row("Cure", hm(T.cure1 - t) + " left");
  const n3 = S.nb.N3;
  if (n3 && t >= T.bi0) { sec("newborn N3 (Feeler)"); row("Air", f0(n3.f * 100), "%"); row("Size", f0(n3.s * 100), "% of full"); row("Pleats, overlap", n3.s >= 1 ? "none: the skin is taut" : f0(growDepth(G.forms.Feeler, n3.s)) + " mm, " + G.growth2.np + " along and " + G.growth2.mp + " rings"); row("Stage", n3.f < G.growth2.f0 ? "rising from the pack" : n3.s < G.growth2.s_dock ? "growing, pleated" : "smooth: the ports are true");
    if (n3.mode === "exit") { row("Out of the mouth", f0(clamp(n3.adv / G.birth.adv_total, 0, 1) * 100), "%"); row("Push, estimated (friction 0.3)", G.birth.force.by_mu["0.3"].alone.toFixed(1), "N"); row("Payload of the arm", "4.91", "N"); }
    if (n3.mode === "free") { row("Episodes stored", f0((n3.f - 0.183) / 0.817 * 1000), "of 1000"); row("Help from drafting (Weihs 2004)", f0(n3.help * 100), "%"); row("Gap to the parent", n3.gap === null ? "away alone" : f0(n3.gap * 1000), n3.gap === null ? "" : "mm");
      row("Lesson", n3.lesson || lessonName(t)); row("Draft", f1((W.G.water_z - n3.pose.z + 0.0145 * n3.s) * 1000), "mm"); } }
  sec("water"); row("Depth", "95.5", "mm"); row("Parent body P", "stands on the floor, head " + G.tail.head_floor_load_N + " N, tail " + G.tail.floor_load_N + " N");
  sec("penetration test"); const pc = CHK && CHK.pen ? CHK.pen : null; row("Worst over the run", pc ? f1(pc.worst_mm) : "-", "mm"); row("Pair", pc ? esc(pc.pair) : "run check.mjs");
  $("#ro").innerHTML = rows.join("") + "</div>";
}
function growDepth(F, s) { const g = F.grow; let i = 1; while (i < g.s.length - 1 && g.s[i] < s) i++; return lerp(g.overlap_along_mm[i - 1], g.overlap_along_mm[i], clamp((s - g.s[i - 1]) / (g.s[i] - g.s[i - 1]), 0, 1)); }
function lessonName(t) { const L = W.T.lessons; if (!L) return "-"; for (const [k, v] of Object.entries(L)) if (t >= v[0] && t < v[1]) return { echelon: "holding the echelon", approachP: "the parent shows: approach a tail face", approachN: "the newborn repeats: approach", dockP: "the parent shows: dock", dockN: "the newborn lines up on the tail face; the ports are still pleated" }[k]; return t > L.dockN[1] ? "goes off alone, longer each time" : "-"; }
function renderOverlay(S) { const st = stageAt(TL.T), e = lastEvent(S.t); $("#ovStage").textContent = st.name; $("#ovStep").textContent = e ? e.text : st.text; $("#ovClock").innerHTML = hms(S.t) + " <span>real time</span>";
  $("#tlClock").textContent = hms(S.t) + " of " + hms(W.total);
  const cells = [["Cell 1", "c1"], ["Cell 2", "c2"], ["Cell 3", "c3"], ["Open water", "ow"]].map(([n, k]) => { const a = W.LANES[k].filter((s) => s.t0 <= S.t && S.t < s.t1).map((s) => s.label); return `<div><b>${n}</b> · ${esc(a.join("; ") || "idle")}</div>`; });
  $("#code").innerHTML = cells.join(""); }
/* five side views of the newborn at one scale: the same form, smaller and pleated, then larger and smooth */
function growthStrip(F) { const R = G.growth2, nx = F.nx, m = F.m, PO = F.PO, ages = [R.f0, 0.3, 0.5, 0.75, 1], W0 = 300, pad = 4, cell = (W0 - pad * 6) / 5, k = cell / F.outer_length, H0 = (F.outer_top + 0.0145) * k + 16; let out = "";
  ages.forEach((f, a) => { const s = W.nbScale(f), A = growAmp(F, s), x0 = pad + a * (cell + pad) + cell / 2, zb = H0 - 12, top = [], bot = [];
    for (let i = 0; i < nx; i++) { const uu = R.mp * Math.abs(i - (nx - 1) / 2) / (nx - 1) + 0.5, fr = uu - Math.floor(uu), rr = fr < 0.78 ? fr / 0.78 : (1 - fr) / 0.22, rip = A * R.st2 * 2 * (1 - rr * rr * (3 - 2 * rr)), t = (i * m + m - 1) * 3, b = i * m * 3; top.push([x0 + s * PO[t] * k, zb - (s * (PO[t + 2] + 0.0145) - rip) * k]); bot.push([x0 + s * PO[b] * k, zb - (s * (PO[b + 2] + 0.0145) + rip * 0.4) * k]); }
    out += `<path d="M${top.concat(bot.reverse()).map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")}Z" fill="none" stroke="#e8e8e4" stroke-width="1"/><text x="${x0}" y="${H0 - 1}" text-anchor="middle" font-size="8" fill="#8e8d87" font-family="monospace">${f0(f * 100)} %</text>`; });
  return `<svg viewBox="0 0 ${W0} ${H0.toFixed(0)}" width="100%" role="img" aria-label="The newborn at five ages, one scale" style="display:block;margin:2px 0 8px">${out}</svg>`; }
let TAB = "checks";
function renderProps() {
  const el = $("#props"); let h = "";
  if (TAB === "checks") { if (!CHK) h = '<p class="empty">checks.json did not load</p>'; else { for (const g of CHK.groups) { h += `<div class="ckh">${esc(g.name)}</div>`; for (const c of g.items) h += `<div class="ckrow"><span class="k ${c.k}">${esc({ ok: "ok", no: "no", open: "open", pre: "pres." }[c.k] || c.k)}</span><span>${esc(c.text)}</span></div>`; } } }
  else if (TAB === "parts") { h += '<div class="ckh">Every part: source and destination</div>'; const seen = new Set(); for (const p of W.PARTS) { const key = p.kind.replace(/\d+$/, ""); if (seen.has(key)) continue; seen.add(key); h += `<div class="ckrow"><span class="k pre">${p.elec ? (p.sealed ? "pod" : "elec") : "part"}</span><span>${esc(p.kind)}: from ${esc(p.src || "-")} to ${esc(p.dst || "-")}</span></div>`; } }
  else if (TAB === "feed") { const F = G.feed, d = F.materials.DS30, Pc = F.pouch, Pm = F.pump, Al = F.plunger_alternative, lay = f0(F.head.total_h * 60 / 18);
    h += '<div class="ckh">Feed of the silicone (Dragon Skin 30)</div>' + [["What a tail carries", "two soft pouches (A and B), one motor with two equal gear pump heads on one shaft, two hoses, one mixer at the tool"],
      ["Ratio", "1 to 1 by geometry: the two heads turn together and move the same volume per turn"],
      ["Pouch", Pc.each_mL + " mL each; one tail needs " + Pc.need_each_mL + " mL of each component for the head print and the tail shell print; margin " + f0((Pc.margin - 1) * 100) + " percent; " + Pc.kg_full + " kg of silicone in a full tail"],
      ["Refill", "none during the run: filled once, before the run"],
      ["Bead", "1.5 mm at 17 mm/s: " + F.Q_mL_min + " mL/min, " + Pm.each_mL_min + " mL/min of each component"],
      ["Pump", Pm.disp_mL_rev + " mL per turn and head: " + Pm.rpm + " rpm; shaft torque " + Pm.torque_Nm + " N m at " + Pm.dp_kPa + " kPa; a motor of " + Pm.motor_Nm + " N m drives the shaft direct, margin " + Pm.torque_margin + " times; " + Pm.power_mW + " mW into the silicone (displacement, efficiency " + Pm.efficiency + " and motor ASSUMED)"],
      ["Pressure, mixer", d.sections_kPa.mixer + " kPa (K = 6 times the empty tube, ASSUMED)"], ["Pressure, two hoses 4 mm, 0.5 m", d.sections_kPa.hose + " kPa (ASSUMED layout)"], ["Pressure, taper and 1 mm outlet", (d.sections_kPa.taper + d.sections_kPa.outlet).toFixed(1) + " kPa (outlet " + f0(d.outlet_share * 100) + " percent of the total)"], ["Total", d.total_kPa + " kPa"],
      ["Mixer", F.mixer], ["Residence in the mixer", F.residence_s + " s; a layer takes " + lay + " min; pot life " + F.pot_life_min + " min"],
      ["Pause", "a pause longer than the pot life costs one mixer (0.59 mL). The mixer is the one consumable: one per job, changed by hand between jobs (open)"],
      ["Head", F.head_kg + " kg: " + F.head.silicone_mL + " mL, " + F.head.total_h + " h with two arms"], ["Tail shell", F.tail_shell_kg + " kg: " + F.tail_shell.silicone_mL + " mL, " + F.tail_shell.total_h + " h"],
      ["Why no plunger", "two barrels of " + Al.for_both_jobs.bore_mm + " mm bore (piston " + Al.for_both_jobs.piston_area_mm2 + " mm2 each) under one plate need a stroke of " + Al.for_both_jobs.stroke_mm + " mm, and the rods need that length again: " + Al.for_both_jobs.overall_length_mm + " mm in a tail of 442 mm. Force on the plate " + Al.for_both_jobs.force_on_plate_N + " N; a 2 mm lead screw on the same motor gives " + Al.for_both_jobs.screw_force_direct_N + " N, so a reduction of " + Al.for_both_jobs.reduction + " to 1; plate travel " + Al.for_both_jobs.plate_travel_mm_h + " mm per hour. For the head print alone still " + Al.for_the_head_only.overall_length_mm + " mm. Thin barrels of " + Al.thin.bore_mm + " mm need " + Al.thin.force_on_plate_N + " N and " + Al.thin.overall_length_mm + " mm (screw efficiency 0.3 ASSUMED)"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
  else { const g = G.growth, R = G.growth2, F = G.forms.Feeler, X = R.exit, fa = F.float_ages;
    h += '<div class="ckh">Growth: a small pleated body unfolds</div>' + growthStrip(F) + [["Form", "at every age a complete body of the same form; the wall is one double wall throughout"],
      ["Scale", "s = " + R.s0 + " + " + f2(1 - R.s0) + " (air - " + R.f0 + ") / " + f2(1 - R.f0) + ": " + f0(R.s0 * 100) + " percent of full size at the mouth, full size at 100 percent air (prescribed)"],
      ["Pleats", "the printed skin keeps the same area (" + f2(F.area_m2) + " m2), so a body at " + f0(R.s0 * 100) + " percent stores " + R.area_ratio_at_start + " times the smooth area: " + R.np + " folds along the body and " + R.mp + " rings across, " + R.pleat_spacing_at_start_mm.join(" and ") + " mm apart, folded flat on the body with an overlap of " + R.pleat_overlap_at_start_mm.join(" and ") + " mm (computed from the girth and the length; a flat pleat stores twice its overlap). One sees a soft step of three layers of wall (drawn 9 and 7 mm, assumed). Open, wave like pleats would have to be " + R.open_wave_depth_mm + " mm deep for the same area: not a body. The pleats open as the body grows; at full size the skin is taut"],
      ["Through the opening", "inside, between the two arms, the small body is still gathered: " + X.length_in_mm + " mm long, " + X.width_in_mm + " mm wide, lying " + X.height_mm + " mm high. The opening in the lower lid is " + X.port_width_mm + " mm across (" + X.clear_a_side_in_mm + " mm clear on each side) and stays wider than the body over " + X.wide_length_mm + " mm of the length; lying low the body passes " + X.under_lid_mm + " mm under the upper lid on the whole way to the corner (computed from the forms; the body itself is prescribed). Standing (" + X.height_standing_mm + " mm) the body would not pass, and to lift a standing body over the lip takes about " + X.standing_estimate_N + " N (estimate), over the payload of 4.9 N. So the body slides up the floor arc, over the lip and out under the corner, comes to the full size of the start scale (" + X.length_mm + " x " + X.width_mm + " mm) on the way out, and each section stands only outside"],
      ["Forces", "estimated with a limp chain on the path (shape factor and friction assumed): the body weighs " + G.birth.force.weight_N + " N and floats where the gel is deep; before the lip up to " + G.birth.force.by_mu["0.3"].grounded_N.toFixed(1) + " N rest on the rising floor. The gel is topped up to 2 mm under the lip. Arm E alone until the bow is over the lip: " + G.birth.force.by_mu["0.3"].alone.toFixed(1) + " N at friction 0.3, " + G.birth.force.by_mu["0.5"].alone.toFixed(1) + " N at 0.5; then two arms, " + G.birth.force.by_mu["0.5"].shared_each.toFixed(1) + " N each at 0.5; payload 4.9 N. Not a bench result"],
      ["Afloat", fa.map((a) => f0(a.f * 100) + " percent air: lips " + f1(a.sill_over_water_mm) + " mm over the water, draft " + f1(a.draft_mm) + " mm").join("; ") + " (computed from the hull at each scale; the body floats as a boat from scale " + F.boat_from.s + ")"],
      ["Ports true", "from scale " + R.s_dock + ", " + f0(R.f_dock * 100) + " percent air: only then can the body dock (the earlier figure was 47 percent)"],
      ["Rule of the air", g.rule.principle], ["Episode", g.rule.episode], ["Time, away a third of each hour", "full size after " + g.time["with the parent, away alone a third of each hour"].closed + " min"],
      ["Help from drafting", "Weihs 2004, J. Biol. 3:8: up to 90 percent of the thrust for a coasting neonate in echelon, about 20 percent for a grown calf; taken as the schedule here, not computed for these bodies (open)"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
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

/* ------------------------------------------------------------------ the macro inset: a second small view of the work piece and the tool tips alone (layer 2), on a plain dark ground under one soft key, with a scale bar */
const INSET = { cam: new THREE.PerspectiveCamera(24, 1.4, 0.001, 6), bg: new THREE.Color(0x0d0d0e), roll: new THREE.Quaternion() };
INSET.cam.up.set(0, 0, 1); INSET.cam.layers.set(2);
function insetTarget(S) {
  const T = W.T, t = S.t, arm = (k) => S.arms[k] && S.tails[k] ? S.arms[k].tipW : null;
  if (CAM === "c1" && t < T.c1_se1 + 60) { const k = S.arms.B && (S.arms.B.press || (t > T.c1_cm0 && t < T.c1_cm1)) ? "B" : "A", big = t > T.c1_cm0 && t < T.c1_cm1; return { t: arm(k), w: big ? 0.09 : 0.034, bar: big ? 0.02 : 0.005, dim: [SC3.tray.material, ...W.PARTS.filter((p) => /polyimide/.test(p.kind)).map((p) => OBJ.parts[p.id].material)], text: t < T.c1_tr1 ? "nozzle writing a silver trace, 0.75 mm" : t < T.c1_so1 ? "socket pressed on the 1.27 mm lattice" : t < T.c1_ti1 ? "tile 4 mm, seated in the socket" : t < T.c1_cm1 ? "module pressed, the sheet held flat" : "silicone over the board: the pod" }; }
  if (CAM === "feed") { const tl = S.tails[FEEDTAIL], a = S.arms[FEEDTAIL], mx = OBJ.tails[FEEDTAIL].arm.mix; if (!tl || !a || !mx || !mx.g.visible) return null; const side = W.rot(tl.yaw + a.q[0], [0.12, -1, 0.1]);
    return { t: [a.tipW[0], a.tipW[1], a.tipW[2] + 0.043], w: 0.1, bar: 0.01, side, roll: 1, wide: 1, hide: [SC3.pack.m, SC3.tpack.m, SC3.pack.ln, SC3.tpack.ln, ...SC3.layerLines, ...SC3.beads], depth: 0.02, text: "mixer on the head, turned on one side: 16 elements fold the two components into one; outlet 1 mm, bead 1.5 mm" }; }
  if ((CAM === "c3" || CAM === "section") && ((t > T.hp0 && t < T.hp1) || (t > T.ts0 && t < T.ts1))) { const pod = t > T.pod_pressed - 200 && t < T.pod_pressed + 30; if (pod && arm("B")) { const a = arm("B"); return { t: [a[0], a[1], a[2] - 0.004], w: 0.19, bar: 0.05, dim: [SC3.pack.m.material], side: [0.5, -0.62, 0.5], text: "the pod pressed into the wet bed" }; }
    const k = S.arms.B && S.arms.B.draw ? "B" : "E"; const a = arm(k); return a ? { t: [a[0], a[1], a[2] + 0.006], w: 0.05, bar: 0.01, dim: [SC3.pack.m.material, SC3.tpack.m.material], side: [0.5, -0.62, 0.42], text: t > T.pod_pressed - 200 && t < T.pod_pressed + 30 ? "the pod pressed into the wet bed" : "1.5 mm bead laid on the layer below" } : null; }
  if (CAM === "c2" && t > T.as0 && t < T.as1) { const k = S.arms.C && S.arms.C.press ? "C" : "D"; return { t: arm(k), w: 0.2, bar: 0.05, text: "a piece closes between two cups" }; }
  return null;
}
function renderInset(S) {
  const el = $("#inset"), tg = insetTarget(S); if (!tg || !tg.t) { el.style.display = "none"; return; } el.style.display = ""; el.classList.toggle("wide", !!tg.wide);
  const r = R3.renderer, hr = R3.host.getBoundingClientRect(), er = el.getBoundingClientRect(), w = er.width - 2, h = er.height - 2, x = er.left - hr.left + 1, y = hr.bottom - er.bottom + 1;
  const c = INSET.cam; c.aspect = w / h; c.updateProjectionMatrix(); const dist = tg.w / (2 * Math.tan(12 * D2R) * c.aspect), dir = tg.side ? new THREE.Vector3(...tg.side) : new THREE.Vector3(0.55, -0.55, 0.62); dir.normalize();
  c.near = Math.max(0.002, dist - (tg.depth ?? tg.w * 1.6)); c.far = dist + (tg.depth ?? tg.w * 1.6); c.updateProjectionMatrix(); c.position.set(tg.t[0] + dir.x * dist, tg.t[1] + dir.y * dist, tg.t[2] + dir.z * dist); c.up.set(0, 0, 1); c.lookAt(tg.t[0], tg.t[1], tg.t[2]); if (tg.roll) c.rotateZ(Math.PI / 2);
  // one soft key from the upper left of the inset camera; the lamps of the room turned low
  const k = SC3.key; k.position.copy(c.position).addScaledVector(new THREE.Vector3(-0.6, 0.75, 0.3).applyQuaternion(c.quaternion), dist); k.target.position.set(tg.t[0], tg.t[1], tg.t[2]); k.target.updateMatrixWorld(); k.intensity = 2.6;
  const dimmed = (tg.dim || []).map((m) => { const c0 = m.color.clone(); m.color.multiplyScalar(0.3); return [m, c0]; }), hidden = (tg.hide || []).filter((o) => o.visible); hidden.forEach((o) => o.visible = false);
  const sc = R3.scene, keepBg = sc.background, lamp = LAMPS.map((l) => l.intensity), uli = CU.uLI.value, bnc = R3.bounce.intensity; LAMPS.forEach((l) => l.intensity *= 0.12); CU.uLI.value = uli * 0.12; R3.bounce.intensity = 0.5; sc.background = INSET.bg;
  const keep = [r.toneMapping, r.outputEncoding, r.toneMappingExposure]; r.setRenderTarget(null); r.setScissorTest(true); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.8; r.outputEncoding = THREE.sRGBEncoding; r.render(sc, c);
  r.toneMapping = keep[0]; r.outputEncoding = keep[1]; r.toneMappingExposure = keep[2]; r.setScissorTest(false); r.setViewport(0, 0, R3.host.clientWidth, R3.host.clientHeight);
  dimmed.forEach(([m, c0]) => m.color.copy(c0)); hidden.forEach((o) => o.visible = true); sc.background = keepBg; LAMPS.forEach((l, i) => l.intensity = lamp[i]); CU.uLI.value = uli; R3.bounce.intensity = bnc; k.intensity = 0;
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
  { const cp = R3.camera.position, dx = cp.x - n.pose.x, dy = cp.y - n.pose.y, L = Math.hypot(dx, dy) || 1; _v.set(n.pose.x + dx / L * 0.34, n.pose.y + dy / L * 0.34, 0).project(R3.camera); }      // on the floor in front of the newborn, clear of both bodies
  const w = R3.host.clientWidth, h = R3.host.clientHeight; if (_v.z > 1) { el.style.display = "none"; return; }
  el.textContent = lessonName(S.t) + (n.gap !== null && n.gap !== undefined ? " · gap " + f0(n.gap * 1000) + " mm" : "") + " · air " + f0(n.f * 100) + " %";
  el.style.display = ""; const half = el.offsetWidth / 2 + 6, ov = ovRect(); let x = clamp((_v.x + 1) / 2 * w, half, w - half), y = clamp((1 - _v.y) / 2 * h, 34, h - 6); if (ov.hit(x, y + 16, half, 16)) y = ov.y0 > 60 ? ov.y0 - 20 : ov.y1 + 4; el.style.left = x + "px"; el.style.top = y + "px";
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
  applyState(S, now); if (AUTO) autoCam(S); const snapL = CAMSNAP; stepCam(dt); stepLamps(S, dt, snapL || dtOverride !== undefined);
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
}
window.BNM = { go(k, f = 0.5) { const s = TL.stages.find((x) => x.k === k); if (s) { TL.T = s.d0 + (s.d1 - s.d0) * f; TL.playing = false; $("#play").textContent = "Play"; } }, at(hours) { TL.T = r2d(hours * 3600); TL.playing = false; $("#play").textContent = "Play"; },
  stages: () => TL.stages.map((s) => s.k), state: () => STATE, setAuto, setText, setCam, settle: () => { CAMSNAP = true; }, quality: () => CINE.q,
  step(n = 1, dt = 0.05) { STEPPED = true; for (let i = 0; i < n; i++) tick(dt); }, total: () => W.total };
(async function main() {
  try { initThree(); await loadAll(); buildTime(); buildScene(); wireUI(); renderTrack(); renderProps(); setCam("overview", true); setText(false); if (/[?&]step=1/.test(location.search)) { STEPPED = true; tick(0); } else requestAnimationFrame(frame); }
  catch (e) { console.error(e); $("#ovStage").textContent = "The simulator did not start"; $("#ovStep").textContent = String(e.message || e); }
})();

