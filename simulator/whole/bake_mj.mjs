// Born, Not Made, Whole process: runs the physics of the bench once from start to end and records where every part is. Run: node bake_mj.mjs (needs npm i @mujoco/mujoco; MJ=path of mujoco.js)
import fs from "fs"; import { createRequire } from "module"; import { fileURLToPath, pathToFileURL } from "url"; import path from "path";
const D = path.dirname(fileURLToPath(import.meta.url)) + "/", require = createRequire(import.meta.url), W = require(D + "whole_core.js"), G = JSON.parse(fs.readFileSync(D + "whole_geom.json")); W.init(G, {}, JSON.parse(fs.readFileSync(D + "birth.json")), JSON.parse(fs.readFileSync(D + "birth_tail.json")));
const load = (await import(pathToFileURL(process.env.MJ || D + "vendor/mujoco.js"))).default, mj = await load(), { makeBench, PH, gelForce } = await import("./physics.mjs"), T = W.T;
const thin = (R) => {      // keep only the samples a straight line does not give within 0.03 mm and 0.002 rad
  const K = [0]; let a = 0; const ok = (a, b) => { for (let i = a + 1; i < b; i++) { const u = (R[i].t - R[a].t) / (R[b].t - R[a].t); for (let j = 0; j < 7; j++) if (Math.abs(R[a].d[j] + (R[b].d[j] - R[a].d[j]) * u - R[i].d[j]) > (j < 3 ? 3e-5 : 1e-3)) return false; } return true; };
  while (a < R.length - 1) { let s = 1; while (a + 2 * s < R.length && ok(a, a + 2 * s)) s *= 2; let b = Math.min(R.length - 1, a + s); while (b + 1 < R.length && b - a < 2 * s && ok(a, b + 1)) b++; K.push(b); a = b; } return K.map((i) => R[i]); };
const pack = (R) => ({ t: R.map((r) => +r.t.toFixed(2)), d: R.flatMap((r) => r.d.map((v, i) => +v.toFixed(i < 3 ? 5 : 4))) });
const out = { tracks: {}, stats: {} };
async function run(name, t0, t1, opt, map) {
  const B = await makeBench(mj, W, opt), R = {}, st = { tau: [0, 0, 0], tip_mm: 0, contacts: 0, pen_mm: 0 }; B.start(t0); if (opt.init) opt.init(B); for (const o of B.ids) R[o.p.id] = []; const w0 = Date.now(); let n = 0;
  while (B.t < t1) { for (let q = 0; q < 5; q++) { if (opt.force) opt.force(B); B.step(10); n += 10; } for (const o of B.ids) R[o.p.id].push({ t: B.t, d: B.pose(o) }); if (B.hang) (R.as_hang = R.as_hang || []).push({ t: B.t, d: B.poseBody(B.hang) });
    for (const k of ["A", "B"]) { B.torque(k).forEach((v, i) => st.tau[i] = Math.max(st.tau[i], Math.abs(v))); const s = W.armAt(W.ARMS[k], B.t - 0.02), w = W.toWorld(W.toLocal ? { ...W.dockAt({ x: 0, y: 0, z: 0, yaw: 0 }, k === "A" ? "back" : "front") } : null, W.fkArm(s.q, 0).tip), g = B.tip(k); st.tip_mm = Math.max(st.tip_mm, 1000 * Math.hypot(w[0] - g[0], w[1] - g[1])); }
    st.contacts = Math.max(st.contacts, B.data.ncon); const C = B.data.contact; if (C && C.get) for (let i = 0; i < B.data.ncon; i++) { const c = C.get(i); if (c && c.dist !== undefined) { if (-c.dist * 1000 > st.pen_mm) { st.pen_mm = -c.dist * 1000; st.pen_at = [+(B.t).toFixed(1), c.geom1, c.geom2]; } c.delete && c.delete(); } } if (C && C.delete) C.delete(); }
  st.rate = Math.round(n * PH.dt / ((Date.now() - w0) / 1000) * 10) / 10; out.stats[name] = st; console.log(name, JSON.stringify(st)); return { B, R };
}
const OLD = process.env.KEEP && fs.existsSync(process.env.KEEP) ? JSON.parse(fs.readFileSync(process.env.KEEP)) : null, only = process.env.ONLY; if (OLD) { Object.assign(out.tracks, OLD.tracks); Object.assign(out.stats, OLD.stats); }
if (!only || only === "bench") {
  const { B, R } = await run("circuit", 0, T.c1_se1 + 1, {});
  for (const o of B.ids) { const K = thin(R[o.p.id]), e = R[o.p.id][R[o.p.id].length - 1].d; out.tracks[o.p.id] = [{ f: "b0", ...pack(K) }]; if (o.p.goal) { const g = o.p.goal, d = [0, 1, 2].map((i) => +((e[i] - g[i]) * 1000).toFixed(2)), tilt = 2 * Math.asin(Math.min(1, Math.hypot(e[3], e[4]))) * 180 / Math.PI; out.stats[o.p.id] = { off_mm: d, tilt_deg: +tilt.toFixed(2) }; console.log(o.p.id.padEnd(7), "off target mm", d.join(" "), "tilt", tilt.toFixed(2)); } }
}
const toB = (d) => { const a = G.forms.parent.a, [x, y, z, qx, qy, qz, qw] = d; return [a - x, -y, z, -qy, qx, qw, -qz]; }, fromB = (d) => { const a = G.forms.parent.a, [x, y, z, qx, qy, qz, qw] = d; return [a - x, -y, z, -qy, qx, qw, -qz]; };      // the frame of tail B at the front port: turned half a turn
if (!only || only === "pod") {
  const { R } = await run("pod", T.c1_cure1 - 2, T.pod_up + 4, { pod: ["pod", "pod2"] });
  for (const [id, name, tin, tpr, bed] of [["pod", "bed", T.pod_in, T.pod_pressed, T.bedAt], ["pod2", "bed2", T.pod2_in, T.pod2_pressed, T.bedAt2]]) {
  const r = R[id], last = r[r.length - 1].d, shelf = toB(last); console.log(id, "on the platform at", last.map((v) => v.toFixed(4)).join(" "), "keys", thin(r).length); out.stats[id + "_shelf"] = shelf.map((v) => +v.toFixed(4));
  const b = await run(name, tin - 40, tpr + 3, { pod: [id], bed, init: (B) => { const d = fromB(shelf), q = B.ids[0].q; [d[0], d[1], d[2], d[6], d[3], d[4], d[5]].forEach((v, k) => B.data.qpos[q + k] = v); mj.mj_forward(B.model, B.data); }, force: (B) => gelForce(B, 0.090) });
  const r2 = b.R[id], e = r2[r2.length - 1].d, gl = [bed[0], 0, bed[2] + W.POD.size[2] / 2]; out.stats[id + "_bed"] = { off_mm: [0, 1, 2].map((k) => +((e[k] - gl[k]) * 1000).toFixed(2)) }; console.log(id, "in the bed, off target mm", out.stats[id + "_bed"].off_mm.join(" "));
  out.tracks[id] = [{ f: "b0", ...pack(thin(r)) }, { f: "tB", t: [+(T.pod_up + 4.1).toFixed(2)], d: shelf.map((v) => +v.toFixed(5)) }, { f: "b1", ...pack(thin(r2)) }]; }
}
if (!only || only === "asm") {
  for (const k of Object.keys(out.tracks)) if (/^lk_|^as_/.test(k)) { delete out.tracks[k]; delete out.stats[k]; }
  const { B, R } = await run("assembly", T.as0 - 2, T.as1 + 3, { asm: true }); for (const id in R) { const e = R[id][R[id].length - 1].d, p = R[id].find((r) => r.t > T.as1 - 8).d, tl = 2 * Math.asin(Math.min(1, Math.hypot(e[3], e[4]))) * 180 / Math.PI; out.tracks[id] = [{ f: "b0", ...pack(thin(R[id])) }]; out.stats[id] = { end_mm: e.slice(0, 3).map((v) => +(v * 1000).toFixed(2)), creep_mm: +(1000 * Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2])).toFixed(2), tilt_deg: +tl.toFixed(2) }; console.log(id, JSON.stringify(out.stats[id]), "keys", out.tracks[id][0].t.length); }
}
out.engine = "MuJoCo " + (mj.mj_versionString ? mj.mj_versionString() : "4.2.0") + " (WebAssembly)";
fs.writeFileSync(process.argv[2] || D + "bake.json", JSON.stringify(out)); console.log("bytes", fs.statSync(process.argv[2] || D + "bake.json").size);
