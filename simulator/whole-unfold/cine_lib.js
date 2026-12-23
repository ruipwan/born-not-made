/* the room, the tank, the water, the materials and the picture pipeline of the Quilted page (simulator/doublewall/index.html), copied and adapted: footprints instead of the two waterplane profiles, no inner lights */
const $ = (s) => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const mj = (u) => { u = clamp(u, 0, 1); return u * u * u * (10 - 15 * u + 6 * u * u); };
const D2R = Math.PI / 180;
/* a zero normal (a collapsed triangle, a fold lying flat, the tip of a cone) made NaN in the lighting; the depth of field and the bloom spread each NaN pixel into a black disk with a bright halo. Guard the two normalizations where it starts. */
THREE.ShaderChunk.normal_fragment_begin = THREE.ShaderChunk.normal_fragment_begin.replace("vec3 normal = normalize( vNormal );", "vec3 normal = dot( vNormal, vNormal ) > 1e-12 ? normalize( vNormal ) : vec3( 0.0, 0.0, 1.0 );");
THREE.ShaderChunk.bumpmap_pars_fragment = THREE.ShaderChunk.bumpmap_pars_fragment.replace("return normalize( abs( fDet ) * surf_norm - vGrad );", "vec3 bn = abs( fDet ) * surf_norm - vGrad; return dot( bn, bn ) > 1e-20 ? normalize( bn ) : surf_norm;");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hms = (s) => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60); return h + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); };
const f0 = (x) => (+x).toFixed(0), f1 = (x) => (+x).toFixed(1), f2 = (x) => (+x).toFixed(2), f3 = (x) => (+x).toFixed(3);
async function getJSON(u) { try { const r = await fetch(u, { cache: "no-cache" }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
function track(arr, t, col = 0) {
  let lo = 0, hi = arr.length - 1; if (t <= arr[0][col]) return [0, 0]; if (t >= arr[hi][col]) return [hi, 0];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m][col] <= t) lo = m; else hi = m; }
  return [lo, (t - arr[lo][col]) / ((arr[lo + 1][col] - arr[lo][col]) || 1)];
}
function at(arr, t, k) { const [i, f] = track(arr, t); const a = arr[i], b = arr[Math.min(i + 1, arr.length - 1)]; return Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], f)) : lerp(a[k], b[k], f); }
let J = { WL: 0.0805 }, SC = null, GC = null;

/* ================================================================ log */
let CLOCK = 0;
function log(msg, cls = "") {
  const el = $("#info"), d = document.createElement("div");
  d.innerHTML = `<span class="t">${hms(CLOCK)}</span><span class="${cls}">${esc(msg)}</span>`;
  el.appendChild(d); while (el.children.length > 160) el.firstChild.remove(); el.scrollTop = el.scrollHeight;
}

const UW = { uTime: { value: 0 }, uWL: { value: J.WL } };
/* the gallery: one square glass tank on a dark plinth, one spotlight straight above. CU holds what every shader needs to know about the light, the tank and the inner lights. */
const TANK = Object.assign({ zr: -0.95, lamp: [0, -0.45, 3.1] }, WC.TANK);   /* outline round: replaced from quilt.json (tank) at load: the bodies 50 mm nearer the rear glass, the floor 50 mm lower under the keels, the lamp over the middle of the tank */
function syncTank() {}
const LAMP_ANG = 0.78;
/* the tank as drawn is made to order: no stock aquarium found is wide enough. Clear acrylic 1190 kg/m3; the volume is the water up to the waterline, the weight is that water plus the four walls. */
const TANKF = () => { const T = TANK, W = T.x1 - T.x0, D = T.y1 - T.y0, dep = J.WL - T.zf, V = W * D * dep, walls = (2 * (W + 2 * T.th) + 2 * D) * T.th * (T.zt - T.zf) * 1190; return { W, D, dep, L: V * 1000, kg: V * 1000 + walls }; };
const CU = { uLP: { value: new THREE.Vector3(...TANK.lamp) }, uLD: { value: new THREE.Vector3(0, 0, -1) }, uLC: { value: new THREE.Vector2(Math.cos(LAMP_ANG), Math.cos(LAMP_ANG * 0.19)) }, uLI: { value: 17 },
  uTank: { value: new THREE.Vector4(TANK.x0, TANK.y0, TANK.x1, TANK.y1) }, uTankZ: { value: TANK.zf }, uCaus: { value: 1 }, uLineK: { value: 0.05 },
  uLs: { value: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector4(TANK.lamp[0], TANK.lamp[1], TANK.lamp[2], i ? 0 : 1)) }, uLCs: { value: [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector2(Math.cos(LAMP_ANG), Math.cos(LAMP_ANG * 0.19))) },
  uIL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uILc: { value: new THREE.Color(1.0, 0.62, 0.34) } };
const GLSL_BAD = `#if __VERSION__ >= 300
bool badF(float v) { return (floatBitsToUint(v) & 0x7f800000u) == 0x7f800000u; }
#else
bool badF(float v) { return !(v < 1e6 && v > -1e6); }
#endif
bool badV(vec3 c) { return badF(c.r) || badF(c.g) || badF(c.b); }
`;
const GLSL_CINE = GLSL_BAD + `
uniform vec3 uLP; uniform vec3 uLD; uniform vec2 uLC; uniform float uLI; uniform vec4 uTank; uniform float uTankZ; uniform float uCaus; uniform float uLineK; uniform vec4 uIL[4]; uniform vec3 uILc;
uniform vec4 uLs[8]; uniform vec2 uLCs[8];
float spotK(vec3 p) { float s = 0.0; for (int i = 0; i < 8; i++) { vec3 d = p - uLs[i].xyz; float r2 = dot(d, d); float c = -d.z * inversesqrt(r2); s += uLs[i].w * smoothstep(uLCs[i].x, uLCs[i].y, c) / max(r2, 0.3); } return s; }   /* the lamps: one weak fill over the whole tank and a pool on each place of work (all point straight down) */
float inTank(vec3 p) { return step(uTank.x, p.x) * step(p.x, uTank.z) * step(uTank.y, p.y) * step(p.y, uTank.w) * step(uTankZ - 0.03, p.z); }
/* caustics: seven slow ripples on the surface bend the light; the brightness on a plane below is one over the determinant of the map from the surface to that plane */
float causW(vec2 p, float t, float g) {
  g *= 0.22; t *= 0.45;   // nearly still water: faint, slow light
  p *= 0.8; p += 0.035 * sin(p.yx * vec2(5.3, 4.7) + t * vec2(0.31, -0.27));
  float sxx = 0.0, syy = 0.0, sxy = 0.0;
  for (int i = 0; i < 7; i++) { float fi = float(i); float th = 0.3 + 1.63 * fi + 0.11 * fi * fi; float k = 9.0 + 2.2 * fi + 0.45 * fi * fi; float s = 0.42 - 0.026 * fi;
    vec2 d = vec2(cos(th), sin(th)); float a = g * s * sin(k * dot(d, p) - 0.33 * sqrt(9.81 * k) * t + 1.7 * fi);
    sxx += a * d.x * d.x; syy += a * d.y * d.y; sxy += a * d.x * d.y; }
  float det = (1.0 + sxx) * (1.0 + syy) - sxy * sxy;
  return min(1.0 / ((abs(det) + 0.16) * (0.55 + 0.85 * g)), 3.4);
}
float shaftW(vec2 p, float t) { float a = sin(7.0 * p.x + 3.1 * p.y - 0.7 * t) + sin(-4.3 * p.x + 8.2 * p.y + 0.5 * t) + sin(11.0 * p.x - 9.0 * p.y - 0.9 * t + 1.3); return smoothstep(-1.2, 2.6, a); }
vec3 ripN(vec3 p, float t) { vec3 g = vec3(0.0);
  for (int i = 0; i < 4; i++) { float fi = float(i); vec3 k = vec3(sin(1.7 * fi + 0.4), cos(2.3 * fi), sin(0.9 * fi + 1.1)) * (22.0 + 13.0 * fi); g += k * cos(dot(k, p) - (0.9 + 0.35 * fi) * t) / (22.0 + 13.0 * fi); }
  return g * 0.07; }
vec3 innerGlow(vec3 p) { vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = p - uIL[i].xyz; s += uILc * uIL[i].w / (dot(d, d) + 0.006); } return s; }
vec3 innerLit(vec3 p, vec3 nV) { vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uIL[i].xyz - p; vec3 dv = normalize((viewMatrix * vec4(d, 0.0)).xyz); s += uILc * uIL[i].w / (dot(d, d) + 0.006) * (0.25 + 0.75 * abs(dot(nV, dv))); } return s; }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03 + 7.1) + 0.125 * vnoise(p * 4.1 + 3.3) + 0.0625 * vnoise(p * 8.3 + 1.7); }
`;
const WAVES = [[0.0018, 0.62, 0.1, 2.46, 0.0], [0.0007, 2.4, 1.1, 4.8, 1.3]];
const GLSL_ETA = "uniform float uTime; uniform float uWL;\nfloat etaB(vec2 p){ return 0.0018 * sin(0.62 * p.x + 0.1 * p.y - 2.46 * uTime) + 0.0007 * sin(2.4 * p.x + 1.1 * p.y - 4.8 * uTime + 1.3); }\n";
function addWater(sh, opt) {
  Object.assign(sh.uniforms, UW, CU); sh.uniforms.uLine = { value: opt.line ?? 0.9 }; sh.uniforms.uSub = { value: opt.sub ?? 0 }; sh.uniforms.uSSS = { value: opt.sss ?? 0.08 }; sh.uniforms.uSSSi = { value: opt.sssi ?? 0.1 }; sh.uniforms.uGrain = { value: opt.grain ?? 0.16 };
  sh.vertexShader = "varying vec3 vWPw; varying vec3 vOPw;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWPw = (modelMatrix * vec4(transformed, 1.0)).xyz; vOPw = transformed;");
  // under water the direct light is redistributed by the caustics; thin translucent parts also pass some light to the side turned away from the lamp, and glow a little round the inner lights
  const light = `#include <lights_fragment_end>
  { float dWc = vWPw.z - uWL; float und = smoothstep(0.004, -0.02, dWc) * inTank(vWPw); float dep = clamp(-dWc / 0.4, 0.0, 1.0);
    float cm = mix(1.0, causW(vWPw.xy, uTime, 0.75 + 0.8 * dep), und * uCaus);
    reflectedLight.directDiffuse *= cm; reflectedLight.directSpecular *= cm;
    vec3 Lv = normalize((viewMatrix * vec4(normalize(uLP - vWPw), 0.0)).xyz);
    float back = clamp(0.4 - 0.6 * dot(normal, Lv), 0.0, 1.0);
    reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * (uSSS * back * spotK(vWPw) * uLI * cm + uSSSi * innerLit(vWPw, normal)); }\n`;
  const grain = "#include <color_fragment>\n if (uGrain > 0.0) { float gn = fbm(vOPw.xy * 3.1 + vOPw.z * 2.3) * 0.6 + fbm(vOPw.xy * 37.0 + vOPw.z * 29.0) * 0.4; diffuseColor.rgb *= 1.0 + uGrain * (gn - 0.47) * 2.0; }\n";
  const tail = "{ float dW = vWPw.z - (uWL + etaB(vWPw.xy)); float fwW = max(fwidth(dW), 1e-5);\n float lineW = (1.0 - smoothstep(0.7, 1.9, abs(dW) / fwW)) * inTank(vWPw); float belowW = smoothstep(0.0, 0.006, -dW) * inTank(vWPw);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.62, 0.76, 0.84), belowW * uSub);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.80, 0.92, 1.0) * (0.02 + uLineK * spotK(vWPw) * uLI), lineW * uLine); gl_FragColor.a = max(gl_FragColor.a, lineW * uLine * 0.85); }\n if (badV(gl_FragColor.rgb) || badF(gl_FragColor.a)) gl_FragColor = vec4(0.0); gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(200.0));\n";
  let fs = sh.fragmentShader;
  if (opt.rip) fs = fs.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n normal = normalize(normal + " + opt.rip.toFixed(3) + " * (viewMatrix * vec4(ripN(vWPw, uTime), 0.0)).xyz);\n");
  fs = fs.replace("#include <color_fragment>", grain).replace("#include <lights_fragment_end>", light).replace("#include <output_fragment>", "#include <output_fragment>\n" + (opt.pre || "") + tail);
  sh.fragmentShader = "varying vec3 vWPw; varying vec3 vOPw; uniform float uLine; uniform float uSub; uniform float uSSS; uniform float uSSSi; uniform float uGrain;\n" + GLSL_ETA + GLSL_CINE + fs;
}
const SECT = new THREE.Plane(new THREE.Vector3(0, 1, 0), 100);      // section view: hides the near half (y < 0) when the constant is 0
const PRINTCLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100);
function clayMat(hex, o = {}) {      // white clay as a physically based material: rough, with a little light passing through
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).convertSRGBToLinear(), roughness: o.rough ?? 0.6, metalness: 0, side: o.side || THREE.FrontSide, flatShading: !!o.flat });
  if (o.opacity !== undefined && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = !!o.depthWrite; }
  if (o.clip) m.clippingPlanes = o.clip;
  m.onBeforeCompile = (sh) => addWater(sh, o); m.customProgramCacheKey = () => "clay" + (o.line ?? 0.9) + (o.sub ?? 0) + (o.sss ?? "") + (o.sssi ?? "") + (o.grain ?? "") + (o.rip ?? "");
  return m;
}
function shellMat(a0, a1, clip) {    // the clear shell: a thin wall, so what passes is the scene behind, less the Fresnel reflection; the highlights, the rim and the ripple shimmer are added on top
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xe6ecee).convertSRGBToLinear(), roughness: 0.13, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  if (clip) m.clippingPlanes = clip;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uA0 = { value: a0 }; sh.uniforms.uA1 = { value: a1 };
    sh.fragmentShader = "uniform float uA0; uniform float uA1;\n" + sh.fragmentShader;
    addWater(sh, { line: 1.0, sub: 0.5, sss: 0.3, sssi: 0.0, rip: 0.11, pre: `{ float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6); float aS = clamp(uA0 * 0.55 + uA1 * 0.75 * fr, 0.0, 1.0);
      float litS = spotK(vWPw) * uLI; float shS = causW(vWPw.xy * 1.3 + vWPw.z * vec2(0.9, 0.5), uTime, 0.95);
      vec3 milkS = totalDiffuse * (0.04 + 0.4 * aS) * (0.55 + 0.45 * shS);
      vec3 rimS = vec3(0.92, 0.96, 1.0) * litS * (0.016 * fr + 0.004 * max(shS - 0.8, 0.0));
      vec3 glowS = innerGlow(vWPw) * (0.012 + 0.05 * fr);
      gl_FragColor = vec4(milkS + totalSpecular + rimS + glowS, aS); }\n` });
  };
  m.customProgramCacheKey = () => "shell" + a0 + a1;
  return m;
}
function litLine(mat, gain = 1, glow = 0.02) {     // crease and bead lines are lit by the lamp and fade into the dark instead of drawing at one brightness
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, UW, CU);
    sh.vertexShader = "varying vec3 vWPw;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWPw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = "varying vec3 vWPw;\n" + GLSL_ETA + GLSL_CINE + sh.fragmentShader.replace("#include <output_fragment>", "#include <output_fragment>\n gl_FragColor.rgb = gl_FragColor.rgb * " + gain.toFixed(3) + " * (0.012 + 0.2 * spotK(vWPw) * uLI) + innerGlow(vWPw) * " + glow.toFixed(3) + ";\n"); };
  mat.customProgramCacheKey = () => "litline" + gain + "_" + glow; return mat;
}
function edgeLines(mesh, ang = 35, op = 0.22, hex = 0xdfe3ea, clip) {
  const mat = litLine(new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false })); if (clip) mat.clippingPlanes = clip;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, ang), mat); e.raycast = () => {}; e.renderOrder = mesh.renderOrder + 1; mesh.add(e); return e;
}
function jetPlume(r0, len) {
  const pos = []; const n = 14; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = r0 * 0.8; pos.push(0, b * Math.cos(a), b * Math.sin(a), -len, 2.6 * b * Math.cos(a + 0.3), 2.6 * b * Math.sin(a + 0.3)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.LineSegments(g, litLine(new THREE.LineBasicMaterial({ color: 0xcfe6fa, transparent: true, opacity: 0, depthWrite: false }), 2.2));
}
function setJet(j, k, t) { j.material.opacity = 0.45 * k * (0.75 + 0.25 * Math.sin(t * 23 + j.id)); j.scale.set(Math.max(0.05, k), 1, 1); j.visible = k > 0.01; }
function torusAt(c, n, R, r, mat, parent) {     // thin rim on a circle (center c, normal n, radius R, tube radius r)
  const g = new THREE.TorusGeometry(R, r, 8, 96), m = new THREE.Mesh(g, mat); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n).normalize());
  m.quaternion.copy(q); m.position.set(...c); parent.add(m); return m;
}
let WATER = null;
const WMASK = { uFP: { value: new Array(16).fill(0).map(() => new THREE.Vector4(0, 0, 0, -1)) }, uFQ: { value: new Array(16).fill(0).map(() => new THREE.Vector2(0, 0)) } };
function buildWater() {      // the water fills the tank to the waterline; the surface keeps the two waterplane cut outs and the drawn swell, and gets ripples, Fresnel and the mirror image of what stands above
  const WL = J.WL, T = TANK, W = T.x1 - T.x0, Hh = T.y1 - T.y0;
  const g = new THREE.PlaneGeometry(W, Hh, 200, 200); g.translate((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, 0);
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uGlit: { value: 1 } }, UW, CU, WMASK), transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vXY; varying vec3 vW; varying vec4 vRf; uniform mat4 uReflM;\n" + GLSL_ETA + "void main() { vec3 p = vec3(position.xy, uWL + etaB(position.xy)); vXY = position.xy; vW = p; vRf = uReflM * vec4(p.xy, uWL, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
    fragmentShader: "uniform vec4 uFP[16]; uniform vec2 uFQ[16]; uniform sampler2D tRefl; uniform float uReflOn; uniform float uGlit; varying vec2 vXY; varying vec3 vW; varying vec4 vRf;\n" + GLSL_ETA + GLSL_CINE + `
void main() {
  float eM = 1.0;
  for (int i = 0; i < 16; i++) { vec4 f = uFP[i]; if (f.w < 0.0) continue; vec2 d = vXY - f.xy; vec2 q = vec2(d.x * uFQ[i].x + d.y * uFQ[i].y, -d.x * uFQ[i].y + d.y * uFQ[i].x); float L = abs(f.z), sd; if (f.z < 0.0 && q.x > 0.05) sd = max(q.x - 0.05, abs(q.y) - f.w); else sd = abs(q.x) >= L ? length(vec2(abs(q.x) - L, q.y)) : (abs(q.y) - f.w * sqrt(1.0 - pow(abs(q.x) / L, f.z < 0.0 ? 1.3 : 2.4))) * 0.85;      /* the water line of a head is a spindle; of a tail (length negative) half a spindle */ if (sd < -0.002) discard; eM = min(eM, sd); }
  float eT = 1.0;
  vec2 gr = vec2(0.0);
  for (int i = 0; i < 6; i++) { float fi = float(i); float th = 0.3 + 1.63 * fi + 0.11 * fi * fi; float k = 9.0 + 2.2 * fi + 0.45 * fi * fi; vec2 d = vec2(cos(th), sin(th)); gr += d * cos(k * dot(d, vXY) - 0.33 * sqrt(9.81 * k) * uTime + 1.7 * fi) * (0.026 - 0.002 * fi); }
  gr += 0.008 * vec2(cos(61.0 * vXY.x + 23.0 * vXY.y - 2.1 * uTime), cos(-37.0 * vXY.x + 53.0 * vXY.y + 1.7 * uTime));
  vec3 V = normalize(cameraPosition - vW); float sg = V.z < 0.0 ? -1.0 : 1.0; vec3 N = normalize(vec3(-gr, 1.0)) * sg;
  float ndv = clamp(dot(N, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  float lit = spotK(vW) * uLI; vec3 H = normalize(normalize(uLP - vW) + V);
  float spec = 0.0;      /* every lamp leaves its glitter and a soft sheen on the ripples: the surface of the water is read from them */
  for (int i = 0; i < 8; i++) { vec3 dl = uLs[i].xyz - vW; float r2 = dot(dl, dl); vec3 Hi = normalize(dl * inversesqrt(r2) + V); float nh = max(dot(N, Hi), 0.0); spec += uLs[i].w * uLI / max(r2, 0.3) * (5.0 * pow(nh, 700.0) + 0.05 * pow(nh, 48.0)); }
  vec2 ru = vRf.xy / vRf.w + N.xy * 0.04; vec2 rb = vec2(0.0018, 0.0026);
  vec3 refl = (texture2D(tRefl, ru + rb).rgb + texture2D(tRefl, ru - rb).rgb + texture2D(tRefl, ru + vec2(rb.x, -rb.y)).rgb + texture2D(tRefl, ru - vec2(rb.x, -rb.y)).rgb) * 0.25 * uReflOn * (sg > 0.0 ? 1.0 : 0.0);
  float men = 1.0 - smoothstep(0.0, 0.012, min(eM, eT));   // meniscus at the hull
  float sl = length(gr);
  vec3 col = F * refl + vec3(spec * uGlit) + vec3(0.75, 0.9, 1.0) * lit * (0.0016 + 0.02 * sl * sl * 30.0 * (1.0 - ndv) + 0.012 * men);
  gl_FragColor = vec4(col, clamp(F + 0.015 + 0.35 * sl + 0.1 * men, 0.0, 0.96));
}` });
  const surf = new THREE.Mesh(g, m); surf.renderOrder = 9; surf.frustumCulled = false; R3.scene.add(surf);
  WATER = { surf };
}

const GAL = { walls: [], figures: [] };
const INNER = { on: false, mix: 0, lights: [], glows: [] };
function buildGallery() {
  const T = TANK, sc = R3.scene, cx = (T.x0 + T.x1) / 2, cy = (T.y0 + T.y1) / 2, W = T.x1 - T.x0, D = T.y1 - T.y0, th = T.th;
  const std = (hex, rough, o = {}) => clayMat(hex, Object.assign({ rough, sss: 0, sssi: 0.05, line: 0 }, o));
  // room floor: dark polished concrete, so the lamp leaves a soft pool of light round the plinth
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), std(0x98989b, 0.62, { grain: 0.5 })); floor.position.set(cx, cy, T.zr); floor.receiveShadow = true; sc.add(floor); GAL.room = floor;
  const pl = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * th - 0.06, D + 2 * th - 0.06, T.zf - th - T.zr), std(0x3c3c3f, 0.55, { grain: 0.35 })); pl.position.set(cx, cy, (T.zf - th + T.zr) / 2); pl.castShadow = true; pl.receiveShadow = true; sc.add(pl);
  const tf = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * th, D + 2 * th, th), std(0x212225, 0.8, { grain: 0.4 })); tf.position.set(cx, cy, T.zf - th / 2); tf.castShadow = true; tf.receiveShadow = true; sc.add(tf); GAL.floor = tf;
  // glass walls with real thickness: Fresnel, a faint smear of dust, caustics below the waterline, and edges that carry the light
  const glass = new THREE.ShaderMaterial({ uniforms: Object.assign({}, UW, CU), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "attribute vec3 hs; varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vH; void main() { vL = position; vH = hs; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vH;\n" + GLSL_ETA + GLSL_CINE + `
void main() {
  vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float ndv = dot(N, V), F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 q = vH - abs(vL); float e = q.x + q.y + q.z - min(q.x, min(q.y, q.z)) - max(q.x, max(q.y, q.z));    // distance to the nearest edge of the pane
  float edge = 1.0 - smoothstep(0.0, 0.012, e), hair = 1.0 - smoothstep(0.0, 0.002, e);
  float lit = spotK(vW) * uLI; vec3 H = normalize(normalize(uLP - vW) + V);
  float spec = pow(max(dot(N, H), 0.0), 400.0) * lit * 2.0;
  float along = abs(N.x) > 0.5 ? vW.y : vW.x;
  float und = step(vW.z, uWL) * step(uTankZ, vW.z);
  float cau = causW(vec2(along, vW.z * 0.42 + 3.0), uTime, 1.15) * und;
  float dust = fbm(vec2(along, vW.z) * 2.3) * 0.6 + fbm(vec2(along * 31.0, vW.z * 7.0)) * 0.4;
  vec3 col = vec3(0.74, 1.0, 0.93) * lit * (0.07 * edge + 0.12 * hair) * (0.7 + 0.6 * dust) + vec3(spec) + vec3(0.8, 0.95, 1.0) * lit * (0.0045 * cau + 0.0022 * dust) + innerGlow(vW) * 0.004;
  gl_FragColor = vec4(col, clamp(0.5 * F + 0.012 + 0.3 * edge + 0.02 * und, 0.0, 0.9));
}` });
  const wall = (sx, sy, x, y) => { const sz = T.zt - T.zf + th, g = new THREE.BoxGeometry(sx, sy, sz); const n = g.attributes.position.count, hs = new Float32Array(n * 3); for (let i = 0; i < n; i++) hs.set([sx / 2, sy / 2, sz / 2], i * 3); g.setAttribute("hs", new THREE.BufferAttribute(hs, 3));
    const m = new THREE.Mesh(g, glass); m.position.set(x, y, (T.zt + T.zf - th) / 2); sc.add(m); GAL.walls.push(m); };
  wall(W + 2 * th, th, cx, T.y0 - th / 2); wall(W + 2 * th, th, cx, T.y1 + th / 2); wall(th, D, T.x0 - th / 2, cy); wall(th, D, T.x1 + th / 2, cy);
  // the lamp
  const L = T.lamp, can = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.22, 24).rotateX(Math.PI / 2), std(0x0a0a0a, 0.5)); can.position.set(L[0], L[1], L[2] + 0.12); sc.add(can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 56, 50), side: THREE.DoubleSide })); lens.position.set(L[0], L[1], L[2] + 0.008); sc.add(lens);
  // people watching, dark against the pool of light
  const prof = [[0.13, 0], [0.16, 0.04], [0.175, 0.5], [0.185, 0.95], [0.2, 1.22], [0.205, 1.34], [0.17, 1.42], [0.075, 1.47], [0.058, 1.5], [0.062, 1.54], [0.092, 1.59], [0.104, 1.66], [0.098, 1.73], [0.066, 1.785], [0, 1.8]].map((p) => new THREE.Vector2(p[0], p[1]));
  const fg = new THREE.LatheGeometry(prof, 28).rotateX(Math.PI / 2), fm = std(0x18181a, 0.85);
  for (const [x, y, h, yaw] of [[-0.75, T.y1 + 1.0, 1.0, 0.2], [-0.2, T.y1 + 1.4, 0.94, -0.3], [1.0, T.y1 + 0.95, 1.03, 0.1], [2.1, T.y1 + 1.6, 0.97, 0.5]]) {
    const f = new THREE.Mesh(fg, fm); f.scale.set(0.92, 0.56, h); f.rotation.z = yaw; f.position.set(x, y, T.zr); f.castShadow = true; f.receiveShadow = true; sc.add(f); GAL.figures.push(f); }
  // particles: fine matter suspended in the water, dust in the light above
  const NP = 2600, pos = new Float32Array(NP * 3), seed = new Float32Array(NP * 2); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < NP; i++) { const air = i >= 2100, r = Math.sqrt(rnd()) * (air ? 1.1 : 1.0), a = rnd() * 2 * Math.PI;
    pos[3 * i] = clamp(L[0] + r * Math.cos(a), T.x0 + 0.05, T.x1 - 0.05); pos[3 * i + 1] = clamp(L[1] + r * Math.sin(a), T.y0 + 0.05, T.y1 - 0.05); pos[3 * i + 2] = air ? J.WL + 0.05 + rnd() * 1.4 : T.zf + 0.02 + rnd() * (J.WL - T.zf - 0.04);
    seed[2 * i] = rnd(); seed[2 * i + 1] = air ? 1 : 0; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); pg.setAttribute("seed", new THREE.BufferAttribute(seed, 2));
  const pm = new THREE.ShaderMaterial({ uniforms: Object.assign({ uPx: { value: 800 }, uFocus: { value: 2 }, uCoc: { value: 0 } }, UW, CU), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec2 seed; uniform float uPx; uniform float uFocus; uniform float uCoc; varying float vB; varying float vS;\n" + GLSL_ETA + GLSL_CINE + `
void main() { float s = seed.x * 6.2831; vec3 p = position + vec3(sin(uTime * 0.11 + s * 3.0), cos(uTime * 0.09 + s * 5.0), sin(uTime * 0.07 + s * 7.0)) * (seed.y > 0.5 ? 0.06 : 0.02);
  if (seed.y < 0.5) p.z = min(p.z, uWL - 0.012);
  vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
  float base = (seed.y > 0.5 ? 0.0008 : 0.0011) * (0.5 + seed.x) * uPx / d; float coc = uCoc * abs(d - uFocus) / (d * uFocus);
  float sz = max(base, 1.1) + coc; gl_PointSize = min(sz, 40.0);
  float tw = 0.55 + 0.45 * sin(uTime * (0.6 + seed.x) + s * 11.0);
  float cz = seed.y > 0.5 ? 1.0 : 0.6 + 0.5 * causW(p.xy, uTime, 1.0);
  vB = spotK(p) * uLI * tw * cz * (seed.y > 0.5 ? 0.012 : 0.03) * (base * base) / (sz * sz) * min(1.0, base * base / 1.2); vS = sz; }`,
    fragmentShader: "varying float vB; varying float vS; void main() { vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; float a = vS > 4.0 ? smoothstep(1.0, 0.82, r) * (0.75 + 0.25 * r) : exp(-r * r * 3.0); gl_FragColor = vec4(vec3(0.9, 0.97, 1.0) * vB * a * 4.0, 1.0); }" });
  GAL.pts = new THREE.Points(pg, pm); GAL.pts.frustumCulled = false; GAL.pts.renderOrder = 11; sc.add(GAL.pts);

}
const CINE = { q: 2, lock: false, ft: 0, n: 0, rt: null, w: 0, h: 0, focus: 2.5, on: true };
const QUAL = [{ pr: 1, msaa: 0, dof: false, bdiv: 4, hazeN: 8, sh: 1024, refl: false }, { pr: 1.25, msaa: 4, dof: false, bdiv: 4, hazeN: 12, sh: 2048, refl: true }, { pr: 2, msaa: 4, dof: true, bdiv: 2, hazeN: 22, sh: 2048, refl: true }];
const FSV = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
function fsMat(fs, uniforms, extra = {}) { return new THREE.ShaderMaterial(Object.assign({ vertexShader: FSV, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }, extra)); }
function cineInit() {
  const r = R3.renderer, C = CINE;
  try { const q = new URLSearchParams(location.search).get("q"); if (q) { C.q = { low: 0, mid: 1, high: 2 }[q] ?? 2; C.lock = true; } } catch (e) { /* default quality */ }
  r.physicallyCorrectLights = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping;    // ACES is applied in the last pass, after the bloom
  C.half = r.capabilities.isWebGL2 || r.extensions.has("OES_texture_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  C.fs = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mesh: new THREE.Mesh(new THREE.PlaneGeometry(2, 2)) }; C.fs.mesh.frustumCulled = false; C.fs.scene.add(C.fs.mesh);
  C.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, clippingPlanes: [SECT] });
  C.vcam = new THREE.PerspectiveCamera(); C.reflM = new THREE.Matrix4();
  C.fcopy = fsMat("uniform sampler2D tColor; uniform sampler2D tDepth; uniform float uNear; uniform float uFar; uniform vec2 uHp; varying vec2 vUv;\n" + GLSL_BAD + `
void main() { vec3 c = 0.25 * (texture2D(tColor, vUv + uHp).rgb + texture2D(tColor, vUv - uHp).rgb + texture2D(tColor, vUv + vec2(uHp.x, -uHp.y)).rgb + texture2D(tColor, vUv - vec2(uHp.x, -uHp.y)).rgb); if (badV(c)) c = vec3(0.0);
  float d = texture2D(tDepth, vUv).x; float z = (uNear * uFar) / (uFar - d * (uFar - uNear)); gl_FragColor = vec4(min(c, vec3(24.0)), min(z, 12.0)); }`, { tColor: { value: null }, tDepth: { value: null }, uNear: { value: 0.01 }, uFar: { value: 60 }, uHp: { value: new THREE.Vector2() } });      // the picture of the inside for a frosted skin: colour, and the distance in the fourth channel
  C.haze = fsMat("uniform sampler2D tDepth; uniform mat4 uPI; uniform mat4 uCW; uniform vec3 uCam; uniform int uN; uniform float uAir; uniform float uWat; uniform float uRoomZ; varying vec2 vUv;\n" + GLSL_ETA + GLSL_CINE + `
vec2 boxT(vec3 ro, vec3 rd, vec3 a, vec3 b) { vec3 t0 = (a - ro) / rd, t1 = (b - ro) / rd; vec3 mn = min(t0, t1), mx = max(t0, t1); return vec2(max(max(mn.x, mn.y), mn.z), min(min(mx.x, mx.y), mx.z)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d = texture2D(tDepth, vUv).x; vec4 v = uPI * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; vec3 wp = (uCW * vec4(v.xyz, 1.0)).xyz; vec3 rd = wp - uCam; float tS = length(rd); rd /= tS; if (d > 0.999995) tS = 60.0;
  rd += vec3(1e-5); float j = ign(gl_FragCoord.xy); vec3 acc = vec3(0.0);
  vec2 tw = boxT(uCam, rd, vec3(uTank.xy, uTankZ), vec3(uTank.zw, uWL)); tw.x = max(tw.x, 0.0); tw.y = min(tw.y, tS);
  if (tw.y > tw.x) { float dt = (tw.y - tw.x) / float(uN);
    for (int i = 0; i < 24; i++) { if (i >= uN) break; vec3 p = uCam + rd * (tw.x + (float(i) + j) * dt); float sh = shaftW(p.xy, uTime); acc += vec3(0.6, 0.88, 1.0) * (spotK(p) * uLI * (0.3 + 1.5 * sh * sh) * exp(-(uWL - p.z) * 0.8) * dt * uWat); } }
  vec2 ta = boxT(uCam, rd, vec3(uLP.xy - 3.0, uRoomZ), vec3(uLP.xy + 3.0, uLP.z - 0.02)); ta.x = max(ta.x, 0.0); ta.y = min(ta.y, tS);
  if (ta.y > ta.x) { float dt = (ta.y - ta.x) / float(uN);
    for (int i = 0; i < 24; i++) { if (i >= uN) break; vec3 p = uCam + rd * (ta.x + (float(i) + j) * dt); float w = 1.0 - step(p.z, uWL) * inTank(p); float dn = 0.75 + 0.5 * vnoise(p.xy * 1.7 + vec2(p.z * 1.3 - uTime * 0.03, uTime * 0.02)); acc += vec3(1.0, 0.96, 0.9) * (spotK(p) * uLI * w * dn * dt * uAir * (0.1 + 0.9 * smoothstep(0.3, 1.6, p.z))); } }
  gl_FragColor = vec4(acc, 1.0);
}`, Object.assign({ tDepth: { value: null }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uN: { value: 22 }, uAir: { value: 0.03 }, uWat: { value: 0.012 }, uRoomZ: { value: TANK.zr } }, UW, CU));
  C.dof = fsMat(GLSL_BAD + `uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uPx; uniform float uFocus; uniform float uAp; uniform float uMaxR; uniform float uNear; uniform float uFar; varying vec2 vUv;
float dist(vec2 uv) { float d = texture2D(tDepth, uv).x; return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
vec3 fin3(vec3 c) { return badV(c) ? vec3(0.0) : c; }
float coc(float z) { return clamp(uAp * abs(z - uFocus) / (z * uFocus), 0.0, 1.0) * uMaxR; }
void main() { float zc = dist(vUv), cc = coc(zc); vec3 acc = fin3(texture2D(tColor, vUv).rgb); float tot = 1.0;
  float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831;
  for (int i = 1; i <= 44; i++) { float fi = float(i); float r = sqrt(fi / 44.0) * uMaxR; float an = fi * 2.39996 + a0; vec2 uv = vUv + vec2(cos(an), sin(an)) * r * uPx;
    float zs = dist(uv); float cs = coc(zs); if (zs > zc) cs = min(cs, cc * 2.0);
    float m = smoothstep(r - 0.5, r + 0.5, cs); acc += mix(acc / tot, fin3(texture2D(tColor, uv).rgb), m); tot += 1.0; }
  gl_FragColor = vec4(acc / tot, 1.0); }`, { tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uFocus: { value: 2 }, uAp: { value: 0.22 }, uMaxR: { value: 4 }, uNear: { value: 0.01 }, uFar: { value: 60 } });
  C.pre = fsMat(GLSL_BAD + "uniform sampler2D tColor; uniform sampler2D tHaze; uniform float uExp; varying vec2 vUv; void main() { vec3 c = (texture2D(tColor, vUv).rgb + texture2D(tHaze, vUv).rgb) * uExp; c = badV(c) ? vec3(0.0) : min(c, vec3(24.0)); float br = max(c.r, max(c.g, c.b)); float w = clamp(br - 0.85, 0.0, 0.7); w = w * w / 1.4; gl_FragColor = vec4(c * max(w, br - 1.2) / max(br, 1e-4), 1.0); }", { tColor: { value: null }, tHaze: { value: null }, uExp: { value: 1 } });
  C.down = fsMat("uniform sampler2D t; uniform vec2 hp; varying vec2 vUv; void main() { vec3 s = texture2D(t, vUv).rgb * 4.0 + texture2D(t, vUv - hp).rgb + texture2D(t, vUv + hp).rgb + texture2D(t, vUv + vec2(hp.x, -hp.y)).rgb + texture2D(t, vUv - vec2(hp.x, -hp.y)).rgb; gl_FragColor = vec4(s / 8.0, 1.0); }", { t: { value: null }, hp: { value: new THREE.Vector2() } });
  C.up = fsMat("uniform sampler2D t; uniform vec2 hp; uniform float k; varying vec2 vUv; void main() { vec3 s = texture2D(t, vUv + vec2(-hp.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(-hp.x, hp.y)).rgb * 2.0 + texture2D(t, vUv + vec2(0.0, hp.y * 2.0)).rgb + texture2D(t, vUv + hp).rgb * 2.0 + texture2D(t, vUv + vec2(hp.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(hp.x, -hp.y)).rgb * 2.0 + texture2D(t, vUv + vec2(0.0, -hp.y * 2.0)).rgb + texture2D(t, vUv - hp).rgb * 2.0; gl_FragColor = vec4(s / 12.0 * k, 1.0); }", { t: { value: null }, hp: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
  C.fin = fsMat(GLSL_BAD + `uniform sampler2D tColor; uniform sampler2D tHaze; uniform sampler2D tBloom; uniform float uExp; uniform float uBloom; uniform float uVig; uniform float uGrainK; uniform float uT; uniform vec2 uRes; varying vec2 vUv;
vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) { c *= 1.0 / 0.6; c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = fit(c); c = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c; return clamp(c, 0.0, 1.0); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { vec2 cu = vUv - 0.5; float r2 = dot(cu * vec2(1.0, uRes.y / uRes.x * 1.25), cu * vec2(1.0, uRes.y / uRes.x * 1.25));
  vec2 ca = cu * r2 * 0.012;                                             // a trace of lens color fringe toward the corners
  vec3 c = vec3(texture2D(tColor, vUv - ca).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv + ca).b);
  vec2 ht = 1.0 / uRes; vec3 hz = (texture2D(tHaze, vUv + ht).rgb + texture2D(tHaze, vUv - ht).rgb + texture2D(tHaze, vUv + vec2(ht.x, -ht.y)).rgb + texture2D(tHaze, vUv + vec2(-ht.x, ht.y)).rgb) * 0.25;
  c = (c + hz) * uExp + texture2D(tBloom, vUv).rgb * uBloom;
  if (badV(c)) c = vec3(0.0);
  c *= 1.0 - uVig * smoothstep(0.08, 0.62, r2);
  c = aces(c);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float g = (h21(gl_FragCoord.xy + floor(uT * 24.0) * 37.0) + h21(gl_FragCoord.xy * 0.5 + floor(uT * 24.0) * 11.0) - 1.0);
  c += g * uGrainK * (0.35 + 0.65 * (1.0 - dot(c, vec3(0.33))));
  gl_FragColor = vec4(c, 1.0); }`, { tColor: { value: null }, tHaze: { value: null }, tBloom: { value: null }, uExp: { value: 0.62 }, uBloom: { value: 0.11 }, uVig: { value: 0.55 }, uGrainK: { value: 0.03 }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } });
  document.addEventListener("visibilitychange", () => { C.n = 0; });
  cineQuality(C.q);
}
function cineQuality(q) {
  const C = CINE, Q = QUAL[q], r = R3.renderer; C.q = q; C.Q = Q;
  C.small = R3.host.clientWidth * R3.host.clientHeight < 330000;      // a phone: few pixels, so the picture stays sharp at every quality
  r.setPixelRatio(Math.min(C.small ? 2 : Q.pr, window.devicePixelRatio || 1));
  if (R3.spot) { const s = R3.spot.shadow; if (s.mapSize.x !== Q.sh) { s.mapSize.set(Q.sh, Q.sh); if (s.map) { s.map.dispose(); s.map = null; } } }
  C.haze.uniforms.uN.value = Q.hazeN; if (GAL.pts) GAL.pts.geometry.setDrawRange(0, q ? 2600 : 1200);
  C.w = 0; resize();
}
function cineTargets(w, h) {
  const C = CINE, Q = C.Q, mk = (ww, hh, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(ww)), Math.max(2, Math.round(hh)), Object.assign({ type: C.half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, o));
  if (C.rt) for (const t of [C.rt.frost, C.rt.scene, C.rt.dof, C.rt.haze, C.rt.refl, ...C.rt.bloom]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
  const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType; dt.minFilter = dt.magFilter = THREE.NearestFilter;
  const rt = { scene: mk(w, h, { depthBuffer: true, depthTexture: dt, samples: R3.renderer.capabilities.isWebGL2 ? (C.small ? 4 : Q.msaa) : 0 }), dof: Q.dof ? mk(w, h) : null, haze: mk(w / 2, h / 2), refl: Q.refl ? mk(w / 2, h / 2, { depthBuffer: true }) : null, bloom: [] };
  for (let i = 0, bw = w / Q.bdiv, bh = h / Q.bdiv; i < 6 && bw > 8 && bh > 8; i++, bw /= 2, bh /= 2) rt.bloom.push(mk(bw, bh));
  C.rt = rt; C.w = w; C.h = h;      // rt.frost is made when a skin is first set to frosted
}
function cineFrost() {      // take the picture of everything but the near skins, then draw the near skins, the water and the dust over the full picture
  const C = CINE, rt = C.rt, r = R3.renderer, cam = R3.camera, sc = R3.scene, F = FROST.u, fw = Math.max(2, Math.round(C.w / 2)), fh = Math.max(2, Math.round(C.h / 2));
  if (!rt.frost) { rt.frost = new THREE.WebGLRenderTarget(fw, fh, { type: C.half, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: true }); }
  const u = C.fcopy.uniforms; u.tColor.value = rt.scene.texture; u.tDepth.value = rt.scene.depthTexture; u.uNear.value = cam.near; u.uFar.value = cam.far; u.uHp.value.set(0.5 / C.w, 0.5 / C.h); cinePass(C.fcopy, rt.frost);
  F.tFrost.value = rt.frost.texture; F.uFInv.value.set(1 / C.w, 1 / C.h); F.uFPx.value.set(1 / fw, 1 / fh); F.uFFoc.value = fh / (2 * Math.tan(cam.fov * D2R / 2));
  r.autoClear = false; cam.layers.set(3); const bg = sc.background; sc.background = null; r.setRenderTarget(rt.scene); r.render(sc, cam); sc.background = bg; cam.layers.set(0); r.autoClear = true;
}
const _rp = new THREE.Vector3(), _rt = new THREE.Vector3(), _pl = new THREE.Plane(), _cp = new THREE.Vector4(), _q4 = new THREE.Vector4();
function cineMirror() {      // the scene above the water, seen from the camera's mirror image below the surface
  const C = CINE, cam = R3.camera, v = C.vcam, WL = J.WL, r = R3.renderer, wu = WATER.surf.material.uniforms;
  if (!C.rt.refl || cam.position.z <= WL + 0.01) { wu.uReflOn.value = 0; return; }
  _rp.copy(cam.position); _rp.z = 2 * WL - _rp.z; cam.getWorldDirection(_rt); _rt.z = -_rt.z; _rt.add(_rp);
  v.position.copy(_rp); v.up.set(0, 0, -1); v.lookAt(_rt); v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = cam.far; v.updateProjectionMatrix(); v.updateMatrixWorld(true); v.matrixWorldInverse.copy(v.matrixWorld).invert();
  wu.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  _pl.set(new THREE.Vector3(0, 0, 1), -WL - 0.004).applyMatrix4(v.matrixWorldInverse); _cp.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant);
  const pe = v.projectionMatrix.elements; _q4.set((Math.sign(_cp.x) + pe[8]) / pe[0], (Math.sign(_cp.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); _cp.multiplyScalar(2 / _cp.dot(_q4));
  pe[2] = _cp.x; pe[6] = _cp.y; pe[10] = _cp.z + 1; pe[14] = _cp.w;
  WATER.surf.visible = false; GAL.pts.visible = false; if (FROST.on) FROST.u.uFrost.value = 2; r.setRenderTarget(C.rt.refl); r.render(R3.scene, v); WATER.surf.visible = true; GAL.pts.visible = true; if (FROST.on) FROST.u.uFrost.value = 1;
  wu.tRefl.value = C.rt.refl.texture; wu.uReflOn.value = 1;
}
function cineRender(now, dt) {
  const C = CINE, r = R3.renderer, cam = R3.camera, sc = R3.scene, rt = C.rt, Q = C.Q; if (!rt) return;
  // focus on what the camera looks at; the nearer the camera, the shallower the field
  const fd = cam.position.distanceTo(R3.controls.target); C.focus += (fd - C.focus) * (1 - Math.exp(-dt * 3));
  for (const m of GAL.walls) { const o = m.position, far = Math.abs(o.x - TANK.x0) < 0.1 ? cam.position.x > o.x : Math.abs(o.x - TANK.x1) < 0.1 ? cam.position.x < o.x : o.y < 0 ? cam.position.y > o.y : cam.position.y < o.y; m.renderOrder = far ? 2 : 14; }
  const pu = GAL.pts.material.uniforms; pu.uPx.value = C.h / (2 * Math.tan(cam.fov * D2R / 2)); pu.uFocus.value = C.focus; pu.uCoc.value = Q.dof ? 0.012 * C.h : 0;
  r.shadowMap.needsUpdate = true;
  cineMirror();
  r.setRenderTarget(rt.scene); r.render(sc, cam); if (FROST.on) cineFrost();
  // the clear shell writes depth after the picture is drawn, so the focus and the light in the air take the shell as a surface
  r.autoClear = false; cam.layers.set(1); sc.overrideMaterial = C.depthMat; const bg = sc.background; sc.background = null; r.render(sc, cam); sc.background = bg; sc.overrideMaterial = null; cam.layers.set(0); r.autoClear = true;
  const hz = C.haze.uniforms; hz.tDepth.value = rt.scene.depthTexture; hz.uPI.value.copy(cam.projectionMatrixInverse); hz.uCW.value.copy(cam.matrixWorld); hz.uCam.value.copy(cam.position);
  cinePass(C.haze, rt.haze);
  let src = rt.scene;
  if (Q.dof && rt.dof) { const u = C.dof.uniforms; u.tColor.value = rt.scene.texture; u.tDepth.value = rt.scene.depthTexture; u.uPx.value.set(1 / C.w, 1 / C.h); u.uFocus.value = C.focus; u.uMaxR.value = 0.012 * C.h; u.uNear.value = cam.near; u.uFar.value = cam.far; cinePass(C.dof, rt.dof); src = rt.dof; }
  const B = rt.bloom, exp = C.fin.uniforms.uExp.value;
  C.pre.uniforms.tColor.value = src.texture; C.pre.uniforms.tHaze.value = rt.haze.texture; C.pre.uniforms.uExp.value = exp; cinePass(C.pre, B[0]);
  for (let i = 1; i < B.length; i++) { C.down.uniforms.t.value = B[i - 1].texture; C.down.uniforms.hp.value.set(0.5 / B[i - 1].width, 0.5 / B[i - 1].height); cinePass(C.down, B[i]); }
  r.autoClear = false; for (let i = B.length - 2; i >= 0; i--) { C.up.uniforms.t.value = B[i + 1].texture; C.up.uniforms.hp.value.set(0.5 / B[i + 1].width, 0.5 / B[i + 1].height); C.up.uniforms.k.value = 1.0; cinePass(C.up, B[i]); } r.autoClear = true;
  const f = C.fin.uniforms; f.tColor.value = src.texture; f.tHaze.value = rt.haze.texture; f.tBloom.value = B[0].texture; f.uT.value = now; f.uRes.value.set(C.w, C.h);
  cinePass(C.fin, null);
  // quality fallback: if the frames come slowly, drop the depth of field and halve the bloom, then drop further
  if (!C.lock && C.q > 0 && !document.hidden) { const tn = performance.now() / 1000; C.n++;
    if (C.n === 12) C.t0 = tn;                                   // the first frames compile shaders and do not count
    else if (C.n > 12 && (C.n >= 100 || tn - C.t0 > 5) && C.n >= 16) { C.ft = (tn - C.t0) / (C.n - 12); if (C.ft > (C.small ? 0.055 : 0.042)) { cineQuality(C.q - 1); log("frame time " + f0(C.ft * 1000) + " ms: picture quality set to " + ["low", "medium"][C.q], "w"); } C.n = 0; } }
}
function cinePass(mat, target) { const C = CINE; C.fs.mesh.material = mat; R3.renderer.setRenderTarget(target); R3.renderer.render(C.fs.scene, C.fs.cam); }

/* ================================================================ app: Born, Not Made, quilted shell variant (data: quilt.json, arm.json, quilt_print.gcode, quilt_tex.png) */
let R3 = null, STATE = null, GCL = [];
const ARMD = {}, PARTS = {}, BB = { mesh: null, key: "", u: [], L: 0.15, rb: 0.045 };
function b64f32(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Float32Array(a.buffer); }
function b64u32(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Uint32Array(a.buffer); }
function meshOf(v, t, mat) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(Array.from(t)); g.computeVertexNormals(); return new THREE.Mesh(g, mat); }
function initThree() {
  const host = $("#vp");
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputEncoding = THREE.LinearEncoding; renderer.localClippingEnabled = true;
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 60); camera.up.set(0, 0, 1);
  const controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.1;
  controls.addEventListener("start", () => { if (AUTO) setAuto(false); CAMMOVE = false; });
  const spot = new THREE.SpotLight(0xfff2e0, CU.uLI.value, 0, LAMP_ANG, 0.81, 2); spot.position.set(...TANK.lamp); spot.target.position.set(TANK.lamp[0], TANK.lamp[1], -1); scene.add(spot); scene.add(spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 0.8; spot.shadow.camera.far = 6; spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.003;
  const bounce = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); bounce.color.setRGB(0.035, 0.036, 0.04); bounce.groundColor.setRGB(0.27, 0.29, 0.32); bounce.position.set(0, 0, 1); scene.add(bounce);
  R3 = { renderer, scene, camera, controls, host, spot, bounce };
  cineInit(); new ResizeObserver(resize).observe(host); resize();
}
function resize() {
  const { renderer, camera, host } = R3; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (CINE.Q) { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); if (s.x !== CINE.w || s.y !== CINE.h) cineTargets(s.x, s.y); }
}
