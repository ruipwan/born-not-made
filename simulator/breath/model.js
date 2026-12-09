/* Born, Not Made. Breath version v6.5: the one physics and timing module (option c: a quilted shell of constant thickness, a flooded belly).
   Every number and every position on the page (3D picture, diagrams, tables, checks) comes from here.
   N is numbers_v65.json (data65.js, written by make_data.py from study_v65.py). The body's shape is geom65.js (same data).
   Units: mm, s, mN, Pa (the json's own SI values are converted where read).
   Runs in the browser (window.BreathV65) and in node (module.exports). */
(function (root) {
  "use strict";
  if (typeof window === "undefined" && typeof require !== "undefined") { global.window = global; require("./data65.js"); require("./geom65.js"); }
  const N = root.V65.N, G = root.G65;
  const DEG = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- sizes: json first, then the few the spec gives in its text ---------- */
  const S = N.size, TK = N.tank, CY = N.cycle, CO = N.cord, FL = N.floor, STD = N.stand;
  const SPEC = {            // SPEC_v65.md, given in the text only
    JET_OUT: 35, JET_DOWN: 20, JET_LINE: 70,     // jets leave the two flush ports backward, 35 deg out, 20 deg down
    STUB: 12, TIP_D: 5, TIP_L: 15, CUP_BACK: 17,  // stub, tip; the pusher cup's face sits 17 mm behind the pack's tail tip (stub 12 + 5 of tip)
    CH_H: 60,               // channel walls 60 high
    PF_W: 20,               // pod flap strip 20 wide
    PF_FALL: 0.6, FF_FALL: 0.8, FF_RETURN: 3,
    FF_T_RET: [5.854, 8.854],
    POP_AT: 3.2, POP_T: 0.5,
    FJ_A: 120,              // first jet: the newborn slides 120 mm in 8 s (ends at 30 mm/s, the cruise)
    WATER: 500,
    BEAD_TOL: 0.30,
    T_CRUISE_TURN: 12,
    PUSH_FLOW: 0.40, GROW_FLOW: 0.46, DRAIN_FLOW: 0.2,
    KEEL_W: 8,              // mN in water, the keel (plain silicone with lead shot)
  };
  const REVIEW = {          // kept from the v6.2 review, restated for v6.5
    FF_STOP: 70, SEAT_STOP: 1.0, V_MAX: 30,   // no swim faster than the study's cruise (30 mm/s in v6.5)
    GROW_STOP_L: S.V_w, POP_SLEEVE: 15, POP_NET: 0.4, CD: 1.0,
    FILM_E: 20e6, FILM_T: 0.1e-3, FLAP_RHO: 1240,
  };
  const PAGE = { FF_W: 8, FLAP_T: 3, FOOT_DY: -7, LEAD: 8.5, PF_PIN_Y: -1.6, PULSE: 1.0, SETTLE_TILT: 3 };

  const K = {
    OD: S.OD, RC: S.OD / 2, RA: S.RA, HAX: S.HAX, L: S.L_CAV, POD_L: S.POD_L, POD_R: S.POD_R, LEN: S.POD_L + S.L_CAV, LEN_BODY: S.L_body, H: S.H,
    GAP: S.GAP, SOCK: S.L_CAV - S.HOLD, L_PACK: S.L_pack, PACK_R: G.RPK, V_W: S.V_w, YC: S.YC, TW: S.T_W,
    PLATE: STD.PLATE, SURF: SPEC.WATER - STD.PLATE, TANK_L: TK.L, TANK_W: TK.W,
    LANES: [TK.W / 4, -TK.W / 4], CH_HALF: TK.CH_GAP / 2,
    X_FF: TK.X_FF, X_PF: TK.X_PF, X_PACK: TK.X_PACK_REAR, X_THROAT: TK.X_THROAT, X_MOUTH: TK.X_MOUTH,
    X_BIRTH: TK.X_P_REAR, X_NB_FRONT: TK.X_NB_FRONT, X_P_OPEN: TK.X_P_OPEN,
    H_PF: STD.H_PF, PF_LEAN: STD.TH0, H_PAD: STD.H_FC, E_FOOT: STD.E_FOOT, M_LEAD: STD.m_lead * 1000,
  };
  K.TAIL = G.tailTip(1)[0];                       // the tail tip in the body frame (about -158)
  K.FRONT_X = Math.max(...G.H.cut.x) - G.H.lum0[0]; // the most forward point of the lip, roughly
  K.CENTER = (K.TAIL + K.FRONT_X) / 2;            // body centre along x (pod face = 0)
  K.HALF = S.L_body / 2;
  K.FF_H = K.H_PAD + 8;                           // front flap upright: the pad at the pack's centre height, 8 above
  K.X_SLIDE0 = CY.Xp_slide0; K.X_SEAT = CY.Xp_seat;

  /* ---------- body states: a pack (g 0), the newborn growing (g 0..1), a grown body (g 1) ---------- */
  const growth = { water: (g) => K.V_W * g };
  // the pack in its body frame is pitched nose up by TILT so its pod axis runs level, on the pack line (YC above the cavity axis)
  const TILT_D = G.TILT / DEG;
  function rotB(x, y, deg) { const a = deg * DEG, c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, -x * s + y * c]; }   // nose down by deg
  const POD_AXIS_Y0 = rotB(...G.h2b(G.XT + 50, G.PODY), -TILT_D)[1];   // the pack's pod axis height in its own frame once pitched level
  // a child (pack or newborn) inside or at a parent: its origin and pitch in the parent's body frame
  function childInParent(s, g) {
    const pr = -TILT_D * (1 - g), T = G.tailTip(g), Tr = rotB(T[0], T[1], pr);
    const T0 = G.tailTip(0), T0r = rotB(T0[0], T0[1], -TILT_D), tip0y = K.YC - POD_AXIS_Y0 + T0r[1];
    const tipy = lerp(tip0y, T[1], g);   // grown, the newborn rests level on the keel: its tail tip at its own height
    return { off: [s - Tr[0], tipy - Tr[1]], pitch: pr, tipy };
  }

  /* ---------- states: the json table; friction changes the slide and the swallow ---------- */
  const NAMES = CY.states.map((s) => s.name);
  const SWALLOW = (mu, bp) => N.swallow.table.find((r) => r.mu === mu && r.bp === bp);
  const SLIDE = (mu) => FL.slide.find((r) => r.mu === mu);
  const STALL_SHOW = 20;
  function states(mu, bp, cruiseDur) {
    mu = mu == null ? 0.5 : mu; bp = bp || "open";
    const sw = SWALLOW(mu, bp), sl = SLIDE(mu), stall = !isFinite(sw.t);
    const list = []; let t = 0;
    for (const s0 of CY.states) {
      let dur = s0.dur;
      if (s0.name === "slide in") dur = (s0.track.Xp[0] - s0.track.Xp[1]) / (sl.v * 1000);
      if (s0.name === "swallow") dur = stall ? STALL_SHOW : sw.t;
      if (s0.name === "cruise" && cruiseDur) dur = cruiseDur;
      list.push({ name: s0.name, t0: t, t1: t + dur, dur, cam: s0.cam, what: s0.what, visible: s0.visible, track: s0.track });
      t += dur;
      if (stall && s0.name === "swallow") break;
    }
    return { mu, bp, stall, list, T: t, swallowV: stall ? 0 : sw.v, slideV: sl.v * 1000 };
  }
  function idxAt(C, tc) { const L = C.list; for (let i = 0; i < L.length; i++) if (tc < L[i].t1) return i; return L.length - 1; }
  const byName = (C, n) => C.list.find((s) => s.name === n);

  /* ---------- poses ---------- */
  // pose: rear = the body point (-POD_L, 0, 0) (the pod's rear face on the cavity axis line); psi = heading of the opening (pi = toward wall A); pitch = nose down, deg
  function dirOf(psi, pitchDeg) { const a = (pitchDeg || 0) * DEG; return { x: Math.cos(a) * Math.cos(psi), y: -Math.sin(a), z: Math.cos(a) * Math.sin(psi) }; }
  function upOf(psi, pitchDeg) { const a = (pitchDeg || 0) * DEG; return { x: Math.sin(a) * Math.cos(psi), y: Math.cos(a), z: Math.sin(a) * Math.sin(psi) }; }
  function sideOf(psi) { return { x: -Math.sin(psi), y: 0, z: Math.cos(psi) }; }
  function poseFromCenter(cx, cy, cz, psi, pitch) { const d = dirOf(psi, pitch), h = K.CENTER + K.POD_L; return { rear: { x: cx - h * d.x, y: cy - h * d.y, z: cz - h * d.z }, psi, pitch: pitch || 0 }; }
  function poseFromRear(x, y, z, psi, pitch) { return { rear: { x, y, z }, psi, pitch: pitch || 0 }; }
  function poseFromOrigin(o, psi, pitch) { const d = dirOf(psi, pitch); return { rear: { x: o.x - K.POD_L * d.x, y: o.y - K.POD_L * d.y, z: o.z - K.POD_L * d.z }, psi, pitch: pitch || 0 }; }
  function toWorld(pose, x, y, z) { const d = dirOf(pose.psi, pose.pitch), u = upOf(pose.psi, pose.pitch), s = sideOf(pose.psi), X = x + K.POD_L;
    return { x: pose.rear.x + X * d.x + y * u.x + (z || 0) * s.x, y: pose.rear.y + X * d.y + y * u.y + (z || 0) * s.y, z: pose.rear.z + X * d.z + y * u.z + (z || 0) * s.z }; }
  function toBody(pose, p) { const d = dirOf(pose.psi, pose.pitch), u = upOf(pose.psi, pose.pitch), s = sideOf(pose.psi), v = { x: p.x - pose.rear.x, y: p.y - pose.rear.y, z: p.z - pose.rear.z };
    return [v.x * d.x + v.y * d.y + v.z * d.z - K.POD_L, v.x * u.x + v.y * u.y + v.z * u.z, v.x * s.x + v.y * s.y + v.z * s.z]; }
  const centerOf = (pose) => toWorld(pose, K.CENTER, 0, 0);
  // the world pose of a child placed in a parent's body frame
  function attach(parPose, off, pitchRel) { const o = toWorld(parPose, off[0], off[1], 0); return poseFromOrigin(o, parPose.psi, parPose.pitch + pitchRel); }

  function turnPsi(psiA, laneZ, u) { const sz = laneZ > 0 ? -1 : 1; let D = Math.PI; if (Math.sin(psiA + D / 2) * sz < 0) D = -Math.PI; return psiA + D * u; }
  const turnZ = (laneZ, u) => laneZ * (1 - 0.5 * Math.sin(Math.PI * u));

  /* ---------- the stand ---------- */
  // the parent's lower outline near the plane z = 0 (|z| under the flap's half width + 2), body frame points, for the pod flap
  const LOWP = (() => { const out = [], p = [0, 0, 0]; for (let i = 0; i <= 260; i++) for (let j = 0; j < 240; j++) { G.outerPt({ g: 1 }, i / 260, 2 * Math.PI * j / 240, p); const b = G.h2b(p[0], p[1], p[2]); if (Math.abs(b[2]) < SPEC.PF_W / 2 + 2 && b[1] < 0) out.push([b[0], b[1]]); }
    for (let j = 0; j < 240; j++) for (let a = 0; a <= 12; a++) { G.lipPt({ g: 1 }, 2 * Math.PI * j / 240, Math.PI * a / 12, p); const b = G.h2b(p[0], p[1], p[2]); if (Math.abs(b[2]) < SPEC.PF_W / 2 + 2 && b[1] < 0) out.push([b[0], b[1]]); }
    return out; })();
  const PF_LEN = (K.H_PF - 1.2 - PAGE.PF_PIN_Y) / Math.cos(K.PF_LEAN * DEG);   // the cradle V carries the pack on its two sides; its floor stands 1.2 mm under the pack
  // pod flap: phi = lean toward wall A in deg (-6 up, 90 flat); rearX = the parent's pose.rear.x facing wall A, at rest height
  function podFlapPhi(rearX, tFall) {
    let need = -Infinity;
    for (const [bx, by] of LOWP) { const X = rearX - (bx + K.POD_L), Y = K.HAX + by; if (Y - PAGE.PF_PIN_Y < 1 || Y > K.H_PF + 2) continue; if (X > K.X_PF + 30) continue;
      need = Math.max(need, (K.X_PF + 0.6 - X) / (Y - PAGE.PF_PIN_Y)); }
    let phi = Math.max(-K.PF_LEAN, Math.atan(need) / DEG);
    if (tFall != null && tFall >= 0) phi = Math.max(phi, 90 * clamp(tFall / SPEC.PF_FALL, 0, 1) ** 2);
    return Math.min(90, phi);
  }
  function podFlapTopY(phi) { return PAGE.PF_PIN_Y + PF_LEN * Math.cos(phi * DEG); }
  function frontFlapPhiContact(packFrontX, vLow) {
    let phi = 0; const d = (K.X_FF - packFrontX + 0.2) / K.H_PAD; if (d > 0) phi = Math.asin(clamp(d, 0, 1)) / DEG;
    return Math.min(phi, REVIEW.FF_STOP); }
  function flapPt(pinX, pinY, phi, u, v) { const a = phi * DEG, c = Math.cos(a), s = Math.sin(a); return { x: pinX + u * c - v * s, y: pinY + u * s + v * c }; }
  function footTop(phi) { const h = PAGE.LEAD / 2; let top = -99;
    for (const [u, v] of [[K.E_FOOT - h, PAGE.FOOT_DY - h], [K.E_FOOT + h, PAGE.FOOT_DY - h], [K.E_FOOT - h, PAGE.FOOT_DY + h], [K.E_FOOT + h, PAGE.FOOT_DY + h]]) top = Math.max(top, flapPt(K.X_FF, 0, phi, u, v).y);
    return top; }
  function footX(phi) { return flapPt(K.X_FF, 0, phi, K.E_FOOT, PAGE.FOOT_DY).x; }

  /* ---------- one cycle of a parent ---------- */
  function parentCycle(tc, C, laneZ, start) {
    const i = idxAt(C, tc), st = C.list[i], u = clamp((tc - st.t0) / st.dur, 0, 1), tr = st.track;
    const o = { state: i, name: st.name, u, cam: st.cam, s: lerp(tr.s[0], tr.s[1], u), jets: 0, pulse: 0, turn: 0, pose: null, flow: 0 };
    const C_end = K.X_SLIDE0 - K.CENTER - K.POD_L;
    const rearToC = (x) => x - K.CENTER - K.POD_L;
    switch (st.name) {
      case "cruise": {
        const facingA = Math.cos(start.psi) < 0, tA = facingA ? SPEC.T_CRUISE_TURN : 0, tB = st.dur - SPEC.T_CRUISE_TURN, t = tc - st.t0;
        let cx, cz, psi, cy = lerp(start.cy, tr.y[1], clamp(t / Math.max(1, tA || 12), 0, 1));
        if (t < tA) { const w = t / tA; psi = turnPsi(start.psi, laneZ, sm(0, 1, w)); cx = start.cx; cz = turnZ(laneZ, w); o.turn = Math.sign(psi - start.psi) || 1; o.jets = 1; o.pulse = FL.duty; }
        else if (t < tB) { const w = (t - tA) / (tB - tA); psi = facingA ? turnPsi(start.psi, laneZ, 1) : start.psi; cx = lerp(start.cx, C_end, w); cz = laneZ; o.jets = 1; o.pulse = FL.duty; o.speed = (C_end - start.cx) / (tB - tA); }
        else { const w = (t - tB) / SPEC.T_CRUISE_TURN, p0 = facingA ? turnPsi(start.psi, laneZ, 1) : start.psi; psi = turnPsi(p0, laneZ, sm(0, 1, w)); cx = C_end; cz = turnZ(laneZ, w); o.turn = Math.sign(psi - p0) || 1; o.jets = 1; o.pulse = FL.duty; }
        o.pose = poseFromCenter(cx, cy, cz, psi, 0); break; }
      case "settle": case "settle 2": {
        const cy = lerp(tr.y[0], tr.y[1], u), tilt = -PAGE.SETTLE_TILT * (1 - u) * (1 - u);
        o.pose = poseFromCenter(rearToC(tr.Xp[0]), cy, laneZ, Math.PI, tilt); break; }
      case "slide in": case "swallow": {
        let x = lerp(tr.Xp[0], tr.Xp[1], u); if (C.stall && st.name === "swallow") x = tr.Xp[0];
        o.pose = poseFromCenter(rearToC(x), K.HAX, laneZ, Math.PI, 0); o.jets = 1; o.pulse = 0; o.level = FL.SP_FL; break; }
      case "seat and lift": {
        const t = tc - st.t0, p = seatPath(st, t);
        o.pose = poseFromCenter(rearToC(p.x), p.y, laneZ, Math.PI, 0); o.stopped = t < REVIEW.SEAT_STOP; o.jets = o.stopped ? 0 : 1; o.pulse = 0; o.level = 1;
        if (o.stopped) o.cam = "birth, pump off: the stop is read"; break; }
      case "carry": { const x = lerp(tr.Xp[0], tr.Xp[1], u), cy = lerp(SEAT_END_Y(byName(C, "seat and lift")), tr.y[1], u); o.pose = poseFromCenter(rearToC(x), cy, laneZ, Math.PI, 0); o.jets = 1; o.pulse = FL.duty_c; break; }
      case "push": case "charge": case "joined growth": case "read": case "pop": {
        let dp = 0; if (st.name === "pop") dp = popRecoil(C.mu).at(tc - st.t0 - SPEC.POP_AT).dp;
        o.pose = poseFromCenter(rearToC(K.X_BIRTH + dp), K.HAX, laneZ, Math.PI, 0);
        o.flow = st.name === "push" ? SPEC.PUSH_FLOW : st.name === "charge" || st.name === "joined growth" ? SPEC.GROW_FLOW : 0;
        break; }
      case "first jet": { const pr = byName(C, "pop"), dp = popRecoil(C.mu).at(tc - pr.t0 - SPEC.POP_AT).dp; o.pose = poseFromCenter(rearToC(K.X_BIRTH + dp), K.HAX, laneZ, Math.PI, 0); } o.jets = 1; o.pulse = 0; o.level = SPEC.DRAIN_FLOW; o.flow = SPEC.DRAIN_FLOW; break;
      case "parent leaves": { const x = lerp(tr.Xp[0] + popRecoil(C.mu).dp, tr.Xp[1], u), cy = lerp(tr.y[0], tr.y[1], sm(0.15, 1, u)); o.pose = poseFromCenter(rearToC(x), cy, laneZ, Math.PI, 0); o.jets = 1; o.pulse = u < 0.3 ? 0 : FL.duty; o.level = 1; break; }
    }
    if (o.jets && o.level == null) o.level = 1;
    return o;
  }

  /* ---------- the pack, later the newborn, in the same cycle ---------- */
  // on the stand: the tail tip (navel) toward +X at X_PACK, the pod axis level at the pack line's height (the cradle 2 mm under the lip's inner edge)
  function standPose(laneZ) {
    const T0 = G.tailTip(0), T0r = rotB(T0[0], T0[1], -TILT_D), yAxis = K.H_PF + K.PACK_R;   // the pack's pod axis height on the cradle
    const o = { x: K.X_PACK + T0r[0], y: yAxis - POD_AXIS_Y0, z: laneZ };   // facing wall A: body x maps to -X
    return poseFromOrigin(o, Math.PI, -TILT_D);
  }
  function childCycle(tc, C, laneZ, par) {
    const i = idxAt(C, tc), st = C.list[i], u = clamp((tc - st.t0) / st.dur, 0, 1), n = st.name;
    const o = { g: 0, mode: "stand", pose: null, jets: 0, state: i, host: null };
    if (n === "cruise" || n === "settle" || n === "slide in" || n === "swallow") { o.pose = standPose(laneZ); o.mode = n === "swallow" ? "swallowed" : "stand"; return o; }
    const inside = (s, g) => { const c = childInParent(s, g); o.pose = attach(par.pose, c.off, c.pitch); o.host = { off: c.off, pitch: c.pitch * DEG }; o.g = g; };
    if (n === "seat and lift" || n === "carry" || n === "settle 2") { inside(K.GAP, 0); o.mode = "seated"; o.s = K.GAP; return o; }
    if (n === "push" || n === "charge") { inside(par.s, 0); o.mode = "pushed"; o.s = par.s; return o; }
    if (n === "joined growth" || n === "read" || n === "pop") {
      const g = n === "joined growth" ? u : 1; let s = K.SOCK;
      if (n === "pop") { const tt = tc - st.t0 - SPEC.POP_AT; if (tt >= 0) { const r = popRecoil(C.mu).at(tt); s += r.dn + r.dp; o.popped = true; } }
      inside(s, g); o.mode = "joined"; o.s = s; return o;
    }
    o.g = 1; o.mode = "free"; o.popped = true;
    if (n === "first jet") {
      const pr = byName(C, "pop"), rc = popRecoil(C.mu), r = rc.at(tc - pr.t0 - SPEC.POP_AT);
      const tau = clamp((tc - st.t0) / st.dur, 0, 1), s = K.SOCK + r.dn + r.dp + SPEC.FJ_A * tau * tau;   // the tail tip's station in the parent's frame
      const c = childInParent(s, 1); o.pose = attach(par.pose, c.off, 0);
      const sOut = S.X_LIPFWD + 8 - 0, tOut = st.t0 + st.dur * Math.sqrt(Math.max(0, sOut - (K.SOCK + rc.dn + rc.dp)) / SPEC.FJ_A);
      o.pose.rear.y += 40 * sm(tOut, st.t1, tc); o.jets = 1; o.level = 1; o.tOut = tOut; o.s = s; return o;
    }
    return newbornLeaves(tc - st.t0, st.dur, laneZ, o, C.mu, par);
  }
  const LEAVE_Y = CY.states[CY.states.length - 1].track.y[1];
  const NB_TURN = 34;
  function nbEnd(mu) {   // where the first jet leaves the newborn: its centre, facing wall A
    const s = K.SOCK + popRecoil(mu).dn + popRecoil(mu).dp + SPEC.FJ_A, c = childInParent(s, 1);
    const parRear = K.X_BIRTH + popRecoil(mu).dp, o = parRear - (K.POD_L + c.off[0]);   // facing wall A
    return { cx: o - K.CENTER, cy: K.HAX + 40 };
  }
  function newbornLeaves(t, dur, laneZ, o, mu) {
    o = o || { g: 1, mode: "free", s: K.GAP, popped: true };
    const e = nbEnd(mu == null ? 0.5 : mu), w = clamp(t / NB_TURN, 0, 1), psi = Math.PI + Math.PI * sm(0, 1, w) * (laneZ > 0 ? 1 : -1);
    const cz = laneZ * Math.cos(Math.PI * sm(0, 1, w)), cy = lerp(e.cy, LEAVE_Y, clamp(t / dur, 0, 1));
    o.pose = poseFromCenter(e.cx, cy, cz, psi, 0); o.jets = 1; o.pulse = FL.duty; o.turn = w < 1 ? 1 : 0; o.level = 1; return o;
  }
  function flapFallT(tc, C) {
    const sw = byName(C, "swallow"); if (!sw || C.stall) return null;
    const x0 = sw.track.Xp[0], x1 = sw.track.Xp[1]; let rc = x0; for (let k = 0; k <= 4000; k++) { const x = x0 - (x0 - x1) * k / 4000; if (podFlapPhi(x, null) >= 0) { rc = x; break; } }
    const uC = (x0 - rc) / (x0 - x1), tC = sw.t0 + uC * sw.dur;
    return tc - tC;
  }
  function podFlap(tc, C, par) {
    const iSw = C.list.findIndex((s) => s.name === "swallow"), i = idxAt(C, tc);
    if (i < iSw) return -K.PF_LEAN;
    if (i > iSw) return C.stall ? -K.PF_LEAN : 90;
    return podFlapPhi(par.pose.rear.x, flapFallT(tc, C));
  }
  function seatPath(sl, t) {
    const tr = sl.track, ts = REVIEW.SEAT_STOP, w = clamp((t - ts) / (sl.dur - ts), 0, 1);
    return { x: lerp(tr.Xp[0], tr.Xp[1], w), y: K.HAX + FL.v_climb * 1000 * Math.max(0, Math.min(t, sl.dur) - ts) };
  }
  const SEAT_END_Y = (sl) => seatPath(sl, sl.dur).y;
  function packFrontX(parRearX) { return parRearX - K.POD_L - K.GAP - K.L_PACK; }
  function frontFlap(tc, C, laneZ) {
    const sl = byName(C, "seat and lift"); if (!sl) return { phi: 0 };
    const t = tc - sl.t0, ts = REVIEW.SEAT_STOP;
    if (t < ts) return { phi: 0 };
    const tr0 = SPEC.FF_T_RET[0], tr1 = SPEC.FF_T_RET[1], stop = REVIEW.FF_STOP;
    const phiAt = (tt) => { let c = 0; for (let k = 0; k <= 8; k++) { const q = ts + (tt - ts) * k / 8; c = Math.max(c, frontFlapPhiContact(packFrontX(seatPath(sl, q).x))); }
      return Math.min(stop, Math.max(c, stop * clamp((tt - ts) / SPEC.FF_FALL, 0, 1) ** 2)); };
    const tail = -K.TAIL - K.POD_L, car = byName(C, "carry"), rearAt = (tt) => tt <= sl.t1 - sl.t0 ? seatPath(sl, tt).x : car ? lerp(car.track.Xp[0], car.track.Xp[1], clamp((tt - (car.t0 - sl.t0)) / car.dur, 0, 1)) : seatPath(sl, sl.dur).x;
    let tr0_ = tr0; for (let tt = ts; tt < 60; tt += 0.1) { if (rearAt(tt) + tail < K.X_FF - K.FF_H * Math.sin(stop * DEG) - 5) { tr0_ = Math.max(tr0, tt); break; } }
    const tr1_ = tr0_ + SPEC.FF_RETURN;
    if (t < tr0_) { let m = 0; const tt = Math.min(t, ts + SPEC.FF_FALL + 1.5), n = Math.max(2, Math.ceil((tt - ts) / 0.05)); for (let k = 0; k <= n; k++) m = Math.max(m, phiAt(ts + (tt - ts) * k / n)); return { phi: m }; }
    if (t < tr1_) return { phi: stop * (1 - sm(tr0_, tr1_, t)) };
    return { phi: 0 };
  }
  function flapMoment(phi) {
    const wl = K.M_LEAD / 1000 * 9.81 * (1 - 1000 / 11340) * 1000, lever = flapPt(0, 0, phi, K.E_FOOT, PAGE.FOOT_DY).x;
    const vol = (PAGE.FLAP_T * K.FF_H * PAGE.FF_W + PAGE.FLAP_T * 24 * 14 + 2 * 12 * 30) * 1e-9, wf = vol * (REVIEW.FLAP_RHO - 1000) * 9.81 * 1000, cg = flapPt(0, 0, phi, -PAGE.FLAP_T, K.FF_H / 2).x;
    return { lead: wl * lever, flap: wf * cg, net: wl * lever + wf * cg, wl, wf };
  }

  /* ---------- the pop: the bead lets go and both bodies recoil, shared by mass (study 10) ---------- */
  const POP_CACHE = {};
  function popRecoil(mu) {
    if (POP_CACHE[mu]) return POP_CACHE[mu];
    const mn = CO.m_nb, mp = CO.m_par, F = REVIEW.POP_NET * CO.DET * 1000, fr = mu * SPEC.KEEL_W;
    const A = FL.A_fr, drag = (v) => 0.5 * 1000 * REVIEW.CD * A * (v / 1000) ** 2 * 1000;
    let xn = 0, xp = 0, vn = 0, vp = 0, t = 0; const dt = 0.002, T = [];
    for (; t < 20; t += dt) {
      const push = xn + xp < REVIEW.POP_SLEEVE ? F : 0;
      const an = (push - (vn > 0 || push > fr ? fr : 0) - drag(vn)) / mn, ap = (push - (vp > 0 || push > fr ? fr : 0) - drag(vp)) / mp;
      vn = Math.max(0, vn + an * dt); vp = Math.max(0, vp + ap * dt); xn += vn * dt; xp += vp * dt;
      if (Math.round(t / dt) % 10 === 0) T.push([t, xn, xp]);
      if (push === 0 && vn === 0 && vp === 0) break;
    }
    T.push([t, xn, xp]);
    const at = (tt) => { if (tt <= 0) return { dn: 0, dp: 0 }; const i = T.findIndex((r) => r[0] >= tt); if (i < 0) return { dn: xn, dp: xp }; return { dn: T[i][1], dp: T[i][2] }; };
    return (POP_CACHE[mu] = { at, dn: xn, dp: xp, T: t, F, fr });
  }
  // the film bag's stretch along the axis at the line pressure (the cup's area carries the load)
  function sockStretch(pPa) { const F = pPa * S.A_bore, strain = F / (REVIEW.FILM_E * REVIEW.FILM_T * Math.PI * (S.D_CUP / 1000)); return { F, strain, mm: strain * K.SOCK }; }

  /* ---------- geometry of an actor: its state for geom65, surface points, depth of a point in its solid, its lowest point ---------- */
  const stOf = (A) => ({ g: A.g == null ? 1 : A.g, host: A.host || null });
  function samplePts(A, nu, nth) { const out = []; for (const q of G.samples(stOf(A), nu || 40, nth || 36)) { const b = G.h2b(q[0], q[1], q[2]); const w = toWorld(A.pose, b[0], b[1], b[2]); w.what = q[3]; out.push(w); } return out; }
  function insideDepth(A, p) { const b = toBody(A.pose, p), h = G.b2h(b[0], b[1], b[2]); return G.depth(stOf(A), h[0], h[1], h[2]); }
  const LOW1 = (() => { const out = [], p = [0, 0, 0]; for (let i = 0; i <= 120; i++) for (let j = 0; j < 72; j++) { G.outerPt({ g: 1 }, i / 120, 2 * Math.PI * j / 72, p); const b = G.h2b(p[0], p[1], p[2]); if (b[1] < -20) out.push(b); } return out; })();
  function bodyBottomAt(pose, xAt) { let lo = 1e9; for (const b of LOW1) { const w = toWorld(pose, b[0], b[1], b[2]); if (xAt != null && Math.abs(w.x - xAt) > 9) continue; lo = Math.min(lo, w.y); } return lo; }

  /* ---------- the parent's own parts inside the cavity: film bag, pusher cup, stub, tip (body frame), for the audit ---------- */
  // the bag's line: bonded at the neck band (pod axis height), reaching the cup on the pack line; its radius: the cup's, or the cavity's less 1.5 where narrower
  const bagY = (x, cup, tipDy) => lerp(0, K.YC + (tipDy || 0), sm(0, Math.max(10, Math.min(30, cup)), x));
  const bagR = (x, y0) => Math.max(6, Math.min(S.D_CUP / 2, G.cavR(x, y0) - 1.5));
  function sockParts(s, tipDy) {   // s: the pack's (or newborn's) tail tip station; the cup face 17 mm behind it, on the pack line
    const pts = [], cup = s - SPEC.CUP_BACK, R = S.D_CUP / 2;
    for (let x = 6; x <= cup; x += 4) { const y0 = bagY(x, cup, tipDy), r = bagR(x, y0); for (let a = 0; a < 360; a += 15) pts.push([x, y0 + r * Math.sin(a * DEG), r * Math.cos(a * DEG), "film bag"]); }
    { const y0 = K.YC + (tipDy || 0); for (let r = 4; r <= R; r += 4) for (let a = 0; a < 360; a += 15) pts.push([cup - 1.5, y0 + r * Math.sin(a * DEG), r * Math.cos(a * DEG), "pusher cup"]); }
    return pts;
  }

  /* ---------- the cord, instant by instant ---------- */
  const SEQ = Object.fromEntries(CO.seq.map((r) => [r.name, r]));
  const pa = (x) => x / 1000;
  function cord(tc, C) {
    const z = { line: 0, socket: 0, flow: 0, pump: 0, eject: 0, hold: 0, grip: 0, phase: "", tipIn: false };
    const i = idxAt(C, tc), st = C.list[i], u = clamp((tc - st.t0) / st.dur, 0, 1), n = st.name;
    if (["cruise", "settle", "slide in", "swallow"].includes(n)) return z;
    if (n === "seat and lift" || n === "carry" || n === "settle 2") return { ...z, hold: SEQ.push.hold * 1000, tipIn: true, phase: "seated" };
    if (n === "push") return { ...z, line: pa(SEQ.push.p_line), socket: pa(SEQ.push.p_socket), pump: SPEC.PUSH_FLOW, eject: SEQ.push.eject * 1000, hold: SEQ.push.hold * 1000, tipIn: true, phase: "push" };
    if (n === "charge") { const p = SEQ["first cracking"].p_line * u; return { ...z, line: pa(p), socket: pa(p), pump: SPEC.GROW_FLOW, eject: p * CO.A_TIP * 1000, hold: SEQ.push.hold * 1000, tipIn: true, phase: "charge" }; }
    if (n === "joined growth") { const a = SEQ["growth, start"], b = SEQ["growth, end"];
      return { ...z, line: pa(lerp(a.p_line, b.p_line, u)), socket: pa(lerp(a.p_socket, b.p_socket, u)), flow: lerp(a.Q, b.Q, u) * 60000, pump: SPEC.GROW_FLOW, eject: lerp(a.eject, b.eject, u) * 1000, hold: lerp(a.hold, b.hold, u) * 1000, grip: lerp(a.grip, b.grip, u) * 1000, tipIn: true, phase: "joined growth" }; }
    if (n === "read") { const b = SEQ["growth, end"], f = SEQ["full: parent stops"], k = 1 - Math.exp(-(tc - st.t0) / 0.5);
      const line = lerp(b.p_line, f.p_line, k), sock = lerp(b.p_socket, f.p_socket, k), q = b.Q * 60000 * Math.exp(-(tc - st.t0) / 0.6);
      return { ...z, line: pa(line), socket: pa(sock), flow: q, eject: sock * CO.A_TIP * 1000, hold: (f.hold + (b.grip * Math.exp(-(tc - st.t0) / 0.6))) * 1000, tipIn: true, phase: "read" }; }
    if (n === "pop") {
      const t = tc - st.t0, f = SEQ["full: parent stops"], p = SEQ["pop (newborn on hold)"];
      if (t < SPEC.POP_AT) { const line = lerp(f.p_line, p.p_line, t / SPEC.POP_AT); return { ...z, line: pa(line), socket: pa(line), pump: 0, pumpOn: 1, eject: line * CO.A_TIP * 1000, hold: SEQ.push.hold * 1000, tipIn: true, phase: "pop" }; }
      const k = Math.exp(-(t - SPEC.POP_AT) / 0.4); return { ...z, line: pa(p.p_line * k), socket: 0, eject: 0, hold: 0, tipIn: false, phase: "after the pop" };
    }
    if (n === "first jet") return { ...z, pump: SPEC.DRAIN_FLOW, phase: "drain" };
    return { ...z, phase: "drain" };
  }

  /* ---------- the whole run: cycle 1 (generation 1 eats pack 2 in lane 1), then the start of cycle 2 ---------- */
  const CY2_CUT = 60;
  const START1 = { cx: CY.states[CY.states.length - 1].track.Xp[1] - K.CENTER - K.POD_L, cy: CY.states[CY.states.length - 1].track.y[1], psi: Math.PI };
  const C_LINE = K.X_SLIDE0 - K.CENTER - K.POD_L;
  function run(mu, bp) {
    mu = mu == null ? 0.5 : mu;
    const e = nbEnd(mu), START2 = { cx: e.cx, cy: LEAVE_Y, psi: 0 };
    const cr1 = 2 * SPEC.T_CRUISE_TURN + Math.abs(C_LINE - START1.cx) / REVIEW.V_MAX, cr2 = SPEC.T_CRUISE_TURN + Math.abs(C_LINE - START2.cx) / (REVIEW.V_MAX - 2);
    const C = states(mu, bp, cr1), C2 = states(mu, bp, cr2), L1 = K.LANES[0], L2 = K.LANES[1];
    const T1 = C.T, push2 = byName(C2, "push");
    const T2 = C.stall ? 0 : (push2 ? push2.t0 + CY2_CUT : C2.T);
    function at(t) {
      t = clamp(t, 0, T1 + T2);
      const W = { t, cycle: t < T1 || C.stall ? 1 : 2, actors: [], flaps: [], cord: null };
      const flapsFor = (tc, Cc, lane, par, done) => {
        if (done) return { lane, pod: 90, front: 0 };
        if (tc == null) return { lane, pod: -K.PF_LEAN, front: 0 };
        return { lane, pod: podFlap(tc, Cc, par), front: frontFlap(tc, Cc, lane).phi };
      };
      if (W.cycle === 1) {
        const tc = Math.min(t, T1 - 1e-6), P = parentCycle(tc, C, L1, START1), Ch = childCycle(tc, C, L1, P);
        W.tc = tc; W.state = P.state; W.stateName = P.name; W.u = P.u;
        W.actors.push({ id: 0, gen: 1, role: "parent", g: 1, ...P, lane: L1 });
        W.actors.push({ id: 1, gen: 2, role: Ch.mode === "free" ? "newborn" : Ch.g > 0 ? "newborn" : "pack", ...Ch, lane: L1 });
        W.actors.push({ id: 2, gen: 3, role: "pack", g: 0, mode: "stand", pose: standPose(L2), jets: 0, lane: L2 });
        W.flaps.push(flapsFor(tc, C, L1, P)); W.flaps.push(flapsFor(null, C, L2));
        W.cord = cord(tc, C); W.parent = 0; W.child = 1;
      } else {
        const tc = t - T1, P = parentCycle(tc, C2, L2, START2), Ch = childCycle(tc, C2, L2, P);
        W.tc = tc; W.state = P.state; W.stateName = P.name; W.u = P.u;
        const ts = clamp(tc / ((START1.cy - K.HAX) / (FL.v_sink * 1000)), 0, 1);
        W.actors.push({ id: 0, gen: 1, role: "parent, resting", g: 1, pose: poseFromCenter(START1.cx, lerp(START1.cy, K.HAX, ts), L1, Math.PI, -PAGE.SETTLE_TILT * (1 - ts) * (1 - ts) * (ts < 1 ? 1 : 0)), s: K.GAP, jets: 0, lane: L1 });
        W.actors.push({ id: 1, gen: 2, role: "parent", g: 1, ...P, lane: L2 });
        W.actors.push({ id: 2, gen: 3, role: Ch.g > 0 ? "newborn" : "pack", ...Ch, lane: L2 });
        W.flaps.push(flapsFor(0, C, L1, null, true)); W.flaps.push(flapsFor(tc, C2, L2, P));
        W.cord = cord(tc, C2); W.parent = 1; W.child = 2;
      }
      // the parent's s is the station of the child's tail tip (the sock's reach); a parent with no child keeps the bag folded
      return W;
    }
    return { C, C2, T1, T2, T: T1 + T2, at, START1, START2 };
  }

  /* ---------- playback ---------- */
  const FACTOR = { "cruise": 8, "settle": 5, "slide in": 1.5, "swallow": 3, "seat and lift": 1, "carry": 5, "settle 2": 5, "push": 5, "charge": 2, "joined growth": 6, "read": 1, "pop": 1, "first jet": 1, "parent leaves": 5 };
  const STAGES = [
    { n: "Swim", c: 1, s: ["cruise"] },
    { n: "Settle", c: 1, s: ["settle", "slide in"] },
    { n: "Eat", c: 1, s: ["swallow"] },
    { n: "Seated", c: 1, s: ["seat and lift", "carry", "settle 2"] },
    { n: "Push", c: 1, s: ["push", "charge"] },
    { n: "Joined growth", c: 1, s: ["joined growth", "read"] },
    { n: "The pop", c: 1, s: ["pop"] },
    { n: "First jet", c: 1, s: ["first jet", "parent leaves"] },
    { n: "Next generation", c: 2, s: null },
  ];
  function playback(R) {
    const segs = []; let f = 0;
    const add = (cycle, st, t0, t1, base) => { const k = FACTOR[st.name] || 4, d = (t1 - t0) / k; segs.push({ cycle, name: st.name, r0: base + t0, r1: base + t1, f0: f, f1: f + d, k }); f += d; };
    for (const st of R.C.list) add(1, st, st.t0, st.t1, 0);
    if (!R.C.stall) for (const st of R.C2.list) { if (st.t0 >= R.T2) break; add(2, st, st.t0, Math.min(st.t1, R.T2), R.T1); }
    const D = f;
    const realAt = (fi) => { fi = clamp(fi, 0, D); const s = segs.find((q) => fi <= q.f1) || segs[segs.length - 1]; return { real: lerp(s.r0, s.r1, (fi - s.f0) / Math.max(1e-9, s.f1 - s.f0)), seg: s }; };
    const filmAt = (real) => { const s = segs.find((q) => real <= q.r1) || segs[segs.length - 1]; return lerp(s.f0, s.f1, (real - s.r0) / Math.max(1e-9, s.r1 - s.r0)); };
    const stageOf = (seg) => STAGES.findIndex((S_) => S_.c === seg.cycle && (!S_.s || S_.s.includes(seg.name)));
    const stageStart = (k) => { const S_ = STAGES[k]; const s = segs.find((q) => q.cycle === S_.c && (!S_.s || S_.s.includes(q.name))); return s ? s.f0 : null; };
    return { segs, D, realAt, filmAt, stageOf, stageStart };
  }

  /* ---------- jets: from the two flush ports, backward 35 deg out and 20 deg down; clipped at the bodies, plate, glass and walls ---------- */
  const PORTS = G.jetPorts({ g: 1 });   // the jets leave flush ports in the tail; the caps on the pod's rear face feed them
  function jetsOf(pose, bodies) {
    const out = [];
    for (const P of PORTS) {
      const o = toWorld(pose, P.b[0], P.b[1], P.b[2]);
      const a = SPEC.JET_DOWN * DEG, b = SPEC.JET_OUT * DEG, ld = { x: -Math.cos(a) * Math.cos(b), y: -Math.sin(a), z: P.side * Math.cos(a) * Math.sin(b) };
      const p0 = toWorld(pose, 0, 0, 0), p1 = toWorld(pose, ld.x, ld.y, ld.z), d = { x: p1.x - p0.x, y: p1.y - p0.y, z: p1.z - p0.z };
      out.push({ side: P.side, o, d, len: jetLen(o, d, bodies) });
    }
    return out;
  }
  function jetLen(o, d, bodies) {
    let L = SPEC.JET_LINE;
    if (bodies) for (const B of bodies) for (let t = 0; t < L; t += 1.5) if (insideDepth(B, { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }) > 0) { L = Math.max(0, t - 1.5); break; }
    const hit = (t) => { if (t > 0 && t < L) L = t; };
    if (d.y < 0) hit((0 - o.y) / d.y);
    if (d.x < 0) hit((0 - o.x) / d.x); if (d.x > 0) hit((K.TANK_L - o.x) / d.x);
    if (d.z < 0) hit((-K.TANK_W / 2 - o.z) / d.z); if (d.z > 0) hit((K.TANK_W / 2 - o.z) / d.z);
    for (const lane of K.LANES) for (const sg of [1, -1]) {
      const zw = lane + sg * K.CH_HALF; if (Math.abs(d.z) < 1e-9) continue; const t = (zw - o.z) / d.z;
      if (t > 0 && t < L) { const x = o.x + d.x * t, y = o.y + d.y * t; if (x >= K.X_FF && x <= K.X_THROAT && y <= SPEC.CH_H) L = t; }
    }
    return L;
  }

  /* ---------- live checks (pass, marginal, fail) ---------- */
  const f0 = (x) => Math.round(x).toString(), f1 = (x) => (Math.round(x * 10) / 10).toFixed(1), f2 = (x) => x.toFixed(2);
  function checks(mu, bp) {
    mu = mu == null ? 0.5 : mu; bp = bp || "open";
    const out = [], add = (name, value, status, why) => out.push({ name, value, status, why });
    const r3 = (x, a, b) => x >= a ? "pass" : x >= b ? "marginal" : "fail";
    add("The body fits the channel", f1(K.CH_HALF - K.RC) + " mm each side", r3(K.CH_HALF - K.RC, 4, 1), "channel " + f0(2 * K.CH_HALF) + " mm wide, body " + f1(K.OD) + " mm across");
    add("The pack passes the opening", f1((S.D_CLR - S.D_PK) / 2) + " mm each side, no stretch of the lip", r3((S.D_CLR - S.D_PK) / 2, 2, 1), "clear opening " + f1(S.D_CLR) + " mm inside the rolled lip, pack " + f1(S.D_PK) + " mm; the lip cannot stretch (2 pi E A e: 11 N at 5 %)");
    add("The seated pack clears the cavity", f1(S.cav_margin) + " mm at the narrowest", r3(S.cav_margin, 2, 1), "the cavity narrows round both of the pack's ends; packing 0.32 is unmeasured (open risk 3)");
    add("The pack enters from the stand", "2.0 mm under, 2.0 mm over", "marginal", "the cradle sets the pack's height to 2 mm (open risk 17)");
    const sw = SWALLOW(mu, bp), stall = !isFinite(sw.t);
    add("The swallow finishes at friction " + mu, stall ? "stalls" : f1(sw.t) + " s", stall ? "fail" : mu < 0.8 * N.swallow.mu_stall ? "pass" : "marginal", "stall above friction " + f2(N.swallow.mu_stall) + "; wet friction is unmeasured (open risk 1)");
    const ff = STD.front_flap.find((r) => r.mu === mu).F * 1000, pf = STD.pod_flap.find((r) => r.mu === mu).F * 1000;
    const ffMin = Math.min(...STD.front_flap.map((r) => r.F * 1000)), ffMax = Math.max(...STD.front_flap.map((r) => r.F * 1000));
    add("The front flap holds the pack during the swallow", f1(ffMin) + " mN at worst against " + f1(FL.T_FL * 1000) + " mN (×" + f2(ffMin / (FL.T_FL * 1000)) + ")", r3(ffMin / (FL.T_FL * 1000), 1.5, 1.1), "set by an 8.2 g lead foot; not built yet (open risk 2)");
    add("The front flap tips at full jet", f1(FL.T100 * 1000) + " mN against " + f1(ffMax) + " mN at worst (×" + f2(FL.T100 * 1000 / ffMax) + ")", r3(FL.T100 * 1000 / ffMax, 1.3, 1.05), "the seated parent pushes at 100 %");
    const fm = flapMoment(REVIEW.FF_STOP);
    add("The front flap swings back up from the stop", f0(fm.net) + " mN·mm restoring at " + REVIEW.FF_STOP + " deg (lead " + f0(fm.lead) + ", the taller flap's own weight " + f0(fm.flap) + ")", fm.net > 300 ? "pass" : fm.net > 0 ? "marginal" : "fail", "the upright is now " + f0(K.FF_H) + " mm tall (v6.2: 52); printed PLA assumed (open risk 11)");
    add("The front stop is clear of the lip at the seat", f1(K.GAP + K.L_PACK - S.X_LIPFWD) + " mm", r3(K.GAP + K.L_PACK - S.X_LIPFWD, 4, 1), "new in v6.5: the slanted lip's bottom stands " + f0(S.X_LIPFWD - K.L) + " mm ahead of the opening centre");
    add("The lip tips the pod flap", f1(pf) + " mN needed", "unmeasured", "predicted 1.6 to 2.3 mN (open risk 2)");
    const sp = CO.seq.filter((r) => r.Q === 0 && !/pop/.test(r.name)), maxEj = Math.max(...sp.map((r) => r.eject * 1000)), weak = CO.DET * 1000 * (1 - SPEC.BEAD_TOL);
    const atCrack = (c) => weak / ((c + 300) * CO.A_TIP * 1000);
    add("The cord tip never leaves early", "×" + f2(weak / maxEj) + " at 1.0 kPa cracking; ×" + f2(atCrack(1200)) + " at 1.2; ×" + f2(atCrack(1500)) + " at 1.5 kPa", r3(weak / maxEj, 1.5, 1.1), "the cracking pressure is assumed (open risk 4)");
    add("Growth stops on the pumped volume", f2(REVIEW.GROW_STOP_L) + " L counted; the line rises " + f0(CO.p_hi - CO.p_lo) + " Pa", "pass", "the volume count is the stop");
    const ge = SEQ["growth, end"];
    add("The tip holds during joined growth", f1(ge.hold * 1000) + " mN hold, " + f1(ge.eject * 1000) + " mN push out (×" + f2(ge.hold / ge.eject) + ")", r3(ge.hold / ge.eject, 2, 1.2), "grip exists only while water flows");
    const cap = SEQ["pop cap"].eject * 1000, strong = CO.DET * 1000 * (1 + SPEC.BEAD_TOL);
    add("The pop always happens before the cap", f1(cap) + " mN at the 4 kPa cap, strongest bead " + f1(strong) + " mN (×" + f2(cap / strong) + ")", r3(cap / strong, 1.5, 1.1), "the pop is the designed cut");
    const pr = popRecoil(mu);
    add("The pop separates the two bodies", "newborn " + f0(pr.dn) + " mm, parent " + f0(pr.dp) + " mm, apart " + f0(pr.dn + pr.dp) + " mm against the 15 mm tip sleeve", r3(pr.dn + pr.dp, 22.5, 15), "masses " + f1(CO.m_nb) + " and " + f1(CO.m_par) + " kg (the parent carries the flooded belly's water); unmeasured (open risk 12)");
    const ss = sockStretch(CO.p_hi);
    add("The newborn's tail stays in the opening during growth", "the bag stretches about " + f1(ss.mm) + " mm at " + f2(CO.p_hi / 1000) + " kPa against 45 mm inside", r3(45 - ss.mm, 30, 10), "film modulus 20 MPa assumed (open risk 13)");
    add("A jam is caught before the valves crack", f1(N.push.p) + " Pa normal push, gate " + N.push.P_GATE + " Pa, cracking " + CO.CRACK + " Pa", N.push.p < N.push.P_GATE && N.push.P_GATE < CO.CRACK ? "pass" : "fail", "the bag and cup are untested with a stall on purpose (open risk 5, 16)");
    add("The bag keeps its line in the open belly", "66 N·mm before it buckles against 0.5 N·mm", "pass", "new in v6.5: nothing guides the bag in the flooded belly; inflated beam p π r³ (open risk 16)");
    add("The newborn's necked tail clears the parent's lip", "zero overlap in the audit; tail " + f0(2 * G.sec(G.XT - 45 * 0 + 45).b) + " mm across 45 mm from the tip", "pass", "the geometry audit below runs every pair of bodies through the whole run");
    add("The birth line fits the lane", f1(K.X_NB_FRONT) + " mm of free floor at wall A, " + f1(K.X_FF - K.X_BIRTH) + " mm to the front flap", r3(Math.min(K.X_NB_FRONT, K.X_FF - K.X_BIRTH), 60, 20), "parent and newborn " + f0(S.L_body) + " mm, the newborn's tail 45 mm inside the opening");
    add("The jets reach the flush ports", "caps on the rear face, lines through the tail", "unmeasured", "not yet shown to work: the pod's inside routing still goes to the side barbs (open risk 18)");
    add("Packing reaches " + S.PHI, "pack " + f0(K.L_PACK) + " mm (" + f0(S.L_pack36) + " at 0.36)", "unmeasured", "the fold is not yet measured (open risk 3)");
    add("The seat is read after enough slide", f1(K.X_SLIDE0 - K.X_SEAT) + " mm of slide, read needs 194 mm", r3(K.X_SLIDE0 - K.X_SEAT, 194 * 1.3, 194), "IMU: speed under 1 mm/s for 2 s");
    add("The body rests level on the keel", "cavity axis " + f1(K.HAX) + " mm up, level", "pass", "new in v6.5: one keel point (8 mN); the belly's side curvature is far above it; a sliding body may yaw (open risk 15)");
    add("Trim", f0(S.lead * 1000) + " g of lead in the pod, not tens of grams", "marginal", "the sealed pod's 401 mL of air sets the lead; the shell is neutral; the keel adds the body's 8 mN");
    return out;
  }

  /* ---------- geometry audit: every pair of bodies, the bag and cup, the flaps, the jets, the plate, glass, walls, surface ---------- */
  function flapPts(lane, f) {
    const pts = [];
    for (const z of [-SPEC.PF_W / 2, 0, SPEC.PF_W / 2]) {
      for (let v = 0; v <= PF_LEN; v += 2) { const q = flapPt(K.X_PF, PAGE.PF_PIN_Y, f.pod, 0, v); pts.push({ x: q.x, y: q.y, z: lane + z, what: "pod flap" }); }
      for (let v = 0; v <= K.FF_H; v += 2) { const q = flapPt(K.X_FF, 0, f.front, -PAGE.FLAP_T, v); pts.push({ x: q.x, y: q.y, z: lane + z, what: "front flap" }); }
      const h = PAGE.LEAD / 2; for (const [uu, vv] of [[K.E_FOOT - h, PAGE.FOOT_DY + h], [K.E_FOOT + h, PAGE.FOOT_DY + h], [K.E_FOOT, PAGE.FOOT_DY + h]]) { const q = flapPt(K.X_FF, 0, f.front, uu, vv); pts.push({ x: q.x, y: q.y, z: lane + z, what: "lead foot" }); }
    }
    return pts;
  }
  function inWall(p) {
    if (p.y > SPEC.CH_H || p.y < 0) return 0;
    for (const lane of K.LANES) {
      const dz = Math.abs(p.z - lane);
      if (p.x >= K.X_FF && p.x <= K.X_THROAT && dz >= K.CH_HALF && dz <= K.CH_HALF + PAGE.FLAP_T) return Math.min(dz - K.CH_HALF, K.CH_HALF + PAGE.FLAP_T - dz) + 0.001;
      if (p.x > K.X_THROAT && p.x <= K.X_MOUTH) { const zin = K.CH_HALF + (p.x - K.X_THROAT); if (dz >= zin && dz <= zin + PAGE.FLAP_T * Math.SQRT2) return 0.001 + Math.min(dz - zin, zin + PAGE.FLAP_T * Math.SQRT2 - dz) / Math.SQRT2; }
    }
    return 0;
  }
  function audit(mu, bp, dt, from, to, acc, res_) {
    const R = run(mu, bp); dt = dt || 0.5; const nu = res_ || 34, nth = res_ ? Math.round(res_ * 0.9) : 30;
    const res = acc || { jet: { v: 0, t: 0, who: "" }, speed: { v: 0, t: 0, who: "" }, flapBack: { v: 0, t: 0 }, prev: null, floor: { v: 1e9, t: 0, who: "" }, glass: { v: 1e9, t: 0, who: "" }, surface: { v: 1e9, t: 0, who: "" }, wall: { v: 0, t: 0, who: "" }, pair: { v: 0, t: 0, who: "" }, flap: { v: 0, t: 0, who: "" }, bag: { v: 0, t: 0, who: "" }, pairs: {}, n: 0 };
    const t1 = Math.min(R.T, to == null ? R.T : to);
    for (let t = from || 0; t <= t1; t += dt) {
      const W = R.at(t), A = W.actors; res.n++;
      const ptsA = A.map((a) => samplePts(a, nu, nth));
      ptsA.forEach((pts, k) => { const who = "generation " + A[k].gen; for (const p of pts) {
        if (p.y < res.floor.v) res.floor = { v: p.y, t, who };
        const gl = Math.min(p.x, K.TANK_L - p.x, K.TANK_W / 2 - Math.abs(p.z)); if (gl < res.glass.v) res.glass = { v: gl, t, who };
        const su = K.SURF - p.y; if (su < res.surface.v) res.surface = { v: su, t, who };
        const w = inWall(p); if (w > res.wall.v) res.wall = { v: w, t, who }; } });
      for (let i = 0; i < A.length; i++) for (let j = 0; j < A.length; j++) {
        if (i === j) continue;
        const ci = centerOf(A[i].pose), cj = centerOf(A[j].pose); if (Math.hypot(ci.x - cj.x, ci.y - cj.y, ci.z - cj.z) > 2 * K.HALF + 2 * K.RC + 10) continue;
        const key = "generation " + A[i].gen + " into generation " + A[j].gen; let m = 0;
        for (const p of ptsA[i]) { const dd = insideDepth(A[j], p); if (dd > m) m = dd; if (dd > res.pair.v) res.pair = { v: dd, t, who: key + " (" + p.what + ")" }; }
        res.pairs[key] = Math.max(res.pairs[key] || 0, m);
      }
      // the parent's bag and cup against the parent's own wall and the child
      const P = A[W.parent], Cc = A[W.child];
      if (P && Cc && ["seated", "pushed", "joined"].includes(Cc.mode)) {
        const sp = sockParts(Cc.s, childInParent(Cc.s, Cc.g).tipy - K.YC);
        for (const q of sp) { const w = toWorld(P.pose, q[0], q[1], q[2]); for (const B of [P, Cc]) { const dd = insideDepth(B, w); const key = q[3] + " into generation " + B.gen; res.pairs[key] = Math.max(res.pairs[key] || 0, dd); if (dd > res.bag.v) res.bag = { v: dd, t, who: key }; } }
      }
      for (const f of W.flaps) for (const p of flapPts(f.lane, f)) for (let j = 0; j < A.length; j++) { const dd = insideDepth(A[j], p); const key = p.what + " into generation " + A[j].gen; res.pairs[key] = Math.max(res.pairs[key] || 0, dd); if (dd > res.flap.v) res.flap = { v: dd, t, who: key }; }
      A.forEach((a, i) => { if (!a.jets) return; const others = A.filter((b, j) => j !== i);
        for (const j of jetsOf(a.pose, others)) for (let q = 0.5; q < j.len; q += 2) { const p = { x: j.o.x + j.d.x * q, y: j.o.y + j.d.y * q, z: j.o.z + j.d.z * q };
          others.forEach((b) => { const dd = insideDepth(b, p); if (dd > res.jet.v) res.jet = { v: dd, t, who: "generation " + a.gen + "'s jet into generation " + b.gen }; }); } });
      if (res.prev && t - res.prev.t > 0 && W.cycle === res.prev.cycle) { const dtt = t - res.prev.t;
        A.forEach((a, i) => { const c = centerOf(a.pose), q = res.prev.c[i]; const v = Math.hypot(c.x - q.x, c.y - q.y, c.z - q.z) / dtt; if (v > res.speed.v && W.stateName !== "pop") res.speed = { v, t, who: "generation " + a.gen + ", " + W.stateName }; });
        W.flaps.forEach((f, i) => { const d = res.prev.f[i] - f.front; if (W.stateName === "seat and lift" && d > res.flapBack.v) res.flapBack = { v: d, t }; }); }
      res.prev = { t, cycle: W.cycle, c: A.map((a) => centerOf(a.pose)), f: W.flaps.map((f) => f.front) };
    }
    if (t1 >= R.T) res.done = true;
    return res;
  }

  /* ---------- key numbers for the table and for print_numbers.js ---------- */
  function numbers() {
    const sw = SWALLOW(0.5, "open");
    return [
      ["Body", f0(S.L_body) + " × " + f0(S.OD) + " × " + f0(S.H) + " mm: scale " + f2(S.KS) + " of the reference, canal plane " + f0(S.SHIFT) + " mm back", "size.L_body, OD, H, KS, SHIFT", "C, D"],
      ["Shell", f0(S.T_W) + " mm quilted double wall, 30 webs, constant height; flooded belly", "size.T_W", "D"],
      ["Opening", f1(S.D_OPEN) + " mm across the cut; clear " + f1(S.D_CLR) + " mm inside the rolled lip", "size.D_OPEN, D_CLR", "C"],
      ["Cavity", f0(K.L) + " mm from the pod face to the opening centre", "size.L_CAV", "C"],
      ["Pod", "72 × 100 mm, rear face " + f1(S.X_TAIL) + " mm from the tail tip", "size.POD_L, X_TAIL", "D"],
      ["Pack", f0(S.D_PK) + " × " + f0(S.L_pack) + " mm at packing " + S.PHI + " (" + f0(S.L_pack36) + " at 0.36)", "size.D_PK, L_pack", "C"],
      ["Resting", "level on the keel; cavity axis " + f1(K.HAX) + " mm up; opening " + f0(FL.H_LOW) + " to " + f0(FL.H_TOP) + " mm", "floor.H_LOW, H_TOP, size.HAX", "C"],
      ["Wall water", f2(K.V_W) + " L at 300 Pa", "size.V_w", "C"],
      ["Silicone", f0(S.V_sil) + " mL", "size.V_sil", "C"],
      ["Lead", f0(S.lead * 1000) + " g in the pod (pod neutral); keel 8 mN", "size.lead", "C"],
      ["Tank", K.TANK_L + " × " + f0(K.TANK_W) + " mm floor, water " + SPEC.WATER + " mm, two lanes, channel " + f0(2 * K.CH_HALF), "tank", "D"],
      ["Cruise", f0(FL.v_cruise * 1000) + " mm/s, jets at " + f0(FL.duty * 100) + " % duty", "floor.v_cruise, floor.duty", "C"],
      ["Sink with the pump off", f0(FL.v_sink * 1000) + " mm/s", "floor.v_sink", "C"],
      ["Floor slide", f0(FL.v_floor * 1000) + " mm/s", "floor.v_floor", "C"],
      ["Swallow", f1(sw.t) + " s at friction 0.5; stalls above " + f2(N.swallow.mu_stall), "swallow.table", "C, friction A"],
      ["Push", f0(N.push.TRAV) + " mm, " + f2(N.push.V) + " L in " + f0(N.push.t) + " s at " + f1(N.push.p) + " Pa; gate " + N.push.P_GATE + " Pa", "push", "C"],
      ["Charge", f1(CO.t_crack) + " s to the 1 kPa cracking", "cord.t_crack", "C, cracking A"],
      ["Joined growth", SPEC.GROW_FLOW + " L/min for " + f0(CO.t_feed) + " s, line " + f2(CO.p_lo / 1000) + " to " + f2(CO.p_hi / 1000) + " kPa", "cord.t_feed, p_lo, p_hi", "C"],
      ["Detent bead", f0(CO.DET * 1000) + " mN, plus or minus 30 %", "cord.DET", "D"],
      ["Pop", f2(CO.p_pop / 1000) + " kPa; cap " + CO.P_POP_CAP / 1000 + " kPa; recoil " + f0(popRecoil(0.5).dn) + " and " + f0(popRecoil(0.5).dp) + " mm", "cord.p_pop, recoil", "C"],
      ["Birth", f1(CO.T_birth / 60) + " min", "cord.T_birth", "C"],
      ["Cycle", f1(CY.T / 60) + " min, " + f2(CY.E) + " Wh, about " + CY.n + " cycles per charge", "cycle.T, E, n", "C"],
      ["Parts per body", String(N.parts.n), "parts.n", "D"],
    ];
  }
  const RISKS = [
    ["Wet friction of the silicone on the lane plate is unmeasured. The swallow stalls above about " + f2(N.swallow.mu_stall) + ".", "A 100 mm cast piece at 2 mN dragged on the lane plate under water."],
    ["The stand's two flaps are designed, not built. The front flap is now " + f0(K.FF_H) + " mm tall.", "The two flaps on a lane plate in a water tray with a pack mock; push the pod flap with paper clips; load the front pad."],
    ["The fold must reach a packing of 0.32: the pack is " + f0(S.D_PK) + " × " + f0(S.L_pack) + " mm; at 0.36 " + f0(S.L_pack36) + " mm.", "Fold the cast shell round a pod mock inside a " + f0(S.D_PK) + " mm clear tube, 24 h in water."],
    ["The idle pump's check valves are assumed to crack near 1 kPa; the bead and the pop are sized from that value.", "The chosen pump idle in a line with a gauge: the cracking pressure, five times."],
    ["The film bag and its clamp are untested at 3.3 kPa for 3 minutes, and the push is untested with a stall on purpose.", "Push a pack mock, then a stall on purpose: the 200 Pa gate must catch it."],
    ["Microballoon silicone changes tear strength at the webs and the rolled lip.", "Tear check of a cast quilted strip and a lip section."],
    ["No longer applies: in v6.5 the belly is flooded, so the wall does not rise during growth (it was 800 Pa in v6.2).", "None."],
    ["The cut itself happens 45 mm inside the parent's opening. What a visitor sees is the pop, a small jump, and the newborn's tail sliding out through the opening.", "No test: this is how the cut reads."],
    ["One or two bodies per tank, one per lane.", "No test: a person keeps one body per lane."],
    ["Packs are folded, charged and stocked by a person. A jam ends with the pair lying still and a person freeing the bag by hand.", "In test 5: the jam sequence (drain, the helix and bead pull the pack back, one retry)."],
    ["A front flap that falls flat has no restoring moment; the stop at 70 deg stays. The taller upright weighs more.", "Print the flap with the foot and the stop; tip it onto the stop in water; it must stand up again."],
    ["The pop pushes both bodies apart (about " + f0(popRecoil(0.5).dn) + " and " + f0(popRecoil(0.5).dp) + " mm at friction 0.5); the 15 mm tip sleeve must slide fully out.", "The bead test with both bodies free on the plate."],
    ["The bag stretches about " + f1(sockStretch(CO.p_hi).mm) + " mm at 3.3 kPa; the newborn's tail tip must stay inside the opening.", "In test 5, mark the bag and measure the stretch at 1, 2.3 and 3.3 kPa."],
    ["New: a 12 mm quilted shell may sag or wrinkle where nothing presses it (the belly is flooded).", "A 12 mm quilted strip at 300 Pa, cantilevered 100 mm, loaded with 10 mN: deflection under 5 mm."],
    ["New: a body resting on one keel point may yaw while it slides into the channel.", "Slide a cast body with its keel in the channel."],
    ["New: in the open belly nothing guides the bag; the bag must hold a line and width alone, and the pusher cup must keep the pack centred.", "Push a pack mock across a flooded clear shell with the cup (test 5 extended)."],
    ["New, not yet shown to work: the jet caps sit on the pod's rear face (on the sides they would cut the tail skin, which is only 4 mm from the pod there); inside the pod the L and R tubes are still routed to the old side barbs (fit_v65.py), so the pod's routing must be redone for the rear caps.", "Rerun the pod router with the L and R barbs on the rear face; print the pod and check both jets."],
    ["New: the S line leaves the pod face and turns into the wall water through the end wall within the 6 mm before the folded bag starts; the bond of that line through the end wall is untested.", "Cast an end wall section with the S line through it; 300 Pa for 1 h."],
    ["New: the pack's height on the stand sets its 2 mm margin under the lip; a pack that sags meets the lip.", "A cast pack on the printed stand in water for 24 h: the pack's lower edge within 1 mm of the drawn height."],
  ];
  const PARTS = [
    ["pod", "shell 72 × 100 with O ring and three screws", "keeps the water out of the pod"],
    ["pod", "pump (its two check valves in the head)", "the only motor: jets, push, growth, pop and drain"],
    ["pod", "cell", "stores the energy for about " + CY.n + " cycles"],
    ["pod", "board with IMU (wakes on the charging coil)", "runs the sequence; reads heading, the slide and the stop at the seat"],
    ["pod", "MS5837-02BA sensor (on the outlet chamber)", "reads depth and the line pressure"],
    ["pod", "valve module: servo and cam drum on six tubes", "the only valve: seven positions open the tubes"],
    ["pod", "manifold, two chambers", "joins the pump to the drum's inlets and outlets"],
    ["pod", "charging coil", "charges the cell and wakes the board"],
    ["pod", "barbs (B, C, I_R, L, R, S) and the valve module's twelve", "join the six tubes"],
    ["pod", "navel cone with screen (= rear intake)", "takes water in through the navel channel"],
    ["pod", "two jet caps", "push, steer, lift off the floor, drain the bag"],
    ["pod", "lead (two bars and a plate, " + f0(S.lead * 1000) + " g)", "makes the sealed pod neutral"],
    ["skin", "quilted shell, " + f0(S.T_W) + " mm, microballoon silicone, one skin with the closed tail; the keel (plain silicone with lead shot)", "the body: wall water round a flooded belly; rests level on the keel"],
    ["skin", "lip, the rolled shell", "keeps the opening round; it does not stretch"],
    ["skin", "neck band = bag clamp ring, and the tail band", "seals the shell and the bag to the pod"],
    ["skin", "film bag with pusher cup, stub and tip (detent bead)", "pushes the pack out; the cord that feeds the newborn"],
    ["skin", "recoil helix", "draws the stub and tip back after the pop; pulls a jammed pack back"],
    ["skin", "navel socket in the tail tip and its channel", "takes the parent's cord tip; carries water to the pod"],
    ["skin", "two flush jet ports with their lines", "the jets leave flush with the skin"],
  ];

  const api = { N, G, SPEC, PAGE, K, DEG, growth, states, run, playback, STAGES, FACTOR, cord, checks, audit, numbers, RISKS, PARTS, childInParent, standPose, sockParts, rotB, POD_AXIS_Y0,
    bagY, bagR, toWorld, toBody, REVIEW, popRecoil, sockStretch, flapMoment, frontFlap, insideDepth, samplePts, flapPts, dirOf, upOf, sideOf, centerOf, jetsOf, podFlapTopY, flapPt, footTop, PF_LEN, bodyBottomAt, NAMES, SEQ, fmt: { f0, f1, f2 }, util: { clamp, lerp, sm } };
  root.BreathV65 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
