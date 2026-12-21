// Born, Not Made, Whole process: bake of the loose rigid parts with Rapier 3D (rigid body engine).
// Each release event of whole_core.js names a bake; here the part is let go a little above its seat and settles.
// Recorded: the displacement from the release pose (x, y, z and a quaternion) at 60 Hz, the peak overlap of any contact,
// the time to rest. The gel is a yield stress support: below the yield stress (25 Pa, quilt.json) the part does not move.
// Run: node bake.mjs OUT.json
import RAPIER from "@dimforge/rapier3d-compat";
import fs from "fs";
await RAPIER.init();
const G = 9.81, HZ = 60, SUB = 8, DUR = 2.0;
const cases = {
  sheet_drop: { size: [0.100, 0.070, 0.0013], mass: 0.002, drop: 0.004, ground: "tray", medium: "air", tilt: 0.02 },
  socket_drop: { size: [0.0106, 0.0076, 0.0022], mass: 0.0004, drop: 0.0025, ground: "tray", medium: "air", tilt: 0.05 },
  socket_seat: { size: [0.0106, 0.0076, 0.0022], mass: 0.0004, drop: 0.0008, ground: "pocket", pocket: [0.0108, 0.0078], medium: "air", off: [0.0005, -0.0004] },
  tile_seat: { size: [0.004, 0.008, 0.0015], mass: 0.0003, drop: 0.0008, ground: "pocket", pocket: [0.0042, 0.0082], medium: "air", off: [0.0004, 0.0006], tilt: 0.04 },
  cm5_drop: { size: [0.055, 0.040, 0.0047], mass: 0.015, drop: 0.003, ground: "pocket", pocket: [0.056, 0.041], medium: "air", off: [0.0004, -0.0003], tilt: 0.02 },
  motor_seat: { size: [0.042, 0.042, 0.040], mass: 0.28, drop: 0.002, ground: "pocket", pocket: [0.0426, 0.0426], medium: "air", off: [0.0005, 0.0002] },
  pod_bed: { size: [0.104, 0.074, 0.012], mass: 0.085, drop: 0.003, ground: "bed", medium: "gel", yield: 25 },
};
const out = {};
for (const [name, c] of Object.entries(cases)) {
  const world = new RAPIER.World({ x: 0, y: 0, z: -G }); world.timestep = 1 / (HZ * SUB); if ("lengthUnit" in world) world.lengthUnit = 0.001; else if (world.integrationParameters) world.integrationParameters.lengthUnit = 0.001;      // parts of millimeters: the contact tolerances scaled to the millimeter
  // supports: a flat ground (tray or bed top at z = 0) and, for a pocket, four walls 1.5 mm high around the seat
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 0.2, 0.005).setTranslation(0, 0, -0.005).setFriction(0.5).setRestitution(0.05));
  if (c.ground === "pocket") { const [px, py] = c.pocket, h = 0.0015, t = 0.0008;
    for (const [x, y, hx, hy] of [[px / 2 + t, 0, t, py / 2 + 2 * t], [-px / 2 - t, 0, t, py / 2 + 2 * t], [0, py / 2 + t, px / 2, t], [0, -py / 2 - t, px / 2, t]])
      world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, h / 2).setTranslation(x, y, h / 2).setFriction(0.3).setRestitution(0.02)); }
  const [sx, sy, sz] = c.size, off = c.off || [0, 0];
  const bd = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(off[0], off[1], sz / 2 + c.drop).setRotation(quatX(c.tilt || 0)).setCcdEnabled(true));
  const col = world.createCollider(RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setMass(c.mass).setFriction(0.4).setRestitution(0.05), bd);
  const p0 = { x: off[0], y: off[1], z: sz / 2 + c.drop };
  const d = []; let peak = 0, rest = null, n = 0; const vol = sx * sy * sz, area = sx * sy;
  for (let k = 0; k < HZ * DUR; k++) {
    for (let s = 0; s < SUB; s++) {
      bd.resetForces(true);
      if (c.medium === "gel") {          // buoyancy and the yield stress of the gel (Bingham: no flow below the yield stress)
        const Fb = 1000 * vol * G, W = c.mass * G, net = Fb - W, stress = Math.abs(net) / area;
        bd.addForce({ x: 0, y: 0, z: Fb }, true);
        const v = bd.linvel();
        if (stress < c.yield) { bd.setLinvel({ x: 0, y: 0, z: Math.min(0, v.z) * 0.0 }, true); bd.setAngvel({ x: 0, y: 0, z: 0 }, true); bd.addForce({ x: 0, y: 0, z: -net }, true); }
        else bd.addForce({ x: -v.x * 2, y: -v.y * 2, z: -v.z * 2 }, true);
      }
      world.step();
      world.contactPairsWith(col, (other) => world.contactPair(col, other, (m) => { for (let i = 0; i < m.numContacts(); i++) peak = Math.max(peak, -m.contactDist(i)); }));
    }
    const t = bd.translation(), r = bd.rotation();
    d.push(+(t.x - p0.x).toFixed(6), +(t.y - p0.y).toFixed(6), +(t.z - p0.z).toFixed(6), +r.x.toFixed(6), +r.y.toFixed(6), +r.z.toFixed(6), +r.w.toFixed(6)); n++;
    const v = bd.linvel(); if (rest === null && Math.hypot(v.x, v.y, v.z) < 1e-4 && k > 3) rest = k / HZ;
  }
  const fin = [d[7 * (n - 1)], d[7 * (n - 1) + 1], d[7 * (n - 1) + 2]];
  for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) d[7 * k + j] = +(d[7 * k + j] - fin[j]).toFixed(6);      // relative to the pose it comes to rest in, which is the seat the page places it on
  out[name] = { hz: HZ, n, d, peak_mm: +(Math.max(0, peak) * 1000).toFixed(3), rest_s: rest, final_mm: fin.map((v) => +(v * 1000).toFixed(2)), medium: c.medium, engine: "Rapier 3D " + RAPIER.version() };
  console.log(name, "peak overlap", out[name].peak_mm, "mm, rest at", rest, "s, final", out[name].final_mm.join(", "), "mm");
}
fs.writeFileSync(process.argv[2] || "bake.json", JSON.stringify(out));
function quatX(a) { return { x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }; }
