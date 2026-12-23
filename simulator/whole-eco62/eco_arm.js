/* Born, Not Made, Whole process with the RealMan ECO62 in place of the DexArm (23 Dec 2026, a first try).
   The page, the timeline and the recorded physics are those of simulator/whole. Only the arms of the tails A, B and C are drawn anew:
   the joint angles come from a search over the whole run (eco_path.json) and are finished here, frame by frame, so that the tool tip
   meets the same point as before. The new arm (tail D) is still the printed DexArm of the original run. */
(function () {
"use strict";
const E = ECO62, HERE = new URL("../whole-eco62/", document.baseURI).href, W6 = 0.12;
let D = null, GEO = null, BASE = null, CUR = null;
const wait = [], tip = [0, 0, 0];
Promise.all([E.load(new URL("../", HERE).href), fetch(HERE + "eco_path.json").then((r) => r.json())]).then(([g, d]) => {
  GEO = g.geo; D = d; const b = d.base; BASE = E.mul(E.tr(b.x, b.y, b.z), E.ry(b.pitch_deg * Math.PI / 180)); wait.splice(0).forEach((f) => f());
}).catch((e) => console.error("ECO62", e));
const st0 = W.state; W.state = function (t) { const S = st0(t); if (!CUR || S.arms) CUR = S; return S; };
/* least squares on the tip and on the tool axis; the axis asked for is the one of the table, so a leaning tool stays leaning */
function solve(p, ax, q0, L) {
  const lim = E.limits; let q = q0.slice(); const F = (q) => { const f = E.fk(q, BASE), m = f[6]; return [m[3] + L * m[2], m[7] + L * m[6], m[11] + L * m[10], m[2], m[6], m[10]]; };
  for (let n = 0; n < 6; n++) { const a = F(q), e = [0, 1, 2].map((i) => p[i] - a[i]).concat([0, 1, 2].map((i) => W6 * (ax[i] - a[3 + i]))); if (Math.hypot(...e) < 1e-4) break;
    const J = [[], [], [], [], [], []], h = 1e-5; for (let j = 0; j < 6; j++) { const z = q.slice(); z[j] += h; const b = F(z); for (let r = 0; r < 6; r++) J[r][j] = (r < 3 ? 1 : W6) * (b[r] - a[r]) / h; }
    const A = J.map((r, i) => J.map((s, k) => r.reduce((v, x, j) => v + x * s[j], 0) + (i === k ? 5e-5 : 0)).concat(e[i]));
    for (let c = 0; c < 6; c++) { let b = c; for (let r = c + 1; r < 6; r++) if (Math.abs(A[r][c]) > Math.abs(A[b][c])) b = r; [A[c], A[b]] = [A[b], A[c]]; for (let r = 0; r < 6; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 7; k++) A[r][k] -= f * A[c][k]; } }
    const y = A.map((r, i) => r[6] / r[i]); for (let j = 0; j < 6; j++) { let d = 0; for (let r = 0; r < 6; r++) d += J[r][j] * y[r]; q[j] = Math.max(lim[j][0], Math.min(lim[j][1], q[j] + Math.max(-0.3, Math.min(0.3, d)))); } }
  return q;
}
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
function joints(k, a, t, L) {
  const P = D[k], T = P.t, n = T.length; let lo = 0, hi = n - 1; if (t <= T[0]) hi = 0; else if (t >= T[n - 1]) lo = n - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } 
  const q0 = P.q.slice(6 * lo, 6 * lo + 6), q1 = P.q.slice(6 * hi, 6 * hi + 6), u = hi > lo ? Math.max(0, Math.min(1, (t - T[lo]) / (T[hi] - T[lo]))) : 0;
  q1[5] = near(q0[5], q1[5]); const q = q0.map((v, i) => v + (q1[i] - v) * u), far = Math.max(...q0.slice(0, 5).map((v, i) => Math.abs(v - q1[i])));
  const w = W.awayW(k, t), low = D.low; if (w > 0) return q.map((v, i) => v + (low[i] - v) * w);
  if (far > 0.6 && u > 0 && u < 1) {      // the arm changes its posture here: it keeps the old one, on the point, until seconds before the next move; then the joints go straight from one to the other and the tip leaves the path
    const s = Math.min(8, T[hi] - T[lo]), v = Math.max(0, (t - T[hi] + s) / s), e = v * v * (3 - 2 * v); if (e > 0) return q0.map((x, i) => x + (q1[i] - x) * e);
    const m = E.fk(q0, BASE)[6]; return solve(a.tip, [m[2], m[6], m[10]], q0, L); }
  const m = E.fk(q, BASE)[6]; return solve(a.tip, [m[2], m[6], m[10]], q, L);
}
const make0 = makeArm; makeArm = function (parent, mixer) {
  const a = make0(parent, mixer), g = new THREE.Group(); g.visible = false; a.grp.add(g); a.eco = { g, links: {} };
  const go = () => { const mat = clayMat(0xeef1f3, { side: THREE.FrontSide, sub: 0.3, rough: 0.3, line: 0 }); mat.vertexColors = true;
    for (const n of E.meta.links) { const m = new THREE.Mesh(GEO[n], mat); m.matrixAutoUpdate = false; m.renderOrder = 6.5; g.add(m); a.eco.links[n] = m; }
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.03, 40).rotateX(Math.PI / 2).translate(0, 0, -0.0155), clayMat(0x7d828a, { rough: 0.35, line: 0 })); seat.matrixAutoUpdate = false; seat.matrix.copy(E.toM4(BASE)); g.add(seat);
    a.eco.block = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.014, 28).rotateX(Math.PI / 2).translate(0, 0, 0.007), clayMat(0xc4c8cc, { rough: 0.25, line: 0 })); a.eco.block.matrixAutoUpdate = false; g.add(a.eco.block); a.eco.ok = true; };
  if (GEO) go(); else wait.push(go); return a;
};
const keyOf = (a) => { for (const k of ["A", "B", "C"]) if (OBJ.tails[k] && OBJ.tails[k].arm === a) return k; return null; };
const Z = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
const pose0 = poseArmObj; poseArmObj = function (a, base, q, ext) {
  const f = pose0(a, base, q, ext), k = keyOf(a), on = !!(k && a.eco && a.eco.ok && CUR && CUR.arms[k]);
  if (a.eco) a.eco.g.visible = on; for (const n in a.links) a.links[n].visible = !on; a.org.base.visible = a.org.yaw.visible = !on; a.eco && (a.eco.F = null); if (!on) return f;
  const L = D.base.tool + 0.035 * (ext || 0), J = joints(k, CUR.arms[k], CUR.t, L), F = E.fk(J, BASE); E.meta.links.forEach((n, i) => a.eco.links[n].matrix.copy(E.toM4(F[i]))); a.eco.block.matrix.copy(E.toM4(F[6])); a.eco.F = F[6]; a.eco.L = L; a.eco.q = J; return f;
};
/* the one head keeps its form, on the flange and along the axis of the sixth joint */
const head0 = setHead; setHead = function (a, f, q, ext, printing, wide) {
  head0(a, f, q, ext, printing, wide); if (!a.eco || !a.eco.F) return; const m = a.eco.F, A = G.arm.tools, Ls = A.cup + (A.needle - A.cup) * ext;
  Z.set(-m[2], -m[6], -m[10]); X.set(m[0], m[4], m[8]); Y.crossVectors(Z, X); a.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const s = a.eco.L - Ls; a.head.position.set(m[3] + s * m[2], m[7] + s * m[6], m[11] + s * m[10]);
};
window.WHOLE_ECO = { solve, joints, get data() { return D; }, tipErr(k) { const a = OBJ.tails[k].arm, m = a.eco.F, L = a.eco.L, t = CUR.arms[k].tip; return Math.hypot(m[3] + L * m[2] - t[0], m[7] + L * m[6] - t[1], m[11] + L * m[10] - t[2]) * 1000; } };
})();
