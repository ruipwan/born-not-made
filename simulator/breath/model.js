/* Born, Not Made. Breath version, design F (revision F2).
   One physics module, the single source of truth: every number on the page, in the 3D picture and in the diagrams comes from here.
   Runs in the browser (window.BreathModel) and in node (module.exports).
   Tags on inputs: (S) opened primary source, (A) assumed, (D) design choice, (M) model, not a source.
   Units: SI inside (m, kg, N, Pa, s, m3). */
(function (root) {
  "use strict";
  const g = 9.81, rho = 1000, patm = 101325, sigma = 0.072, mu_air = 1.8e-5;
  const PSI = 6894.76;

  const C = {
    /* skin: Smooth-On Dragon Skin 10 technical bulletin (S): specific gravity 1.07, 100 % modulus 22 psi, tensile 475 psi, elongation 1000 %, Shore 10A */
    E100: 22 * PSI, SG_skin: 1.07, tensile: 475 * PSI, elong: 10.0,
    mu_fit: 1.75,          // (M) neo-Hookean shear modulus = 100 % secant stress / (2 - 1/4)
    t_skin: 1.0e-3,        // (A) thinnest reliable cast skin
    t_tol: 0.2e-3,         // (D) required thickness tolerance, plus or minus
    lam_g: 1.10,           // (D) grown stretch, on the steep part of the pressure curve
    /* mouth: the depth of the channel mouth under the water when the body is grown; the skin is cast for that depth */
    Z_M: 0.095,            // (D) puts the mouth in the middle of the workable groove range (7 to 20 mm)
    /* pod, microcontroller version (main) */
    R_pod: 0.038, H_pod: 0.076, wall: 0.002, rho_shell: 1270,   // (D) cylinder 76 x 76 mm; (A) PETG 2 mm
    r_bore: 0.005, t_chan: 0.0015, x_ch: 0.027,                  // (D) channel 10 mm bore, 27 mm off the axis
    a_neck: 0.035, h_boss: 0.008, t_boss: 0.003,                 // (D) neck boss ring 70 mm across, 8 mm tall
    w_groove: 0.010, groove_min: 0.007,                          // (D) groove 10 mm wide; at least 7 mm deep to clear the 4 mm tip leg
    W_pod: 1.5,            // (D) weight of the pod in water, including the boss; sets the birth size
    rho_lead: 11340,
    parts: [               // (A) masses and boxes, microcontroller version
      { n: "controller, ESP32 class module", m: 0.004, box: [25, 18, 4] },
      { n: "battery, one 18650 cell with boost board (12 Wh)", m: 0.052, box: [65, 19, 19] },
      { n: "diaphragm pump, air and water rated", m: 0.045, box: [52, 27, 28] },
      { n: "3 way solenoid valve", m: 0.015, box: [30, 12, 12] },
      { n: "pump and valve driver", m: 0.005, box: [20, 15, 5] },
      { n: "wiring, seals, port barbs", m: 0.015, box: null }],
    gaps: 0.006,           // (A) clearances and tube runs between the layers inside the pod, in total
    /* Pi 5 class version (alternative): box, same height so the mouth sits at the same depth */
    pi: { L: 0.110, B: 0.080, rc: 0.010, x_ch: 0.032,
      parts: [{ n: "Raspberry Pi 5 class board", m: 0.046, box: [85, 56, 18] }, { n: "two 18650 cells (2S, 22 Wh)", m: 0.092, box: [70, 37, 19] },
        { n: "diaphragm pump, air and water rated", m: 0.045, box: [52, 27, 28] }, { n: "3 way solenoid valve", m: 0.015, box: [30, 12, 12] },
        { n: "pump and valve driver, regulator", m: 0.012, box: [30, 20, 8] }, { n: "wiring, seals, port barbs", m: 0.020, box: null }] },
    /* inlet at the top of the skin: a plain fitting with a short stem; no float ball, no cage, no collar */
    m_fit: 0.003, v_fit: 2.5e-6, stem: 0.022, r_stem: 0.004,   // (A)
    /* inner inlet tube, from the fitting down inside the skin to the pump inlet on the lid; longer than the skin's meridian (D) so the skin, not the tube, carries the pod */
    L_itube: 0.230, id_itube: 0.003, od_itube: 0.005, SG_tube: 1.1,
    /* cord and tip */
    L_cord: 0.50, id_cord: 0.004, od_cord: 0.006,                // (D)
    m_tip: 0.033, rho_brass: 8500, tip_leg_od: 0.004, h_tip_in: 0.012,   // (A) one brass block with a bent tube; (D) up leg 12 mm inside the channel
    mu_floor: 0.3,         // (A) friction of the brass tip on the tank floor
    /* pump, valve, program */
    Q0: 1.5 / 60000, P_stall: 40e3, P_pump: 3.0, P_valve: 0.5,   // (A) small diaphragm pump: 1.5 L/min free, 40 kPa stall, 3 W
    r_bub_tip: 0.002,      // (A) bubble radius at the tip opening (surface tension term)
    t_grow: 30, t_cord: 20, t_rest: 70,                          // (D) the program every body runs
    t_start: 300,          // (D) after switching on, the controller waits this long before the first phase
    t_on: -60,             // (D) a person switches the pack on about a minute before setting the pack on the tip (time 0 is the start of the parent body's cord phase)
    drift_d: 0.10, drift_tau: 150,   // (A) drawn drift after birth, not computed: about 100 mm over a few minutes, from the bubble plume at the tip
    E_micro: 12, P_micro: 0.15, E_pi: 22, P_pi: 3.5, eta_conv: 0.85,   // (A)
    /* folding and motion */
    pack_factor: 0.5,      // (A) folded skin volume over silicone volume
    n_folds: 12,            // (M) number of soft folds drawn around the gathered skin
    Cd_cap: 1.1, Cd_pod: 1.0, Ca: 0.5,                           // (A) drag and added mass coefficients
    capture: [0, 0.5],     // (A) share of the tip's bubbles caught by the mouth after the up leg leaves
    /* water depth: candidates and the rule that picks one */
    depths: [0.220, 0.260, 0.300, 0.340, 0.360, 0.380, 0.400, 0.420, 0.440, 0.460],
    clear_top: 0.050,      // (D) the air must stay this far under the surface at lift off, for the heavy pod
    rise_min: 1.5,         // (D) the pod must rise at least this many pod heights: the rise is the visible event
    /* tank */
    tank_L: 0.90, tank_B: 0.40, tank_free: 0.060,
    /* the option that F gives up: a water jet */
    Q_water: 0.6 / 60000, d_nozzle: 0.003,                       // (A) the same pump moving water; (D) nozzle 3 mm
  };

  /* ---------- geometry helpers ---------- */
  const capVol = (r, h) => Math.PI * h * h * (3 * r - h) / 3;
  function capH(r, V) { let lo = 0, hi = 2 * r; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (capVol(r, m) < V) lo = m; else hi = m; } return (lo + hi) / 2; }
  // volume of a sphere (radius R, center at height zc) between heights z0 and z1
  function slice(R, zc, z0, z1) { const a = Math.max(z0, zc - R), b = Math.min(z1, zc + R); if (b <= a) return 0; const F = (z) => Math.PI * (R * R * (z - zc) - Math.pow(z - zc, 3) / 3); return F(b) - F(a); }
  function bisect(f, lo, hi, n = 90) { let flo = f(lo); for (let i = 0; i < n; i++) { const m = (lo + hi) / 2, fm = f(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; } return (lo + hi) / 2; }
  const fsph = (l) => 1 / l - Math.pow(l, -7);
  const LAM_MAX = Math.pow(7, 1 / 6), F_MAX = fsph(LAM_MAX);

  function solve(over) {
    const c = Object.assign({}, C, over || {}), R = { c };
    const mu = c.E100 / c.mu_fit; R.mu = mu;
    const a = c.a_neck;
    /* ---------- 1. skin cast for the mouth depth ---------- */
    const p_seal = rho * g * c.Z_M;
    const r0 = 2 * mu * c.t_skin * fsph(c.lam_g) / p_seal;
    const pOf = (l, t = c.t_skin, m = mu, r = r0) => 2 * m * t / r * fsph(l);
    const lamOf = (p, t = c.t_skin, m = mu, r = r0) => p >= pOf(LAM_MAX, t, m, r) ? NaN : bisect((l) => pOf(l, t, m, r) - p, 1.0000001, LAM_MAX);
    const bagVol = (Rb) => { const cc = Math.sqrt(Math.max(Rb * Rb - a * a, 0)); return 4 / 3 * Math.PI * Rb ** 3 - capVol(Rb, Rb - cc); };
    const p_lim = pOf(LAM_MAX);
    const c0 = Math.sqrt(r0 * r0 - a * a);
    const A_skin = 4 * Math.PI * r0 * r0 - 2 * Math.PI * r0 * (r0 - c0);
    const m_skin = A_skin * c.t_skin * c.SG_skin * 1000;
    const s_mer = r0 * (Math.PI - Math.asin(a / r0));          // meridian from the neck rim to the top
    const V_taut = bagVol(r0), V_grown = bagVol(c.lam_g * r0);
    R.skin = { r0, D0: 2 * r0, p_seal, p_lim, margin: p_lim / p_seal, m: m_skin, area: A_skin, vol_si: A_skin * c.t_skin, s_mer, V_taut, V_grown,
      Rg: c.lam_g * r0, Dg: 2 * c.lam_g * r0, lam_max: LAM_MAX, t_crit: p_seal / p_lim * c.t_skin };
    // size range: thickness and modulus scatter
    R.size = [];
    for (const row of [["skin 0.8 mm", c.t_skin - c.t_tol, mu, 1], ["skin 1.2 mm", c.t_skin + c.t_tol, mu, 1], ["modulus x0.8", c.t_skin, mu * 0.8, 1], ["modulus x1.2", c.t_skin, mu * 1.2, 1], ["seal +10 %", c.t_skin, mu, 1.1], ["seal -10 %", c.t_skin, mu, 0.9]]) {
      const [lbl, t, m, k] = row, l = lamOf(p_seal * k, t, m), V = bagVol(l * r0);
      R.size.push({ lbl, lam: l, V, D: 2 * l * r0, margin: pOf(LAM_MAX, t, m) / (p_seal * k), dV: V / V_grown - 1 });
    }
    R.sizeRange = [Math.min(...R.size.slice(0, 4).map((s) => s.V)), Math.max(...R.size.slice(0, 4).map((s) => s.V))];

    /* ---------- 2. pods ---------- */
    const H = c.H_pod;
    const parts_m = c.parts.reduce((s, p) => s + p.m, 0);
    // the groove depth depends on the grown float, which depends only on the weight in water; solved after section 3, pod mass changes by less than 1 g with the groove
    function podMicro(gd) {
      const Vout = Math.PI * c.R_pod ** 2 * H;
      const Vbore = Math.PI * c.r_bore ** 2 * (H - gd);
      const Lg = c.R_pod - (c.x_ch - c.r_bore);
      const Vgroove = c.w_groove * gd * Lg;
      const Vboss = Math.PI * (a * a - (a - c.t_boss) ** 2) * c.h_boss;
      const Vd = Vout - Vbore - Vgroove + Vboss;
      const shell = ((2 * Math.PI * c.R_pod * H + 2 * Math.PI * c.R_pod ** 2) * c.wall + 2 * Math.PI * (c.r_bore + c.t_chan / 2) * c.t_chan * (H - gd) + Vboss) * c.rho_shell;
      const m = c.W_pod / g + rho * Vd, lead = m - parts_m - shell;
      const ri = c.R_pod - c.wall;
      const floorA = Math.PI * ri * ri - Math.PI * (c.r_bore + c.t_chan) ** 2 - (c.w_groove + 2 * c.wall) * (ri - (c.x_ch - c.r_bore - c.wall));
      const t_lead = lead / c.rho_lead / floorA;
      const inner = H - 2 * c.wall;
      const stack = t_lead + 0.019 + 0.028 + 0.012 + c.gaps;   // lead, cell, pump, valve layer (module and driver beside the valve), clearances
      // flat placement: the 65 mm cell and the 52 mm pump lie across the pod, beside the channel
      const cellFit = Math.sqrt(ri * ri - 0.0325 ** 2), pumpFit = Math.sqrt(ri * ri - 0.026 ** 2);
      return { Vd, Vout, Vbore, Vgroove, Vboss, shell, m, lead, t_lead, parts: parts_m, inner, stack, fits: stack <= inner, cellFit, pumpFit, chanWall: c.x_ch - c.r_bore - c.t_chan, Lg };
    }
    function podPi(gd) {
      const p = c.pi, Ap = p.L * p.B - (4 - Math.PI) * p.rc ** 2, per = 2 * (p.L + p.B) - 8 * p.rc + 2 * Math.PI * p.rc;
      const Vout = Ap * H, Vbore = Math.PI * c.r_bore ** 2 * (H - gd), Vgroove = c.w_groove * gd * (p.L / 2 - (p.x_ch - c.r_bore));
      const Vboss = Math.PI * (a * a - (a - c.t_boss) ** 2) * c.h_boss, Vd = Vout - Vbore - Vgroove + Vboss;
      const shell = ((2 * Ap + per * H) * c.wall + Vboss) * c.rho_shell, pm = p.parts.reduce((s, q) => s + q.m, 0);
      const m = c.W_pod / g + rho * Vd, lead = m - pm - shell, t_lead = lead / c.rho_lead / ((p.L - 0.004) * (p.B - 0.004));
      const stack = t_lead + 0.028 + 0.018 + c.gaps;   // lead, cells and pump side by side (28), board above (18)
      return { Vd, shell, m, lead, t_lead, parts: pm, stack, inner: H - 2 * c.wall, fits: stack <= H - 2 * c.wall, dims: [p.L, p.B, H] };
    }

    /* ---------- 3. body shape and float at any air volume ---------- */
    // slack: the air is a cap of the cast skin at the top; the rest of the skin hangs straight (gathered in folds) from the edge of the air to the neck.
    // taut: a full sphere, radius lam r0, bonded on the neck circle.
    function shape(V) {
      if (V <= V_taut) {
        const hfull = r0 + c0, h = Math.min(capH(r0, Math.max(V, 1e-9)), hfull);
        const rim = Math.sqrt(Math.max(h * (2 * r0 - h), 0));
        const sRest = Math.max(s_mer - r0 * Math.acos(Math.max(-1, Math.min(1, 1 - h / r0))), 0);
        const Lv = Math.sqrt(Math.max(sRest * sRest - (rim - a) ** 2, 0));
        return { slack: true, R: r0, h, rim, sRest, Lv, zc: h - r0, lam: 1, p_el: 0 };
      }
      const l = bisect((l) => bagVol(l * r0) - V, 1, LAM_MAX), Rb = l * r0, cc = Math.sqrt(Rb * Rb - a * a);
      return { slack: false, R: Rb, h: Rb + cc, rim: a, sRest: 0, Lv: 0, zc: cc, lam: l, p_el: pOf(l) };
    }
    // weight in water of a body with every part submerged (the newborn's own cord and tip lie on the floor and do not count)
    const W_skin_wet = m_skin * g * (1 - 1 / c.SG_skin), W_fit_wet = (c.m_fit - rho * c.v_fit) * g;
    const m_itube = Math.PI / 4 * (c.od_itube ** 2 - c.id_itube ** 2) * c.L_itube * c.SG_tube * 1000, W_tube_wet = m_itube * g * (1 - 1 / c.SG_tube);
    const W_nb = c.W_pod + W_skin_wet + W_fit_wet + W_tube_wet;
    // float of a body at air volume V (at the surface): zw is the water line above the plane of the edge of the air (the neck plane when taut)
    function floatAt(V, dW) {
      dW = dW || 0;
      const s = shape(V);
      const fn = (zw) => {
        const Vsub = slice(s.R, s.zc, 0, zw);
        const capAbove = 2 * Math.PI * s.R * Math.max(0, Math.min(s.h, s.h) - zw);   // skin area above water (zone area)
        const Wsk = W_skin_wet + Math.min(1, capAbove / A_skin) * m_skin * g / c.SG_skin;   // skin above water weighs full
        const Wtot = c.W_pod + dW + Wsk + c.m_fit * g + (s.slack ? W_tube_wet : m_itube * g);
        return rho * g * Vsub - Wtot;
      };
      if (fn(s.h) < 0) return null;                    // too small to float with the top out of the water
      const zw = bisect(fn, 0, s.h);
      const fb = s.h - zw;                             // top of the skin above water
      const podTop = zw + s.Lv + c.h_boss;             // depth of the lid
      const iface = s.slack ? zw : Math.max(s.p_el / (rho * g), zw);   // depth of the air and water interface inside (relative to the surface)
      return { V, s, zw, fb, inlet: fb + c.stem, podTop, podBot: podTop + H, iface, p_air: rho * g * iface };
    }
    R.floatShape = shape; R.floatAt = floatAt;
    const G = floatAt(V_grown);
    const gd = G.podTop + H - c.Z_M;                   // groove depth that puts the mouth at Z_M
    R.grown = { V: V_grown, R: G.s.R, D: 2 * G.s.R, lam: c.lam_g, neckDepth: G.zw - 0, lidDepth: G.podTop, podBot: G.podBot, mouth: c.Z_M,
      top: G.fb, inlet: G.inlet, height: G.s.h + c.h_boss + H + c.stem, centerAbove: G.s.zc - G.zw, p: G.s.p_el, iface: G.iface };
    R.groove = { depth: gd, ok: gd >= c.groove_min && gd <= 0.020 };
    R.pod = podMicro(gd); R.podPi = podPi(gd);
    R.podPi.energy_h = c.E_pi * c.eta_conv / (c.P_pi + c.P_pump * (c.t_grow + c.t_cord) / (c.t_grow + c.t_cord + c.t_rest) + c.P_valve * c.t_grow / (c.t_grow + c.t_cord + c.t_rest));

    /* ---------- 4. the seal, heel, size lever, stability ---------- */
    const d_mc = G.s.zc + c.h_boss + H - gd;          // mouth below the sphere center
    const h_c = G.s.zc - G.zw;                         // sphere center above the water
    R.heel = [];
    for (const th of [10, 30]) {
      const t = th * Math.PI / 180, z = d_mc * Math.cos(t) - c.x_ch * Math.sin(t) - h_c, p = rho * g * z, l = lamOf(p), V = bagVol(l * r0);
      const zl = G.podTop + H * Math.cos(t) - gd - c.x_ch * Math.sin(t);   // the study's pivot (the lid), for the record
      R.heel.push({ deg: th, mouth: z, mouthLidPivot: zl, p, dp: p - p_seal, V, spill: V_grown - V, frac: 1 - V / V_grown });
    }
    R.heelWaterline = bisect((t) => d_mc * Math.cos(t) - c.x_ch * Math.sin(t) - h_c, 0, 1.5) * 180 / Math.PI;
    const k_heel = c.W_pod * (G.s.zc + c.h_boss + H / 2) - c.m_fit * g * (G.s.R + c.stem / 2);
    R.stab = { k: k_heel, M10: k_heel * 10 * Math.PI / 180, cordHeelDeg: 0 };
    R.lever = [];
    for (const dz of [-0.010, 0, 0.010, 0.020, 0.030]) {
      const p = rho * g * (c.Z_M + dz), l = lamOf(p);
      R.lever.push({ dz, p, lam: l, V: isNaN(l) ? NaN : bagVol(l * r0), D: 2 * l * r0, margin: p_lim / p });
    }
    // a pod built taller than drawn with the mouth left at the pod bottom: the same skin grows bigger
    R.blocked = { p_lim, stall: c.P_stall };

    /* ---------- 5. cord, tip, pump ---------- */
    const cordDp = (Q) => 128 * mu_air * c.L_cord * Q / (Math.PI * c.id_cord ** 4);
    const lap = 2 * sigma / c.r_bub_tip;
    const Qline = (back) => c.Q0 * Math.max(0, 1 - back / c.P_stall);
    function cordFlow(D) { const Q = bisect((Q) => Q - Qline(rho * g * D + cordDp(Q) + lap), 1e-9, c.Q0); return { Q, back: rho * g * D + cordDp(Q) + lap, water: rho * g * D, fric: cordDp(Q), lap }; }
    const W_tip = c.m_tip * g * (1 - rho / c.rho_brass);
    const v_cord = Math.PI / 4 * c.id_cord ** 2 * c.L_cord;
    R.tip = { W: W_tip, lift_air: rho * g * v_cord, ratio: W_tip / (rho * g * v_cord), hold: c.mu_floor * W_tip, v_cord };

    /* ---------- 6. the birth, for a water depth D ---------- */
    const W_lift = W_nb;                               // the pod leaves the floor when the air carries this
    const V_stand = (W_nb - c.W_pod) / (rho * g);      // air that carries the skin, fitting and inner tube: the skin stands
    const m_pod = R.pod.m, m_body = m_pod + m_skin + c.m_fit + m_itube;
    const packH = (() => { const Vp = A_skin * c.t_skin / c.pack_factor; return bisect((h) => Math.PI * h * (3 * a * a + h * h) / 6 - Vp, 0, 0.2); })();
    function standHeights(V) { const s = shape(V); return { s, rimY: H + c.h_boss + s.Lv, topY: H + c.h_boss + s.Lv + s.h }; }   // above the floor, pod on the floor
    // star cross section of the gathered skin: the folds keep the outline on the straight line from the edge of the air to the neck
    function starArea(Ro, rNat, n) { // inner radius such that the star perimeter equals the natural circumference
      const per = (ri) => 2 * n * Math.sqrt(Ro * Ro + ri * ri - 2 * Ro * ri * Math.cos(Math.PI / n));
      if (per(Ro) >= 2 * Math.PI * rNat) return { ri: Ro, A: Math.PI * Ro * Ro };
      const ri = per(0) >= 2 * Math.PI * rNat ? bisect((r) => per(r) - 2 * Math.PI * rNat, 0, Ro) : 0;
      return { ri, A: n * Ro * ri * Math.sin(Math.PI / n) };
    }
    R.starArea = starArea;
    function stalkWater(s) {   // water held inside the gathered skin under the air (moves with the body)
      if (!s.slack || s.Lv <= 0) return 0; let V = 0; const N = 24;
      for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, Ro = s.rim + (a - s.rim) * u;
        const sTop = r0 * Math.acos(Math.max(-1, Math.min(1, 1 - s.h / r0))), sPos = sTop + u * s.sRest, phi = sPos / r0, rNat = r0 * Math.sin(Math.min(phi, Math.PI - Math.asin(a / r0)));
        V += starArea(Ro, Math.max(rNat, Ro * 0.2), c.n_folds).A * s.Lv / N; }
      return V;
    }
    R.stalkWater = stalkWater;
    function birth(D, Wl, eta) {
      Wl = Wl === undefined ? W_lift : Wl; eta = eta || 0;
      const V0 = Wl / (rho * g), cf = cordFlow(D);
      const st0 = standHeights(V0);
      const zLift = D - (st0.rimY + st0.s.h / 2);      // depth of the middle of the air at lift off
      const Qd = (z) => cf.Q * patm / (patm + rho * g * Math.max(z, 0));
      // first air reaches the skin: slug rise in the 10 mm bore (Taylor drift plus 1.2 times the superficial velocity)
      const Ab = Math.PI * c.r_bore ** 2, jg = Qd(D - H / 2) / Ab, uSlug = 0.35 * Math.sqrt(g * 2 * c.r_bore) + 1.2 * jg, Lch = H - gd + c.h_boss;
      const t_ch = Lch / uSlug;
      const t_standStart = t_ch + V_stand / Qd(D - H - packH);
      // the skin standing up: the air at the top rises against drag, from the folded height to the full stand (estimate)
      let ts = t_standStart, yv = 0, vv = 0; const yFull = st0.rimY + 0 - (H + c.h_boss) - packH + st0.s.h;   // travel of the top
      { let V = V_stand; const dt = 0.002; while (yv < yFull && ts < 30) { const s = shape(V), F = rho * g * (V - V_stand) - 0.5 * rho * c.Cd_cap * Math.PI * s.rim * s.rim * vv * Math.abs(vv), m = m_skin + c.m_fit + c.Ca * rho * V + rho * 0.2 * stalkWater(s);
        vv += F / m * dt; yv += vv * dt; V += Qd(D - H - packH - yv) * dt; ts += dt; } }
      const t_stood = ts;
      const t_lift = t_ch + V0 / Qd(zLift);
      // rise: state y (pod bottom above the floor), v, n (= p_abs * V)
      const T_c = c.t_cord;
      const out = { t: [], y: [], V: [], v: [], top: [] };
      let y = 0, v = 0, n = V0 * (patm + rho * g * zLift), t = t_lift, tArr = null, vArr = 0, VArr = 0, yLeave = null;
      const dt = 0.001;
      const Vof = (y, n) => { let V = n / patm; for (let k = 0; k < 4; k++) { const st = standHeights(V), zc = D - (y + st.rimY + st.s.h / 2); V = n / (patm + rho * g * Math.max(zc, 0)); } return V; };
      const acc = (y, v, n) => {
        const V = Vof(y, n), st = standHeights(V), rimY = y + st.rimY, topY = rimY + st.s.h;
        const Vsub = topY > D ? slice(st.s.R, st.s.zc, 0, D - rimY) : V;
        const fitOut = topY + 0.5 * c.stem > D ? rho * g * c.v_fit : 0;
        const drag = 0.5 * rho * (c.Cd_cap * Math.PI * st.s.rim ** 2 + c.Cd_pod * Math.PI * c.R_pod ** 2) * v * Math.abs(v);
        const floor = y <= 0 && v <= 0 ? 1 : 0;
        const F = rho * g * Vsub - Wl - fitOut - drag;
        const m = m_body + c.Ca * rho * (Vsub + R.pod.Vd) + rho * stalkWater(st.s);
        return { a: floor && F < 0 ? 0 : F / m, V, topY, Vsub };
      };
      const feed = (t, y) => t < T_c ? (y < c.h_tip_in ? 1 : eta) * cf.Q * patm : 0;
      for (let i = 0; i < 40000; i++) {
        const k1 = acc(y, v, n), f1 = feed(t, y);
        const y2 = y + v * dt / 2, v2 = v + k1.a * dt / 2, n2 = n + f1 * dt / 2, k2 = acc(y2, v2, n2), f2 = feed(t + dt / 2, y2);
        y += v2 * dt; v += k2.a * dt; n += f2 * dt; t += dt; if (y < 0) { y = 0; v = Math.max(v, 0); }
        if (yLeave === null && y >= c.h_tip_in) yLeave = t;
        if (i % 10 === 0) { out.t.push(t); out.y.push(y); out.V.push(k2.V); out.v.push(v); out.top.push(k2.topY); }
        if (tArr === null && k2.topY >= D) { tArr = t; vArr = v; VArr = n / patm; }
        if (tArr !== null && t > tArr + 6) break;
      }
      // floating small: equilibrium at the surface with the air the newborn carries (no feed after arrival in this bracket)
      const Vs = n / patm, F0 = floatAt(Vs, Wl - W_nb);
      return { D, V0, Wl, cf, Qd: Qd(zLift), zLift, t_ch, uSlug, jg, t_standStart, t_stood, t_lift, tLeave: yLeave, tArr, vArr, VArr, rise: out, st0,
        topLift: st0.topY, underAtLift: D - st0.topY, standTop: st0.topY, hang: F0 ? F0.podTop : NaN, float: F0, podRise: F0 ? D - F0.podBot : NaN, packTop: H + c.h_boss + packH + c.stem };
    }
    R.birth = birth;
    R.newborn = { W: W_nb, W_skin: W_skin_wet, W_fit: W_fit_wet, W_tube: W_tube_wet, V0: W_nb / (rho * g), V_stand, Vlight: (W_nb - 0.5) / (rho * g), Vheavy: (W_nb + 0.5) / (rho * g), packH, m_itube, m_body };

    /* ---------- 7. choose the water depth ---------- */
    R.depthTable = c.depths.map((D) => {
      const b = birth(D), bh = birth(D, W_nb + 0.5), bl = birth(D, W_nb - 0.5);
      const okTop = bh.underAtLift >= c.clear_top, okRise = b.podRise >= c.rise_min * H, okFloor = b.float && b.float.podBot < D - 0.02;
      return { D, under: b.underAtLift, underHeavy: bh.underAtLift, underLight: bl.underAtLift, podRise: b.podRise, hang: b.hang, okTop, okRise, okFloor, ok: okTop && okRise && okFloor };
    });
    const pick = R.depthTable.find((r) => r.ok);
    const D_w = pick ? pick.D : c.depths[c.depths.length - 1];
    R.D_w = D_w;
    const B = birth(D_w), Bh = birth(D_w, W_nb + 0.5), Bl = birth(D_w, W_nb - 0.5), Bc = birth(D_w, W_nb, c.capture[1]);
    R.B = B; R.Bh = Bh; R.Bl = Bl; R.Bc = Bc;
    R.arrival = { V: B.VArr, fb: B.float ? B.float.fb : NaN, inlet: B.float ? B.float.inlet : NaN, fbC: Bc.float ? Bc.float.fb : NaN, inletC: Bc.float ? Bc.float.inlet : NaN,
      dome: B.float ? 2 * Math.sqrt(Math.max(0, B.float.fb * (2 * r0 - B.float.fb))) : NaN, capW: 2 * B.float.s.rim, hangTop: B.hang, hangBot: B.float.podBot, rise_t: B.tArr - B.t_lift, v: B.vArr };
    R.tank = { L: c.tank_L, B: c.tank_B, H: D_w + c.tank_free, D: D_w };
    // the newborn surfaces straight above the tip; the pack must sit this far from the parent body's axis
    R.keepOut = R.grown.R + B.float.s.rim + 0.03;
    R.cordReach = { grown: Math.sqrt(Math.max(c.L_cord ** 2 - (D_w - G.podBot) ** 2, 0)), small: Math.sqrt(Math.max(c.L_cord ** 2 - (D_w - B.float.podBot) ** 2, 0)) };

    /* ---------- 8. growth by the newborn's own pump ---------- */
    // back pressure: the skin port sits on the lid; slack: water over the port; taut: the air pressure
    const growSteps = []; { let V = B.VArr, tp = 0; const dV = (V_grown - V) / 400;
      while (V < V_grown - 1e-9) { const F = floatAt(V); const back = Math.max(F ? F.p_air : 0, rho * g * (F ? F.podTop : 0)); const Q = Qline(back); growSteps.push({ V, tp, back, Q, F }); tp += Math.min(dV, V_grown - V) / Q; V += dV; }
      growSteps.push({ V: V_grown, tp, back: p_seal, Q: Qline(p_seal), F: G }); }
    const tPump = growSteps[growSteps.length - 1].tp;
    const cyc = c.t_grow + c.t_cord + c.t_rest;
    R.growth = { steps: growSteps, tPump, phases: Math.ceil(tPump / c.t_grow), tWall: Math.ceil(tPump / c.t_grow) * cyc, Qgrown: Qline(p_seal + 0), ratio: V_grown / B.VArr };
    // pump time to reach V (used by the picture)
    R.pumpTimeAt = (V) => { for (let i = 1; i < growSteps.length; i++) if (growSteps[i].V >= V) { const A = growSteps[i - 1], Bq = growSteps[i]; return A.tp + (V - A.V) / (Bq.V - A.V) * (Bq.tp - A.tp); } return tPump; };
    R.volAtPump = (tp) => { if (tp <= 0) return growSteps[0].V; for (let i = 1; i < growSteps.length; i++) if (growSteps[i].tp >= tp) { const A = growSteps[i - 1], Bq = growSteps[i]; return A.V + (tp - A.tp) / (Bq.tp - A.tp) * (Bq.V - A.V); } return V_grown; };

    /* ---------- 9. one cycle of a grown body: air in and air out ---------- */
    const cfG = cordFlow(D_w - 0);
    const Qg = Qline(p_seal);
    R.cycle = { period: cyc, grow: { t: c.t_grow, in: Qg * c.t_grow, out: Qg * c.t_grow, Q: Qg }, cord: { t: c.t_cord, in: cfG.Q * c.t_cord, out: cfG.Q * c.t_cord, Q: cfG.Q, back: cfG.back }, rest: { t: c.t_rest } };
    R.cord = cfG;
    R.flooded = { v: v_cord, t: v_cord / cfG.Q };

    /* ---------- 10. energy ---------- */
    const Pavg = (Pc) => Pc + c.P_pump * (c.t_grow + c.t_cord) / cyc + c.P_valve * c.t_grow / cyc;
    R.energy = { micro: { P: Pavg(c.P_micro), h: c.E_micro * c.eta_conv / Pavg(c.P_micro), ideal: c.E_micro / Pavg(c.P_micro) }, pi: { P: Pavg(c.P_pi), h: c.E_pi * c.eta_conv / Pavg(c.P_pi), ideal: c.E_pi / Pavg(c.P_pi) } };

    /* ---------- 11. what F gives up: motion ---------- */
    const A_nz = Math.PI * c.d_nozzle ** 2 / 4;
    const segA = (Rr, hc) => Rr * Rr * Math.acos(Math.max(-1, Math.min(1, hc / Rr))) - hc * Math.sqrt(Math.max(Rr * Rr - hc * hc, 0));
    const A_front = 2 * c.R_pod * H + segA(G.s.R, h_c) + 2 * a * c.h_boss;
    const F_jet = rho * c.Q_water ** 2 / A_nz, v_jet = Math.sqrt(2 * F_jet / (rho * c.Cd_pod * A_front));
    const Qa = Qline(rho * g * (G.podBot - 0.01)), va = Qa / A_nz, F_air = 1.2 * Qa * va, v_air = Math.sqrt(2 * F_air / (rho * c.Cd_pod * A_front));
    const Bp = g * cfG.Q;
    R.motion = { F_jet, v_jet, F_air, v_air, A_front, tipHold: c.mu_floor * W_tip, plume: [0.1, D_w].map((z) => 1.6 * Math.pow(Bp / z, 1 / 3)),
      drag2cm: 0.5 * rho * 1.0 * A_front * 0.02 ** 2 };

    /* ---------- 11b. real time: the program of each body, the newborn's air volume ---------- */
    // program order: grow, cord, rest. A program whose first grow phase starts at t0.
    const phaseAt = (t, t0) => { if (t < t0) return { ph: "off", u: 0 }; const m = (t - t0) % cyc;
      if (m < c.t_grow) return { ph: "grow", u: m / c.t_grow, k: Math.floor((t - t0) / cyc) }; if (m < c.t_grow + c.t_cord) return { ph: "cord", u: (m - c.t_grow) / c.t_cord, k: Math.floor((t - t0) / cyc) }; return { ph: "rest", u: (m - c.t_grow - c.t_cord) / c.t_rest, k: Math.floor((t - t0) / cyc) }; };
    const pumpTime = (t, t0) => { if (t <= t0) return 0; const n = Math.floor((t - t0) / cyc), m = (t - t0) - n * cyc; return n * c.t_grow + Math.min(m, c.t_grow); };
    const t0Parent = -c.t_grow;                         // the parent body's cord phase starts at time 0
    const t0New = c.t_on + c.t_start;                   // the newborn's first grow phase
    // real time at which the newborn is grown
    let tGrown = t0New; { const need = tPump; let n = Math.floor(need / c.t_grow); if (need - n * c.t_grow < 1e-9 && n > 0) n -= 1; tGrown = t0New + n * cyc + (need - n * c.t_grow); }
    R.prog = { cyc, t0Parent, t0New, tGrown, phaseAt, pumpTime };
    // the newborn's air volume at real time t after arrival (no feed after arrival in the main picture)
    R.newbornV = (t) => t <= t0New ? B.VArr : R.volAtPump(pumpTime(t, t0New));
    // the next grow phase of the newborn after the newborn is grown (spill), and the cord phase after that (next birth)
    { const k = Math.ceil((tGrown - t0New) / cyc); R.prog.spillStart = t0New + k * cyc; R.prog.nextCord = R.prog.spillStart + c.t_grow; }
    // the rise, sampled: pod bottom above the floor and the air volume at real time t
    R.riseAt = (t) => { const r = B.rise; if (t <= B.t_lift) return { y: 0, V: B.V0 }; const n = r.t.length; if (t >= r.t[n - 1]) return { y: r.y[n - 1], V: r.V[n - 1] };
      let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.t[m] < t) lo = m; else hi = m; } const u = (t - r.t[lo]) / (r.t[hi] - r.t[lo]); return { y: r.y[lo] + u * (r.y[hi] - r.y[lo]), V: r.V[lo] + u * (r.V[hi] - r.V[lo]) }; };
    // air in the pack before lift off (at the depth of the air)
    R.fillAt = (t) => t <= B.t_ch ? 0 : Math.min(B.V0, (t - B.t_ch) * B.Qd);
    R.standAt = (t) => { if (t <= B.t_standStart) return 0; if (t >= B.t_stood) return 1; const u = (t - B.t_standStart) / (B.t_stood - B.t_standStart); return u * u * (3 - 2 * u); };
    /* pod layout, pod frame: origin at the bottom center, y up, x toward the channel, z across; meters. Boxes: [x, y, z] center and [dx, dy, dz] size */
    { const w = c.wall, y1 = w + R.pod.t_lead, gap = c.gaps / 6;
      const yc = y1 + gap, yp = yc + 0.019 + gap, yv = yp + 0.028 + gap;
      R.layout = { R: c.R_pod, H, wall: w, gd, x_ch: c.x_ch, r_bore: c.r_bore, t_chan: c.t_chan, w_groove: c.w_groove,
        lead: { y0: w, y1 }, boxes: [
          { n: "lead plate", lead: true },
          { n: "battery cell with boost", c: [-0.004, yc + 0.0095, 0], s: [0.019, 0.019, 0.065] },
          { n: "boost board", c: [0.0125, y1 + 0.003, 0], s: [0.012, 0.004, 0.020] },
          { n: "pump", c: [-0.004, yp + 0.014, 0], s: [0.027, 0.028, 0.052] },
          { n: "3 way valve", c: [-0.012, yv + 0.006, -0.004], s: [0.012, 0.012, 0.030] },
          { n: "controller", c: [0.006, yv + 0.002, -0.006], s: [0.018, 0.004, 0.025] },
          { n: "driver", c: [0.006, yv + 0.0075, 0.012], s: [0.015, 0.005, 0.020] }],
        topFree: H - w - (yv + 0.012), ports: { skin: [-0.016, 0], inlet: [0, 0.010], barb: [-c.R_pod, 0.006], charge: [0, 0.050] } };
    }
    /* ---------- 12. checks, computed ---------- */
    const chk = (ok, name, val) => ({ ok, name, val });
    R.checks = [
      chk(R.skin.margin >= 1.4, "Grown skin well below the limit point", `limit ${f0(p_lim)} Pa against the seal ${f0(p_seal)} Pa: margin ${f2(R.skin.margin)} (want at least 1.40)`),
      chk(R.size[0].margin >= 1.2, "A skin 0.2 mm too thin still has margin", `0.8 mm skin: margin ${f2(R.size[0].margin)}, grown ${f2(R.size[0].V * 1000)} L (want margin at least 1.20)`),
      chk(R.groove.ok, "The mouth sits at the chosen depth inside a real groove", `groove ${f1(gd * 1000)} mm deep (at least ${f0(c.groove_min * 1000)} mm for the 4 mm tip leg)`),
      chk(R.pod.fits, "The pod holds the parts", `stack ${f1(R.pod.stack * 1000)} mm inside ${f1(R.pod.inner * 1000)} mm; the cell fits within ${f1(R.pod.cellFit * 1000)} mm of the center line, the channel wall starts at ${f1(R.pod.chanWall * 1000)} mm`),
      chk(R.tip.ratio >= 3, "The tip stays on the floor when the cord is full of air", `tip ${f2(W_tip)} N in water against ${f3(R.tip.lift_air)} N of lift: ${f1(R.tip.ratio)} times`),
      chk(Bh.t_lift < c.t_cord, "The heavy pack (0.5 N more) is born within one cord phase", `lift off after ${f1(Bh.t_lift)} s of a ${f0(c.t_cord)} s cord phase`),
      chk(Bh.underAtLift >= c.clear_top, "The air stays under water until the pod leaves the floor (heavy pack)", `${f0(Bh.underAtLift * 1000)} mm under the surface at lift off (want ${f0(c.clear_top * 1000)} mm)`),
      chk(B.float && B.float.podBot < D_w - 0.02, "The small newborn floats clear of the floor", `pod bottom ${f0(B.float.podBot * 1000)} mm deep in ${f0(D_w * 1000)} mm of water`),
      chk(R.arrival.inlet >= 0.015, "The inlet is out of the water on arrival (no bubbles caught)", `inlet ${f0(R.arrival.inlet * 1000)} mm above water, skin top ${f0(R.arrival.fb * 1000)} mm`),
      chk(R.growth.tWall < R.energy.micro.h * 3600, "Growth ends well inside one battery charge", `${f1(R.growth.tWall / 60)} min of program against ${f1(R.energy.micro.h)} h`),
      chk(R.heel[1].frac < 0.2, "A 30 degree heel spills less than a fifth of the air", `spills ${f1(R.heel[1].frac * 100)} %, refilled at the next grow phase`),
      chk(false, "The size is capped if the mouth is blocked", `no: with the mouth blocked the pump (${f0(c.P_stall / 1000)} kPa) can push the skin past ${f0(p_lim)} Pa and burst the skin; the groove and a body that never rests on the floor are the only guard`),
      chk(false, "How the folded skin unfolds has been seen in a test", `not yet: the standing skin is computed from a cap of the cast skin and a straight gathered skin below the cap; only a test with a real 1 mm silicone skin decides`),
      chk(false, "The newborn cannot come up under the parent body", `not guaranteed: the parent body drifts on a ${f0(c.L_cord * 1000)} mm cord; the pack must be set ${f0(R.keepOut * 1000)} mm from the parent body's axis, and the bodies may still meet; two round bodies slide apart`),
      chk(false, "F propels the body", `no: after birth the body drifts; see What F gives up`),
    ];

    /* ---------- 13. numbers table ---------- */
    const L = (x) => f2(x * 1000) + " L", mm = (x) => f0(x * 1000) + " mm", g0 = (x) => f0(x * 1000) + " g";
    R.table = [
      ["Water depth (chosen from the birth sequence)", mm(D_w), "D"],
      ["Tank", `${mm(c.tank_L)} x ${mm(c.tank_B)}, ${mm(R.tank.H)} tall`, "D"],
      ["Pod (microcontroller)", `cylinder ${mm(2 * c.R_pod)} across, ${mm(H)} tall, ${g0(R.pod.m)}`, "D"],
      ["Pod weight in water", f2(c.W_pod) + " N", "D"],
      ["Lead plate (ballast)", `${g0(R.pod.lead)}, ${f1(R.pod.t_lead * 1000)} mm thick, centered`, "D"],
      ["Pod (Pi 5 class, alternative)", `box ${mm(c.pi.L)} x ${mm(c.pi.B)} x ${mm(H)}, ${g0(R.podPi.m)}, lead ${g0(R.podPi.lead)}`, "D"],
      ["Mouth depth when grown (design number)", `${mm(c.Z_M)}: water seal ${f0(p_seal)} Pa`, "D"],
      ["Groove under the pod (mouth in the groove's roof)", `${f1(gd * 1000)} mm deep, ${mm(c.w_groove)} wide`, "M"],
      ["Skin, cast", `${mm(2 * r0)} across, ${f1(c.t_skin * 1000)} mm Dragon Skin 10, ${g0(m_skin)}`, "M"],
      ["Grown body", `${L(V_grown)}, ${mm(2 * G.s.R)} across, stretch ${f2(c.lam_g)}`, "M"],
      ["Size range (skin 0.8 to 1.2 mm, modulus x0.8 to x1.2)", `${f2(R.sizeRange[0] * 1000)} to ${f2(R.sizeRange[1] * 1000)} L`, "M"],
      ["Limit point of the skin", `${f0(p_lim)} Pa, margin ${f2(R.skin.margin)}`, "M"],
      ["Grown float", `lid ${mm(G.podTop)} under water, skin top ${mm(G.fb)} above, inlet ${mm(G.inlet)} above`, "M"],
      ["Newborn weight in water", f3(W_nb) + " N", "M"],
      ["Skin stands (air that carries the skin)", `${f1(V_stand * 1e6)} mL, ${f1(B.t_standStart)} s after the breath starts; fully standing by ${f1(B.t_stood)} s`, "M"],
      ["Pod leaves the floor", `${L(B.V0)} after ${f1(B.t_lift)} s (${L(Bl.V0)} to ${L(Bh.V0)} for a pod 0.5 N lighter or heavier)`, "M"],
      ["Air top at lift off", `${mm(B.topLift)} above the floor, ${mm(B.underAtLift)} under the surface`, "M"],
      ["Rise", `${f1(R.arrival.rise_t)} s, ${mm(B.podRise)} of pod travel, ${f0(B.vArr * 1000)} mm/s at arrival`, "M"],
      ["On arrival", `${f2(B.VArr * 1000)} L of air; a dome ${mm(R.arrival.dome)} across, ${f1(R.arrival.fb * 1000)} mm above water; inlet ${mm(R.arrival.inlet)} above`, "M"],
      ["Pod hangs under the air", `lid ${mm(B.hang)} deep, pod bottom ${mm(B.float.podBot)} deep`, "M"],
      ["Growth by the newborn's own pump", `${f0(tPump)} s of pumping, ${R.growth.phases} grow phases, about ${f0(R.growth.tWall / 60)} min`, "M"],
      ["Spill per grow phase at the limit", `${f2(Qg * c.t_grow * 1000)} L leaves the mouth as bubbles`, "M"],
      ["Heel 10 / 30 degrees (pivot at the sphere center)", `spills ${f1(R.heel[0].frac * 100)} % / ${f1(R.heel[1].frac * 100)} %`, "M"],
      ["Cord", `${mm(c.L_cord)}, back pressure at the floor ${f0(cfG.back)} Pa, ${f2(cfG.Q * 60000)} L/min`, "M"],
      ["Tip", `${g0(c.m_tip)} brass, ${f2(W_tip)} N in water`, "M"],
      ["Battery, microcontroller / Pi 5 class", `${f1(R.energy.micro.h)} h / ${f1(R.energy.pi.h)} h (85 % converter)`, "M"],
      ["Keep the pack this far from the parent body's axis", mm(R.keepOut), "M"],
    ];
    return R;
  }
  const MINUS = "−";
  const sg = (s) => s.replace(/^-/, MINUS);
  const f0 = (x) => sg(Math.round(x).toString()), f1 = (x) => sg((Math.round(x * 10) / 10).toFixed(1)), f2 = (x) => sg(x.toFixed(2)), f3 = (x) => sg(x.toFixed(3));
  const api = { C, solve, fmt: { f0, f1, f2, f3, sg }, geo: { capVol, capH, slice, fsph, LAM_MAX }, g, rho, patm };
  root.BreathModel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
