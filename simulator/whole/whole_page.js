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
  const T = W.T, base = 3400;
  const win = [[0, T.c1_cm1 + 10, 11], [T.c1_cm1 + 10, T.c1_se1 + 20, 40], [T.c1_se1 + 20, T.c1_cure1 - 20, 1900], [T.c1_cure1 - 20, T.pod_up, 7], [T.pod_up, T.b1, 170], [T.b1, T.b2, 34], [T.b2, T.pod_pressed + 30, 8], [T.pod_pressed + 30, T.lp0, 55], [T.lp0, T.lp1, 1500], [T.lp1, T.hp1, 2400],
    [T.cure0, T.cure1 - 60, 9000], [T.cure1 - 60, T.air0, 14], [T.air0, T.s1a, 12], [T.s1a, T.pushEnd, 17], [T.pushEnd, T.free + 30, 9], [T.free + 30, T.free + 500, 34], [T.free + 500, T.rest + 60, 40], [T.rest + 60, T.b5, 300], [T.b5, T.b6, 34], [T.b6, T.pod2_pressed + 40, 8], [T.pod2_pressed + 40, T.b8, 50], [T.b8, T.tp1, 1500], [T.tp1, T.d_air0 - 60, 6500], [T.lc1 - 60, T.dr1 + 20, 95], [T.dr1 + 20, T.as1 + 12, 8],
    [T.d_air0 - 60, T.d_air0, 14], [T.d_air0, T.d_s1a, 9], [T.d_s1a, T.d_pushEnd, 8], [T.d_pushEnd, T.d_free + 30, 6], [T.d_free + 30, T.d_free + 260, 40], [T.d_free + 260, T.d_sink - 30, 1400], [T.d_sink - 30, T.feed0, 40], [T.feed0, T.feed1, 200], [T.feed1, T.fl0 + 150, 40], [T.fl0 + 150, T.fl1, 170], [T.fl1, T.dm1, 50], [T.dm1, T.cl1 + 12, 6], [T.cl1 + 12, T.dl0, 60], [T.dl0, T.nd1 + 40, 34], [T.nd1 + 40, T.lap1 + 20, 70], [T.lap1 + 20, T.end, 38]];
  const edges = [...new Set([0, W.total, ...win.flatMap((w) => [w[0], w[1]])])].filter((x) => x >= 0 && x <= W.total).sort((a, b) => a - b);
  TL.knots = [[0, 0]]; let d = 0;
  for (let i = 1; i < edges.length; i++) { const a = edges[i - 1], b = edges[i], mid = (a + b) / 2; let r = base; for (const w of win) if (mid >= w[0] && mid < w[1]) r = Math.min(r, w[2]); d += (b - a) / r; TL.knots.push([d, b]); }
  TL.total = d;
  const st = [["circuit", "Circuit", 0, T.c1_se1 + 60, "The first pair, one head and two tails: the two arms make the circuit of the newborn on the bench"],
    ["print", "Print", T.c1_se1 + 60, T.c1_cure1 - 20, "The sealed circuit cures. Then the second pair begins: tail C alone prints the next head, in its folded form, under the surface of the gel"],
    ["pod", "Pod", T.c1_cure1 - 20, T.lp0, "Tail B carries the sealed circuit over and lays it into the wall that is being printed"],
    ["arm", "Arm parts", T.lp0, T.hp1, "The first pair prints a new arm in epoxy, in two pieces, while tail C finishes the head"],
    ["cure", "Cure", T.hp1, T.bi0 - 60, "The head cures for 16 hours in the gel, the arm parts for 24"],
    ["birth", "Birth", T.bi0 - 60, T.free, "Air goes into the double wall, little by little: the newborn rises and floats, the bow shows first; a soft push at the rear, and the curved side of the bowl leads it out. The front opening opens"],
    ["growing", "Growing up", T.free, T.tp0, "The parent body swims one lap with the newborn alongside; the own small pump fills the wall, and from the bow to the stern the folds open to full size"],
    ["tail", "Tail print", T.tp0, T.tp1, "Tail C prints the shell of the new tail in the same gel, folded; tail B brings the pod and lays it into the wall"],
    ["cure2", "Cure", T.tp1, T.dr1 + 20, "The tail cures for 16 hours; the parts of the arm finish their 24"],
    ["assembly", "New arm", T.dr1 + 20, T.as1 + 12, "The two arms of the first pair put the new arm together: three equal motors, one linkage"],
    ["cure3", "Cure", T.as1 + 12, T.d_air0 - 60, "The new arm stands and waits; the tail cures; the new head is full grown"],
    ["birth2", "Tail birth", T.d_air0 - 60, T.d_free, "The tail leaves the head the same way: flat over the lip, opening only outside"],
    ["grow2", "Tail grows", T.d_free, T.d_sink, "The new tail fills with the own small pump"],
    ["meal", "First meal", T.d_sink, T.fl0, "The new tail docks at the head of tail C and takes in silicone for one head: raw silicone is the only thing that comes from outside"],
    ["movein", "Arm moves in", T.fl0, T.dl0, "The floor of the first head rises, the new tail docks, and the new arm pushes itself backward into the tail"],
    ["next", "New robot", T.dl0, T.lap0, "The new tail docks to the new head: a complete robot"],
    ["swim", "First lap", T.lap0, T.end, "The new robot swims one lap round the parent pair, rests, and lays the first line of the next head"]];
  TL.stages = st.map(([k, name, r0, r1, text], i) => ({ k, name, r0, r1, d0: r2d(r0), d1: r2d(r1), text, i }));
}
function d2r(d) { const K = TL.knots; if (d <= 0) return 0; for (let i = 1; i < K.length; i++) if (d <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (d - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
function r2d(r) { const K = TL.knots; if (r <= 0) return 0; for (let i = 1; i < K.length; i++) if (r <= K[i][1]) return lerp(K[i - 1][0], K[i][0], (r - K[i - 1][1]) / (K[i][1] - K[i - 1][1])); return TL.total; }

/* ------------------------------------------------------------------ the skins of this page: one clear material for every head, one milky material for every tail */
/* the skin of a body: clear, or frosted (round 26). Frosted silicone scatters what passes: a part that touches the wall is seen with an edge, a part farther behind is only a soft light, so one knows that something happens inside and not what.
   The scene without the near skins is drawn first; its picture and the distance of every pixel go to one small texture with all its smaller copies; the near skin then reads that picture with a blur that grows with the gap between the wall and what lies behind the wall */
const FROST = { on: false, shells: [], arms: [], u: { tFrost: { value: null }, uFrost: { value: 0 }, uFInv: { value: new THREE.Vector2(1, 1) }, uFPx: { value: new THREE.Vector2(1, 1) }, uFFoc: { value: 800 }, uFSig: { value: 0.27 } } };
const FROST_GLSL = `
uniform sampler2D tFrost; uniform float uFrost; uniform vec2 uFInv; uniform vec2 uFPx; uniform float uFFoc; uniform float uFSig; uniform float uSide;
float fIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec4 frosted(vec3 milk, vec3 spec, vec3 rim, float ndv, float dS) {
  float fr = pow(1.0 - ndv, 3.0);
  if (uFrost > 1.5) { float a = 0.72; return vec4(milk * a + spec * 0.3 + rim, a); }                       /* the picture in the water: milk only */
  if (uSide > 0.5) { float a = 0.26 + 0.35 * fr; return vec4(milk * a * 0.36, a); }                          /* the far wall, seen from inside: a dim milky ground */
  vec2 uv = gl_FragCoord.xy * uFInv; float dI = 0.5 * texture2DLodEXT(tFrost, uv, 2.0).a + 0.5 * texture2DLodEXT(tFrost, uv, 4.0).a;
  float gap = clamp(dI - dS, 0.0, 0.32); float rad = 1.2 + gap * uFSig * uFFoc / max(dS, 0.05); float lod = max(log2(rad) - 1.4, 0.0);
  float an = 6.2832 * fIgn(gl_FragCoord.xy); vec3 acc = vec3(0.0); float wt = 0.0;
  for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + 0.5) / 14.0); float a = an + float(i) * 2.39996; float w = exp(-1.6 * r * r); acc += w * min(texture2DLodEXT(tFrost, uv + vec2(cos(a), sin(a)) * r * rad * uFPx, lod).rgb, vec3(3.0)); wt += w; }
  acc /= wt; float T = 0.86 * (1.0 - 0.55 * fr);
  return vec4(acc * T * 0.8 + milk * (0.11 + 0.46 * fr) + spec * 0.6 + rim, 1.0);
}
`;
const SKIN_GLSL = FROST_GLSL + `uniform float uA0; uniform float uA1; uniform float uQ; uniform float uWr; uniform float uMilk; uniform float uBack; uniform float uFold; varying vec2 vQuv; varying float vLimp; varying float vCv;
/* the seams of the double wall: lines from corner to corner, 32 at the middle; toward the corners every second one ends, so no channel gets narrower than the bead can print. Three creases cross them: the folds of the pack. 0 on a seam */
float quiltS(float v, float p) { return sin(3.14159 * fract(v / p)); }
float quiltH(vec2 u) { float k = sqrt(max(1.0 - pow(min(abs(u.x) / 0.4697, 1.0), 2.3), 0.0004)); float p = QP; float L = clamp(log2(0.021 / (p * k)), 0.0, 1.999); float n = floor(L); float a = p * exp2(n);
  float h = mix(quiltS(u.y, a), quiltS(u.y, 2.0 * a), smoothstep(0.55, 1.0, L - n)); vec4 dr = abs(vec4(-u.x) - QR); float d = min(min(dr.x, dr.w), min(dr.y, dr.z)); return h * mix(0.35, 1.0, smoothstep(0.0, 0.006, d)); }
float hbone(vec2 p) { float z = abs(fract(p.x / 0.13) - 0.5) * 2.0; float w = fract(p.y / 0.04306 + 0.55 * z); return 1.0 - abs(2.0 * w - 1.0); }      /* the herringbone fold of the printed skin: 32 waves round the body, on the seams of the wall */
float hbFade() { return 1.0 - smoothstep(0.25, 0.7, fwidth(vQuv.y) / 0.0215); }
float quiltFade() { return 1.0 - smoothstep(0.18, 0.55, fwidth(vQuv.y) / 0.03); }
`;
function skinMat(a0, a1, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.hex ?? 0xe6ecee).convertSRGBToLinear(), roughness: o.rough ?? 0.13, metalness: 0, transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  if (o.clip) m.clippingPlanes = o.clip;
  const U = { uA0: { value: a0 }, uA1: { value: a1 }, uQ: { value: o.quilt ?? 0 }, uWr: { value: 0 }, uMilk: { value: o.milk ?? 0 }, uBack: { value: o.back ?? 1 }, uFold: { value: 0 }, uSide: { value: 0 } }; m.userData.U = U;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, FROST.u);
    addWater(sh, { line: o.line ?? 1.0, sub: 0.5, sss: o.sss ?? 0.3, sssi: 0.0, grain: 0, pre: `{ vec3 Vn = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normal, Vn)), 2.6);
      vec3 nW = inverseTransformDirection(normal, viewMatrix); vec3 vW = inverseTransformDirection(Vn, viewMatrix); vec3 Rw = reflect(-vW, nW);
      float box = smoothstep(0.6, 0.97, Rw.z);                                     /* a soft box overhead, seen in the skin */
      float litS = spotK(vWPw) * uLI; float seam = uQ * quiltFade() * (1.0 - smoothstep(0.0, 0.16, quiltH(vQuv))) + uWr * 0.55 * hbFade() * (1.0 - smoothstep(0.0, 0.18, 1.0 - hbone(vQuv)));
      float aG = clamp(uA0 * 0.55 + uA1 * 0.75 * fr + 0.07 * seam, 0.0, 1.0); float aM = clamp(uA0 + uA1 * fr, 0.0, 1.0); float aS = mix(aG, aM, uMilk);
      float lm = 0.9 * vLimp; float aL = clamp(0.5 + 0.42 * fr, 0.0, 1.0);                      /* a wall without air: two skins lie on each other and scatter, milky; filled, it is clear */
      vec3 bodyS = totalDiffuse * mix(mix(0.04 + 0.4 * aS, aS, uMilk), aL, lm); aS = mix(aS, aL, lm);
      vec3 rimS = vec3(0.92, 0.96, 1.0) * litS * (0.021 * fr + 0.027 * box * (0.12 + 0.88 * fr) * (1.0 - 0.45 * uMilk) + 0.005 * seam);
      float kb = gl_FrontFacing ? 1.0 : uBack;                                     /* the far side of the same shell, seen through the near side: fainter, so one body reads as one shell */
      gl_FragColor = vec4(bodyS + totalSpecular + rimS, aS) * kb;
      if (uFold > 0.0 && uFrost < 0.5) { float va = max(vCv, 0.0), ri = max(-vCv, 0.0); float aF = clamp(0.08 + 0.22 * vLimp + 0.45 * fr + 0.05 * va, 0.0, 0.92) * kb; vec3 cF = totalDiffuse * (0.30 + 0.38 * vLimp) * (1.0 - 0.12 * va) + totalSpecular * 0.7 + rimS * 1.3; gl_FragColor = mix(gl_FragColor, vec4(cF * mix(0.55, 1.0, vLimp) * kb, aF), uFold); }     /* clear skin in folds: where it lies folded on itself it is milky, the ridges take the light */
      if (uFrost > 0.5) { gl_FragColor = frosted(totalDiffuse, totalSpecular, vec3(0.92, 0.96, 1.0) * litS * 0.02 * fr, abs(dot(normal, Vn)), length(vViewPosition));
        if (uFold > 0.0 && uFrost < 1.5 && uSide < 0.5) { float va = max(vCv, 0.0), ri = max(-vCv, 0.0), L = uFold * smoothstep(0.0, 0.5, vLimp);      /* frosted silicone in folds: many skins one behind the other scatter more, so the body turns white and hides what is inside; as it unfolds it lets the light through again */
          vec3 mk = totalDiffuse * (0.30 + 0.24 * fr) + totalSpecular * 0.25; float ao = 1.0; gl_FragColor.rgb = mix(gl_FragColor.rgb, mk * ao + gl_FragColor.rgb * 0.45, 0.6 * L); } } }\n` });
    sh.vertexShader = "attribute float aLimp; attribute float aCv; varying vec2 vQuv; varying float vLimp; varying float vCv;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvQuv = uv; vLimp = aLimp; vCv = aCv;");
    sh.fragmentShader = "#define QP " + (G.growth2.half_girth / 16).toFixed(5) + "\n#define QR vec4(" + [...G.growth2.rings, 9, 9].slice(0, 4).map((r) => (r * 0.4697).toFixed(4)).join(",") + ")\n" + SKIN_GLSL + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    { float hq = 0.0; float kq = 0.0;
      float fk = uFrost > 0.5 ? 0.55 : 1.0; if (uQ > 0.0) { hq += quiltH(vQuv) * 0.0011 * uQ * fk * quiltFade() * (1.0 - 0.6 * vLimp); }
      if (uWr > 0.0) { hq += hbone(vQuv) * 0.0046 * uWr * fk * hbFade(); }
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
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; nrm[3 * d] = x; nrm[3 * d + 1] = y; nrm[3 * d + 2] = z; }
    let sg = 0; for (let d = 0; d < N; d++) sg += nrm[3 * d] * (outer[3 * d] - cx) + nrm[3 * d + 1] * (outer[3 * d + 1] - cy) + nrm[3 * d + 2] * (outer[3 * d + 2] - cz); if (sg < 0) for (let k = 0; k < 3 * N; k++) nrm[k] = -nrm[k]; }      // one sign for the whole skin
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
  FROST.shells.push({ near: o, far: i });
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
  const lipI = end > 0 ? i0 : i1, tipI = end > 0 ? Math.min(nx - 1, i1) : Math.max(0, i0), pL = pt(lipI, 0); if (end < 0) { a.reverse(); b.reverse(); } const pT = a[a.length - 1].clone().add(b[b.length - 1]).multiplyScalar(0.5);
  return half > 0 ? [pL, ...a, pT] : half < 0 ? [pL, ...b, pT] : [pL, ...a, pT, ...b.slice().reverse()]; }
function lipTube(base, O, end, mat, half = 0) { let raw = lipLoop(base, O, end, half); for (let q = 0; q < 5; q++) raw = raw.map((p, i) => { const c = !half, A = raw[c ? (i + raw.length - 1) % raw.length : Math.max(0, i - 1)], B = raw[c ? (i + 1) % raw.length : Math.min(raw.length - 1, i + 1)]; return !half || (i > 0 && i < raw.length - 1) ? p.clone().multiplyScalar(2).add(A).add(B).multiplyScalar(0.25) : p; });      // the corners of the edge are rounded
  const pts = raw.filter((p, i) => i === 0 || p.distanceTo(raw[i - 1]) > 0.002); if (!half && pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.002) pts.pop(); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !half, "catmullrom", 0.5), pts.length * 3, 0.0014, 6, !half), mat); m.renderOrder = 7.35; return m; }
function bowlMats() { return { outerM: skinMat(0.11, 0.7, { quilt: 1, back: 0.4, line: 0 }), innerM: skinMat(0.0, 0.16, { quilt: 0, line: 0, back: 0.5 }), bandM: skinMat(0.1, 0.5, { line: 0 }), cutM: clayMat(0xeef1f2, { opacity: 0.82, side: THREE.DoubleSide, sub: 0.3, rough: 0.35, line: 0 }) }; }      // the wall on its edge at a port: clear like the skin; on a cut: white, the solid of a section drawing
/* a bowl of a cell or of the parent body. cutSide: +1 or -1 takes away that side (local y) and the roof over it for a camera that looks into the cell; the floor stays */
function makeBowl(form, cutSide = 0) {
  const base = bowlBase(form), grp = new THREE.Group(); grp.matrixAutoUpdate = false; const mats = bowlMats();
  const hole = holeOf(base), full = skinSet(base, base.outer, base.inner, (i, j) => !hole.is(i, j), mats, false); grp.add(full.g);
  const rimM = clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0 }); const lips = { front: [lipTube(base, base.outer, 1, rimM)], back: [lipTube(base, base.outer, -1, rimM)] }; full.g.add(lips.front[0], lips.back[0]);
  let cut = null;
  if (cutSide) { const { nv, m, jl } = base;      // the near side goes, up from the top of the trough; the trough (the floor, the humps, the fairing under them) stays whole
    const keep = (i, j) => { if (hole.is(i, j)) return false; const near = cutSide > 0 ? j < m - 1 : j >= m - 1; if (!near) return true; const jj = j < m ? j : nv - j, j2 = (j + 1) < m ? j + 1 : nv - (j + 1); return Math.max(jj, j2) <= jl - 8; };
    cut = skinSet(base, base.outer, base.inner, keep, mats, true); cut.g.visible = false; grp.add(cut.g);
    lips.front.push(lipTube(base, base.outer, 1, rimM, -cutSide)); lips.back.push(lipTube(base, base.outer, -1, rimM, -cutSide)); cut.g.add(lips.front[1], lips.back[1]); }
  R3.scene.add(grp); const b = { grp, base, full, cut, mats, isCut: false, lips };
  b.setCut = (v) => { v = !!v && !!cut; if (v === b.isCut) return; b.isCut = v; full.g.visible = !v; cut.g.visible = v; };
  return b;
}
/* growth (whole_geom.json growth2, the same formula as gen_geom.py): a newborn is a complete small body of its form at scale s(air); the printed skin, whose area never changes, is stored in pleats:
   folds along the body and rings across it, set inward along the normal; the depth for each scale is solved in gen_geom.py from the constant area. Both skins move together: one wall at every age.
   ex (in the bowl and through the mouth): the body lies along the path of the keel; Sx, Sy scale the plan, hOf(x) gives the height factor of a section at bowl x (low inside, standing where the roof of the port allows) */
function growAmp(F, s) { const g = F.grow; if (s >= 1) return 0; let i = 1; while (i < g.s.length - 1 && g.s[i] < s) i++; return lerp(g.A[i - 1], g.A[i], clamp((s - g.s[i - 1]) / (g.s[i] - g.s[i - 1]), 0, 1)); }
/* the three creases across the body, where the strip was folded: a flat pleat at each, a tenth of the length wide */
function ringFold(x) { const R = G.growth2.rings; let d = 9; for (const r of R) d = Math.min(d, Math.abs(x - r)); const u = clamp(1 - d / 0.17, 0, 1); return G.growth2.st2 * u * u * (3 - 2 * u); }
function morph(base, f, out, ex) {
  const F = base.F, GR = G.growth2, { nx, nv, N, nrm } = base, s = W.nbScale(f), A = 0, Lh = F.outer_length / 2, stp = (u) => { u -= Math.floor(u); const r = u < 0.78 ? u / 0.78 : (1 - u) / 0.22; return r * r * (3 - 2 * r); };      // a flat pleat: the skin rises slowly to the fold and drops over the edge
  for (let d = 0; d < N; d++) { const i = (d / nv) | 0, j = d - i * nv, jm = j < nv / 2 ? j : nv - j, dd = A * (GR.st1 * (1 - stp(GR.np * Math.abs(base.uv[2 * d + 1]) / (2 * GR.half_girth) + 0.5)) + ringFold(base.uv[2 * d] / 0.4697)), nxx = nrm[3 * d], ny = nrm[3 * d + 1], nz = nrm[3 * d + 2]; out.l[d] = Math.min(1, dd / 0.016) * 0.5;
    for (let q = 0; q < 2; q++) { const src = q ? base.outer : base.inner, dst = q ? out.o : out.i, k = 3 * d, x = src[k], y = src[k + 1], z = src[k + 2];
      if (!ex) { dst[k] = s * x - nxx * dd; dst[k + 1] = s * y - ny * dd; dst[k + 2] = s * z - nz * dd; continue; }
      } }
}
/* ------------------------------------------------------------------ the newborn as a folded sheet (branch workdata, bnm/whole/fold/open): the computed frames, from the gel to the full grown form.
   An open tube: 71 stations from the rim of the rear opening to the rim of the front opening, 96 points round. The page draws twice as many of each (a smooth curve through the points), both skins of the wall,
   and a round lip that joins the two skins at each opening. The air is in the wall only; the room inside is open at both ends */
let FOLD = null;
const SOFT = +((/[?&]soft=([\d.]+)/.exec(location.search) || [0, 0.64])[1]);
async function unpackFold(J, buf) {
  const raw = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), N = raw.length / 2, NF = J.frames + J.grown, n = J.n, A = new Float32Array(3 * n * NF), acc = new Int32Array(3 * n), v = new Int16Array(1), b = new Uint8Array(v.buffer), UV = new Float32Array(2 * n); let k = 0;
  for (let f = 0; f < NF; f++) for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++, k++) { b[0] = raw[k]; b[1] = raw[N + k]; const a = 3 * i + c; acc[a] += v[0]; A[3 * (f * n + i) + c] = acc[a] * J.q; }
  for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++, k++) { b[0] = raw[k]; b[1] = raw[N + k]; UV[2 * i + c] = v[0] * J.quv; }      // the place of each point on the quilt of the full form
  return { J, A, UV, H: Float32Array.from(J.H, (x) => x * J.hq), n, nu: J.nu, nv: J.nv };
}
const RC = 6, FNU = () => 2 * FOLD.nu - 1, FNV = () => 2 * FOLD.nv, FCOL = () => FNV() + 2;      // RC: steps of the round lip; one column more at the crown, where the two halves of the quilt meet
const colV = (c) => { const NV = FNV(); return (c <= NV / 2 ? c : c - 1) % NV; };
/* the grid of a skin. lips: the outer skin goes on round both openings to the edge of the inner skin */
function foldGeo(lips) {
  const NU = FNU(), NV = FNV(), n1 = FCOL(), R0 = lips ? RC : 0, nr = NU + 2 * R0, n = nr * n1, g = new THREE.BufferGeometry(), ix = [], uv = new Float32Array(2 * n), { nu, nv, UV } = FOLD;
  for (const [k, w] of [["position", 3], ["normal", 3], ["aLimp", 1], ["aCv", 1]]) { const a = new THREE.BufferAttribute(new Float32Array(w * n), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  const pt = (u, v, c, neg) => { let q = UV[2 * (u * nv + (v % nv)) + c]; if (c && v % nv === nv / 2) q = neg ? -Math.abs(q) : Math.abs(q); return q; };
  for (let r = 0; r < nr; r++) for (let c = 0; c < n1; c++) { const u = clamp(r - R0, 0, NU - 1), v = colV(c), neg = c > NV / 2, u0 = u >> 1, u1 = Math.min(nu - 1, u0 + (u & 1)), v0 = v >> 1, v1 = v0 + (v & 1); for (let k = 0; k < 2; k++) uv[2 * (r * n1 + c) + k] = 0.25 * (pt(u0, v0, k, neg) + pt(u1, v0, k, neg) + pt(u0, v1, k, neg) + pt(u1, v1, k, neg)); }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < n1 - 1; c++) { if (c === NV / 2) continue; const a = r * n1 + c, b = a + 1, d = a + n1, e = d + 1; if (Math.floor(clamp(r - R0, 0, NU - 2) / 5) % 2 === 0) ix.push(a, d, b, b, d, e); else ix.push(a, d, e, a, e, b); }
  g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.3, 0, 0.2), 1.6); return g;
}
/* the fine line on the rim of an opening */
function rimGeo() { const NV = FNV(), K = 6, g = new THREE.BufferGeometry(), ix = []; for (const k of ["position", "normal"]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * NV * K), 3)); for (let v = 0; v < NV; v++) for (let k = 0; k < K; k++) { const a = v * K + k, b = v * K + (k + 1) % K, c = ((v + 1) % NV) * K + k, d = ((v + 1) % NV) * K + (k + 1) % K; ix.push(a, b, c, b, d, c); } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.3, 0, 0.2), 1.6); return g; }
/* one state of the sheet: frames fa and fb mixed, the finer grid, the normal, both skins (half the thickness comes with the frames), the lips; z0 is taken off; flat: the lip is a flat band again when the form is full grown */
function foldState(b, fa, fb, w, z0, flat = 0) {
  const { A, H: HH, n, nu, nv } = FOLD, NU = FNU(), NV = FNV(), n1 = FCOL(), M0 = b.fM || (b.fM = new Float32Array(3 * NU * NV)), Hs = b.fH || (b.fH = new Float32Array(NU)), a0 = 3 * n * fa, b0 = 3 * n * fb, C = (v) => (v + nv) % nv;
  for (let u = 0; u < nu; u++) { Hs[2 * u] = HH[fa * nu + u] * (1 - w) + HH[fb * nu + u] * w; for (let v = 0; v < nv; v++) { const s = 3 * (u * nv + v), d = 3 * (2 * u * NV + 2 * v); for (let c = 0; c < 3; c++) M0[d + c] = A[a0 + s + c] * (1 - w) + A[b0 + s + c] * w; } }
  for (let u = 1; u < NU; u += 2) Hs[u] = 0.5 * (Hs[u - 1] + Hs[u + 1]);
  for (let u = 0; u < nu; u++) { const r = 2 * u * NV; for (let v = 0; v < nv; v++) { const d = 3 * (r + 2 * v + 1), p0 = 3 * (r + 2 * C(v - 1)), p1 = 3 * (r + 2 * v), p2 = 3 * (r + 2 * C(v + 1)), p3 = 3 * (r + 2 * C(v + 2)); for (let c = 0; c < 3; c++) M0[d + c] = 0.5625 * (M0[p1 + c] + M0[p2 + c]) - 0.0625 * (M0[p0 + c] + M0[p3 + c]); } }
  for (let u = 0; u < nu - 1; u++) { const r1 = 2 * u * NV, r2 = 2 * (u + 1) * NV, o = (2 * u + 1) * NV, in0 = u > 0, in1 = u < nu - 2, r0 = in0 ? r1 - 2 * NV : r1, r3 = in1 ? r2 + 2 * NV : r2; for (let k = 0; k < 3 * NV; k++) { const p1 = M0[3 * r1 + k], p2 = M0[3 * r2 + k], p0 = in0 ? M0[3 * r0 + k] : 2 * p1 - p2, p3 = in1 ? M0[3 * r3 + k] : 2 * p2 - p1; M0[3 * o + k] = 0.5625 * (p1 + p2) - 0.0625 * (p0 + p3); } }
  const go = b.fo.geometry, gi = b.fi.geometry, PO = go.attributes.position.array, PI = gi.attributes.position.array, NO = go.attributes.normal.array, NI = gi.attributes.normal.array, LO = go.attributes.aLimp.array, CO = go.attributes.aCv.array, LI = gi.attributes.aLimp.array, CI = gi.attributes.aCv.array, sg = FOLD.sign, m = NU * NV;
  const N0 = b.fN0 || (b.fN0 = new Float32Array(3 * m)), A0 = b.fN || (b.fN = new Float32Array(3 * m)), A1 = b.fN1 || (b.fN1 = new Float32Array(3 * m)), D = b.fC, L0 = b.fL || (b.fL = new Float32Array(m));
  for (let u = 0; u < NU; u++) { const ua = 3 * Math.max(0, u - 1) * NV, ub = 3 * Math.min(NU - 1, u + 1) * NV, uc = 3 * Math.max(0, u - 5) * NV, ud = 3 * Math.min(NU - 1, u + 5) * NV, r = 3 * u * NV;
    for (let v = 0; v < NV; v++) { const vp = 3 * ((v + 1) % NV), vm = 3 * ((v + NV - 1) % NV), k = 3 * v, i = r + k, q = u * NV + v;
      const ax = M0[ub + k] - M0[ua + k], ay = M0[ub + k + 1] - M0[ua + k + 1], az = M0[ub + k + 2] - M0[ua + k + 2], bx = M0[r + vp] - M0[r + vm], by = M0[r + vp + 1] - M0[r + vm + 1], bz = M0[r + vp + 2] - M0[r + vm + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = sg / (Math.hypot(x, y, z) || 1); N0[i] = x *= l; N0[i + 1] = y *= l; N0[i + 2] = z *= l;
      const X = M0[i], Y = M0[i + 1], Z = M0[i + 2], e = 3 * ((v + 6) % NV), g = 3 * ((v + NV - 6) % NV), ex = M0[r + e], ey = M0[r + e + 1], ez = M0[r + e + 2], gx = M0[r + g], gy = M0[r + g + 1], gz = M0[r + g + 2]; L0[q] = clamp(1.12 * (1 - Math.hypot(ex - gx, ey - gy, ez - gz) / b.fR[q]), 0, 1);
      const cx = (ex + gx) / 2 - X, cy = (ey + gy) / 2 - Y, cz = (ez + gz) / 2 - Z, fx = (M0[ud + k] + M0[uc + k]) / 2 - X, fy = (M0[ud + k + 1] + M0[uc + k + 1]) / 2 - Y, fz = (M0[ud + k + 2] + M0[uc + k + 2]) / 2 - Z; D[q] = ((cx + 0.7 * fx) * x + (cy + 0.7 * fy) * y + (cz + 0.7 * fz) * z) / 0.0095; } }
  // the calm form underneath: its normal gives most of the light, so no fold turns black, and the thickness of the wall is set along it, so the two skins stay smooth
  let S0 = A0, S1 = A1; S0.set(N0);
  for (const st of [1, 2, 4, 3]) { for (let u = 0; u < NU; u++) { const r = 3 * u * NV; for (let v = 0; v < NV; v++) { const i = r + 3 * v, p = r + 3 * ((v + st) % NV), q = r + 3 * ((v + NV - st) % NV); S1[i] = 0.5 * S0[i] + 0.25 * (S0[p] + S0[q]); S1[i + 1] = 0.5 * S0[i + 1] + 0.25 * (S0[p + 1] + S0[q + 1]); S1[i + 2] = 0.5 * S0[i + 2] + 0.25 * (S0[p + 2] + S0[q + 2]); } } [S0, S1] = [S1, S0]; }
  for (const st of [2, 4]) { for (let u = 0; u < NU; u++) { const r = 3 * u * NV, p = 3 * Math.min(NU - 1, u + st) * NV, q = 3 * Math.max(0, u - st) * NV; for (let k = 0; k < 3 * NV; k++) S1[r + k] = 0.5 * S0[r + k] + 0.25 * (S0[p + k] + S0[q + k]); } [S0, S1] = [S1, S0]; }
  const kf = 1 - flat, w1 = SOFT * kf, w0 = 1 - w1, put = (P, N, d, x, y, z, a, e, f) => { P[d] = x; P[d + 1] = y; P[d + 2] = z - z0; const l = 1 / (Math.hypot(a, e, f) || 1); N[d] = a * l; N[d + 1] = e * l; N[d + 2] = f * l; };
  for (let u = 0; u < NU; u++) { const h = Hs[u]; for (let c = 0; c < n1; c++) { const v = colV(c), i = 3 * (u * NV + v), q = u * NV + v, qi = u * n1 + c, qo = (u + RC) * n1 + c; let tx = S0[i], ty = S0[i + 1], tz = S0[i + 2]; const l = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l;
      const kx = lerp(tx, N0[i], flat), ky = lerp(ty, N0[i + 1], flat), kz = lerp(tz, N0[i + 2], flat), a = w0 * N0[i] + w1 * tx, e = w0 * N0[i + 1] + w1 * ty, f = w0 * N0[i + 2] + w1 * tz;
      put(PO, NO, 3 * qo, M0[i] + kx * h, M0[i + 1] + ky * h, M0[i + 2] + kz * h, a, e, f); put(PI, NI, 3 * qi, M0[i] - kx * h, M0[i + 1] - ky * h, M0[i + 2] - kz * h, a, e, f);
      const vl = u * NV + (v + NV - 1) % NV, vr = u * NV + (v + 1) % NV; LO[qo] = LI[qi] = L0[q]; CO[qo] = CI[qi] = clamp((D[q] * 2 + D[vl] + D[vr]) / 4, -1, 1); } }
  // the lips: from the outer skin round the rim to the inner skin
  [[0, 1], [NU - 1, -1]].forEach(([u, dir], en) => { const h = Hs[u], rg = b.rims[en].geometry, RP = rg.attributes.position.array, RN = rg.attributes.normal.array;
    for (let c = 0; c < n1; c++) { const v = colV(c), i = 3 * (u * NV + v), j = 3 * ((u + 4 * dir) * NV + v), qr = (u + RC) * n1 + c; let nx = S0[i], ny = S0[i + 1], nz = S0[i + 2]; let l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; let tx = M0[i] - M0[j], ty = M0[i + 1] - M0[j + 1], tz = M0[i + 2] - M0[j + 2]; const p = tx * nx + ty * ny + tz * nz; tx -= p * nx; ty -= p * ny; tz -= p * nz; l = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l;
      const ro = lerp(1, 0.12, flat); for (let k = 1; k <= RC; k++) { const ph = Math.PI * k / RC, co = Math.cos(ph), si = Math.sin(ph), d = (en ? NU + RC - 1 + k : RC - k) * n1 + c; put(PO, NO, 3 * d, M0[i] + nx * h * co + tx * h * si * ro, M0[i + 1] + ny * h * co + ty * h * si * ro, M0[i + 2] + nz * h * co + tz * h * si * ro, nx * co + tx * si, ny * co + ty * si, nz * co + tz * si); LO[d] = LO[qr]; CO[d] = 0; }
      if (c <= NV / 2 || c > NV / 2 + 1) { if (c === n1 - 1) continue; const ph = lerp(0.9, 0, flat), co = Math.cos(ph), si = Math.sin(ph), X = M0[i] + nx * h * co + tx * h * si * ro, Y = M0[i + 1] + ny * h * co + ty * h * si * ro, Z = M0[i + 2] + nz * h * co + tz * h * si * ro; for (let k = 0; k < 6; k++) { const a = Math.PI * k / 3, ca = Math.cos(a), sa = Math.sin(a), d = 3 * (v * 6 + k), rr = 0.0013; put(RP, RN, d, X + rr * (nx * ca + tx * sa), Y + rr * (ny * ca + ty * sa), Z + rr * (nz * ca + tz * sa), nx * ca + tx * sa, ny * ca + ty * sa, nz * ca + tz * sa); } } }
    rg.attributes.position.needsUpdate = rg.attributes.normal.needsUpdate = true; });
  for (const g of [go, gi]) for (const k of ["position", "normal", "aLimp", "aCv"]) g.attributes[k].needsUpdate = true;
}
/* the rest form: which way is out, the length of a pleat */
function foldRest(b) {
  const { A, n, nu, nv, J } = FOLD, f = J.frames + J.grown - 1, NU = FNU(), NV = FNV(), at = (u, v) => 3 * (n * f + u * nv + (v + nv) % nv), P = (k) => [A[k], A[k + 1], A[k + 2]];
  const m = nu >> 1; let s = 0; for (let v = 0; v < nv; v += 7) { const a = P(at(m + 1, v)), c = P(at(m - 1, v)), d = P(at(m, v + 1)), e = P(at(m, v - 1)), p = P(at(m, v)), U = a.map((x, i) => x - c[i]), W1 = d.map((x, i) => x - e[i]); s += (U[2] * W1[0] - U[0] * W1[2]) * p[1] + (U[0] * W1[1] - U[1] * W1[0]) * (p[2] - 0.25); } FOLD.sign = s > 0 ? 1 : -1;
  b.fR = new Float32Array(NU * NV); b.fC = new Float32Array(NU * NV);
  for (let u = 0; u < NU; u++) { const r = Math.min(nu - 1, Math.round(u / 2)); for (let v = 0; v < NV; v++) { let L = 0; for (let k = -3; k < 3; k++) { const p = P(at(r, (v >> 1) + k)), q = P(at(r, (v >> 1) + k + 1)); L += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } b.fR[u * NV + v] = Math.max(L, 1e-3); } }
}
function makeNewborn(form) {
  const base = bowlBase(form), grp = new THREE.Group(); grp.matrixAutoUpdate = false; const mats = bowlMats(); 
  const out = { i: new Float32Array(base.N * 3), o: new Float32Array(base.N * 3), l: new Float32Array(base.N) }, hole = holeOf(base), full = skinSet(base, base.outer, base.inner, (i, j) => !hole.is(i, j), mats, false); grp.add(full.g); R3.scene.add(grp);
  const b = { grp, base, full, mats, out, lastKey: "", feats: [] }; grp.visible = false;
  // the folded sheet: the same two skins, open at both ends, a lip round each opening
  { const pl = b.printClip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100), fm = { outerM: skinMat(0.11, 0.7, { quilt: 1, back: 0.4, line: 0, clip: [pl] }), innerM: skinMat(0.0, 0.16, { quilt: 0, line: 0, back: 0.5, clip: [pl] }) }, rimM = clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0 }), rimC = clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0, clip: [pl] }); full.g.add(lipTube(base, base.outer, 1, rimM), lipTube(base, base.outer, -1, rimM)); foldRest(b); b.fmats = fm; b.fold = new THREE.Group(); b.fo = new THREE.Mesh(foldGeo(true), fm.outerM); b.fi = new THREE.Mesh(foldGeo(false), fm.innerM); b.fo.renderOrder = 7.2; b.fi.renderOrder = 7.0; b.fo.layers.enable(1); b.rims = [0, 1].map(() => { const r = new THREE.Mesh(rimGeo(), rimC); r.renderOrder = 7.35; r.frustumCulled = false; return r; }); b.fo.frustumCulled = b.fi.frustumCulled = false; b.fold.add(b.fi, b.fo, ...b.rims); grp.add(b.fold); for (const m of [fm.outerM, fm.innerM]) { m.userData.U.uFold.value = 1; m.userData.U.uQ.value = 0; m.userData.U.uWr.value = 0; } foldState(b, FOLD.J.frames + FOLD.J.grown - 1, FOLD.J.frames + FOLD.J.grown - 1, 0, 0, 1);
    // the turning of the triangles must agree with the normals (outward), else the light comes from below
    for (const g of [b.fo.geometry, b.fi.geometry]) if (outSide(g) === THREE.BackSide) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = q; } g.index.needsUpdate = true; }
    FROST.shells.push({ near: b.fo, far: b.fi });
    // while it is still inside the parent, a frosted wall must find something to show: the same skin, milky, with dark valleys, in the picture that the wall reads
    const pm = clayMat(0xd9d8d4, { side: THREE.DoubleSide, sub: 0.35, rough: 0.5, line: 0 }); pm.vertexColors = true; if (pm.emissive) pm.emissive.setRGB(0.20, 0.20, 0.195); b.fpClip = new THREE.Plane(new THREE.Vector3(-0.661, 0, 0.751), 0); pm.clippingPlanes = [b.fpClip, b.printClip]; const pg = b.fo.geometry; pg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pg.attributes.position.count * 3).fill(1), 3)); b.fp = new THREE.Mesh(pg, pm); b.fp.renderOrder = 5; b.fp.frustumCulled = false; b.fp.visible = false; b.fold.add(b.fp); }
  // its sensors leave their marks: windows, membranes and bumps (bowl_design variation features). Each sits on a point of the outer skin and moves with it
  for (const ft of base.F.features) { const s = ft.kind === "flow" ? 0.02 : ft.kind === "camera" ? 0.015 : ft.kind === "light" ? 0.012 : 0.01;
    const g = ft.kind === "flow" ? new THREE.SphereGeometry(s, 20, 14) : new THREE.CircleGeometry(s, 28); const m = new THREE.Mesh(g, clayMat(ft.kind === "camera" || ft.kind === "light" ? 0x9aa3aa : 0xf2f2ee, { opacity: ft.kind === "flow" ? 0.7 : 0.85, side: THREE.DoubleSide, sub: 0.3, line: 0 }));
    let best = 0, bd = 1e9; const O = base.outer, zt = ft.kind === "light" ? 9 : ft.z_mm / 1000; for (let d = 0; d < base.N; d++) { const y = O[3 * d + 1]; if (ft.side && y * ft.side <= 0) continue; const e = ft.kind === "light" ? Math.hypot(O[3 * d] - ft.x_mm / 1000, y) - O[3 * d + 2] : Math.hypot(O[3 * d] - ft.x_mm / 1000, O[3 * d + 2] - zt); if (e < bd) { bd = e; best = d; } }
    if (ft.kind === "flow") m.scale.set(1, 0.6, 0.6); else if (ft.kind !== "light") m.rotation.x = ft.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    m.userData.d = best; m.userData.off = ft.kind === "flow" ? [0, 0, 0] : ft.kind === "light" ? [0, 0, 0.001] : [0, ft.side * 0.001, 0]; m.renderOrder = 7.5; grp.add(m); b.feats.push(m); }
  return b;
}
function updateNewborn(b, f, ex, z0 = 0) {
  const key = f.toFixed(5) + (ex ? ex.key : "") + z0.toFixed(5), full = !ex && f >= 1; b.full.g.visible = full; b.fold.visible = !full; b.fp.visible = !!ex && FROST.on; if (key === b.lastKey) return; b.lastKey = key;
  if (full) { morph(b.base, f, b.out, null); setGrid(b.full.og, b.out.o, b.base.nx, b.base.nv, b.out.l); setGrid(b.full.ig, b.out.i, b.base.nx, b.base.nv, b.out.l); setBand(b.full.bg, b.full.E, b.out.o, b.out.i); b.mats.outerM.userData.U.uWr.value = 0; b.mats.outerM.userData.U.uQ.value = 1; }
  else { let a, u; if (ex) { a = ex.sim.i; u = ex.sim.u; } else { const g = W.growAt(f); a = Math.min(FOLD.J.grown - 2, Math.floor(g)); u = g - a; a += FOLD.J.frames; } b.fz = z0; const o = ex ? 0 : W.ease((f - 0.72) / 0.28); foldState(b, a, a + 1, u, z0, o); const U = b.fmats.outerM.userData.U; U.uFold.value = 1 - o; U.uQ.value = ex ? 0 : W.ease((f - 0.5) / 0.5); const cv = b.fo.geometry.attributes.aCv.array, C = b.fo.geometry.attributes.color; if (ex) { for (let i = 0; i < cv.length; i++) { const c = clamp(0.36 - 0.08 * Math.max(cv[i], 0), 0.2, 0.4); C.array[3 * i] = C.array[3 * i + 1] = C.array[3 * i + 2] = c; } C.needsUpdate = true; } }
  for (const m of b.feats) { const d = m.userData.d, o = m.userData.off; m.visible = full; m.position.set(b.out.o[3 * d] + o[0], b.out.o[3 * d + 1] + o[1], b.out.o[3 * d + 2] + o[2]); }
}
/* ------------------------------------------------------------------ the tail: a white skin, the arm, the feed, the drawer */
let TAILG = null, TAILSEC = null, ARMGEO = {};
function makeTail(k) {
  const grp = new THREE.Group(); grp.matrixAutoUpdate = false; R3.scene.add(grp);
  const clip = [TLCLIP[k] = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100)];
  // a white body: milky, glossy, nearly opaque; what is inside shows only as a faint shadow. The skin writes depth and is drawn before the clear heads
  const skin = new THREE.Mesh(TAILG, skinMat(0.86, 0.14, { milk: 1, hex: 0xf7f6f2, rough: 0.2, side: THREE.DoubleSide, clip, line: 0, sss: 0.7 })); skin.material.depthWrite = true; skin.renderOrder = 6.8; skin.layers.enable(1); grp.add(skin);
  const skinF = new THREE.Mesh(TAILG, skinMat(0.86, 0.14, { milk: 1, hex: 0xf7f6f2, rough: 0.2, side: THREE.BackSide, clip, line: 0, sss: 0.7 })); skinF.renderOrder = 6.4; skinF.visible = false; grp.add(skinF); FROST.shells.push({ near: skin, far: skinF, tail: 1 });      // the far side of a tail, only drawn when the skin is frosted
  const sec = new THREE.LineSegments(TAILSEC, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 1.6)); sec.renderOrder = 6.9; sec.visible = false; grp.add(sec);
  // the one edge at the joint: the rolled rim of the opening in the tail
  const T = G.tail, loop = T.lip.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, "centripetal", 0.5), 3 * loop.length, 0.0022, 8, true), clayMat(0xf4f6f6, { sub: 0.4, rough: 0.28, line: 0, clip })); lip.renderOrder = 6.85; grp.add(lip);
  const o = { lipM: lip, grp, skin, sec, clip, k, isCut: false };
  o.feed = makeFeed(grp); o.drawer = makeDrawer(grp);
  o.arm = makeArm(grp, true); return o;
}
const onL2 = (o) => { o.traverse((x) => x.layers.enable(2)); return o; };     // layer 2: what the macro inset draws (the work piece and the tool tips, nothing else)
function makeArm(parent, mixer) {
  const grp = new THREE.Group(); parent.add(grp); const mat = clayMat(0xeef2f4, { opacity: 0.16, side: THREE.DoubleSide, sub: 0.3, rough: 0.18, line: 0 }), links = {}; FROST.arms.push(mat);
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
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0075, 0.012, 20, 1, true).rotateX(Math.PI / 2), soft); head.add(cup); const nip = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0015, 0.012, 14).rotateX(Math.PI / 2), soft); head.add(nip);
  const a = { grp, links, org, head, stem, noz, cup, nip, mix: null };
  if (mixer) { a.mix = makeMixer(); head.add(a.mix.g); }
  onL2(head); return a;
}
function poseArmObj(a, base, q, ext) {
  const L = W.linkMats(base, q); for (const n in a.links) a.links[n].matrix.copy(mat4(L[n])); a.org.base.matrix.copy(mat4(base)); a.org.yaw.matrix.copy(mat4(L._yaw));
  const f = W.fkArm(q, ext); return f;
}
function setHead(a, f, q, ext, printing, wide) { a.cup.visible = !!wide; a.nip.visible = !wide && ext < 0.1; a.nip.position.set(0, 0, -Math.min(G.arm.tools.cup, G.arm.tools.cup + (G.arm.tools.needle - G.arm.tools.cup) * ext) + 0.006); a.head.position.set(...f.H); a.head.rotation.set(0, 0, q[0]); const Ls = G.arm.tools.cup + (G.arm.tools.needle - G.arm.tools.cup) * ext;
  a.stem.scale.set(1, 1, Math.max(0.001, Ls - 0.006)); a.noz.position.set(0, 0, -Ls + 0.012 * (1 - ext)); a.cup.position.set(0, 0, -Math.min(G.arm.tools.cup, Ls) + 0.006);      // the cup sits round the nozzle: one head, a valve decides between silicone and suction
  if (a.mix) { const on = ext > 0.9; a.mix.g.visible = on; a.stem.visible = a.noz.visible = !on; a.mix.g.position.set(0, 0, -Ls); a.mix.bead.visible = on && !!printing; } }
/* the mixer on the head (feed numbers of gen_geom.py: the two components come up two hoses and meet here): 12 helical elements in a 5.4 mm bore, each a ribbon turned half a turn, each set a quarter turn against the last and of the other hand; then the taper and the 2 mm outlet. The two tones fold into one: the number of layers doubles with every element */
const MIXG = { z0: 0.015, el: 0.00633, n: 12, r: 0.0027 };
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
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, L + 0.004, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, Mx.z0 + L / 2), tone(0xeef2f4, { opacity: 0.22, side: THREE.DoubleSide })); wall.renderOrder = 6.9; g.add(wall);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0016, 0.01, 24).rotateX(Math.PI / 2).translate(0, 0, 0.01), tone(TM, { opacity: 0.9 })));           // the taper
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0014, 0.005, 16).rotateX(Math.PI / 2).translate(0, 0, 0.0025), tone(0xc4c8cc, { rough: 0.25 })));   // the outlet, 2 mm bore
  const top = Mx.z0 + L; g.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.007).translate(0, 0, top + 0.0035), tone(0xf4f4f0, { opacity: 0.85 })));     // the inlet block: two ports
  for (const sg of [-1, 1]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.008, 14).rotateX(Math.PI / 2).translate(0, sg * 0.0045, top + 0.011), tone(sg > 0 ? TA : TB)));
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
/* the feed of a tail (whole_geom.json feed, squeeze): two soft pouches in the stern, component A and component B, each quilted into five long tubes; on each lies an air cushion with the same seams. The small air pump of the pod fills the cushions, the pouches go flat, and the silicone runs through two hoses to the one mixer at the tool. No motor, no gears */
const TONE_A = 0xf6f3e8, TONE_B = 0x5d7389;
function makeFeed(parent) {
  const g = new THREE.Group(); parent.add(g); const Pc = G.feed.pouch, n0 = Pc.n, m0 = Pc.nr, R = Pc.rings, n = 41, nr = 72, NT = G.feed.squeeze.tubes, pouch = [], cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  const at = (i, j, c) => { const u = i / (n - 1) * (n0 - 1), a = Math.min(n0 - 2, Math.floor(u)), v = j / nr * m0, b = Math.floor(v), q = (k) => { const w = (e) => R[3 * (k * m0 + ((e % m0) + m0) % m0) + c]; return cr(w(b - 1), w(b), w(b + 1), w(b + 2), v - b); }; return lerp(q(a), q(a + 1), u - a); };
  const F = new Float32Array(n * nr * 3), lo = new Float32Array(n * nr), hi = new Float32Array(n * nr);
  for (let i = 0; i < n; i++) { let y0 = 9, y1 = -9, zm = 0; for (let j = 0; j < nr; j++) { const k = 3 * (i * nr + j); for (let c = 0; c < 3; c++) F[k + c] = at(i, j, c); y0 = Math.min(y0, F[k + 1]); y1 = Math.max(y1, F[k + 1]); zm += F[k + 2] / nr; }
    for (let j = 0; j < nr; j++) { const k = 3 * (i * nr + j); let q = 0; for (let e = 1; e < NT; e++) { const d = F[k + 1] - lerp(y0, y1, e / NT); q = Math.max(q, Math.exp(-d * d / (2 * 0.0021 * 0.0021))); } F[k + 2] = zm + (F[k + 2] - zm) * (1 - 0.5 * q); }
    for (let j = 0; j < nr; j++) { const k = i * nr + j, o = i * nr + (nr - j) % nr, a = F[3 * k + 2], b = F[3 * o + 2]; lo[k] = Math.min(a, b); hi[k] = Math.max(a, b); } }      // the ring starts at the outer side, so j and -j lie one over the other
  for (const sg of [1, -1]) for (const air of [0, 1]) { const P = new Float32Array(F), ix = []; for (let k = 0; k < n * nr; k++) P[3 * k + 1] *= sg;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr, c = a + nr, e = b + nr; if (sg > 0) ix.push(a, c, b, b, c, e); else ix.push(a, b, c, b, e, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, air ? clayMat(0xeef3f5, { opacity: 0.34, sub: 0.5, rough: 0.3, line: 0 }) : clayMat(sg > 0 ? TONE_A : TONE_B, { sub: 0.4, rough: 0.5, line: 0 })); if (air) m.renderOrder = 6.6; g.add(m); pouch.push({ m, P, air }); }
  let last = -1; const set = (f) => { if (Math.abs(f - last) < 0.004) return; last = f; const u = 0.06 + 0.94 * f; for (const q of pouch) { for (let k = 0; k < n * nr; k++) { const z = F[3 * k + 2]; q.P[3 * k + 2] = q.air ? hi[k] - (hi[k] - z) * (1 - u) : lo[k] + (z - lo[k]) * u; } q.m.geometry.attributes.position.needsUpdate = true; q.m.geometry.computeVertexNormals(); q.m.visible = !q.air || u < 0.97; } }; set(1);
  const z1 = Math.max(...hi); onL2(g); const out = [0, 1].map((h) => [-0.203, (h ? -1 : 1) * 0.058, 0.036]);       // where the two hoses leave: the low front of each pouch, in the frame of the tail
  return { g, pouch, set, z1, out };
}
/* the new tail: the same mesh as every tail, moved. On the way out it follows the path of soft/tail (birth_tail.bin, 49 stations by 64 ring points); afloat it is the same form, smaller, and grows */
let BIRTHT = null;
function growingTail(o) {
  const g = TAILG.clone(), P0 = TAILG.attributes.position.array, mt = G.tail.mt, n = P0.length / 3, nr = n / (2 * mt), S = W.SIMT, fi = S.fi, NU = S.nu, H = S.nv / 2, U = new Float32Array(n), V = new Float32Array(n), uv = new Float32Array(2 * n);
  for (let i = 0; i < nr; i++) { const ri = nr - 1 - i; let u = 0; while (u < NU - 2 && fi[u + 1] < ri) u++; const uu = clamp(u + (ri - fi[u]) / (fi[u + 1] - fi[u]), 0, NU - 1.0001), L = [0]; const at = (j) => 3 * (i * 2 * mt + j); for (let j = 1; j < mt; j++) { const a = at(j - 1), b = at(j); L.push(L[j - 1] + Math.hypot(P0[a] - P0[b], P0[a + 1] - P0[b + 1], P0[a + 2] - P0[b + 2])); } const T = L[mt - 1] || 1;
    for (let sg = 0; sg < 2; sg++) for (let j = 0; j < mt; j++) { const d = i * 2 * mt + sg * mt + j, v = L[j] / T * H; U[d] = uu; V[d] = sg ? (2 * H - v) % (2 * H) : v; uv[2 * d] = P0[3 * d] + 0.22; uv[2 * d + 1] = (sg ? -1 : 1) * L[j]; } }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("aLimp", new THREE.BufferAttribute(new Float32Array(n), 1)); o.skin.geometry = g; o.gr = { g, P0, U, V, mt, nr, n, key: "", tmp: new Float32Array(3 * n) }; o.skin.frustumCulled = false; o.arm.grp.matrixAutoUpdate = false;
}
function tailSim(R, sim, out) { const S = W.SIMT, NU = S.nu, NV = S.nv, q = S.q * (1 - sim.u), r = S.q * sim.u, A = NU * NV * 3 * sim.i, B = A + NU * NV * 3, g = (u, w, c) => { const k = (u * NV + (w % NV)) * 3 + c; return BIRTHT[A + k] * q + BIRTHT[B + k] * r; };
  for (let d = 0; d < R.n; d++) { const u = Math.floor(R.U[d]), a = R.U[d] - u, w = Math.floor(R.V[d]), b = R.V[d] - w; for (let c = 0; c < 3; c++) out[3 * d + c] = (g(u, w, c) * (1 - a) + g(u + 1, w, c) * a) * (1 - b) + (g(u, w + 1, c) * (1 - a) + g(u + 1, w + 1, c) * a) * b; } }
function poseGrowing(o, S) { const n = S.nt, R = o.gr; if (!n || n.mode === "pack") return; const P = R.g.attributes.position.array, inn = [o.feed.g, o.drawer.g, o.arm.grp], key = n.mode + (n.sim ? n.sim.i + n.sim.u.toFixed(2) : n.s.toFixed(4) + n.settle.toFixed(3)), near = nearView(S.t), U = o.skin.material.userData.U;
  if (n.mode === "exit") { o.grp.visible = !(near && focusBench(S.t)); o.grp.matrix.copy(poseM(n.pose)); o.grp.matrixWorldNeedsUpdate = true; o.clip[0].constant = 100; for (const g of inn) g.visible = false; o.lipM.visible = false; if (key !== R.key) tailSim(R, n.sim, P); if (U) { U.uWr.value = 0.9; U.uQ.value = 0; } }
  else { const s = n.s; for (const g of inn) g.visible = s > 0.5 || g === o.drawer.g; o.lipM.visible = true; o.lipM.scale.setScalar(s); o.feed.g.scale.setScalar(s); o.drawer.g.scale.setScalar(s);
    if (key !== R.key) { for (let i = 0; i < P.length; i++) P[i] = s * R.P0[i]; if (n.settle > 0.001) { tailSim(R, { i: W.SIMT.frames - 2, u: 1 }, R.tmp); const e = W.SIMT.end, T = R.tmp; for (let d = 0; d < R.n; d++) { const k = 3 * d; P[k] = lerp(P[k], -(T[k] - e[0]), n.settle); P[k + 1] = lerp(P[k + 1], -T[k + 1], n.settle); P[k + 2] = lerp(P[k + 2], T[k + 2] - e[2], n.settle); } } }
    if (U) { const r = G.growth2.s_taut / s; U.uWr.value = Math.sqrt(clamp((r - 1) / (G.growth2.pleat_len - 1), 0, 1)); U.uQ.value = 0; }
    if (!S.arms.D) { const b = W.tailArmBase(), M = new THREE.Matrix4().makeScale(s, s, s).multiply(mat4(b)); for (const q in o.arm.links) o.arm.links[q].visible = q === "B_Fix"; o.arm.head.visible = o.arm.org.yaw.visible = false; o.arm.org.base.visible = false; o.arm.links.B_Fix.matrix.copy(M); o.arm.grp.matrixAutoUpdate = false; o.arm.grp.matrix.identity(); o.arm.grp.matrixWorldNeedsUpdate = true; }
    else { for (const q in o.arm.links) o.arm.links[q].visible = true; o.arm.head.visible = o.arm.org.yaw.visible = true; o.arm.org.base.visible = false; } }
  if (key !== R.key) { R.key = key; R.g.attributes.position.needsUpdate = true; R.g.computeVertexNormals(); } }
/* the new arm on its way into the seat; the base plate is part of the tail and stays */
function shiftArm(o, sh) { const g = o.arm.grp, B = G.arm.base_tail; if (!sh) { g.matrix.identity(); g.matrixWorldNeedsUpdate = true; return; } const M = new THREE.Matrix4().makeTranslation(B[0] + sh[0], 0, B[2] + 0.093 + sh[1]).multiply(new THREE.Matrix4().makeRotationY(-sh[2])).multiply(new THREE.Matrix4().makeTranslation(-B[0], 0, -B[2] - 0.093)); g.matrix.copy(M); g.matrixWorldNeedsUpdate = true; o.arm.links.B_Fix.matrix.copy(M.clone().invert().multiply(mat4(W.tailArmBase()))); }
function podInTail(n) { const R = OBJ.tails.D.gr, P = R.g.attributes.position.array, at = (i) => { const k = 3 * i * 2 * R.mt; return new THREE.Vector3(P[k], 0, P[k + 2]); }; let i = 0; const u0 = 0.8 * (W.SIMT.nu - 1); while (i < R.nr - 6 && R.U[i * 2 * R.mt] > u0) i++; const a = at(Math.max(0, i - 6)), c = at(i + 6), m = at(i), f = a.x > c.x ? [c, a] : [a, c]; return poseM(n.pose).multiply(new THREE.Matrix4().makeTranslation(m.x, 0, m.z + 0.009)).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(f[1].z - f[0].z, f[1].x - f[0].x))); }
/* the floor of the first head, a double wall: filled with gel its inner skin rises to a flat bed, level with the platform of a tail */
function makeFloor() { const F = G.forms.parent, X0 = -0.300, X1 = 0.174, Y = 0.165, nx = 80, ny = 48, zb = new Float32Array((nx + 1) * (ny + 1)), P = new Float32Array(3 * zb.length), UV = new Float32Array(2 * zb.length), ix = [];
  const sec = (x, y) => { let i = 0; while (i < F.nx - 2 && F.P[(i + 1) * F.m * 3] < x) i++; const u = clamp((x - F.P[i * F.m * 3]) / (F.P[(i + 1) * F.m * 3] - F.P[i * F.m * 3]), 0, 1), z = (i) => { for (let j = 0; j < F.m - 1; j++) { const a = (i * F.m + j) * 3, c = a + 3; if (F.P[c + 1] < F.P[a + 1]) return 1; if (y <= F.P[c + 1]) return lerp(F.P[a + 2], F.P[c + 2], (y - F.P[a + 1]) / (F.P[c + 1] - F.P[a + 1] || 1)); } return 1; }; return lerp(z(i), z(i + 1), u); };
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const k = i * (ny + 1) + j, x = lerp(X0, X1, i / nx), y = lerp(-Y, Y, j / ny); P[3 * k] = x; P[3 * k + 1] = y; zb[k] = sec(x, Math.abs(y)); UV[2 * k] = x; UV[2 * k + 1] = y; if (i < nx && j < ny) ix.push(k, k + ny + 1, k + 1, k + 1, k + ny + 1, k + ny + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(UV, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, clayMat(0xeceeed, { opacity: 0.86, side: THREE.DoubleSide, sub: 0.4, rough: 0.55, line: 0 })); m.matrixAutoUpdate = false; m.matrix.copy(poseM(W.BENCH)); m.renderOrder = 6.3; m.frustumCulled = false; m.visible = false; R3.scene.add(m); let last = -1;
  return { set(lift, on) { m.visible = on && lift > 0.002; if (!m.visible || Math.abs(lift - last) < 2e-4) return; last = lift; const lv = lift + W.ASM.zt - 0.0006; for (let k = 0; k < zb.length; k++) { const x = P[3 * k], y = P[3 * k + 1], e = W.ease((X1 - x) / 0.012), tray = Math.abs(x) < 0.066 && Math.abs(y) < 0.106 ? 0.021 : 0, q = 0.0016 * Math.abs(Math.sin(Math.PI * x / 0.03)) * W.ease((lv - zb[k]) / 0.02); P[3 * k + 2] = zb[k] + 0.001 + Math.max(0, lv - 0.0016 + q - tray - zb[k]) * e; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } }; }
/* the platform at the mouth of a tail: a fixed plate, level with the lip */
function makeDrawer(parent) { const g = new THREE.Group(); parent.add(g); const m = clayMat(0xd9dcdb, { side: THREE.DoubleSide, sub: 0.2, rough: 0.5, line: 0 }), BN = W.BN, w = BN.deckX[1] - BN.deckX[0], b = BN.deckW / 2, r = 0.022;
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, -b); sh.lineTo(w / 2 - r, -b); sh.quadraticCurveTo(w / 2, -b, w / 2, -b + r); sh.lineTo(w / 2, b - r); sh.quadraticCurveTo(w / 2, b, w / 2 - r, b); sh.lineTo(-w / 2, b); sh.closePath();
  const tray = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: false, curveSegments: 8 }), m); tray.position.set((BN.deckX[0] + BN.deckX[1]) / 2, 0, BN.deckZ - 0.003); g.add(tray); edgeLines(tray, 30, 0.7); return { g }; }
/* the crank of an arm: a bar on the tool, 120 mm, with a second cup at the end; folded it lies up along the tool */
function crankLine(S, k) { const R = SC3.cranks[k], a = S.arms[k], tl = S.tails[k], c = S.crank[k]; if (!a || !tl || !c || c.w < 0.02 || !OBJ.tails[k].grp.visible) { R.bar.visible = R.cup.visible = false; return; }
  const p = W.fkArm(a.q, 0).tip, L = k === "C" ? W.barAt(S.t) : W.BN.crank, bk = k === "C" ? (W.BARS[1] - L) * c.w : 0, h = L * Math.sin(c.w * Math.PI / 2), up = L * Math.cos(c.w * Math.PI / 2), z = p[2] + 0.014, e = [p[0] + h * Math.cos(c.an), p[1] + h * Math.sin(c.an), z + up], tip = [e[0], e[1], e[2] - c.w * (0.014 + W.BN.drop)];
  R.bar.userData.set([[p[0] - bk * Math.cos(c.an), p[1] - bk * Math.sin(c.an), z], e, tip].map((v) => W.toWorld(tl, v))); const t = W.toWorld(tl, tip); R.cup.visible = c.w > 0.9; R.cup.position.set(t[0], t[1], t[2] + 0.006); }

/* ------------------------------------------------------------------ parts */
/* the pieces of the new arm: the turntable (the real part without its two motor covers, with a ledge for each motor), the linkage (the six real links in the printed pose), the handle, the motors */
/* the ledge over the back wall of the turntable with its rim, two gussets, and the square end of the printed shaft that runs down to a wheel on the ring of the seat: boxes [w, d, h, x, y, z] in the frame of the arm */
const LEDGE = [[0.049, 0.0495, 0.0045, 0, 0.03825, 0.16125], [0.049, 0.0025, 0.003, 0, 0.06175, 0.165], [0.0023, 0.0435, 0.003, 0.02335, 0.03875, 0.165], [0.0023, 0.0435, 0.003, -0.02335, 0.03875, 0.165], [0.008, 0.008, 0.062, 0, 0.038, 0.130], [0.004, 0.020, 0.014, 0.018, 0.046, 0.152], [0.004, 0.020, 0.014, -0.018, 0.046, 0.152]];
function asmGeo(p) { const X = W.ASM, P = [], tri = (g, M, keep) => { const v = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = [0, 1, 2].map((k) => [v[3 * ix[i + k]], v[3 * ix[i + k] + 1], v[3 * ix[i + k] + 2]]); if (keep && !keep(q)) continue; for (const a of q) { const b = M ? [0, 1, 2].map((r) => M[r] * a[0] + M[4 + r] * a[1] + M[8 + r] * a[2] + M[12 + r]) : a; P.push(b); } } }, bx = (w, d, h, x, y, z) => { const v = new THREE.BoxGeometry(w, d, h).toNonIndexed().attributes.position.array; for (let i = 0; i < v.length; i += 3) P.push([v[i] + x, v[i + 1] + y, v[i + 2] + z]); }, S = G.arm.S, Q = X.mot; let c = [0, 0, 0];
  if (p.id === "as_turn") { c = X.cT; tri(ARMGEO.B_Rot, null, (q) => q.every((a) => Math.abs(a[0]) < 0.0526)); for (const g of [-1, 1]) bx(0.040, 0.042, 0.0085, g * 0.070, S[1], 0.10175); bx(0.036, 0.03, 0.002, 0, S[1], 0.1100); for (const b of LEDGE) bx(...b); { const v = new THREE.CylinderGeometry(0.012, 0.012, 0.005, 28).rotateX(Math.PI / 2).toNonIndexed().attributes.position.array; for (let i = 0; i < v.length; i += 3) P.push([v[i], v[i + 1] + X.m3.y, v[i + 2] + 0.0965]); } }
  else if (p.id === "as_link") { c = X.piv; const L = W.linkMats([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], X.q); for (const n of X.links) tri(ARMGEO[n], L[n]); for (const y of X.legs) bx(0.004, 0.014, 0.004, X.piv[0], y > 0 ? y - 0.006 : y + 0.006, X.piv[2]); }
  else if (p.id === "as_hang") { const o = X.off, h = X.hh, a = Math.atan2(h - 0.006, o - 0.012), L = Math.hypot(h - 0.006, o - 0.012); for (const y of X.legs) { const g = new THREE.BoxGeometry(0.003, L + 0.004, 0.005).rotateX(a).toNonIndexed().attributes.position.array; for (let i = 0; i < g.length; i += 3) P.push([g[i] + y - X.piv[1], g[i + 1] + (o - 0.012) / 2, g[i + 2] + (h - 0.006) / 2]); } bx(X.legs[1] - X.legs[0] + 0.003, 0.005, 0.005, (X.legs[0] + X.legs[1]) / 2 - X.piv[1], o - 0.012, h - 0.006); bx(0.032, 0.032, 0.004, 0, o, h - 0.002); }
  else if (p.id === "as_mot3") bx(Q.L, Q.W, Q.W, 0, 0, 0);      // its square socket sits on the end of the printed shaft
  else { bx(Q.L, Q.W, Q.W, 0, 0, 0); bx(Q.sh - 0.006, 0.010, 0.010, Q.L / 2 + (Q.sh - 0.006) / 2, 0, 0); { const v = new THREE.CylinderGeometry(0.0032 * Math.SQRT2, 0.005 * Math.SQRT2, 0.006, 4).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2).toNonIndexed().attributes.position.array; for (let i = 0; i < v.length; i += 3) P.push([v[i] + Q.L / 2 + Q.sh - 0.003, v[i + 1], v[i + 2]]); } }
  const F = new Float32Array(3 * P.length); P.forEach((a, i) => { F[3 * i] = a[0] - c[0]; F[3 * i + 1] = a[1] - c[1]; F[3 * i + 2] = a[2] - c[2]; }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(F, 3)); g.computeVertexNormals(); return g; }
/* what stays behind of the print: two bars under the linkage and two posts under the ledges */
function makeProps(parent) { const X = W.ASM, g = new THREE.Group(); parent.add(g); const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 9)], m = clayMat(0xf4f1e6, { opacity: 0.8, side: THREE.DoubleSide, sub: 0.4, line: 0, clip }); const bx = (w, d, z0, z1, x, y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, d, z1 - z0), m); q.position.set(x, y, (z0 + z1) / 2); g.add(q); edgeLines(q, 30, 0.3); };
  for (const y of X.bars) { bx(0.095, 0.008, X.barZ - 0.006, X.barZ, -0.1025, y); bx(0.006, 0.008, 0.012, X.barZ - 0.006, -0.062, y); bx(0.006, 0.008, 0.028, X.barZ - 0.006, -0.144, y); } for (const q of [-1, 1]) bx(0.020, 0.010, W.BN.tz, X.postZ, -X.sx, q * 0.084); g.visible = false; g.matrixAutoUpdate = false; return { g, clip: clip[0] }; }
function makePart(p) {
  let mesh;
  if (p.asm) { const mot = /mot/.test(p.id), clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 9)]; mesh = new THREE.Mesh(asmGeo(p), mot ? clayMat(0x7d828a, { rough: 0.32, sss: 0.1, line: 0 }) : clayMat(0xf4f1e6, { opacity: 0.9, side: THREE.DoubleSide, sub: 0.4, rough: 0.3, line: 0, clip })); if (!mot) { mesh.userData.clip = clip[0]; mesh.userData.pre = new THREE.Matrix4(); } edgeLines(mesh, 38, 0.35, 0xdfe3ea, mot ? undefined : clip); mesh.matrixAutoUpdate = false; mesh.renderOrder = 6.6; mesh.visible = false; R3.scene.add(mesh); onL2(mesh); return mesh; }
  { const s = p.size; let hex = 0xe9ebe8, op = 0.9;
    if (/^pod/.test(p.kind)) { hex = 0xe9edea; op = 0.5; } else if (/polyimide/.test(p.kind)) { hex = 0xd8a85e; op = 0.75; } else if (/socket/.test(p.kind)) hex = 0x6a6e73; else if (/tile/.test(p.kind)) hex = 0x2e3135; else if (/Compute Module/.test(p.kind)) hex = 0x5f7a6c; else if (/Flex-RV/.test(p.kind)) hex = 0xb8935a;
    else if (/pod/.test(p.kind)) { hex = 0xe4e9e6; op = 0.55; } else if (/motor/.test(p.kind)) hex = 0x7d828a; else if (/board/.test(p.kind)) hex = 0x5f7a6c; else if (/bearing/.test(p.kind)) hex = 0xc4c8cc;
    const BN = W.BN, bx = (w, d, h, x, y, z) => new THREE.BoxGeometry(w, d, h).toNonIndexed().translate(x, y, z), join = (L) => { const n = L.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(3 * n), g = new THREE.BufferGeometry(); let o = 0; for (const q of L) { P.set(q.attributes.position.array, o); o += q.attributes.position.array.length; } g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
    let geo = new THREE.BoxGeometry(s[0], s[1], s[2]);
    if (p.hollow) { const pl = BN.plate, w = BN.wall, h = s[2] - pl, zc = s[2] / 2 - h / 2; geo = join([bx(s[0], s[1], pl, 0, 0, -s[2] / 2 + pl / 2), ...[-1, 1].flatMap((q) => [bx(w, s[1], h, q * (s[0] / 2 - w / 2), 0, zc), bx(s[0] - 2 * w, w, h, 0, q * (s[1] / 2 - w / 2), zc)])]); }
    if (p.id === "tray") { const D = BN.dam, F = [bx(BN.tray[0], BN.tray[1], 0.0025, 0, 0, -0.00125)]; for (const q of [-1, 1]) { F.push(bx(D[0] + 2 * D[3], D[3], D[2], 0, q * (D[1] / 2 + D[3] / 2), D[2] / 2), bx(D[3], D[1], D[2], q * (D[0] / 2 + D[3] / 2), 0, D[2] / 2)); if (q > 0) F.push(bx(BN.rib, D[1], D[2], 0, 0, D[2] / 2));      // the rib in the middle parts one board into two
      for (const y of [-1, 0, 1]) F.push(bx(0.004, 0.004, y ? 0.001 : 0.002, q * (BN.tray[0] / 2 - 0.006), y * (BN.tray[1] / 2 - 0.006), y ? -0.003 : -0.0035)); } geo = join(F); hex = 0xb9c0c4; op = 0.6; }      // the tray stands on feet cut to the curve of the floor
    mesh = new THREE.Mesh(geo, clayMat(hex, { opacity: op, sub: 0.3, rough: 0.4 })); edgeLines(mesh, 30, 0.35, 0xdfe3ea);
    if (/^pod/.test(p.kind)) {      // the pod: the board seen through its silicone (sheet, module, core, tiles)
      const add = (w, d, h, x, y, hx) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), clayMat(hx, { sub: 0, rough: 0.45, line: 0 })); c.position.set(x, y, -s[2] / 2 + 0.002 + h / 2); mesh.add(c); };
      const x0 = p.id === "pod2" ? -BN.podDX : BN.podDX; add(0.049, 0.07, 0.0013, 0, 0, 0xd8a85e); for (const q of W.PARTS) if (q.goal && !/polyimide/.test(q.kind) && q.goal[0] * x0 > 0) add(q.size[0], q.size[1], q.size[2], q.goal[0] - x0, q.goal[1], /Compute/.test(q.kind) ? 0x5f7a6c : /Flex/.test(q.kind) ? 0xb8935a : 0x2e3135); } }
  mesh.matrixAutoUpdate = false; mesh.renderOrder = 6.6; mesh.visible = false; R3.scene.add(mesh); onL2(mesh); return mesh;
}
/* the board's insides drawn on the pod: the pod contains the sheet, the sockets, the tiles and the module, seen through the silicone */

/* ------------------------------------------------------------------ scene */
const SC3 = {}, LAMPS = [];
/* the light (round 28): spotlights from above, a soft pool on each pair and one on the open water, with their cones in the air; the rest sinks into the dark. They hang still: nothing changes with the stage or with the camera, so the light never jumps. The same lamps light the standard materials (spot lights) and the shaders of the room (spotK) */
function buildLamps() {
  const cx = W.HOME.x + 0.25, cy = W.HOME.y, z = 3.1;
  [[cx + 0.2, cy + 0.45, 4.2, 1.7, 0.55, 0.9], [cx - 0.05, cy - 0.12, 3.1, 1.55, 0.4, 0.85], [W.BENCH.x, W.BENCH.y - 0.05, 3.1, 1.35, 0.27, 0.85], [cx + 1.05, cy + 0.15, 3.1, 1.15, 0.33, 0.9]].forEach(([x, y, zl, w, ang, pen], i) => { CU.uLs.value[i].set(x, y, zl, w); CU.uLCs.value[i].set(Math.cos(ang), Math.cos(ang * (1 - pen)));
    const s = i === 0 ? R3.spot : new THREE.SpotLight(0xfff2e0, 1, 0, ang, pen, 2); s.intensity = CU.uLI.value * w; s.angle = ang; s.penumbra = pen; s.position.set(x, y, zl); s.target.position.set(x, y, 0); if (i) R3.scene.add(s, s.target); LAMPS.push(s); });
  for (let i = 4; i < 8; i++) CU.uLs.value[i].w = 0;
  CU.uLP.value.set(cx, cy, z); CU.uCaus.value = 0.3; WATER.surf.material.uniforms.uGlit.value = 0; R3.bounce.intensity = 0.24;      // the ripples hardly gather the light, and the lamps leave only a soft sheen on the water
  GAL.room.visible = false; for (const f of GAL.figures) f.visible = false; GAL.floor.material.color.multiplyScalar(0.62);      // round the tank the room stays black
  R3.spot.castShadow = false; R3.renderer.shadowMap.enabled = false;
  // the key of the macro inset: off in the room, on while the inset is drawn (so the count of lights never changes)
  SC3.key = new THREE.DirectionalLight(0xffffff, 0); R3.scene.add(SC3.key, SC3.key.target);
  for (const l of [...LAMPS, R3.bounce, SC3.key]) l.layers.enable(2);
}
function stepWalls() {
  // the glass walls between the camera and the tank are not drawn (like the near side of a bowl in a cell view)
  const cp = R3.camera.position, K = TANK; for (const m of GAL.walls) { const o = m.position; m.visible = !(Math.abs(o.x - K.x0) < 0.1 ? cp.x < K.x0 : Math.abs(o.x - K.x1) < 0.1 ? cp.x > K.x1 : o.y < (K.y0 + K.y1) / 2 ? cp.y < K.y0 : cp.y > K.y1); }
}
function roundRect(L, Wd, r) { const s = new THREE.Shape(), x = L / 2, y = Wd / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); return s; }
/* a folded pack in the gel: the head (or the tail shell) as it is printed, layer on layer; the outline of every finished layer is drawn */
function makePack(L, Wd, layers) { const sh = roundRect(L, Wd, 0.014), geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  const m = new THREE.Mesh(geo, clayMat(0xf3f4f1, { opacity: 0.78, sub: 0.5, sss: 0.4, rough: 0.45, line: 0 })); m.matrixAutoUpdate = false; m.renderOrder = 6.4; R3.scene.add(m);
  const pts = sh.getPoints(10), P = []; for (let k = 1; k <= layers; k++) for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; P.push(a.x, a.y, k / layers, b.x, b.y, k / layers); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const ln = new THREE.LineSegments(lg, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), 1.0)); ln.matrixAutoUpdate = false; ln.renderOrder = 6.45; ln.frustumCulled = false; R3.scene.add(ln);
  onL2(m); onL2(ln); return { m, ln, per: pts.length * 2, layers }; }
/* the pack: 16 panels, each a double wall lying flat, cut to the outline of the body at that place, with gel between them */
function makeLens(list, t) { const V = [], Ln = []; for (const q of list) { const [xh, , z0, w, xc = 0] = q, z1 = z0 + t, n = w.length - 1, X = (i) => xc - xh + 2 * xh * i / n, tri = (...a) => V.push(...a.flat());
    for (let i = 0; i < n; i++) { const a = [X(i), -w[i]], b = [X(i + 1), -w[i + 1]], c = [X(i + 1), w[i + 1]], d = [X(i), w[i]], T1 = (p) => [p[0], p[1], z1], T0 = (p) => [p[0], p[1], z0];
      tri(T1(a), T1(b), T1(c), T1(a), T1(c), T1(d), T0(a), T0(c), T0(b), T0(a), T0(d), T0(c), T0(a), T0(b), T1(b), T0(a), T1(b), T1(a), T0(c), T0(d), T1(d), T0(c), T1(d), T1(c)); Ln.push(...T1(a), ...T1(b), ...T1(d), ...T1(c)); }
    const e = (i) => tri([X(i), -w[i], z0], [X(i), w[i], z0], [X(i), w[i], z1], [X(i), -w[i], z0], [X(i), w[i], z1], [X(i), -w[i], z1]); e(0); e(n); Ln.push(X(0), -w[0], z1, X(0), w[0], z1, X(n), -w[n], z1, X(n), w[n], z1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, clayMat(0xf3f4f1, { opacity: 0.78, sub: 0.5, sss: 0.4, rough: 0.45, line: 0 })); m.matrixAutoUpdate = false; m.renderOrder = 6.4; m.frustumCulled = false; R3.scene.add(m);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(Ln, 3)); const ln = new THREE.LineSegments(lg, litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), 1.0)); ln.matrixAutoUpdate = false; ln.renderOrder = 6.45; ln.frustumCulled = false; R3.scene.add(ln);
  onL2(m); onL2(ln); return { m, ln, lens: true, layers: list.length, vN: V.length / 3 / list.length, lN: Ln.length / 3 / list.length }; }
function setPack(p, mat, frac, Hh) { if (p.lens) { const k = Math.floor(frac * p.layers + 1e-6); p.m.matrix.copy(mat); p.m.matrixWorldNeedsUpdate = true; p.ln.matrix.copy(mat); p.ln.matrixWorldNeedsUpdate = true; p.m.geometry.setDrawRange(0, p.vN * k); p.ln.geometry.setDrawRange(0, p.lN * k); return; } const h = Math.max(0.0005, frac * Hh); p.m.matrix.copy(mat).multiply(new THREE.Matrix4().makeScale(1, 1, h)); p.m.matrixWorldNeedsUpdate = true; p.ln.matrix.copy(mat).multiply(new THREE.Matrix4().makeScale(1.001, 1.001, Hh)); p.ln.matrixWorldNeedsUpdate = true; p.ln.geometry.setDrawRange(0, p.per * Math.floor(frac * p.layers + 1e-6)); }
function buildScene() {
  buildGallery(); buildWater(); buildLamps(); CINE.haze.uniforms.uAir.value = 0.018; CINE.haze.uniforms.uWat.value = 0.006;
  for (const n in ARMJ.parts) { const p = ARMJ.parts[n], g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(b64f32(p.p), 3)); g.setIndex(new THREE.BufferAttribute(b64u32(p.i), 1)); g.computeVertexNormals(); ARMGEO[n] = g; }
  TAILG = tailGeo(); TAILSEC = tailSection();
  OBJ.bowls.P = makeBowl("parent", 1); OBJ.bowls.P.gel = makeGel(OBJ.bowls.P); OBJ.bowls.Q = makeBowl("parent", 1); OBJ.bowls.Q.gel = makeGel(OBJ.bowls.Q);
  for (const k of ["A", "B", "C", "D"]) OBJ.tails[k] = makeTail(k); growingTail(OBJ.tails.D);
  { const g = OBJ.tails.D.arm.org.yaw, X = W.ASM, add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); edgeLines(q, 30, 0.5); }, res = clayMat(0xf4f1e6, { opacity: 0.8, side: THREE.DoubleSide, sub: 0.4, rough: 0.3, line: 0 }); for (const [w, d, h, x, y, z] of LEDGE) add(new THREE.BoxGeometry(w, d, h), res, x, y, z); add(new THREE.CylinderGeometry(0.012, 0.012, 0.005, 28).rotateX(Math.PI / 2), res, 0, X.m3.y, 0.0965); add(new THREE.BoxGeometry(X.mot.L, X.mot.W, X.mot.W), clayMat(0x7d828a, { rough: 0.32, sss: 0.1, line: 0 }), 0, X.m3.y, X.m3.z + X.mot.W / 2); }      // the new arm has its third motor on the turntable, not in the base
  SC3.floor = makeFloor(); SC3.pack2 = makeLens(W.SIMT.ply, W.PACK.t);
  OBJ.nb.N = makeNewborn("Feeler");
  for (const p of W.PARTS) OBJ.parts[p.id] = makePart(p);
  // the print: the folded pack grows layer by layer; the bead of the current layer is drawn from the arm programs
  SC3.pack = W.PACK.list ? makeLens(W.PACK.list, W.PACK.t) : makePack(W.PACK.L, W.PACK.W, W.PACK.layers);
  const lm = litLine(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), 1.4);
  SC3.layerLines = []; SC3.beads = []; SC3.hoses = []; const beadM = clayMat(0xdfe3e2, { sub: 0.5, rough: 0.3, line: 0 });
  for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 400), 3)); const l = new THREE.Line(g, lm); l.frustumCulled = false; l.renderOrder = 6.5; R3.scene.add(l); SC3.layerLines.push(onL2(l));
    SC3.beads.push(onL2(dynTube(48, 0.00075, beadM, 6)));
    SC3.hoses.push([onL2(dynTube(28, 0.0036, clayMat(0xf6f3e8, { sub: 0.4, rough: 0.35, line: 0 }), 8)), onL2(dynTube(28, 0.0036, clayMat(0x5d7389, { sub: 0.4, rough: 0.35, line: 0 }), 8))]); }
  // silver traces and the seal in cell 1
  const sm = new THREE.LineBasicMaterial({ color: 0xf2f6fa }); SC3.silver = new THREE.LineSegments(new THREE.BufferGeometry(), sm); SC3.silver.matrixAutoUpdate = false; SC3.silver.frustumCulled = false; R3.scene.add(onL2(SC3.silver));
  SC3.seal = new THREE.Mesh((() => { const w = (W.BN.dam[0] - W.BN.rib) / 2, a = new THREE.BoxGeometry(w, W.BN.dam[1], 0.0122).toNonIndexed(), P = []; for (const q of [-1, 1]) for (let i = 0; i < a.attributes.position.count; i++) P.push(a.attributes.position.getX(i) + q * (w + W.BN.rib) / 2, a.attributes.position.getY(i), a.attributes.position.getZ(i) + 0.0061); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })(), clayMat(0xeef0ec, { opacity: 0.45, sub: 0.5, line: 0, rough: 0.25 })); SC3.seal.matrixAutoUpdate = false; SC3.seal.renderOrder = 6.7; R3.scene.add(onL2(SC3.seal));
  // the rod of arm C (hinged on the tool)
  SC3.rod = dynTube(2, 0.0045, clayMat(0xf4f3f0, { sub: 0.2, rough: 0.35, line: 0 }), 14);
  SC3.cranks = {}; for (const k of ["A", "B", "C"]) SC3.cranks[k] = { bar: dynTube(2, 0.0045, clayMat(0xf4f3f0, { sub: 0.2, rough: 0.35, line: 0 }), 14), cup: (() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0100, 0.012, 20, 1, true).rotateX(Math.PI / 2), clayMat(0xf4f3f0, { sub: 0.3, rough: 0.5, line: 0, side: THREE.DoubleSide })); m.visible = false; R3.scene.add(m); return m; })() };
  buildLabels();
}
/* the gel in a bowl: it fills the trough of the hull up to its level. Its sides are the inner skin below the level; its top is flat */
/* plain lit material: no surface normals in it, so there is nothing that a phone could compute wrong */
function gelMat(hex, op, gain, clip) { const m = litLine(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).convertSRGBToLinear(), transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), gain); if (clip) m.clippingPlanes = clip; return m; }
function makeGel(b) { const base = b.base, { nx, nv, m, inner } = base, grp = new THREE.Group(); b.grp.add(grp);
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), side = new THREE.Mesh(b.full.ig, gelMat(0xcfe0ea, 0.13, 1.0, [clip])); side.renderOrder = 4; grp.add(side);
  const P = new Float32Array(nx * 2 * 3), ix = []; for (let i = 0; i < nx - 1; i++) ix.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(P, 3)); tg.setIndex(ix); const top = new THREE.Mesh(tg, gelMat(0xd9e8f0, 0.3, 1.0)); top.renderOrder = 6; top.frustumCulled = false; grp.add(top);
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
  for (const k of ["A", "B", "C", "D"]) add("tail " + k, (S) => S.tails[k] ? W.toWorld(S.tails[k], [-0.25, 0, 0.33]) : null);
  add("second pair: prints the head", (S) => S.t < W.T.air0 ? [S.P.x, S.P.y, 0.44] : null, "w"); add("parent body", (S) => S.t >= W.T.air0 ? [S.P.x, S.P.y, 0.44] : null, "w"); add("first pair: circuit and arm", () => [W.BENCH.x, W.BENCH.y, 0.44], "w"); add("newborn", (S) => S.nb.N && S.nb.N.mode === "free" ? [S.nb.N.pose.x, S.nb.N.pose.y, S.nb.N.pose.z + 0.42 * S.nb.N.s] : null, "k");
}
const _v = new THREE.Vector3();
/* the title block: no label may lie on it */
function ovRect() { const o = $(".ov"), r = o.getBoundingClientRect(), hr = R3.host.getBoundingClientRect(), R = { x0: r.left - hr.left - 8, y0: r.top - hr.top - 8, x1: r.right - hr.left + 8, y1: r.bottom - hr.top + 8 }; R.hit = (x, y, hw, up) => x + hw > R.x0 && x - hw < R.x1 && y > R.y0 && y - up < R.y1; return R; }
function updateLabels(S) { if (!TEXTON) return; const w = R3.host.clientWidth, h = R3.host.clientHeight, ov = ovRect(), lesson = S.nb.N && S.nb.N.mode === "free";
  for (const L of LABS) { const p = L.fn(S); if (!p || (lesson && L.d.textContent === "newborn")) { L.d.style.display = "none"; continue; } _v.set(...p).project(R3.camera); const x = (_v.x + 1) / 2 * w, y = (1 - _v.y) / 2 * h;
    if (_v.z > 1 || x < 46 || x > w - 46 || y < 30 || y > h - 4 || ov.hit(x, y, 50, 28)) { L.d.style.display = "none"; continue; }
    L.d.style.display = ""; L.d.style.left = x + "px"; L.d.style.top = y + "px"; } }

/* ------------------------------------------------------------------ apply a state */
const FP = [];      // water footprints: [x, y, halfL, halfW, yaw]
const CUT = { bowl: null, tails: [] };      // what the current camera takes away: one bowl (its near side and roof), one tail (its near half)
/* half length and half width of a head where the water stands (z in the frame of the unscaled form) */
function waterline(base, s, z) { const O = base.outer; let L = 0.02, B = 0.02; for (let d = 0; d < base.N; d += 1) if (O[3 * d + 2] <= z) { L = Math.max(L, Math.abs(O[3 * d])); B = Math.max(B, O[3 * d + 1]); } return [s * L, s * B]; }
/* the near half of the skin taken away while the Feed camera looks into a tail: the plane through the middle, the far half stays */
function cutTail(o, k, p) { const cut = CUT.tails.includes(k); o.sec.visible = cut; if (!cut) { o.clip[0].constant = 100; return; } let n = W.rot(p.yaw, [0, 1, 0]); if (n[1] < 0) n = [-n[0], -n[1]]; o.clip[0].normal.set(n[0], n[1], 0); o.clip[0].constant = -(n[0] * p.x + n[1] * p.y); }
/* the first meal: two channels in the floor of the head, from the pouches of tail C to the pouches of the new tail. The silicone in them is drawn; a slow swell runs along with it. Afterwards the channels stay full: A and B never meet, so they stay liquid for the next meal */
function makeMeal() { const n = 96, nr = 8, F = OBJ.bowls.P.base, { nx, nv, inner } = F, a = W.G.forms.parent.a, line = [], T0 = [[-0.203, 0.058, 0.036], [-0.170, 0.074, 0.014], [-0.100, 0.066, 0.016], [-0.050, 0.044, 0.062], [-0.012, 0.032, 0.094]];
  for (let i = 0; i < nx; i++) { const k = i * nv * 3; if (Math.abs(inner[k]) < a - 0.006) line.push([inner[k], inner[k + 2] + 0.0025]); }
  const ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < nr; j++) { const p = i * nr + j, q = i * nr + (j + 1) % nr; ix.push(p, p + nr, q, q, p + nr, q + nr); }
  const tubes = [1, -1].map((sg) => { const P = new Float32Array(n * nr * 3), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, clayMat(sg > 0 ? TONE_A : TONE_B, { sub: 0.4, rough: 0.3, line: 0 })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6.35; R3.scene.add(m); return { sg, P, g, m }; });
  return (S, now) => { const T = W.T, on = S.t > T.feed0; for (const q of tubes) { q.m.visible = on; if (!on) continue; const y = 0.030 * q.sg, both = S.t < T.fd2, W3 = [];
      /* both tails: a tail at the back port and one at the front port see left and right the other way round, so one channel joins A to A */
      if (both) for (const p of T0) W3.push(W.toWorld(S.tails.C, [p[0], q.sg * p[1], p[2]])); for (const [x, z] of line) W3.push(W.toWorld(S.P, [x, y, z])); if (both) for (const p of T0.slice().reverse()) W3.push(W.toWorld(S.tails.D, [p[0], -q.sg * p[1], p[2]]));
      const L = [0]; for (let i = 1; i < W3.length; i++) L.push(L[i - 1] + Math.hypot(W3[i][0] - W3[i - 1][0], W3[i][1] - W3[i - 1][1], W3[i][2] - W3[i - 1][2])); const len = L[L.length - 1] * clamp((S.t - T.feed0) / (0.14 * (T.feed1 - T.feed0)), 0.01, 1); let k = 0; const C = [];
      for (let i = 0; i < n; i++) { const u = len * i / (n - 1); while (k < L.length - 2 && L[k + 1] < u) k++; const w = clamp((u - L[k]) / Math.max(1e-6, L[k + 1] - L[k]), 0, 1); C.push([0, 1, 2].map((c) => lerp(W3[k][c], W3[k + 1][c], w))); }
      const flow = S.t < T.feed1; for (let i = 0; i < n; i++) { const p = C[i], b = C[Math.max(0, i - 1)], c = C[Math.min(n - 1, i + 1)], t = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], tl = Math.hypot(...t) || 1, side = [-t[1] / tl, t[0] / tl, 0], sl = Math.hypot(side[0], side[1]) || 1, ux = side[0] / sl, uy = side[1] / sl, vx = -(t[2] / tl) * uy * 1, up = [uy * t[2] / tl, -ux * t[2] / tl, (ux * t[1] - uy * t[0]) / tl], rr = 0.0052 * (1 + (flow ? 0.28 * Math.sin(2 * Math.PI * (len * i / (n - 1) / 0.13 - now * 0.7)) : 0)) * (i === n - 1 ? 0.3 : 1);
        for (let j = 0; j < nr; j++) { const an = j / nr * 2 * Math.PI, cs = Math.cos(an) * rr, sn = Math.sin(an) * rr, z = 3 * (i * nr + j); q.P[z] = p[0] + ux * cs - up[0] * sn; q.P[z + 1] = p[1] + uy * cs - up[1] * sn; q.P[z + 2] = p[2] - up[2] * sn; } }
      q.g.attributes.position.needsUpdate = true; q.g.computeVertexNormals(); } }; }
function applyState(S, now) {
  const T = W.T; FP.length = 0;
  const near = nearView(S.t), fb = focusBench(S.t); OBJ.bowls.P.setCut(CUT.bowl && !fb); OBJ.bowls.Q.setCut(CUT.bowl && fb);      // a near view shows one pair only
  // tails and their arms
  for (const k in OBJ.tails) { const o = OBJ.tails[k], p = S.tails[k]; if (k === "D") poseGrowing(o, S); if (!p) { if (!(k === "D" && S.nt && S.nt.mode === "exit")) o.grp.visible = false; continue; } o.grp.visible = !near || (Math.abs(p.y - (fb ? W.BENCH.y : S.P.y)) < 0.5);
    o.grp.matrix.copy(poseM(p)); o.grp.matrixWorldNeedsUpdate = true; { const s = k === "D" ? S.nt.s : 1; FP.push([p.x, p.y, -s * (G.tail.length - 0.004), s * 0.158, p.yaw]); } cutTail(o, k, p); if (k === "D" && !S.arms.D) { feedState(o, k, S, now); continue; }
    const a = S.arms[k], printing = !!(a && a.draw && a.key && a.key.layer !== undefined); if (a) { const f = poseArmObj(o.arm, W.tailArmBase(), a.q, a.ext); if (k === "D") shiftArm(o, a.shift); setHead(o.arm, f, a.q, a.ext, printing, (k === "C" && S.t < T.tp0) || (k === "D" && S.t < T.dl0) || (k === "B" && (S.t > T.c1_cure1 - 60 && S.t < T.b4 || S.t > T.b5 && S.t < T.b8))); o.arm.grp.visible = true; } else { const f = poseArmObj(o.arm, W.tailArmBase(), W.FOLD, 0); setHead(o.arm, f, W.FOLD, 0, false); }
    feedState(o, k, S, now);
  }
  // the head of the body
  { const b = OBJ.bowls.P; b.grp.visible = !(near && fb); b.grp.matrix.copy(poseM(S.P)); b.grp.matrixWorldNeedsUpdate = true; { const w = waterline(b.base, 1, W.G.water_z); FP.push([S.P.x, S.P.y, w[0], w[1], S.P.yaw]); } b.gel.set(S.gel);
    for (const l of b.lips.back) l.visible = false; for (const l of b.lips.front) l.visible = !(S.t > T.b2 - 2 && S.t < T.b3 + 2 || S.t > T.b6 - 2 && S.t < T.b7 + 2 || S.t > T.fd1 - 2 && S.t < T.fd2 + 2);
    const c = OBJ.bowls.Q; c.grp.visible = !(near && !fb); c.grp.matrix.copy(poseM(W.BENCH)); c.grp.matrixWorldNeedsUpdate = true; { const w = waterline(c.base, 1, W.G.water_z); FP.push([W.BENCH.x, W.BENCH.y, w[0], w[1], 0]); } c.gel.set(S.gelA); for (const l of c.lips.back) l.visible = false; for (const l of c.lips.front) l.visible = (S.t > T.b1 + 2 && S.t < T.b4 - 2) || (S.t > T.b5 + 2 && S.t < T.b8 - 2) || (S.t > T.ub0 + 2 && S.t < T.dm1 - 2) || (S.t > T.dl0 + 2 && S.t < T.ub3 - 2); }      // a port with a tail in it shows one edge only, the edge of the tail
  // while the newborn opens inside the head, the frosted wall is seen a little clearer, so that the folds can be read through it
  if (OBJ.nb.N && OBJ.nb.N.fpClip) OBJ.nb.N.fpClip.constant = 0.661 * (S.P.x + 0.300) - 0.751 * 0.104;      // only what is still inside the parent: the plane of the slanted port
  FROST.u.uFSig.value = lerp(0.27, 0.045, W.ease((S.t - T.air0 + 60) / 90) * (1 - W.ease((S.t - T.free) / 120)));
  // newborns
  for (const k in OBJ.nb) { const b = OBJ.nb[k], n = S.nb[k]; b.grp.visible = !!n && !(near && (fb || (S.t > T.tp0 && S.t < T.nd0 + 200))); if (!n) continue;
    if (n.mode === "pack") { const z = W.SIM.print.z; b.grp.visible = b.grp.visible && n.print > 0; b.printClip.constant = n.print >= 1 ? 100 : lerp(z[0], z[1], n.print) + 0.001; updateNewborn(b, 0, { sim: { i: 0, u: 0 }, key: "print" }); b.grp.matrix.copy(poseM(n.pose)); b.grp.matrixWorldNeedsUpdate = true; continue; }
    b.printClip.constant = 100;
    if (n.mode === "exit") { updateNewborn(b, 0, { sim: n.sim, key: "x" + n.sim.i + "_" + n.sim.u.toFixed(2) }); b.grp.matrix.copy(poseM(n.pose)); if (n.sim.i >= W.SIM.phase.indexOf(1)) { const g = W.SIM.grow, m = b.fo.geometry.attributes.position.array; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < m.length; i += 21) if (m[i + 2] < W.G.water_z + 0.004 && m[i] + n.sim.back > 0.27) { x0 = Math.min(x0, m[i]); x1 = Math.max(x1, m[i]); y0 = Math.min(y0, m[i + 1]); y1 = Math.max(y1, m[i + 1]); } if (x1 > x0) FP.push([n.pose.x + (x0 + x1) / 2, n.pose.y + (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0]); } }
    else { if (!b.grp.visible) continue; updateNewborn(b, n.f, null, n.pose.z); b.grp.matrix.copy(poseM(n.pose)); const w = n.f < 1 ? [W.growGet("wl", n.f), W.growGet("wb", n.f)] : waterline(b.base, 1, W.G.water_z - n.pose.z); FP.push([n.pose.x, n.pose.y, w[0], w[1], n.pose.yaw]); }
    b.grp.matrixWorldNeedsUpdate = true;
    if (S.gelN > 0.004) { if (!b.gel) b.gel = makeGel(b); b.gel.set(S.gelN); } else if (b.gel) b.gel.set(-1); }
  // the print: pack height, the layer being printed, the beads
  const n3 = S.nb.N, b3 = W.HOME;
  SC3.pack.m.visible = SC3.pack.ln.visible = false;
  beadLines(S); (SC3.meal = SC3.meal || makeMeal())(S, now);
  rodLine(S); crankLine(S, "A"); crankLine(S, "B"); crankLine(S, "C"); if (S.t > T.tp0) { const o = SC3.pack2, on = S.nt && S.nt.mode === "pack" && !(near && fb); o.m.visible = o.ln.visible = !!on; if (on) setPack(o, poseM(S.nt.pose), S.nt.print, 0); } else SC3.pack2.m.visible = SC3.pack2.ln.visible = false; SC3.floor.set(S.lift, !(near && !fb));
  // the circuit: traces, seal
  const b1 = poseM(W.BENCH);
  silverLines(S, b1);
  SC3.seal.visible = S.t > T.c1_se0 && S.t < T.c1_se1 && !(near && !fb); if (SC3.seal.visible) { SC3.seal.matrix.copy(b1).multiply(new THREE.Matrix4().makeTranslation(0, 0, W.BN.tz)).multiply(new THREE.Matrix4().makeScale(1, 1, clamp((S.t - T.c1_se0) / (T.c1_se1 - T.c1_se0), 0.02, 1))); SC3.seal.matrixWorldNeedsUpdate = true; }
  // parts
  if (!SC3.props) SC3.props = makeProps(R3.scene); { const Q = SC3.props; Q.g.visible = S.t > T.lp0 && !(near && !fb); Q.g.matrix.copy(b1).multiply(new THREE.Matrix4().makeTranslation(0, 0, S.lift)); Q.g.matrixWorldNeedsUpdate = true; Q.clip.constant = S.t < T.lp1 ? 0.009 + 0.084 * S.print.links : 9; }
  for (const p of W.PARTS) OBJ.parts[p.id].visible = false;
  for (const q of S.parts) { const mesh = OBJ.parts[q.p.id]; mesh.visible = true; let m;
    m = new THREE.Matrix4().makeTranslation(...q.w).multiply(new THREE.Matrix4().makeRotationZ(q.yawW)); if (q.rot3) m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...q.rot3)));
    if (q.p.id === "pod2" && q.seg.inwall) { if (S.nt && S.nt.mode !== "pack") m = podInTail(S.nt); } else if (q.seg.inwall && n3 && n3.mode !== "pack") m = podIn(OBJ.nb.N, n3);
    if (mesh.userData.pre) { m.multiply(mesh.userData.pre); mesh.userData.clip.constant = S.t < T.lp1 ? 0.009 + 0.084 * S.print.links : 9; }
    if (near && (q.seg.frame === "b0" || q.seg.frame === "tB" && S.t < T.b1 + 200) !== fb) mesh.visible = false; if (near && q.p.id === "pod" && S.t > T.tp0 && S.t < T.nd0 + 200 || near && q.p.id === "pod2" && fb) mesh.visible = false;
    mesh.matrix.copy(m); mesh.matrixWorldNeedsUpdate = true; }
  // water footprints
  for (let i = 0; i < 16; i++) { const f = FP[i]; if (f) { WMASK.uFP.value[i].set(f[0], f[1], f[2], f[3]); WMASK.uFQ.value[i].set(Math.cos(f[4]), Math.sin(f[4])); } else WMASK.uFP.value[i].set(0, 0, 0, -1); }
}
/* the pod lies in the floor of the newborn and moves with that patch of the wall */
function podIn(b, n) { if (b.fold.visible) { const NV = FNV(), M0 = b.fM, mid = FOLD.nu - 1, P = (u) => { const d = 3 * (u * NV + b.podV); return new THREE.Vector3(M0[d], M0[d + 1], M0[d + 2] - (b.fz || 0)); }; if (b.podV === undefined) { const { A, n: N, nv, J } = FOLD, k0 = 3 * (N * (J.frames + J.grown - 1) + (mid / 2 | 0) * nv); let z = 9; for (let v = 0; v < nv; v++) if (A[k0 + 3 * v + 2] < z) { z = A[k0 + 3 * v + 2]; b.podV = 2 * v; } } const a = P(mid - 8), c = P(mid + 8), m = P(mid).add(a).add(c).multiplyScalar(1 / 3), dx = Math.abs(c.x - a.x) < 0.02 ? 0.02 : c.x - a.x; return poseM(n.pose).multiply(new THREE.Matrix4().makeTranslation(m.x, m.y, m.z + 0.006)).multiply(new THREE.Matrix4().makeRotationY(-clamp(Math.atan((c.z - a.z) / dx), -0.6, 0.6))); }
  const { nx, nv } = b.base, i = b.base.podI ?? (b.base.podI = (() => { let k = 0; while (k < nx - 1 && b.base.uv[2 * k * nv] < G.fold2.pod_at * 0.4697) k++; return k; })()), P = (ii) => { const d = 3 * ii * nv; return new THREE.Vector3((b.out.o[d] + b.out.i[d]) / 2, 0, (b.out.o[d + 2] + b.out.i[d + 2]) / 2); }, a = P(i - 5), c = P(i + 5), m = P(i);
  return poseM(n.pose).multiply(new THREE.Matrix4().makeTranslation(m.x, 0, m.z + 0.004)).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(c.z - a.z, c.x - a.x))); }
/* for the tail only: a rod from the tool of arm C to the valve. The head comes out without it */
function rodLine(S) { const a = S.arms.C, tl = S.tails.C, n = S.nt, R = SC3.rod; if (!n || n.mode !== "exit" || !a || !tl || S.rod < 0.02) { R.visible = false; return; } const p = W.toWorld(tl, W.fkArm(a.q, a.ext).tip), v = W.toWorld(HP(S.t), n.sim.valve), k = Math.min(1, S.rod * 1.02); R.userData.set([0, 0.5, 1].map((u) => [0, 1, 2].map((i) => lerp(p[i], v[i], u * k)))); }
const FEEDTAIL = "C";      // the Feed camera looks into tail C, the one that prints the head
function feedState(o, k, S, now) {
  const F = o.feed, T = W.T, Fd = W.G.feed, pr = true, printing = S.t > T.hp0 && S.t < T.hp1 || S.t > T.tp0 && S.t < T.tp1;
  // what one pouch still holds: filled once, drawn down by the head print (whole_geom.json feed)
  const refill = (u, a) => u * (1 - clamp((S.t - a) / 1800, 0, 1));      // tail C is filled again before each job (by hand)
  const used = k === "D" ? Fd.pouch.each_mL - Fd.squeeze.meal.mL_each * (S.meal || 0) : k === "C" && S.t > T.tcure1 - 7200 ? Math.max(refill(W.SIMT.mL / 2, T.tcure1 - 7200), Fd.squeeze.meal.mL_each * (S.meal || 0)) : k === "C" && S.t > T.tp0 - 2400 ? Math.max(refill(Fd.head.per_component_mL, T.tp0 - 2400), W.SIMT.mL / 2 * clamp((S.t - T.tp0) / (T.tp1 - T.tp0), 0, 1)) : k === "C" ? Fd.head.per_component_mL * clamp((S.t - T.hp0) / (T.hp1 - T.hp0), 0, 1) : W.ASM.mL / 4 * clamp((S.t - T.lp0) / (T.lp1 - T.lp0), 0, 1);
  const left = Fd.pouch.each_mL - used, frac = left / Fd.pouch.each_mL; o.feedInfo = { left, frac, printing, pr };
  F.set(clamp(frac, 0, 1));      // a pouch that empties goes flat, and the air cushion over it fills the place
}
const _lp = new THREE.Vector3();
function beadLines(S) {
  const T = W.T; let i = 0;
  for (const k of ["A", "B", "C", "D"]) { const l = SC3.layerLines[i], bd = SC3.beads[i], hs = SC3.hoses[i]; i++; const a = W.ARMS[k], tl = S.tails[k], arr = l.geometry.attributes.position.array; let n = 0;
    const st = S.arms[k]; const cur = st && st.key && st.key.layer < 1000 && st.draw ? st.key.layer : -1;
    if (cur >= 0 && tl) { const nz = (p, bar) => W.toWorld(tl, bar ? [p[0] + bar, p[1], p[2] - W.BN.drop] : p); if (st.key.bar) st.tipW = nz(st.tip, st.key.bar); for (const kk of a.prog) { if (kk.t > S.t) break; if (kk.layer === cur && kk.draw && n < 398) { const w = nz(kk.p, kk.bar); arr.set([w[0], w[1], w[2] + 0.001], 3 * n); n++; } } if (n) { arr.set(st.tipW, 3 * n); n++; } }
    l.geometry.setDrawRange(0, n); l.geometry.attributes.position.needsUpdate = true; l.visible = n > 1;
    // the last stretch of the bead as a round bead, 1.5 mm (the macro inset shows it at its size)
    if (n > 1) { const pts = [], n0 = Math.max(0, n - 48); for (let q = n0; q < n; q++) pts.push([arr[3 * q], arr[3 * q + 1], arr[3 * q + 2] - 0.00025]); bd.userData.set(pts); } else bd.visible = false;
    // the two hoses from the manifold in the tail to the mixer on the head, one for each component
    const mx = OBJ.tails[k].arm.mix; if (tl && st && mx && mx.g.visible && OBJ.tails[k].grp.visible) { const fk = st.fk, top = [st.tip[0], st.tip[1], st.tip[2] + mx.top], yawH = st.q[0];
      for (let h = 0; h < 2; h++) { const sg = h ? -1 : 1, off = W.rot(yawH, [0, sg * 0.004, 0]), P0 = OBJ.tails[k].feed.out[h], c = new THREE.CatmullRomCurve3([P0, [P0[0] + 0.05, sg * 0.05, 0.02], [fk.B ? fk.B[0] : -0.147, sg * 0.062, 0.03], [fk.S[0] - 0.01, fk.S[1] + sg * 0.012 - 0.03, fk.S[2] + 0.06], [fk.E[0], fk.E[1] + sg * 0.01, fk.E[2] + 0.035], [fk.W[0], fk.W[1] + sg * 0.008, fk.W[2] + 0.04], [top[0] + off[0], top[1] + off[1], top[2] + 0.02], [top[0] + off[0], top[1] + off[1], top[2] - 0.004]].map((p) => new THREE.Vector3(...W.toWorld(tl, p))), false, "centripetal");
        const pts = []; for (let j = 0; j <= 28; j++) { c.getPoint(j / 28, _lp); pts.push([_lp.x, _lp.y, _lp.z]); } hs[h].userData.set(pts); } } else { hs[0].visible = hs[1].visible = false; } }
}
function silverLines(S, b1) { const T = W.T; if (S.t < T.c1_tr0 || S.t > T.c1_se1 || (CAM !== "overview" && CAM !== "follow" && !focusBench(S.t))) { SC3.silver.visible = false; return; }
  const pts = [], zt = W.BN.tz + W.BN.board[2] + 0.0003, a = W.G.forms.parent.a; for (const k of ["A", "B"]) { const sg = k === "A" ? 1 : -1, loc = (p) => [sg * (p[0] - a), sg * p[1], zt]; let prev = null; for (const kk of W.ARMS[k].prog) { if (kk.t > S.t) break; if (kk.draw === "silver") { const p = loc(kk.p); if (prev) pts.push(...prev, ...p); prev = p; } else prev = kk.p ? loc(kk.p) : null; }
    const st = S.arms[k]; if (st && st.draw === "silver" && prev) pts.push(...prev, ...loc(st.tip)); }
  SC3.silver.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); SC3.silver.matrix.copy(b1); SC3.silver.matrixWorldNeedsUpdate = true; SC3.silver.visible = pts.length > 0; }
/* which pair the near cameras look at: the bench while it works on something new, else the head that is being printed and born */
function focusBench(t) { const T = W.T; return t < T.c1_se1 + 60 || (t > T.c1_cure1 - 60 && t < T.b1 + 60) || (t > T.lp0 - 40 && t < T.lp0 + 0.8 * (T.lp1 - T.lp0)) || (t > T.lc1 - 60 && t < T.as1 + 12) || (t > T.fl0 - 60 && t < T.dl0 + 20); }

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
const HP = (t) => t > W.T.rest ? W.PREST : t > W.T.P0 && STATE ? STATE.P : W.HOME, HM = () => W.HOME;
const following = (t) => (t > W.T.free + 60 && t < W.T.tp0) || t > W.T.d_free + 60;      // times when the birth view goes with the bodies
const growing = (t) => t > W.T.free + 60 && t < W.T.grown + 240 && STATE && STATE.nb.N && STATE.nb.N.mode === "free";
const nearView = () => false;      // no view hides a body: what is in the tank stays in the picture
const WK = () => STATE && STATE.t > W.T.nd0 + 200 && STATE.nb.N ? STATE.nb.N.pose : STATE && !focusBench(STATE.t) ? HP(STATE.t) : W.BENCH, climbing = (t) => t > W.T.dm1 - 60 && t < W.T.dl0 + 20, tailOut = (t) => t > W.T.tp0 && t < W.T.d_free + 60, eating = (t) => t > W.T.fd1 - 60 && t < W.T.fd2 + 30;
const workPts = () => { const h = WK(); return boxPts(h.x - 0.66, h.x + 0.66, h.y - 0.2, h.y + 0.2, 0, 0.42); };
const tailPts = (p) => [W.toWorld(p, [0, 0.15, 0.28]), W.toWorld(p, [0, -0.15, 0]), W.toWorld(p, [-0.54, 0.05, 0]), W.toWorld(p, [-0.54, -0.05, 0.1])];
const tall = () => R3.camera.aspect < 1.1;
const FOLLOW = { x: 0.2, y: -0.98 };
const CAMS = {
  overview: () => { const S = STATE; if (!S) return fitCam([0.1, -0.86, 0.5], workPts()); const pts = [...bodyPts(S.P, 0.47, 0.2, 0.41), ...bodyPts(W.BENCH, 0.47, 0.2, 0.41), ...tailPts(S.tails.A), ...tailPts(S.tails.B), ...tailPts(S.tails.C), ...(S.tails.D ? tailPts(S.tails.D) : [])], n = S.nb.N; if (S.nt && S.nt.mode === "exit") pts.push([S.nt.pose.x + 0.6, S.nt.pose.y, 0]);
    if (n && n.mode === "free") pts.push(...bodyPts(n.pose, 0.47 * n.s, 0.2 * n.s, 0.4 * n.s)); if (n && n.mode === "exit") pts.push([W.HOME.x + 1.15, W.HOME.y, 0]);
    const up = n && n.mode === "free"; return fitCam(tall() ? [0.1, -0.6, 0.8] : up ? [0.08, -0.72, 0.69] : [0.1, -0.84, 0.5], pts, { fill: 0.93, fillV: 0.88, fov: tall() ? 30 : 20 }); },
  close: () => STATE && eating(STATE.t) ? fitCam(tall() ? [0.1, -0.7, 0.75] : [0.12, -0.86, 0.5], [...tailPts(STATE.tails.C), ...bodyPts(STATE.P, 0.45, 0.19, 0.39), ...tailPts(W.dockAt(STATE.P, "front"))], { fill: 0.92, fillV: 0.8 }) : fitCam(tall() ? [0.2, -0.7, 0.75] : [0.16, -0.8, 0.62], STATE && climbing(STATE.t) ? boxPts(WK().x - 0.36, WK().x + 0.80, WK().y - 0.15, WK().y + 0.15, 0.0, 0.36) : STATE && STATE.t > W.T.dr1 && STATE.t < W.T.as1 + 12 ? boxPts(WK().x - 0.30, WK().x + 0.30, WK().y - 0.15, WK().y + 0.15, 0.02, 0.33) : boxPts(WK().x - 0.44, WK().x + 0.44, WK().y - 0.2, WK().y + 0.2, 0, 0.36), { fill: 0.98, fillV: 1.05 }),
  feed: () => { if (STATE && eating(STATE.t)) return CAMS.close(); const tl = STATE ? STATE.tails.C : W.dockAt(W.HOME, "back"), pts = [...tailPts(tl), W.toWorld(tl, [0.24, 0.1, 0]), W.toWorld(tl, [0.24, -0.1, 0.32])]; return fitCam([0.3, -1, tall() ? 0.8 : 0.5], pts, tall() ? { fill: 0.9, fillV: 0.6, shift: [0, 0.3] } : { fill: 0.84, fillV: 0.76, shift: [0.1, 0.14] }); },
  birth: () => { const t = STATE ? STATE.t : 0, h = HP(t); if (growing(t)) return CAMS.grow(); if (t < W.T.hp1 + 60) return fitCam([0.88, -0.36, tall() ? 0.36 : 0.25], boxPts(h.x - 0.08, h.x + 0.47, h.y - 0.17, h.y + 0.17, 0.02, 0.37), { fill: 0.9, fillV: 0.9 });      // while it is printed: in through the open port, over the lip, down to the gel
    if (following(t)) return CAMS.follow(); const T = W.T, w = t < T.free + 60 ? W.ease((t - T.s1a - 60) / 200) : 0, dir = (tall() ? [0.35, -0.8, 0.5] : [0.3, -0.92, 0.34]).map((v, i) => lerp(v, [0.80, -0.62, 0.21][i], w));      // as the bow shows, the view goes round to the front, so that one looks into both openings, the parent's and the newborn's
    return fitCam(dir, boxPts(h.x - 0.62 + 0.12 * w, h.x + 1.12 - 0.17 * w, h.y - 0.2, h.y + 0.2, 0, 0.4), { fill: 0.94, fillV: 0.8 }); },
  // growing up: near the newborn, from before the bow and the open side, so that one looks into its front opening; the parent stands behind it
  grow: () => { const S = STATE, n = S.nb.N, d = W.rot(n.pose.yaw, [0.70, -0.66, 0]), u = W.ease((S.t - W.T.free - 60) / 240), pts = bodyPts(n.pose, 0.47 * n.s, 0.2 * n.s, 0.4 * n.s); pts.push(W.toWorld(S.P, [0.30, 0, 0.38]), W.toWorld(S.P, [-0.10, 0, 0.0]));
    return fitCam([lerp(0.80, d[0], u), lerp(-0.62, d[1], u), tall() ? 0.42 : 0.24], pts, { fill: 0.84, fillV: 0.74 }); },
  follow: () => { const S = STATE; if (!S) return fitCam([-0.3, -0.74, 0.6], workPts()); if (S.t > W.T.nd0 + 200) return fitCam([0.3, -0.85, tall() ? 0.75 : 0.42], [...bodyPts(S.nb.N.pose, 0.45, 0.19, 0.39), ...tailPts(S.tails.D)], { fill: 0.8, fillV: 0.7 }); const n = S.nb.N && S.nb.N.mode === "free" ? S.nb.N : null, pts = [...bodyPts(S.P, 0.45, 0.19, 0.39), ...tailPts(S.tails.C)];
    if (n) pts.push(...bodyPts(n.pose, 0.45 * n.s, 0.19 * n.s, 0.39 * n.s)); if (S.tails.D) pts.push(...tailPts(S.tails.D));
    return fitCam([0.12, -0.8, tall() ? 0.9 : 0.62], pts, { fill: 0.8, fillV: 0.72 }); },
  section: () => { const S = STATE, h = S && !focusBench(S.t) ? S.P : W.BENCH, d = W.rot(h.yaw, [0.02, -1, 0.0]), out = S && S.nb.N && S.nb.N.mode === "exit" ? 0.5 : 0; return fitCam([d[0], d[1], 0.09], boxPts(-0.76, 0.76 + out, -0.05, 0.05, 0, 0.42).map((q) => W.toWorld(h, q)), { fill: 0.92, fillV: 0.8 }); },
};
function setCam(name, snap = false) { if (!CAMS[name]) return; CAM = name; camGoal = CAMS[name](); document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === name)); if (snap) CAMSNAP = true; CAMMOVE = true; setCut(); $("#vp").classList.toggle("ovlow", name === "overview"); }
function setCut() { CUT.bowl = CAM === "section"; CUT.tails = CAM === "feed" ? (STATE && eating(STATE.t) ? ["C", "D"] : [FEEDTAIL]) : []; }      // the bodies stay whole; only the section takes the near half away
function setText(v) { TEXTON = v; $("#vp").classList.toggle("notext", !v); const b = $("#txtBtn"); b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); if (!v) for (const L of LABS) L.d.style.display = "none"; }
/* clear or frosted: the near skins, the surface of the water, the dust and the glass go to layer 3 and are drawn after the picture of the inside has been taken */
/* which side of a mesh looks out: the sign of its volume about its middle */
function outSide(g) { const p = g.attributes.position.array, ix = g.index.array, c = [0, 0, 0], n = p.length / 3; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) c[k] += p[i + k] / n; let V = 0;
  for (let i = 0; i < ix.length; i += 3) { const a = 3 * ix[i], b = 3 * ix[i + 1], d = 3 * ix[i + 2], ax = p[a] - c[0], ay = p[a + 1] - c[1], az = p[a + 2] - c[2], bx = p[b] - c[0], by = p[b + 1] - c[1], bz = p[b + 2] - c[2], dx = p[d] - c[0], dy = p[d + 1] - c[1], dz = p[d + 2] - c[2]; V += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx); }
  return V >= 0 ? THREE.FrontSide : THREE.BackSide; }
function setSkin(v) {
  v = !!v && R3.renderer.capabilities.isWebGL2; FROST.on = v; FROST.u.uFrost.value = v ? 1 : 0;
  const late = (o) => { if (v) { o.layers.enable(3); o.layers.disable(0); } else { o.layers.enable(0); o.layers.disable(3); } }, side = (m, sd) => { if (m.side !== sd) { m.side = sd; m.needsUpdate = true; } };
  for (const s of FROST.shells) { const o = s.out ?? (s.out = outSide(s.near.geometry)), i = o === THREE.FrontSide ? THREE.BackSide : THREE.FrontSide; late(s.near); side(s.near.material, v ? o : THREE.DoubleSide); s.near.material.depthWrite = v || !!s.tail; s.near.material.roughness = v ? 0.5 : s.tail ? 0.2 : 0.13;
    s.far.material.userData.U.uSide.value = v ? 1 : 0; if (s.tail) { s.far.visible = v; side(s.far.material, i); } else side(s.far.material, v ? i : THREE.DoubleSide); }
  for (const m of FROST.arms) { m.opacity = v ? 0.9 : 0.16; m.depthWrite = v; }      // behind a frosted wall the clear links of an arm would vanish: there they are drawn milky
  for (const o of [WATER.surf, GAL.pts, ...GAL.walls]) late(o); for (const l of [...LAMPS, R3.bounce, SC3.key]) l.layers.enable(3); CINE.vcam.layers.enable(3);
  document.querySelectorAll("[data-skin]").forEach((b) => { const on = (b.dataset.skin === "frosted") === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  try { localStorage.setItem("bnm-skin", v ? "frosted" : "clear"); } catch (e) { /* the choice is not kept */ }
}
function setAuto(v) { AUTO = v; $("#autoCam").classList.toggle("on", v); $("#autoCam").setAttribute("aria-pressed", String(v)); }
function autoCam(S) { const T = W.T, t = S.t; let want = "overview";
  if (t < 36) want = "overview"; else if (t < T.c1_se1 + 50) want = "close"; else if (t < T.hp0 + 400) want = "overview"; else if (t < T.c1_cure1 - 3600) want = "feed"; else if (t < T.c1_cure1 - 60) want = "close"; else if (t < T.b1 + 20) want = "close"; else if (t < T.b2 - 20) want = "overview"; else if (t < T.b3 + 30) want = "close"; else if (t < T.lp0) want = "overview"; else if (t < T.lp0 + 0.78 * (T.lp1 - T.lp0)) want = "close"; else if (t > T.lp1 + 600 && t < T.hp1 + 30) want = "birth"; else if (t < T.bi0 - 60) want = "overview"; else if (t < T.grown + 200) want = "birth"; else if (t < T.tp0) want = "overview"; else if (t < T.b5 - 20) want = "close"; else if (t < T.b6 - 10) want = "overview"; else if (t < T.b7) want = "close"; else if (t < T.lc1) want = "overview"; else if (t < T.as1 + 10) want = "close"; else if (t < T.d_air0 - 60) want = "overview"; else if (t < T.d_free + 40) want = "birth"; else if (t < T.fd1 - 50) want = "overview"; else if (t < T.fd2) want = "feed"; else if (t < T.fl0 + 60) want = "overview"; else if (t < T.fl1 + 10) want = "close"; else if (t < T.dm1 - 60) want = "overview"; else if (t < T.dl0 + 20) want = "close"; else if (t < T.nd1 - 200) want = "overview"; else if (t < T.lap0) want = "follow"; else if (t < T.lap1) want = "overview"; else want = "follow";
  if (want !== CAM) setCam(want); }
const CAMV = { p: new THREE.Vector3(), t: new THREE.Vector3(), gp: new THREE.Vector3(), gt: new THREE.Vector3() };
function damp(cur, goal, vel, tau, dt) { for (const a of ["x", "y", "z"]) { const om = 2 / tau, x = om * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur[a] - goal[a], tmp = (vel[a] + om * ch) * dt; vel[a] = (vel[a] - om * tmp) * ex; cur[a] = goal[a] + (ch + tmp) * ex; } }
function stepCam(dt) { if (!camGoal) return; setCut(); if (!(AUTO || CAMMOVE || CAMSNAP)) return; const c = R3.camera, tg = R3.controls.target, V = CAMV; camGoal = CAMS[CAM]();
  V.gt.set(...camGoal.t); V.gp.set(...camGoal.p); if (camGoal.fov && Math.abs(c.fov - camGoal.fov) > 0.01) { c.fov = CAMSNAP ? camGoal.fov : c.fov + (camGoal.fov - c.fov) * Math.min(1, dt * 3); c.updateProjectionMatrix(); }
  if (CAMSNAP) { c.position.copy(V.gp); tg.copy(V.gt); V.p.set(0, 0, 0); V.t.set(0, 0, 0); CAMSNAP = false; return; }
  damp(c.position, V.gp, V.p, 1.2, dt); damp(tg, V.gt, V.t, 1.0, dt); }      // a chosen view goes on following until a hand turns the camera

/* ------------------------------------------------------------------ timeline, lanes */
function renderTrack() {
  const tr = $("#track"); tr.innerHTML = '<div class="stg2" id="stg2"></div><div class="ph" id="ph"></div>';
  const s2 = $("#stg2"); for (const s of TL.stages) { const d = document.createElement("div"); d.className = "seg"; d.style.flex = String(s.d1 - s.d0); d.textContent = s.name; d.title = s.text; d.onclick = (e) => { e.stopPropagation(); TL.T = s.d0 + 0.02; }; s2.appendChild(d); }
  const ln = $("#lanes"); ln.innerHTML = ""; const names = { body: "first pair", body2: "second pair", ow: "open water" };
  for (const k of ["body", "body2", "ow"]) { const n = document.createElement("div"); n.className = "ln"; n.textContent = names[k]; ln.appendChild(n);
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
function renderReadouts(S) {
  const T = W.T, t = S.t, rows = [], sec = (h) => rows.push((rows.length ? "</div>" : "") + `<div class="rg"><h4>${esc(h)}</h4>`), row = (k, v, u = "") => rows.push(`<div class="rr"><span>${esc(k)}</span><span>${v}${u ? `<em>${esc(u)}</em>` : ""}</span></div>`);
  sec("time"); row("Real time", hms(t)); row("Stage", esc(stageAt(TL.T).name));
  sec("the two pairs"); row("First pair", t > T.b1 && t < T.b4 || t > T.b5 && t < T.b8 || t > T.ub0 && t < T.dm1 || t > T.dl0 && t < T.ub3 ? "1 head, 1 tail" : "1 head, 2 tails"); row("Second pair", t > T.fd1 && t < T.fd2 ? "1 head, 1 tail, the new tail" : "1 head, 1 tail"); row("Gel, first pair", S.gelA > 0.003 ? f0(S.gelA * 1000) : "none: dry", S.gelA > 0.003 ? "mm" : ""); row("Gel, second pair", f0(S.gel * 1000), "mm");
  if (t < T.c1_cure1 + 100) { sec("circuit"); const placed = W.PARTS.filter((q) => q.placed && t >= q.placed).length, PS = W.BAKE.stats || {}; row("Parts in place", placed, "of " + W.PARTS.filter((q) => q.placed).length); const g = W.GRIPS.find((q) => t >= q.t0 && t < q.t1); row("Vacuum", g ? "on, arm " + g.arm + ": " + (g.wide ? "10.6" : "up to 0.42") + " N" : "off"); if (g) { const p = W.PARTS.find((q) => q.id === g.part); row("Weight on the cup", (p.mass * 9.81 < 0.1 ? f1(p.mass * 9810) + " mN" : f2(p.mass * 9.81) + " N")); } if (PS.circuit) row("Largest shoulder torque (simulated)", f2(PS.circuit.tau[1]), "N m"); row("Pod", t < T.c1_se0 ? "not yet" : t < T.c1_cure1 ? "seal cures, " + hm(T.c1_cure1 - t) + " left" : "two pods: to the platform of tail B"); }
  if (t >= T.hp0 && t < T.bi0) { const fi = OBJ.tails.C.feedInfo || {}, NL = W.PACK.layers; sec("print"); row("Head print", f0(S.print.head * 100), "%"); row("Layer", S.print.head < 1 ? Math.min(NL, 1 + Math.floor(S.print.head * NL)) + " of " + NL : "done"); row("Pod", t < T.c1_cure1 ? "on the bench" : t < T.pod_pressed ? "with tail B" : "in the wall"); row("Left in each pouch", f0(fi.left ?? G.feed.pouch.each_mL), "of " + G.feed.pouch.each_mL + " mL");
    row("Bead, flow", "1.5 mm, " + G.feed.Q_mL_min, "mL/min"); row("Air on the pouches", f0(G.feed.squeeze.total_kPa), "kPa"); row("Mixer residence", f0(G.feed.squeeze.residence_s), "s"); if (t > T.hp1) row("Cure", hm(T.cure1 - t) + " left"); }
  const n = S.nb.N;
  if (n && t >= T.air0) { sec("newborn"); row("Air", f0(n.f * 100), "%"); row("Size", f0(n.s * 100), "% of full");
    if (n.mode === "exit") { const q = n.sim; row("Air in the wall", f1(q.V), "L"); row("Outside the port", f0(100 * q.out), "%"); row("Push of the arm (computed)", f1(q.F), "N");  row("Parent body has backed", f0(q.back * 1000), "mm"); row("Source", "soft sheet, computed"); }
    else { if (t < T.grown) { row("Air in the wall", f1(n.f * W.SIM.VF), "L of " + f1(W.SIM.VF)); row("Height", f0(1000 * W.growGet("H", n.f)), "mm"); } row("Folds", n.f >= 1 ? "open: the skin is taut" : f0(100 * openShare(n.f)) + "% open"); row("Now", n.docked ? (t > T.lap0 && t < T.lap1 ? "swims the first lap with the new tail" : "docked to the new tail") : t > T.nm0 && t < T.nm1 ? "crosses to the other side" : t > T.fill0 ? "takes in gel" : t < T.P0 ? "floats free" : t < T.rest ? "swims beside the parent body" : "rests beside the parent body"); if (t < T.park) row("Air comes from", "the own small pump"); } }
  if (S.nt) { const q = S.nt; sec("new tail"); if (q.mode === "pack") { row("Shell print", f0(q.print * 100), "%"); row("Silicone", W.SIMT.mL, "mL"); if (t > T.tp1) row("Cure", hm(T.tcure1 - t) + " left"); } else if (q.mode === "exit") { row("Outside the port", f0(100 * q.sim.out), "%"); row("Force of arm C (estimate)", t < T.d_pushEnd ? f2(q.sim.F) : "0", "N of 4.9"); } else { row("Size", f0(q.s * 100), "% of full"); row("Now", t < T.d_park ? "grows with the own pump" : t < T.d_sink ? "takes in water and settles" : t < T.fd1 ? "on the way to the first meal" : t < T.fd2 ? "takes in silicone: " + f0(2 * G.feed.squeeze.meal.mL_each * (S.meal || 0)) + " of " + 2 * G.feed.squeeze.meal.mL_each + " mL" : t < T.dm0 ? "waits for the floor" : t < T.dm1 ? "on the way to the arm" : t < T.cl0 ? "docked at the first head" : t < T.cl1 ? "the arm moves in" : t < T.nd1 ? "on the way to the new head" : t < T.lap0 ? "docked: complete" : t < T.lap1 ? "swims the first lap" : "lays the first line of the next head"); } }
  if (t > T.fl0 && t < T.dl0 + 60) row("Floor of the first head", f0(S.lift * 1000), "mm up");
  sec("water"); row("Depth", "95.5", "mm");
  sec("overlap test"); const pc = CHK && CHK.pen ? CHK.pen : null; row("Worst over the run", pc ? f1(pc.worst_mm) : "-", "mm");
  $("#ro").innerHTML = rows.join("") + "</div>";
}
/* how far the folds are open: the mean width of a pleat over its width in the full form */
const openShare = (f) => { const b = OBJ.nb.N, a = b && b.fo.geometry.attributes.aLimp.array; if (!a || !b.fold.visible) return f; let m = 0; for (let i = 0; i < a.length; i += 5) m += a[i]; return clamp(1 - m / Math.ceil(a.length / 5) / 1.12, 0, 1); };
function growDepth(F, s) { const g = F.grow; let i = 1; while (i < g.s.length - 1 && g.s[i] < s) i++; return lerp(g.overlap_along_mm[i - 1], g.overlap_along_mm[i], clamp((s - g.s[i - 1]) / (g.s[i] - g.s[i - 1]), 0, 1)); }
function lessonName(n) { return n.docked ? "docked" : n.mode === "exit" ? "on the way out" : "own pump"; }
function renderOverlay(S) { const st = stageAt(TL.T), e = lastEvent(S.t); $("#ovStage").textContent = st.name; $("#ovStep").textContent = e ? e.text : st.text; $("#ovClock").innerHTML = hms(S.t) + " <span>real time</span>";
  $("#tlClock").textContent = hms(S.t) + " of " + hms(W.total);
  const cells = [["First pair", "body"], ["Second pair", "body2"], ["Open water", "ow"]].map(([n, k]) => { const a = W.LANES[k].filter((s) => s.t0 <= S.t && S.t < s.t1).map((s) => s.label); return `<div><b>${n}</b> · ${esc(a.join("; ") || "idle")}</div>`; });
  $("#code").innerHTML = cells.join(""); }
/* five side views of the computed newborn at one scale: the lines are its creases */
function growthStrip() { const { A, n, nu, nv, J } = FOLD, ages = [0, 0.2, 0.45, 0.7, 1].map((u) => lerp(J.V0 / J.VF, 1, u)), W0 = 300, pad = 5, cell = (W0 - pad * 6) / 5, k = cell / 0.96, H0 = 0.40 * k + 18, zb = H0 - 12; let out = "";
  ages.forEach((f, a) => { const g = W.growAt(f), i = Math.min(J.grown - 1, Math.round(g)), o = 3 * n * (J.frames + i), x0 = pad + a * (cell + pad) + cell / 2, z0 = J.grow.zmin[i], P = (u, v) => { const d = o + 3 * (u * nv + v); return [x0 + A[d] * k, zb - (A[d + 2] - z0) * k, A[d + 1]]; }; let d = "";
    for (let v = 0; v < nv; v += 4) { let on = false; for (let u = 0; u < nu; u++) { const q = P(u, v); if (q[2] > 0.004) { on = false; continue; } d += (on ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); on = true; } }
    for (let u = 0; u < nu; u += 10) { let on = false; for (let v = 0; v <= nv; v += 1) { const q = P(u, v % nv); if (q[2] > 0.004) { on = false; continue; } d += (on ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); on = true; } }
    out += `<path d="${d}" fill="none" stroke="#e8e8e4" stroke-width="0.35" stroke-opacity="0.75"/><text x="${x0}" y="${H0 - 1}" text-anchor="middle" font-size="8" fill="#8e8d87" font-family="monospace">${(f * J.VF).toFixed(1)} L</text>`; });
  return `<svg viewBox="0 0 ${W0} ${H0.toFixed(0)}" width="100%" role="img" aria-label="The computed newborn at five ages, side view, one scale" style="display:block;margin:2px 0 8px">${out}</svg>`; }
/* the folded body afloat in the gel: length and width */
const FOLDBOX = () => { const { A, n, J } = FOLD, f = J.phase.indexOf(1), b = [9, -9, 9, -9]; for (let i = 0; i < n; i++) { const k = 3 * (f * n + i); b[0] = Math.min(b[0], A[k]); b[1] = Math.max(b[1], A[k]); b[2] = Math.min(b[2], A[k + 1]); b[3] = Math.max(b[3], A[k + 1]); } return [b[1] - b[0], b[3] - b[2]]; };
let TAB = "checks";
function renderProps() {
  const el = $("#props"); let h = "";
  if (TAB === "checks") { if (!CHK) h = '<p class="empty">checks.json did not load</p>'; else { for (const g of CHK.groups) { h += `<div class="ckh">${esc(g.name)}</div>`; for (const c of g.items) h += `<div class="ckrow"><span class="k ${c.k}">${esc({ ok: "ok", no: "no", open: "open", pre: "pres." }[c.k] || c.k)}</span><span>${esc(c.text)}</span></div>`; } } }
  else if (TAB === "parts") { h += '<div class="ckh">Every part: source and destination</div>'; const seen = new Set(); for (const p of W.PARTS) { const key = p.kind.replace(/\d+$/, ""); if (seen.has(key)) continue; seen.add(key); h += `<div class="ckrow"><span class="k pre">${p.elec ? (p.sealed ? "pod" : "elec") : "part"}</span><span>${esc(p.kind)}: from ${esc(p.src || "-")} to ${esc(p.dst || "-")}</span></div>`; } }
  else if (TAB === "feed") { const F = G.feed, q = F.squeeze, k = q.sections_kPa, Pc = F.pouch, lay = f0(F.head.total_h * 60 / W.PACK.layers), d = F.materials.DS30;
    h += '<div class="ckh">Feed of the silicone (Dragon Skin 30)</div>' + [["What a tail carries", "two soft pouches (A and B), each quilted into " + q.tubes + " long tubes, an air cushion on each, two hoses, one mixer at the tool. No motor, no gears, no pump for the silicone"],
      ["What presses", "air: the small pump of the pod fills the cushions, the pouches go flat like a tube of toothpaste. Needed " + q.total_kPa + " kPa; a disc pump of " + q.pump.g + " g, " + q.pump.d_mm + " mm across and " + q.pump.h_mm + " mm high, reaches " + q.pump.stall_kPa + " kPa (data sheet of The Lee Company, HP series): margin " + q.pump.margin + " times. It lies in the pod"],
      ["Why so little", "the pressure falls with the fourth power of the bore. With a mixer of 3.2 mm and an outlet of 1 mm the same flow needs " + d.total_kPa + " kPa, a motor and two gear pumps; with 5.4 mm and 2 mm the air is enough (computed, slow flow in tubes)"],
      ["Mixer", k.mixer + " kPa: " + q.mixer + " (factor of a helical mixer ASSUMED)"], ["Two hoses, 6 mm, 0.5 m", k.hose + " kPa (ASSUMED layout)"], ["Taper and outlet of 2 mm", (k.taper + k.outlet).toFixed(1) + " kPa; the nozzle runs faster than the flow, so the bead draws down to 1.5 mm"],
      ["The skin", "a tube of " + q.pitch_mm + " mm with a wall of " + q.wall_mm + " mm carries " + q.hoop_kPa + " kPa: Dragon Skin 30 stretches " + q.stretch_pct + " percent (computed, neo Hooke with the 100 percent modulus)"],
      ["Ratio", "1 to 1: one air pressure on both pouches, two equal hoses. That holds as well as A and B are equally thick; a difference is trimmed once by the length of one hose (open)"],
      ["Pouch", Pc.each_mL + " mL each; one tail needs " + Pc.need_each_mL + " mL of each component for one head; margin " + f0((Pc.margin - 1) * 100) + " percent; " + Pc.kg_full + " kg of silicone in a full tail"],
      ["Refill", "one filling prints one head. Tail C is filled again before the tail print, " + W.SIMT.mL + " mL, and before the first meal (by hand, open). Raw silicone is the only thing that comes from outside"],
      ["First meal", "the new tail docks at the head of tail C. The same cushions press " + 2 * q.meal.mL_each + " mL through two channels of " + q.meal.d_mm + " mm in the floor of the head, A and B apart: " + q.meal.mL_min + " mL/min each, " + q.meal.minutes + " min, " + q.meal.kPa + " kPa over " + q.meal.length_m + " m (computed)"],
      ["Bead", "1.5 mm at 17 mm/s: " + F.Q_mL_min + " mL/min, half of it from each pouch"],
      ["Time in the mixer", q.residence_s + " s (" + q.mixer_mL + " mL); a layer takes " + lay + " min; neighbor lines follow each other within minutes; pot life " + F.pot_life_min + " min"],
      ["Pause", "a pause longer than the pot life costs one mixer (" + q.mixer_mL + " mL). The mixer is the one consumable: one per job, changed by hand between jobs (open)"],
      ["Head", F.head_kg + " kg: " + F.head.silicone_mL + " mL, " + F.head.total_h + " h with one arm"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
  else { const g = G.growth, R = G.growth2, F = G.forms.Feeler, X = R.exit, fa = F.float_ages, BF = G.birth.force;
    h += '<div class="ckh">Growth: the folded skin opens</div>' + growthStrip() + [["The idea", "the skin is printed once at its full grown size, folded. Growing is only unfolding: the skin is not stretched (printed folded, it stretches by some 8 percent when the wall is full: silicone at 5 kPa, estimate)"],
      ["The skin", "printed as it lies in the gel: folded and without air, " + W.SIM.print.box.map((v) => f0(1000 * v)).join(" by ") + " mm, under the surface of the gel. 642 mL of silicone over the area of the double wall, " + G.forms.Feeler.area_m2 + " m² on each side, give two skins of 0.37 mm. The folds are only the skin itself, without ribs"],
      ["The fold", "a Miura fold laid over the form: 48 seams from rim to rim, 28 zigzag rows across. It opens in length and in width at once, with one action: air"],
      ["What is computed", "one sheet of 27,072 points, an open tube with its two rims: weight, elastic folds, air in the wall, contact with itself, with the head and with the lip, water and gel on both sides of the wall, what runs in and out through the openings. One line of computation from the gel to the full grown form. Growing is slow, so it is computed with more inertia and the same weight, which changes nothing at rest. Own solver in C (position based dynamics, small steps), on the branch workdata, bnm/whole/fold/open"],
      ["Open at both ends", "the newborn is a small copy of the parent: the same two eye shaped openings, front and rear, from the first moment on. So no air can stay in the room inside; the air is in the double wall only"],
      ["Why it holds its form", "where two folds touched in the print they stay stuck in points. The air presses fold against fold, so the folded wall is one firm slab as thick as the folds are deep, 26 mm. That keeps the openings open (the stiffness of the slab is assumed)"],
      ["The bowl is the slide", "with air in the wall the newborn rises and floats in the gel, " + f0(1000 * FOLDBOX()[0]) + " by " + f0(1000 * FOLDBOX()[1]) + " mm, and the bow shows first. The arm pushes softly at the lower lip of the rear opening: " + f1(Math.max(...W.SIM.F_N)) + " N at most, limit 4.9 N. The curved side of the bowl leads it up to the lip (computed)"],
      ["The gel runs back", "as the newborn rises and tilts, the gel that stood inside runs back into the bowl through the two openings. Nothing collects it (computed: " + f1(Math.max(...W.SIM.inside_L)) + " L inside while it lies in the gel, " + f1(W.SIM.inside_L[W.SIM.phase.indexOf(1)]) + " L when it floats, " + f1(W.SIM.inside_L[W.SIM.frames - 1]) + " L of gel and water at the end)"],
      ["Opens outside", "only past the roof of the head do the folds let go. The front opening opens first, then the body behind it"],
      ["One bar, two strokes", "a bar of " + f0(1000 * W.BARS[1]) + " mm on the tool of arm C reaches under the overhanging end to the lip. First it is held in the middle; then the tool slides back along the bar, and the second stroke goes on"],
      ["Let go", "the parent body backs away " + f0(1000 * W.SIM.back[W.SIM.frames - 1]) + " mm, and nothing touches any more (computed)"],
      ["Growing up", "from " + f1(W.SIM.V0) + " to " + f1(W.SIM.VF) + " litres of air in the wall. The folds let go from the bow to the stern, the wall fills to 15 mm behind them, and the openings grow with the body"],
      ["Stands by itself", "full grown, with all points loose, the open body carries its own weight on the water: " + W.SIM.stand_mm.join(" by ") + " mm. The form as designed is " + W.SIM.full_mm.join(" by ") + " mm, so the roof sinks in by " + (W.SIM.full_mm[2] - W.SIM.stand_mm[2]) + " mm (computed at 5 kPa, two skins of 0.37 mm)"],
      ["Time", f0(W.growTime() / 60) + " min, one lap beside the parent body. The wall needs only " + f1(W.SIM.VF - W.SIM.V0) + " litres more, so the pump (a disc pump of 5 g, " + W.PUMP + " L/min free flow, The Lee Company, BL series, data sheet) runs in short pushes, and the folds have time to let go"],
      ["Company", "the parent body swims one lap with the newborn alongside, " + f0((W.T.rest - W.T.P0) / 60) + " min at 2 mm a second, then both rest side by side"],
      ["Drawn, not computed", "the last step to the exact full form. The folds are drawn rounder and shallower than computed; what they lose in depth the drawn wall gets in thickness"],
      ["Assumed", "elasticity 1 MPa, stiffness of a printed fold 0.03 N per radian, friction 0.05 in the gel, 5 kPa of air in the wall, gel that runs like a liquid. The points where the folds stick, and that they let go only outside: not tested. Next: one fold of this kind, printed and opened with air"]].map(([a, b]) => `<div class="ckrow"><span class="k pre">·</span><span><b>${esc(a)}</b>: ${esc(b)}</span></div>`).join(""); }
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
  ["Hajash et al. 2017, Large-Scale Rapid Liquid Printing, 3D Printing and Additive Manufacturing", "https://dspace.mit.edu/handle/1721.1/122801"],
  ["medmix, MIXPAC Systems for Adhesives brochure 2021 (MBH 03-16S: 16 elements, 3.2 mm, 0.59 mL)", "https://www.ellsworth.com/globalassets/literature-library/manufacturer/medmix/medmix-brochure-mixpac-systems-for-adhesives.pdf"],
  ["Chen 1973, In-line, continuous mixing, J. Soc. Cosmetic Chemists (laminar K of a helical mixer)", "https://library.scconline.org/v024n10/38"],
  ["The Lee Company 2024, HP Series Disc Pump, data sheet PDS 198 (600 mbar, 0.10 L/min)", "https://www.theleeco.com/uploads/2024/07/The-Lee-Company_PDS-198-2024-07-HP-Series-Disc-Pump.pdf"],
  ["Smooth-On, Dragon Skin 30 product page", "https://www.smooth-on.com/products/dragon-skin-30/"],
  ["Smooth-On, Ecoflex 00-30 product page", "https://www.smooth-on.com/products/ecoflex-00-30/"],
  ["Rotrics DexArm product page", "https://www.rotrics.com/products/dexarm"],
  ["Weihs 2004, The hydrodynamics of dolphin drafting, Journal of Biology", "https://pmc.ncbi.nlm.nih.gov/articles/PMC416558"],
  ["Hawkes et al. 2017, A soft robot that navigates its environment through growth, Science Robotics", "https://escholarship.org/content/qt3nx45751/qt3nx45751.pdf"],
  ["Brodbeck, Hauser, Iida 2015, Morphological evolution of physical robots, PLoS ONE", "https://pmc.ncbi.nlm.nih.gov/articles/PMC4474803/"],
  ["MuJoCo, Google DeepMind: the physics engine of the bench, in its WebAssembly build", "https://github.com/google-deepmind/mujoco"]];

/* ------------------------------------------------------------------ the macro inset: a second small view of the work piece and the tool tips alone (layer 2), on a plain dark ground under one soft key, with a scale bar */
const INSET = { cam: new THREE.PerspectiveCamera(24, 1.4, 0.001, 6), bg: new THREE.Color(0x0d0d0e), roll: new THREE.Quaternion() };
INSET.cam.up.set(0, 0, 1); INSET.cam.layers.set(2);
function insetTarget(S) {
  const T = W.T, t = S.t, arm = (k) => S.arms[k] && S.tails[k] ? S.arms[k].tipW : null, side = [0.2, -0.75, 0.5];
  if (CAM === "close" && t < T.c1_se1 + 10) { const busy = (q) => { const f = W.FOLD, c = S.arms[q].q; return Math.hypot(c[0] - f[0], c[1] - f[1], c[2] - f[2]); }, k = busy("B") > busy("A") ? "B" : "A", big = t > T.c1_cm0 && t < T.c1_cm1; return { t: arm(k), w: big ? 0.09 : 0.034, bar: big ? 0.02 : 0.005, side, dim: W.PARTS.filter((p) => /polyimide|tray/.test(p.kind)).map((p) => OBJ.parts[p.id].material), text: t < T.c1_tr1 ? "nozzle writing a silver trace, 0.75 mm" : t < T.c1_so1 ? "socket, held by the vacuum alone" : t < T.c1_ti1 ? "tile 4 mm, dropped into its socket" : t < T.c1_cm1 ? "bought module, held by the vacuum alone" : "silicone over the board: the pod" }; }
  if (CAM === "feed" && t < T.hp1) { const tl = S.tails[FEEDTAIL], a = S.arms[FEEDTAIL], mx = OBJ.tails[FEEDTAIL].arm.mix; if (!mx.g.visible) return null; const sd = W.rot(tl.yaw + a.q[0], [0.12, 1, 0.1]);
    return { t: [a.tipW[0], a.tipW[1], a.tipW[2] + 0.052], w: 0.122, bar: 0.01, side: sd, roll: 1, wide: 1, hide: [SC3.pack.m, SC3.pack.ln, ...SC3.layerLines, ...SC3.beads], depth: 0.02, text: "mixer on the tool, turned on one side: 12 elements fold the two components into one; outlet 2 mm, bead 1.5 mm" }; }
  if ((CAM === "close" || CAM === "section") && t > T.hp0 && t < T.hp1) { const pod = t > T.pod_pressed - 200 && t < T.pod_pressed + 30; if (pod) { const a = arm("B"); return { t: [a[0], a[1], a[2] - 0.004], w: 0.19, bar: 0.05, dim: [SC3.pack.m.material], side, text: "the pod pressed into the wet bed" }; }
    if (focusBench(t)) return null; const a = arm("C"); return { t: [a[0], a[1], a[2] + 0.006], w: 0.05, bar: 0.01, dim: [SC3.pack.m.material], side, text: "1.5 mm bead laid on the layer below" }; }
  return null;
}
function renderInset(S) {
  const el = $("#inset"), tg = FROST.on ? null : insetTarget(S); if (!tg || !tg.t) { el.style.display = "none"; return; } el.style.display = ""; el.classList.toggle("wide", !!tg.wide);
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
  const n = S.nb.N, el = $("#lessonLab"); const on = TEXTON && n && n.mode === "free";
  ECH.visible = on && n.gap !== null && n.gap !== undefined;
  if (ECH.visible) { const P = S.P, side = W.toLocal(P, [n.pose.x, n.pose.y, 0])[1] > 0 ? 1 : -1, a = W.toWorld(P, [-0.12, side * (W.G.forms.parent.B + 0.015), 0.09]), b = W.toWorld(n.pose, [0, -side * W.halfWidth("Feeler", n.f) * Math.sign(Math.cos(n.pose.yaw - P.yaw) || 1), 0.09 - n.pose.z]);
    ECH.geometry.attributes.position.array.set([...a, b[0], b[1], 0.09]); ECH.geometry.attributes.position.needsUpdate = true; }
  if (!on) { el.style.display = "none"; return; }
  { const cp = R3.camera.position, dx = cp.x - n.pose.x, dy = cp.y - n.pose.y, L = Math.hypot(dx, dy) || 1; _v.set(n.pose.x + dx / L * 0.34, n.pose.y + dy / L * 0.34, 0).project(R3.camera); }      // on the floor in front of the newborn, clear of both bodies
  const w = R3.host.clientWidth, h = R3.host.clientHeight; if (_v.z > 1) { el.style.display = "none"; return; }
  el.textContent = lessonName(n) + (n.gap !== null && n.gap !== undefined ? " · gap " + f0(n.gap * 1000) + " mm" : "") + " · air " + f0(n.f * 100) + " %";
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
  applyState(S, now); if (AUTO) autoCam(S); stepCam(dt); stepWalls();
  R3.controls.update(); cineRender(now, dt); renderInset(S); updateLabels(S); updateLesson(S);
  if (now - lastRO > 0.15 || dtOverride !== undefined) { lastRO = now; renderReadouts(S); renderOverlay(S); updateTrack(); }
}
function wireUI() {
  document.querySelectorAll("[data-cam]").forEach((b) => b.addEventListener("click", () => { setAuto(false); setCam(b.dataset.cam); }));
  $("#autoCam").onclick = () => setAuto(!AUTO); $("#txtBtn").onclick = () => setText(!TEXTON);
  document.querySelectorAll("[data-skin]").forEach((b) => b.onclick = () => setSkin(b.dataset.skin === "frosted"));
  $("#play").onclick = () => { TL.playing = !TL.playing; $("#play").textContent = TL.playing ? "Pause" : "Play"; $("#play").setAttribute("aria-pressed", String(TL.playing)); };
  document.querySelectorAll("[data-speed]").forEach((b) => b.onclick = () => { TL.speed = +b.dataset.speed; document.querySelectorAll("[data-speed]").forEach((x) => x.classList.toggle("on", x === b)); });
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { TAB = b.dataset.tab; document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b))); renderProps(); });
  $("#sources").innerHTML = SOURCES.map(([a, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(a)}</a></li>`).join("");
}
async function loadAll() {
  const [g, a, b, c, bj, bb, tj, tb] = await Promise.all(["whole_geom.json", "arm.json", "bake.json", "checks.json", "fold.json", "fold.bin", "birth_tail.json", "birth_tail.bin"].map((u) => fetch(u, { cache: "no-cache" }).then((r) => r.ok ? (u.endsWith(".bin") ? r.arrayBuffer() : r.json()) : null).catch(() => null)));
  if (!g || !a) throw new Error("data did not load"); G = g; ARMJ = a; CHK = c; if (!bj || !bb) throw new Error("fold data did not load"); FOLD = await unpackFold(bj, bb); BIRTHT = new Int16Array(tb); W.init(g, b || {}, bj, tj);
}
window.BNM = { go(k, f = 0.5) { const s = TL.stages.find((x) => x.k === k); if (s) { TL.T = s.d0 + (s.d1 - s.d0) * f; TL.playing = false; $("#play").textContent = "Play"; } }, at(hours) { TL.T = r2d(hours * 3600); TL.playing = false; $("#play").textContent = "Play"; },
  stages: () => TL.stages.map((s) => s.k), state: () => STATE, setAuto, setText, setCam, setSkin, settle: () => { CAMSNAP = true; }, quality: () => CINE.q,
  step(n = 1, dt = 0.05) { STEPPED = true; for (let i = 0; i < n; i++) tick(dt); }, total: () => W.total };
(async function main() {
  try { initThree(); await loadAll(); buildTime(); buildScene(); wireUI(); renderTrack(); renderProps(); setCam("overview", true); setText(false); { let k = new URLSearchParams(location.search).get("skin"); try { k = k || localStorage.getItem("bnm-skin"); } catch (e) { /* no store */ } setSkin(k === "frosted"); } if (/[?&]step=1/.test(location.search)) { STEPPED = true; tick(0); } else requestAnimationFrame(frame); }
  catch (e) { console.error(e); $("#ovStage").textContent = "The simulator did not start"; $("#ovStep").textContent = String(e.message || e); }
})();

