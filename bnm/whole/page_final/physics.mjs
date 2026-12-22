/* Born, Not Made, Whole process: rigid body physics of the bench in MuJoCo (Google DeepMind, WebAssembly build), the same file in Node (bake_mj.mjs) and in the browser (live.html).
   Everything has weight all the time. The arms are jointed bodies held by motors of limited torque; a part is held only by the pull of a vacuum cup (pressure times area) and by friction.
   Frame: the head of the first pair, x fore and aft, z up, z = 0 on the inner floor. Units m, kg, s, N. */
export const PH = { dt: 0.001, kp: [900, 1600, 900, 60], kv: [30, 45, 28, 3], tau: 4.0, bell: 400, cupN: 0.0015, cupW: 0.0075, vac: 60000 };
const f = (...v) => v.map((x) => (+x).toFixed(6)).join(" ");
function armXml(W, k) {      // yaw, shoulder, elbow, wrist kept level by the parallel links; the tool turns about its own axis; the cup hangs on a soft bellows
  const G = W.G, A = G.arm, m = Object.fromEntries(A.links.map((l) => [l.name, l.epoxy_g / 1000])), b = A.base_tail, sg = k === "A" ? 1 : -1, ax = G.forms.parent.a, L = A.tools.cup;
  return `<body name="${k}base" pos="${f(sg * (-ax + b[0]), 0, b[2])}" euler="0 0 ${sg > 0 ? 0 : 180}">
  <body name="${k}yaw"><joint name="${k}0" axis="0 0 1" armature="0.02"/><inertial pos="${f(A.SF, 0, A.SZ)}" mass="${f(m.B_Rot + 0.56)}" diaginertia="0.002 0.001 0.002"/>
   <body name="${k}up" pos="${f(A.SF, 0, A.SZ)}"><joint name="${k}1" axis="0 1 0" armature="0.03"/><inertial pos="${f(0, 0, A.L1 / 2)}" mass="${f(m.In_1 + m.Out_1)}" diaginertia="0.0003 0.0003 0.00005"/>
    <body name="${k}fore" pos="${f(0, 0, A.L1)}"><joint name="${k}2" axis="0 1 0" armature="0.02"/><inertial pos="${f(A.L2 / 2, 0, 0)}" mass="${f(m.In_2 + m.Out_2 + m.Join)}" diaginertia="0.00005 0.0003 0.0003"/>
     <body name="${k}head" pos="${f(A.L2, 0, 0)}"><joint name="${k}3" axis="0 1 0" armature="0.005"/><inertial pos="${f(A.STEM_F * 0.6, 0, 0)}" mass="${f(m.EE + 0.09)}" diaginertia="0.0001 0.0001 0.0001"/>
      <body name="${k}tool" pos="${f(A.STEM_F, 0, A.HEAD_BOT)}"><joint name="${k}4" axis="0 0 1" armature="0.0005"/><inertial pos="0 0 -0.02" mass="0.03" diaginertia="0.00001 0.00001 0.00001"/>
       <body name="${k}cup" pos="${f(0, 0, -L)}"><joint name="${k}5" type="slide" axis="0 0 1" range="-0.0005 0.0040" limited="true" stiffness="${PH.bell}" damping="1.6" armature="0.002"/>
        <geom name="${k}cupN" type="cylinder" size="${f(PH.cupN, 0.004)}" pos="0 0 0.004" mass="0.002" contype="2" conaffinity="4" friction="1.0 0.01 0.0005"/>
        <geom name="${k}cupW" type="cylinder" size="${f(PH.cupW, 0.003)}" pos="0 0 0.003" mass="0.003" contype="8" conaffinity="16" friction="1.0 0.01 0.0005"/></body></body></body></body></body></body></body>`;
}
const box = (s, p, o = "") => `<geom type="box" size="${f(s[0] / 2, s[1] / 2, s[2] / 2)}" pos="${f(...p)}" ${o}/>`;
function floorGrid(W, n = 81, hx = 0.20, hy = 0.19) {      // the inner floor of the head as a height field, from the form of the page
  const F = W.G.forms.parent, { nx, m, P } = F, H = []; let hi = 0; const row = (x) => { let i = 0; while (i < nx - 2 && P[(i + 1) * m * 3] < x) i++; const u = Math.min(1, Math.max(0, (x - P[i * m * 3]) / (P[(i + 1) * m * 3] - P[i * m * 3] || 1))); return [i, u]; };
  const zAt = (i, y) => { for (let j = 0; j < m - 1; j++) { const a = (i * m + j) * 3, c = a + 3; if (P[c + 1] < P[a + 1]) return 0.3; if (y <= P[c + 1]) return P[a + 2] + (P[c + 2] - P[a + 2]) * (y - P[a + 1]) / (P[c + 1] - P[a + 1] || 1); } return 0.3; };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const x = -hx + 2 * hx * c / (n - 1), y = Math.abs(-hy + 2 * hy * r / (n - 1)), [i, u] = row(x); const z = Math.min(0.16, zAt(i, y) * (1 - u) + zAt(i + 1, y) * u); H.push(z); hi = Math.max(hi, z); }
  return { n, hx, hy, H, hi, at: (x, y) => { const c = Math.round((x + hx) / (2 * hx) * (n - 1)), r = Math.round((y + hy) / (2 * hy) * (n - 1)); return H[r * n + c]; } };
}
export function benchXml(W, opt = {}) {
  const BN = W.BN, FL = floorGrid(W), parts = W.PARTS.filter((p) => p.phys === 1 && p.id !== "tray" && (opt.pod ? p.id === "pod" : p.id !== "pod")), [tx, ty] = BN.tray, dm = BN.dam, tz = BN.tz, B = [];
  const solid = 'contype="1" conaffinity="1"', tb = [];
  // the tray stands on six feet cut to the curve of the floor
  tb.push(box([tx, ty, 0.0025], [0, 0, -0.00125], 'mass="0.055" contype="1" conaffinity="3"')); for (const x of [-tx / 2 + 0.006, tx / 2 - 0.006]) for (const y of [-ty / 2 + 0.006, 0, ty / 2 - 0.006]) { const h = Math.max(0.0002, tz - 0.0025 - FL.at(x, y)); tb.push(`<geom type="capsule" size="0.0008" fromto="${f(x, y, -0.0015, x, y, -0.0025 - h + 0.0008)}" mass="0.0005" ${solid}/>`); }
  for (const [s, p] of [[[dm[0] + 2 * dm[3], dm[3], dm[2]], [0, dm[1] / 2 + dm[3] / 2, dm[2] / 2]], [[dm[0] + 2 * dm[3], dm[3], dm[2]], [0, -dm[1] / 2 - dm[3] / 2, dm[2] / 2]], [[dm[3], dm[1], dm[2]], [dm[0] / 2 + dm[3] / 2, 0, dm[2] / 2]], [[dm[3], dm[1], dm[2]], [-dm[0] / 2 - dm[3] / 2, 0, dm[2] / 2]]]) tb.push(box(s, p, 'mass="0.004" contype="1" conaffinity="3"'));
  if (opt.bed) B.push(`<body name="bed" pos="${f(W.T.bedAt[0], 0, W.T.bedAt[2] / 2 + 0.005)}">${box([0.142, 0.21, W.T.bedAt[2] - 0.010], [0, 0, 0], 'contype="1" conaffinity="1" friction="0.8 0.005 0.0001" solref="0.02 1"')}</body>`); else B.push(`<body name="tray" pos="0 0 ${f(tz + 0.0005)}"><freejoint/>${tb.join("")}</body>`);
  for (const p of parts) { const s = p.size, at = opt.pod ? [0, 0, tz + s[2] / 2] : p.at0; let g; const c4 = 'contype="5" conaffinity="3" friction="0.6 0.005 0.0001"';
    if (p.hollow) { const pl = BN.plate, w = BN.wall, mk = p.mass; g = box([s[0], s[1], pl], [0, 0, -s[2] / 2 + pl / 2], `mass="${mk * 0.5}" ${c4}`); const h = s[2] - pl, zc = s[2] / 2 - h / 2; for (const sg of [-1, 1]) g += box([w, s[1], h], [sg * (s[0] / 2 - w / 2), 0, zc], `mass="${mk * 0.12}" ${solid}`) + box([s[0] - 2 * w, w, h], [0, sg * (s[1] / 2 - w / 2), zc], `mass="${mk * 0.13}" ${solid}`); }
    else g = box(s, [0, 0, 0], `mass="${p.mass}" ${opt.pod ? 'contype="17" conaffinity="9" friction="0.8 0.005 0.0001"' : c4}`);
    B.push(`<body name="${p.id}" pos="${f(at[0], at[1], at[2] + 0.0006)}"><freejoint/>${g}</body>`); }
  const act = [], eq = []; for (const k of ["A", "B"]) { const K = PH.kp, V = PH.kv;
    eq.push(`<tendon name="${k}lev" tendon1="${k}lev" polycoef="0 1 0 0 0" solref="0.002 1"/>`);
    act.push(`<position name="${k}a0" joint="${k}0" kp="${K[0]}" kv="${V[0]}" forcerange="-${PH.tau} ${PH.tau}"/><position name="${k}a1" joint="${k}1" kp="${K[1]}" kv="${V[1]}" forcerange="-${PH.tau} ${PH.tau}"/><position name="${k}a2" tendon="${k}for" kp="${K[2]}" kv="${V[2]}" forcerange="-${PH.tau} ${PH.tau}"/><position name="${k}a4" joint="${k}4" kp="6" kv="0.15" forcerange="-0.3 0.3"/><adhesion name="${k}v" body="${k}cup" ctrlrange="0 20" gain="1"/>`); }
  const ten = ["A", "B"].map((k) => `<fixed name="${k}for"><joint joint="${k}1" coef="1"/><joint joint="${k}2" coef="1"/></fixed><fixed name="${k}lev"><joint joint="${k}1" coef="1"/><joint joint="${k}2" coef="1"/><joint joint="${k}3" coef="1"/></fixed>`).join("");
  const shelf = opt.pod ? `<body name="shelf" pos="${f(W.G.forms.parent.a - W.SHELF_IN, 0, BN.shelfZ - 0.0015)}"><joint name="shelf" type="slide" axis="1 0 0"/>${box([0.115, 0.09, 0.003], [0, 0, 0], 'mass="0.05" contype="1" conaffinity="1" friction="0.8 0.005 0.0001"')}</body>` : "";
  if (opt.pod) act.push('<position name="shelfa" joint="shelf" kp="800" kv="40"/>');
  return `<mujoco model="bench"><option timestep="${PH.dt}" gravity="0 0 -9.81" cone="elliptic" impratio="10" integrator="implicitfast" noslip_iterations="4" iterations="60"/>
<compiler angle="degree" autolimits="true"/><default><geom solref="0.004 1" solimp="0.95 0.99 0.0001" condim="4" friction="0.6 0.005 0.0001"/><joint damping="0"/></default>
<asset><hfield name="fl" nrow="${FL.n}" ncol="${FL.n}" size="${f(FL.hx, FL.hy, FL.hi, 0.02)}"/></asset>
<worldbody><geom name="floor" type="hfield" hfield="fl" contype="1" conaffinity="1"/>${armXml(W, "A")}${armXml(W, "B")}${B.join("\n")}${shelf}</worldbody>
<equality>${eq.join("")}</equality><tendon>${ten}</tendon><actuator>${act.join("")}</actuator></mujoco>`;
}
export async function makeBench(mj, W, opt = {}) {
  const FL = floorGrid(W), model = mj.MjModel.from_xml_string ? mj.MjModel.from_xml_string(benchXml(W, opt)) : mj.MjModel.loadFromXML(benchXml(W, opt)), hd = model.hfield_data; for (let i = 0; i < FL.H.length; i++) hd[i] = FL.H[i] / FL.hi;
  const data = new mj.MjData(model), OB = mj.mjtObj, idOf = (t, n) => mj.mj_name2id(model, (t.value ?? t), n), J = (n) => idOf(OB.mjOBJ_JOINT, n), AC = (n) => idOf(OB.mjOBJ_ACTUATOR, n), BD = (n) => idOf(OB.mjOBJ_BODY, n);
  const arms = {}; for (const k of ["A", "B"]) { arms[k] = { q: [0, 1, 2, 3, 4, 5].map((i) => model.jnt_qposadr[J(k + i)]), dof: [0, 1, 2, 3, 4, 5].map((i) => model.jnt_dofadr[J(k + i)]), a: [0, 1, 2, 4].map((i) => AC(k + "a" + i)), v: AC(k + "v"), cup: BD(k + "cup"), sg: k === "A" ? 1 : -1 }; }
  const ids = W.PARTS.filter((p) => p.phys === 1 && BD(p.id) > 0 && !(opt.pod && p.id === "tray")).map((p) => ({ p, b: BD(p.id), q: model.jnt_qposadr[model.body_jntadr[BD(p.id)]] })), sh = opt.pod ? AC("shelfa") : -1;
  const B = { model, data, arms, ids, t: 0, cut: { A: 0, B: 0 }, grav: true };
  B.command = (t) => { const c = data.ctrl; for (const k of ["A", "B"]) { const A = arms[k], s = W.armAt(W.ARMS[k], t); c[A.a[0]] = s.q[0]; c[A.a[1]] = s.q[1]; c[A.a[2]] = s.q[2]; c[A.a[3]] = -s.q[0];      // the tool turns against the yaw: a part keeps its direction
      const g = W.GRIPS.find((q) => q.arm === k && t >= q.t0 && t < q.t1); let F = 0; if (g && !B.cut[k]) { const p = W.PARTS.find((q) => q.id === g.part); F = PH.vac * Math.min(Math.PI * (g.wide ? PH.cupW : PH.cupN) ** 2, 0.8 * p.size[0] * p.size[1]); } c[A.v] = F; }
    if (sh >= 0) c[sh] = W.SHELF_IN * (1 - W.shelfAt(t)); };
  B.start = (t) => { B.t = t; mj.mj_resetData(model, data); for (const k of ["A", "B"]) { const A = arms[k], s = W.armAt(W.ARMS[k], t); const v = [s.q[0], s.q[1], s.q[2] - s.q[1], -s.q[2], -s.q[0], 0]; A.q.forEach((q, i) => data.qpos[q] = v[i]); } mj.mj_forward(model, data); };
  B.step = (n) => { for (let i = 0; i < n; i++) { if (i % 4 === 0) B.command(B.t); mj.mj_step(model, data); B.t += PH.dt; } };
  B.pose = (o) => { const q = data.qpos, a = o.q; return [q[a], q[a + 1], q[a + 2], q[a + 4], q[a + 5], q[a + 6], q[a + 3]]; };      // x y z, quaternion x y z w
  B.tip = (k) => { const x = data.xpos, i = 3 * arms[k].cup; return [x[i], x[i + 1], x[i + 2]]; };
  B.torque = (k) => arms[k].a.slice(0, 3).map((i) => data.actuator_force[i]);
  return B;
}

/* the pod in the gel of the pack: buoyancy of what is under the surface and the drag of a yield stress fluid */
export function gelForce(B, zGel) { const o = B.ids[0], s = o.p.size, d = B.pose(o), h = Math.min(1, Math.max(0, (zGel - (d[2] - s[2] / 2)) / s[2])), v = B.model.body_dofadr[o.b], x = B.data.qvel, F = B.data.xfrc_applied, i = 6 * o.b; const c = 12 * h; F[i] = -c * x[v]; F[i + 1] = -c * x[v + 1]; F[i + 2] = 1000 * 9.81 * s[0] * s[1] * s[2] * h - c * x[v + 2]; for (let k = 0; k < 3; k++) F[i + 3 + k] = -0.02 * h * x[v + 3 + k]; }
/* the links of the arm while the gel drains: each link is its convex hull, held by the gel as long as its weight in the gel stays under the yield stress, then it sinks */
export const EPOXY = 1150, YIELD = 25;
export async function makeLinks(mj, W, meshes) {
  const FL = floorGrid(W, 81, 0.20, 0.185), P = W.PARTS.filter((p) => p.phys === 2), A = [], B = [], [tx, ty] = W.BN.tray, tz = W.BN.tz;
  for (const p of P) { const v = meshes[p.mesh], b = W.G.arm.links.find((l) => l.name === p.mesh).bbox, c = [0, 1, 2].map((i) => (b[0][i] + b[1][i]) / 2), V = []; for (let i = 0; i < v.length; i += 3) { const q = [v[i] - c[0], v[i + 1] - c[1], v[i + 2] - c[2]]; V.push(...(p.lie ? [q[2], q[1], -q[0]] : q)); }
    A.push(`<mesh name="${p.mesh}" vertex="${V.map((x) => x.toFixed(5)).join(" ")}" maxhullvert="48" inertia="convex"/>`); B.push(`<body name="${p.id}" pos="${f(...p.at0)}"><freejoint/><geom type="mesh" mesh="${p.mesh}" mass="${p.mass}"/></body>`); }
  const xml = `<mujoco model="links"><option timestep="0.002" gravity="0 0 -9.81" integrator="implicitfast" cone="elliptic"/><default><geom solref="0.008 1" friction="0.4 0.005 0.0001"/></default><asset><hfield name="fl" nrow="${FL.n}" ncol="${FL.n}" size="${f(FL.hx, FL.hy, FL.hi, 0.02)}"/>${A.join("")}</asset><worldbody><geom name="floor" type="hfield" hfield="fl"/><geom type="box" size="${f(tx / 2, ty / 2, 0.00125)}" pos="${f(0, 0, tz - 0.00125)}"/>${B.join("")}</worldbody></mujoco>`;
  const model = mj.MjModel.from_xml_string(xml); for (let i = 0; i < FL.H.length; i++) model.hfield_data[i] = FL.H[i] / FL.hi; const data = new mj.MjData(model); mj.mj_forward(model, data);
  const ids = P.map((p) => { const b = mj.mj_name2id(model, mj.mjtObj.mjOBJ_BODY.value ?? mj.mjtObj.mjOBJ_BODY, p.id), l = W.G.arm.links.find((q) => q.name === p.mesh), g = model.body_geomadr[b], gp = Array.from(model.geom_pos.slice(3 * g, 3 * g + 3)), gq = Array.from(model.geom_quat.slice(4 * g, 4 * g + 4)); void gp; void gq; return { p, b, q: model.jnt_qposadr[model.body_jntadr[b]], v: model.body_dofadr[b], vol: p.mass / EPOXY, area: p.size[0] * p.size[1] * 0.35, h: p.size[2], held: true }; });
  const L = { model, data, ids, t: 0 };
  L.step = (n, zGel) => { const F = data.xfrc_applied, x = data.qvel; for (let k = 0; k < n; k++) { for (const o of ids) { const z = data.qpos[o.q + 2] - o.h / 2, w = Math.min(1, Math.max(0, (zGel - z) / o.h)), buoy = 1000 * 9.81 * o.vol * w, net = o.p.mass * 9.81 - buoy, i = 6 * o.b; o.held = w > 0.05 && net / (o.area * w) < YIELD * 6;      // a body sinks in a yield stress fluid when its weight over its plan is more than about 6 times the yield stress
        const c = 1.5 * w; for (let j = 0; j < 3; j++) { F[i + j] = (j === 2 ? buoy : 0) - c * x[o.v + j]; F[i + 3 + j] = -0.004 * w * x[o.v + 3 + j]; } if (o.held) { F[i + 2] += net; for (let j = 0; j < 6; j++) x[o.v + j] = 0; } }
      mj.mj_step(model, data); L.t += 0.002; } };
  L.pose = (o) => { const q = data.qpos, a = o.q; return [q[a], q[a + 1], q[a + 2], q[a + 4], q[a + 5], q[a + 6], q[a + 3]]; }; return L;
}
