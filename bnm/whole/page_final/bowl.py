"""Born, Not Made: bowl head design study. Shared geometry, arm and hydrostatics.

Frame of the bowl: x fore and aft (origin at the middle of the bowl), y port, z up, meters,
z = 0 on the inner floor (the same floor datum as quilt.json; the tank floor is at z = -0.015).
The page frame of quilt.json has its docking plane at x = 0.032; a tail docked at the -x port
of the bowl has that plane on the sill line x = -a.
"""
import json, math
import numpy as np

REPO = '/home/claude/born-not-made/simulator/doublewall/'
Q = json.load(open(REPO + 'quilt.json'))

# ---------------------------------------------------------------- numbers read from quilt.json
WL = Q['WL']                                  # water level above the inner floor
TANK_FLOOR = Q['tank']['zf']                  # -0.015
WATER_DEPTH = WL - TANK_FLOOR                 # 0.0955 (the "96 mm")
GEL0 = min(Q['fr']['gel']); GEL1 = max(Q['fr']['gel'])   # gel level without and with the print
XD = Q['outline']['wall']['xd']               # docking plane in the page frame, 0.032
HS0 = Q['outline']['wall']['H']               # wall (sill) height at the docking plane, 0.105
WALL_RUN = Q['outline']['wall']['xe'] - XD    # run of the rising floor, 0.080
BASE = np.array(Q['base'])                    # arm base in the page frame
BASE_BACK = XD - BASE[0]                      # arm base behind the docking plane, 0.147
A = Q['arm']
PACK0 = Q['pack']['size_mm']                  # 149 x 194 x 79
PITCH = Q['q']['q4']['pitch_mm'] / 1000       # 4.4 mm per folded layer
SIL = Q['q']['silicone']                      # area_face_m2, V_L, mass_kg, air_L
SIGMA = SIL['mass_kg'] / SIL['area_face_m2']  # kg of silicone per m2 of face
AIR_PER_M2 = SIL['air_L'] / SIL['area_face_m2']
GEL_GAPS_L = 0.41; GEL_FILM_KG = 0.20; KIT_KG = Q['kit']['mass']
PAYLOAD_N = 0.5 * 9.81
MOUTH = Q['mouth']
T_WALL = 0.015; T_KEEL = 0.0145
RHO = 1000.0; G = 9.81

def _ring():
    """half outline of the docking opening (y >= 0) as a polyline (y, z) from the sill center to the top center"""
    dk = np.array(Q['hull']['dock']).reshape(-1, 3)[:, 1:]
    p = dk[dk[:, 0] >= -1e-9]
    c = np.array([0.0, 0.2])
    ang = np.arctan2(p[:, 0] - c[0], -(p[:, 1] - c[1]))        # 0 at the bottom, pi at the top
    p = p[np.argsort(ang)]
    p = np.vstack([[0.0, p[0, 1]], p, [0.0, p[-1, 1]]])
    keep = [0] + [i for i in range(1, len(p)) if np.hypot(*(p[i] - p[i - 1])) > 1e-5]
    return p[keep]
RING = _ring()
RING_TOP = RING[:, 1].max(); RING_H = RING_TOP - HS0; RING_B = RING[:, 0].max()
RING_SILL_W = 2 * RING[np.abs(RING[:, 1] - HS0) < 0.002][:, 0].max()

def ring_halfwidth(z, tol=0.0012):
    """clear half width of the docking opening at height z (0 outside): the narrowest within +-tol of z"""
    z = np.atleast_1d(np.asarray(z, float)); out = np.zeros_like(z)
    zz_ = np.linspace(HS0, RING_TOP, 900); ww = np.zeros_like(zz_)
    for a, b in zip(RING[:-1], RING[1:]):
        lo, hi = min(a[1], b[1]), max(a[1], b[1]); m = (zz_ >= lo - 1e-9) & (zz_ <= hi + 1e-9)
        if hi - lo < 1e-9: ww[m] = np.maximum(ww[m], max(a[0], b[0]))
        else: ww[m] = np.maximum(ww[m], a[0] + (zz_[m] - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
    ww[zz_ < HS0 + 0.002] = RING_SILL_W / 2                    # the corners of the sill are rounded by about 1 mm; the body rides on the sill
    for i, v in enumerate(z):
        if v < HS0 - 1e-9 or v > RING_TOP + 1e-9: continue
        out[i] = np.interp(v, zz_, ww)
    return out

# ---------------------------------------------------------------- the bowl
class Bowl:
    """Fore and aft symmetric bowl with two identical ports (the docking opening of the tail).
    Lp      distance between the two sill lines
    hs      sill height above the inner floor
    run     run of the rising floor at each end; ramp 'cos': a half cosine, level at the floor and on the sill;
            ramp 'ellipse': the quarter ellipse of the page, upright at the sill
    k       slant of the port plane, tan of the angle from upright; positive: the top of the port
            stands further out than the sill (a hood), the tail face leans back as the white plane does
    B       inner half width of the belly (the ports keep RING_B)
    xb      fore and aft shift of the widest section (plan asymmetry)
    crown   rise of the roof at the middle above the top of the ports
    feats   local features [(kind, x, side, size)] for the drawings
    """
    def __init__(s, Lp=0.411, hs=HS0, run=0.100, k=0.25, B=RING_B, xb=0.0, crown=0.012, keel=T_KEEL, name='bowl', feats=(), ramp='cos'):
        s.ramp = ramp; s.Lp, s.hs, s.run, s.k, s.B, s.xb, s.crown, s.keel, s.name, s.feats = Lp, hs, run, k, B, xb, crown, keel, name, list(feats)
        s.a = Lp / 2; s.xt = s.a + max(0.0, k) * RING_H      # the furthest point of the roof
        s._mesh = None
    # side profile
    def zf(s, x):
        x = np.abs(np.asarray(x, float)); u = np.clip((x - (s.a - s.run)) / s.run, 0, 1)
        if s.ramp == 'ellipse': return s.hs * (1 - np.sqrt(np.clip(1 - u * u, 0, 1)))      # the wall of the page: upright at the sill
        return s.hs * (1 - np.cos(np.pi * u)) / 2                                           # a smooth hump: level at the floor and level again on the sill
    def ztop(s, x):
        x = np.asarray(x, float); u = np.clip(np.abs(x) / s.a, 0, 1)
        return s.hs + RING_H + s.crown * (1 - u * u) ** 2
    def bx(s, x):
        x = np.asarray(x, float)
        u = np.where(x >= s.xb, (x - s.xb) / (s.a - s.xb), (s.xb - x) / (s.a + s.xb)); u = np.clip(u, 0, 1)
        return RING_B + (s.B - RING_B) * (1 - u * u) ** 2
    def xport(s, z):
        """outer limit of the shell at height z (the port plane above the sill, the sill line below)"""
        z = np.asarray(z, float); return s.a + np.where(z > s.hs, (z - s.hs) * s.k, 0.0)
    def section(s, x, n_low=14):
        """half section of the inner face at station x: polyline (y, z) from the floor center to the roof center"""
        zf = float(s.zf(x)); zt = float(s.ztop(x)); sc = float(s.bx(x)) / RING_B
        up = np.column_stack([RING[:, 0] * sc, s.hs + (RING[:, 1] - HS0) * (zt - s.hs) / RING_H])
        i0 = int(np.argmax(RING[:, 0] >= RING_SILL_W / 2 - 1e-6)); wl = up[i0, 0]     # half width at the sill level
        u = np.linspace(0, 1, n_low)[:-1]
        low = np.column_stack([wl * (1 - (1 - u) ** 4) ** 0.25, zf + u * (s.hs - zf)])
        return np.vstack([[0.0, zf], low[1:], up[i0:]])
    def halfwidth(s, x, z):
        """inner half width at station x and height z"""
        p = s.section(x); m = 0.0
        for a, b in zip(p[:-1], p[1:]):
            lo, hi = min(a[1], b[1]), max(a[1], b[1])
            if lo - 1e-9 <= z <= hi + 1e-9:
                m = max(m, max(a[0], b[0]) if hi - lo < 1e-9 else a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
        return m
    # mesh of the inner face (half, y >= 0), with a mask for the port cut
    def mesh(s, nx=241):
        if s._mesh is not None: return s._mesh
        xs = np.linspace(-s.xt if s.k > 0 else -s.a, s.xt if s.k > 0 else s.a, nx)
        P = np.array([[(x, y, z) for (y, z) in s.section(np.clip(x, -s.a, s.a))] for x in xs])     # nx, m, 3
        if s.k > 0:                                    # under the hood the section is the port section, carried outward
            pass
        ok = np.abs(P[:, :, 0]) <= s.xport(P[:, :, 2]) + 1e-9
        s._mesh = (xs, P, ok); return s._mesh
    def area(s):
        """area of the inner face, both sides, the ports cut out; with the area by zone"""
        xs, P, ok = s.mesh()
        a = P[:-1, :-1]; b = P[1:, :-1]; c = P[1:, 1:]; d = P[:-1, 1:]
        ar = 0.5 * (np.linalg.norm(np.cross(b - a, d - a), axis=2) + np.linalg.norm(np.cross(b - c, d - c), axis=2))
        frac = (ok[:-1, :-1].astype(float) + ok[1:, :-1] + ok[1:, 1:] + ok[:-1, 1:]) / 4
        ar = ar * frac * 2; cen = (a + b + c + d) / 4
        return ar, cen
    def zones(s):
        """inflation zones in the order they fill: area (m2), air (L) and the mean cell depth assumed"""
        ar, cen = s.area(); x, y, z = cen[..., 0], cen[..., 1], cen[..., 2]
        dport = (s.xport(z) - np.abs(x)) / math.hypot(1, s.k)
        floor = (z < s.hs) & (y <= 0.097)
        bilge = (z < 0.14) & ~floor & (z < s.hs + 0.035)
        hoop = (z >= s.hs) & (dport < 0.04) & ~bilge
        flank = ~floor & ~bilge & ~hoop & (z < 0.27)
        roof = ~floor & ~bilge & ~hoop & ~flank
        depth = dict(floor=0.010, bilge=0.012, hoops=0.011, flanks=0.0148, roof=0.0148)
        out = {}
        Lk = float(np.sum(np.hypot(np.diff(np.linspace(-s.a, s.a, 400)), np.diff(s.zf(np.linspace(-s.a, s.a, 400))))))
        out['spine'] = dict(area=0.04 * Lk, air_L=2 * math.pi * 0.01 ** 2 * Lk * 1000, depth=0.020)
        for nme, m in (('floor', floor), ('bilge', bilge), ('hoops', hoop), ('flanks', flank), ('roof', roof)):
            A_ = float(ar[m].sum()); out[nme] = dict(area=A_, air_L=A_ * depth[nme] * 1000, depth=depth[nme])
        out['floor']['air_L'] -= out['spine']['area'] * 0.010 * 1000       # the band of the spine is not counted twice
        tot = AIR_PER_M2 * float(ar.sum()); f = (tot - out['spine']['air_L']) / sum(v['air_L'] for k_, v in out.items() if k_ != 'spine')
        for k_, v in out.items():
            if k_ != 'spine': v['air_L'] *= f                    # the total follows the air per face area of quilt.json
        return out
    def mass(s, kit=KIT_KG, tiles=()):
        """mass (kg) and center of mass of the shell with its gel film and the kit; tiles: [(kg, x, y, z)]"""
        ar, cen = s.area(); A_ = ar.sum(); m_sh = SIGMA * A_ * 1.0; film = GEL_FILM_KG * A_ / SIL['area_face_m2']
        cg = (ar[..., None] * cen).sum((0, 1)) / A_; cg[1] = 0
        M = m_sh + film; c = cg * M
        for (mk, x, y, z) in (tiles if tiles else [(kit, 0.0, 0.0, 0.003)]): M += mk; c = c + mk * np.array([x, y, z])
        return dict(area=float(A_), shell=float(m_sh), film=float(film), total=float(M), cg=(c / M).tolist())
    # outer hull below the sills, for the hydrostatics
    def hull_slices(s, nx=161, nz=120):
        xs = np.linspace(-s.a - T_WALL, s.a + T_WALL, nx); zs = np.linspace(-s.keel, s.hs + T_WALL * 0, nz)
        W = np.zeros((nx, nz))
        for i, x in enumerate(xs):
            xc = float(np.clip(x, -s.a, s.a)); zb = float(s.zf(xc)) - s.keel * (1 - float(s.zf(xc)) / s.hs)
            for j, z in enumerate(zs):
                if z < zb: continue
                zi = max(z, float(s.zf(xc)) + 1e-4)
                W[i, j] = (s.halfwidth(xc, min(zi, s.hs + 0.03)) + T_WALL) * (1 if zi < s.hs else 1)
                if z < float(s.zf(xc)):                       # between the two skins under the floor
                    t = (z - zb) / max(float(s.zf(xc)) - zb, 1e-6); W[i, j] = (0.04 + (s.halfwidth(xc, float(s.zf(xc)) + 0.004) + T_WALL - 0.04) * t)
        return xs, zs, W
    def float_state(s, M, xg=0.0):
        """draft and trim of the bowl floating as a boat (sills above the water): solve weight and moment"""
        xs, zs, W = s.hull_slices(); dx = xs[1] - xs[0]; dz = zs[1] - zs[0]
        def VB(z0, tp):
            zw = z0 + tp * xs; sub = np.clip((zw[:, None] - zs[None, :]) / dz + 0.5, 0, 1); a = (2 * W * sub).sum(1) * dz
            V = a.sum() * dx; xb_ = (a * xs).sum() * dx / max(V, 1e-12); return V, xb_
        z0, tp = 0.02, 0.0
        for _ in range(60):
            lo, hi = -s.keel, s.hs
            for _ in range(40):
                mid = (lo + hi) / 2
                if VB(mid, tp)[0] * RHO < M: lo = mid
                else: hi = mid
            z0 = (lo + hi) / 2; V, xb_ = VB(z0, tp)
            e = xb_ - xg
            if abs(e) < 2e-6: break
            tp -= e * 0.8                                   # more water at the low end moves the buoyancy there
        fb = min(s.hs - (z0 + tp * (-s.a)), s.hs - (z0 + tp * s.a))
        return dict(z_water=float(z0), draft=float(z0 + s.keel), trim_deg=float(math.degrees(math.atan(tp))), sill_freeboard=float(fb), V_L=float(V * 1000))

# ---------------------------------------------------------------- the DexArm, the page's convention (pentest.py)
def fk(q, Ls, base=(0, 0, 0)):
    rw = A['SF'] + A['L1'] * math.sin(q[1]) + A['L2'] * math.cos(q[2]); zw = A['SZ'] + A['L1'] * math.cos(q[1]) - A['L2'] * math.sin(q[2])
    r = rw + A['STEM_F']; return np.array([base[0] + r * math.cos(q[0]), base[1] + r * math.sin(q[0]), base[2] + zw + A['HEAD_BOT'] - Ls])
def ik_rz(r, z, Ls):
    """joint angles (q1, q2) for a tool tip at radius r and height z above the base plane; None if out of range"""
    u = r - A['STEM_F'] - A['SF']; v = z + Ls - A['HEAD_BOT'] - A['SZ']; L1, L2 = A['L1'], A['L2']; d = math.hypot(u, v)
    if d > L1 + L2 - 1e-9 or d < abs(L1 - L2) + 1e-9: return None
    phi = math.atan2(u, v); beta = math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
    for q1 in (phi - beta, phi + beta):
        ex, ez = L1 * math.sin(q1), L1 * math.cos(q1); q2 = math.atan2(-(v - ez), u - ex)
        if 0 <= q1 <= math.radians(110) and 0 <= q2 <= math.radians(85): return (q1, q2)
    return None
STEMS = np.linspace(0.055, 0.090, 8)
def reach_map(dr=0.002, zlo=-0.02, zhi=0.26):
    """boolean map of the tool tip in (r, z); z above the inner floor (the base plane stands at BASE[2])"""
    rs = np.arange(0.0, 0.43, dr); zs = np.arange(zlo, zhi, dr); M = np.zeros((len(rs), len(zs)), bool)
    for i, r in enumerate(rs):
        for j, z in enumerate(zs):
            M[i, j] = any(ik_rz(r, z - BASE[2], Ls) is not None for Ls in STEMS)
    return rs, zs, M
YAW = math.radians(110)
