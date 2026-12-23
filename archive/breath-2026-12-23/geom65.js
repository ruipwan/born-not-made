/* Born, Not Made. Breath v6.5: the body's geometry, shared by the picture (body65.js), the model (model.js) and the audit.
   Needs window.V65 (data65.js, written by make_data.py from study_v65.py). No THREE here: plain numbers, so node can run it.
   Frames
   - hull frame: x from the tail tip along the hull, y up, z to the body's right (the study's frame, scaled and with the canal plane moved back).
   - body frame: origin at the pod's front face centre, x along the cavity axis toward the opening centre, y up. The hull frame turned by -TILT.
   A body's state: { g } 0 = pack (folded), 1 = grown; optional host = { off: [x, y], pitch } (this body's body frame inside the host's body frame,
   same heading) to neck the skin through the host's opening. */
(function (root) {
  "use strict";
  const V = root.V65, H = V.hull, S = V.N.size, DEG = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function interp(xa, ya, x) { if (x <= xa[0]) return ya[0]; const n = xa.length; if (x >= xa[n - 1]) return ya[n - 1]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xa[m] > x) hi = m; else lo = m; } const t = (x - xa[lo]) / (xa[hi] - xa[lo]); return ya[lo] + t * (ya[hi] - ya[lo]); }
  const sec = (x) => ({ b: interp(H.x, H.b, x), c: interp(H.x, H.c, x), cb: interp(H.x, H.cb, x), z: interp(H.x, H.z, x) });
  const TW = H.T_W, XT = H.XT, XF = H.XF, PL = S.POD_L, PR = S.POD_R, PODY = H.lum0[1];
  const TILT = Math.atan2(H.ldir[1], H.ldir[0]), cT = Math.cos(TILT), sT = Math.sin(TILT);
  const h2b = (x, y, z) => { const dx = x - H.lum0[0], dy = y - H.lum0[1]; return [dx * cT + dy * sT, -dx * sT + dy * cT, z || 0]; };
  const b2h = (x, y, z) => [H.lum0[0] + x * cT - y * sT, H.lum0[1] + x * sT + y * cT, z || 0];
  // the canal plane (20.8 deg in the hull), through the opening centre
  const nH = [Math.cos(20.8 * DEG), Math.sin(20.8 * DEG)], dH = nH[0] * H.open_c[0] + nH[1] * H.open_c[1];
  const ahead = (x, y) => nH[0] * x + nH[1] * y - dH;     // > 0: ahead of the opening plane
  const TH = H.cut.th, CX = H.cut.x;
  const wrapTh = (th) => ((th % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const cutX = (th) => interp(TH, CX, wrapTh(th));
  const RIN = (s) => ({ b: Math.max(0.5, s.b - TW), c: Math.max(0.5, s.c - TW), cb: Math.max(0.5, s.cb - TW) });
  // the inner skin's own cut with the plane, per angle (bisection on the offset section)
  const CXI = TH.map((th) => { let lo = XF, hi = CX[TH.indexOf(th)] + 0.0; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, s = sec(m), r = RIN(s), y = s.z + (Math.sin(th) >= 0 ? r.c : r.cb) * Math.sin(th); if (ahead(m, y) > 0) hi = m; else lo = m; } return (lo + hi) / 2; });
  const cutXi = (th) => interp(TH, CXI, wrapTh(th));
  const OB = h2b(H.open_c[0], H.open_c[1]), FRONT = OB[0];
  const NB = [nH[0] * cT + nH[1] * sT, -nH[0] * sT + nH[1] * cT];
  const RA = S.D_CLR / 2, RPK = S.D_PK / 2;
  // folding: the pack is the tail folded to 15 mm, the pod, and the front folded to L_front, all inside a D_PK envelope round the pod axis
  const FRONT_H = Math.max(...CX) - XF, KF0 = S.L_front / FRONT_H, KT0 = S.TAIL_FOLD / XT;
  const kF = (g) => lerp(KF0, 1, g), kT = (g) => lerp(KT0, 1, g);
  const mapX = (xh, g) => xh >= XF ? XF + (xh - XF) * kF(g) : xh <= XT ? XT - (XT - xh) * kT(g) : xh;
  const unmapX = (xp, g) => xp >= XF ? XF + (xp - XF) / kF(g) : xp <= XT ? XT - (XT - xp) / kT(g) : xp;
  const frontEnd = (g) => XF + (Math.max(...CX) - XF) * kF(g), tailEnd = (g) => XT - XT * kT(g);
  // the gathered envelope of a pack: D_PK round the pod axis, rounded at the front
  function env(xp, g) { const e = frontEnd(g), R = RPK; const f = clamp((xp - (e - 26)) / 26, 0, 1); return R * Math.sqrt(Math.max(0.03, 1 - f * f * 0.93)); }
  // soft wrinkles of the folded skin (deterministic: the picture and the audit use the same)
  function wr(xp, th) { const ph = ((xp / 11 + 0.16 * Math.sin(3 * th + 1 + 0.01 * xp) + 0.11 * Math.sin(5 * th + 2.3)) % 1 + 1) % 1;
    return 1.6 * (-Math.cos(2 * Math.PI * ph) * 0.6 + 0.4 * Math.sin(2 * Math.PI * xp / 7.3 + 0.3 * Math.sin(3 * th))) + 1.1 * (0.5 * Math.sin(9 * th + 0.05 * xp + 0.3) + 0.35 * Math.sin(14 * th - 0.07 * xp + 1.9)); }
  const wrin = (st, xp, th) => st.g < 1 ? Math.abs(wr(xp, th)) * (1 - st.g) * (podSpan(xp) ? 0.5 : 1) * sm(0, 6, xp - tailEnd(st.g)) : 0;
  const podSpan = (xp) => xp > XT - 2 && xp < XF + 2;
  // the section of a body in state st at the full form's hull station xh: centre height, half sizes (outer), the mapped station
  function secState(st, xh) {
    const g = st.g, s = sec(xh), xp = mapX(xh, g);
    let cy = lerp(PODY, s.z, g), b = s.b, c = s.c, cb = s.cb;
    if (g < 1) { const e = env(xp, g); b = lerp(Math.min(b, e), b, g); c = lerp(Math.min(c, e), c, g); cb = lerp(Math.min(cb, e), cb, g); }
    if (st.host) {   // necked through the host's opening: inside (and just ahead of) the host's plane the section stays inside the clear opening
      const pb = h2b(xp, cy, 0), q = toHost(st, pb[0], pb[1]), dP = (q[0] - OB[0]) * NB[0] + (q[1] - OB[1]) * NB[1];
      if (dP < 90) { const lim = RA - 1.2 + Math.max(0, q[0] - (S.X_LIPFWD + 2)) * 0.9;   // the neck opens only ahead of the slanted lip's lowest, most forward point
        const yo = q[1] - S.YC;   // the clear opening's centre stands YC above the cavity axis
        c = Math.min(c, Math.max(2, lim - yo)); cb = Math.min(cb, Math.max(2, lim + yo)); b = Math.min(b, Math.sqrt(Math.max(4, lim * lim - yo * yo))); }
    }
    return { xh, xp, cy, b, c, cb, s };
  }
  function toHost(st, x, y) { const p = st.host.pitch || 0, c = Math.cos(p), s = Math.sin(p); return [st.host.off[0] + x * c + y * s, st.host.off[1] - x * s + y * c]; }
  // a point of the outer skin: row u in [0, 1] from the tail tip to the cut, angle th (0 = right side, pi/2 = top)
  function outerPt(st, u, th, out) {
    const xh = cutX(th) * u, q = secState(st, xh), st_ = Math.sin(th), ct = Math.cos(th), cc = st_ >= 0 ? q.c : q.cb;
    let y = q.cy + cc * st_, z = q.b * ct;
    const w = wrin(st, q.xp, th);   // folds dent the skin inward only: the pack's envelope is its outer limit
    if (w) { const n = Math.hypot(st_ * q.b, ct * cc) || 1, ny = st_ * q.b / n, nz = ct * cc / n; y -= w * ny; z -= w * nz; }
    out[0] = q.xp; out[1] = y; out[2] = z; return out;
  }
  // the inner skin (cavity wall): from the pod face to the inner cut. Exists only as the body opens (g above 0.55)
  const OPEN = (g) => sm(0.55, 1, g);
  function innerPt(st, u, th, out) {
    const xh = XF + (cutXi(th) - XF) * u, q = secState(st, xh), r = RIN(q), k = OPEN(st.g), st_ = Math.sin(th), ct = Math.cos(th);
    const cc = (st_ >= 0 ? r.c : r.cb) * k; out[0] = q.xp; out[1] = q.cy + cc * st_; out[2] = r.b * k * ct; return out;
  }
  // the rolled lip: a half round of radius TW / 2 joining the outer cut ring to the inner cut ring
  function lipPt(st, th, a, out) {   // a in [0, pi]: 0 at the outer cut, pi at the inner cut
    const o = outerPt(st, 1, th, [0, 0, 0]), i = innerPt(st, 1, th, [0, 0, 0]), m = [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2, (o[2] + i[2]) / 2];
    const hx = (o[0] - i[0]) / 2, hy = (o[1] - i[1]) / 2, hz = (o[2] - i[2]) / 2, hr = Math.hypot(hx, hy, hz) || 1, R = hr;
    const ux = hx / hr, uy = hy / hr, uz = hz / hr, f = [nH[0] * cT + nH[1] * sT, 0, 0];   // forward: along the plane normal in the hull frame
    const nx = nH[0], ny = nH[1], dot = ux * nx + uy * ny, fx = nx - dot * ux, fy = ny - dot * uy, fz = -dot * uz, fn = Math.hypot(fx, fy, fz) || 1;
    out[0] = m[0] + R * (Math.cos(a) * ux + Math.sin(a) * fx / fn); out[1] = m[1] + R * (Math.cos(a) * uy + Math.sin(a) * fy / fn); out[2] = m[2] + R * (Math.cos(a) * uz + Math.sin(a) * fz / fn); return out;
  }
  // depth of a hull-frame point inside the solid of a body in state st (wall water, tail, pod; the cavity and the navel hole are open). 0 outside.
  function depth(st, x, y, z) {
    const g = st.g, te = tailEnd(g), fe = frontEnd(g) + TW;
    if (x < te - 0.5 || x > fe) return lipDepth(st, x, y, z);
    const xh = unmapX(x, g), q = secState(st, xh), dy = y - q.cy, cc = dy >= 0 ? q.c : q.cb;
    const th = Math.atan2(dy / cc, z / q.b), r = Math.hypot(dy, z), Ro = Math.hypot(cc * Math.sin(th), q.b * Math.cos(th));
    let d = Ro - wrin(st, x, th) - r;
    d = Math.min(d, mapX(cutX(th), g) - x + (g >= 1 ? 0 : 0));   // the front edge (closed by the lip below)
    if (x - te < 30 && r < 3.6 && xh < XT) return lipDepth(st, x, y, z);   // the navel socket and channel: a hole
    if (x > XF && OPEN(g) > 0) {   // the open cavity
      const ri = RIN(q), k = OPEN(g), ci = (dy >= 0 ? ri.c : ri.cb) * k, bi = ri.b * k, thi = Math.atan2(dy / ci, z / bi), Ri = Math.hypot(ci * Math.sin(thi), bi * Math.cos(thi));
      d = x < mapX(cutXi(th), g) ? Math.min(d, r - Ri) : 0;   // ahead of the inner cut only the rolled lip is solid (lipDepth)
    }
    return Math.max(0, d, lipDepth(st, x, y, z));
  }
  function lipDepth(st, x, y, z) {   // inside the rolled lip's half round
    if (OPEN(st.g) <= 0) return 0;
    const sc = sec(H.open_c[0]), th = Math.atan2((y - sc.z) / sc.c, z / sc.b); let best = 0;
    for (const dt of [-0.06, 0, 0.06]) { const o = outerPt(st, 1, th + dt, [0, 0, 0]), i = innerPt(st, 1, th + dt, [0, 0, 0]);
      const m = [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2, (o[2] + i[2]) / 2], R = Math.hypot(o[0] - i[0], o[1] - i[1], o[2] - i[2]) / 2, d = Math.hypot(x - m[0], y - m[1], z - m[2]);
      if (R - d > best) best = R - d; }
    return best;
  }
  // surface sample points (hull frame) of a body: outer skin, lip, inner skin
  function samples(st, nu, nth) {
    const out = [], p = [0, 0, 0];
    for (let i = 0; i <= nu; i++) for (let j = 0; j < nth; j++) { const th = 2 * Math.PI * j / nth; outerPt(st, i / nu, th, p); out.push([p[0], p[1], p[2], "skin"]); }
    if (OPEN(st.g) > 0) { for (let i = 0; i <= nu; i++) for (let j = 0; j < nth; j++) { const th = 2 * Math.PI * j / nth; innerPt(st, i / nu, th, p); out.push([p[0], p[1], p[2], "cavity wall"]); }
      for (let j = 0; j < nth; j++) for (let a = 0; a <= 4; a++) { lipPt(st, 2 * Math.PI * j / nth, Math.PI * a / 4, p); out.push([p[0], p[1], p[2], "lip"]); } }
    return out;
  }
  // the lowest point of a body's outer skin in its own body frame (resting level), and where (body x)
  function lowest(st) { let lo = [0, 1e9], p = [0, 0, 0]; for (let i = 0; i <= 160; i++) for (let j = 0; j < 96; j++) { outerPt(st, i / 160, 2 * Math.PI * j / 96, p); const b = h2b(p[0], p[1], p[2]); if (b[1] < lo[1]) lo = [b[0], b[1]]; } return lo; }
  // the tail tip (navel socket mouth) of a body in its body frame
  const tailTip = (g) => h2b(tailEnd(g), lerp(PODY, sec(0.5).z, g), 0);
  // the jet ports: flush in the tail skin 30 mm from the tip (full form), and the jet direction (backward, 35 deg out, 20 deg down)
  function jetPorts(st) { const out = []; for (const side of [1, -1]) { const th = side > 0 ? -0.33 : Math.PI + 0.33, p = outerPt(st, 30 / cutX(th), th, [0, 0, 0]); out.push({ side, h: p, b: h2b(p[0], p[1], p[2]) }); } return out; }
  // the pod frame: x from the rear face, in the hull frame the pod lies along x at PODY
  const podToHull = (x, y, z) => [XT + x, PODY + y, z];
  // the cavity's free radius round a line at body height yc, at body station xb (the inner skin, hull offset by TW): for the bag and the cup
  function cavR(xb, yc) { const h = b2h(xb, yc, 0), s = sec(h[0]), r = RIN(s), dy = h[1] - s.z; return Math.max(0, Math.min(r.b, r.c - dy, r.cb + dy)); }
  const G65 = { cavR, V, H, S, TW, XT, XF, PL, PR, PODY, TILT, h2b, b2h, sec, cutX, cutXi, RIN, OB, NB, nH, dH, ahead, FRONT, RA, RPK, kF, kT, mapX, unmapX, frontEnd, tailEnd, env, wr,
    secState, outerPt, innerPt, lipPt, depth, samples, lowest, tailTip, jetPorts, podToHull, OPEN, interp, util: { clamp, lerp, sm } };
  root.G65 = G65;
  if (typeof module !== "undefined" && module.exports) module.exports = G65;
})(typeof window !== "undefined" ? window : globalThis);
