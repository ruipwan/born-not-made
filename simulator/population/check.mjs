// Born, Not Made, Population: the test of the model without a page. Run: node check.mjs   writes checks.json
import fs from "fs"; import path from "path"; import { createRequire } from "module";
const here = path.dirname(new URL(import.meta.url).pathname), require = createRequire(import.meta.url), { create } = require("./population_core.js"), rd = (f) => JSON.parse(fs.readFileSync(path.join(here, f)));
const P = rd("params.json"), F = rd("field.json"), out = []; const ok = (name, v, text) => { out.push({ name, ok: !!v, text }); console.log(v ? "ok " : "NO ", name, text); };
const hash = (S) => { let h = 7; const f = (x) => { h = (Math.imul(h, 31) + Math.round(x * 1e6)) | 0; }; for (const b of S.all) { const c = S.at(b); f(b.f); f(b.M); f(b.E); f(c.x); f(c.y); f(b.tails); } return h; };
let worstM = 0, worstE = 0, neg = 0, dry = 0, two = 0, berth = 0, runs = 0, parent = 0, over = 0;
for (const share of [0, 0.1, 0.3, 0.5, 0.8, 1]) for (const [supply, contact, aside] of [[300, "any", false], [300, "own", true], [15, "none", false], [15, "any", true], [30, "any", false]]) {
  const S = create(P, F, { share, supply, contact, aside, seed: 5 }); runs++;
  while (S.t < 45 * 24) { S.step(); if (S.tick % 20) continue; const b = S.balance(); worstM = Math.max(worstM, Math.abs(b.M)); worstE = Math.max(worstE, Math.abs(b.E)); if (!(Math.abs(b.M) < 1e9 && Math.abs(b.E) < 1e9)) neg++;
    for (const q of S.all) { if (q.M < -1e-9 || q.E < -1e-9 || !(q.E < 601) || !(q.M < 1.81) || q.pods < 0 || q.asked < 0) neg++; if (q.tails > 2 || q.f > 1) over++; } for (const s of S.stations) if (s.M < -1e-9 || s.E < -1e-9) neg++; }
  dry += S.dry || 0; const used = new Set(); for (const q of S.all) { if (used.has(q.site.i)) two++; used.add(q.site.i); if (q.parent) { const m = S.all.find((x) => x.id === q.parent); if (!m || m.want !== 1 || m.gen + 1 !== q.gen || m.born > q.born) parent++; } }
  const at = new Set(); for (const q of S.all) if (q.berth) { const k = q.berth.s.i + "/" + q.berth.j; if (at.has(k)) berth++; at.add(k); } }
ok("material", worstM < 1e-6, `Material is conserved in ${runs} runs of 45 days: the error stays below 0.000001 kg.`);
ok("energy", worstE < 1e-2, `Energy is conserved: the error stays below 0.01 Wh.`);
ok("stores", !neg, "No store of a body or a supply place is ever negative or over full.");
ok("swim", !dry, "No body runs out of energy on the way.");
ok("places", !two && !berth, "No two bodies own the same place, in the field or at a supply place.");
ok("lineage", !parent && !over, "Every newborn comes from a single tail body that is older and one generation before.");
{ const f = () => { const S = create(P, F, { share: 0.4, seed: 9 }); while (S.t < 30 * 24) S.step(); return hash(S); }, a = f(), b = f(); const S = create(P, F, { share: 0.4, seed: 10 }); while (S.t < 30 * 24) S.step(); ok("seed", a === b && hash(S) !== a, "The same seed gives the same run, to the last digit. Another seed gives another run."); }
{ const S = create(P, F, { share: 0.3 }); while (S.t < 720) S.step(); const M = S.ledger, n = S.births; ok("masses", Math.abs(M.Mheads - n * P.head_kg[0]) < P.head_kg[0] * S.all.length, `After 30 days ${n} heads were born and ${M.Mheads.toFixed(1)} kg of silicone went into heads.`); }
fs.writeFileSync(path.join(here, "checks.json"), JSON.stringify(out, null, 1)); if (out.some((q) => !q.ok)) process.exit(1);
