"""Born, Not Made, Whole process page: geometry and numbers for simulator/whole/.

Reads the bowl study (bnm/bowl/bowl.py, bowl_design.json), the Quilted page data (simulator/doublewall/quilt.json, arm.json)
and the source file (bnm/research/whole_process_sources.md, numbers copied by hand below, each with its tag).
Writes whole_geom.json (and copies arm.json and quilt_tex.png) into the folder given as the first argument.

Frame of a bowl: x fore and aft, origin at the middle on the inner floor, y port, z up, meters (as bowl_design.json).
Run: python3 gen_geom.py OUTDIR      (about 20 s)
"""
import json, math, sys, os, base64, shutil
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'bowl')) if os.path.isdir(os.path.join(HERE, '..', 'bowl')) else sys.path.insert(0, os.path.join(HERE, 'bowl'))
import bowl as BW      # noqa: E402  (bowl.py of the bowl study: Bowl, RING, float_state, the DexArm convention)

OUT = sys.argv[1] if len(sys.argv) > 1 else HERE
REPO = '/home/claude/born-not-made/simulator/doublewall/'
Q = BW.Q
BD = json.load(open(os.path.join(os.path.dirname(BW.__file__), 'bowl_design.json')))
r4 = lambda a: np.round(np.asarray(a, float), 4).tolist()

# ------------------------------------------------------------------ bowls: the parent form and the newborn variants (bowl_design.json, variation.examples)
def bowl_of(ex=None):
    if ex is None: return BW.Bowl(Lp=0.431, B=0.172, crown=0.012, name='parent')      # the artist's request (20 Dec): longer and calmer; the study allows 351 to 431 mm
    return BW.Bowl(Lp=ex['Lp_mm'] / 1000, B=ex['belly_inner_halfwidth_mm'] / 1000, xb=ex['plan_shift_mm'] / 1000, crown=ex['crown_mm'] / 1000, name=ex['name'])

EX = {e['name']: e for e in BD['variation']['examples']}
FORMS = [('parent', None), ('Watcher', EX['Watcher']), ('Listener', EX['Listener']), ('Feeler', EX['Feeler']), ('Sun seeker', EX['Sun seeker'])]
NX, NS = 57, 0          # stations along x
def grid(b):
    """inner face as a grid: NX stations x M points of the half section (floor center to roof center); per point the zone it belongs to"""
    xs = np.linspace(-b.xt, b.xt, NX)
    secs = [b.section(float(np.clip(x, -b.a, b.a)), n_low=12) for x in xs]
    M = 44
    P = np.zeros((NX, M, 3)); Z = np.zeros((NX, M), int)
    for i, (x, s) in enumerate(zip(xs, secs)):
        L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(s, axis=0).T))]); t = np.linspace(0, L[-1], M)
        y = np.interp(t, L, s[:, 0]); z = np.interp(t, L, s[:, 1])
        xc = np.where(np.abs(x) > b.a, np.sign(x) * np.minimum(np.abs(x), b.xport(z)), x)          # under the hood: the port plane
        P[i, :, 0] = np.where(np.abs(x) > b.a, xc, x); P[i, :, 1] = y; P[i, :, 2] = z
        dport = (b.xport(z) - np.abs(P[i, :, 0])) / math.hypot(1, b.k)
        floor = (z < b.hs) & (y <= 0.097); bilge = (z < 0.14) & ~floor & (z < b.hs + 0.035); hoop = (z >= b.hs) & (dport < 0.04) & ~bilge
        flank = ~floor & ~bilge & ~hoop & (z < 0.27)
        Z[i] = np.select([y < 0.02 & (z < b.hs), floor, bilge, hoop, flank], [0, 1, 2, 3, 4], 5) if False else np.select([(y < 0.02) & (z < b.hs), floor, bilge, hoop, flank], [0, 1, 2, 3, 4], 5)
    return xs, P, Z

forms = {}
for name, ex in FORMS:
    b = bowl_of(ex); xs, P, Z = grid(b)
    m = b.mass(); fs = b.float_state(m['total'] if ex is None else ex['mass_kg'])
    forms[name] = dict(Lp=b.Lp, a=b.a, xt=b.xt, B=b.B, xb=b.xb, crown=b.crown, hs=b.hs, k=b.k, run=b.run,
                       nx=NX, m=P.shape[1], P=r4(P.reshape(-1)), Z=Z.reshape(-1).tolist(),
                       area_m2=round(m['area'], 4), shell_kg=round(m['shell'], 3), mass_kg=round(ex['mass_kg'] if ex else m['total'], 3),
                       draft_mm=round(fs['draft'] * 1000, 1), z_water_mm=round(fs['z_water'] * 1000, 1), trim_deg=round(fs['trim_deg'], 2), sill_freeboard_mm=round(fs['sill_freeboard'] * 1000, 1),
                       draft_bowl_design_mm=(ex['draft_mm'] if ex else BD['growth']['float_full']['draft'] * 1000),
                       sensors=(ex['sensors'] if ex else []), features=(ex['features'] if ex else []), pack_mm=(ex['pack_mm'] if ex else BD['fold']['pack_mm']))
    print(name, 'area', m['area'], 'draft', fs['draft'], 'bd', forms[name]['draft_bowl_design_mm'])

# ------------------------------------------------------------------ the tail: the mesh of the Quilted page, its face cut on the leaning plane (bowl_design: tail_face)
t = Q['hull']['tail']; V = np.array(t['v'], float).reshape(-1, 3); T = np.array(t['t'], int).reshape(-1, 3)
XD = 0.032; K = 0.25; HS = 0.105
plane = XD - K * np.maximum(V[:, 2] - HS, 0)                       # x of the leaning face at the height of each vertex (upright below the sill)
cut = V[:, 0] > plane; V[cut, 0] = plane[cut]
V[:, 0] -= XD                                                      # tail frame: docking plane at x = 0, the tail lies at x < 0, faces +x
area_tail = float(np.sum(np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)) / 2)
SC = 2e-5; qv = np.round(V / SC).astype(np.int16)
tail = dict(n=len(V), scale=SC, v=base64.b64encode(qv.tobytes()).decode(), t=base64.b64encode(T.astype(np.uint16).tobytes()).decode(),
            cut_vertices=int(cut.sum()), area_m2=round(area_tail, 4))
# tail profile for the collision test: per 6 mm station, bottom, top and half width
xs_t = np.arange(V[:, 0].min(), 0.0001, 0.006); prof = []
for x in xs_t:
    m = np.abs(V[:, 0] - x) < 0.004
    if m.sum() < 3: continue
    prof.append([round(float(x), 4), round(float(V[m, 2].min()), 4), round(float(V[m, 2].max()), 4), round(float(np.abs(V[m, 1]).max()), 4)])
tail['prof'] = prof
tail['length'] = round(float(-V[:, 0].min()), 4)
# the tail: masses (quilt.json masses) and what the cut leaves behind the face
tail['mass_kg'] = 8.27; tail['buoyancy_kg'] = 6.7
tail['face_top_setback_mm'] = BD['tail_face']['top_setback_mm']
tail['magnets'] = [[round(XD - XD - K * max(mg['c'][2] - HS, 0), 4), mg['c'][1], mg['c'][2]] for mg in Q['magnets']]
print('tail verts', len(V), 'cut', int(cut.sum()), 'area', area_tail)

# ------------------------------------------------------------------ the arm (Quilted page convention, quilt.json arm; joint ranges as pentest.py)
arm = dict(Q['arm']); arm['base_tail'] = [round(Q['base'][0] - XD, 4), 0.0, Q['base'][2]]
arm['ranges_deg'] = dict(yaw=[-110, 110], J1=[0, 110], J2=[0, 85]); arm['payload_N'] = 4.905
# printed links of a DexArm class arm, from the link meshes of arm.json: surface area, a 2.5 mm printed wall (ASSUMED), epoxy 1.15 g/mL (ASSUMED)
A = json.load(open(REPO + 'arm.json'))
links = []
for n, p in A['parts'].items():
    P_ = np.frombuffer(base64.b64decode(p['p']), dtype=np.float32).reshape(-1, 3).astype(float); I_ = np.frombuffer(base64.b64decode(p['i']), dtype=np.uint32).reshape(-1, 3)
    tri = P_[I_]; ar = float(np.sum(np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)) / 2)
    vol = abs(float(np.sum(np.einsum('ij,ij->i', tri[:, 0], np.cross(tri[:, 1], tri[:, 2]))) / 6))
    shell_mL = min(vol, ar * 0.0025) * 1e6
    links.append(dict(name=n, area_cm2=round(ar * 1e4, 1), envelope_mL=round(vol * 1e6, 1), epoxy_mL=round(shell_mL, 1), epoxy_g=round(shell_mL * 1.15, 1),
                      bbox=[r4(P_.min(0)), r4(P_.max(0))]))
arm['links'] = links
epoxy_total = sum(l['epoxy_mL'] for l in links)

# ------------------------------------------------------------------ the feed (sources: C1 and C2 of whole_process_sources.md)
mu = dict(DS30=20.0, DS10=23.0, EF30=3.0)              # Pa s, Smooth-On product pages
Qf = math.pi / 4 * 1.5e-3 ** 2 * 17e-3                 # m3/s, bead 1.5 mm at 17 mm/s (C2.1)
def hp(m, L, D): return 128 * m * L * Qf / (math.pi * D ** 4)
def taper(m, L, D0, D1, n=200):
    s = 0.0
    for i in range(n):
        D = D0 + (D1 - D0) * (i + 0.5) / n; s += 128 * m * (L / n) * Qf / (math.pi * D ** 4)
    return s
feed = {}
for k_, m in mu.items():
    e = hp(m, 0.060, 3.2e-3); sec = dict(mixer=6 * e, taper=taper(m, 0.010, 3.2e-3, 1.0e-3), outlet=hp(m, 0.005, 1.0e-3))
    # the two hoses from the cartridge in the tail to the mixer on the head: each component on its own 4 mm hose, 0.5 m, half the flow (ASSUMED layout)
    sec['hose'] = 128 * m * 0.5 * (Qf / 2) / (math.pi * (4e-3) ** 4)
    tot = sum(sec.values())
    feed[k_] = dict(sections_kPa={a: round(b / 1000, 1) for a, b in sec.items()}, total_kPa=round(tot / 1000, 1), force_N=round(tot * 526e-6, 1),
                    outlet_share=round(sec['outlet'] / tot, 2))
FEED = dict(Q_mL_min=round(Qf * 6e7, 2), bead_mm=1.5, speed_mm_s=17, mixer='MIXPAC MBH 03-16S class (the artist\'s MB3.2-16S): 16 elements, 3.2 mm bore, 0.59 mL',
            mixer_waste_mL=0.59, residence_s=round(0.59e-6 / Qf, 1), cartridge_mL=50, piston_area_mm2=526, piston_speed_mm_s=round(Qf * 1e9 / 526, 3),
            lead_mm=2, screw_rpm=round(Qf * 1e9 / 526 / 2 * 60, 2), materials=feed,
            nema17_force_N=[188, 283], cartridge_min=round(50 / (Qf * 6e7), 1), re=5.6e-4)
SG30 = 1.08
head_kg = BD['bowl']['shell_kg']; head_mL = head_kg / SG30 * 1000
tail_shell_kg = area_tail * Q['q']['silicone']['mass_kg'] / Q['q']['silicone']['area_face_m2']      # the tail skin as a quilted double membrane: its face area (the outer hull of the tail mesh) at the silicone per face area of the quilted head (ASSUMED)
tail_shell_mL = tail_shell_kg / SG30 * 1000
def job(mL, arms=2, swap_min=1.0):
    per = mL / arms; n_cart = math.ceil(per / 50); dep_min = per / (Qf * 6e7)
    return dict(silicone_mL=round(mL), per_tail_mL=round(per), cartridges_per_tail=n_cart, cartridges=n_cart * arms, swaps_per_tail=n_cart - 1,
                deposition_h=round(dep_min / 60, 2), total_h=round((dep_min + (n_cart - 1) * swap_min) / 60, 2), mixer_end_waste_mL=0.59 * arms)
FEED['head'] = job(head_mL); FEED['tail_shell'] = job(tail_shell_mL)
FEED['head_kg'] = head_kg; FEED['tail_shell_kg'] = round(tail_shell_kg, 3)
print('feed', json.dumps(FEED['materials']['DS30']), FEED['head'], FEED['tail_shell'])

# ------------------------------------------------------------------ bowl_design numbers the page uses as they are
S = BD['simulator']
out = dict(
    about='Born, Not Made, Whole process page data (20 Dec 2026). Generated by gen_geom.py from the bowl study, quilt.json and arm.json; frame of a bowl: x fore and aft, z up, meters, z = 0 on the inner floor.',
    water_z=S['water_z'], tank_floor_z=S['tank_floor_z'], gel_z=S['gel_z'], ring=r4(BW.RING), ring_top=BW.RING_TOP, ring_sill_w=BW.RING_SILL_W,
    forms=forms, tail=tail, arm=arm, feed=FEED, epoxy_total_mL=round(epoxy_total),
    birth=dict(path_x=S and BD['_path']['x'], path_z=BD['_path']['z'], cross=BD['_cross_curve'], strokes=S['birth']['strokes'], push_tip_x=S['birth']['push_tip_x'], push_tip_z=S['birth']['push_tip_z'],
               raft=S['birth']['raft'], exit_fraction=S['birth']['exit_fraction'], push_max_N=3.75, pull_max_N=3.29, payload_N=4.91, push_distance_mm=264, inside_after_mm=177),
    stages=S['growth_stages'], growth=dict(rule=BD['growth']['rule'], time=BD['growth']['time_to_stage_min'], course=BD['_course'], milestones=BD['growth']['rule']['milestones'], growth_stages=BD['growth']['stages']),
    fold=BD['fold'], two_arms=dict(base_x=S['tail_A']['arm_base'][0], overlap=BD['two_arms']['overlap'], collision=BD['two_arms']['collision']),
    reach=BD['reach_rz'], parent_trim=BD['exit']['parent_trim'], sill=BD['exit']['sill'], zones=BD['exit']['zones_in_fill_order'], air_total_L=BD['exit']['air_total_L'],
)
os.makedirs(OUT, exist_ok=True)
json.dump(out, open(os.path.join(OUT, 'whole_geom.json'), 'w'), separators=(',', ':'))
for f in ('arm.json', 'quilt_tex.png'):
    shutil.copy(REPO + f, os.path.join(OUT, f))
print('wrote', os.path.join(OUT, 'whole_geom.json'), os.path.getsize(os.path.join(OUT, 'whole_geom.json')))
