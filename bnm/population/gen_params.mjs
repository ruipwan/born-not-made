// Born, Not Made, Population: reads the process times and masses out of the Whole process page (../whole) and writes params.json.
// Run: node gen_params.mjs
import fs from "fs"; import path from "path"; import { createRequire } from "module";
const here = path.dirname(new URL(import.meta.url).pathname), wh = path.join(here, "../whole"), require = createRequire(import.meta.url);
const W = require(path.join(wh, "whole_core.js")), rd = (f) => JSON.parse(fs.readFileSync(path.join(wh, f)));
const G = rd("whole_geom.json"); W.init(G, rd("bake.json"), rd("birth.json")); const T = W.T, H = 3600, r = (x, n = 3) => +x.toFixed(n);
const P = {
  // from the Whole process page
  gel_h: [r((T.gel1 - T.gel0) / H), "gel1 - gel0, whole_core.js"],
  print_h: [r((T.hp1 - T.hp0) / H), "hp1 - hp0, whole_core.js"],
  cure_h: [r((T.cure1 - T.cure0) / H), "cure1 - cure0, whole_core.js"],
  birth_h: [r((T.free - T.bi0) / H), "free - bi0, whole_core.js"],
  circuit_work_h: [r((T.c1_se1 + T.pod_up - T.c1_cure1) / H), "c1_se1, pod_up, whole_core.js"],
  circuit_cure_h: [r((T.c1_cure1 - T.c1_se1) / H), "c1_cure1 - c1_se1, whole_core.js"],
  arm_print_h: [r((T.lp1 - T.lp0) / H), "lp1 - lp0, whole_core.js"],
  arm_cure_h: [r((T.lc1 - T.lp1) / H), "lc1 - lp1, whole_core.js"],
  arm_build_h: [r((T.as1 - T.as0) / H), "as1 - as0, whole_core.js"],
  shell_print_h: [G.feed.tail_shell.total_h, "feed.tail_shell.total_h, two arms, whole_geom.json"],
  dock_h: [r((T.nd1 - T.nd0) / H), "nd1 - nd0, whole_core.js"],
  speed_mps: [0.002, "V, the swimming speed of the parent body, whole_core.js"],
  head_kg: [G.feed.head_kg, "feed.head_kg, whole_geom.json"],
  circuit_kg: [W.POD.mass, "mass of the pod, whole_core.js"],
  arm_kg: [r(W.ASM.mL * 1.15 / 1000), "asmPlan mL at 1.15 kg/L, whole_core.js"],
  shell_kg: [G.feed.tail_shell_kg, "feed.tail_shell_kg, whole_geom.json"],
  pouch_kg: [G.feed.pouch.kg_full, "feed.pouch.kg_full, whole_geom.json"],
  air_exit: [G.growth2.f0, "growth2.f0, whole_geom.json"],
  air_L: [G.air_total_L, "air_total_L, whole_geom.json"],
  alone_h: [r((T.park - T.free) / H), "park - free, whole_core.js (itself an assumed rate)"],
  size_exit: [G.growth2.s0, "growth2.s0, whole_geom.json"],
  // assumed here
  store_kg: [0.90, "assumed: 0.78 kg in the file is 0.05 kg short of half a tail shell"],
  store_Wh: [300, "assumed"], arm_W: [30, "assumed, one working arm"], idle_W: [2, "assumed, one body at rest"], swim_W: [5, "assumed"], reserve_Wh: [30, "assumed"], first_Wh: [30, "assumed, first charge of a new tail"],
  charge_W: [250, "assumed, one tail"], feed_kgph: [1, "assumed, one body"],
  lap_h: [0.6, "assumed, one lap of the parent body beside the newborn"], contact_h: [0.2, 0.4, 1.5, 3, 4.5, "assumed, hours after birth of the contacts with an adult, the first two in the lap"],
  reach_m: [8, "assumed, how far a newborn goes for a touch"],
  visit_h: [2, "assumed, time between two visits of one body"], visit_m: [6, "assumed, how far a visit goes"], bond_gain: [0.35, "assumed, growth of a bond in one well guessed contact"], bond_h: [72, "assumed, time in which a bond without contact falls to 37 percent"],
  jitter: [0.1, "assumed, spread of every work time"],
};
fs.writeFileSync(path.join(here, "params.json"), JSON.stringify(P, null, 1)); console.log(P);
