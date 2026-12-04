/* Breath version (v2): the physics of the page, shared by the page and by the design study (node).
   Frame as in simple.json: x along the parent body toward the mouth, y port, z up, meters; origin on the docking plane, on the inner floor.
   Every number the page shows is computed here from the hull of the Simple version (simple.json) and from the constants below; each constant says where it comes from. */
(function (root) {
  "use strict";
  const G = 9.81, RHO = 998, PATM = 101325, PSI = 6894.76, LBF = 4.448, INH2O = 249.09;
  /* ---------- constants, with their origin ---------- */
  const C = {
    // Dragon Skin 10, Smooth-On "Dragon Skin Series" technical bulletin: specific gravity 1.07, 100 % modulus 22 psi, tensile strength 475 psi, elongation at break 1000 %
    rho_s: 1070, mod100: 22 * PSI, tensile: 475 * PSI,
    t_end: 0.0008, t_band: 0.0014,          // skin as cast: 0.8 mm at nose and tail, 1.4 mm over the full part of the body (the waist band), design choice
    band: [0.06, 0.74],                      // the waist band, as un (0 nose, 1 tail end), with soft edges
    // the envelope: the fish form of the Simple version (its geo.py FISH profile), cast unstretched with soft pleats, folded into a pack
    um: 0.32, pn: 2.2, pt: 1.15, qt: 0.70, re: 0.16,
    L_grown: 0.566, D_grown: 0.328,          // the grown size of the Simple version, kept
    lam_g: 1.10,           // skin stretch when grown: most of the growth is unfolding, little is stretch (design choice)
    L_pack: 0.150, R_pack: 0.042,            // reference pack size; each option scales it so the pack holds its skin and kit with 8 % air (packFill 0.92)
    packFill: 0.92,
    pleatA: 0.20, nFold: 7, nRing: 7,        // pleat depth of the pack (fraction of the radius); lengthwise folds and ring pleats (drawing and volume)
    p_unfold: 300,         // Pa, pressure at which the pleats open: assumed (the value of the Simple version), not modeled
    // the navel: a duckbill check valve cast into a reinforced patch with a steel washer; placed at the buoyancy centroid of the birth state (found by solve)
    patch_r: 0.030, patch_t: 0.003, neck_b: 0.090,
    m_navel: 0.015,        // extra silicone of the patch, steel washer 30 x 1.5 mm, duckbill (estimate)
    m_valves: 0.006,       // relief valve and snorkel float valve, 3 g each (estimate)
    m_fin: 0.012,          // soft fin and dorsal ridge, molded with the skin (estimate)
    // option A: the sealed kit of the Simple version, inside the pack at the belly (simple.json kit: 118.3 g, 89.9 cm3); its water jet runs in a sealed tube through the belly
    m_kitA: 0.1183, v_kitA: 89.93e-6,
    // option B: the same parts in three sealed pods outside the skin (estimate: the kit plus three pod shells). The heavy one on the keel, the two others alike, one each side
    pods: [
      { id: "P1", name: "Keel pod", what: "battery, board, radio, charging coil, water jet pump", m: 0.064, v: 46e-6, size: [0.070, 0.050, 0.014], qMeet: 0.0, th: 1.0, dx: 0.050 },
      { id: "P2", name: "Breath pod", what: "air pump, snorkel tube with float valve, small cell", m: 0.035, v: 27e-6, size: [0.044, 0.032, 0.020], qMeet: 0.15, th: 0.66, dx: 0.0 },
      { id: "P3", name: "Sense pod", what: "sensors, light, small cell; same mass as the breath pod", m: 0.035, v: 27e-6, size: [0.044, 0.032, 0.020], qMeet: 0.15, th: -0.66, dx: 0.0 },
    ],
    m_disc: 0.0012,        // steel disc on the skin under each pod, 15 x 0.8 mm (estimate)
    // K&J Magnetics D62-N52 disc magnet, 9.5 x 3.2 mm: 5.46 lb pull on a thick steel plate (product page); through the skin onto a thin disc taken as one tenth (assumed, bench test)
    pod_pull: 5.46 * LBF * 0.1,
    // K&J Magnetics RC44-N52 ring magnet, 19 x 6.4 x 6.4 mm: 21.81 lb pull on a thick steel plate (product page). Pull against gap: image disc model, ASSUMED (the page gives no curve)
    ring_pull: 21.81 * LBF, ring_R: 0.009525, ring_L: 0.00635,
    tol: 0.10,             // hold force tolerance, plus or minus (the brief)
    seal_r: 0.005,         // radius of the face seal around the nozzle (recessed, outside the load path)
    // Vernay Laboratories, US 5,261,459: a cracking pressure of 2.125 inches of water in the preferred embodiment; zero back flow leakage in a static test at 8 inches of water
    p_crack: 2.125 * INH2O, p_backtest: 8 * INH2O,
    // pumps: ASSUMED catalog class diaphragm pump (not a cited product), as in the Simple version: 1.5 L/min free flow, about 40 kPa; the same class in the tail and in the newborn
    Q0: 1.5 / 60000, pmax: 40000,
    tube_r: 0.002, tube_L: 0.75, mu_air: 1.8e-5,          // the cord: 4 mm bore (design choice); air viscosity
    // the newborn's own water jet: the pump of the Simple kit, 39 mN at full duty (Simple version estimate: about 70 L/h through 3.5 mm); run at a low duty to leave
    jet_full: 0.039, jet_duty: 0.25, Cd: 0.5, addMass: 0.5,
    // charge through the seat: a coil of about 5 W at 60 % (assumed), during the fill; kit battery 1.85 Wh (Simple version)
    coil_W: 5, coil_eff: 0.6, batt_Wh: 1.85,
    // placement in the head: the trough of the Simple version (the old gel bowl) is filled by a printed insert, solid; its top is the seat floor
    z_seat: 0.105, x_nav: 0.250, rho_petg: 1270,
    m_head: 1.62, m_tail: 1.60,                          // shells of the Simple version (simple.json masses: 1.62 kg and 1.60 kg)
    dock_pull: 161,        // head and tail held together by three DC2-N52 magnets, 161 N (Simple version)
    h_w: 0.215,            // tank water level (chosen by the study: see STATUS.md)
    snork_h: 0.008,        // the snorkel: a short soft stub that lies on the skin inside the head; counted in the height that must pass the mouth
    clear: 0.010,          // wanted clearance at the mouth for the largest newborn the hold allows
    nPacks: 2, pack_gap: 0.004,          // one pack on the seat, one waiting in the channel (a steeper channel for more packs does not fit under the capsule)
    chan_deg: 21,          // slope of the floor channel (design choice: steeper than the liner friction angle)
    mu_liner: 0.30,        // the floor channel is lined with a slippery film: wet friction coefficient ASSUMED 0.3 (bare wet silicone on PETG is 0.5 to 1.5)
    // the organ: one sealed rounded capsule under the roof of the tail, above the water: air pump, battery, board
    caps: { c: [-0.080, 0.0, 0.300], r: [0.085, 0.068, 0.024], m: 0.42 },
  };
  /* ---------- derived ---------- */
  let mu, L0, R0, a0, kappa, kBal, kSph, LAM_PEAK, P_PEAK, NAVF = 1 - 0.32;
  function derive() { mu = C.mod100 / (2 - 1 / 4); L0 = C.L_grown / C.lam_g; R0 = C.D_grown / 2 / C.lam_g; a0 = L0 / 2; kappa = R0 * R0 / (2 * a0 * a0);
    kBal = mu * C.t_band / (R0 * (1 - kappa));          // hoop load at the fullest ring of a prolate body: N = p R (1 - R^2 / 2a^2); stretch taken even (bound)
    kSph = 2 * mu * C.t_band / R0;                       // the thin sphere law of v1, for comparison only
    LAM_PEAK = Math.pow(7, 1 / 6); P_PEAK = pEl(LAM_PEAK); }
  const fl = (l) => 1 / l - Math.pow(l, -7);
  const pEl = (l) => kBal * fl(l);
  derive();
  /* ---------- the body ---------- */
  const ss = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  function prof(un) {
    un = Math.min(Math.max(un, 1e-6), 1 - 1e-6);
    let r;
    if (un <= C.um) r = Math.pow(1 - Math.pow((C.um - un) / C.um, C.pn), 1 / C.pn);
    else r = C.re + (1 - C.re) * Math.pow(Math.max(Math.cos(0.5 * Math.PI * Math.pow((un - C.um) / (1 - C.um), C.pt)), 0), C.qt);
    if (un > 0.965) r *= Math.sqrt(Math.max(0, 1 - Math.pow((un - 0.965) / 0.035, 2)));
    return r;
  }
  const thick = (un) => C.t_end + (C.t_band - C.t_end) * ss((un - C.band[0] + 0.04) / 0.08) * (1 - ss((un - C.band[1] + 0.04) / 0.08));
  function bodyAt(q, ps) {
    q = Math.max(0, Math.min(2, q)); ps = ps || 1;
    const w = Math.min(1, q), lam = 1 + (C.lam_g - 1) * Math.max(0, q - 1), ew = ss(w), Lp = C.L_pack * ps, Rp = C.R_pack * ps;
    const L = (Lp + (L0 - Lp) * Math.pow(w, 0.9)) * lam, R = (Rp + (R0 - Rp) * w) * lam;
    const A = C.pleatA * Math.pow(1 - w, 1.2) + 0.012 * (1 - ss(q - 1));
    return { q, w, lam, L, R, A, ps, sideW: 0.86 + 0.14 * (1 - ew) };
  }
  function rAt(b, X, th) {
    const un = 1 - X / b.L, r = b.R * prof(un);
    const ph = 0.55 * Math.sin(3.1 * X / b.L * Math.PI) + 0.4 * (X / b.L);
    const P = Math.pow(0.5 - 0.5 * Math.cos(C.nFold * th + ph), 1.6);
    const Qr = Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * C.nRing * X / b.L), 1.6);
    const narrow = 1 - 0.42 * ss((un - 0.58) / 0.42);
    return { r: r * (1 - b.A * (0.62 * P + 0.38 * Qr)), sy: narrow * b.sideW };
  }
  function section(b, X, n) { const pts = []; for (let i = 0; i < n; i++) { const th = i / n * 2 * Math.PI, s = rAt(b, X, th); pts.push([s.sy * s.r * Math.sin(th), s.r * Math.cos(th)]); } return pts; }
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return Math.abs(a) / 2; }
  function polyCz(p) { let a = 0, cz = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length], c = u[0] * v[1] - v[0] * u[1]; a += c; cz += (u[1] + v[1]) * c; } return a ? cz / (3 * a) : 0; }
  function clipBelow(p, z) { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], ia = a[1] < z, ic = c[1] < z; if (ia) out.push(a); if (ia !== ic) { const t = (z - a[1]) / (c[1] - a[1]); out.push([a[0] + (c[0] - a[0]) * t, z]); } } return out; }
  const NX = 64, NT = 48, SEC = new Map();
  function secs(b) {
    const key = b.q.toFixed(6) + "/" + b.ps.toFixed(5); let S = SEC.get(key); if (S) return S;
    S = { X: [], p: [], zmin: 1e9, zmax: -1e9, ymax: 0, V: 0, Xc: 0 }; const dX = b.L / NX;
    for (let k = 0; k <= NX; k++) { const X = k * dX, wk = (k === 0 || k === NX) ? 0.5 : 1, p = section(b, X, NT), a = polyArea(p) * wk;
      S.X.push(X); S.p.push(p); S.V += a * dX; S.Xc += a * X * dX; for (const q of p) { S.zmin = Math.min(S.zmin, q[1]); S.zmax = Math.max(S.zmax, q[1]); S.ymax = Math.max(S.ymax, Math.abs(q[0])); } }
    S.Xc /= S.V; S.dX = dX; if (SEC.size > 4000) SEC.clear(); SEC.set(key, S); return S;
  }
  /* enclosed volume; volume below the water, its centroid along the body and its height; lowest and highest points; widest half width */
  function integrate(b, zAxis, level) {
    const S = secs(b); let Vs = 0, Xs = 0, Zs = 0;
    if (level !== undefined) { const lz = level - zAxis;
      if (lz >= S.zmax) { Vs = S.V; Xs = S.Xc * S.V; } else if (lz > S.zmin) for (let k = 0; k <= NX; k++) { const wk = (k === 0 || k === NX) ? 0.5 : 1, cp = clipBelow(S.p[k], lz), s = polyArea(cp) * wk; Vs += s * S.dX; Xs += s * S.X[k] * S.dX; Zs += s * polyCz(cp) * S.dX; } }
    return { V: S.V, Vs, Xc: S.Xc, Xs: Vs > 0 ? Xs / Vs : 0, Zs: Vs > 0 ? Zs / Vs : 0, zmin: S.zmin, zmax: S.zmax, ymax: S.ymax };
  }
  function skin(b) {            // area and the mass of the skin (thickness by position), and its centroid along the body
    const n = 72, m = 96; let A = 0, Vt = 0, Xm = 0; const P = (k, i) => { const X = k / m * b.L, th = i / n * 2 * Math.PI, s = rAt(b, X, th); return [X, s.sy * s.r * Math.sin(th), s.r * Math.cos(th)]; };
    const tri = (p, q, r) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; return 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); };
    for (let k = 0; k < m; k++) { const X = (k + 0.5) / m * b.L, t = thick(1 - X / b.L); for (let i = 0; i < n; i++) { const a = P(k, i), c = P(k + 1, i), d = P(k, i + 1), e = P(k + 1, i + 1), da = tri(a, c, e) + tri(a, e, d); A += da; Vt += da * t; Xm += da * t * X; } }
    return { A, V: Vt, Xm: Xm / Vt };
  }
  /* ---------- the neck ---------- */
  function lamUni(s) { if (s <= 0) return 1; let lo = 1, hi = 50; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (mu * (m - 1 / (m * m)) < s) lo = m; else hi = m; } return (lo + hi) / 2; }
  function neck0(T) { if (T <= 0) return 0; let h = 0; const n = 40, dr = (C.neck_b - C.patch_r) / n; for (let i = 0; i < n; i++) { const r = C.patch_r + (i + 0.5) * dr; h += (lamUni(T / (2 * Math.PI * r * C.t_band)) - 1) * dr; } return h; }
  let NECK = null;
  function neck(T) { if (!NECK) { NECK = []; for (let i = 0; i <= 400; i++) NECK.push(neck0(i * 0.1)); } if (T <= 0) return 0; const u = T / 0.1, i = Math.floor(u); if (i >= 400) return neck0(T); return NECK[i] + (NECK[i + 1] - NECK[i]) * (u - i); }
  /* ---------- the ring magnet: pull against the gap to the washer, image disc model calibrated to the catalog pull at contact (ASSUMED) ---------- */
  function ringPull(g) { const B = (z) => (z + C.ring_L) / Math.hypot(z + C.ring_L, C.ring_R) - z / Math.hypot(z, C.ring_R); return C.ring_pull * Math.pow(B(2 * g) / B(0), 2); }
  function gapFor(F) { let lo = 0, hi = 0.02; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (ringPull(m) > F) lo = m; else hi = m; } return (lo + hi) / 2; }
  /* ---------- the hull ---------- */
  function hullGrid(d) {
    const x0 = -0.30, x1 = 0.43, dx = 0.005, dz = 0.0025, NXg = Math.round((x1 - x0) / dx) + 1, NZ = 134;
    const hw = new Float32Array(NXg * NZ).fill(-1), zlo = new Float32Array(NXg).fill(9), zhi = new Float32Array(NXg).fill(-9);
    for (const key of ["tail", "chamber"]) { const v = d.hull[key].v, t = d.hull[key].t;
      for (let f = 0; f < t.length; f += 3) { const P = [t[f], t[f + 1], t[f + 2]].map((i) => [v[3 * i], v[3 * i + 1], v[3 * i + 2]]);
        const xa = Math.min(P[0][0], P[1][0], P[2][0]), xb = Math.max(P[0][0], P[1][0], P[2][0]);
        for (let k = Math.max(0, Math.ceil((xa - x0) / dx)); k <= Math.min(NXg - 1, Math.floor((xb - x0) / dx)); k++) { const xs = x0 + k * dx, pts = [];
          for (let e = 0; e < 3; e++) { const a = P[e], c = P[(e + 1) % 3]; if ((a[0] - xs) * (c[0] - xs) < 0 || a[0] === xs) { const tt = a[0] === c[0] ? 0 : (xs - a[0]) / (c[0] - a[0]); pts.push([a[1] + (c[1] - a[1]) * tt, a[2] + (c[2] - a[2]) * tt]); } }
          if (pts.length < 2) continue; const [p, q] = pts; zlo[k] = Math.min(zlo[k], p[1], q[1]); zhi[k] = Math.max(zhi[k], p[1], q[1]);
          const za = Math.min(p[1], q[1]), zb = Math.max(p[1], q[1]);
          for (let j = Math.max(0, Math.ceil(za / dz)); j <= Math.min(NZ - 1, Math.floor(zb / dz)); j++) { const z = j * dz, tt = zb === za ? 0 : (z - p[1]) / (q[1] - p[1]), y = Math.abs(p[0] + (q[0] - p[0]) * tt); if (y > hw[k * NZ + j]) hw[k * NZ + j] = y; } } } }
    const get = (x, z) => { const k = Math.round((x - x0) / dx), j = Math.round(z / dz); if (k < 0 || k >= NXg || j < 0 || j >= NZ) return -1; return hw[k * NZ + j]; };
    // fraction of each shell's area below a level (for the weight in water)
    const areaBelow = (key, level) => { const v = d.hull[key].v, t = d.hull[key].t; let A = 0, Ab = 0; for (let f = 0; f < t.length; f += 3) { const P = [t[f], t[f + 1], t[f + 2]].map((i) => [v[3 * i], v[3 * i + 1], v[3 * i + 2]]); const u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], w = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]], a = 0.5 * Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); A += a; if ((P[0][2] + P[1][2] + P[2][2]) / 3 < level) Ab += a; } return Ab / A; };
    return { x0, dx, dz, NX: NXg, NZ, hw, zlo, zhi, get, areaBelow };
  }
  const navelX = (b) => b.L * (b.navf ?? NAVF);
  /* ---------- everything ---------- */
  function solve(d, opt) {
    opt = opt || {}; derive(); const h_w = opt.h_w ?? C.h_w, optB = !!opt.B; const grid = opt.grid || hullGrid(d);
    NAVF = 1 - 0.32; let out = solve1(d, grid, h_w, optB);
    if (!out.fail) { for (let it = 0; it < 3; it++) { const I = integrate(out.exit.b, out.exit.zA, h_w); NAVF = I.Xs / out.exit.b.L; out = solve1(d, grid, h_w, optB); if (out.fail) break; } }
    out.NAVF = NAVF; return out;
  }
  function solve1(d, grid, h_w, optB) {
    const out = { B: optB, C, h_w, mu, L0, R0, a0, kappa, kBal, kSph, LAM_PEAK, P_PEAK, grid };
    out.P_PEAK_sphere = kSph * fl(LAM_PEAK);
    const mouth = d.mouth, lipZ = mouth.lip[1], lipX = mouth.lip[0], topZ = mouth.top[2], topX = mouth.top[0];
    out.mouth = { lipX, lipZ, topX, topZ, width: mouth.width, height: mouth.height };
    const cast = bodyAt(1), grown = bodyAt(2);
    const sk = skin(cast); out.A0 = sk.A; out.v_skin = sk.V; out.m_skin = sk.V * C.rho_s; out.skinXm = sk.Xm / cast.L;
    out.m_pods = C.pods.reduce((s, p) => s + p.m, 0);
    out.m_body = out.m_skin + C.m_navel + C.m_valves + C.m_fin + (optB ? 3 * C.m_disc : C.m_kitA);
    out.m_full = out.m_body + (optB ? out.m_pods : 0);
    out.v_inPack = out.v_skin + C.m_navel / 3000 + C.m_fin / C.rho_s + (optB ? 3 * C.m_disc / 7850 : C.v_kitA);
    const ref = integrate(bodyAt(0, 1), 0).V; out.ps = Math.cbrt(out.v_inPack / C.packFill / ref); const PS = out.ps, NV = NAVF; const BA = (q) => { const b = bodyAt(q, PS); b.navf = NV; return b; }; out.bAt = BA;
    const pack = BA(0), pi = integrate(pack, 0); out.V_pack = pi.V; out.packL = pack.L; out.packW = 2 * pi.ymax; out.packH = pi.zmax - pi.zmin;
    out.packWater = (out.m_body - RHO * out.V_pack) * G;
    out.V_cast = integrate(cast, 0).V; const gi = integrate(grown, 0); out.V_grown = gi.V; out.L_cast = cast.L; out.D_cast = 2 * R0;
    out.L_grown = grown.L; out.H_grown = gi.zmax - gi.zmin; out.W_grown = 2 * gi.ymax;
    /* the pods */
    const pods = optB ? C.pods.map((p) => Object.assign({}, p)) : [];
    const extra = (q) => { let m = 0, v = 0; for (const p of pods) if (q >= p.qMeet) { m += p.m; v += p.v; } return { m, v }; };
    const mAt = (q) => out.m_body + extra(q).m; out.mAt = mAt;
    const sealF = (pin, zA) => (pin + C.p_crack - RHO * G * (h_w - C.z_seat)) * Math.PI * C.seal_r * C.seal_r;
    function held(q) {
      const b = BA(q), I0 = integrate(b, 0), e = extra(q), so = 0.5 * out.v_skin * ss(q / 0.15); let T = 0, zA = 0, I = null, pin = 0;
      for (let it = 0; it < 60; it++) { const h = neck(Math.max(0, T)); zA = C.z_seat + h - I0.zmin; I = integrate(b, zA, h_w);
        pin = Math.max(C.p_unfold, pEl(b.lam)) + RHO * G * Math.max(0, h_w - zA);
        const Tn = RHO * G * (I.Vs + so * I.Vs / I.V + e.v) - (out.m_body + e.m) * G + sealF(pin, zA);
        if (Math.abs(Tn - T) < 1e-5) { T = Tn; break; } T += 0.6 * (Tn - T); }
      /* pitch about the navel: the buoyancy and the weight must line up with it (small body tilt, tail up if positive) */
      const Xn = navelX(b), Fb = RHO * G * (I.Vs + so * I.Vs / I.V), Wt = (out.m_body + e.m) * G, zN = -I0.zmin;      // navel height below the axis
      const eB = I.Xs - Xn, hB = I.Zs + zN, mk = optB ? 0 : C.m_kitA, ms = out.m_body - mk, eW = (ms * (out.skinXm * b.L - Xn) + mk * (-0.01)) / out.m_body, hW = (ms * zN + mk * 0.03) / out.m_body;
      const pitch = Math.atan2(Fb * eB - Wt * eW, Fb * hB - Wt * hW);
      return { q, b, T, zA, neck: neck(Math.max(0, T)), top: zA + I.zmax, bottom: zA + I.zmin, V: I.V, Vsub: I.Vs, pin, ymax: I.ymax, pitch };
    }
    out.held = held;
    for (const p of pods) { const h = held(Math.max(p.qMeet, 0.0)), b = h.b, X = navelX(b) + p.dx, th = p.th * Math.PI, s = rAt(b, X, th), y = s.sy * s.r * Math.sin(th), z = s.r * Math.cos(th), n = Math.hypot(y, z), half = p.size[2] / 2;
      Object.assign(p, { x: C.x_nav + p.dx, y: y + y / n * half, z: h.zA + z + z / n * half, ny: y / n, nz: z / n, fx: X / b.L, thr: th, wIn: (p.m - RHO * p.v) * G }); }
    out.pods = pods;
    const tab = []; for (let i = 0; i <= 100; i++) tab.push(held(i / 100)); out.tab = tab;
    const lerpTab = (key, q) => { if (!(q >= 0)) return NaN; q = Math.max(0, Math.min(1, q)); const i = Math.min(99, Math.floor(q * 100)), f = q * 100 - i; return tab[i][key] + (tab[i + 1][key] - tab[i][key]) * f; };
    out.Tat = (q) => lerpTab("T", q); out.zAat = (q) => lerpTab("zA", q); out.neckAt = (q) => lerpTab("neck", q); out.pitchAt = (q) => lerpTab("pitch", q);
    const qOfT = (F) => { for (let i = 0; i < 100; i++) if (tab[i + 1].T >= F && tab[i].T < F) return (i + (F - tab[i].T) / (tab[i + 1].T - tab[i].T)) / 100; return NaN; };
    const qOfV = (V) => { for (let i = 0; i < 100; i++) if (tab[i + 1].V >= V && tab[i].V < V) return (i + (V - tab[i].V) / (tab[i + 1].V - tab[i].V)) / 100; return NaN; };
    out.qOfT = qOfT; out.qOfV = qOfV;
    let mono = true; for (let i = 1; i <= 100; i++) if (tab[i].T < tab[i - 1].T - 1e-6) mono = false; out.T_monotonic = mono;
    out.pass = passage(grid, lipX, lipZ, topX);
    function floatAt(q, m) {
      const b = BA(q), I0 = integrate(b, 0), so = 0.5 * out.v_skin * ss(q / 0.15), e = extra(q); m = m ?? mAt(q); let lo = h_w - I0.zmax, hi = h_w - I0.zmin;
      for (let i = 0; i < 44; i++) { const zA = (lo + hi) / 2, I = integrate(b, zA, h_w); if (RHO * (I.Vs + so * I.Vs / I.V + e.v) > m) lo = zA; else hi = zA; }
      const zA = (lo + hi) / 2, I = integrate(b, zA, h_w); return { q, b, zA, Vs: I.Vs, Zs: I.Zs, bottom: zA + I.zmin, top: zA + I.zmax, draft: h_w - (zA + I.zmin), H: I.zmax - I.zmin, V: I.V };
    }
    out.floatAt = floatAt;
    const podsBy = (q) => pods.filter((p) => p.qMeet <= q);
    out.podWorld = (p, b, zA, xOff) => { const X = p.fx * b.L, s = rAt(b, X, p.thr), r = s.r + p.size[2] / 2, y = s.sy * r * Math.sin(p.thr), z = r * Math.cos(p.thr); return [xOff + X, y, zA + z]; };
    function clearance(f) {
      const b = f.b; let side = 9, lip = f.bottom - out.pass.floor, top = out.pass.roof - f.top - (optB ? 0 : C.snork_h);
      for (let k = 0; k <= 32; k++) { const X = k / 32 * b.L, p = section(b, X, 48); for (const q of p) { const j = Math.round((f.zA + q[1]) / out.pass.dz); if (j >= 0 && j < out.pass.hwMin.length && out.pass.hwMin[j] < 9) side = Math.min(side, out.pass.hwMin[j] - Math.abs(q[0])); } }
      for (const p of podsBy(f.q)) { const w = out.podWorld(p, b, f.zA, 0), hy = p.size[1] / 2, hz = p.size[2] / 2, ey = Math.abs(w[1]) + Math.abs(p.ny) * hz + Math.abs(p.nz) * hy, ez = Math.abs(p.nz) * hz + Math.abs(p.ny) * hy;
        for (const dzz of [-ez, 0, ez]) { const j = Math.round((w[2] + dzz) / out.pass.dz); if (j >= 0 && j < out.pass.hwMin.length && out.pass.hwMin[j] < 9) side = Math.min(side, out.pass.hwMin[j] - ey); }
        lip = Math.min(lip, w[2] - ez - out.pass.floor); top = Math.min(top, out.pass.roof - (w[2] + ez)); }
      if (optB) top = Math.min(top, out.pass.roof - f.top - C.snork_h);
      return { lip, top, side, min: Math.min(lip, top, side) };
    }
    out.clearance = clearance;
    let qa = 0.02, qb = 1.0; for (let i = 0; i < 30; i++) { const qm = (qa + qb) / 2; if (clearance(floatAt(qm)).min >= C.clear) qa = qm; else qb = qm; }
    out.qMax = qa;
    out.T_qmax = out.Tat(out.qMax); out.F_hold = out.T_qmax / (1 + C.tol);
    out.q_exit = qOfT(out.F_hold); out.q_lo = qOfT(out.F_hold * (1 - C.tol)); out.q_hi = qOfT(out.F_hold * (1 + C.tol));
    out.T0 = tab[0].T;
    if (!(out.q_exit > 0)) { out.fail = "no release"; return out; }
    out.exit = held(out.q_exit); out.exitFloat = floatAt(out.q_exit); out.exitClear = clearance(out.exitFloat);
    out.loFloat = floatAt(out.q_lo || 0); out.loClear = clearance(out.loFloat); out.hiFloat = floatAt(out.q_hi); out.hiClear = clearance(out.hiFloat);
    out.q80 = qOfV(0.8 * out.exit.V); out.T80 = out.Tat(out.q80); out.T100 = out.F_hold;
    out.pitchMax = Math.max(...tab.filter((h) => h.q <= out.q_hi && h.T > 2).map((h) => Math.abs(h.pitch))); out.pitchExit = out.exit.pitch;
    /* the magnet: the gap that gives the hold, and how much the hold moves per tenth of a millimeter */
    out.ringShare = out.F_hold / C.ring_pull; out.gap = gapFor(out.F_hold); out.gapSlope = (ringPull(out.gap - 0.0001) - ringPull(out.gap + 0.0001)) / 0.0002; out.gapTol = out.F_hold * C.tol / out.gapSlope;
    /* the navel at the largest hold */
    const Tm = out.F_hold * (1 + C.tol); out.Tmax = Tm;
    out.skinStress = Tm / (2 * Math.PI * C.patch_r * C.t_band); out.skinLam = lamUni(out.skinStress); out.patchSF = C.tensile / out.skinStress; out.neckMax = neck(Tm);
    /* filling through the cord: the pump against the line pressure (two check valves in the path: one outward at the nozzle, the navel duckbill) */
    out.tubeDp = 8 * C.mu_air * C.tube_L * C.Q0 / (Math.PI * Math.pow(C.tube_r, 4));
    const fillT = [0]; let t = 0;
    for (let i = 1; i <= 100; i++) { const a = tab[i - 1], c = tab[i], pLine = c.pin + 2 * C.p_crack + out.tubeDp, Q = C.Q0 * Math.max(0.05, 1 - pLine / C.pmax); t += (c.V - a.V) * (PATM + c.pin) / PATM / Q; fillT.push(t); }
    out.fillT = fillT; out.tAt = (q) => { q = Math.max(0, Math.min(1, q)); const i = Math.min(99, Math.floor(q * 100)), f = q * 100 - i; return fillT[i] + (fillT[i + 1] - fillT[i]) * f; };
    out.t_fill = out.tAt(out.q_exit); out.pLine = out.exit.pin + 2 * C.p_crack + out.tubeDp; out.pOpen = RHO * G * (h_w - C.z_seat) + C.p_crack;
    out.Vfree = (out.exit.V - tab[0].V) * (PATM + out.exit.pin) / PATM;
    out.chargeJ = C.coil_W * C.coil_eff * out.t_fill; out.chargeFrac = out.chargeJ / (C.batt_Wh * 3600);
    /* growing outside on the newborn's own pump; the pump stops at the grown pressure, the relief valve is the safety above it */
    out.p_grown = pEl(C.lam_g); out.p_stop = out.p_grown; out.p_relief = out.p_grown / (1 - C.tol);
    const lamOf = (p) => { let a = 1, c = LAM_PEAK; for (let i = 0; i < 60; i++) { const m = (a + c) / 2; if (pEl(m) < p) a = m; else c = m; } return (a + c) / 2; };
    out.relief_hi = out.p_relief * (1 + C.tol); out.peakMargin = P_PEAK / out.relief_hi; out.relief_ok = out.peakMargin >= 1.2; out.lam_relief = [lamOf(out.p_relief * (1 - C.tol)), lamOf(out.p_relief), out.relief_hi < P_PEAK ? lamOf(out.relief_hi) : NaN];
    out.grownAboveUnfold = out.p_grown > C.p_unfold * 1.1;
    { let tg = 0; for (let i = Math.ceil(out.q_exit * 100); i < 200; i++) { const a = BA(i / 100), c = BA((i + 1) / 100), pin = Math.max(C.p_unfold, pEl(c.lam)); tg += (integrate(c, 0).V - integrate(a, 0).V) * (PATM + pin) / PATM / (C.Q0 * (1 - pin / C.pmax)); } out.t_grow = tg; }
    out.growFloat = floatAt(2, out.m_full); out.backPress = [out.exitFloat, out.growFloat].map((f) => Math.max(C.p_unfold, pEl(f.b.lam)) - RHO * G * f.draft);
    out.draftFrac = [out.exitFloat.draft / out.exitFloat.H, out.growFloat.draft / out.growFloat.H];
    /* upright: center of mass under the axis (round sections: the axis is the metacenter); heel from any side offset */
    { const f = out.growFloat, b = f.b; let my = 0, mz = 0, m = 0; const ms = out.m_body - (optB ? 0 : C.m_kitA); m += ms; mz += ms * 0;          // skin and valves about the axis
      if (!optB) { const zk = integrate(b, 0).zmin + 0.03; m += C.m_kitA; mz += C.m_kitA * zk; }
      for (const p of pods) { const w = out.podWorld(p, b, 0, 0); m += p.m; my += p.m * w[1]; mz += p.m * w[2]; }
      out.cgBelow = -mz / m; out.heel = Math.atan2(Math.abs(my / m), Math.max(1e-6, -mz / m)) * 180 / Math.PI; }
    /* leaving on its own jet: the kit's water pump at a low duty, at the belly, pushing straight back */
    { out.F_jet = C.jet_full * C.jet_duty;
      const f = out.exitFloat, b = f.b, xTail0 = C.x_nav - navelX(b), dist = lipX + 0.01 - xTail0;
      const Af = polyArea(clipBelow(section(b, b.L * (1 - C.um), NT), h_w - f.zA)), m = mAt(out.q_exit) + C.addMass * RHO * f.Vs; let x = 0, v = 0, tt = 0; const dt = 0.005, xs = [0];
      while (x < dist && tt < 600) { const a = (out.F_jet - 0.5 * RHO * C.Cd * Af * v * v) / m; v += a * dt; x += v * dt; tt += dt; if (Math.abs(tt / 0.25 - Math.round(tt / 0.25)) < 1e-6) xs.push(x); }
      out.drift = { dist, t: tt, v, Af, m, xs, dt: 0.25, rise: f.zA - out.exit.zA };
      out.jetUnder = (f.draft > 0.012); }
    /* the floor channel: packs slide down to the seat by their own weight in water */
    { const Lp = out.packL, seat0 = C.x_nav - navelX(pack), xs0 = seat0 - C.pack_gap, x1 = xs0 - (C.nPacks - 1) * (Lp + C.pack_gap) - 0.01;
      const z1 = C.z_seat + (xs0 - x1) * Math.tan(C.chan_deg * Math.PI / 180);
      const slope = Math.atan2(z1 - C.z_seat, xs0 - x1);
      const chanZ = (x) => C.z_seat + Math.max(0, Math.min(1, (xs0 - x) / (xs0 - x1))) * (z1 - C.z_seat);
      out.mag = { Lp, seat0, front0: xs0, x1, z1, slope, chanZ };
      out.slideOK = Math.tan(slope) > C.mu_liner; out.slideBare = Math.tan(slope) > 0.5;
      out.slideForce = out.packWater * (Math.sin(slope) - C.mu_liner * Math.cos(slope));
      let fit = 9; for (let k = 1; k < C.nPacks; k++) { const xc = xs0 - (k - 0.5) * Lp - (k - 1) * C.pack_gap; for (const dxx of [-Lp / 2, 0, Lp / 2]) { const x = xc + dxx, zb = chanZ(x); for (const dz of [0.005, out.packH * 0.5, out.packH]) { const hw = grid.get(x, zb + dz); fit = Math.min(fit, (hw < 0 ? -1 : hw) - out.packW / 2); } } }
      out.mag.fit = fit;
      // the swelling body pushes the row up the channel: the front of the row against the body
      out.queueFront = (q) => { const h = held(Math.min(1, q)), b = h.b, S = secs(b), x0 = C.x_nav - navelX(b); let xf = out.mag.front0;
        for (let k = 0; k <= NX; k++) { let zb = 9; for (const p of S.p[k]) if (p[1] < zb) zb = p[1]; const x = x0 + S.X[k]; if (h.zA + zb < chanZ(x) + out.packH + 0.004) xf = Math.min(xf, x - 0.006); } return xf; };
      out.pushBack = out.mag.front0 - out.queueFront(out.q_hi); }
    { const m = out.mag, cp = C.caps; let cc = 9; for (let k = 1; k < C.nPacks; k++) { const xc = m.front0 - (k - 0.5) * m.Lp - (k - 1) * C.pack_gap - out.pushBack; for (const dxx of [-m.Lp / 2, 0, m.Lp / 2]) { const x = xc + dxx; if (Math.abs(x - cp.c[0]) < cp.r[0]) { const zc = cp.c[2] - cp.r[2] * Math.sqrt(Math.max(0, 1 - ((x - cp.c[0]) / cp.r[0]) ** 2)); cc = Math.min(cc, zc - (m.chanZ(x) + out.packH)); } } } m.capsClear = cc; m.rearPushed = m.x1 - out.pushBack; }
    /* the held body inside the head: clearance to the hull */
    { let worst = 9; for (const q of [out.q_exit, out.q_hi]) { const h = held(q), b = h.b, x0 = C.x_nav - navelX(b);
        for (let k = 0; k <= 32; k++) { const X = k / 32 * b.L, p = section(b, X, 36); for (const s of p) { const x = x0 + X, z = h.zA + s[1], hw = grid.get(x, z); const c = (hw < 0 ? -1 : hw - Math.abs(s[0])); worst = Math.min(worst, c, (grid.zhi[Math.round((x - grid.x0) / grid.dx)] || 9) - z); } } }
      out.heldClear = worst; }
    /* the capsule: inside the tail, above the water */
    { const cp = C.caps; let fit = 9; for (let i = 0; i < 24; i++) for (let j = 1; j < 12; j++) { const a = i / 24 * 2 * Math.PI, e = j / 12 * Math.PI - Math.PI / 2, x = cp.c[0] + cp.r[0] * Math.cos(e) * Math.cos(a), y = cp.c[1] + cp.r[1] * Math.cos(e) * Math.sin(a), z = cp.c[2] + cp.r[2] * Math.sin(e), hw = grid.get(x, z); fit = Math.min(fit, (hw < 0 ? -1 : hw) - Math.abs(y), (grid.zhi[Math.round((x - grid.x0) / grid.dx)] || 9) - z); }
      out.capsFit = fit; out.capsDry = cp.c[2] - cp.r[2] - h_w; out.capsVol = 4 / 3 * Math.PI * cp.r[0] * cp.r[1] * cp.r[2]; }
    /* hold down: the parent body against the strongest pull of the cord. Head and tail are one (docking magnets); the seat insert is solid PETG */
    { let Vins = 0; for (let k = 0; k < grid.NX; k++) { const x = grid.x0 + k * grid.dx; if (x < 0.036 || x > 0.372) continue; for (let j = 0; j < grid.NZ; j++) { const z = j * grid.dz; if (z > C.z_seat || z < grid.zlo[k]) continue; const hw = grid.get(x, Math.min(0.09, z)); if (hw > 0 && hw < 0.06) Vins += 2 * hw * grid.dx * grid.dz; } }
      out.V_insert = Vins; out.m_insert = Vins * C.rho_petg;
      const fh = grid.areaBelow("chamber", h_w), ft = grid.areaBelow("tail", h_w);
      const wShell = (m, f) => m * G * (1 - f * RHO / C.rho_petg);
      out.W_head = wShell(C.m_head, fh) + out.m_insert * G * (1 - RHO / C.rho_petg); out.W_tail = wShell(C.m_tail, ft) + C.caps.m * G;
      out.W_parent = out.W_head + out.W_tail; out.holdDownHead = out.W_head / Tm; out.holdDown = out.W_parent / Tm; out.dockOK = C.dock_pull > Tm; }
    out.podMargin = pods.length ? Math.min(...pods.map((p) => C.pod_pull / Math.max(1e-6, p.wIn))) : NaN;
    out.navelX = navelX; out.ringPull = ringPull;
    return out;
  }
  function passage(grid, lipX, lipZ, topX) {
    const NZ = grid.NZ, hwMin = new Float32Array(NZ).fill(9); let floor = lipZ, roof = 9;
    for (let k = 0; k < grid.NX; k++) { const x = grid.x0 + k * grid.dx; if (x < C.x_nav - 0.02 || x > lipX || grid.zlo[k] > 1) continue;
      if (x <= topX + 1e-6) roof = Math.min(roof, grid.zhi[k]); floor = Math.max(floor, x < 0.36 ? C.z_seat : grid.zlo[k]);
      for (let j = 0; j < NZ; j++) { const v = grid.hw[k * NZ + j]; if (v > 0) hwMin[j] = Math.min(hwMin[j], v); } }
    return { floor, roof, hwMin, dz: grid.dz };
  }
  const API = { C, solve, bodyAt, rAt, section, integrate, neck, prof, hullGrid, navelX, G, RHO, derive, thick, pEl: (l) => pEl(l) };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.BreathModel = API;
})(typeof self !== "undefined" ? self : this);
