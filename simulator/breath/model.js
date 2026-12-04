/* Breath version: the physics of the page, shared by the page and by the design study (node).
   Frame as in simple.json: x along the parent body toward the mouth, y port, z up, meters; origin on the docking plane, on the inner floor.
   Every number the page shows is computed here from the hull of the Simple version (simple.json) and from the constants below; each constant says where it comes from. */
(function (root) {
  "use strict";
  const G = 9.81, RHO = 998, PATM = 101325, PSI = 6894.76, LBF = 4.448, INH2O = 249.09;
  /* ---------- constants, with their origin ---------- */
  const C = {
    // Dragon Skin 10, Smooth-On "Dragon Skin Series" technical bulletin: specific gravity 1.07, 100 % modulus 22 psi, tensile strength 475 psi, elongation at break 1000 %
    rho_s: 1070, mod100: 22 * PSI, tensile: 475 * PSI, elong: 10.0,
    t0: 0.0008,            // skin thickness as cast, m (design choice)
    // the envelope: the fish form of the Simple version (its geo.py FISH profile), cast unstretched with soft pleats, folded into a pack
    um: 0.32, pn: 2.2, pt: 1.15, qt: 0.70, re: 0.16,
    L_grown: 0.566, D_grown: 0.328,          // the grown size of the Simple version, kept
    lam_g: 1.15,           // skin stretch when grown: well below the balloon limit point 7^(1/6) = 1.38, on the rising branch of pressure (design choice)
    L_pack: 0.150, R_pack: 0.042,            // reference pack size; each option scales it so the pack holds its skin and kit with 12 % air (packFill)
    packFill: 0.92,
    pleatA: 0.20, nFold: 7, nRing: 7,        // pleat depth of the pack (fraction of the radius); lengthwise folds and ring pleats (drawing and volume)
    p_unfold: 300,         // Pa, pressure at which the pleats open: assumed (the value of the Simple version), not modeled
    // the navel: a duckbill check valve cast into a reinforced patch with a steel washer
    patch_r: 0.030, patch_t: 0.003, neck_b: 0.090,
    m_navel: 0.015,        // extra silicone of the patch, steel washer 30 x 1.5 mm, duckbill (estimate)
    m_valves: 0.006,       // relief valve and snorkel float valve, 3 g each (estimate)
    // option A: the sealed kit of the Simple version, inside the pack (simple.json kit: 118.3 g, 89.9 cm3)
    m_kitA: 0.1183, v_kitA: 89.93e-6,
    // option B: the same parts in three sealed pods outside the skin (estimate: the kit plus three pod shells)
    pods: [
      { id: "P1", name: "Power pod", what: "battery, charging coil, water jet pump", m: 0.052, v: 38e-6, size: [0.050, 0.036, 0.024], qMeet: 0.07, th: 0.64, dx: -0.015 },
      { id: "P2", name: "Mind pod", what: "board, radio, sensors, small cell", m: 0.036, v: 28e-6, size: [0.044, 0.032, 0.020], qMeet: 0.14, th: -0.56, dx: 0.012 },
      { id: "P3", name: "Breath pod", what: "air pump, snorkel with float valve, docking face, small cell", m: 0.046, v: 36e-6, size: [0.048, 0.034, 0.024], qMeet: 0.21, th: 0.38, dx: 0.020 },
    ],
    m_disc: 0.0012,        // steel disc on the skin under each pod, 15 x 0.8 mm (estimate)
    // K&J Magnetics D62-N52 disc magnet, 9.5 x 3.2 mm: 5.46 lb pull on a thick steel plate (product page); through 0.8 mm of skin onto a thin disc taken as one tenth of that (assumed, bench test)
    pod_pull: 5.46 * LBF * 0.1,
    // K&J Magnetics RC44-N52 ring magnet, 19 x 6.4 x 6.4 mm: 21.81 lb pull on a thick steel plate (product page). The hold is set below that by a spacer (gap), tuned on the bench
    ring_pull: 21.81 * LBF,
    tol: 0.10,             // hold force tolerance, plus or minus (the brief)
    seal_r: 0.005,         // radius of the face seal around the nozzle
    // Vernay Laboratories, US 5,261,459: a cracking pressure of 2.125 inches of water in the preferred embodiment; zero back flow leakage in a static test at 8 inches of water
    p_crack: 2.125 * INH2O, p_backtest: 8 * INH2O,
    // pumps: ASSUMED catalogue class diaphragm pump (not a cited product), as in the Simple version: 1.5 L/min free flow, about 40 kPa; the same class in the tail and in the newborn
    Q0: 1.5 / 60000, pmax: 40000,
    tube_r: 0.002, tube_L: 0.60, mu_air: 1.8e-5,          // the cord: 4 mm bore, 0.6 m (design choice); air viscosity
    Qj: 1.0 / 60000, jet_d: 0.008, Cd: 0.5, addMass: 0.5, // the parent's water pump at low duty, 1 L/min through an 8 mm nozzle (design choice); drag coefficient and added mass (assumed)
    // placement in the head: the trough of the Simple version (the old gel bowl) is filled by a printed insert; its top is the seat floor
    z_seat: 0.105, x_nav: 0.250,
    h_w: 0.205,            // tank water level (chosen by the study: see STATUS.md)
    snork_h: 0.008,        // the snorkel: a short soft stub that lies on the skin; counted in the height that must pass the mouth
    clear: 0.010,          // wanted clearance at the mouth for the largest newborn the hold allows
    tray_z: 0.105, nPacks: 3, pack_gap: 0.004,           // the magazine: a tray at seat height through the tail, packs in a row, a constant force spring behind them
    spring_F: 1.0,         // N, constant force spring (design choice)
    shelf_z: 0.228,        // the shelf in the tail above the water for the pump, battery and board
  };
  /* ---------- derived ---------- */
  let mu, L0, R0, kBal, LAM_PEAK, P_PEAK;
  function derive() { mu = C.mod100 / (2 - 1 / 4); L0 = C.L_grown / C.lam_g; R0 = C.D_grown / 2 / C.lam_g; kBal = 2 * mu * C.t0 / R0; LAM_PEAK = Math.pow(7, 1 / 6); P_PEAK = pEl(LAM_PEAK); }
  const pEl = (l) => kBal * (1 / l - Math.pow(l, -7));        // thin sphere of radius R0 (the fullest ring), neo-Hookean, even inflation assumed
  derive();
  /* ---------- the body: one shape function for the drawing and for every volume ---------- */
  const ss = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  function prof(un) {           // radius along the body, un 0 at the nose, 1 at the tail end (FISH profile of the Simple version)
    un = Math.min(Math.max(un, 1e-6), 1 - 1e-6);
    let r;
    if (un <= C.um) r = Math.pow(1 - Math.pow((C.um - un) / C.um, C.pn), 1 / C.pn);
    else r = C.re + (1 - C.re) * Math.pow(Math.max(Math.cos(0.5 * Math.PI * Math.pow((un - C.um) / (1 - C.um), C.pt)), 0), C.qt);
    if (un > 0.965) r *= Math.sqrt(Math.max(0, 1 - Math.pow((un - 0.965) / 0.035, 2)));        // a rounded tail end
    return r;
  }
  /* state q: 0 the folded pack, 1 fully unfolded at the cast size (no stretch), 2 grown (stretch lam_g). ps scales the pack (per option) */
  function bodyAt(q, ps) {
    q = Math.max(0, Math.min(2, q)); ps = ps || 1;
    const w = Math.min(1, q), lam = 1 + (C.lam_g - 1) * Math.max(0, q - 1), ew = ss(w), Lp = C.L_pack * ps, Rp = C.R_pack * ps;
    const L = (Lp + (L0 - Lp) * Math.pow(w, 0.9)) * lam, R = (Rp + (R0 - Rp) * w) * lam;
    const A = C.pleatA * Math.pow(1 - w, 1.2) + 0.012 * (1 - ss(q - 1));          // pleat depth; a faint trace stays until the skin is stretched
    return { q, w, lam, L, R, A, ps, sideW: 0.86 + 0.14 * (1 - ew) };            // sideW: sections a little narrower than tall once open (an upright, fish like body)
  }
  /* radius of the skin at body coordinates: X from the tail end (0) to the nose (L), th from the top (0) round to the belly (pi) */
  function rAt(b, X, th) {
    const un = 1 - X / b.L, r = b.R * prof(un);
    const ph = 0.55 * Math.sin(3.1 * X / b.L * Math.PI) + 0.4 * (X / b.L);          // the folds twist a little along the body (soft, rounded)
    const P = Math.pow(0.5 - 0.5 * Math.cos(C.nFold * th + ph), 1.6);
    const Qr = Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * C.nRing * X / b.L), 1.6);
    const narrow = 1 - 0.42 * ss((un - 0.58) / 0.42);                                // toward the tail the section narrows sideways (as in the Simple version)
    return { r: r * (1 - b.A * (0.62 * P + 0.38 * Qr)), sy: narrow * b.sideW };
  }
  function section(b, X, n) { const pts = []; for (let i = 0; i < n; i++) { const th = i / n * 2 * Math.PI, s = rAt(b, X, th); pts.push([s.sy * s.r * Math.sin(th), s.r * Math.cos(th)]); } return pts; }
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return Math.abs(a) / 2; }
  function clipBelow(p, z) { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], ia = a[1] < z, ic = c[1] < z; if (ia) out.push(a); if (ia !== ic) { const t = (z - a[1]) / (c[1] - a[1]); out.push([a[0] + (c[0] - a[0]) * t, z]); } } return out; }
  const NX = 64, NT = 48, SEC = new Map();
  function secs(b) {            // sections of a state, cached (they do not depend on the pose)
    const key = b.q.toFixed(6) + "/" + b.ps.toFixed(5); let S = SEC.get(key); if (S) return S;
    S = { X: [], p: [], zmin: 1e9, zmax: -1e9, ymax: 0, V: 0, Xc: 0 }; const dX = b.L / NX;
    for (let k = 0; k <= NX; k++) { const X = k * dX, wk = (k === 0 || k === NX) ? 0.5 : 1, p = section(b, X, NT), a = polyArea(p) * wk;
      S.X.push(X); S.p.push(p); S.V += a * dX; S.Xc += a * X * dX; for (const q of p) { S.zmin = Math.min(S.zmin, q[1]); S.zmax = Math.max(S.zmax, q[1]); S.ymax = Math.max(S.ymax, Math.abs(q[0])); } }
    S.Xc /= S.V; S.dX = dX; if (SEC.size > 4000) SEC.clear(); SEC.set(key, S); return S;
  }
  /* enclosed volume; volume below the water and its centroid; lowest and highest points; widest half width. zAxis: height of the axis; level: water level */
  function integrate(b, zAxis, level) {
    const S = secs(b); let Vs = 0, Xs = 0;
    if (level !== undefined) { const lz = level - zAxis;
      if (lz >= S.zmax) { Vs = S.V; Xs = S.Xc * S.V; } else if (lz > S.zmin) for (let k = 0; k <= NX; k++) { const wk = (k === 0 || k === NX) ? 0.5 : 1, s = polyArea(clipBelow(S.p[k], lz)) * wk; Vs += s * S.dX; Xs += s * S.X[k] * S.dX; } }
    return { V: S.V, Vs, Xc: S.Xc, Xs: Vs > 0 ? Xs / Vs : 0, zmin: S.zmin, zmax: S.zmax, ymax: S.ymax };
  }
  function area(b) {            // skin area of the mid surface, summed over the triangles of a fine mesh of the same shape
    const n = 72, m = 96; let A = 0; const P = (k, i) => { const X = k / m * b.L, th = i / n * 2 * Math.PI, s = rAt(b, X, th); return [X, s.sy * s.r * Math.sin(th), s.r * Math.cos(th)]; };
    const tri = (p, q, r) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; return 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); };
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const a = P(k, i), c = P(k + 1, i), d = P(k, i + 1), e = P(k + 1, i + 1); A += tri(a, c, e) + tri(a, e, d); }
    return A;
  }
  /* ---------- the neck: the skin around the navel patch, pulled by the cord tension ---------- */
  function lamUni(s) { if (s <= 0) return 1; let lo = 1, hi = 50; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (mu * (m - 1 / (m * m)) < s) lo = m; else hi = m; } return (lo + hi) / 2; }
  function neck0(T) { if (T <= 0) return 0; let h = 0; const n = 40, dr = (C.neck_b - C.patch_r) / n; for (let i = 0; i < n; i++) { const r = C.patch_r + (i + 0.5) * dr; h += (lamUni(T / (2 * Math.PI * r * C.t0)) - 1) * dr; } return h; }
  let NECK = null;
  function neck(T) {            // drawn down height of the navel: the integral of (lam - 1) over the skin from the patch edge to neck_b, uniaxial neo-Hookean, nominal stress T / (2 pi r t0)
    if (!NECK) { NECK = []; for (let i = 0; i <= 400; i++) NECK.push(neck0(i * 0.1)); }
    if (T <= 0) return 0; const u = T / 0.1, i = Math.floor(u); if (i >= 400) return neck0(T); return NECK[i] + (NECK[i + 1] - NECK[i]) * (u - i);
  }
  /* ---------- the hull: half width against height at stations, from the meshes of simple.json ---------- */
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
    return { x0, dx, dz, NX: NXg, NZ, hw, zlo, zhi, get };
  }
  const navelX = (b) => b.L * (1 - C.um);          // the navel sits under the fullest ring, the lowest point of the belly
  /* ---------- everything ---------- */
  function solve(d, opt) {
    opt = opt || {}; derive(); const h_w = opt.h_w ?? C.h_w, optB = !!opt.B; const out = { B: optB, C, h_w };
    Object.assign(out, { mu, L0, R0, kBal, LAM_PEAK, P_PEAK });
    const grid = opt.grid || hullGrid(d); out.grid = grid;
    const mouth = d.mouth, lipZ = mouth.lip[1], lipX = mouth.lip[0], topZ = mouth.top[2], topX = mouth.top[0];
    out.mouth = { lipX, lipZ, topX, topZ, width: mouth.width, height: mouth.height };
    /* masses, volumes, the pack */
    const cast = bodyAt(1), grown = bodyAt(2);
    out.A0 = area(cast); out.m_skin = out.A0 * C.t0 * C.rho_s; out.v_skin = out.A0 * C.t0;
    out.m_pods = C.pods.reduce((s, p) => s + p.m, 0); out.v_pods = C.pods.reduce((s, p) => s + p.v, 0);
    out.m_body = out.m_skin + C.m_navel + C.m_valves + (optB ? 3 * C.m_disc : C.m_kitA);           // on the nozzle before any pod is picked up
    out.m_full = out.m_body + (optB ? out.m_pods : 0);
    out.v_inPack = out.v_skin + C.m_navel / 3000 + (optB ? 3 * C.m_disc / 7850 : C.v_kitA);           // solid volume in the pack (navel as a mix of steel and silicone, about 3 g/cm3)
    const ref = integrate(bodyAt(0, 1), 0).V; out.ps = Math.cbrt(out.v_inPack / C.packFill / ref); const PS = out.ps; out.bAt = (q) => bodyAt(q, PS);
    const pack = bodyAt(0, PS), pi = integrate(pack, 0); out.V_pack = pi.V; out.packL = pack.L; out.packW = 2 * pi.ymax; out.packH = pi.zmax - pi.zmin;
    out.packWater = (out.m_body - RHO * out.V_pack) * G;                                           // weight of a pack in water (positive: it sinks)
    out.V_cast = integrate(cast, 0).V; const gi = integrate(grown, 0); out.V_grown = gi.V; out.L_cast = cast.L; out.D_cast = 2 * R0;
    out.L_grown = grown.L; out.H_grown = gi.zmax - gi.zmin; out.W_grown = 2 * gi.ymax;
    /* option B: the pods and the state at which each meets the skin */
    const pods = optB ? C.pods.map((p) => Object.assign({}, p)) : [];
    const extra = (q) => { let m = 0, v = 0; for (const p of pods) if (q >= p.qMeet) { m += p.m; v += p.v; } return { m, v }; };
    const mAt = (q) => out.m_body + extra(q).m; out.mAt = mAt;
    /* held at the nozzle: pose and cord tension against the state q. Buoyancy: the volume below the water, plus the skin outside the mid surface (half its volume, once the pack has opened), plus pods */
    const sealF = (pin) => (pin + C.p_crack) * Math.PI * C.seal_r * C.seal_r;
    function held(q) {
      const b = bodyAt(q, PS), I0 = integrate(b, 0), e = extra(q), so = 0.5 * out.v_skin * ss(q / 0.15); let T = 0, zA = 0, I = null, pin = 0;
      for (let it = 0; it < 60; it++) { const h = neck(Math.max(0, T)); zA = C.z_seat + h - I0.zmin; I = integrate(b, zA, h_w);
        pin = Math.max(C.p_unfold, pEl(b.lam)) + RHO * G * Math.max(0, h_w - zA);
        const Tn = RHO * G * (I.Vs + so * I.Vs / I.V + e.v) - (out.m_body + e.m) * G + sealF(pin);
        if (Math.abs(Tn - T) < 1e-5) { T = Tn; break; } T += 0.6 * (Tn - T); }
      return { q, b, T, zA, neck: neck(Math.max(0, T)), top: zA + I.zmax, bottom: zA + I.zmin, V: I.V, Vsub: I.Vs, pin, ymax: I.ymax };
    }
    out.held = held;
    for (const p of pods) { const h = held(p.qMeet), b = h.b, X = navelX(b) + p.dx, th = p.th * Math.PI, s = rAt(b, X, th), y = s.sy * s.r * Math.sin(th), z = s.r * Math.cos(th), n = Math.hypot(y, z), half = p.size[2] / 2;
      Object.assign(p, { x: C.x_nav + p.dx, y: y + y / n * half, z: h.zA + z + z / n * half, face: [C.x_nav + p.dx, y, h.zA + z], ny: y / n, nz: z / n, fx: X / b.L, thr: th, wIn: (p.m - RHO * p.v) * G }); }
    out.pods = pods;
    const tab = []; for (let i = 0; i <= 100; i++) tab.push(held(i / 100)); out.tab = tab;
    const lerpTab = (key, q) => { if (!(q >= 0)) return NaN; q = Math.max(0, Math.min(1, q)); const i = Math.min(99, Math.floor(q * 100)), f = q * 100 - i; return tab[i][key] + (tab[i + 1][key] - tab[i][key]) * f; };
    out.Tat = (q) => lerpTab("T", q); out.zAat = (q) => lerpTab("zA", q); out.neckAt = (q) => lerpTab("neck", q);
    const qOfT = (F) => { for (let i = 0; i < 100; i++) if (tab[i + 1].T >= F && tab[i].T < F) return (i + (F - tab[i].T) / (tab[i + 1].T - tab[i].T)) / 100; return NaN; };
    const qOfV = (V) => { for (let i = 0; i < 100; i++) if (tab[i + 1].V >= V && tab[i].V < V) return (i + (V - tab[i].V) / (tab[i + 1].V - tab[i].V)) / 100; return NaN; };
    out.qOfT = qOfT; out.qOfV = qOfV;
    let mono = true; for (let i = 1; i <= 100; i++) if (tab[i].T < tab[i - 1].T - 1e-6) mono = false; out.T_monotonic = mono;
    /* floating: the level of the axis where the water carries the weight */
    out.pass = passage(grid, lipX, lipZ, topX);
    function floatAt(q, m) {
      const b = bodyAt(q, PS), I0 = integrate(b, 0), so = 0.5 * out.v_skin * ss(q / 0.15), e = extra(q); m = m ?? mAt(q); let lo = h_w - I0.zmax, hi = h_w - I0.zmin;
      for (let i = 0; i < 44; i++) { const zA = (lo + hi) / 2, I = integrate(b, zA, h_w); if (RHO * (I.Vs + so * I.Vs / I.V + e.v) > m) lo = zA; else hi = zA; }
      const zA = (lo + hi) / 2, I = integrate(b, zA, h_w); return { q, b, zA, Vs: I.Vs, bottom: zA + I.zmin, top: zA + I.zmax, draft: h_w - (zA + I.zmin), V: I.V };
    }
    out.floatAt = floatAt;
    const podsBy = (q) => pods.filter((p) => p.qMeet <= q);
    out.podWorld = (p, b, zA, xOff) => { const X = p.fx * b.L, s = rAt(b, X, p.thr), r = s.r + p.size[2] / 2, y = s.sy * r * Math.sin(p.thr), z = r * Math.cos(p.thr); return [xOff + X, y, zA + z]; };
    function clearance(f) {
      const b = f.b; let side = 9, lip = f.bottom - out.pass.floor, top = out.pass.roof - f.top - (optB ? 0 : C.snork_h);
      for (let k = 0; k <= 32; k++) { const X = k / 32 * b.L, p = section(b, X, 48); for (const q of p) { const j = Math.round((f.zA + q[1]) / out.pass.dz); if (j >= 0 && j < out.pass.hwMin.length && out.pass.hwMin[j] < 9) side = Math.min(side, out.pass.hwMin[j] - Math.abs(q[0])); } }
      for (const p of podsBy(f.q)) { const w = out.podWorld(p, b, f.zA, 0), hy = p.size[1] / 2, hz = p.size[2] / 2, ey = Math.abs(w[1]) + Math.abs(p.ny) * hz + Math.abs(p.nz) * hy, ez = Math.abs(p.nz) * hz + Math.abs(p.ny) * hy;
        for (const dzz of [-ez, 0, ez]) { const j = Math.round((w[2] + dzz) / out.pass.dz); if (j >= 0 && j < out.pass.hwMin.length && out.pass.hwMin[j] < 9) side = Math.min(side, out.pass.hwMin[j] - ey); }
        lip = Math.min(lip, w[2] - ez - out.pass.floor); top = Math.min(top, out.pass.roof - (w[2] + ez + (p.id === "P3" ? C.snork_h : 0))); }
      return { lip, top, side, min: Math.min(lip, top, side) };
    }
    out.clearance = clearance;
    /* the largest state that floats out with the wanted clearance */
    let qa = 0.02, qb = 1.0; for (let i = 0; i < 30; i++) { const qm = (qa + qb) / 2; if (clearance(floatAt(qm)).min >= C.clear) qa = qm; else qb = qm; }
    out.qMax = qa; out.passLo = clearance(floatAt(0.02)).min >= C.clear;
    /* the hold: the strongest magnet (plus tolerance) must let go at qMax */
    out.T_qmax = out.Tat(out.qMax); out.F_hold = out.T_qmax / (1 + C.tol);
    out.q_exit = qOfT(out.F_hold); out.q_lo = qOfT(out.F_hold * (1 - C.tol)); out.q_hi = qOfT(out.F_hold * (1 + C.tol));
    out.T0 = tab[0].T;
    if (!(out.q_exit > 0)) { out.fail = "no release"; return out; }
    out.exit = held(out.q_exit); out.exitFloat = floatAt(out.q_exit); out.exitClear = clearance(out.exitFloat);
    out.loFloat = floatAt(out.q_lo || 0); out.loClear = clearance(out.loFloat); out.hiFloat = floatAt(out.q_hi); out.hiClear = clearance(out.hiFloat);
    out.q80 = qOfV(0.8 * out.exit.V); out.T80 = out.Tat(out.q80); out.T100 = out.F_hold;
    out.ringShare = out.F_hold / C.ring_pull;
    /* the navel at the largest hold */
    const Tm = out.F_hold * (1 + C.tol); out.Tmax = Tm;
    out.patchStress = Tm / (2 * Math.PI * C.patch_r * C.patch_t); out.skinStress = Tm / (2 * Math.PI * C.patch_r * C.t0);
    out.skinLam = lamUni(out.skinStress); out.patchSF = C.tensile / out.skinStress; out.neckMax = neck(Tm);
    /* filling through the cord: the pump against the line pressure */
    out.tubeDp = 8 * C.mu_air * C.tube_L * C.Q0 / (Math.PI * Math.pow(C.tube_r, 4));
    const fillT = [0]; let t = 0;
    for (let i = 1; i <= 100; i++) { const a = tab[i - 1], c = tab[i], pLine = c.pin + C.p_crack + out.tubeDp, Q = C.Q0 * Math.max(0.05, 1 - pLine / C.pmax); t += (c.V - a.V) * (PATM + c.pin) / PATM / Q; fillT.push(t); }
    out.fillT = fillT; out.tAt = (q) => { q = Math.max(0, Math.min(1, q)); const i = Math.min(99, Math.floor(q * 100)), f = q * 100 - i; return fillT[i] + (fillT[i + 1] - fillT[i]) * f; };
    out.t_fill = out.tAt(out.q_exit); out.pLine = out.exit.pin + C.p_crack + out.tubeDp; out.pOpen = RHO * G * (h_w - C.z_seat);
    out.Vfree = (out.exit.V - tab[0].V) * (PATM + out.exit.pin) / PATM;
    /* growing outside on the newborn's own pump */
    out.p_grown = pEl(C.lam_g); out.p_stop = out.p_grown; out.p_relief = out.p_grown / (1 - C.tol);
    const lamOf = (p) => { let a = 1, c = LAM_PEAK; for (let i = 0; i < 60; i++) { const m = (a + c) / 2; if (pEl(m) < p) a = m; else c = m; } return (a + c) / 2; };
    out.relief_hi = out.p_relief * (1 + C.tol); out.relief_ok = out.relief_hi < P_PEAK; out.lam_relief = [lamOf(out.p_relief * (1 - C.tol)), lamOf(out.p_relief), out.relief_ok ? lamOf(out.relief_hi) : NaN];
    { let tg = 0; for (let i = Math.ceil(out.q_exit * 100); i < 200; i++) { const a = bodyAt(i / 100, PS), c = bodyAt((i + 1) / 100, PS), pin = Math.max(C.p_unfold, pEl(c.lam)); tg += (integrate(c, 0).V - integrate(a, 0).V) * (PATM + pin) / PATM / (C.Q0 * (1 - pin / C.pmax)); } out.t_grow = tg; }
    out.growFloat = floatAt(2, out.m_full); out.backPress = [out.exitFloat, out.growFloat].map((f) => Math.max(C.p_unfold, pEl(f.b.lam)) - RHO * G * f.draft);  // inside over outside at the navel, floating
    /* drifting out: the jet's momentum against drag, until the tail end is past the lip */
    { const A = Math.PI * C.jet_d * C.jet_d / 4, vj = C.Qj / A; out.F_jet = RHO * C.Qj * vj; out.v_jet = vj;
      const f = out.exitFloat, b = f.b, xTail0 = C.x_nav - navelX(b), dist = lipX + 0.01 - xTail0;
      const Af = polyArea(clipBelow(section(b, navelX(b), NT), h_w - f.zA)), m = mAt(out.q_exit) + C.addMass * RHO * f.Vs; let x = 0, v = 0, tt = 0; const dt = 0.005, xs = [0];
      while (x < dist && tt < 600) { const a = (out.F_jet - 0.5 * RHO * C.Cd * Af * v * v) / m; v += a * dt; x += v * dt; tt += dt; if (Math.abs(tt / 0.25 - Math.round(tt / 0.25)) < 1e-6) xs.push(x); }
      out.drift = { dist, t: tt, v, Af, m, xs, dt: 0.25, rise: f.zA - out.exit.zA }; }
    /* the magazine: packs in a row on a tray at seat height, the front one on the seat; the swelling body pushes the row back */
    { const Lp = out.packL, top = C.tray_z + out.packH, seat0 = C.x_nav - navelX(pack);
      out.mag = { Lp, top, seat0, front0: seat0 - C.pack_gap };
      out.queueFront = (q) => { const h = held(Math.min(1, q)), b = h.b, S = secs(b), x0 = C.x_nav - navelX(b); let xf = out.mag.front0;
        for (let k = 0; k <= NX; k++) { let zb = 9, yb = 0; for (const p of S.p[k]) if (p[1] < zb) { zb = p[1]; } if (h.zA + zb < top + 0.004) xf = Math.min(xf, x0 + S.X[k] - 0.006); } return xf; };
      out.pushBack = out.mag.front0 - out.queueFront(out.q_hi);
      out.mag.rear = out.mag.front0 - (C.nPacks - 1) * (Lp + C.pack_gap) - out.pushBack;
      let fit = 9; for (let x = out.mag.rear; x <= out.mag.front0; x += 0.005) for (let z = C.tray_z; z <= top; z += 0.005) { const hw = grid.get(x, z); fit = Math.min(fit, (hw < 0 ? -1 : hw) - out.packW / 2); }
      out.mag.fit = fit; out.mag.springTravel = out.pushBack; }
    /* the held body inside the head: clearance to the hull, the seat floor excepted near the navel */
    { let worst = 9; for (const q of [out.q_exit, out.q_hi]) { const h = held(q), b = h.b, x0 = C.x_nav - navelX(b);
        for (let k = 0; k <= 32; k++) { const X = k / 32 * b.L, p = section(b, X, 36); for (const s of p) { const x = x0 + X, z = h.zA + s[1], hw = grid.get(x, z); const c = (hw < 0 ? -1 : hw - Math.abs(s[0])); worst = Math.min(worst, c, (grid.zhi[Math.round((x - grid.x0) / grid.dx)] || 9) - z); } } }
      out.heldClear = worst; }
    /* the parent's machinery: boxes (center, half sizes), checked against the hull */
    out.boxes = [
      { name: "Air pump (diaphragm, assumed class)", c: [-0.115, 0.045, C.shelf_z + 0.016], h: [0.030, 0.018, 0.015], wet: false },
      { name: "Battery, three 18650 cells", c: [-0.105, -0.050, C.shelf_z + 0.011], h: [0.034, 0.030, 0.010], wet: false },
      { name: "Board with charger and radio", c: [-0.035, 0.0, C.shelf_z + 0.010], h: [0.040, 0.030, 0.009], wet: false },
      { name: "Shelf", c: [-0.075, 0.0, C.shelf_z - 0.002], h: [0.095, 0.105, 0.002], wet: false },
      { name: "Water pump (submersible)", c: [0.050, -0.085, 0.150], h: [0.021, 0.012, 0.011], wet: true },
    ];
    for (const bx of out.boxes) { let fit = 9; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const x = bx.c[0] + sx * bx.h[0], y = Math.abs(bx.c[1] + sy * bx.h[1]), z = bx.c[2] + sz * bx.h[2], hw = grid.get(x, Math.max(z, 0.001)); fit = Math.min(fit, (hw < 0 ? -1 : hw) - y); } bx.fit = fit; bx.dry = bx.c[2] - bx.h[2] - h_w; }
    out.shelfDry = C.shelf_z - 0.004 - h_w;
    /* option B: pods against their weight in water */
    out.podMargin = pods.length ? Math.min(...pods.map((p) => C.pod_pull / Math.max(1e-6, p.wIn))) : NaN;
    out.navelX = navelX;
    return out;
  }
  /* the passage for a floating body through the head and the mouth: the highest floor, the lowest roof and the narrowest half width at each height, over the path ahead of the body */
  function passage(grid, lipX, lipZ, topX) {
    const NZ = grid.NZ, hwMin = new Float32Array(NZ).fill(9); let floor = lipZ, roof = 9;
    for (let k = 0; k < grid.NX; k++) { const x = grid.x0 + k * grid.dx; if (x < C.x_nav - 0.02 || x > lipX || grid.zlo[k] > 1) continue;
      if (x <= topX + 1e-6) roof = Math.min(roof, grid.zhi[k]); floor = Math.max(floor, x < 0.36 ? C.z_seat : grid.zlo[k]);
      for (let j = 0; j < NZ; j++) { const v = grid.hw[k * NZ + j]; if (v > 0) hwMin[j] = Math.min(hwMin[j], v); } }
    return { floor, roof, hwMin, dz: grid.dz };
  }
  const API = { C, solve, bodyAt, rAt, section, integrate, area, neck, pEl: (l) => pEl(l), prof, hullGrid, navelX, G, RHO, derive };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.BreathModel = API;
})(typeof self !== "undefined" ? self : this);
