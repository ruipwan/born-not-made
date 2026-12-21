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
# Round of 21 Dec (the artist: no pipe, a spindle; one arc from tail tip over the head to tail tip; tail and head one hull).
# The INNER face stays the bowl of the study (bowl.py Bowl: the ports are the ring, exactly), with the crown and the belly inside the ranges of the study.
# The OUTER skin is a law of its own: one master section, scaled along the body by a plan line W(x) and a top line H(x) that are parabolas in the head
# and run on, with the same value and slope, into the tail. The wall is 15 mm at the middle and thicker at the brow over each port (25 to 36 mm).
PARENT = dict(Lp=0.431, B=0.172, crown=0.040)
T_W = BW.T_WALL; KEEL = BW.T_KEEL; HS = BW.HS0; KS = 0.25
WM_REF = 0.169                      # outer half width at the widest point of the port (ring 154 mm + 15 mm wall)
HP_REF = 0.355                      # outer top over the top of the port: 25 mm over the ring top (the arc of the artist passes over the hoop; the folded arm of the tail needs 319 mm)
A_REF = PARENT['Lp'] / 2; XT_REF = A_REF + KS * BW.RING_H; XW_REF = A_REF + KS * (float(BW.RING[np.argmax(BW.RING[:, 0]), 1]) - HS)
CH0 = (0.33 + PARENT['crown'] + T_W - HP_REF) / XT_REF ** 2          # top line: 385 mm at the middle of the parent
CW0 = (PARENT['B'] + T_W - WM_REF) / XW_REF ** 2                     # plan line: 187 mm at the middle of the parent
MAP_CROWN = lambda c_mm: 0.028 + c_mm / 1000 * (32 / 48)             # the variation rule of the study, mapped into the new range (28 to 60 mm)
MAP_B = lambda b_mm: b_mm / 1000 + 0.006
def bowl_of(ex=None):
    if ex is None: return BW.Bowl(name='parent', **PARENT)
    return BW.Bowl(Lp=ex['Lp_mm'] / 1000, B=MAP_B(ex['belly_inner_halfwidth_mm']), xb=ex['plan_shift_mm'] / 1000, crown=MAP_CROWN(ex['crown_mm']), name=ex['name'])
def bowl_old(ex): return BW.Bowl(Lp=ex['Lp_mm'] / 1000, B=ex['belly_inner_halfwidth_mm'] / 1000, xb=ex['plan_shift_mm'] / 1000, crown=ex['crown_mm'] / 1000)

EX = {e['name']: e for e in BD['variation']['examples']}
FORMS = [('parent', None), ('Watcher', EX['Watcher']), ('Listener', EX['Listener']), ('Feeler', EX['Feeler']), ('Sun seeker', EX['Sun seeker'])]
NX, ML, MU = 57, 9, 35; M = ML + MU
# the ring above the sill corner, by arc length; the trough below it by height
_i0 = int(np.argmax(BW.RING[:, 0] >= BW.RING_SILL_W / 2 - 1e-6)); _up = BW.RING[_i0:]
_L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(_up, axis=0).T))]); _t = np.linspace(0, _L[-1], MU)
RU = np.column_stack([np.interp(_t, _L, _up[:, 0]), np.interp(_t, _L, _up[:, 1])])            # MU points, (y, z), from the sill corner to the top center
UL = np.linspace(0, 1, ML + 1)[:-1]                                                             # ML points of the trough, floor center to just under the corner
def inner_section(b, x, zf=None):
    """M points (y, z) of the inner half section at station x (|x| <= a), fixed count: ML of the trough, MU of the ring"""
    zf = float(b.zf(x)) if zf is None else zf; zt = float(b.ztop(x)); sc = float(b.bx(x)) / BW.RING_B; wl = BW.RING_SILL_W / 2 * sc
    low = np.column_stack([wl * (1 - (1 - UL) ** 4) ** 0.25, zf + UL * (b.hs - zf)])
    up = np.column_stack([RU[:, 0] * sc, b.hs + (RU[:, 1] - HS) * (zt - b.hs) / BW.RING_H])
    return np.vstack([low, up])
def offset(sec, t_wall=T_W, t_keel=KEEL):
    d = np.gradient(sec, axis=0); d[0] = [1, 0]; d[-1] = [-1, 0]; n = np.column_stack([d[:, 1], -d[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None]
    t = np.where(sec[:, 1] < 0.01, t_keel, t_wall); return sec + n * t[:, None]
# master outer section: the port section of the parent with a level floor, offset by the wall
def convex_master(pts):
    """the outer hull of a section: the convex envelope of the offset points (the offset of the inner corner at the sill folds over itself; a hull has no such fold), by arc length:
    ML points from the keel to the level of the sill, MU points from there to the top"""
    P = [tuple(p) for p in pts if p[0] >= 0] + [(0.0, float(pts[:, 1].min())), (0.0, float(pts[:, 1].max()))]; P = sorted(set(P), key=lambda p: (p[1], p[0]))
    def cross(o, a_, b_): return (a_[0] - o[0]) * (b_[1] - o[1]) - (a_[1] - o[1]) * (b_[0] - o[0])
    ch = []
    for p in P:                                              # the right chain, from the bottom to the top (counterclockwise turn kept)
        while len(ch) >= 2 and cross(ch[-2], ch[-1], p) <= 0: ch.pop()
        ch.append(p)
    ch = np.array(ch); ch = ch[np.argsort(ch[:, 1], kind='stable')]
    if ch[0, 0] > 1e-9: ch = np.vstack([[0.0, ch[0, 1]], ch])
    if ch[-1, 0] > 1e-9: ch = np.vstack([ch, [0.0, ch[-1, 1]]])
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(ch, axis=0).T))]); zs = float(pts[ML, 1])
    k_ = int(np.argmax(ch[:, 1] >= zs)); Ls = L[k_ - 1] + (zs - ch[k_ - 1, 1]) / max(ch[k_, 1] - ch[k_ - 1, 1], 1e-9) * (L[k_] - L[k_ - 1])
    t = np.concatenate([np.linspace(0, Ls, ML + 1)[:-1], np.linspace(Ls, L[-1], MU)])
    return np.column_stack([np.interp(t, L, ch[:, 0]), np.interp(t, L, ch[:, 1])])
_bp = bowl_of(None); MASTER_RAW = offset(inner_section(_bp, _bp.a, zf=0.0)); MASTER = convex_master(MASTER_RAW)
ZS0 = float(MASTER[ML, 1]); ZT0 = float(MASTER[-1, 1]); WM0 = float(MASTER[:, 0].max())
print('master: waist z', ZS0, 'top', ZT0, 'half width', WM0, 'trough half width', float(MASTER[ML - 1, 0]))
def outer_laws(b, dC, dB):
    """plan line and top line of the outer skin of a body as functions of |x| (meters from the middle); the same near every port, a bump at the middle for the variants"""
    xw = b.a + (XW_REF - A_REF)
    def bump(x, xb=0.0):
        u = np.where(x >= xb, (x - xb) / (b.a - xb), (xb - x) / (b.a + xb)); u = np.clip(u, 0, 1); return (1 - u * u) ** 2
    def Wl(x, signed=None):
        e = xw - np.abs(x); return WM_REF + CW0 * (2 * XW_REF * e - e * e) + dB * bump(np.asarray(x if signed is None else signed, float), b.xb)
    def Hl(x):
        e = b.xt - np.abs(x); return HP_REF + CH0 * (2 * XT_REF * e - e * e) + dC * bump(np.abs(np.asarray(x, float)))
    return Wl, Hl
def outer_point(j, W, H, zb=-KEEL, zs=ZS0):
    """point j of the master section for a plan half width W, a top H, a bottom zb and a waist level zs"""
    y, z = MASTER[j]
    if j < ML: zz = zb + (z + KEEL) / (ZS0 + KEEL) * (zs - zb)
    else: zz = zs + (z - ZS0) / (ZT0 - ZS0) * (H - zs)
    return y * W / WM0, zz
def grid(b, dC=0.0, dB=0.0):
    """inner face and outer skin as grids NX x M (half section, floor center to roof center); the stations run to the port: the last one lies on the leaning plane; per point the zone"""
    Wl, Hl = outer_laws(b, dC, dB)
    # x of the port for each point of the section: the sill line for the trough, the leaning plane for the ring (the ring is the port, exactly)
    xp = np.concatenate([np.full(ML, b.a), b.a + b.k * (RU[:, 1] - HS)])
    S = np.linspace(-1, 1, NX); P = np.zeros((NX, M, 3)); PO = np.zeros((NX, M, 3)); Z = np.zeros((NX, M), int)
    for i, s in enumerate(S):
        for j in range(M):
            x = s * xp[j]; xc = float(np.clip(x, -b.a, b.a)); y, z = inner_section(b, xc)[j]; P[i, j] = (x, y, z)
            yo, zo = outer_point(j, float(Wl(abs(x), x)), float(Hl(x))); PO[i, j] = (x, yo, zo)
        x, y, z = P[i, :, 0], P[i, :, 1], P[i, :, 2]
        dport = (b.xport(z) - np.abs(x)) / math.hypot(1, b.k)
        floor = (z < b.hs) & (y <= 0.097); bilge = (z < 0.14) & ~floor & (z < b.hs + 0.035); hoop = (z >= b.hs) & (dport < 0.04) & ~bilge
        flank = ~floor & ~bilge & ~hoop & (z < 0.27)
        Z[i] = np.select([(y < 0.02) & (z < b.hs), floor, bilge, hoop, flank], [0, 1, 2, 3, 4], 5)
    return S, P, PO, Z

forms = {}
for name, ex in FORMS:
    b = bowl_of(ex); dC = b.crown - PARENT['crown']; dB = b.B - PARENT['B']; S_, P, PO, Z = grid(b, dC, dB)
    m = b.mass()
    if ex is None: mass = m['total']
    else: mo = bowl_old(ex).mass(); mass = ex['mass_kg'] + (m['shell'] + m['film']) - (mo['shell'] + mo['film'])      # the tiles of the study, the shell of the new form
    fs = b.float_state(mass); zn = b.zones(); tot = sum(v['air_L'] for v in zn.values()); cum = np.cumsum([zn[k]['air_L'] for k in ('spine', 'floor', 'bilge', 'hoops', 'flanks', 'roof')]) / tot
    wall_top = PO[:, -1, 2] - P[:, -1, 2]
    forms[name] = dict(Lp=b.Lp, a=b.a, xt=b.xt, B=b.B, xb=b.xb, crown=b.crown, hs=b.hs, k=b.k, run=b.run, ml=ML,
                       nx=NX, m=M, P=r4(P.reshape(-1)), PO=r4(PO.reshape(-1)), Z=Z.reshape(-1).tolist(),
                       outer_half_width=round(float(PO[:, :, 1].max()), 4), outer_top=round(float(PO[:, :, 2].max()), 4), wall_top_mm=[round(float(wall_top.min()) * 1000, 1), round(float(wall_top.max()) * 1000, 1)],
                       area_m2=round(m['area'], 4), shell_kg=round(m['shell'], 3), mass_kg=round(mass, 3), air_L=round(tot, 2), fill_fractions=[round(float(c), 3) for c in cum],
                       draft_mm=round(fs['draft'] * 1000, 1), z_water_mm=round(fs['z_water'] * 1000, 1), trim_deg=round(fs['trim_deg'], 2), sill_freeboard_mm=round(fs['sill_freeboard'] * 1000, 1),
                       draft_bowl_design_mm=(ex['draft_mm'] if ex else BD['growth']['float_full']['draft'] * 1000),
                       sensors=(ex['sensors'] if ex else []), features=(ex['features'] if ex else []), pack_mm=(ex['pack_mm'] if ex else BD['fold']['pack_mm']))
    print(name, 'B', b.B, 'crown', b.crown, 'area', round(m['area'], 4), 'mass', round(mass, 3), 'draft', round(fs['draft'] * 1000, 1), 'freeboard', round(fs['sill_freeboard'] * 1000, 1), 'air', round(tot, 2), 'fill', forms[name]['fill_fractions'], 'outer', forms[name]['outer_half_width'], forms[name]['outer_top'], 'wall top', forms[name]['wall_top_mm'])

# ------------------------------------------------------------------ the tail: one hull with the head. Its skin is the outer law of the head carried on to the tip
# (the same master section, the same plan line and top line, value and slope equal at the seam), then drawn in to a point; the keel rises to the tip in the last quarter.
# Frame of the tail: docking plane (the sill line of the port) at x = 0, the tail at x < 0, facing +x.
LT = 0.442; ZTIP = 0.085; NK = 44; XD = 0.032; K = 0.25
_Wl, _Hl = outer_laws(_bp, 0.0, 0.0); _xp = np.concatenate([np.full(ML, _bp.a), _bp.a + _bp.k * (RU[:, 1] - HS)]); XTIP = _bp.a + LT
def nose(s, s0): t = np.clip((s - s0) / (1 - s0), 0, 1); return 1 - t * t
def tail_point(j, x):
    s = (x - _bp.a) / LT; n = float(nose(s, 0.5)); nb = float(nose(s, 0.72))
    W = float(_Wl(x)) * float(nose(s, 0.62)); H = ZTIP + (float(_Hl(x)) - ZTIP) * n; zs = ZTIP + (ZS0 - ZTIP) * n; zb = ZTIP + (-KEEL - ZTIP) * nb
    return outer_point(j, max(W, 0.0), H, zb, zs)
SK = np.linspace(0, 1, NK + 1) ** 0.85
TV = np.zeros((NK + 1, M, 3))
for k_, s in enumerate(SK):
    for j in range(M):
        x = _xp[j] + (XTIP - _xp[j]) * s; y, z = tail_point(j, x); TV[k_, j] = (-(x - _bp.a), y, z)
nvr = 2 * M - 2                                                    # a full ring: the half, then its mirror
def ring_full(R): return np.vstack([R, R[-2:0:-1] * [1, -1, 1]])
V = np.vstack([ring_full(TV[k_]) for k_ in range(NK + 1)]); T = []
for k_ in range(NK):
    for j in range(nvr):
        a_ = k_ * nvr + j; b_ = k_ * nvr + (j + 1) % nvr; c_ = a_ + nvr; d_ = b_ + nvr; T += [[a_, b_, c_], [b_, d_, c_]]
n_hull = len(V)
# the face: the wall between the outer skin and the opening (the ring of the port), closed under the sill (the tail is dry inside; the water stands 24.5 mm under the sill)
FI = inner_section(_bp, _bp.a); FI3 = np.column_stack([-(_xp - _bp.a), FI[:, 0], FI[:, 1]]); FO = ring_full(TV[0]); FIf = ring_full(FI3)
FO = FO - [0.0015, 0, 0] * 1; FIf = FIf - [0.0015, 0, 0]          # the face stands 1.5 mm behind the edge: it does not lie in the plane of the wall of the port
V = np.vstack([V, FO * [1, 1, 1], FIf])
for j in range(nvr):
    a_ = n_hull + j; b_ = n_hull + (j + 1) % nvr; c_ = a_ + nvr; d_ = b_ + nvr; T += [[a_, c_, b_], [b_, c_, d_]]
V[:, 0] = -np.abs(V[:, 0])                                                       # the tail lies at x <= 0
T = np.array(T, int)
tri = V[T[:2 * NK * nvr]]; area_tail = float(np.sum(np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)) / 2)
def vol_below(Vv, Tt, zcut=None):
    """volume of a closed mesh (below zcut if given: by slices of the vertex cloud, 4 mm)"""
    if zcut is None:
        t = Vv[Tt]; return abs(float(np.sum(np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2]))) / 6))
    v = 0.0
    for x0 in np.arange(Vv[:, 0].min(), 0, 0.004):
        m = np.abs(Vv[:, 0] - (x0 + 0.002)) < 0.006
        if m.sum() < 6: continue
        zz = np.arange(Vv[m, 2].min(), zcut, 0.002)
        for z0 in zz:
            mm = m & (np.abs(Vv[:, 2] - (z0 + 0.001)) < 0.006)
            if mm.sum(): v += 2 * np.abs(Vv[mm, 1]).max() * 0.002 * 0.004
    return v
t0 = Q['hull']['tail']; V0 = np.array(t0['v'], float).reshape(-1, 3); T0 = np.array(t0['t'], int).reshape(-1, 3); V0[:, 0] -= XD
WLv = BD['simulator']['water_z']
# displaced volume under the water line, by sections of the law (new) and by the same slicing of both vertex clouds (ratio)
def tail_sub_volume():
    v = 0.0; xs = np.linspace(_bp.a, XTIP, 400)
    for xa, xb_ in zip(xs[:-1], xs[1:]):
        x = (xa + xb_) / 2; sec = np.array([tail_point(j, x) for j in range(M)]); zz = np.linspace(sec[:, 1].min(), WLv, 60)
        if zz[-1] <= zz[0]: continue
        w = np.interp(zz, sec[:, 1] + np.arange(M) * 1e-9, sec[:, 0]); v += 2 * np.trapezoid(w, zz) * (xb_ - xa)
    return v
def tail_full_volume():
    v = 0.0; xs = np.linspace(_bp.a, XTIP, 400)
    for xa, xb_ in zip(xs[:-1], xs[1:]):
        sec = np.array([tail_point(j, (xa + xb_) / 2) for j in range(M)]); v += abs(np.trapezoid(sec[:, 0], sec[:, 1])) * 2 * (xb_ - xa)
    return v
sub_new = tail_sub_volume(); sub_old = vol_below(V0, T0, WLv); sub_new_same = vol_below(V[:n_hull], T, WLv)
print('tail: submerged L new (sections)', sub_new * 1000, 'new (slices)', sub_new_same * 1000, 'old (slices)', sub_old * 1000, 'full volume L', tail_full_volume() * 1000, 'area', area_tail)
SC = 2e-5; qv = np.round(V / SC).astype(np.int16)
tail = dict(n=len(V), n_hull=n_hull, nk=NK, nv=nvr, scale=SC, v=base64.b64encode(qv.tobytes()).decode(), t=base64.b64encode(T.astype(np.uint16).tobytes()).decode(),
            area_m2=round(area_tail, 4), volume_L=round(tail_full_volume() * 1000, 2), submerged_L=round(sub_new * 1000, 2))
# tail profile for the collision test: per 6 mm station, bottom, top and half width
Vh = V[:n_hull]; xs_t = np.arange(Vh[:, 0].min(), 0.0001, 0.006); prof = []
for x in xs_t:
    sec = np.array([tail_point(j, _bp.a - x) for j in range(M)])
    prof.append([round(float(x), 4), round(float(sec[:, 1].min()), 4), round(float(sec[:, 1].max()), 4), round(float(sec[:, 0].max()), 4)])
tail['prof'] = prof
tail['length'] = LT
# the tail: masses (quilt.json masses); the buoyancy follows the displaced volume of the new hull against the old one
tail['mass_kg'] = 8.27; tail['buoyancy_kg'] = round(sub_new * 1000, 2); tail['buoyancy_old_kg'] = 6.7      # kg of water displaced under the 80.5 mm water line (the sections of the law); the Quilted tail: 6.7
tail['floor_load_N'] = round((8.27 - sub_new * 1000) * 9.81, 1)
tail['face_top_setback_mm'] = BD['tail_face']['top_setback_mm']
_mi = [ML + int(round(u * (MU - 1))) for u in (0.2, 0.36, 0.52, 0.68, 0.84)]; _mp = [(FI3[j] + TV[0][j]) / 2 for j in _mi]      # nine steel disks in the middle of the wall of the face (the count of the Quilted page)
tail['magnets'] = [[round(float(-abs(p[0])), 4), round(float(sg * p[1]), 4), round(float(p[2]), 4)] for sg in (1, -1) for p in _mp][:9]
tail['skin_mm'] = 5.0          # ASSUMED for the clearance of the folded arm: the top of the folded arm stands at 319 mm (arm.json, the fold of whole_core.js)
tail['clear_over_arm_mm'] = round(min((float(_Hl(_bp.a + d)) - 0.005 - 0.319) for d in np.arange(0.06, 0.151, 0.005)) * 1000, 1)
print('tail verts', len(V), 'area', area_tail, 'buoyancy kg', tail['buoyancy_kg'], 'clear over the folded arm mm', tail['clear_over_arm_mm'])
for d in (0.0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.43):
    sec = np.array([tail_point(j, _bp.a + d) for j in range(M)]); print('  d', d, 'bottom', round(sec[:, 1].min(), 4), 'top', round(sec[:, 1].max(), 4), 'half width', round(sec[:, 0].max(), 4))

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
    feed[k_] = dict(sections_kPa={a: round(b / 1000, 1) for a, b in sec.items()}, total_kPa=round(tot / 1000, 1),
                    outlet_share=round(sec['outlet'] / tot, 2))
FEED = dict(Q_mL_min=round(Qf * 6e7, 2), bead_mm=1.5, speed_mm_s=17, mixer='MIXPAC MBH 03-16S class (the artist\'s MB3.2-16S): 16 elements, 3.2 mm bore, 0.59 mL',
            mixer_waste_mL=0.59, residence_s=round(0.59e-6 / Qf, 1), materials=feed, re=5.6e-4, pot_life_min=45)
SG30 = 1.08
head_kg = forms['Feeler']['shell_kg']; head_mL = head_kg / SG30 * 1000                   # the head printed in cell 3 is the Feeler
tail_shell_kg = area_tail * Q['q']['silicone']['mass_kg'] / Q['q']['silicone']['area_face_m2']      # the tail skin as a quilted double membrane: its face area (the outer hull of the tail) at the silicone per face area of the quilted head (ASSUMED)
tail_shell_mL = tail_shell_kg / SG30 * 1000
def job(mL, arms=2):
    per = mL / arms; dep_min = per / (Qf * 6e7)
    return dict(silicone_mL=round(mL), per_tail_mL=round(per), per_component_mL=round(per / 2), deposition_h=round(dep_min / 60, 2), total_h=round(dep_min / 60, 2), mixer_end_waste_mL=0.59 * arms)
FEED['head'] = job(head_mL); FEED['tail_shell'] = job(tail_shell_mL)
FEED['head_kg'] = head_kg; FEED['tail_shell_kg'] = round(tail_shell_kg, 3)
# The feed of a tail (round of 21 Dec: first principles). Two soft pouches, component A and component B, lie in the stern of the tail. One motor turns one shaft with two equal
# gear pump heads: the ratio is 1 to 1 by geometry. Two hoses run up the arm to the one static mixer at the tool. Nothing else.
# Why no plunger: a plate that pushes two pistons needs the barrel and, behind it, the rods: twice the stroke in length. See plunger_alternative.
MARGIN = 1.10; need = (head_mL + tail_shell_mL) / 2 / 2                                   # mL of one component in one tail for both jobs of the run
pouch_mL = math.ceil(need * MARGIN / 10) * 10
DISP = 0.30                                                                              # mL per turn of one pump head (ASSUMED: a small external gear pump)
qc = Qf * 6e7 / 2; dp = feed['DS30']['total_kPa'] * 1000; eta = 0.5                      # eta ASSUMED (viscous losses at 20 Pa s)
torque = 2 * dp * DISP * 1e-6 / (2 * math.pi) / eta
FEED['pouch'] = dict(count_per_tail=2, each_mL=pouch_mL, need_each_mL=round(need), margin=MARGIN, both_jobs=True, kg_full=round(2 * pouch_mL * SG30 / 1000, 2),
                     refill='none during the run: the two pouches of a tail are filled once, before the run, for the head print and the tail shell print')
FEED['pump'] = dict(kind='two equal gear pump heads on one shaft, one motor (ratio 1 to 1 by geometry)', disp_mL_rev=DISP, each_mL_min=round(qc, 3), rpm=round(qc / DISP, 2),
                    dp_kPa=feed['DS30']['total_kPa'], efficiency=eta, torque_Nm=round(torque, 3), motor_Nm=0.4, torque_margin=round(0.4 / torque, 1), reduction='none (direct drive)',
                    power_mW=round(dp * Qf * 1000, 1), assumed='displacement 0.30 mL per turn, efficiency 0.5 and a NEMA 17 class motor of 0.4 N m are ASSUMED')
def plunger(bore_mm, mL):
    A_ = math.pi / 4 * bore_mm ** 2; stroke = mL * 1000 / A_; F = 2 * A_ * 1e-6 * dp; screw_N = 2 * math.pi * 0.4 * 0.3 / 0.002
    return dict(bore_mm=bore_mm, piston_area_mm2=round(A_), each_mL=mL, stroke_mm=round(stroke), overall_length_mm=round(2 * stroke + 60), force_on_plate_N=round(F), lead_mm=2,
                screw_force_direct_N=round(screw_N), reduction=round(F / screw_N, 1), plate_travel_mm_h=round(qc * 1000 / A_ * 60, 1))
FEED['plunger_alternative'] = dict(why_not='two barrels, one plate, one lead screw: the plate and its rods need the stroke once more behind the barrels; the tail is 442 mm long and tapers, and the arm stands on its middle line',
                                   for_both_jobs=plunger(66, pouch_mL), for_the_head_only=plunger(66, round(head_mL / 4 * MARGIN)), thin=plunger(40, round(head_mL / 4 * MARGIN)),
                                   assumed='screw efficiency 0.3 and motor 0.4 N m ASSUMED')
FEED['pause'] = 'the mixed silicone sits ' + str(FEED['residence_s']) + ' s in the mixer while printing; a layer takes 29 min, under the pot life of 45 min. A pause longer than the pot life costs one mixer (0.59 mL): the mixer is the one consumable, one per job, changed by hand between jobs (open)'
# the pouch as drawn: a pillow in the stern, one on each side of the middle plane; its section is an ellipse inside the skin of the tail, its height set so that it holds pouch_mL
PD0, PD1 = 0.20, 0.392; PZ0 = 0.062                                  # the pouches lie on a shelf 62 mm over the keel: the pump and its motor stand under their front end
def pouch_rings(hk, n=20, nr=16):
    R = []; vol = 0.0; prev = None
    for i in range(n + 1):
        u = i / n; d = PD0 + (PD1 - PD0) * u; sec = np.array([tail_point(j, _bp.a + d) for j in range(M)]); zb = float(sec[:, 1].min()); zt = float(sec[:, 1].max())
        wz = lambda z: float(np.interp(z, sec[:, 1] + np.arange(M) * 1e-9, sec[:, 0])) - 0.014           # inside the skin at height z
        e = math.sin(math.pi * u) ** 0.5 if 0 < u < 1 else 0.0
        z0 = zb + PZ0; rzmax = max(0.004, (zt - 0.02 - z0) / 2); rz = min(rzmax, hk) * e; zc = z0 + min(rzmax, hk); y0 = 0.006; w = float(sec[:, 0].max()) - 0.014; ry = max(0.002, (w - y0) / 2) * e; yc = (y0 + max(w, y0 + 0.004)) / 2
        ring = []
        for a_ in np.linspace(0, 2 * math.pi, nr, endpoint=False):
            z = zc + rz * math.sin(a_); y = min(yc + ry * math.cos(a_), max(y0, wz(z))); ring.append([-d, max(y, y0), z])
        ring = np.array(ring); R.append(ring); ar = 0.5 * abs(float(np.dot(ring[:, 1], np.roll(ring[:, 2], -1)) - np.dot(ring[:, 2], np.roll(ring[:, 1], -1))))
        if prev is not None: vol += (ar + prev) / 2 * (PD1 - PD0) / n
        prev = ar
    return np.array(R), vol
lo, hi = 0.005, 0.2
for _ in range(40):
    mid = (lo + hi) / 2
    if pouch_rings(mid)[1] * 1e6 < pouch_mL: lo = mid
    else: hi = mid
PR, pv = pouch_rings(hi); FEED['pouch'].update(rings=r4(PR.reshape(-1)), n=PR.shape[0], nr=PR.shape[1], drawn_mL=round(pv * 1e6), d_mm=[PD0 * 1000, PD1 * 1000], half_height_mm=round(hi * 1000, 1), fits=bool(pv * 1e6 >= pouch_mL - 1))
print('feed', json.dumps({k: (v if k != 'pouch' else {a_: b_ for a_, b_ in v.items() if a_ != 'rings'}) for k, v in FEED.items() if k not in ('materials',)}, default=str)[:2400])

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
for f in ('arm.json',):
    shutil.copy(REPO + f, os.path.join(OUT, f))
print('wrote', os.path.join(OUT, 'whole_geom.json'), os.path.getsize(os.path.join(OUT, 'whole_geom.json')))
