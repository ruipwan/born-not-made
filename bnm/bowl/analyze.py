"""Born, Not Made: bowl head design study. Runs every calculation and writes bowl_design.json.
Run: python3 analyze.py   (about a minute on two cores)
"""
import json, math
import numpy as np
from bowl import *

OUT = {}
r3 = lambda v: (round(float(v), 4) if np.isscalar(v) or isinstance(v, (float, np.floating)) else [r3(u) for u in v])
mm = lambda v: round(float(v) * 1000, 1)

# ================================================================ 1. what was read
ring_perim = float(np.sum(np.hypot(*np.diff(RING, axis=0).T))) * 2
OUT['inputs'] = dict(
    source='simulator/doublewall/quilt.json and index.html (quilted version), read 20 Dec 2026',
    frame='quilt.json: x toward the mouth, y port, z up, meters, z = 0 on the inner floor, docking plane at x = 32 mm',
    water_level_above_inner_floor_mm=mm(WL), tank_floor_mm=mm(TANK_FLOOR), water_depth_mm=mm(WATER_DEPTH),
    gel_level_mm=dict(without_print=mm(GEL0), with_print=mm(GEL1)),
    docking_wall_height_mm=mm(HS0), wall_run_mm=mm(WALL_RUN),
    docking_opening_mm=dict(width=mm(2 * RING_B), sill_width=mm(RING_SILL_W), height=mm(RING_H), top=mm(RING_TOP), perimeter=mm(ring_perim)),
    old_mouth_mm=dict(width=mm(MOUTH['width']), height=mm(MOUTH['height']), lean_back_deg=MOUTH['normal_deg'], lip_x=mm(MOUTH['lip'][0]), lip_z=mm(MOUTH['lip'][1])),
    old_head_mm=dict(length=Q['q']['head']['length_mm'], inner_width=mm(2 * RING_B), inner_top=mm(RING_TOP), keel_below_floor=mm(Q['outline']['keel'])),
    arm=dict(base_page_frame_mm=[mm(v) for v in BASE], base_behind_docking_plane_mm=mm(BASE_BACK), shoulder_forward_mm=mm(A['SF']), shoulder_height_mm=mm(A['SZ']),
             L1_mm=mm(A['L1']), L2_mm=mm(A['L2']), wrist_to_stem_mm=mm(A['STEM_F']), head_bottom_mm=mm(A['HEAD_BOT']), stem_mm=[55, 90],
             ranges_deg=dict(yaw=110, J1=[0, 110], J2=[0, 85]), payload_g=500, payload_N=round(PAYLOAD_N, 2)),
    pack_mm=[round(v, 1) for v in PACK0], pack_layers=18, layer_pitch_mm=mm(PITCH),
    old_newborn=dict(face_area_m2=round(SIL['area_face_m2'], 4), silicone_kg=round(SIL['mass_kg'], 3), air_L=round(SIL['air_L'], 2), gel_in_gaps_L=GEL_GAPS_L, kit_kg=round(KIT_KG, 4)),
    white_plane=dict(k=-0.25, c_mm=-20, note='x = c + k z in the frame of the tail: leans back 14 degrees'),
    tail_mm=dict(length=442, print=Q['outline']['tail_print_mm'], mass_kg=8.27, buoyancy_kg=6.7),
    quilt=dict(pressure_kPa=6.31, lip_circuit_kPa=9.0, skins_mm=1.2, webs_mm=0.8, depth_mm=14.8, material='Dragon Skin 30'),
    gel_yield_Pa=25, friction=0.3)

# ================================================================ 2. the bowl
REC = Bowl()                                     # the recommended bowl
def describe(b):
    xs = np.linspace(-b.a, b.a, 801); Lk = float(np.sum(np.hypot(np.diff(xs), np.diff(b.zf(xs)))))
    half = b.section(b.xb); girth_half = float(np.sum(np.hypot(*np.diff(half, axis=0).T)))
    flat_zone = float(2 * (b.a - b.run)); m = b.mass()
    return dict(Lp=b.Lp, sill_height=b.hs, wall_run=b.run, port_slant_k=b.k, port_slant_deg=round(math.degrees(math.atan(b.k)), 1), hood_overhang=b.k * RING_H if b.k > 0 else 0.0,
                length_at_sills_outer=b.Lp + 2 * T_WALL, length_at_roof_outer=2 * b.xt + 2 * T_WALL * (1 if b.k > 0 else 0), length_at_roof_inner=2 * (b.a + b.k * RING_H),
                inner_halfwidth_belly=b.B, inner_halfwidth_port=RING_B, outer_width=2 * (b.B + T_WALL), inner_top=float(b.ztop(0)), outer_height=float(b.ztop(0)) + T_WALL + b.keel,
                crown=b.crown, keel_below_floor=b.keel, wall_thickness=T_WALL, plan_shift=b.xb, flat_floor_length=flat_zone, keel_developed_length=Lk, half_girth=girth_half,
                face_area_m2=m['area'], shell_kg=m['shell'], gel_film_kg=m['film'], newborn_kg=m['total'], cg=m['cg'])
D = describe(REC); OUT['bowl'] = {k: (r3(v)) for k, v in D.items()}
OUT['bowl']['units'] = 'meters, kg; frame of the bowl: origin at the middle, on the inner floor; a tail docked at -x has its docking plane on the sill line x = -Lp/2'
OUT['bowl']['formulas'] = dict(
    floor='zf(x) = hs (1 - sqrt(1 - u^2)), u = clamp((|x| - (Lp/2 - run)) / run, 0, 1): flat in the middle, a quarter ellipse up to the sill, upright at the sill',
    roof='ztop(x) = hs + 225 mm + crown (1 - (2x/Lp)^2)^2 for |x| < Lp/2, hs + 225 mm under the hoods',
    port='plane through the sill line (x = +-Lp/2, z = hs): |x| = Lp/2 + k (z - hs); the outline in the plane is the docking opening of the tail (ring below)',
    section='above the sill: the ring (y, z) scaled in y by b(x)/154 mm and in z to reach ztop(x); below the sill: y = 111.4 mm b(x)/154 (1 - (1 - u)^4)^(1/4), u = (z - zf)/(hs - zf)',
    plan='b(x) = 154 mm + (B - 154 mm)(1 - u^2)^2, u the distance from the widest station x = xb to the sill on that side, 0 to 1',
    outer='inner face + 15 mm (flanks, roof, hoods), 14.5 mm under the floor (keel), thinning to the sill')
OUT['bowl']['ring_half_outline_yz'] = [[round(float(y), 4), round(float(z), 4)] for y, z in RING[::2]]
OUT['bowl']['side_profile'] = dict(x=r3(np.linspace(-REC.xt, REC.xt, 61)), floor=r3(REC.zf(np.clip(np.linspace(-REC.xt, REC.xt, 61), -REC.a, REC.a))), roof=r3(REC.ztop(np.linspace(-REC.xt, REC.xt, 61))))
OUT['bowl']['plan_halfwidth'] = dict(x=r3(np.linspace(-REC.a, REC.a, 41)), b=r3(REC.bx(np.linspace(-REC.a, REC.a, 41))))

# the tail face
k = REC.k
OUT['tail_face'] = dict(
    keeps='the outline of the docking opening seen along x (308 wide, sill 223 wide at 105 mm, top at 330 mm), the front wall, the nine magnets, the nipple',
    changes=f'the face is cut on a plane leaning back {math.degrees(math.atan(k)):.0f} degrees from upright through the top of the front wall (x = 32 mm - {k} (z - 105 mm) in the page frame): '
            f'the top of the face moves {k * RING_H * 1000:.0f} mm back; the magnets move with the plane (their y and z stay); the cuff of the head leans the same way',
    top_setback_mm=mm(k * RING_H), white_plane='parallel to the white plane of the page (k -0.25), 52 mm in front of it at every height')
# does the folded arm stay behind the leaning face?  the rest pose of frame 0
q_rest = [Q['fr']['q0'][0], Q['fr']['q1'][0], Q['fr']['q2'][0]]
elbow_r = A['SF'] + A['L1'] * math.sin(q_rest[1]); elbow_z = BASE[2] + A['SZ'] + A['L1'] * math.cos(q_rest[1])
wr = elbow_r + A['L2'] * math.cos(q_rest[2]); wz = elbow_z - A['L2'] * math.sin(q_rest[2])
pts = dict(elbow=(BASE[0] + elbow_r * math.cos(q_rest[0]), elbow_z))
def face_x(z, kk): return XD - kk * max(0.0, z - HS0)
OUT['tail_face']['folded_arm'] = dict(
    low_end_behind_face_mm={f'k={kk}': mm(0.050 - kk * max(0.0, wz - HS0)) for kk in (0.0, 0.25, 0.4, 0.675)},
    elbow_center_behind_face_mm={f'k={kk}': mm(face_x(pts['elbow'][1], kk) - pts['elbow'][0]) for kk in (0.0, 0.25, 0.4, 0.675)},
    note='the page gives the folded arm ending 50 mm behind the upright docking plane, at about wrist height (%.0f mm); the elbow center of the rest pose stands at x %.0f, z %.0f mm (page frame), the link around it is about 25 mm thick. At k 0.25 both stay behind the leaning face; at k 0.675 (a seam leaning back as far as the arm tower) the elbow stands outside the tail' % (wz * 1000, pts['elbow'][0] * 1000, pts['elbow'][1] * 1000))

# ================================================================ 3. fold and pack
def pack_of(b, K=3, M=3):
    d = describe(b); flatW = d['half_girth']; flatL = max(d['keel_developed_length'], d['length_at_roof_inner'] + 0.0)
    return dict(K=K, M=M, layers=2 * K * M, flat_mm=[mm(flatL), mm(flatW)], pack_mm=[mm(flatL / M), mm(flatW / K), mm(2 * K * M * PITCH)],
                mean_thickness_mm=mm(d['face_area_m2'] / 2 * 2 * PITCH / (flatL / M * flatW / K)), volume_L=round(d['face_area_m2'] * PITCH * 1000, 2))
PK = pack_of(REC); pL, pW, pH = [v / 1000 for v in PK['pack_mm']]
rs, zs, RM = reach_map()
def rmax_at(z0, z1):
    j = (zs >= z0) & (zs <= z1); ok = RM[:, j].all(1); return float(rs[ok].max()) if ok.any() else 0.0, float(rs[ok].min()) if ok.any() else 0.0
r_hi, r_lo = rmax_at(0.004, pH + 0.004)          # radius band where the nozzle reaches every layer of the pack
xA = -REC.a - BASE_BACK; xB = -xA
x0_one = -REC.a + REC.run + 0.001
far_one = math.hypot(x0_one + pL - xA, pW / 2)
# two arms: the pack in the middle, each arm prints its half
far_two = math.hypot(0.0 - xA + 0.005, pW / 2)
# the longest pack one arm can print behind the rising floor
Lmax_one = math.sqrt(max(r_hi ** 2 - (pW / 2) ** 2, 0)) - (x0_one - xA)
OUT['fold'] = dict(
    how='laid flat (the roof pressed onto the floor, creased along the widest line), Z folded 3 across so the floor third lies at the bottom, then the two ends folded over the middle third: '
        'both ports and both valves end up on top, in the middle, and either end can leave first',
    **PK, old_pack_mm=[round(v, 1) for v in PACK0],
    lobe_width_mm=224, side_clear_mm=mm((0.224 - pW) / 2), gel_cover_mm=mm(GEL1 - pH - 0.0035),
    nozzle_reach_band_mm=[mm(r_lo), mm(r_hi)],
    one_arm=dict(pack_x_mm=[mm(x0_one), mm(x0_one + pL)], farthest_corner_from_base_mm=mm(far_one), margin_mm=mm(r_hi - far_one), ok=bool(far_one <= r_hi),
                 longest_pack_one_arm_mm=mm(Lmax_one), note='the pack starts where the rising floor of the tail side leaves the flat floor'),
    two_arms=dict(pack_x_mm=[mm(-pL / 2), mm(pL / 2)], farthest_point_each_arm_mm=mm(far_two), margin_mm=mm(r_hi - far_two), ok=bool(far_two <= r_hi),
                  seam_overlap_mm=5, print_time_h=dict(one_arm=round(12.6 * D['face_area_m2'] / SIL['area_face_m2'], 1), two_arms=round(12.6 * D['face_area_m2'] / SIL['area_face_m2'] / 2, 1))))

# ================================================================ 4. the exit
Z = REC.zones(); order = ['spine', 'floor', 'bilge', 'hoops', 'flanks', 'roof']
air_tot = sum(Z[n]['air_L'] for n in order); cum = np.cumsum([Z[n]['air_L'] for n in order]) / air_tot
Wst = pW; Lst = REC.Lp + 2 * T_WALL; Wfull = 2 * (REC.B + T_WALL); Ltop = D['length_at_roof_outer']; Hfull = D['outer_height']
stages = [  # name, air fraction, L, W, H (envelope), t (height of the section that stands in the port), what it is
    ('pack', 0.0, pL, pW, pH, pH, 'the folded pack, nothing filled'),
    ('spine', cum[0], Lst, Wst, REC.hs + 0.020 + 6 * PITCH, 0.020 + 6 * PITCH, 'the keel band filled: the ends unfold, a strip of six layers on a stiff keel'),
    ('raft', cum[1], Lst, Wst, REC.hs + REC.keel + 5 * PITCH, REC.keel + 5 * PITCH, 'the floor third filled too: a raft with both ends turned up, the walls and the roof lying folded on it; it still bends over a sill'),
    ('dish', cum[2], Lst, Wfull, 0.140 + REC.keel + 2 * PITCH, 0.140 + REC.keel + 2 * PITCH, 'the lower walls filled up to the widest line: an open bowl, a boat'),
    ('hoops', cum[3], Ltop, Wfull, RING_TOP + T_WALL + REC.keel, RING_TOP + T_WALL + REC.keel, 'the two port rims stand: the body can dock'),
    ('flanks', cum[4], Ltop, Wfull, RING_TOP + T_WALL + REC.keel, RING_TOP + T_WALL + REC.keel, 'the upper walls filled'),
    ('full', 1.0, Ltop, Wfull, Hfull, Hfull, 'the roof closed: the adult form, able to hold gel and a print'),
]
def at_fraction(f):
    for i in range(len(stages) - 1):
        f0, f1 = stages[i][1], stages[i + 1][1]
        if f <= f1 + 1e-12:
            t = 0 if f1 == f0 else (f - f0) / (f1 - f0)
            if i == 0: t = 1.0 if f > 0 else 0.0          # the pack opens into the strip as soon as the keel takes air
            return [stages[i][j] + t * (stages[i + 1][j] - stages[i][j]) for j in (2, 3, 4, 5)]
    return list(stages[-1][2:6])
zz = np.linspace(0, RING_H, 451); ring_w = ring_halfwidth(HS0 + zz)
def port_clear(W, t):
    """side clearance (per side) and top clearance of a body W wide and t high riding on the sill of the port"""
    j = zz <= min(t, RING_H); side = float(np.min(ring_w[j] - W / 2)); return side, RING_H - t
passage = []
for f in (0.0, float(cum[0]), float(cum[1]), 0.25, 0.5, 0.75, 1.0):
    L_, W_, H_, t_ = at_fraction(f); sc, tc = port_clear(W_, t_)
    passage.append(dict(air_fraction=round(f, 3), body_mm=[mm(L_), mm(W_), mm(H_)], section_in_port_mm=[mm(W_), mm(t_)], side_clear_mm=mm(sc), top_clear_mm=mm(tc), passes=bool(sc >= 0.005 and tc >= 0.005)))
# the largest fraction that still passes with 5 mm a side
fs = np.linspace(0, 1, 2001); okf = [port_clear(*[at_fraction(f)[i] for i in (1, 3)]) for f in fs]
f_lim = float(max(f for f, (s_, t_) in zip(fs, okf) if s_ >= 0.005 and t_ >= 0.005))
f_exit = float(cum[1])

# mass and float of the newborn at the exit
m_new = REC.mass(); gel_gaps = GEL_GAPS_L * D['face_area_m2'] / SIL['area_face_m2']
m_exit = m_new['shell'] + gel_gaps + KIT_KG                      # as printed: silicone, the gel in the gaps, the kit
V_solid = m_new['shell'] / 1.08 + gel_gaps + KIT_KG / 2.0        # liters
def raft_float(air_L):
    V = (V_solid + air_L) / 1000; T = V / (Lst * Wst); draft = m_exit / RHO / (Lst * Wst)
    BM = (Lst * Wst ** 3 / 12) / (m_exit / RHO)
    return dict(volume_L=round(V * 1000, 2), thickness_mm=mm(T), draft_mm=mm(min(draft, T)), floats=bool(V * RHO > m_exit), reserve_N=round((V * RHO - m_exit) * G, 2), transverse_BM_mm=mm(BM))
air_sp = Z['spine']['air_L']; air_raft = air_sp + Z['floor']['air_L']

# the crossing of the sill.  (1) upper bound: a rigid board on one contact point, between the gel inside and the water outside
def crossing_rigid(Lr, W, T, M, sill, gel, water, mu, tau=25.0, n=160):
    xi = (np.arange(n) + 0.5) * Lr / n; dxi = Lr / n; res = []
    for s in np.linspace(0.004, Lr - 0.004, 110):
        xc = Lr - s
        def state(phi):
            xw = (xi - xc) * math.cos(phi); zb = sill + (xi - xc) * math.sin(phi)
            lev = np.where(xw < 0, gel, water); h = np.clip(lev - zb, 0, T)
            dF = RHO * G * W * h * dxi; Fb = dF.sum(); Mb = (dF * xw).sum()
            N = (M * G - Fb) / (math.cos(phi) - mu * math.sin(phi))
            P = N * (math.sin(phi) + mu * math.cos(phi)) + tau * W * dxi * np.count_nonzero((xw < 0) & (h > 0))
            zst = sill + (0 - xc) * math.sin(phi) + T / 2
            return Mb - M * G * (Lr / 2 - xc) * math.cos(phi) + (zst - sill) * P, N, P
        lo, hi = -0.6, 0.6; flo = state(lo)[0]
        if flo * state(hi)[0] > 0: continue
        for _ in range(50):
            mid = (lo + hi) / 2; fm = state(mid)[0]
            if flo * fm <= 0: hi = mid
            else: lo, flo = mid, fm
        ty, N, P = state((lo + hi) / 2); res.append((s, (lo + hi) / 2, max(N, 0), P if N > 0 else 0.0))
    return np.array(res)
Tr = (V_solid + air_raft) / 1000 / (Lst * Wst); draft_r = m_exit / RHO / (Lst * Wst); w_len = m_exit * G / Lst
Rrig = crossing_rigid(Lst, Wst, Tr, m_exit, HS0, GEL1, WL, 0.3)
# is the raft a rigid board?  wrinkling moment of the filled floor and keel against the moment of a board balanced on the sill
Mw_floor = 6310 * 0.010 ** 2 / 2 * Wst; Mw_keel = Q['r2']['keel']['Mw']; M_need = m_exit * G * Lst / 8
bridge = math.sqrt(2 * (Mw_floor + Mw_keel) / w_len)
# (2) the model used: the raft as a heavy strip without bending stiffness, drawn along a path over the sill
def path_of(b, sill, gel, water, draft, crest=0.015, ramp=None, n=1400):
    """the line the underside of the strip follows: afloat in the gel, up the end wall, over the sill, down the rolled edge, afloat in the water"""
    zin, zout = gel - draft, water - draft; x = np.linspace(-0.75, b.a, n); zw_ = b.zf(x) * sill / b.hs
    if ramp == 'ellipse': u = np.clip((x - (b.a - WALL_RUN)) / WALL_RUN, 0, 1); zw_ = sill * (1 - np.sqrt(np.clip(1 - u * u, 0, 1)))
    if isinstance(ramp, tuple):                    # a straight ramp: (angle in degrees)
        zw_ = np.clip(sill - (b.a - x) * math.tan(math.radians(ramp[0])), 0, None)
    P = np.column_stack([x, np.maximum(zw_, zin)])
    P = np.vstack([P, [b.a + crest, sill], [b.a + crest + 0.004, sill - 0.004]])
    zd = np.linspace(sill - 0.008, zout, 60); P = np.vstack([P, np.column_stack([np.full_like(zd, b.a + crest + 0.004), zd])])
    xo = np.linspace(b.a + crest + 0.008, b.a + 0.8, 500); P = np.vstack([P, np.column_stack([xo, np.full_like(xo, zout)])])
    return P
def crossing_strip(b, L, W, M, T, sill, gel, water, mu, tau=25.0, ramp=None, gel_at_sill=False, mode='push'):
    """force to move the body forward, by the advance of the bow past the sill crest.
    mode 'push': the arm pushes the stern (the body is in compression up to the crest; a body in compression does not bear on a crest, so no rope friction there);
    mode 'pull': a cup draws the bow (the whole body in tension; the rope friction over the crest multiplies everything behind it)."""
    w = M * G / L; draft = M / RHO / (L * W); g_lev = sill if gel_at_sill else gel
    P = path_of(b, sill, g_lev, water, draft, ramp=ramp); d = np.diff(P, axis=0); ds = np.hypot(d[:, 0], d[:, 1]); al = np.arctan2(d[:, 1], d[:, 0])
    S = np.r_[0, np.cumsum(ds)]; mid = (P[:-1] + P[1:]) / 2; inside = mid[:, 0] <= b.a + 0.0151
    lev = np.where(inside, g_lev, water); beta = np.clip((mid[:, 1] - (lev - draft)) / draft, 0, 1)
    turn = np.r_[0, np.diff(al)]                                   # at the start of each segment; negative: convex (over a crest)
    near = np.abs(mid[:, 0] - b.a) < 0.08
    n_w = w * beta * np.clip(np.cos(al), 0, None) * ds             # weight on the wall
    res = w * beta * np.sin(al) * ds + mu * n_w + np.where(inside & (beta < 1), tau * (W + 2 * draft * (1 - beta)) * ds, 0.0)
    s_crest = S[np.argmax(P[:, 0] >= b.a + 0.015)]
    out = []
    for adv in np.linspace(-0.02, L + 0.01, 160):                  # advance of the bow past the sill crest
        s1 = s_crest + adv; s0 = s1 - L; i0, i1 = max(np.searchsorted(S, s0), 0), min(np.searchsorted(S, s1), len(ds))
        Tn = 0.0; Nsill = float(n_w[i0:i1][near[i0:i1]].sum())
        if mode == 'pull':
            for i in range(i0, i1):
                if turn[i] < 0 and Tn > 0 and beta[i] > 0: Nsill += 2 * Tn * math.sin(-turn[i] / 2) if near[i] else 0.0; Tn *= math.exp(mu * -turn[i])
                Tn += res[i]
            F = Tn
        else:
            for i in range(i1 - 1, i0 - 1, -1):                    # from the free bow back to the stern
                Tn -= res[i]
                if turn[i] < 0 and Tn > 0 and beta[i] > 0: Nsill += 2 * Tn * math.sin(-turn[i] / 2) if near[i] else 0.0; Tn *= math.exp(-mu * -turn[i])
            F = -Tn
        out.append((adv, F, Nsill))
    return np.array(out)
def summarize(R, L):
    i = int(np.argmax(R[:, 1])); neg = R[(R[:, 1] <= 0) & (R[:, 0] > 0.02)]
    return dict(force_max_N=round(float(R[i, 1]), 2), at_advance_mm=mm(R[i, 0]), payload_margin=round(PAYLOAD_N / max(float(R[i, 1]), 1e-6), 2), sill_load_max_N=round(float(R[:, 2].max()), 2),
                runs_alone_from_advance_mm=(mm(neg[0, 0]) if len(neg) else None), runs_alone_from_share_of_length=(round(float(neg[0, 0] / L), 2) if len(neg) else None))
cases = {}
for nme, kw in (('recommended bowl: sill 105 mm, smooth hump, friction 0.3', dict(sill=HS0, mu=0.3)),
                ('the same, friction 0.1 (gel film as a lubricant)', dict(sill=HS0, mu=0.1)),
                ('the same, friction 0.5', dict(sill=HS0, mu=0.5)),
                ('the same, gel yield stress 9 Pa (the 0.2 percent Carbopol of Bhattacharjee 2015) instead of 25', dict(sill=HS0, mu=0.3, tau=9.0)),
                ('the same, the gel topped up to the sill before the birth', dict(sill=HS0, mu=0.3, gel_at_sill=True)),
                ('sill 105 mm with the upright wall of the page (quarter ellipse), friction 0.3', dict(sill=HS0, mu=0.3, ramp='ellipse')),
                ('sill 115 mm, smooth hump, friction 0.3', dict(sill=0.115, mu=0.3)),
                ('sill 125 mm, smooth hump, friction 0.3', dict(sill=0.125, mu=0.3)),
                ('sill 143 mm as the old lip, ramp of 51 degrees, friction 0.3', dict(sill=MOUTH['lip'][1], mu=0.3, ramp=(51,)))):
    row = dict(sill_above_gel_mm=mm(0 if kw.get('gel_at_sill') else kw['sill'] - GEL1), sill_above_water_mm=mm(kw['sill'] - WL))
    for mode in ('push', 'pull'):
        R = crossing_strip(REC, Lst, Wst, m_exit, Tr, kw['sill'], GEL1, WL, kw['mu'], tau=kw.get('tau', 25.0), ramp=kw.get('ramp'), gel_at_sill=kw.get('gel_at_sill', False), mode=mode)
        row[mode] = summarize(R, Lst)
    cases[nme] = row
KREC = 'recommended bowl: sill 105 mm, smooth hump, friction 0.3'
Rrec = crossing_strip(REC, Lst, Wst, m_exit, Tr, HS0, GEL1, WL, 0.3)
Rtop = crossing_strip(REC, Lst, Wst, m_exit, Tr, HS0, GEL1, WL, 0.3, mode='pull')
Rlow = crossing_strip(REC, Lst, Wst, m_exit, Tr, HS0, GEL1, WL, 0.1)
R9 = crossing_strip(REC, Lst, Wst, m_exit, Tr, HS0, GEL1, WL, 0.3, tau=9.0)
OUT['_cross_curve'] = dict(advance=r3(Rrec[:, 0]), push_N=r3(Rrec[:, 1]), sill_load_N=r3(Rrec[:, 2]), pull_N=r3(Rtop[:, 1]), push_friction_01_N=r3(Rlow[:, 1]), push_gel_9Pa_N=r3(R9[:, 1]),
                           rigid_advance=r3(Rrig[:, 0]), rigid_push_N=r3(Rrig[:, 3]), rigid_sill_load_N=r3(Rrig[:, 2]))
pth = path_of(REC, HS0, GEL1, WL, draft_r); OUT['_path'] = dict(x=r3(pth[::6, 0]), z=r3(pth[::6, 1]))
# the push by the arm of the docked tail
z_push = GEL1 - 0.012; jz = int(np.argmin(np.abs(zs - z_push))); r_push = float(rs[RM[:, jz]].max())
x_tip_max = xA + r_push                        # the furthest the pushing tip goes
r_push_min = float(rs[RM[:, jz]].min()); x_tip_min = xA + r_push_min; stern0 = REC.a + 0.015 - Lst   # the unfolded raft lies from sill to sill, its bow on the crest
stroke1 = x_tip_max - x_tip_min; stroke2 = x_tip_max - max(stern0 + stroke1, x_tip_min)
adv_reach = Lst - (REC.a + 0.015 - x_tip_max)  # length of the body past the sill crest when the arm is at the end of its reach
rest = Lst - adv_reach; run_alone = cases[KREC]['push']['runs_alone_from_advance_mm']
F_at_reach = float(np.interp(adv_reach, Rrec[:, 0], Rrec[:, 1])); pull_at_reach = float(Rtop[Rtop[:, 0] >= adv_reach][:, 1].max()); N_pull_after = float(Rtop[Rtop[:, 0] >= adv_reach][:, 2].max())
N_max = max(cases[KREC]['push']['sill_load_max_N'], N_pull_after)
cap63 = 6310 * RING_SILL_W * T_WALL; cap90 = 9000 * RING_SILL_W * T_WALL
axial = 6310 * Wst * 0.010 + Q['r2']['keel']['axial_N']
# the parent: head on the floor with the gel, one tail docked
xs_h, zs_h, W_h = REC.hull_slices(); dxh = xs_h[1] - xs_h[0]; dzh = zs_h[1] - zs_h[0]
V_out = float((2 * W_h * (zs_h[None, :] <= WL)).sum() * dxh * dzh)
xi_ = np.linspace(-REC.a, REC.a, 121); zi_ = np.linspace(0, GEL0, 60); V_in = 0.0
for x_ in xi_:
    for z_ in zi_:
        if z_ > float(REC.zf(x_)): V_in += 2 * REC.halfwidth(x_, z_ + 1e-4) * (xi_[1] - xi_[0]) * (zi_[1] - zi_[0])
head_net_N = (m_new['shell'] + m_new['film'] + V_in * RHO - V_out * RHO) * G
tail_net_N = (8.27 - 6.7) * G
x_piv = REC.a - REC.run                         # the front end of the flat keel
tip_M = N_max * (REC.a - x_piv); hold_head = head_net_N * x_piv; hold_tail = tail_net_N * (x_piv + REC.a + 0.2)
I_L = 0.8 * (Wfull * (Lst + 0.442) ** 3 / 12)   # waterplane of head and tail if the parent floated (fullness 0.8)
psi = N_max * (REC.a + 0.1) / (RHO * G * I_L)
OUT['exit'] = dict(
    zones_in_fill_order=[dict(zone=n, area_m2=round(Z[n]['area'], 4), air_L=round(Z[n]['air_L'], 2), cell_depth_mm=mm(Z[n]['depth']), cumulative_fraction=round(float(c), 3)) for n, c in zip(order, cum)],
    air_total_L=round(air_tot, 2),
    stages=[dict(name=s[0], air_fraction=round(float(s[1]), 3), length_mm=mm(s[2]), width_mm=mm(s[3]), height_mm=mm(s[4]), section_height_in_port_mm=mm(s[5]), what=s[6]) for s in stages],
    port_clear_opening_mm=dict(width_at_sill=mm(RING_SILL_W), width_from_35mm_up=mm(2 * RING_B), height=mm(RING_H), height_along_the_plane=mm(RING_H * math.hypot(1, REC.k))),
    passage=passage, largest_fraction_that_passes=round(f_lim, 3), recommended_exit_fraction=round(f_exit, 3),
    newborn_at_exit=dict(mass_kg=round(m_exit, 3), silicone_kg=round(m_new['shell'], 3), gel_in_gaps_L=round(gel_gaps, 2), solid_volume_L=round(V_solid, 2), weight_per_length_N_per_m=round(w_len, 1),
                         pack=dict(air_L=0, **raft_float(0.0)), spine=dict(air_L=round(air_sp, 2), **raft_float(air_sp)), raft=dict(air_L=round(air_raft, 2), **raft_float(air_raft))),
    raft_stiffness=dict(wrinkling_moment_floor_Nm=round(Mw_floor, 3), wrinkling_moment_keel_Nm=round(Mw_keel, 3), moment_of_a_board_balanced_on_the_sill_Nm=round(M_need, 2),
                        bridges_mm=mm(bridge), axial_capacity_N=round(axial, 1),
                        verdict='the filled floor and keel carry the push along the body (23 N against about 4) but bend at a twentieth of the moment a rigid board would need: the raft lies over the sill like a heavy cloth'),
    rigid_board_upper_bound=dict(push_max_N=round(float(Rrig[:, 3].max()), 2), sill_load_max_N=round(float(Rrig[:, 2].max()), 2), note='if the newborn were rigid the whole weight would stand on the sill and the push would be over the payload; this is why the body must leave soft, before the walls are filled'),
    crossing_model='a strip without bending stiffness moved along its path: afloat in the gel, up the hump, over the sill, down the rolled edge, afloat in the water; it carries its weight where no liquid does, rubs on the wall, and drags 25 Pa of gel on its wetted underside. Pushed from the stern the body is in compression up to the crest; drawn by the bow it is in tension and the rope friction over the crest multiplies all that lies behind',
    crossing=cases,
    siphon=dict(head_mm=mm(GEL1 - WL), drive_N=round(w_len * (GEL1 - WL), 2), note='the gel stands 19 mm higher than the water, so the part that hangs outside outweighs the part that climbs inside by the weight per length times that head: a help of about 1 N, not enough by itself to draw the body out against the friction on the crest and the gel drag'),
    push=dict(where='on the raft, 12 mm under the gel surface, first at a boss near the stern and then at the stern itself; the filled floor and keel carry the push forward',
              tip_radius_band_at_push_height_mm=[mm(r_push_min), mm(r_push)], tip_x_band_mm=[mm(x_tip_min), mm(x_tip_max)], stern_at_start_x_mm=mm(stern0),
              strokes=[dict(grip='the cup on the valve boss, %.0f mm ahead of the stern (the stern itself lies on the hump of port A, nearer than the tip can come)' % ((x_tip_min - stern0) * 1000), stroke_mm=mm(stroke1)),
                       dict(grip='let go, come back, push the stern itself', stroke_mm=mm(stroke2))],
              push_distance_total_mm=mm(stroke1 + stroke2),
              body_past_sill_at_end_of_reach_mm=mm(adv_reach), body_still_inside_mm=mm(rest),
              push_left_at_end_of_reach_N=round(F_at_reach, 2), pull_by_second_arm_from_there_N=round(pull_at_reach, 2), pull_payload_margin=round(PAYLOAD_N / pull_at_reach, 2), runs_alone_before_end_of_reach=bool(run_alone is not None and run_alone / 1000 <= adv_reach),
              rest_by='with two tails: the second tail has let go of its port and waits outside; its cup takes the bow (its tip reaches 249 mm past its own sill) and draws the last part while it backs away. With one tail: the parent backs away on the wheels of the tail, as in the page (68 mm there), the newborn held by the water',
              parent_backs_mm_one_tail=mm(rest + 0.02)),
    sill=dict(height_mm=mm(HS0), above_water_mm=mm(HS0 - WL), above_gel_with_print_mm=mm(HS0 - GEL1), load_max_N=round(N_max, 2), load_if_drawn_by_the_bow_from_the_start_N=cases[KREC]['pull']['sill_load_max_N'],
              column_capacity_N=dict(at_6_3_kPa=round(cap63, 1), at_9_kPa=round(cap90, 1)), utilization_x2_load=dict(at_6_3_kPa=round(2 * N_max / cap63, 2), at_9_kPa=round(2 * N_max / cap90, 2)),
              note='the load runs down the end wall as a column of quilt cells (pressure times the section of the cells, as the keel is sized in the page); the wall is also a shell curved both ways, not counted'),
    parent_trim=dict(head_on_floor_N=round(head_net_N, 1), tail_on_floor_N=round(tail_net_N, 1), gel_in_head_L=round(V_in * 1000, 2), buoyancy_of_head_L=round(V_out * 1000, 2),
                     tipping_moment_Nm=round(tip_M, 2), holding_moment_head_alone_Nm=round(hold_head, 2), holding_moment_with_tail_Nm=round(hold_head + hold_tail, 2),
                     trim_change_deg=0.0, note='the parent stands on the tank floor, so the load on the sill does not trim it; the sill stays 24.5 mm over the water',
                     if_it_floated=dict(trim_deg=round(math.degrees(psi), 2), sill_dip_mm=mm(psi * (REC.a + 0.1)))))

# ================================================================ 5. two arms
def overlap(Lp, zlist=(0.01, 0.02, 0.04, 0.06, 0.08, 0.10, 0.12)):
    a = Lp / 2; xa = -a - BASE_BACK; out = {}
    xg = np.arange(-0.12, 0.1201, 0.004); yg = np.arange(-0.15, 0.1501, 0.004); vol = 0.0; best = (0, 0)
    for j, z in enumerate(zs):
        if z < 0.004 or z > 0.2: continue
        col = RM[:, j]
        X, Y = np.meshgrid(xg, yg, indexing='ij'); ra = np.hypot(X - xa, Y); rb = np.hypot(X + xa, Y)
        ia = np.clip((ra / 0.002).round().astype(int), 0, len(rs) - 1); ib = np.clip((rb / 0.002).round().astype(int), 0, len(rs) - 1)
        both = col[ia] & col[ib] & (ra < 0.43) & (rb < 0.43) & (np.abs(np.arctan2(Y, X - xa)) < YAW)
        vol += both.sum() * 0.004 * 0.004 * 0.002
        on_axis = both[:, len(yg) // 2]; ln = on_axis.sum() * 0.004; wd = both.any(0).sum() * 0.004
        if ln > best[0]: best = (ln, z)
        if any(abs(z - q) < 0.001 for q in zlist): out[f'z={z * 1000:.0f}'] = [mm(ln), mm(wd)]
    return dict(Lp_mm=mm(Lp), base_distance_mm=mm(2 * (a + BASE_BACK)), overlap_L=round(vol * 1000, 2), longest_on_axis_mm=mm(best[0]), at_height_mm=mm(best[1]), length_width_by_height_mm=out, note='widths are cut at +-150 mm, the inner walls')
sweep = [overlap(L) for L in (0.33, 0.35, 0.37, 0.39, 0.411, 0.43, 0.45, 0.47, 0.49, 0.51)]
ov = overlap(REC.Lp)
r_all = float(rs[RM.any(1)].max()); head_f = A['HEAD']['f']
tasks = [
    dict(task='Placing component tiles on a board', arms=1, why='A tile of a few grams is set down from above; the board lies on the flat floor of the bowl, which takes the press. The gel alone would not: 25 Pa on both faces of a 60 x 80 mm board holds 0.24 N.'),
    dict(task='Holding a flexible board', arms=1, why='Print or lay the board flat on the floor and it needs no holding. Two arms only if the board must be bent into a curved pocket: one holds the far edge while the other presses the near edge; better to let the pocket be printed over the flat board, as the kit tiles are now.'),
    dict(task='Inserting a motor into a printed arm link against a snap fit', arms=2, why='The bowl is soft and the gel yields, so the only two hard things in the bowl are the two tool heads: the snap force has to close between them. Each arm gives at most 4.9 N, so the snap must close under about 3 N (margin 1.5), or be a slide and turn lock. A motor of the NEMA 17 class weighs 280 to 400 g, inside the payload of one arm in air.'),
    dict(task='Joining two arm links', arms=2, why='Each link has to be held in position and direction while the pin or snap closes; one arm with one cup holds one body. Two arms, in the overlap zone.'),
    dict(task='Lifting a finished arm into a new tail shell', arms='not possible by lifting', why='A DexArm weighs 2.4 kg, 23.5 N; two arms lift 9.8 N. Sliding it on a wet floor at friction 0.3 costs 7.1 N, more than one arm and inside two (margin 1.4), but the 105 mm front wall of the tail stands in the way. And the arm base of a tail docked opposite lies 705 mm from the working arm, 305 mm past its reach. So the new arm is built link by link, each piece under 400 g, and its last move into the shell is an open point.'),
    dict(task='Printing the next head', arms='1, or 2 for half the time', why='One arm prints the pack placed on its side of the floor; two arms print the pack in the middle, each its half.'),
    dict(task='Birth', arms='1, or 2 with a hand over', why='One arm pushes the stiff board to the end of its reach; then either the parent backs away, or the second tail, waiting outside, draws the board out and keeps company with the newborn.')]
OUT['two_arms'] = dict(
    base_positions_x_mm=[mm(xA), mm(xB)], base_distance_mm=mm(xB - xA), tip_radius_max_mm=mm(r_all), tip_reaches_past_own_sill_mm=mm(r_all - BASE_BACK),
    tip_height_at_the_middle_mm=[0.0, mm(zs[RM[int(round((0 - xA) / 0.002))]].max())],
    overlap=ov, sweep=sweep,
    arms_at_rest=dict(gap_between_folded_arms_mm=mm(REC.Lp + 2 * 0.050), note='each folded arm ends 50 mm behind its docking plane (page, Checks, Arm)'),
    collision=dict(both_tips_can_meet=True, zone_half_length_mm=mm(r_all - (0 - xA) + head_f), rule='only one tool head inside the middle zone at a time, or the two on opposite sides of the centerline (the heads are 40 mm wide); a hand over is one head holding still while the other comes to it',
                   no_contact_possible_from_Lp_mm=mm(2 * (r_all + head_f - BASE_BACK)), overlap_of_80mm_up_to_Lp_mm=mm(2 * (r_all - BASE_BACK) - 0.08)),
    recommended_Lp_mm=mm(REC.Lp), tasks=tasks,
    open_from_the_page='near its base the DexArm holds the tool tip at most 63 mm high, under the 105 mm walls at the docking plane; the page lists the crossing as open, and the bowl does not change it')

# ================================================================ 6. growth
def body_volume(b, ztop_limit=None, nx=121):
    xs_ = np.linspace(-b.xt, b.xt, nx); V = 0.0
    for x_ in xs_:
        p = b.section(float(np.clip(x_, -b.a, b.a))); z = p[:, 1]; y = p[:, 0] + T_WALL
        if abs(x_) > b.a: m_ = z >= b.hs + (abs(x_) - b.a) / max(b.k, 1e-6); z, y = z[m_], y[m_]
        if ztop_limit is not None: m_ = z <= ztop_limit; z, y = z[m_], y[m_]
        if len(z) > 1: V += float(np.sum(0.5 * (y[1:] + y[:-1]) * np.abs(np.diff(z)))) * 2 * (xs_[1] - xs_[0])
    return V
m_free = m_new['total']                          # after the birth: silicone, the gel film that stays, the kit
fl = REC.float_state(m_free)
grow = []
for s in stages[2:]:
    if s[0] == 'raft':
        dr = m_exit / RHO / (Lst * Wst); row = dict(draft_mm=mm(min(dr, Tr)), freeboard_mm=mm(Tr - min(dr, Tr)), enclosed_volume_L=round(Lst * Wst * Tr * 1000, 1), floats_as='raft, deck nearly awash')
    else:
        V = body_volume(REC, 0.140 if s[0] == 'dish' else None)
        row = dict(draft_mm=mm(fl['draft']), freeboard_mm=mm(fl['sill_freeboard']), enclosed_volume_L=round(V * 1000, 1), floats_as='boat, dry inside')
    grow.append(dict(stage=s[0], air_fraction=round(float(s[1]), 3), air_L=round(float(s[1]) * air_tot, 2), length_mm=mm(s[2]), width_mm=mm(s[3]), height_mm=mm(s[4]), displaced_L=round((m_exit if s[0] == 'raft' else m_free), 2), **row))
free_air = (1 - f_exit) * air_tot * (1 + 6.31 / 101.3)
N_EP = 1000
OUT['growth'] = dict(
    from_fraction=round(f_exit, 3), to_fraction=1.0, air_to_add_L=round((1 - f_exit) * air_tot, 2), free_air_to_pump_L=round(free_air, 2), work_J=round(6310 * (1 - f_exit) * air_tot / 1000, 1),
    stages=grow, float_full=fl,
    pump=dict(assumed='one diaphragm pump, 0.3 to 1 L/min of air at 6.3 kPa, a three way valve between the air side and the water jet',
              continuous_fill_min={f'{q_} L/min': round(free_air / q_, 1) for q_ in (0.3, 0.5, 1.0)},
              mp6_of_the_page_h=round(free_air / 0.012 / 60, 1), note='the mp6 of the page moves 12 mL of water a minute; at that rate the growth takes most of a day even without a rule'),
    rule=dict(principle='the body holds as much air as the memory holds experience: air fraction = exit fraction + (1 - exit fraction) x episodes stored / episodes the memory can hold',
              episode='one stored record of something new (a sensor reading that the model of the newborn did not predict), written once',
              episodes_to_full=N_EP, air_per_episode_mL=round(free_air / N_EP * 1000, 2), pump_time_per_episode_s={f'{q_} L/min': round(free_air / N_EP / q_ * 60, 2) for q_ in (0.3, 0.5, 1.0)},
              order='the zones fill in the fixed order dish, hoops, flanks, roof: a zone that has filled is at pressure and keeps its form; nothing set is let down again',
              milestones=dict(boat=round(float(cum[2]), 3), can_dock=round(float(cum[3]), 3), closed=1.0),
              with_parent='near the parent more is new per minute (the parent leads the newborn to places and shows signals), so the growth is faster in company and slower alone; no separate rule is needed',
              assumed_rates_per_min=dict(with_parent=3.0, alone=0.75)))
def course(rate_fn, T=600, dt=1.0):
    t = np.arange(0, T + dt, dt); ep = np.cumsum([rate_fn(u) * dt for u in t]); return t, np.minimum(1.0, f_exit + (1 - f_exit) * ep / N_EP)
tc = {'with the parent all the time': course(lambda u: 3.0), 'alone all the time': course(lambda u: 0.75, T=1400),
      'with the parent, away alone a third of each hour': course(lambda u: 3.0 if (u % 60) < 40 else 0.75)}
OUT['growth']['time_to_stage_min'] = {n: {st: (round(float(t[np.argmax(f >= c - 1e-9)]), 0) if (f >= c - 1e-9).any() else None) for st, c in (('boat', cum[2]), ('can_dock', cum[3]), ('flanks', cum[4]), ('closed', 1.0))} for n, (t, f) in tc.items()}
OUT['_course'] = {n: dict(t=r3(t[::10]), f=r3(f[::10])) for n, (t, f) in tc.items()}

# ================================================================ 7. variation
SENS = dict(camera=dict(kg=0.012, feature='flat clear window 30 mm across', where='flank, 190 mm high, toward one end'),
            microphone=dict(kg=0.003, feature='thin membrane 20 mm across in one cell', where='flank, amidships, above the water'),
            flow=dict(kg=0.004, feature='nose bump 40 mm across, 12 mm proud', where='under a sill, at the waterline'),
            light=dict(kg=0.002, feature='flat top window 24 mm across', where='roof, at the middle'))
def form_rule(sensors):
    """sensors: list of (kind, end) with end +1 fore, -1 aft, 0 amidships. Returns the bowl and its tiles."""
    n = {k_: sum(1 for s_ in sensors if s_[0] == k_) for k_ in SENS}
    n_tiles = 4 + len(sensors)                                    # pump, driver, battery, controller, and one tile per sensor
    Lp = min(0.431, 0.351 + 0.010 * n_tiles)
    crown = max(0.0, 0.012 + 0.018 * n['camera'] - (0.012 if n['light'] else 0.0))
    B = min(0.178, RING_B + 0.006 * n['microphone'] + 0.004 * n['flow'])
    bal = sum(s_[1] for s_ in sensors); xb = float(np.clip(0.025 * bal, -0.05, 0.05)) if B > RING_B + 1e-9 else 0.0
    feats = []; tiles = [(KIT_KG, 0.0, 0.0, 0.003)]; side = 1
    for kind, end in sensors:
        a_ = Lp / 2
        if kind == 'camera': x_, z_ = end * (a_ - 0.07), 0.19
        elif kind == 'microphone': x_, z_ = end * 0.05, 0.17
        elif kind == 'flow': x_, z_ = end * (a_ - 0.02), 0.045
        else: x_, z_ = 0.0, 0.33 + crown
        feats.append((kind, x_, side if kind != 'light' else 0, z_)); tiles.append((SENS[kind]['kg'], x_, 0.0, z_)); side = -side
    return Bowl(Lp=Lp, crown=crown, B=B, xb=xb, feats=feats), tiles
EX = [('Watcher', [('camera', 1), ('camera', 1)]),
      ('Listener', [('microphone', 0), ('microphone', 0), ('microphone', 1)]),
      ('Feeler', [('flow', 1), ('flow', 1), ('flow', -1)]),
      ('Sun seeker', [('light', 0), ('microphone', -1)]),
      ('Generalist', [('camera', 1), ('microphone', 0), ('flow', 1), ('light', 0)])]
var = []
for nme, sens in EX:
    b, tiles = form_rule(sens); b.name = nme; d = describe(b); ms = b.mass(tiles=tiles); fs_ = b.float_state(ms['total'], ms['cg'][0]); pk = pack_of(b)
    ovb = overlap(b.Lp, zlist=())
    var.append(dict(name=nme, sensors=[f'{k_} ({"fore" if e > 0 else "aft" if e < 0 else "amidships"})' for k_, e in sens],
                    Lp_mm=mm(b.Lp), belly_inner_halfwidth_mm=mm(b.B), outer_width_mm=mm(2 * (b.B + T_WALL)), crown_mm=mm(b.crown), plan_shift_mm=mm(b.xb),
                    outer_length_roof_mm=mm(d['length_at_roof_outer']), outer_height_mm=mm(d['outer_height']), face_area_m2=round(d['face_area_m2'], 4), mass_kg=round(ms['total'], 3),
                    cg_x_mm=mm(ms['cg'][0]), draft_mm=mm(fs_['draft']), trim_deg=round(fs_['trim_deg'], 2), sill_freeboard_mm=mm(fs_['sill_freeboard']),
                    pack_mm=pk['pack_mm'], air_L=round(AIR_PER_M2 * d['face_area_m2'], 2), port='identical', overlap_as_parent_mm=ovb['longest_on_axis_mm'],
                    features=[dict(kind=f[0], x_mm=mm(f[1]), side=f[2], z_mm=mm(f[3]), form=SENS[f[0]]['feature']) for f in b.feats]))
OUT['variation'] = dict(
    fixed='the two ports: the ring outline (308 wide, sill 223 wide, 225 high), the sill 105 mm over the floor, the slant, the cuff with its nine steel disks and the valve block; the floor datum and the keel 14.5 mm under it (the tank floor lies 15 mm under the floor datum)',
    free=dict(Lp_mm=[351, 431], belly_inner_halfwidth_mm=[154, 178], crown_mm=[0, 60], plan_shift_mm=[-50, 50], quilt='cell pattern and direction free, cells smallest at the ports', local='windows, membranes and bumps where tiles sit'),
    limits=dict(Lp='at 431 mm the overlap of two arms is still 76 mm when the newborn becomes a parent; under about 350 mm the pack no longer lies on the flat floor',
                belly='178 mm inner half width: 386 mm outside, the tank is 800 mm wide inside', crown='free upward; the lamp hangs at 2.6 m',
                keel='not free: the tank floor is 15 mm under the floor datum of a docked body'),
    sensors=SENS,
    rule=['one tile per sensor on top of the four of the kit; the floor grows 10 mm for each tile: Lp = 351 mm + 10 mm x tiles, at most 431 mm',
          'each camera raises the crown 18 mm (the view over the water wants height); a light sensor takes the crown back 12 mm to a flat top window',
          'each microphone widens the belly 6 mm a side, each flow sensor 4 mm (a flatter, larger flank for the membrane; a fuller bow wave ahead of the bump)',
          'the widest section moves 25 mm toward the end with more sensors (at most 50 mm): the buoyancy follows the weight of the tiles',
          'each sensor leaves its mark where it sits: camera a flat clear window, microphone a thin membrane, flow sensor a nose bump under the sill, light sensor a flat top window'],
    honest='the sensors weigh grams against a body of 2.3 kg: they do not force the form through weight (the trim they cause is under 0.1 degree). The rule is a convention that makes the sensing readable in the form; it is not physics. What is physics is the list of fixed things above.',
    examples=var)

# ================================================================ 8. the alternatives
mouth_perim = float(np.sum(np.linalg.norm(np.diff(np.vstack([np.array(Q['hull']['rim']).reshape(-1, 3), np.array(Q['hull']['rim']).reshape(-1, 3)[:1]]), axis=0), axis=1)))
rim = np.array(Q['hull']['rim']).reshape(-1, 3); lipw = 2 * np.abs(rim[rim[:, 2] < rim[:, 2].min() + 0.004][:, 1]).max()
c_old = cases['sill 143 mm as the old lip, ramp of 51 degrees, friction 0.3']; c_new = cases[KREC]
Zb = Z; dish_area = Z['spine']['area'] * 0 + Z['floor']['area'] + Z['bilge']['area']
OUT['alternatives'] = [
    dict(key='A', name='Bowl with two identical ports (recommended)', openings=2, opening_kinds=1, rim_length_mm=mm(2 * ring_perim), steel_disks=18,
         exit='soft raft over the sill of the free port', side_clear_mm=passage[2]['side_clear_mm'], lift_over_gel_mm=mm(HS0 - GEL1), push_max_N=c_new['push']['force_max_N'], payload_margin=c_new['push']['payload_margin'],
         water='two sills 24.5 mm over the water; a port is either sealed by a tail or stands open above its sill', actions_for_birth=3, two_arms=f'yes, overlap {ov["longest_on_axis_mm"]:.0f} mm long in the middle',
         look='one body, the same from both ends', verdict='passes every test; one feature does the docking and the birth'),
    dict(key='a', name='Open top bowl, the newborn leaves over the rim', openings=1, opening_kinds=1, rim_length_mm=mm(2 * (REC.Lp + 2 * RING_B)), steel_disks='2 x 3 along the sills only',
         exit='over the rim: lifted, or floated over a lowered sector, or on a raised gel level', side_clear_mm='not limited', lift_over_gel_mm=mm(HS0 - GEL1),
         lift_N=round(m_exit * G, 1), lift_vs_payload=round(m_exit * G / PAYLOAD_N, 1), lock_gel_L=round((HS0 - GEL1 + draft_r) * RING_SILL_W * (REC.Lp - REC.run) * 1000, 1), gel_reservoir_L=1.02,
         water='a lowered sector lets the gel, which stands 19 mm over the water, run out, and a part that was set comes down again: against the standing rule. A raised gel level runs over the whole rim.',
         actions_for_birth='3, or 4 with the sector', two_arms='yes, the same overlap, and open from above', look='a dish; the arms and the gel lie bare under the lamp',
         face_area_m2=round(dish_area, 3), verdict='the simplest object, and the cheapest to print (about 44 percent of the face), but the tail seals on the sill only, the gel dries and gathers dust, and the walls stand as cantilevers instead of arches. It is the recommended bowl at 40 percent of its growth.'),
    dict(key='b', name='Present head with its front mouth, plus a second docking face', openings=3, opening_kinds=2, rim_length_mm=mm(2 * ring_perim + mouth_perim), steel_disks=18,
         exit='through the old mouth, the strip cupped on the lip', side_clear_mm=mm((lipw - pW) / 2), cupped_clear_mm=3.5, lift_over_gel_mm=mm(MOUTH['lip'][1] - GEL1), push_max_N=c_old['push']['force_max_N'], payload_margin=c_old['push']['payload_margin'],
         water='three sills to keep over the water; the second face has to sit on a flank, where it cuts the arch of the quilt and the wall of the gel lobe', actions_for_birth=4,
         two_arms='only with the second tail on a flank, at a right angle', look='a T, not symmetric', verdict='more openings, more rim in the pack, and the old lip stands 43 mm over the gel: the push of the page (5.25 N against 4.9 N) stays failed'),
]
OUT['alternatives_port_slant'] = []
for kk, nm in ((-0.53, 'leaning in 28 degrees, as the old mouth'), (0.0, 'upright'), (0.25, 'leaning out 14 degrees, parallel to the white plane (recommended)'), (0.4, 'leaning out 22 degrees'), (0.675, 'leaning out 34 degrees, to the arm tower')):
    bb = Bowl(k=kk); dd = describe(bb); pk = pack_of(bb)
    OUT['alternatives_port_slant'].append(dict(k=kk, name=nm, face_area_m2=round(dd['face_area_m2'], 3), newborn_kg=round(dd['newborn_kg'], 2), roof_length_inner_mm=mm(2 * (bb.a + kk * RING_H)),
        pack_mm=pk['pack_mm'], tail_top_moves_mm=mm(-kk * RING_H), elbow_center_behind_face_mm=mm(face_x(pts['elbow'][1], kk) - pts['elbow'][0]), print_time_one_arm_h=round(12.6 * dd['face_area_m2'] / SIL['area_face_m2'], 1)))

# ================================================================ the recommendation and what a simulator needs
OUT['recommendation'] = dict(
    form='a fore and aft symmetric quilted bowl: sill to sill 411 mm, two identical ports that are the docking opening of the tail, leaning out 14 degrees (the top 56 mm further out than the sill), sills 105 mm over the floor, 24.5 mm over the water',
    exit_fraction=round(f_exit, 3), exit_state='raft: keel band and floor third filled', exit_limit=round(f_lim, 3),
    Lp_mm=mm(REC.Lp), sill_mm=mm(REC.hs), slant_k=REC.k)
OUT['simulator'] = dict(
    frame=OUT['bowl']['units'], water_z=r3(WL), tank_floor_z=r3(TANK_FLOOR), gel_z=[r3(GEL0), r3(GEL1)],
    tail_A=dict(docking_plane_x=r3(-REC.a), arm_base=[r3(xA), 0.0, r3(BASE[2])], heading='+x'), tail_B=dict(docking_plane_x=r3(REC.a), arm_base=[r3(xB), 0.0, r3(BASE[2])], heading='-x (turned half a turn about z)'),
    port=dict(sill_z=r3(REC.hs), slant_k=REC.k, top_z=r3(RING_TOP), top_x=r3(REC.a + REC.k * RING_H), normal=[r3(1 / math.hypot(1, REC.k)), 0.0, r3(-REC.k / math.hypot(1, REC.k))]),
    pack_one_arm_x=[r3(x0_one), r3(x0_one + pL)], pack_two_arms_x=[r3(-pL / 2), r3(pL / 2)], pack_size=[r3(pL), r3(pW), r3(pH)],
    birth=dict(order=['fill the spine', 'fill the floor third', 'push the stern', 'hold back with the cup while the body runs out', 'grow outside'], exit_fraction=round(f_exit, 3), push_tip_x=[r3(x_tip_min), r3(x_tip_max)], push_tip_z=r3(z_push), strokes=[r3(stroke1), r3(stroke2)],
               raft=dict(length=r3(Lst), width=r3(Wst), thickness=r3(Tr), draft=r3(draft_r), mass=r3(m_exit)), path='_path (the line the underside follows, x and z)', crossing_curve='_cross_curve (advance of the bow past the sill crest, push at the stern, pull at the bow, sill load; friction 0.3)'),
    float_free=dict(draft=r3(fl['draft']), inner_floor_above_water=r3(-fl['z_water']), sill_freeboard=r3(fl['sill_freeboard'])),
    growth_stages=[dict(name=s[0], air_fraction=round(float(s[1]), 3), L=r3(s[2]), W=r3(s[3]), H=r3(s[4])) for s in stages],
    reach=dict(r_max=r3(r_all), map='reach_rz in this file: rows r, columns z, 1 where the tool tip can stand (stem 55 to 90 mm)'))
step = 4
OUT['reach_rz'] = dict(r=r3(rs[::step]), z=r3(zs[::step]), ok=[''.join('1' if v else '0' for v in row[::step]) for row in RM[::step]])
OUT['assumed_computed_bench'] = dict(
    assumed=['the cell depths by zone (10 to 14.8 mm) and the keel band of two 20 mm tubes; the total air follows quilt.json (10.5 L per m2 of face)',
             'the zones fill one after another and a zone that is not filled lies limp and folded on the filled part',
             'between two stages the size is interpolated; only the stages themselves are designed states',
             'friction 0.3 and the gel as a liquid of density 1000 with 25 Pa of drag on the wetted underside (the page uses the same numbers)',
             'the raft as a strip of even weight and no bending stiffness on a fixed path; its turned up ends, its wrinkles and the gel it drags along are not in the crossing model',
             'the DexArm joint ranges as in pentest.py (yaw 110, J1 0 to 110, J2 0 to 85 degrees, taken as independent), stem 55 to 90 mm',
             'sensor masses and feature sizes; pump flow 0.3 to 1 L/min; 1000 episodes to a full memory; the rates of new episodes',
             'silicone mass per face area, the gel film and the gel in the gaps scale with the face area from quilt.json'],
    computed=['the bowl geometry, face area, mass, center of mass, pack size', 'port clearances at every stage and fraction', 'the force and the sill load over the crossing (a heavy strip over a sill between two liquids, with a rigid board as the upper bound)',
              'the reach map of the arm and the overlap of two arms for ten bowl lengths', 'draft, trim and sill freeboard of the free bowl', 'the parent on the floor under the sill load', 'growth volumes and times', 'the five varied newborns'],
    bench=['a quilted floor panel 441 x 194 mm at 6.3 kPa with its keel: can it be pushed from its end through the gel and up the hump without folding sideways',
           'the same panel over a 105 mm quilted sill out of Carbopol into water: the force in newtons, the true friction, and whether the body runs out by itself once the bow is in the water (the model says from about half its length)',
           'the limp walls and roof lying on the raft: do they stay on it through the port (14 mm a side)',
           'unfolding outside in water, zone by zone, without a zone trapping a fold of the next',
           'the port cuff leaning 14 degrees on the magnets of a leaning tail face: seat, seal and tilt release',
           'two DexArms in one bowl: the overlap zone as computed, the hand over of a tile set, a snap fit closed between two cups under 3 N',
           'a diaphragm pump that feeds air into the cells in metered doses and drives the jet between doses',
           'whether a quilt with a filled floor and limp walls keeps the kit tiles dry and in place'])
json.dump(OUT, open('/mnt/user-data/outputs/bnm/bowl/bowl_design.json', 'w'), indent=1)
print('written; exit fraction', f_exit, 'limit', f_lim)
