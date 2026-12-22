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

# ------------------------------------------------------------------ the hull: ONE spindle, cut by two leaning planes into tail, head and tail (round 5, 21 Dec)
# One law gives the outer skin of the whole body: a master section (a flat floor, a full bilge, an arched top) scaled along the body by a plan line W(x) and a
# top line H(x), parabolas over the head that run on over the tails and close round each end in an ellipsoid like cap. The head is ONE double wall: its inner
# skin is the outer one set 15 mm inward everywhere (14.5 mm under the floor). Each seam is a plane leaning 35 degrees from upright through the sill line:
# the roof of the head reaches out over the tail, the belly of the tail reaches in under the head. Under the sill the end wall of the head rises along that
# plane from the floor to the sill (105 mm), both skins together, so the water stays out of a head without a tail; the closed lower face of the tail lies on it.
K = 0.70; K_DEG = math.degrees(math.atan(K))
T_W = BW.T_WALL; KEEL = BW.T_KEEL; HS = BW.HS0
GAP = 0.0015                                       # clear between the end wall of the head and the lower face of the tail (the lap of the seam)
DELTA = (KEEL + GAP) * math.hypot(1, K)            # the inner end wall runs this far inboard of the seam plane (measured level)
PARENT = dict(Lp=0.485, B=0.190, crown=0.105)      # round 9: the body 36 mm wider (410 mm outside), so the opening and the plan can both run on toward the corners
LP_ADD = 0.054
ZM_F = 0.40                                        # the widest point stands at 0.40 of the inner height
# Round 9 (22 Dec), the eye. Side view: the upper lid is one parabola, HC over the middle, passing the corner (XK, ZK) and running on over the tails to their ends.
# The lower lid of a head is one parabola from the keel at the middle up to the corner. Head = the spindle above the lower lid; tail = the spindle under it and beyond the corner.
STUDY = os.environ.get('BNM_STUDY', '')
CAND = os.environ.get('BNM_CAND', 'A')
PTOP = dict(A=2.6, B=3.4, C=4.5)[CAND]      # round 12: the upper lid is a slightly fuller arc than a parabola, so the working arm has room near the ends under a low crown
HC0 = dict(A=0.295, B=0.282, C=0.267)[CAND]; XK = 0.462; ZK = 0.285                 # outer top over the middle = HC0 + crown (555 mm for the parent); the outer corner of the eye: 575 mm from the middle, 270 mm up
ZLI = 0.285; PLID = 2.0; LH = 0.0598; LM = 0.33957; LR = 0.400; LK = 0.105 / 0.283 ** 2; X0 = 0.283      # round 13: the inner lower lid is one shallow parabolic arc z = LK x^2 through the bottom and the lip (105 mm at 283 mm), 262 mm at the corner
# (round 12, a circle:)      # round 12: the inner lower lid is a circle of radius LR through the bottom; the lip is the point of that circle at X0, just inboard of the front of the arm base      # round 10: the inner lower lid is one hyperbola, z = sqrt(LH^2 + (LM x / XK)^2) - LH: a round bottom, then flanks that run almost straight up to the corner (285 mm at XK). It passes 105 mm at X0 = 260 mm, where the opening begins: the lip lies on the lid itself and the inner skin is parallel to the outer one everywhere
HS = LK * X0 * X0        # round 12: the lip is the point of the circle at X0 (115.5 mm)
BD['simulator']['gel_z'] = [BD['simulator']['water_z'], round(HS - 0.002, 4)]      # round 14: the bath is topped up to 2 mm under the lip (a still bath), which carries more of the small body at the birth
NPL = 2.3                                          # the plan of a head: half width B sqrt(1 - (x / xp)^NPL), xp the plan tip
XCT = 0.30                                         # the tail's own plan line leaves the head's at 400 mm, tangent, and runs to the end
LT = float(os.environ.get('BNM_LT', 0.54)); ZC = 0.062; W_END = 0.050               # the tail: 480 mm behind the lip line; its end closes round the point (0, ZC)
TOP_END = float(os.environ.get('BNM_TE', 0.092)); LIFT = float(os.environ.get('BNM_LIFT', 0.026))      # round 15 (the green line): the top of a tail falls to a low end, the bottom line rises a little toward it
GP_H, GP_B, GP_W = 1.1, 2.3, 6.0                # (round 6) the slope g'(1) of the bottom line of a tail end is GP_B
MAP_CROWN = lambda c_mm: 0.093 + c_mm / 1000 * (32 / 48)             # the variation rule of the study, mapped into the new range
MAP_B = lambda b_mm: b_mm / 1000 + 0.024
ML, MU, NX = 18, 32, 141; M = ML + MU; DN = 3; JH = 5
RS = 0.44; PLL = 1.3; PLA = PLL ** 2; RT = RS * PLL; TSK = 0.00077; SKINF = (RT / 0.90) ** 2 * TSK / 0.0015      # round 22: the skin is printed as a herringbone fold (fine pleats that open in both directions at once and nest in one another): PLL times longer and wider than the printed body, so the young body first unfolds from RS to RT and only then stretches; 0.77 mm instead of 1.3, the same silicone. round 17: ONE tail prints the head. The skin is 1.3 mm and printed at 0.44 of the full size; the grown body is the same silicone, stretched
P_ARC = 2.2; OPEN_W = 0.160; OPEN_C = 0.030; RIM = 0.012      # the work floor inside: z = 105 mm (x / a)^2.2 up to the lip; the opening: 320 mm across, its low edge 30 mm deep, 12 mm of rim
def eye(x, xa, xb, c):      # round 16: the edge of a port is one smooth eye, round toward the lip, narrowing to the corner
    t = (abs(x) - xa) / (xb - xa); return c * t ** 0.25 * (1 - t) ** 0.78 if 0 < t < 1 else 0.0
def smax(a_, b_, e): return 0.5 * (a_ + b_ + np.sqrt((a_ - b_) ** 2 + e * e))
def smin(a_, b_, e): return 0.5 * (a_ + b_ - np.sqrt((a_ - b_) ** 2 + e * e))
class Form:
    def __init__(s, Lp, B, crown, xb=0.0, name='body'):
        s.Lp, s.B, s.crown, s.xb, s.name = Lp, B, crown, xb, name; s.a = Lp / 2; s.hs = HS; s.k = K
        s.dC = crown - PARENT['crown']; s.dB = B - PARENT['B']; s._c = {}; s._w = {}
        lo, hi = s.a, XK + 0.1
        for _ in range(50):
            mid = (lo + hi) / 2
            if s.zl(mid) < s.Ho(mid) - T_W - 0.004: lo = mid
            else: hi = mid
        s.tipx = lo; s.ox1 = s.tipx; s.xp = s.tipx + 0.012; s.xend = s.a + LT
    def Ho(s, x):
        """the outer top line: one parabola over head and tails"""
        u = abs(x) / XK; C_ = HC0 + PARENT['crown']
        if u <= 1: return C_ + s.dC * s.bump(abs(x)) - (C_ - ZK) * u ** PTOP
        # over a tail the top line runs on from the corner with the same slope and eases to 165 mm at the end (one cubic)
        L_ = s.a + LT - XK; t = min((abs(x) - XK) / L_, 1.0); m0 = -PTOP * (C_ - ZK) / XK
        return (2 * t ** 3 - 3 * t * t + 1) * ZK + (t ** 3 - 2 * t * t + t) * L_ * m0 + (-2 * t ** 3 + 3 * t * t) * TOP_END + (t ** 3 - t * t) * L_ * -0.60
    def zl(s, x):
        """the inner lower lid of a head: one parabola from the keel to the corner"""
        return LK * x * x
    def dzl(s, x):
        return 2 * LK * abs(x)
    def sh(s, x):
        """the work floor inside (as round 8): it rises to the lip, 105 mm at x = a, and stays level beside the opening until the lower lid stands higher"""
        return 0.0      # round 10: no separate work floor: the floor of the bowl is the lower lid
    def zr(s, x):
        """the inner floor of a head on the middle line: the higher of the work floor and the lower lid"""
        return max(s.zl(x), s.sh(x))
    def wo(s, x):
        """half width of the opening in the lower lid: its low edge a shallow arc 30 mm deep behind the lip, then 320 mm across, then following the side of the head (12 mm of rim) out to the corner, where the upper lid closes the ring"""
        return eye(x, X0, s.tipx - 0.004, 0.250) if hasattr(s, 'tipx') else 0.0
    def wp(s, x): return 9.0
    def won(s, x):
        s.sec(float(x)); return s._w.get(round(float(x), 6), 0.0)
    def bump(s, x, xb=0.0):
        u = (x - xb) / (s.a - xb) if x >= xb else (xb - x) / (s.a + xb); u = min(max(u, 0.0), 1.0); return (1 - u * u) ** 2
    def close(s, x):
        t = min(max((abs(x) - s.a) / LT, 0.0), 1.0); g = lambda n, d1: min(max((n + 1 - d1) * t ** n + (d1 - n) * t ** (n + 1), 0.0), 1.0)
        return math.sqrt(max(1 - t ** 8, 0.0)), math.sqrt(1 - g(5, GP_B)), 1.0
    def wh(s, x):
        """inner half width of a head: a spindle in plan"""
        return (PARENT['B'] + s.dB * s.bump(x, s.xb)) * math.sqrt(max(1 - (abs(x) / s.xp) ** NPL, 1e-8))
    def laws(s, x, tail=False):
        """inner half width, inner top, inner floor, height of the widest point, wall scale. tail: the spindle under and beyond a head (its own plan line beyond XCT, closed round its end)"""
        u = abs(x); H0 = s.Ho(x) - T_W
        if not tail: return max(s.wh(x), 1e-5), H0, 0.0, ZM_F * H0, 1.0
        f, fb, _ = s.close(x)
        if u <= XCT: W = s.wh(x)
        else:
            h_ = 1e-5; Wc = s.wh(XCT); dWc = (s.wh(XCT + h_) - s.wh(XCT - h_)) / (2 * h_); L = s.xend - XCT; k_ = (Wc + dWc * L - W_END) / L ** 2; d = min(u, s.xend) - XCT
            W = (Wc + dWc * d - k_ * d * d) * math.sqrt(max(1 - (d / L) ** 8, 0.0))
        t_ = min(max((u - s.a - 0.15) / (LT - 0.15), 0.0), 1.0); return max(W, 1e-5), ZC + (H0 - ZC) * f, LIFT * t_ * t_ + (ZC - LIFT * t_ * t_) * (1 - fb), ZC + (ZM_F * H0 - ZC) * f, max(f, 0.05)
    def sec(s, x, wall=True):
        """inner and outer half section at station x: M points each (y, z), floor center to roof center. wall: a head (the spindle above the lower lid; inside, the work floor and the level shelf beside the opening); without: the bare spindle (a tail)"""
        key = (round(x, 6), wall)
        if key in s._c: return s._c[key]
        h = 1e-4; Wi, Hi, zf, zm, f = s.laws(x, not wall); W2, H2, zf2, zm2, f2 = s.laws(x + h, not wall); dW = abs(W2 - Wi) / h; dH = abs(H2 - Hi) / h
        pw = 2 + 2 * f ** 3
        v = np.linspace(0, 1, ML * DN, endpoint=False); u = v ** pw; low = np.column_stack([Wi * (1 - (1 - u) ** pw) ** (1 / pw), zf + u * (zm - zf)])
        pu = 0.8 + 0.2 * (1 - f ** 3); th = np.linspace(0, math.pi / 2, (MU - 1) * DN + 1); up = np.column_stack([Wi * np.cos(th) ** pu, zm + (Hi - zm) * np.sin(th) ** pu]); c = np.vstack([low, up]); c0 = c
        on = np.zeros(len(c)); dzr = 0.0
        if wall:
            nl = ML * DN; K0 = JH * DN; k_ = np.arange(nl)
            def wl(z):
                if z <= zf: return 0.0
                if z < zm: u_ = (z - zf) / (zm - zf); return Wi * (1 - (1 - u_) ** pw) ** (1 / pw)
                sn = min(1.0, ((z - zm) / max(Hi - zm, 1e-9)) ** (1 / pu)); return Wi * max(1 - sn * sn, 0.0) ** (pu / 2)
            zin = s.zr(x); won = min(s.wo(x), max(0.0, wl(zin) - RIM)); s._w[round(x, 6)] = won
            def cut(zc_):
                edge = wl(zc_); ymax = Wi if zc_ < zm else edge
                y = np.where(k_ <= K0, won * k_ / K0, won + (max(ymax, won + 1e-4) - won) * (k_ - K0) / (nl - K0))
                uu = 1 - (1 - np.clip(y / Wi, 0, 1) ** pw) ** (1 / pw); zh = zf + uu * (zm - zf); z = smax(zh, zc_, min(0.003, 0.5 * zc_)) if zc_ > 1e-6 else zh
                lw = np.column_stack([y, z]); upp = up
                if zc_ > zm: th0 = math.asin(min(1.0, ((zc_ - zm) / max(Hi - zm, 1e-9)) ** (1 / pu))); th_ = np.linspace(th0, math.pi / 2, (MU - 1) * DN + 1); upp = np.column_stack([Wi * np.cos(th_) ** pu, zm + (Hi - zm) * np.sin(th_) ** pu])
                o_ = np.zeros(len(lw) + len(upp)); o_[:nl] = (zh < zc_).astype(float); return np.vstack([lw, upp]), o_
            c, _ = cut(zin); zl_ = s.zl(x); c0, on = (cut(zl_) if zin > zl_ + 1e-6 else (c, _)); dzr = abs(s.zl(x + h) - zl_) / h
        d = np.gradient(c0, axis=0); d[0] = [1, 0]; d[-1] = [-1, 0]; nrm_ = np.linalg.norm(d, axis=1)
        for q in range(1, len(d)):
            if nrm_[q] < 1e-9: d[q] = d[q - 1]
        n = np.column_stack([d[:, 1], -d[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
        dn = np.clip(-n[:, 1], 0, 1); t = (T_W - (T_W - KEEL) * dn) * f
        sl = np.abs(n[:, 0]) * dW + np.clip(n[:, 1], 0, 1) * dH + dn * on * dzr; fac = np.minimum(np.sqrt(1 + sl * sl), 1.9)
        o = c0 + n * (t * fac)[:, None]; o[:, 0] = np.maximum(o[:, 0], 0)
        s._c[key] = (c[::DN], o[::DN]); return s._c[key]
    def grid(s):
        _g = np.linspace(-1, 1, 4001); _q = np.abs(_g) * s.tipx; _d = 1 + 2.6 * np.exp(-((_q - X0 - 0.008) / 0.016) ** 2) + 1.2 * np.exp(-((_q - s.tipx) / 0.05) ** 2); _c = np.concatenate([[0], np.cumsum((_d[1:] + _d[:-1]) / 2)]); S = np.interp(np.linspace(0, 1, NX), _c / _c[-1], _g); S = (S - S[::-1]) / 2            # closer stations at the lip and toward the tips
        P = np.zeros((NX, M, 3)); PO = np.zeros((NX, M, 3)); hole = np.zeros(NX, bool)
        for i, sv in enumerate(S):
            x = sv * s.tipx; ci, co = s.sec(x); P[i, :, 0] = x; P[i, :, 1:] = ci; PO[i, :, 0] = x; PO[i, :, 1:] = co; hole[i] = s.won(x) > 0.002
        for i_, sg_ in ((0, -1.0), (NX - 1, 1.0)):      # round 10: the corner is closed: the last ring of both skins runs into one point, the outer one a wall thickness beyond the inner
            zm_ = float(P[i_, :, 2].mean()); P[i_, :, 0] = sg_ * (s.tipx + 0.004); P[i_, :, 1] = 0.0; P[i_, :, 2] = zm_; PO[i_, :, 0] = sg_ * (s.tipx + T_W); PO[i_, :, 1] = 0.0; PO[i_, :, 2] = zm_
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; jj = np.arange(M)[None, :] + 0 * x
        low = jj < ML; spine = low & (y < 0.02); floor = low & (y <= 0.097) & ~spine; bilge = (low | (z < 0.14)) & ~spine & ~floor
        hoop = ~low & (np.abs(x) > s.a - 0.02) & ~bilge; flank = ~low & ~bilge & ~hoop & (z < 0.27)
        Z = np.select([spine, floor, bilge, hoop, flank], [0, 1, 2, 3, 4], 5)
        return P, PO, Z, hole, S * s.tipx
    # numbers
    def stations(s, n=161): return np.linspace(-s.tipx, s.tipx, n)
    def width_below(s, x, zs, outer=True):
        c = s.sec(float(x))[1 if outer else 0]; k_ = int(np.argmax(c[:, 0])); lo = c[:k_ + 1]; z = lo[:, 1] + np.arange(len(lo)) * 1e-9
        return np.where(zs < z[0], 0.0, np.interp(zs, z, lo[:, 0]))
    def float_state(s, Mkg):
        xs = np.linspace(-X0, X0, 161); zs = np.linspace(-KEEL - 0.012, HS, 140); dx = xs[1] - xs[0]; dz = zs[1] - zs[0]; Wd = np.array([s.width_below(x, zs) for x in xs])
        def VB(z0, tp):
            zw = z0 + tp * xs; sub = np.clip((zw[:, None] - zs[None, :]) / dz + 0.5, 0, 1); a_ = (2 * Wd * sub).sum(1) * dz; V = a_.sum() * dx; return V, (a_ * xs).sum() * dx / max(V, 1e-12)
        ar = s.area_cen; xg = float((ar[0] * ar[1][..., 0]).sum() / ar[0].sum()); z0, tp = 0.02, 0.0
        for _ in range(60):
            lo, hi = -KEEL - 0.01, HS
            for _ in range(40):
                mid = (lo + hi) / 2
                if VB(mid, tp)[0] * 1000 < Mkg: lo = mid
                else: hi = mid
            z0 = (lo + hi) / 2; V, xb_ = VB(z0, tp); e = xb_ - xg
            if abs(e) < 2e-6: break
            tp -= e * 0.8
        zmin = float(min(s.sec(0.0)[1][:, 1])); fb = min(HS - (z0 + tp * (-s.a)), HS - (z0 + tp * s.a))
        return dict(z_water=float(z0), draft=float(z0 - zmin), trim_deg=float(math.degrees(math.atan(tp))), sill_freeboard=float(fb), V_L=float(V * 1000), hull_L_to_sill=float(VB(HS, 0)[0] * 1000))
    def inner_volume(s, level):
        xs = np.linspace(-X0, X0, 241); v = 0.0
        for x in xs:
            zr = s.zr(x)
            if zr >= level: continue
            zs = np.linspace(zr, level, 60); v += 2 * np.trapezoid(s.width_below(x, zs, False), zs) * (xs[1] - xs[0])
        return v * 1000
def quad_area(P):
    a_ = P[:-1, :-1]; b_ = P[1:, :-1]; c_ = P[1:, 1:]; d_ = P[:-1, 1:]
    return 0.5 * (np.linalg.norm(np.cross(b_ - a_, d_ - a_), axis=2) + np.linalg.norm(np.cross(b_ - c_, d_ - c_), axis=2)) * 2, (a_ + b_ + c_ + d_) / 4
def form_of(ex=None):
    if ex is None: return Form(name='parent', **PARENT)
    return Form(Lp=ex['Lp_mm'] / 1000 + LP_ADD, B=MAP_B(ex['belly_inner_halfwidth_mm']), xb=ex['plan_shift_mm'] / 1000, crown=MAP_CROWN(ex['crown_mm']), name=ex['name'])
def bowl_old(ex): return BW.Bowl(Lp=ex['Lp_mm'] / 1000, B=ex['belly_inner_halfwidth_mm'] / 1000, xb=ex['plan_shift_mm'] / 1000, crown=ex['crown_mm'] / 1000)
EX = {e['name']: e for e in BD['variation']['examples']}
FORMS = [('parent', None), ('Watcher', EX['Watcher']), ('Listener', EX['Listener']), ('Feeler', EX['Feeler']), ('Sun seeker', EX['Sun seeker'])]
DEPTH = [0.020, 0.010, 0.012, 0.011, 0.0148, 0.0148]; KG_M2 = BW.SIGMA + BW.GEL_FILM_KG / BW.SIL['area_face_m2']
forms = {}; GR = {}
for name, ex in FORMS:
    b = form_of(ex); P, PO, Z, hole, xst = b.grid(); GR[name] = (b, P, PO, hole, xst)
    ar, cen = quad_area(P); hq = (hole[:-1] & hole[1:])[:, None] & (np.arange(M - 1)[None, :] < JH); ar = ar * ~hq; b.area_cen = (ar, cen); A_ = float(ar.sum()); shell = BW.SIGMA * A_ * SKINF; film = BW.GEL_FILM_KG * A_ / BW.SIL['area_face_m2']
    if ex is None: mass = shell + film + BW.KIT_KG
    else: mo = bowl_old(ex).mass(); mass = ex['mass_kg'] - (mo['shell'] + mo['film']) + shell + film      # the tiles of the study, the shell of the new form
    fs = b.float_state(mass); zq = Z[:-1, :-1]; air = np.array([float(ar[zq == q].sum()) * DEPTH[q] for q in range(6)]); cum = np.cumsum(air) / air.sum()
    oxs = np.linspace(X0, b.ox1, 200); ow = np.array([b.won(x) for x in oxs]); oz = np.array([b.zr(x) for x in oxs]); olen = float(np.sum(np.hypot(np.diff(oxs), np.diff(oz))))
    port = dict(kind='an eye shaped opening in the lower lid, from the lip to the corner', lip_z_mm=round(HS * 1000, 1), lip_over_water_mm=round((HS - BD['simulator']['water_z']) * 1000, 1), lip_over_gel_mm=[round((HS - g_) * 1000, 1) for g_ in BD['simulator']['gel_z']],
                width_mm=round(2 * float(ow.max()) * 1000), length_plan_mm=round((b.ox1 - b.a) * 1000), length_on_the_slope_mm=round(olen * 1000), top_z_mm=round(float(oz[-1]) * 1000), low_edge_depth_mm=OPEN_C * 1000,
                slope_at_lip_deg=round(math.degrees(math.atan(b.dzl(X0))), 1), slope_at_top_deg=round(math.degrees(math.atan(b.dzl(b.ox1))), 1), mean_lean_from_upright_deg=round(math.degrees(math.atan((b.ox1 - b.a) / (float(oz[-1]) - HS))), 1),
                roof_overhang_mm=round((b.tipx - b.a) * 1000), tip_x_mm=round(b.tipx * 1000), wo_x=[round(float(v), 4) for v in oxs[::5]], wo_w=[round(float(v), 4) for v in ow[::5]], wp_w=[round(float(b.sec(float(v))[1][:, 0].max()), 4) for v in oxs[::5]], slab_hi=[round(float(b.zr(v)), 4) for v in oxs[::5]], slab_lo=[round(float(b.sec(float(v))[1][JH + 1, 1]), 4) for v in oxs[::5]], roof_in=[round(float(b.sec(float(v))[0][-1, 1]), 4) for v in oxs[::5]])
    oe = PO[-1]; jmx = lambda zc: 2 * max(float(np.max(np.where(PO[i, :, 2] >= b.zr(PO[i, 0, 0]) - 0.02, PO[i, :, 1], 0))) for i in range(NX))
    plan = dict(width_amidships_mm=round(2 * float(PO[NX // 2, :, 1].max()) * 1000), width_at_lip_mm=round(2 * float(b.sec(b.a)[1][:, 0].max()) * 1000), width_at_mid_opening_mm=round(2 * float(b.sec((b.a + b.ox1) / 2)[1][:, 0].max()) * 1000), length_mm=round(2 * float(PO[-1, 0, 0]) * 1000 + 30))
    flat = [x for x in np.linspace(0, b.a, 500) if b.zr(x) < 0.001]; edge_rise = float(np.interp(0.095, b.sec(0.0)[0][:ML, 0], b.sec(0.0)[0][:ML, 1]))
    forms[name] = dict(Lp=b.Lp, a=b.a, xt=round(float(b.tipx), 5), jh=JH, hole=[bool(v) for v in hole], plan=plan, p_arc=P_ARC, B=b.B, xb=b.xb, crown=b.crown, hs=HS, k=K, ml=ML, nx=NX, m=M, P=r4(P.reshape(-1)), PO=r4(PO.reshape(-1)), Z=Z.reshape(-1).tolist(),
                       outer_length=round(2 * float(b.tipx) + 0.03, 4), corner_x=round(float(b.tipx) + 0.015, 4), corner_z=round(float((PO[-1, 0, 2] + PO[-1, -1, 2]) / 2), 4), lid=dict(zli=ZLI, p=PLID, h=LH, m=LM, r=LR, k=LK, x0=X0, xk=XK, zk=ZK, n_plan=NPL), outer_half_width=round(float(PO[..., 1].max()), 4), outer_top=round(float(PO[..., 2].max()), 4), inner_top=round(float(P[..., 2].max()), 4),
                       flat_floor_mm=round(2 * max(flat) * 1000), floor_rise_at_95_mm=round(edge_rise * 1000, 1), port=port,
                       area_m2=round(A_, 4), shell_kg=round(shell, 3), mass_kg=round(mass, 3), air_L=round(BW.AIR_PER_M2 * A_, 2), fill_fractions=[round(float(c), 3) for c in cum],
                       gel_L=[round(float(b.inner_volume(g_)), 2) for g_ in BD['simulator']['gel_z']], hull_L_to_sill=round(fs['hull_L_to_sill'], 2),
                       draft_mm=round(fs['draft'] * 1000, 1), z_water_mm=round(fs['z_water'] * 1000, 1), trim_deg=round(fs['trim_deg'], 2), sill_freeboard_mm=round(fs['sill_freeboard'] * 1000, 1),
                       draft_bowl_design_mm=(ex['draft_mm'] if ex else BD['growth']['float_full']['draft'] * 1000),
                       sensors=(ex['sensors'] if ex else []), features=(ex['features'] if ex else []), pack_mm=(ex['pack_mm'] if ex else BD['fold']['pack_mm']))
    print(name, {k_: v for k_, v in forms[name].items() if k_ not in ('P', 'PO', 'Z', 'features', 'sensors')})
_bp, _P, _PO, _hole, _xst = GR['parent']

# ------------------------------------------------------------------ growth (round 7, 21 Dec): a newborn is a complete small body of the same form, the printed skin stored in flat pleats
# Scale: plan and height s(f) = S0 + (1 - S0) (f - F0) / (1 - F0), f the air fraction, F0 = 0.183 at the mouth (PRESCRIBED: linear in the air).
# The skin area is the printed one at every scale (ratio 1 / s^2). The surplus lies in pleats folded flat on the body, as the pack itself is folded: NP pleats along the body take up the girth,
# MP rings across it take up the length. A flat pleat of overlap w stores 2 w of skin, so w1 = girth (1 - s) / (2 NP) and w2 = length (1 - s) / (2 MP) (COMPUTED from the form).
# What one sees of a flat pleat is a soft step, three layers of wall thick: drawn 9 mm (along) and 7 mm (rings) while the overlap is over 20 mm, fading with the overlap; the page uses the same numbers.
# (A first try with open, wave like pleats needs waves 90 mm deep on a body 224 mm wide for the same area: not a body. Flat pleats are the only form that stores it.)
S0 = 0.44; F0 = 0.183; NP = 8; MP = 3; ST1 = 0.009; ST2 = 0.007; H_EXIT = 0.45; S_DOCK = 0.97
def hull_table(b):
    zs = np.linspace(-KEEL, HS, 34); xs = np.linspace(-X0, X0, 121); acc = np.zeros(len(zs))
    for x in xs:
        w = b.width_below(x, zs); acc += np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) * np.diff(zs))]) * (xs[1] - xs[0])
    return zs, acc * 1000
for name, ex in FORMS:
    b, P_, PO_, hole_, xst_ = GR[name]; mid = PO_[NX // 2]; girth = 2 * float(np.sum(np.linalg.norm(np.diff(mid, axis=0), axis=1))); top = PO_[:, -1]; length = float(np.sum(np.linalg.norm(np.diff(top, axis=0), axis=1)))
    tab_s = [round(float(v), 3) for v in np.unique(np.append(np.linspace(S0, 1.0, 11), RT))]; ov1 = [round(girth * max(RT - sc, 0) / (2 * NP) * 1000, 1) for sc in tab_s]; ov2 = [round(length * max(RT - sc, 0) / (2 * MP) * 1000, 1) for sc in tab_s]
    tab_A = [round(min(1.0, o / 8.0), 3) for o in ov1]; dep = [round(a_ * (ST1 + ST2) * 1000, 1) for a_ in tab_A]
    zs, VL = hull_table(b); M_ = forms[name]['mass_kg']; fl = []
    for f_ in (F0, 0.3, 0.5, 0.75, 1.0):
        sc = S0 + (1 - S0) * (f_ - F0) / (1 - F0); need = M_ / sc ** 3
        if need > VL[-1]: fl.append(dict(f=f_, s=round(sc, 3), state='awash', sill_over_water_mm=0.0, draft_mm=round(sc * (HS + KEEL) * 1000, 1)))
        else:
            z = float(np.interp(need, VL, zs)); fl.append(dict(f=f_, s=round(sc, 3), state='boat', sill_over_water_mm=round(sc * (HS - z) * 1000, 1), draft_mm=round(sc * (z + KEEL) * 1000, 1)))
    s_boat = (M_ / VL[-1]) ** (1 / 3); f_boat = F0 + (s_boat - S0) / (1 - S0) * (1 - F0)
    forms[name]['grow'] = dict(s=tab_s, A=tab_A, depth_mm=dep, overlap_along_mm=ov1, overlap_rings_mm=ov2, girth_mm=round(girth * 1000), length_mm=round(length * 1000)); forms[name]['hull'] = dict(z=[round(float(v), 4) for v in zs], L=[round(float(v), 3) for v in VL]); forms[name]['float_ages'] = fl
    forms[name]['boat_from'] = dict(s=round(float(s_boat), 3), f=round(float(f_boat), 3))
    print(name, 'girth', girth, 'length', length, 'overlap along', ov1[0], 'rings', ov2[0], 'boat from s', round(float(s_boat), 3)); print('   float', fl)
_F = forms['Feeler']; _pt = dict(forms['parent']['port']); _pt['height_mm'] = round((forms['parent']['inner_top'] - HS) * 1000); _ex_w = 2 * _F['outer_half_width'] * S0; _ex_h_stand = (_F['outer_top'] + KEEL) * S0; _ex_h = _ex_h_stand * H_EXIT
GROWTH2 = dict(rule='scale s = S0 + (1 - S0)(f - F0)/(1 - F0), f the air fraction (PRESCRIBED, linear). The overlap of the flat pleats from the constant skin area (COMPUTED); the step drawn is three layers of wall (ASSUMED 9 and 7 mm). Height: inside the bowl the body lies at half of the proportional height; each section stands as it comes out, as far as the roof of the port above allows (PRESCRIBED).',
               s0=S0, f0=F0, np=NP, mp=MP, st1=ST1, st2=ST2, h_exit=H_EXIT, s_dock=S_DOCK, f_dock=round(F0 + (S_DOCK - S0) / (1 - S0) * (1 - F0), 3),
               area_ratio_at_start=round((RT / S0) ** 2, 2), s_taut=round(RT, 3), pleat_len=PLL, stretch_full=round(1 / RT, 2), skin_full_mm=round(TSK * 1000 * RT ** 2, 2), air_full_kPa=round(2 * 0.34e6 * (RT ** -2 - RT ** 4) * 2 * TSK * RT ** 2 / 0.20 / 1000, 1), pleat_spacing_at_start_mm=[round(_F['grow']['girth_mm'] * S0 / NP), round(_F['grow']['length_mm'] * S0 / MP)], pleat_overlap_at_start_mm=[_F['grow']['overlap_along_mm'][0], _F['grow']['overlap_rings_mm'][0]], open_wave_depth_mm=90,
               exit=dict(length_mm=round(_F['outer_length'] * S0 * 1000), width_mm=round(_ex_w * 1000), height_mm=round(_ex_h * 1000), height_standing_mm=round(_ex_h_stand * 1000),
                         port_width_mm=_pt['width_mm'], port_height_mm=_pt['height_mm'], clear_a_side_mm=round((_pt['width_mm'] - _ex_w * 1000) / 2), clear_above_mm=round(_pt['height_mm'] - _ex_h * 1000), clear_above_if_standing_mm=round(_pt['height_mm'] - _ex_h_stand * 1000),
                         standing_estimate_N=round(0.5 * 1000 * (_F['outer_length'] * S0 * _ex_w * 0.8) * 0.035 * 9.81 * (math.sin(math.radians(55)) + 0.3 * math.cos(math.radians(55))), 1)))
print('growth2', json.dumps(GROWTH2)[:1500])
# the parent body standing on the floor with gel to the water level: what the head presses on the floor
_ws = np.linspace(-X0, X0, 161); _zz = np.linspace(-KEEL, BD['simulator']['water_z'], 80); _disp = sum(2 * np.trapezoid(_bp.width_below(x, _zz), _zz) for x in _ws) * (_ws[1] - _ws[0]) * 1000
HEAD_FLOOR_N = round(float(forms['parent']['shell_kg'] + BW.GEL_FILM_KG * forms['parent']['area_m2'] / BW.SIL['area_face_m2'] + forms['parent']['gel_L'][0] - _disp) * 9.81, 1)
print('parent on the floor: gel L', forms['parent']['gel_L'], 'displaced L', _disp, 'floor load N', HEAD_FLOOR_N)

# ------------------------------------------------------------------ the tail: the same spindle on the other side of the seam plane, closed round its end.
# Frame of the tail: the sill line of the port at x = 0, the tail at x < 0, facing +x; its belly reaches to x = +K (hs + keel) under the head.
# Round 8: the cut between head and tail is the floor arc of the head. Under the head the tail is a wedge whose deck lies 1.5 mm under the outer floor of the head;
# in the deck the same eye shaped opening (the arm stands in it); beyond the tip of the head the tail is the whole spindle.
WLV = BD['simulator']['water_z']; NK = 120; MT1 = 46; MT2 = 22; MT = MT1 + MT2; XTIP = _bp.a + LT
def tail_sec(x): return _bp.sec(float(x), False)[1]
def tail_point(j, x): return tail_sec(x)[j]
def deck_z(x):
    h_ = 1e-4; dz = (_bp.zl(x + h_) - _bp.zl(x)) / h_; return _bp.zl(x) - KEEL * min(math.sqrt(1 + dz * dz), 1.9) - GAP
lo, hi = 0.0, _bp.a
for _ in range(40):
    mid = (lo + hi) / 2
    if deck_z(mid) < -KEEL + 0.025: lo = mid
    else: hi = mid
XFOOT = hi                                           # the nose of the wedge: where it is 25 mm thick
def resamp(pl, n):
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pl, axis=0).T))]); t = np.linspace(0, L[-1], n); return np.column_stack([np.interp(t, L, pl[:, 0]), np.interp(t, L, pl[:, 1])])
# round 16: a tail is the spindle, cut once by the lower lid of the head. No collar, no shoulder, no steps: the deck runs on beyond the corner until it meets the top line.
_xo = next(x for x in np.linspace(X0, _bp.tipx, 1200) if deck_z(float(x)) >= WLV + 0.010)      # the opening in the deck begins 10 mm over the water
def tail_wo(x): return max(min(eye(x, _xo, _bp.tipx - 0.010, 0.240), _bp.won(x) - 0.005 if x < _bp.tipx else 9.0), 0.0)
_xT = next(x for x in np.linspace(_bp.tipx - 0.02, XTIP, 4000) if deck_z(float(x)) >= float(tail_sec(float(x))[-1, 1]) - 0.0004); _sT = tail_sec(float(_xT)); _capT = float(np.interp(float(_sT[-1, 1]) - 0.0004, _sT[int(np.argmax(_sT[:, 0])):, 1], _sT[int(np.argmax(_sT[:, 0])):, 0]))
def tail_ring(x):
    sec = tail_sec(x); zd = deck_z(x); top = float(sec[-1, 1])
    if zd >= top - 0.0004:      # beyond the cut: the same points, the last ones over the crown; their share of the ring eases from the width of the cut to an even share, so no groove shows
        L_ = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(sec, axis=0).T))]); u_ = min((x - _xT) / 0.10, 1.0); u_ = u_ * u_ * (3 - 2 * u_); cap = min(_capT, 0.5 * L_[-1]) * (1 - u_) + L_[-1] * MT2 / MT * u_; t = np.concatenate([np.linspace(0, L_[-1] - cap, MT1), np.linspace(L_[-1] - cap, L_[-1], MT2 + 1)[1:]]); return np.column_stack([np.interp(t, L_, sec[:, 0]), np.interp(t, L_, sec[:, 1])]), None
    k_ = max(1, int(np.argmax(sec[:, 1] > zd))); t_ = (zd - sec[k_ - 1, 1]) / max(sec[k_, 1] - sec[k_ - 1, 1], 1e-9); pc = sec[k_ - 1] + t_ * (sec[k_] - sec[k_ - 1]); w = min(tail_wo(x), max(0.0, pc[0] - 0.012))
    # the edge between hull and deck is rounded over 9 mm
    hull = np.vstack([sec[:k_], pc]); L_ = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(hull, axis=0).T))]); r_ = min(0.009, 0.4 * (pc[0] - w), 0.4 * L_[-1]); pa = np.array([np.interp(L_[-1] - r_, L_, hull[:, 0]), np.interp(L_[-1] - r_, L_, hull[:, 1])]); pb = np.array([pc[0] - r_, zd])
    n_r = 7; t = np.linspace(0, 1, n_r)[:, None]; arc = (1 - t) ** 2 * pa + 2 * t * (1 - t) * pc + t ** 2 * pb; body = resamp(np.vstack([hull[L_ < L_[-1] - r_ - 1e-6], pa]), MT1 - n_r + 1); deck = np.column_stack([np.linspace(pb[0], w, MT2 + 1)[1:], np.full(MT2, zd)])
    return np.vstack([body[:-1], arc, deck]), (w, zd)
SK = np.sin(np.linspace(0, 1, NK + 1) * math.pi / 2); xs_t = XFOOT + (XTIP - XFOOT) * SK; rings = []; lipP = []
for x in xs_t:
    r, dk = tail_ring(float(x)); rings.append(np.column_stack([np.full(MT, -(x - _bp.a)), r]))
    if dk and dk[0] > 0.002: lipP.append([-(x - _bp.a), dk[0], dk[1]])
for r_ in rings:      # the nose under the head ends in an arc, not in a straight edge
    d_ = tail_foot = (_bp.a - XFOOT); f_ = np.clip((r_[:, 0] - (d_ - 0.07)) / 0.07, 0, 1); r_[:, 0] -= 0.055 * f_ * (r_[:, 1] / 0.17) ** 2
nose = rings[0].copy(); nose[:, 2] = nose[:, 2].mean(); nose[:, 0] += 0.006; rings = [nose] + rings
V = np.vstack([np.vstack([r, r * [1, -1, 1]]) for r in rings]); T = []
for k_ in range(len(rings) - 1):
    for j in range(MT - 1):
        for sg in (0, 1):
            a_ = k_ * 2 * MT + sg * MT + j; b_ = a_ + 1; c_ = a_ + 2 * MT; d_ = c_ + 1; T += ([[a_, c_, b_], [b_, c_, d_]] if sg == 0 else [[a_, b_, c_], [b_, d_, c_]])
T = np.array(T, int); tri = V[T]; area_tail = float(np.sum(np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)) / 2)
lipL = [[round(float(v), 4) for v in p] for p in lipP] + [[round(float(p[0]), 4), round(float(-p[1]), 4), round(float(p[2]), 4)] for p in lipP[::-1]]
WLv = BD['simulator']['water_z']
def tail_top(x): return min(deck_z(x), float(tail_sec(x)[-1, 1]))
def tail_volume(zcut=None):
    v = 0.0; xs = np.linspace(XFOOT, XTIP, 600)
    for xa, xb_ in zip(xs[:-1], xs[1:]):
        x = (xa + xb_) / 2; sec = tail_sec(x); k_ = int(np.argmax(sec[:, 0])); top = tail_top(x)
        if zcut is not None: top = min(top, zcut)
        if top <= sec[0, 1]: continue
        zz = np.linspace(sec[0, 1], top, 80); lo = sec[:k_ + 1]; up = sec[k_:][::-1]
        w = np.where(zz <= sec[k_, 1], np.interp(zz, lo[:, 1] + np.arange(len(lo)) * 1e-9, lo[:, 0]), np.interp(zz, up[:, 1] + np.arange(len(up)) * 1e-9, up[:, 0])); v += 2 * np.trapezoid(w, zz) * (xb_ - xa)
    return v
sub_new = tail_volume(WLv); vol_new = tail_volume()
SC = 2e-5; qv = np.round(V / SC).astype(np.int16)
tail = dict(n=len(V), nk=NK, mt=MT, scale=SC, v=base64.b64encode(qv.tobytes()).decode(), t=base64.b64encode(T.astype(np.uint16).tobytes()).decode(), lip=lipL,
            area_m2=round(area_tail, 4), volume_L=round(float(vol_new) * 1000, 2), submerged_L=round(float(sub_new) * 1000, 2), foot_x=round(_bp.a - XFOOT, 4), lean_k=K,
            deck_low_point_over_water_mm=round((min(p[2] for p in lipP) - WLv) * 1000, 1), nose_thickness_mm=25)
prof = []
for x in np.arange(-LT, tail['foot_x'] + 1e-6, 0.006):
    sec = tail_sec(_bp.a - x); prof.append([round(float(x), 4), round(float(sec[:, 1].min()), 4), round(tail_top(_bp.a - x), 4), round(float(sec[:, 0].max()), 4)])
tail['prof'] = prof; tail['length'] = LT; tail['length_overall'] = round(LT + tail['foot_x'], 4)
# Masses. The Quilted tail weighed 8.27 kg with a store of 1.02 kg and displaced 6.7 kg. This hull displaces more (it is fuller, and its belly reaches under the head),
# and a dry bowl (cell 1) wants to float: at the docked height it displaces DISP_HEAD liters and weighs only its shell. Two tails hold it down through the seam.
# So the steel under the arm base is sized here: each tail, with empty pouches, presses on the floor with 1.15 times half of that lift.
sub_kg = float(sub_new) * 1000; DISP_HEAD = float(_disp); lift_dry = (DISP_HEAD - forms['parent']['mass_kg']) * 9.81; need_N = 1.15 * lift_dry / 2
base_kg = 8.27 - 1.02 - 1.91                       # shell, arm, kits of the Quilted tail, without its store and without its steel
steel_kg = sub_kg + need_N / 9.81 - base_kg; empty_kg = base_kg + steel_kg
tail.update(mass_kg=round(empty_kg, 2), mass_empty_kg=round(empty_kg, 2), steel_kg=round(steel_kg, 2), steel_old_kg=1.91, buoyancy_kg=round(sub_kg, 2), buoyancy_old_kg=6.7,
            floor_load_N=round((empty_kg - sub_kg) * 9.81, 1), dry_bowl_lift_N=round(lift_dry, 1), dry_bowl_displaced_L=round(DISP_HEAD, 2), hold_down_factor=1.15, head_floor_load_N=HEAD_FLOOR_N)
_ml = lipL[:len(lipP)]; _mk = [_ml[int(round(u * (len(_ml) - 1)))] for u in (0.1, 0.3, 0.5, 0.7, 0.9)]      # nine steel disks round the opening of the deck
tail['magnets'] = [[p[0], round(sg * (p[1] + 0.012), 4), p[2]] for sg in (1, -1) for p in _mk][:9]
def _endr():
    d = LT - 0.006; sec = tail_sec(_bp.a + d); zc = float(sec[int(np.argmax(sec[:, 0])), 1]); e = LT - d
    return dict(side_top=round((float(sec[-1, 1]) - zc) ** 2 / (2 * e) * 1000), side_bottom=round((zc - float(sec[0, 1])) ** 2 / (2 * e) * 1000), plan=round(float(sec[:, 0].max()) ** 2 / (2 * e) * 1000))
tail['end_radius_mm'] = _endr()
# the move out along the axis: the deck under the lower lid, and the collar in the opening (round 9)
_co = 9.0; _cc = 9.0
for x in np.linspace(XFOOT, _bp.tipx - 0.002, 120):
    for d in np.linspace(0.002, 0.6, 150):
        if x + d >= _bp.tipx: break
        _co = min(_co, deck_z(x + d) + GAP - min(deck_z(x), float(tail_sec(x)[-1, 1])))
tail['clear_out_mm'] = round(_co * 1000, 1)
print('tail', {k_: v for k_, v in tail.items() if k_ not in ('v', 't', 'prof')})

# ------------------------------------------------------------------ the arm (Quilted page convention, quilt.json arm; joint ranges as pentest.py)
arm = dict(Q['arm']); XD = 0.032; ARM_FWD = LP_ADD / 2      # the belly of the tail reaches under the head: the arm base moves forward by half of what the head grew, so the two bases stand as far apart as before (725 mm)
arm['base_tail'] = [round(Q['base'][0] - XD + ARM_FWD, 4), 0.0, Q['base'][2]]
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
FEED['head'] = job(head_mL, 1); FEED['tail_shell'] = job(tail_shell_mL)
FEED['head_kg'] = head_kg; FEED['tail_shell_kg'] = round(tail_shell_kg, 3)
# The feed of a tail (round of 21 Dec: first principles). Two soft pouches, component A and component B, lie in the stern of the tail. One motor turns one shaft with two equal
# gear pump heads: the ratio is 1 to 1 by geometry. Two hoses run up the arm to the one static mixer at the tool. Nothing else.
# Why no plunger: a plate that pushes two pistons needs the barrel and, behind it, the rods: twice the stroke in length. See plunger_alternative.
MARGIN = 1.10; need = head_mL / 2                                   # mL of one component in one tail: one filling prints one head
pouch_mL = math.ceil(need * MARGIN / 10) * 10
DISP = 0.30                                                                              # mL per turn of one pump head (ASSUMED: a small external gear pump)
qc = Qf * 6e7 / 2; dp = feed['DS30']['total_kPa'] * 1000; eta = 0.5                      # eta ASSUMED (viscous losses at 20 Pa s)
torque = 2 * dp * DISP * 1e-6 / (2 * math.pi) / eta
FEED['pouch'] = dict(count_per_tail=2, each_mL=pouch_mL, need_each_mL=round(need), margin=MARGIN, both_jobs=False, kg_full=round(2 * pouch_mL * SG30 / 1000, 2),
                     refill='none during the run: the two pouches of a tail are filled once, before the run, one filling prints one head')
tail['mass_full_kg'] = round(tail['mass_empty_kg'] + FEED['pouch']['kg_full'], 2); tail['floor_load_full_N'] = round((tail['mass_full_kg'] - tail['buoyancy_kg']) * 9.81, 1)
FEED['pump'] = dict(kind='two equal gear pump heads on one shaft, one motor (ratio 1 to 1 by geometry)', disp_mL_rev=DISP, each_mL_min=round(qc, 3), rpm=round(qc / DISP, 2),
                    dp_kPa=feed['DS30']['total_kPa'], efficiency=eta, torque_Nm=round(torque, 3), motor_Nm=0.4, torque_margin=round(0.4 / torque, 1), reduction='none (direct drive)',
                    power_mW=round(dp * Qf * 1000, 1), assumed='displacement 0.30 mL per turn, efficiency 0.5 and a NEMA 17 class motor of 0.4 N m are ASSUMED')
def plunger(bore_mm, mL):
    A_ = math.pi / 4 * bore_mm ** 2; stroke = mL * 1000 / A_; F = 2 * A_ * 1e-6 * dp; screw_N = 2 * math.pi * 0.4 * 0.3 / 0.002
    return dict(bore_mm=bore_mm, piston_area_mm2=round(A_), each_mL=mL, stroke_mm=round(stroke), overall_length_mm=round(2 * stroke + 60), force_on_plate_N=round(F), lead_mm=2,
                screw_force_direct_N=round(screw_N), reduction=round(F / screw_N, 1), plate_travel_mm_h=round(qc * 1000 / A_ * 60, 1))
FEED['plunger_alternative'] = dict(why_not='two barrels, one plate, one lead screw: the plate and its rods need the stroke once more behind the barrels; the tail is 480 mm long and tapers, and the arm stands on its middle line',
                                   for_both_jobs=plunger(66, pouch_mL), for_the_head_only=plunger(66, round(head_mL / 4 * MARGIN)), thin=plunger(40, round(head_mL / 4 * MARGIN)),
                                   assumed='screw efficiency 0.3 and motor 0.4 N m ASSUMED')
FEED['pause'] = 'the mixed silicone sits ' + str(FEED['residence_s']) + ' s in the mixer while printing; neighbor lines of a panel follow each other within minutes, under the pot life of 45 min. A pause longer than the pot life costs one mixer (0.59 mL): the mixer is the one consumable, one per job, changed by hand between jobs (open)'
# the pouch as drawn: a pillow in the stern, one on each side of the middle plane; its section is an ellipse inside the skin of the tail, its height set so that it holds pouch_mL
PD0, PD1 = 0.19, LT - 0.035; PZ0 = 0.035                                  # the pouches lie on a shelf 62 mm over the keel: the pump and its motor stand under their front end
def pouch_rings(hk, n=20, nr=16):
    R = []; vol = 0.0; prev = None
    for i in range(n + 1):
        u = i / n; d = PD0 + (PD1 - PD0) * u; sec = tail_sec(_bp.a + d); zb = float(sec[:, 1].min()); zt = min(float(sec[:, 1].max()), tail_top(_bp.a + d))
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
# the line the underside of the raft follows: on the gel inside the bowl (69.6 mm, the study), up the end wall where that stands higher, over the sill, down to the float level outside (the study's descent, moved to the new sill)
_sx = np.array(BD['_path']['x']); _sz = np.array(BD['_path']['z']); _gelz = float(np.median(_sz[(np.abs(_sx) < 0.1)]))
PATH_X = [round(float(x), 4) for x in np.linspace(-0.8, 1.7, 560)]
_fa = forms['Feeler']['float_ages'][0]; KEEL_OUT = BD['simulator']['water_z'] - _fa['draft_mm'] / 1000          # where the keel of the small body floats outside
_sm = lambda u: u * u * (3 - 2 * u)
WG = 0.095; DENS = 0.88; STERN0 = -0.133; TIP_END = 0.024      # round 15: the gathered body in the bowl: 200 mm wide, at 0.80 of the length; its stern begins at -155 mm and the arm can follow it to +33 mm
ZFLOAT = round((HS - 0.002) - forms['Feeler']['mass_kg'] / (1000 * 0.75 * 2 * WG * DENS * S0 * forms['Feeler']['outer_length']), 4)      # the draft of the gathered body in the gel: weight over the plan (shape factor 0.75 ASSUMED)
PATH_Z = [round(float(HS if x < -X0 else max(ZFLOAT, _bp.zr(x) + 0.003) if x <= X0 else HS + 0.003 + (KEEL_OUT - HS - 0.003) * _sm(min(1.0, (x - X0) / 0.26))), 4) for x in PATH_X]
# the passage (round 9, computed from the forms; the body itself is prescribed): lying low, under the upper lid from the lip to the corner, its shoulders under the rims of the lower lid where the opening is narrower than the body
WID_IN = 0.10; _pz = lambda x: float(np.interp(x, PATH_X, PATH_Z)); _wb = WID_IN; _ul = 9.0; _xs = np.linspace(X0 + 0.002, _bp.tipx - 0.002, 320)
for x in _xs: _ul = min(_ul, float(_bp.sec(float(x))[0][-1, 1]) - _pz(x) - _ex_h)
_wide = float(np.sum([_bp.won(float(x)) >= _wb for x in _xs]) * (_xs[1] - _xs[0])); _open95 = float(np.sum([_bp.won(float(x)) >= 0.095 for x in _xs]) * (_xs[1] - _xs[0]))
GROWTH2['exit'].update(length_in_mm=420, under_lid_mm=round(_ul * 1000), width_in_mm=round(2 * WID_IN * 1000), clear_a_side_in_mm=round((_pt['width_mm'] - 2 * WID_IN * 1000) / 2), wide_length_mm=round(_wide * 1000), opening_over_190_mm=round(_open95 * 1000), slope_lid_deg=round(math.degrees(math.atan(_bp.dzl(_bp.tipx))), 1))
LEN_IN = 0.21             # round 9: inside the bowl the small body is 500 mm long (it lies between the two arms); it comes to the full length of the start scale as it leaves
_ps = np.concatenate([[0], np.cumsum(np.hypot(np.diff(PATH_X), np.diff(PATH_Z)))]); _sof = lambda x: float(np.interp(x, PATH_X, _ps)); STERN_OUT = _bp.tipx + 0.015 + 0.03
ADV_TOTAL = round(_sof(STERN_OUT) - _sof(STERN0), 3); EXIT_X = round(STERN_OUT + S0 * forms['Feeler']['outer_length'] / 2, 3)      # the stern ends 30 mm beyond the corner of the head
out = dict(
    about='Born, Not Made, Whole process page data (20 Dec 2026). Generated by gen_geom.py from the bowl study, quilt.json and arm.json; frame of a bowl: x fore and aft, z up, meters, z = 0 on the inner floor.',
    water_z=S['water_z'], tank_floor_z=S['tank_floor_z'], gel_z=S['gel_z'], ring=r4(BW.RING), ring_top=BW.RING_TOP, ring_sill_w=BW.RING_SILL_W,
    forms=forms, tail=tail, arm=arm, feed=FEED, epoxy_total_mL=round(epoxy_total),
    birth=dict(path_x=PATH_X, path_z=PATH_Z, len_in=LEN_IN, wid_in=WG, exit_x=EXIT_X, stern_out=round(STERN_OUT, 4), adv_total=ADV_TOTAL, adv_push=round(_sof(TIP_END) - _sof(STERN0), 3), stern0=STERN0, dens=DENS, tip_end=TIP_END, z_float=ZFLOAT, adv_lip=round(_sof(X0 + 0.02) - _sof(STERN0), 3), keel_out=round(KEEL_OUT, 4), x0=round(-0.2305, 4), draw_extra=round(_bp.a - 0.2055, 4), cross=BD['_cross_curve'], strokes=S['birth']['strokes'], push_tip_x=S['birth']['push_tip_x'], push_tip_z=S['birth']['push_tip_z'],
               raft=S['birth']['raft'], exit_fraction=S['birth']['exit_fraction'], push_max_N=3.75, pull_max_N=3.29, payload_N=4.91, push_distance_mm=264, inside_after_mm=177),
    stages=S['growth_stages'], growth=dict(rule=BD['growth']['rule'], time=BD['growth']['time_to_stage_min'], course=BD['_course'], milestones=BD['growth']['rule']['milestones'], growth_stages=BD['growth']['stages']),
    fold=BD['fold'], two_arms=dict(base_x=S['tail_A']['arm_base'][0], overlap=BD['two_arms']['overlap'], collision=BD['two_arms']['collision']),
    growth2=GROWTH2,
    reach=BD['reach_rz'], parent_trim=BD['exit']['parent_trim'], sill=BD['exit']['sill'], zones=BD['exit']['zones_in_fill_order'], air_total_L=BD['exit']['air_total_L'],
)

# ------------------------------------------------------------------ round 10: the forces of the birth, estimated (a chain model; the body itself is prescribed)
# The gathered body is a limp chain of even weight along the path. In the gel it floats where the gel is deep enough; toward the lip the floor arc rises through the gel, the chain grounds,
# and each grounded piece needs (weight - buoyancy)(sin slope + mu cos slope). Past the lip the pieces hang down into the water and pull forward until the water carries them.
CORD_D = 0.050; CORD_P = 3500.0      # the cord: 50 mm wide, 3.5 kPa (ASSUMED); a sleeve that grows from the stern pushes with about half of pressure times area (Hawkes et al. 2017)
def gath(x): t = min(max((x - 0.28) / 0.20, 0.0), 1.0); return t * t * (3 - 2 * t)
def birth_force(mu):
    """push at the stern against the way of the stern: limp chain on the path, local width and length by gath(x)"""
    xs = np.linspace(-0.5, 1.6, 2101); zf_ = np.interp(xs, PATH_X, PATH_Z); ss = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(zf_)))]); sl = np.gradient(zf_, xs); g_ = 9.81
    Fe = forms['Feeler']; L_ = S0 * Fe['outer_length'] / 2; M_ = Fe['mass_kg']; u = np.linspace(-1, 1, 401); w = np.sqrt(np.clip(1 - np.abs(u) ** 2.3, 0, 1)) * 0.8 + 0.2; w /= np.trapezoid(w, u); du = u[1] - u[0]; W1 = S0 * Fe['outer_half_width']; out_ = []
    for st in np.arange(STERN0, 0.33, 0.004):
        s_ = float(np.interp(st, xs, ss)); F = 0.0; nl = 0.0; no = 0
        for i in range(400):
            x = float(np.interp(s_, ss, xs)); z = float(np.interp(x, xs, zf_)); th = math.atan(float(np.interp(x, xs, sl))); e = gath(x); d = du * L_ * (DENS + (1 - DENS) * e); no += x > X0
            hw = (WG + (W1 - WG) * e) * min(1.0, w[i] / w.max() * 1.05); dep = max((HS - 0.002 if x < X0 else WLv) - z, 0.0); n = max(M_ * g_ * w[i] * du - 1000 * g_ * 0.75 * 2 * hw * dep * d, 0.0)
            F += n * (math.sin(th) + (mu * math.cos(th) if x < 0.32 else 0.0)); s_ += d
        out_.append((float(st), F, no / 400))
    arm_ = max(f for x, f, o in out_ if x <= TIP_END); cord_ = max(f for x, f, o in out_ if x > TIP_END); free_ = next((x, o) for x, f, o in out_ if x > TIP_END and f <= 0)
    return dict(arm=round(arm_, 2), cord=round(cord_, 2), self_from_x_mm=round(free_[0] * 1000), out_then=round(free_[1], 2), curve=[[round(x, 3), round(f, 2)] for x, f, o in out_[::3]])
_bf = {str(mu): birth_force(mu) for mu in (0.2, 0.3, 0.5)}
out['birth']['force'] = dict(model='limp chain on the path; shape factor 0.75 of the buoyancy and the friction of wet silicone on wet silicone ASSUMED', by_mu=_bf, payload_N=4.905, cord=dict(d_mm=50, p_kPa=3.5, push_N=round(0.5 * CORD_P * math.pi * CORD_D ** 2 / 4, 2), longest_mm=round((_sof(X0 + 0.02) - _sof(TIP_END)) * 1000)),
                             weight_N=round(forms['Feeler']['mass_kg'] * 9.81, 1), slope_at_lip_deg=round(math.degrees(math.atan(_bp.dzl(X0))), 1))
print('birth force', json.dumps(out['birth']['force']))
# ------------------------------------------------------------------ round 10: the step between the skins (study only): what a solid keel would add
_vf = 0.0; _xs2 = np.linspace(-_bp.tipx, _bp.tipx, 400); _gmax = 0.0
for x in _xs2:
    za, zb_ = _bp.zl(float(x)), _bp.zr(float(x))
    if zb_ <= za + 1e-5: continue
    zz = np.linspace(za, zb_, 30); w = _bp.width_below(float(x), zz - KEEL, True); _vf += 2 * np.trapezoid(np.maximum(w - _bp.won(float(x)), 0.0), zz) * (_xs2[1] - _xs2[0]); _gmax = max(_gmax, zb_ - za)
out['forms']['parent']['step'] = dict(solid_keel_extra_mL=round(_vf * 1e6), largest_gap_mm=round(_gmax * 1000), extra_print_h_two_arms=round(_vf * 1e6 / (Qf * 6e7) / 2 / 60, 1), extra_kg=round(_vf * 1e3 * SG30, 2))
print('step', out['forms']['parent']['step'])
# ------------------------------------------------------------------ round 10: the fold pack of the present head against reach, floor and gel (the page still draws the pack of the study)
_Ff = forms['Feeler']; _tdw = (head_mL / 1e6) / _Ff['area_m2']; _Lf = _Ff['grow']['length_mm'] / 1000; _Wf = _Ff['grow']['girth_mm'] / 2000; _opts = []
for M_ in (3, 4, 5):
    for K_ in (2, 3, 4):
        pl_, pw_, H_ = _Lf / M_, _Wf / K_, M_ * K_ * 2 * _tdw; z0_ = _bp.zl(pl_ / 2) + 0.002
        _opts.append(dict(along=M_, across=K_, layers=2 * M_ * K_, pack_mm=[round(pl_ * 1000), round(pw_ * 1000), round(H_ * 1000)], bottom_mm=round(z0_ * 1000), top_mm=round((z0_ + H_) * 1000), length_ok=bool(pl_ <= 0.230), width_ok=bool(pw_ <= 0.318), height_ok=bool(z0_ + H_ <= HS - 0.013)))
_best = min([o for o in _opts if o['length_ok'] and o['width_ok']], key=lambda o: o['top_mm'])
GELP = round(HS - 0.002, 4); out['gel_z'] = [S['water_z'], GELP]; out['forms']['parent']['gel_L'] = [round(float(_bp.inner_volume(g_)), 2) for g_ in out['gel_z']]
if _best['height_ok']:
    _fd = dict(BD['fold']); _fd['pack_mm'] = [float(v) for v in _best['pack_mm']]; _fd['layers'] = _best['layers']; _fd['pack_z0_mm'] = _best['bottom_mm']; _ta = dict(_fd['two_arms']); _ta['pack_x_mm'] = [-_best['pack_mm'][0] / 2, _best['pack_mm'][0] / 2]; _fd['two_arms'] = _ta; out['fold'] = _fd
# round 16: ONE crease pattern. The seams of the double wall run from corner to corner (32 at the middle); four of them are the creases that divide the ring into floor, side, roof, side. Folded flat on these four
# the body is a strip of 4 panels, one on the other; three creases across fold the strip in four, the stern at the bottom, the bow on top: 16 panels. Printed in this folded state: skin 1.5 mm, 0.5 mm of gel, skin 1.5 mm, and 1.0 mm of gel to the next panel (ASSUMED),
# so that only the seams and the folds touch. Printed at 0.90 of the full size: the air stretches the skin by the rest.
PIT = (2 * TSK + 0.0005 + 0.0010) * PLA; SKN = (2 * TSK + 0.0005) * PLA; _len = _Ff['grow']['length_mm'] / 1000 * RS; _gir = _Ff['grow']['girth_mm'] / 1000 * RS; POD_T = 0.012; POD_LAYER = 7; NSEG = 3      # the second length is turned over by the first fold, so there the floor panel is the uppermost of the four
# round 17: one arm lays every panel, so every panel lies in the reach of the one arm (data/one_arm_window.json: height, near edge, far edge, for half widths up to 125 mm) and on the bowl floor.
_WN = np.array(json.load(open(os.path.join(HERE, 'data', 'one_arm_window.json')))); _win = lambda z: (float(np.interp(z, _WN[:, 0], _WN[:, 1])), float(np.interp(z, _WN[:, 0], _WN[:, 2])))
_z = 0.014; _zs = []; _eg = []
for k_ in range(NSEG):
    top_ = _z + 3 * PIT + SKN + (POD_T - SKN if k_ == 1 else 0.0); n_, f_ = _win(top_); fl_ = 9.0 if k_ == 0 else math.sqrt(max(_z - 0.002, 0) / LK) - 0.002; _zs.append(_z); _eg.append([max(n_, -fl_) + 0.001, min(f_, fl_) - 0.001]); _z = top_ + 0.0010
_ptop = _z - 0.0010
for k_ in range(NSEG - 1):      # two lengths that meet at a fold end at the same place: far, near, far, near
    if k_ % 2 == 0: v_ = min(_eg[k_][1], _eg[k_ + 1][1]); _eg[k_][1] = _eg[k_ + 1][1] = v_
    else: v_ = max(_eg[k_][0], _eg[k_ + 1][0]); _eg[k_][0] = _eg[k_ + 1][0] = v_
_sum = sum(e[1] - e[0] for e in _eg); print('fold: room for', round(_sum * 1000), 'mm, the flat body needs', round(_len * 1000)); _eg[0][0] += max(0.0, _sum - _len); _reach_ok = _sum >= _len - 1e-6
_PL = []; _acc = 0.0; _room = 9.0; _cre = []
def _half(x_, z_): q = _bp.sec(float(x_))[0]; k9 = int(np.argmax(q[:, 0])); return float(np.interp(z_, q[:k9 + 1, 1] + np.arange(k9 + 1) * 1e-9, q[:k9 + 1, 0]))
for k_, ((n_, f_), z_) in enumerate(zip(_eg, _zs)):
    xh_ = (f_ - n_) / 2; xc_ = (f_ + n_) / 2; xs_ = np.linspace(-xh_, xh_, 13); d_ = 1 if k_ % 2 == 0 else -1; q_ = [(_acc + (x_ * d_ + xh_)) / _len for x_ in xs_]; ws = [_gir / 8 * math.sqrt(max(1 - abs(2 * q - 1) ** 2.3, 0.0)) for q in q_]; _acc += 2 * xh_; _cre.append(round(2 * _acc / _len - 1, 4))
    for x_, w_ in zip(xs_, ws): _room = min(_room, _half(x_ + xc_, max(z_, LK * (x_ + xc_) ** 2 + 0.004)) - w_)
    for q in range(4): _PL.append([round(xh_, 4), round(max(ws), 4), round(z_ + q * PIT, 4), [round(w_, 4) for w_ in ws], round(xc_, 4)])
_ok = bool(_room > 0 and _ptop <= HS - 0.002 - 0.010 and _reach_ok)
_fd = dict(BD['fold']); _fd['pack_layers'] = _PL; _fd['layer_mm'] = SKN * 1000; _fd['pitch_mm'] = PIT * 1000; _fd['layers'] = len(_PL); _fd['pack_mm'] = [round(2000 * max(p[0] for p in _PL)), round(2000 * max(p[1] for p in _PL)), round((_ptop - 0.014) * 1000, 1)]; _fd['pack_xc_mm'] = round(500 * (min(e[0] for e in _eg) + max(e[1] for e in _eg)), 1); _fd['pack_z0_mm'] = 14.0
_ta = dict(_fd['two_arms']); _ta['pack_x_mm'] = [-_fd['pack_mm'][0] / 2, _fd['pack_mm'][0] / 2]; _fd['two_arms'] = _ta; out['fold'] = _fd; out['growth2']['rings'] = _cre[:NSEG - 1]; out['growth2']['seams'] = 32; out['growth2']['half_girth'] = round(_Ff['grow']['girth_mm'] / 2000, 4)
out['fold2'] = dict(double_wall_flat_mm=SKN * 1000, pitch_mm=PIT * 1000, flat_body_mm=[round(_len * 1000), round(_gir * 500)], printed_at=RS, segments_mm=[round(1000 * (e[1] - e[0])) for e in _eg], skin_mm=TSK * 1000, pack_x_mm=[round(1000 * min(e[0] for e in _eg)), round(1000 * max(e[1] for e in _eg))], panel_width_mm=round(_gir * 250), side_room_mm=round(_room * 1000, 1), closes=_ok, layers=len(_PL), bottom_mm=14.0, pleat_len=PLL, top_mm=round(_ptop * 1000, 1), limit_mm=round((HS - 0.012) * 1000, 1), pod_layer=POD_LAYER, pod_at=round(2 * ((_cre[0] + 1) / 2 + (_cre[1] + 1) / 2) / 2 - 1, 4), fold_strain_pct=round(100 * TSK / (2 * (0.0005 + TSK / 2))), seam_mm_at_middle=round(_gir * 1000 / 32, 1))
print('fold2', out['fold2'], _cre)
os.makedirs(OUT, exist_ok=True)
json.dump(out, open(os.path.join(OUT, 'whole_geom.json'), 'w'), separators=(',', ':'))
for f in ('arm.json',):
    shutil.copy(REPO + f, os.path.join(OUT, f))
print('wrote', os.path.join(OUT, 'whole_geom.json'), os.path.getsize(os.path.join(OUT, 'whole_geom.json')))
