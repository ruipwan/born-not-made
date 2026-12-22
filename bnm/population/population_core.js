/* Born, Not Made, Population: the model (browser and Node). Agents on places in a shallow field. Time in hours, meters, kg, Wh.
   Contact carries information only (population_learn.js): the parent body swims one lap with the newborn, later any adult teaches, and bodies with free arms visit others. Nothing is told to anybody without a touch.
   A newborn fills with the own small pump.
   Every process time and mass comes from params.json, which gen_params.mjs reads out of the Whole process page. */
(function (root) {
"use strict";
const DT = 0.1, L_ = typeof module !== "undefined" && module.exports ? require("./population_learn.js") : root.LEARN;
function rng(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* o: share (0 to 1, share of double tail bodies), supply (kg of material a day in the whole field; energy comes with it, wh_per_kg), contact "any" | "own" (who teaches after the lap), aside (parts of tails cure beside the body), seed, founders
   learn: false switches off models and visits. pass: how a newborn gets the start of the own model: "distill" (lessons in the 5 contacts), "alone" (own touch only), "copy" (all weights of the parent body), "hard" (control: lessons with only the most likely level). prefer: how much a known partner is preferred. past: touches with other bodies that a founder has behind at the start */
function create(PAR, FIELD, o) {
  const p = {}; for (const k in PAR) p[k] = PAR[k][0]; const V = p.speed_mps * 3600;
  o = Object.assign({ share: 0.3, supply: 300, wh_per_kg: 400, contact: "any", aside: false, seed: 1, founders: 10, learn: true, pass: "distill", prefer: 3, past: 300 }, o);
  const R = rng(o.seed * 7919 + 17), S = { t: 0, o, p, all: [], tails: [], births: 0, contacts: 0, lessons: 0, hist: [], events: [], links: [], met: { e: new Float64Array(10), b: new Float64Array(10), n: new Float64Array(10) } }, RL = L_.rng(o.seed * 104729 + 5), byId = S.byId = new Map();
  const sites = FIELD.sites.map((q, i) => ({ i, x: q[0], y: q[1], yaw: q[2], by: 0 }));
  const flow = () => o.supply / 24 / FIELD.stations.length, cap = () => Math.max(2, o.supply / FIELD.stations.length);      // one day of supply fits in a place
  const st = FIELD.stations.map((q, i) => ({ i, x: q[0], y: q[1], M: cap(), E: cap() * o.wh_per_kg, berths: new Array(FIELD.berths).fill(0) }));
  const L = S.ledger = { Min: 0, Ein: 0, M0: 0, E0: 0, Mheads: 0, Mcirc: 0, Mtails: 0, Eused: 0 };
  S.sites = sites; S.stations = st; let nid = 1;
  const jit = () => p.jitter ? 1 + p.jitter * (2 * R() - 1) : 1, jm = 1 + p.jitter;
  const capM = (b) => b.tails * p.store_kg, capE = (b) => b.tails * p.store_Wh;
  const at = (b) => { if (!b.mv) return b; const m = b.mv, u = Math.min(1, Math.max(0, (S.t - m.t0) / (m.t1 - m.t0 || 1))); return { x: m.x0 + (m.x1 - m.x0) * u, y: m.y0 + (m.y1 - m.y0) * u }; };
  S.at = at;
  function go(b, x, y, why, ref) { const c = at(b), d = Math.hypot(x - c.x, y - c.y); b.mv = { x0: c.x, y0: c.y, x1: x, y1: y, t0: S.t, t1: S.t + Math.max(1e-6, d / V), why, ref: ref || null }; b.home = false; }
  const freeSite = (c) => { let best = null, bd = 1e9; for (const s of sites) if (!s.by) { const d = Math.hypot(s.x - c.x, s.y - c.y); if (d < bd) { bd = d; best = s; } } return best; };
  function add(q) { const b = Object.assign({ id: nid++, gen: 0, parent: 0, born: S.t, kind: "body", want: 0, tails: 0, coming: 0, f: 1, E: 0, M: 0, home: true, mv: null, job: null, berth: null, pods: 0, asked: 0, ready: 0, arm: false, making: [], kids: 0, own: [], state: "", mix: R(), nc: 0, bond: new Map(), look2: 0, emp: 0, log: [] }, q); S.all.push(b); byId.set(b.id, b); if (o.learn) mindOf(b); return b; }

  /* ---- the model in every robot, and what a contact does to both sides */
  function mindOf(b) { const pa = byId.get(b.parent), nw = !!pa; b.temper = pa ? Math.min(1, Math.max(0, pa.temper + 0.3 * (RL() - 0.5))) : RL(); b.next = S.t + RL() * p.visit_h;
    b.mind = L_.mind(nw && o.pass !== "copy" ? L_.SMALL : L_.BIG, RL);
    if (!nw) for (let i = 0; i < o.past; i++) { const n = RL(); L_.keep(b.mind, { x: L_.feel(n, RL(), RL(), b.mix, L_.noise(RL), new Float64Array(L_.IN)), k: L_.level(n), o: b.id }, RL); L_.rehearse(b.mind, RL); } if (nw && o.pass === "copy") b.mind.net = L_.copy(pa.mind.net); b.emp = b.emp0 = L_.empathy(b.mind.net, b.mix); }
  const need = S.need = (b) => b.kind === "newborn" ? Math.min(1, (1 - b.f) / (1 - p.air_exit)) : b.tails ? 1 - b.E / capE(b) : 0;      // a newborn lacks air, an adult lacks energy
  const bondOf = S.bondOf = (b, id) => { const q = b.bond.get(id); return q ? q.v * Math.exp(-(S.t - q.t) / p.bond_h) : 0; };
  /* both feel, both guess, then each tells the own need, and both learn one step. Returns the guess of g about b */
  function contact(b, g, teach) { const n = [need(b), need(g)], q = [b, g], y = [0, 0]; S.contacts++; const met = S.met;
    const x = [0, 1].map((i) => { const other = q[1 - i]; return L_.feel(n[1 - i], other.mix, other.temper, q[i].mix, L_.noise(RL), new Float64Array(L_.IN)); });
    for (let i = 0; i < 2; i++) { y[i] = L_.guess(q[i].mind.net, x[i]); const w = q[i].bond.get(q[1 - i].id), k = Math.min(9, w ? w.n : 0); met.e[k] += (y[i] - n[1 - i]) ** 2; met.b[k] += (0.5 - n[1 - i]) ** 2; met.n[k]++; }
    if (teach && (o.pass === "distill" || o.pass === "hard")) { for (const it of L_.lesson(g.mind, RL, o.pass === "hard")) { it.by = g.id; L_.keep(b.mind, it, RL); } S.lessons++; }
    for (let i = 0; i < 2; i++) { L_.keep(q[i].mind, { x: x[i], k: L_.level(n[1 - i]), o: q[i].id }, RL); L_.rehearse(q[i].mind, RL); q[i].mind.n++; }
    const fit = 1 - Math.min(1, Math.abs(y[0] - n[1]) + Math.abs(y[1] - n[0])); for (let i = 0; i < 2; i++) { const v = bondOf(q[i], q[1 - i].id), e = q[i].bond.get(q[1 - i].id); q[i].bond.set(q[1 - i].id, { v: v + p.bond_gain * fit * (1 - v), t: S.t, n: (e ? e.n : 0) + 1 }); }
    for (const w of q) if (w.kind === "newborn" || w.mind.n % 6 === 0) w.emp = L_.empathy(w.mind.net, w.mix);
    S.links.push({ t: S.t, a: b.id, b: g.id, teach: !!teach, ya: y[0], nb: n[1], yb: y[1], na: n[0] });      /* ya: what a guessed of b; nb: what b then told */ if (S.links.length > 400) S.links.splice(0, 200); return y[1]; }
  /* a body with free arms swims to a near body, touches, and swims back. Known partners are more likely */
  const rest = (b) => { let h = 1e9, e = 0; if (b.job) { const s = b.job.steps, i = b.job.i; if (s[i][2] || s[i][3] || s[i][0] === "lap") return null; h = s[i][1] - b.job.u; e = h * p.idle_W; for (let k = i + 1; k < s.length; k++) e += s[k][1] * (s[k][2] * p.arm_W + p.swim_W); if (b.job.k === "shell") e += p.first_Wh; } return { h, e }; };
  function visit(b) { if (!o.learn || b.next > S.t || !b.home || b.mv) return; const w = rest(b); b.next = S.t + p.visit_h * (0.7 + 0.6 * RL()); if (!w) { b.next = S.t + 0.5; return; }
    const C = []; let sum = 0; for (const q of S.all) { if (q === b || !q.home || q.kind !== "body") continue; const d = hyp(q.site, b.site); if (d > p.visit_m) continue; const T = 2 * d / V + 4 * DT; if (T > w.h || b.E < w.e + T * p.swim_W + p.reserve_Wh) continue; const k = Math.exp(-d / 2) * (1 + o.prefer * bondOf(b, q.id)); C.push([q, sum += k]); }
    if (!C.length) return; const r = RL() * sum, q = C.find((c) => c[1] >= r)[0], a = q.site.yaw + Math.PI / 2, g = Math.cos(a) * (b.site.x - q.site.x) + Math.sin(a) * (b.site.y - q.site.y) >= 0 ? 1 : -1; go(b, q.site.x + g * 0.42 * Math.cos(a), q.site.y + g * 0.42 * Math.sin(a), "visit", q); if (!b.job) b.state = "visits body " + q.id; }
  // founders: full stores, circuits at hand, each at another point of its work
  { const c = { x: 0, y: 0 }, nD = Math.round(o.share * o.founders); for (let i = 0; i < o.founders; i++) { const s = freeSite(c), D = i < nD; const b = add({ x: s.x, y: s.y, site: s, want: D ? 2 : 1, tails: D ? 2 : 1 }); s.by = b.id; b.M = capM(b); b.E = capE(b); b.pods = 1; b.hold = R() * 24; L.Mcirc += p.circuit_kg; L.M0 += p.circuit_kg; } }
  for (const b of S.all) { L.M0 += b.M; L.E0 += b.E; } for (const s of st) { L.M0 += s.M; L.E0 += s.E; }

  /* ---- jobs: steps of [name, hours, working arms, kg, what is embodied] */
  const JOB = {
    head: () => [["gel", p.gel_h, 0, 0], ["print", p.print_h * jit(), 1, p.head_kg, "Mheads"], ["cure", p.cure_h, 0, 0], ["birth", p.birth_h, 1, 0], ["lap", p.lap_h, 0, 0], ["drain", p.gel_h, 0, 0]],
    circuit: () => { const c = [["circuit", p.circuit_work_h * jit(), 2, p.circuit_kg, "Mcirc"]]; if (!o.aside) c.push(["seal", p.circuit_cure_h, 0, 0]); return c; },
    arm: () => { const c = [["gel", p.gel_h, 0, 0], ["arm print", p.arm_print_h * jit(), 2, p.arm_kg, "Mtails"]]; if (!o.aside) c.push(["arm cure", p.arm_cure_h, 0, 0]); c.push(["drain", p.gel_h, 0, 0], ["arm build", p.arm_build_h, 2, 0]); return c; },
    shell: () => { const c = [["gel", p.gel_h, 0, 0], ["tail print", p.shell_print_h * jit(), 2, p.shell_kg, "Mtails"]]; if (!o.aside) c.push(["tail cure", p.cure_h, 0, 0]); c.push(["drain", p.gel_h, 0, 0]); return c; } };
  const j0 = p.jitter; p.jitter = 0; const NEED = {}; for (const k in JOB) { const s = JOB[k](); let M = 0, E = p.reserve_Wh + (k === "shell" ? p.first_Wh : 0); for (const q of s) { M += q[3]; E += q[1] * (q[4] ? jm : 1) * (q[2] * p.arm_W + (q[0] === "lap" ? p.swim_W : p.idle_W)); } NEED[k] = { M, E }; }
  p.jitter = j0; S.NEED = NEED;

  function start(b, k) { b.job = { k, steps: JOB[k](), i: 0, u: 0 }; }
  function supply(b, need) {      // the nearest supply place with a free side
    let best = null, bd = 1e9; const c = at(b); for (const s of st) { const j = s.berths.indexOf(0); if (j < 0) continue; const d0 = Math.hypot(s.x - c.x, s.y - c.y), d = d0 + (s.M < 0.2 ? 6 : 0); if ((d0 / V + 2 * DT) * p.swim_W > b.E) continue; /* only as far as the battery reaches */ if (d < bd) { bd = d; best = [s, j]; } }
    if (!best) { b.state = "waits for a free side at a supply place"; if (!b.home) home(b); return; }
    const [s, j] = best, a = (j + 0.5) / s.berths.length * 2 * Math.PI, r = FIELD.berth_r + 0.0; s.berths[j] = b.id; b.berth = { s, j, need, yaw: a }; go(b, s.x + r * Math.cos(a), s.y + r * Math.sin(a), "supply", s); b.state = "swims to a supply place"; }
  function home(b) { go(b, b.site.x, b.site.y, "home"); b.state = "swims back to the own place"; }
  const has = (b, k) => b.M >= NEED[k].M - 1e-9 && b.E >= NEED[k].E - (b.home ? p.reserve_Wh / 2 : 0);
  const open = (b) => { let n = 0; for (const q of b.own) if (q.kind === "newborn" || (q.kind === "head" && q.tails + q.coming < q.want)) n++; return n; };      // own newborns and grown heads still without a tail

  function decide(b) {
    if (b.hold > S.t) { b.state = "rests"; return; }
    if (b.want === 1) {
      if (b.look > S.t) return; if (open(b) >= (o.crowd || 2)) { b.look = S.t + 0.5; b.state = "waits: own newborns still have no tail"; if (!b.home) home(b); return; }
      if (!has(b, "head")) return supply(b, NEED.head);
      if (!b.pods) { let best = null, bd = 1e9; const c = at(b); for (const q of S.all) if (q.want === 2 && q.tails === 2 && q.home && q.pods > q.asked) { const d = hyp(q.site, c); if (d < bd) { bd = d; best = q; } } if (best) { best.asked++; const a = best.site.yaw + Math.PI / 2, g = Math.cos(a) * (c.x - best.site.x) + Math.sin(a) * (c.y - best.site.y) > 0 ? 1 : -1; go(b, best.site.x + g * 0.5 * Math.cos(a), best.site.y + g * 0.5 * Math.sin(a), "circuit", best); b.state = "swims to a double tail body for a circuit"; } else { b.state = "waits for a circuit"; if (!b.home) home(b); } return; }
      if (!b.home) return home(b);
      start(b, "head"); return;
    }
    // double tail body: two circuits in stock first, then tails, one arm and one shell each
    const loose = S.tails.reduce((n, t) => n + (t.maker === b.id && !t.to ? 1 : 0), 0);
    const k = b.pods < 2 ? "circuit" : loose >= 1 || b.making.length >= 4 ? null : b.arm ? "shell" : "arm";
    if (!k) { b.state = "waits: a finished tail has no head yet"; if (!b.home) home(b); else if (b.M < capM(b) * 0.5 || b.E < capE(b) * 0.5) supply(b, { M: capM(b), E: capE(b) }); return; }
    if (!has(b, k)) return supply(b, { M: Math.max(NEED[k].M, 0), E: NEED[k].E });
    if (!b.home) return home(b);
    start(b, k);
  }
  function endStep(b, name) {
    if (name === "birth") { const s = freeSite(b.site); if (!s) { b.job.i--; b.job.u = 0; b.job.stuck = true; return; } b.pods--; b.kids++; S.births++;
      const n = add({ kind: "newborn", gen: b.gen + 1, parent: b.id, x: b.site.x + 0.9 * Math.cos(b.site.yaw), y: b.site.y + 0.9 * Math.sin(b.site.yaw), site: s, f: p.air_exit, tails: 0, mix: Math.min(1, Math.max(0, b.mix + 0.3 * (R() - 0.5))) }); b.own.push(n); s.by = n.id; n.state = "just born"; S.events.push([S.t, "birth", n.id, b.id]); n.home = false; n.lap = S.t + p.lap_h; b.home = false; b.lap = n.lap; b.with = n.id; }
    if (name === "lap") { b.home = true; const e = Math.min(b.E, p.lap_h * (p.swim_W - p.idle_W)); b.E -= e; L.Eused += e; }
  }
  function endJob(b, k) { if (k === "circuit") { if (o.aside) b.making.push({ k, t: S.t + p.circuit_cure_h }); else b.pods++; } if (k === "arm") b.arm = true;
    if (k === "shell") { b.arm = false; b.E -= p.first_Wh; if (o.aside) b.making.push({ k, t: S.t + p.arm_cure_h }); else newTail(b); } }
  function newTail(b) { S.tails.push({ id: nid++, maker: b.id, x: b.site.x, y: b.site.y, yaw: b.site.yaw, E: p.first_Wh, to: null, mv: null, t: S.t }); }

  /* ---- a finished tail goes to a grown head: first to one that has a tail and needs a second, then to the nearest */
  function match() { if (!S.tails.some((t) => !t.to)) return; const open = S.all.filter((h) => h.kind === "head" && h.home && h.tails + h.coming < h.want); if (!open.length) return;
    for (const t of S.tails) { if (t.to) continue; let best = null, bd = 1e9; for (const h of open) if (h.tails + h.coming < h.want) { const d = hyp(h.site, t) - (h.tails + h.coming ? 100 : 0); if (d < bd) { bd = d; best = h; } } if (best) { best.coming++; t.to = best; t.side = best.tails + best.coming; const d = hyp(best.site, t); t.mv = { x0: t.x, y0: t.y, x1: best.site.x, y1: best.site.y, t0: S.t, t1: S.t + d / V }; t.dock = t.mv.t1 + p.dock_h; } } }

  /* a newborn: the own pump fills the body. 5 contacts with an adult: 2 in the lap beside the parent body, then 3 with near adults, or with the parent body only */
  const AT = PAR.contact_h.slice(0, -1);
  function meet(b, g) { const e0 = b.emp; b.nc++; b.lastTouch = S.t; if (o.learn) contact(b, g, true); b.log.push({ t: S.t, by: g.id, e0, e1: b.emp, teacher: g.emp }); }
  function newborn(b) {
    b.f = Math.min(1, b.f + (1 - p.air_exit) / p.alone_h * DT);
    if (b.touch) { if (S.t < b.touch.t - 1e-9) return; const g = byId.get(b.touch.by); b.touch = null; meet(b, g); }
    if (b.f >= 1) { if (!b.home && !(b.mv && b.mv.why === "home")) return home(b); if (b.home) { b.kind = "head"; if (o.learn) { b.emp = L_.empathy(b.mind.net, b.mix); b.grownE = b.emp; b.mind.net = widenIf(b); } let D = 0, n = 0; for (const q of S.all) if (q.want) { n++; if (q.want === 2) D++; } b.want = D < o.share * (n + 1) - 1e-9 ? 2 : 1; b.state = "full grown, waits for a tail"; } return; }
    if (b.mv) return;
    if (o.learn) L_.rehearse(b.mind, RL);
    const due = b.nc < AT.length && S.t > b.born + AT[b.nc] - 1e-6;
    if (b.lap > S.t) { b.state = "swims a lap beside the parent body"; if (due) meet(b, byId.get(b.parent)); return; }
    if (b.nc >= AT.length) { if (!b.home) home(b); b.state = "fills with the own small pump"; return; }
    b.state = "rests near the parent body and fills with the own small pump"; if (!due) return;
    let best = null, bd = 1e9, bk = 1e9; const c = at(b); for (const q of S.all) { if (o.contact === "own" ? q.id !== b.parent : q.kind !== "body") continue; if (!q.home || q.ready > S.t) continue; const d = hyp(q.site, c); if (d > p.reach_m) continue; const k = d + (b.log.some((l) => l.by === q.id) ? 4 : 0); /* another adult rather than the same one again */ if (k < bk) { bk = k; bd = d; best = q; } }
    if (!best) return;
    best.ready = S.t + Math.max(0, bd - 0.45) / V + 2 * DT; const a = best.site.yaw + Math.PI / 2, g = (Math.cos(a) * (c.x - best.site.x) + Math.sin(a) * (c.y - best.site.y)) >= 0 ? 1 : -1; b.state = "swims to an adult"; go(b, best.site.x + g * 0.42 * Math.cos(a), best.site.y + g * 0.42 * Math.sin(a), "touch", best);
  }
  const widenIf = (b) => b.mind.net.H < L_.BIG ? L_.widen(b.mind.net, L_.BIG, RL) : b.mind.net;

  S.tick = 0;
  S.step = function () { S.tick++; S.t = S.tick * DT; const f = flow() * DT, cM = cap(), cE = cM * o.wh_per_kg;
    for (const s of st) { const m = Math.max(0, Math.min(f, cM - s.M)), e = Math.max(0, Math.min(f * o.wh_per_kg, cE - s.E)); s.M += m; s.E += e; L.Min += m; L.Ein += e; s.n = 0; }
    for (const b of S.all) if (b.berth && !b.mv) b.berth.s.n++;
    const n0 = S.all.length;
    for (let i = 0; i < n0; i++) { const b = S.all[i];
      if (b.mv && b.mv.t1 <= S.t) { const m = b.mv; b.x = m.x1; b.y = m.y1; b.mv = null; if (m.why === "home") b.home = true; else if (m.why === "circuit") { m.ref.pods--; m.ref.asked--; b.pods++; } else if (m.why === "touch") { b.touch = { t: S.t + DT, by: m.ref.id }; b.state = "touches body " + m.ref.id; } else if (m.why === "visit") { if (m.ref.home) contact(b, m.ref, false); home(b); if (b.job) b.state = b.job.steps[b.job.i][0]; continue; } }
      if (b.kind === "newborn") { newborn(b); continue; }
      if (b.kind === "head") { if (b.tails > 0 && b.tails >= b.want) b.kind = "body"; else { b.state = b.tails ? "waits for the second tail" : "full grown, waits for a tail"; continue; } }
      if (b.making.length) b.making = b.making.filter((m) => { if (m.t > S.t) return true; if (m.k === "circuit") b.pods++; else newTail(b); return false; });
      if (b.mv) { const e = Math.min(b.E, p.swim_W * DT); b.E -= e; L.Eused += e; if (b.E <= 0) S.dry = (S.dry || 0) + 1; if (b.job) { const q = b.job.steps[b.job.i]; b.job.u = Math.min(q[1] - 1e-6, b.job.u + DT); } /* silicone cures also on the way */ continue; }
      if (b.berth) { const s = b.berth.s, nd = b.berth.need, share = Math.max(1, s.n), m = Math.max(0, Math.min(p.feed_kgph * DT, capM(b) - b.M, s.M / share)), e = Math.max(0, Math.min(p.charge_W * b.tails * DT, capE(b) - b.E, s.E / share)); b.M += m; s.M -= m; b.E += e; s.E -= e; b.state = "takes in material and energy";
        const ok = b.M >= nd.M - 1e-9 && b.E >= nd.E - 1e-9; if (ok && ((m < 0.02 && e < 5) || (b.M >= capM(b) - 1e-6 && b.E >= capE(b) - 1e-6))) { s.berths[b.berth.j] = 0; b.berth = null; decide(b); } continue; }
      if (b.job) { const q = b.job.steps[b.job.i]; b.state = q[0]; const h = Math.min(DT, q[1] - b.job.u), w = q[2] * p.arm_W + p.idle_W, e = Math.min(b.E, w * h), m = Math.min(b.M, q[3] * h / q[1]); b.E -= e; L.Eused += e; b.M -= m; if (q[4]) L[q[4]] += m; b.job.u += h;
        if (b.job.u >= q[1] - 1e-9) { b.job.i++; b.job.u = 0; b.job.stuck = false; endStep(b, q[0]); if (b.job.i >= b.job.steps.length) { const k = b.job.k; b.job = null; endJob(b, k); } } visit(b); continue; }
      if (b.E > p.reserve_Wh) { const e = Math.min(b.E - p.reserve_Wh, p.idle_W * DT); b.E -= e; L.Eused += e; }
      decide(b); if (!b.job && !b.berth) visit(b); }
    match();
    for (let i = S.tails.length - 1; i >= 0; i--) { const t = S.tails[i]; if (!t.to) continue; if (t.mv && S.t < t.mv.t1) { const e = Math.min(t.E, p.swim_W * DT); t.E -= e; L.Eused += e; } if (t.dock <= S.t) { const h = t.to; h.coming--; h.tails++; h.E += t.E; S.tails.splice(i, 1); if (h.tails >= h.want) { h.kind = "body"; h.full = S.t; S.events.push([S.t, "body", h.id, 0]); } } }
    if (S.tick % 60 === 0) S.hist.push(S.count());
  };
  S.count = function () { const c = { d: S.t / 24, single: 0, double: 0, newborn: 0, head: 0, tails: S.tails.length, births: S.births }; for (const b of S.all) if (b.kind === "newborn") c.newborn++; else if (b.kind === "head") c.head++; else if (b.want === 2) c.double++; else c.single++; c.bodies = c.single + c.double; return c; };
  S.balance = function () { let M = 0, E = 0; for (const b of S.all) { M += b.M; E += b.E; } for (const s of st) { M += s.M; E += s.E; } for (const t of S.tails) E += t.E; for (const b of S.all) for (const m of b.making) if (m.k === "shell") E += p.first_Wh; return { M: L.M0 + L.Min - M - L.Mheads - L.Mtails - L.Mcirc, E: L.E0 + L.Ein - E - L.Eused }; };
  S.hist.push(S.count()); return S;
}
const API = { create, DT }; if (typeof module !== "undefined" && module.exports) module.exports = API; else root.POP = API;
})(typeof window !== "undefined" ? window : globalThis);
