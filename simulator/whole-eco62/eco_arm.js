/* Born, Not Made, Whole process with the RealMan ECO62 in place of the DexArm (23 Dec 2026, second version).
   The page, the timeline and the recorded physics are those of simulator/whole. The arms of the tails A, B and C are drawn anew.
   Nothing is worked out here: the page plays the joint path of eco_path.json as it stands, straight from pose to pose, and that same path is
   what the collision engine of the project (hit.c, branch workdata, bnm/engine) has gone through piece by piece on the real surfaces.
   The new arm (tail D) is still the printed DexArm of the original run. */
(function () {
"use strict";
const E = ECO62, HERE = new URL("../whole-eco62/", document.baseURI).href, RAD = Math.PI / 180, BAR = 0.12;
let D = null, GEO = null, BASE = null, CUR = null;
const wait = [], M4 = THREE.Matrix4;
Promise.all([E.load(new URL("../", HERE).href), fetch(HERE + "eco_path.json?v=2").then((r) => r.json())]).then(([g, d]) => {
  GEO = g.geo; D = d; const b = d.base; BASE = E.mul(E.tr(b.x, b.y, b.z), E.mul(E.ry(b.pitch_deg * RAD), E.rz(b.yaw_deg * RAD))); wait.splice(0).forEach((f) => f());
}).catch((e) => console.error("ECO62", e));
/* the six joints and how far the nozzle is out, at a time: straight between two poses of the path */
function joints(k, t) {
  const P = D[k], T = P.t, n = T.length; let lo = 0, hi = n - 1; if (t <= T[0]) hi = 0; else if (t >= T[n - 1]) lo = n - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  const u = T[hi] > T[lo] ? (t - T[lo]) / (T[hi] - T[lo]) : 0, q = []; for (let j = 0; j < 6; j++) q.push(P.q[6 * lo + j] + (P.q[6 * hi + j] - P.q[6 * lo + j]) * u);
  return { q, ext: P.e[lo] + (P.e[hi] - P.e[lo]) * u };
}
const crankOut = (k, t) => { let w = 0; for (const c of D[k].bar) if (t >= c[0]) w = c[2] + (c[3] - c[2]) * Math.min(1, (t - c[0]) / (c[1] - c[0])); return w; };
const mat = (a) => new M4().set(...a), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S0 = new THREE.Vector3();
/* a part that the arm carries goes where the arm goes; the two shoulder motors wait turned like the third one, so that one grip serves at both ends */
const st0 = W.state; W.state = function (t) {
  const S = st0(t); if (S.arms) CUR = S; if (!D) return S;
  for (const k of ["A", "B", "C"]) for (const h of D[k].held) { const p = S.parts.find((x) => x.p.id === h.part), tl = S.tails[k]; if (!p || !tl) continue;
    if (h.wait && t <= h.t0) { p.rot3 = h.wait.slice(); continue; } if (t <= h.t0 || t >= h.t1) continue;
    const u = (t - h.t0) / (h.t1 - h.t0); mat(h.g0).decompose(P0, Q0, S0); mat(h.g1).decompose(P1, Q1, S0); P0.lerp(P1, u); Q0.slerp(Q1, u);
    const F = mat(E.fk(joints(k, t).q, BASE)[6]).multiply(new M4().compose(P0, Q0, S0.set(1, 1, 1))); F.decompose(P0, Q0, S0); p.w = W.toWorld(tl, [P0.x, P0.y, P0.z]); p.yawW = tl.yaw; p.rot3 = [Q0.x, Q0.y, Q0.z, Q0.w]; }
  return S; };
const make0 = makeArm; makeArm = function (parent, mixer) {
  const a = make0(parent, mixer), g = new THREE.Group(); g.visible = false; a.grp.add(g); a.eco = { g, links: {} };
  const go = () => { const mt = clayMat(0xeef1f3, { side: THREE.FrontSide, sub: 0.3, rough: 0.3, line: 0 }); mt.vertexColors = true;
    for (const n of E.meta.links) { const m = new THREE.Mesh(GEO[n], mt); m.matrixAutoUpdate = false; m.renderOrder = 6.5; g.add(m); a.eco.links[n] = m; }
    const f = D.base.foot, foot = new THREE.Mesh(new THREE.CylinderGeometry(f.r, f.r, f.h - 0.0005, 40).rotateX(Math.PI / 2).translate(0, 0, -(f.h + 0.0005) / 2), clayMat(0x7d828a, { rough: 0.35, line: 0 })); foot.matrixAutoUpdate = false; foot.matrix.copy(E.toM4(BASE)); g.add(foot);
    const white = clayMat(0xf4f3f0, { sub: 0.2, rough: 0.35, line: 0 }), c = a.eco.crank = new THREE.Group(); c.matrixAutoUpdate = false; g.add(c);      // the bar of 120 mm slides out of the tool; its cup sits at the end
    a.eco.bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.009, 0.009).translate(0.5, 0, 0), white); a.eco.leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.030, 14).rotateX(Math.PI / 2).translate(0, 0, 0.015), white); a.eco.pad = new THREE.Mesh(new THREE.CylinderGeometry(0.0100, 0.004, 0.012, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.033), clayMat(0xf4f3f0, { sub: 0.3, rough: 0.5, line: 0, side: THREE.DoubleSide })); c.add(a.eco.bar, a.eco.leg, a.eco.pad); a.eco.ok = true; };
  if (GEO) go(); else wait.push(go); return a;
};
const keyOf = (a) => { for (const k of ["A", "B", "C"]) if (OBJ.tails[k] && OBJ.tails[k].arm === a) return k; return null; };
const pose0 = poseArmObj; poseArmObj = function (a, base, q, ext) {
  const f = pose0(a, base, q, ext), k = keyOf(a), on = !!(k && a.eco && a.eco.ok && CUR && CUR.arms[k]);
  if (a.eco) a.eco.g.visible = on; for (const n in a.links) a.links[n].visible = !on; a.org.base.visible = a.org.yaw.visible = !on; if (a.eco) a.eco.F = null; if (!on) return f;
  const J = joints(k, CUR.t), F = E.fk(J.q, BASE), L = D.base.tool + 0.035 * J.ext, w = crankOut(k, CUR.t); E.meta.links.forEach((n, i) => a.eco.links[n].matrix.copy(E.toM4(F[i])));
  a.eco.F = F[6]; a.eco.L = L; a.eco.J = J; const c = a.eco.crank; c.visible = w > 0.02; if (c.visible) { c.matrix.copy(E.toM4(E.mul(F[6], E.tr(0, 0, L - 0.014)))); a.eco.bar.scale.x = BAR * w; a.eco.leg.position.x = a.eco.pad.position.x = BAR * w; } return f;
};
/* the one head keeps its form, on the flange and along the axis of the sixth joint; the box spans 22 mm behind the flange to 30 mm before it, as the engine has it */
const head0 = setHead, Z = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(); setHead = function (a, f, q, ext, printing, wide) {
  head0(a, f, q, ext, printing, wide); if (!a.eco || !a.eco.F) return; const m = a.eco.F, L = a.eco.L, s = 0.030, Ls = L - s;
  Z.set(-m[2], -m[6], -m[10]); X.set(m[0], m[4], m[8]); Y.crossVectors(Z, X); a.head.quaternion.setFromRotationMatrix(new M4().makeBasis(X, Y, Z)); a.head.position.set(m[3] + s * m[2], m[7] + s * m[6], m[11] + s * m[10]);
  a.stem.scale.set(1, 1, Math.max(0.001, Ls - 0.006)); a.noz.position.set(0, 0, -Ls + 0.012 * (1 - Math.min(1, ext))); a.cup.position.set(0, 0, -Ls + 0.006); a.nip.position.set(0, 0, -Ls + 0.006); if (a.mix) a.mix.g.position.set(0, 0, -Ls);
};
crankLine = function (S, k) { const R = SC3.cranks[k]; R.bar.visible = R.cup.visible = false; };      // the old folding bar of the DexArm
window.WHOLE_ECO = { joints, crankOut, get data() { return D; }, tipErr(k) { const a = OBJ.tails[k].arm, m = a.eco.F, L = a.eco.L, t = CUR.arms[k].tip; return Math.hypot(m[3] + L * m[2] - t[0], m[7] + L * m[6] - t[1], m[11] + L * m[10] - t[2]) * 1000; } };
})();
