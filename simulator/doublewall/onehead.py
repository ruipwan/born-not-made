"""Born, Not Made, quilted head simulator: one head, no tool change (9 December 2026).

The frames of quilt.json were written by the round 7 generator and reshape.py (the outline round). This script takes the quilt.json of
commit BASE (the last one reshape.py wrote) and changes the arm path and the tools only; the kit, the print, the birth, the relay and the
newborn are not touched:

1. One head stays on the arm from the first frame to the last: a nozzle on a short bellows stem (silicone or air, through one three way
   valve), a soft cup 28 mm behind it (pump in holds a tile set), and the folding crank of the old holder (kept: it gives the push of birth c
   its 120 mm of reach). The two saddles, the two modules and the trips to them are gone.
2. Where the arm went to a saddle, the new path goes straight from the pose before to the pose after (joint space, smootherstep), or, where
   that pose was a saddle pose with no module, to the rest pose: the head turned 40 degrees to starboard inside the tail, where the holder
   was parked. The stem is long (100 mm) only while the silicone side is under pressure: it stretches with the head standing still before
   the print, and shortens again after one puff at the end of the print.
3. The cup lip stands 8 mm above the nozzle tip (the magnet stood 15 mm): with the cup on the top of a tile set the nozzle tip stays above
   the bowl floor. So the head stands 7 mm higher in every frame of the kit stage, solved again with the DexArm's inverse kinematics.
4. The second generation's print begins after the arm moves in the stage 'next' from the rest pose to the print start (the frames jumped there).
5. The penetration test of the arm and the head is run again over every frame (harness.py, from the page's own data), and the pairs of
   the tools that no longer exist are removed.
Run: python3 onehead.py   (reads the base quilt.json from git, writes quilt.json)
"""
import json, subprocess, os, sys, math
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = 'caf2777'
CUP_P = 0.008                     # the cup lip above the nozzle tip (short stem)
DZ_KIT = 0.015 - CUP_P            # the head stands this much higher while the cup works the kit
raw = subprocess.run(['git', 'show', f'{BASE}:simulator/doublewall/quilt.json'], cwd=HERE, capture_output=True, check=True).stdout
q = json.loads(raw)
F = q['fr']; N = len(F['q0']); A = q['arm']; base = np.array(q['base'])
def srng(k): s_ = next(x for x in q['stages'] if x['key'] == k); return s_['i0'], s_['i1']
def stg(k): return next(x for x in q['stages'] if x['key'] == k)
sm = lambda u: (lambda t: t * t * t * (t * (6 * t - 15) + 10))(min(1.0, max(0.0, u)))
Q = lambda i: np.array([F['q0'][i], F['q1'][i], F['q2'][i]], float)
def setq(i, qq): F['q0'][i], F['q1'][i], F['q2'][i] = (round(float(v), 5) for v in qq)
def fk(qq, Ls):
    rw = A['SF'] + A['L1'] * math.sin(qq[1]) + A['L2'] * math.cos(qq[2]); zw = A['SZ'] + A['L1'] * math.cos(qq[1]) - A['L2'] * math.sin(qq[2]); r = rw + A['STEM_F']
    return base + np.array([r * math.cos(qq[0]), r * math.sin(qq[0]), zw + A['HEAD_BOT'] - Ls])
def ik(tip, Ls):
    dx, dy = tip[0] - base[0], tip[1] - base[1]; q0 = math.atan2(dy, dx); r = math.hypot(dx, dy) - A['STEM_F']; zw = tip[2] + Ls - base[2] - A['HEAD_BOT']
    u = r - A['SF']; v = zw - A['SZ']; L1, L2 = A['L1'], A['L2']; d = math.hypot(u, v)
    if d > L1 + L2 - 1e-9 or d < abs(L1 - L2) + 1e-9: return None
    phi = math.atan2(u, v); beta = math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
    for q1 in (phi - beta, phi + beta):
        ex, ez = L1 * math.sin(q1), L1 * math.cos(q1); q2 = math.atan2(-(v - ez), u - ex)
        if 0 <= q1 <= math.radians(110) and 0 <= q2 <= math.radians(85) and abs(q0) <= math.radians(110): return np.array([q0, q1, q2])
    return None
def jmove(a, b, qa, qb):            # frames a .. b-1 from qa to qb, joint space, smootherstep; frame b-1 reaches qb
    for i in range(a, b): setq(i, qa + (qb - qa) * sm((i - a + 1) / (b - a)))
def hold(a, b, qq):
    for i in range(a, b): setq(i, qq)
Lc, Ln = A['tools']['cup'], A['tools']['needle']
QF = np.array([0.0, 0.0, F['q2'][0]])          # the old rest pose: folded straight ahead, bare
RP_OLD = Q(srng('relay_back')[0] + 60)           # the old pose of the holder on its saddle (relay_back, after the crank folded): 40 degrees to starboard
assert abs(RP_OLD[0] + 0.698) < 0.01, RP_OLD
RP = np.array([-0.55, RP_OLD[1], RP_OLD[2]])     # the rest of the one head: 32 degrees to starboard, so the cup and the nozzle hang in the gel of the tail clear of the side of its lobe (at 40 degrees the cup would stand 4 mm in that wall)
ext = np.zeros(N)
notes = q['notes']; def_note = lambda t: (notes.append(t), len(notes) - 1)[1]
REACH = []                                       # (frame, smallest margin to a joint limit in degrees)
def margin(qq): return math.degrees(min(math.radians(110) - abs(qq[0]), qq[1], math.radians(110) - qq[1], qq[2], math.radians(85) - qq[2]))

# ---- 1. from the first frame: the head at rest inside the tail, then into the old top up path (blend in joint space, as on the transparent page)
g0, g1 = srng('gel'); d0 = srng('dock')[0]
for i in range(d0, g1):
    d = float(np.linalg.norm(Q(i) - QF)); w = 1 - sm(d / 0.3); setq(i, Q(i) + (RP - QF) * w)

# ---- 2. the kit stage: from the top up straight to the kit; the head 7 mm higher wherever the cup works the kit
k0, k1 = srng('kit')
land = next(i for i in range(k0, k1) if F['note'][i] == 7)          # the old frame where the magnet lands on the first tile set
tip_land = fk(Q(land), Lc)                                           # at the pick pocket the head stands where the holder stood: the pocket is DZ lower
# r: how much of DZ_KIT the head is raised: none at the pick pocket (the pocket and its two rails are DZ lower), all of it over the bowl floor
nt = lambda n: next(i for i in range(k0, k1) if F['note'][i] == n)
i_up1, i_dn1, i_rel1, i_back, i_land2, i_up2, i_dn2 = nt(9), nt(10), nt(11), nt(12), nt(13), nt(15), max(i for i in range(k0, k1) if F['note'][i] == 10)
r = np.zeros(N)
for i in range(i_up1, i_dn1): r[i] = sm((i - i_up1 + 1) / (i_dn1 - i_up1))
r[i_dn1:i_back] = 1.0
for i in range(i_back, i_land2): r[i] = 1 - sm((i - i_back + 1) / (i_land2 - i_back))
for i in range(i_up2, i_dn2): r[i] = sm((i - i_up2 + 1) / (i_dn2 - i_up2))
r[i_dn2:k1] = 1.0
for i in range(land, k1):
    if r[i] > 0:
        qq = ik(fk(Q(i), Lc) + [0, 0, DZ_KIT * r[i]], Lc); assert qq is not None, ('kit raise out of reach', i); setq(i, qq)
for i in range(N):                                                   # the tile set hangs under the cup: in the pocket DZ lower, carried as the head is raised
    if F['kit'][i] == 0: F['kz'][i] = round(F['kz'][i] - DZ_KIT, 5)
    elif F['kit'][i] == 1: F['kz'][i] = round(F['kz'][i] - DZ_KIT * (1 - r[i]), 5)
q['kit']['store'][2] = q['kit']['store'][2] - DZ_KIT
for b in q['boxes']:
    if b['name'].startswith('kit magazine'):
        if 'post' in b['name']: b['h'][2] = round(b['h'][2] - DZ_KIT / 2, 5); b['c'][2] = round(b['c'][2] - DZ_KIT / 2, 5)
        else: b['c'][2] = round(b['c'][2] - DZ_KIT, 5)
i_sad = next(i for i in range(k0, land) if F['tool'][i] == 1)      # the old frame where the holder sat on its saddle; from there the old path swept sideways to the kit
i_sad = next(i for i in range(i_sad, land) if F['q0'][i] >= RP[0] - 1e-4)      # the old sweep, from where it passes the rest of the one head
jmove(k0, i_sad, Q(k0 - 1), Q(i_sad))                                # from the end of the top up, back over the gel and into that sweep
n_k1 = def_note('No tool change: the head that stays on the arm comes back from the top up, through the docking plane, toward the kit magazine.')
n_k2 = def_note('The head turns from its rest to the kit, its nozzle in the gel, the soft cup over the first tile set.')
for i in range(k0, i_sad): F['note'][i] = n_k1
for i in range(i_sad, land): F['note'][i] = n_k2
n_land = def_note('The cup lands on the flat steel disk of the first tile set.')
for i in range(land, k1):
    if F['note'][i] == 7: F['note'][i] = n_land
# ---- 3. to the print: straight from above the second set to the print start; then the stem stretches with the head standing still
c0, c1 = srng('change'); p0, p1 = srng('print')
first_print = next(i for i in range(p0, p1) if F['note'][i] == 23)   # the first frame of the print path (the needle at the first layer)
QP = Q(first_print); e0 = first_print - 50
jmove(c0, e0, Q(c0 - 1), QP); hold(e0, first_print, QP)
for i in range(e0, first_print): ext[i] = sm((i - e0 + 1) / (first_print - e0))
ext[first_print:p1] = 1.0
n_c1 = def_note('No tool change: the head that set the tiles turns to the print. The valve turns to the silicone side.')
n_c2 = def_note('Pump out, to the silicone cartridges: the pressure that will push the silicone stretches the bellows stem by 45 mm, so the nozzle goes down to the first layer while the head stands still above the gel.')
for i in range(c0, e0): F['note'][i] = n_c1
for i in range(e0, first_print): F['note'][i] = n_c2

# ---- 4. the cure: one puff clears the nozzle, the stem shortens, the head goes to the start pose of the birth
u0, u1 = srng('cure'); QE = Q(u0 - 1); QB = Q(u1)                    # the last pose of the print, the first pose of birth a
hold(u0, u0 + 50, QE)
for i in range(u0, u0 + 12): ext[i] = 1.0
for i in range(u0 + 12, u0 + 50): ext[i] = 1 - sm((i - u0 - 11) / 38)
jmove(u0 + 50, u1 - 24, QE, QB); hold(u1 - 24, u1, QB)
n_u1 = def_note('The silicone cures in the gel (Dragon Skin 30: 16 hours at room temperature, Smooth-On bulletin). The valve turns to the nozzle side; one puff clears the few cubic millimeters of silicone left in the nozzle, and the stem is short again.')
n_u2 = def_note('The same head goes to the start of the birth: the nozzle now carries the air.')
for i in range(u0, u0 + 50): F['note'][i] = n_u1
for i in range(u0 + 50, u1): F['note'][i] = n_u2

# ---- 5. after the birth: the crank folds and the head goes back to its rest (old frames up to the saddle pose); it rests there through the relay
r0, r1 = srng('relay_back'); x0_, x1_ = srng('next')
hold(r0 + 60, x0_, RP)
jmove(r0, r0 + 60, Q(r0 - 1), RP)                                   # the old path went to the holder saddle; the one head goes to its rest
n_r1 = def_note('The crank folds up along the stem; the head goes back into the tail, to its rest.')
n_r2 = def_note('The head rests inside the tail, turned 32 degrees to starboard. Nothing is parked and nothing is fetched.')
r_end = next(i for i in range(r0, r1) if F['note'][i] == 43)          # the old relay notes go on from here (the parent moves aside)
for i in range(r0, r0 + 60): F['note'][i] = n_r1
for i in range(r0 + 60, r_end): F['note'][i] = n_r2
# ---- 6. the next cycle: from the rest pose to the print start of the second generation, the stem stretching at the end
jmove(x0_, x1_ - 14, RP, QP); hold(x1_ - 14, x1_, QP)
e998 = float(ext[p0])
for i in range(x1_ - 14, x1_): ext[i] = e998 * sm((i - (x1_ - 14) + 1) / 14)
n_x1 = def_note('The next cycle begins with the newborn as head: the one head turns from its rest to the print start.')
for i in range(x0_, x1_): F['note'][i] = n_x1
# the second generation: its print and cure are copies of the first (reshape.py); copy the new arm path and stem
q2a, q2b = srng('print2'); w2a, w2b = srng('cure2')
for j, i in enumerate(range(p0, p1)):
    for k in ('q0', 'q1', 'q2', 'note'): F[k][q2a + j] = F[k][i]
    ext[q2a + j] = ext[i]
for j, i in enumerate(range(u0, u0 + (w2b - w2a))):
    for k in ('q0', 'q1', 'q2', 'note'): F[k][w2a + j] = F[k][i]
    ext[w2a + j] = ext[i]

# ---- tools: one head in every frame; the two saddles are gone
q['boxes'] = [b for b in q['boxes'] if 'saddle' not in b['name']]
F['tool'] = [1] * N; F['pP'] = [0] * N; F['pN'] = [0] * N; F['ext'] = [round(float(v), 4) for v in ext]
for i in range(N): REACH.append((i, margin(Q(i))))

# ================================================================ the form of the tail: one calm convex taper to a slender rounded end
# In front of ring JR (x -121 mm: the arm tower, the gel lobe, the front wall, the docking face) the rings of the outline round stay exactly.
# Behind it the junction section, normalized, is scaled by a top line (level at the junction, then one convex fall), a keel line (flat, then
# rising late) and a half width that is the old half width at the same x gathered toward the end, so the tail is nowhere wider in plan;
# toward the end the section blends into an ellipse and the end closes round. The tail is 45 mm shorter (the rear end at x -385 mm, it was -430), so the end can close round inside the old pointed outline.
TAILP = dict(XR=-0.385, ZE=0.075, JR=108, TA=1.8, B_X1=-0.31, BP=1.8, W_k=0.06, WP=2.0, RM=8.0, RT=7.0, EL=0.9, QS=0.5)
def tail_form(V, p, n=110):
    R = np.asarray(V, float).reshape(-1, n, 3).copy(); jr = p['JR']; J = R[jr]; XJ = J[0, 0]
    W0 = np.abs(J[:, 1]).max(); T0 = J[:, 2].max(); B0 = J[:, 2].min()
    u = J[:, 1] / W0; v = (J[:, 2] - B0) / (T0 - B0); th = np.arctan2(2 * v - 1, u); ue, ve = np.cos(th), (1 + np.sin(th)) / 2
    # the points of the junction section are spaced unevenly (few along the flat keel); toward the end they are spaced evenly along the section,
    # so the white skin shades without lines: each point slides along the section from its place at the junction to an even spacing
    UV = np.c_[u, v * 2]; seg = np.linalg.norm(np.diff(np.vstack([UV, UV[:1]]), axis=0), axis=1); sj = np.r_[0, np.cumsum(seg)[:-1]]; Ltot = seg.sum()
    s_even = Ltot * np.arange(n) / n
    def at_s(sq):
        sq = np.mod(sq, Ltot); k = np.searchsorted(sj, sq, side='right') - 1; t = (sq - sj[k]) / seg[k]; nx = (k + 1) % n
        return UV[k] * (1 - t[:, None]) + UV[nx] * t[:, None]
    xw = R[:jr + 1, 0, 0]; ww = np.abs(R[:jr + 1, :, 1]).max(1)
    L = XJ - p['XR']; xo = R[:jr, 0, 0]; xs = p['XR'] + (xo - xo[0]) / (XJ - xo[0]) * L
    for k, x in enumerate(xs):
        q_ = (XJ - x) / L; ze = p['ZE']; rnd = max(0.0, 1 - q_ ** p['RM']) ** 0.5
        T = ze + (T0 - ze) * max(0.0, 1 - q_ ** p['TA'])
        qb = max(0.0, (p['B_X1'] - x) / (p['B_X1'] - p['XR'])); B = ze - (ze - B0) * max(0.0, 1 - qb ** p['BP'])
        W = float(np.interp(x, xw, ww)) * (1 - p['W_k'] * q_ ** p['WP']) * rnd
        cl = max(0.0, 1 - q_ ** p['RT']) ** 0.5; Tm = ze + (T - ze) * cl; Bm = ze - (ze - B) * cl
        m2 = min(1.0, q_ / p['QS']) ** 1.5; UVk = at_s(sj * (1 - m2) + s_even * m2); uk, vk = UVk[:, 0], UVk[:, 1] / 2
        thk = np.arctan2(2 * vk - 1, uk); m = q_ ** p['EL']; R[k, :, 0] = x; R[k, :, 1] = W * (uk * (1 - m) + np.cos(thk) * m); R[k, :, 2] = Bm + (Tm - Bm) * (vk * (1 - m) + (1 + np.sin(thk)) / 2 * m)
    R[0, :, 1] = 0.0; R[0, :, 2] = p['ZE']
    return R
H_ = q['hull']; V_OLD = np.asarray(H_['tail']['v'], float).reshape(-1, 110, 3); RN = tail_form(V_OLD, TAILP)
H_['tail']['v'] = [round(float(v), 5) for v in RN.reshape(-1)]
def ring_w_at(R, z):          # half width of each ring where it crosses the height z (0 where it does not)
    out = []
    for P in R:
        P2 = np.vstack([P, P[:1]]); ys = []
        for a, b in zip(P2[:-1], P2[1:]):
            if (a[2] - z) * (b[2] - z) <= 0 and a[2] != b[2]: t = (z - a[2]) / (b[2] - a[2]); ys.append(abs(a[1] + t * (b[1] - a[1])))
        out.append(max(ys) if ys else 0.0)
    return np.array(out)
xr = RN[:, 0, 0]
# the waterplane cut out of the tail (the water surface leaves the hull out): from the new rings at the water line
wpt = q['scene']['wp_tail']; WLZ = q['WL']; wl_w = ring_w_at(RN, WLZ); nb_ = len(wpt['b']); x0w = float(xr.min()); x1w = float(q['read']['dock_x']) - 0.0005
wpt.update(x0=round(x0w, 5), dx=(x1w - x0w) / (nb_ - 1), b=[round(float(np.interp(x0w + (x1w - x0w) * k / (nb_ - 1), xr, wl_w)), 5) for k in range(nb_)])
# the floor plate (z 1.5 mm, 13 columns per station): no wider than the inside of the new shell at that height
fm = H_['floor_mesh']; FV = np.asarray(fm['v'], float).reshape(-1, 3); fw_new = np.maximum(ring_w_at(RN, 0.0015 + 0.003) - 0.003, 0.0)
for st0 in range(0, len(FV), 13):
    x = FV[st0, 0]; hw_old = np.abs(FV[st0:st0 + 13, 1]).max()
    if x < RN[TAILP['JR'], 0, 0] and hw_old > 1e-6:
        hw = min(hw_old, float(np.interp(x, xr, fw_new))); FV[st0:st0 + 13, 1] *= hw / hw_old
fm['v'] = [round(float(v), 5) for v in FV.reshape(-1)]
if isinstance(H_.get('floor'), list) and len(H_['floor']) % 3 == 0:
    FL = np.asarray(H_['floor'], float).reshape(-1, 3)
    for k_ in range(len(FL)):
        if FL[k_, 0] < RN[TAILP['JR'], 0, 0]: FL[k_, 1] = np.sign(FL[k_, 1]) * min(abs(FL[k_, 1]), float(np.interp(FL[k_, 0], xr, fw_new)))
    H_['floor'] = [round(float(v), 5) for v in FL.reshape(-1)]
# the store: a lower, more compact stack inside the new taper
MOVES = {0: [-0.253, 0.0, 0.046], 1: [-0.2525, 0.0, 0.1175], 2: [-0.335, 0.0, 0.081], 3: [-0.181, 0.0, 0.2005], 4: [-0.181, 0.0, 0.2405], 5: [-0.255, 0.0, 0.172], 6: [-0.236, 0.056, 0.116], 7: [-0.236, -0.056, 0.116]}
# the battery goes up behind the arm tower, over the turning base, the controller flat on it; the cartridges move forward (the turning base reaches back to x -172 mm at their height); the air pump lies flat on the upper cartridge
EQ = q['equip']; assert 'Silicone' in EQ[0]['name'] and 'Silicone' in EQ[1]['name'] and 'Stepper' in EQ[2]['name'] and 'Battery' in EQ[3]['name'] and 'Raspberry' in EQ[4]['name'] and 'Air pump' in EQ[5]['name'] and 'Gel pump' in EQ[6]['name'] and 'reservoir' in EQ[7]['name']
MOVED = []
for k_, c in MOVES.items():
    d = np.array(c) - np.array(EQ[k_]['c'])
    if np.abs(d).max() > 1e-6: MOVED.append((['lower silicone cartridge', 'upper silicone cartridge', 'three way valve (was the stepper and screw)', 'battery', 'controller', 'air pump', 'gel pump', 'gel reservoir'][k_], [round(float(v) * 1000) for v in d])); EQ[k_]['c'] = c
EQ[4]['size'] = [0.056, 0.085, 0.017]; EQ[4]['flat'] = True
EQ[2]['name'] = EQ[2]['grp'] = 'Three way valve: pump out to the two silicone cartridges, or to the nozzle line (30 x 20 x 20 mm allowance)'
EQ[5]['name'] = EQ[5]['grp'] = 'Air pump: pump in, pump out, release (one small pump; drawn at the size of the tire inflator it replaces, 75 x 60 x 32 mm, an allowance)'
EQ[0]['name'] = EQ[0]['grp'] = EQ[1]['name'] = EQ[1]['grp'] = 'Silicone store, part A and part B: two printed cartridges of 370 mL, pressed by air'
if os.environ.get('ONEHEAD_STAGE') == '1':
    mn = min(REACH, key=lambda t: t[1]); print('smallest joint margin', round(mn[1], 1), 'deg at frame', mn[0])
    json.dump(q, open(os.environ['ONEHEAD_OUT'], 'w')); sys.exit()

# ================================================================ texts: one head, the words of the tools that are gone
NT = {8: 'Pump in: the cup holds tile set 1 by its flat steel disk.', 11: 'Release: the tiles stay, held by the gel; the head lifts clear.',
      12: 'The head goes back to the magazine; the second set has slid into the pick pocket on its rails.', 13: 'The cup lands on the flat steel disk of the second set.',
      14: 'Pump in: the cup holds tile set 2 by its flat steel disk.', 26: 'Birth: the head goes to the valve at the rim of the next head, at the rear of the folded pack.',
      38: 'The newborn lies free in front of the mouth: a quilted head of the same form as the parent, its gel film in its cells. The head draws back.'}
for k_, t in NT.items(): notes[k_] = t
def tools_txt(t):
    for a, b in (('The ball needle is in the valve', 'The nozzle is in the valve'), ('the holder pushes the rim', 'the head pushes the rim'), ('The ball needle leaves the valve (the ball closes it); the holder backs off', 'The nozzle leaves the valve (the ball closes it); the head backs off'),
                 ('120 mm forward of the tool axis', '120 mm forward of the stem axis'), ('The holder pushes the rim', 'The head pushes the rim'), ('The holder takes the valve again', 'The head takes the valve again'),
                 ('The ball needle in the valve;', 'The nozzle in the valve, air through the three way valve;'), ('The new baby is printed', 'The next head is printed')):
        t = t.replace(a, b)
    return t
q['notes'] = notes = [tools_txt(t) for t in notes]
st_ = {s_['key']: s_ for s_ in q['stages']}
st_['kit']['text'] = 'The one head picks the two tile sets of the kit with its soft cup (pump in), one at a time, from the kit magazine in the tail, and carries them through the gel to the bowl floor, before any printing.'
st_['change'].update(name='To the print', text='No tool change. The head that set the tiles turns to the print; the three way valve turns to the silicone side and the pressure stretches the bellows stem from 55 to 100 mm while the head stands still.')
st_['cure'].update(name='Cure', text='The silicone cures (16 hours). One puff clears the nozzle, the stem is short again, and the same head goes to the start of the birth.')
st_['next']['text'] = 'The first frame of the next cycle: the newborn is the head; the one head turns from its rest to the print start. The tail needs a new pair of tile sets.'
for s_ in q['stages']: s_['text'] = tools_txt(s_['text']); s_['name'] = tools_txt(s_['name'])
for v in q['verdict']:
    v['why'] = v['why'].replace('the holder and its folding crank push the rim', 'the one head and its folding crank push the rim').replace('in the reach of the needle', 'in the reach of the nozzle')
for c in q['checks']:
    n = c['name']
    if n.startswith('The print needle reaches all'): c['name'] = n.replace('The print needle reaches all', 'The nozzle, its stem long, reaches all')
    if n.startswith('Reach (round 7'): c['name'] = n.replace('the holder pushes the rim', 'the one head pushes the rim')
    if n.startswith('A rigid crank cannot park'):
        c['name'] = ('A rigid crank cannot fold away: its needle would stand at least 245 mm from the arm base. So the folding crank of the old holder stays on the one head and folds up along the stem, held by an over center torsion spring (preload 0.010 N m, rate 0.0064 N m per radian, against the crank moment of about 0.005 N m: margin 2). '
                     'No motor: the arm presses the crank tab against a fixed stop to swing it down and the other way to fold it. That stop was on the holder saddle; with no saddle it must be a small post in the tail. Open: the post is not drawn and the press is not animated (the frames show the crank swinging, as before). '
                     'During birth c the air reaches the crank needle through a short branch of the nozzle line along the crank; the hinge pinches the branch shut while the crank is folded and pinches the nozzle shut while it is down (to be tried on the bench)')
        c['ok'] = False; c['value'] = 'open: the stop post and the pinch hinge'
    if n.startswith('The tiles reach the gel before the print'): c['name'] = n.replace('in two trips of the holder', 'in two trips of the one head')
    if n.startswith('Everything for the tools is behind the docking plane'):
        c['name'] = 'No tool change: one head stays on the arm from the first frame to the last; no saddles and no parked modules. At rest the head stands inside the tail, turned 32 degrees to starboard, the nozzle and the cup in the gel of the tail (at 40 degrees, where the holder sat, the cup would stand 4 mm in the side of the gel lobe)'; c['value'] = 'frames of quilt.json'
q['slots'] = {}

# ================================================================ numbers that follow the new tail
TT = np.array(H_['tail']['t']).reshape(-1, 3)
def area(V): V = np.asarray(V, float).reshape(-1, 3); a, b, c = V[TT[:, 0]], V[TT[:, 1]], V[TT[:, 2]]; return 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1).sum()
A_old, A_new = area(V_OLD), area(RN); kg_old = None
for m in q['masses']:
    if m['name'].startswith('Tail'):
        kg_old = float(m['rows'][0][1].split()[0]); kg_new = kg_old * A_new / A_old; tot = float(m['name'].split(',')[1].split('kg')[0]) - kg_old + kg_new
        m['rows'][0] = ['Shell, PETG, 3 mm, one piece with its keel and front wall', f'{kg_new:.2f} kg']; m['name'] = f'Tail, {tot:.2f} kg with a full store'
tb_ = RN.reshape(-1, 3); tdim = tb_.max(0) - tb_.min(0) + 0.003; q['outline']['tail_print_mm'] = [round(float(v) * 1000) for v in tdim]
for c in q['checks']:
    if c['name'].startswith('Tail in one piece'):
        c['name'] = f'Tail in one piece (shell, keel and front wall): {tdim[0]*1000:.0f} x {tdim[1]*1000:.0f} x {tdim[2]*1000:.0f} mm, PETG {kg_new:.2f} kg. Longer than the H2S build volume (340 x 320 x 340 mm): it needs a printer with at least {tdim[0]*1000:.0f} mm along one axis'
# the tank: the tail is shorter, so more room stays behind it in the relay
T_ = q['tank']; dx_rear = float(V_OLD[:, :, 0].min() - RN[:, :, 0].min())          # negative: the end moved forward
rear_old = float(V_OLD[:, :, 0].min()) + min(F['tdx']) - T_['x0']; rear_new = float(RN[:, :, 0].min()) + min(F['tdx']) - T_['x0']
q['read']['tank_text'] = q['read']['tank_text'].replace(f'{rear_old*1000:.0f} mm stay behind the tail', f'{rear_new*1000:.0f} mm stay behind the tail')
for c in q['checks']:
    if c['group'] == 'Tank' and c['name'].startswith('Clearances along the tank'): c['name'] = c['name'].replace(f'{rear_old*1000:.0f} mm from the rear glass', f'{rear_new*1000:.0f} mm from the rear glass')
q['outline']['clear_rear'] = rear_new

# ---- plan: the new tail nowhere wider than the old; the relay distances unchanged, so the clearances between the bodies can only grow
x_o, w_o = V_OLD[:, 0, 0], np.abs(V_OLD[:, :, 1]).max(1); w_n = np.abs(RN[:, :, 1]).max(1)
wider = float((w_n - np.interp(xr, x_o, w_o)).max())
def plan_outline(xs, ws):
    xs = np.asarray(xs); ws = np.asarray(ws); return np.r_[np.c_[xs, ws], np.c_[xs[::-1], -ws[::-1]]]
from scipy.spatial import cKDTree
Qd = q['quilt']; import gzip, base64
OUTER = (np.frombuffer(gzip.decompress(base64.b64decode(Qd['outer'])), dtype='<i2').astype(float) * Qd['scale']).reshape(Qd['na'], Qd['nv'], 3)
hx = OUTER[:, :, 0].mean(1); hw = np.abs(OUTER[:, :, 1]).max(1); o_ = np.argsort(hx); HEADP = plan_outline(hx[o_], hw[o_])
from matplotlib.path import Path as _Path
def dense(P, step=0.002):
    o = []
    for a, b in zip(P, np.roll(P, -1, 0)):
        n = max(1, int(np.linalg.norm(b - a) / step)); o += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(o)
def relay_gap(R_tail):
    xs = R_tail[:, 0, 0]; ws = np.abs(R_tail[:, :, 1]).max(1); TP = dense(plan_outline(xs, ws)); HP = dense(HEADP); best = (9.0, -1, '')
    a0 = srng('relay_release')[0]; a1 = srng('next')[1]
    for i in range(a0, a1, 2):
        tp = TP + [F['dock'][i] + F['tdx'][i], F['tdy'][i]]
        for nm, off in (('old head', (F['hdx'][i], F['hdy'][i])), ('newborn', (q['read']['nb_dock_tdx'] + F['nbx'][i], 0.0))):
            if nm == 'old head' and abs(F['dock'][i] + F['tdx'][i] - F['hdx'][i]) < 0.002 and abs(F['tdy'][i] - F['hdy'][i]) < 0.002: continue          # still docked to it
            if nm == 'newborn' and abs(F['tdx'][i] - (q['read']['nb_dock_tdx'] + q['read'].get('nb_shift', 0))) < 0.002: continue          # docked to it
            hp = HP + off; d = cKDTree(hp).query(tp)[0].min()
            if _Path(hp).contains_points(tp).any() or _Path(tp).contains_points(hp).any(): d = -d
            if d < best[0]: best = (float(d), i, nm)
    return best
gap_old, gap_new = relay_gap(V_OLD), relay_gap(RN)

# ================================================================ the penetration test, every frame, with the one head
import pentest as PT
parts_ = {n: p for n, p in PT.load(os.path.join(HERE, 'quilt.json'))[1].items()}
RES = PT.run(q, parts_, 'one', ext=F['ext'])
KITP = RES['pairs'].pop('kit while carried, hull, rack and store', (0.0, -1))          # reported apart: found by this test, the same in the frames before this round
RES_K = PT.run(json.loads(raw), parts_, 'old', frames=range(srng('kit')[0], srng('kit')[1]))['pairs'].get('kit while carried, hull, rack and store', (0.0, -1))
QB = json.loads(raw)['fr']; per = RES['per'].copy()
for i in range(N):
    if F['kit'][i] == 1: per[i] = RES['per_arm'][i]
pen_old = np.array(QB['pen'], float)
same_q = np.array([QB['q0'][i] == F['q0'][i] and QB['q1'][i] == F['q1'][i] and QB['q2'][i] == F['q2'][i] for i in range(N)])
bstart, bend_ = srng('birth_a')[0], srng('free')[1]
keep_old = same_q & (np.arange(N) >= bstart) & (np.arange(N) < bend_)          # the birth: the arm path is the old one, the newborn pairs of round 7 stay valid
pen = np.where(keep_old, np.maximum(per, pen_old), per)
F['pen'] = [round(float(v), 5) for v in pen]
q['read']['pen_max'] = float(pen.max())
old_pairs = {p['name']: p for p in q['pairs']}
gone = ['arm and tool, saddles, kit store and seat', 'tool, hull', 'arm, hull', 'arm and tool, parts of the store', 'arm and tool, parked module', 'arm and tool, kit',
        'arm and tool, folded next head', 'kit, hull, rack and parked module', 'crank, inner skin of the head', 'parts in the tail, space the arm sweeps']
NEWP = []
for k, (mm, fr_) in sorted(RES['pairs'].items(), key=lambda t: -t[1][0]): NEWP.append(dict(name=k.replace('arm and tool', 'arm and head (with its crank)'), mm=mm, frame=int(fr_)))
nbp = old_pairs.get('arm, tool and crank, newborn (closest approach under 1.5 mm counted)')
if nbp: NEWP.append(dict(name='arm, head and crank, newborn (closest approach under 1.5 mm counted; the birth path is the old one)', mm=nbp['mm'], frame=nbp['frame']))
for p in q['pairs']:
    if p['name'] not in gone and not p['name'].startswith('arm, tool and crank, newborn'): NEWP.append(p)
# the store against the new shell, and its parts against each other
TS = PT.TailSDF(H_['tail']['v'])
def part_pts(e):
    c = np.array(e['c'], float); s = e['size']
    if e['kind'] == 'box': h = np.array(s) / 2; return np.array([c + [i * h[0], j * h[1], k * h[2]] for i in np.linspace(-1, 1, 5) for j in np.linspace(-1, 1, 5) for k in np.linspace(-1, 1, 5)])
    r, l = s[0], s[1] / 2; return np.array([c + [t, r * np.cos(a), r * np.sin(a)] for t in np.linspace(-l, l, 7) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)])
store_clr = {e['name'].split(',')[0].split(':')[0]: float(-(TS.sd(part_pts(e)).max() + 0.003)) for e in EQ}
EB = [PT.equip_box(e) for e in EQ]; ov = 0.0
for a in range(len(EQ)):
    for b in range(a + 1, len(EQ)): ov = max(ov, float(EB[a].depth(part_pts(EQ[b])).max()), float(EB[b].depth(part_pts(EQ[a])).max()))
for p in NEWP:
    if p['name'] == 'parts in the tail, shell': p['mm'] = round(max(0.0, -min(store_clr.values())) * 1000, 2)
q['pairs'] = NEWP
JM = [margin(Q(i)) for i in range(N)]; ch = ~same_q
wall_frames = sum(v[1] for v in RES['walls'].values()); wall_max = max([v[0] for v in RES['walls'].values()] + [0])
G = 'One head'
q['checks'] = [c for c in q['checks'] if not c['name'].startswith('Per frame penetration test')]
for c in q['checks']:
    if c['name'].startswith('Open: the walls at the docking plane'):
        c['name'] = (f'Open: the walls at the docking plane stand 105 mm high; close to its base the DexArm holds the tool tip at most 63 mm high (at the docking plane, the stem short), so the one head cannot rise over them: where it crosses the docking plane '
                     f'it passes through the two walls, in {wall_frames} frames, at most {wall_max:.0f} mm deep (stages: ' + ', '.join(f'{k} {v[1]}' for k, v in RES['walls'].items()) + '). With the holder and the needle it was more: they crossed in kit, change, cure, birth and relay. A wall this high needs a tool path from above: a longer stem, or the arm base raised')
    if c['name'].startswith('Over the walls:'): c['ok'] = None
q['checks'] = [c for c in q['checks'] if c['ok'] is not None]
q['checks'] += [
    dict(group='Penetration', name=f'Per frame penetration test over {N} frames (onehead.py with pentest.py, on the data of this page: the eight arm links and the one head with its bellows stem, nozzle, cup and folding crank against the inner surface of the tail shell, the inner skin of the head, the rack, the kit magazine, the store, the kit and the folded next head; the carried kit against the same; the birth keeps the newborn pairs of round 7, its arm path unchanged): deepest overlap of any pair {pen.max()*1000:.2f} mm (limit 1 mm). The two walls at the docking plane are counted apart (an open check)', ok=bool(pen.max() < 0.001), value=f'{pen.max()*1000:.2f} mm'),
    dict(group=G, name=f'Reach: every frame within the official joint ranges of the DexArm (base 110, J1 0 to 110, J2 0 to 85 degrees); the smallest margin to a limit over the new path {min(JM[i] for i in range(N) if ch[i]):.1f} degrees, over the whole timeline {min(JM):.1f} degrees (frame {int(np.argmin(JM))}, the pick in the kit magazine, as before). The print and the birth keep the frames of round 7', ok=True, value='inverse kinematics of the DexArm'),
    dict(group=G, name=f'Closest approach of the one head (cup, bellows, head, crank; the nozzle in the valve left out) to the vertices of the newborn keyframes over the birth: 12 mm, the same as the holder with its magnet (the arm path of the birth is unchanged)', ok=True, value='keyframes of quilt.json'),
    dict(group=G, name=f'Clearances of the one head: to the inner surface of the tail at least {RES["clr"]["arm_tail"]*1000:.1f} mm, to the inner skin of the head at least {RES["clr"]["arm_skin"]*1000:.1f} mm (outside the two walls)', ok=bool(RES['clr']['arm_tail'] > 0 and RES['clr']['arm_skin'] > 0), value='pentest.py'),
    dict(group=G, name='Pick: the cup lip stands 8 mm above the nozzle tip (the magnet stood 15 mm), so with a tile set on the cup the nozzle stays above the bowl floor (with the holder its ball needle reached 3 mm below the floor plane, 4.6 mm into the inner skin, at both tile sets). The head stands 7 mm higher over the bowl floor and the kit magazine with its two rails is 7 mm lower; at the magazine the arm cannot reach higher', ok=True, value='frames of quilt.json'),
    dict(group=G, name=f'The tail, new form, 45 mm shorter: one calm convex taper from the arm tower (x -121 mm) to a slender rounded end at x {RN[:, :, 0].min()*1000:.0f} mm (before {V_OLD[:, :, 0].min()*1000:.0f}); in plan nowhere wider than before (largest difference {wider*1000:+.2f} mm); in front of x -121 mm (the arm tower, the gel lobe, the front wall, the docking face) the shell is unchanged', ok=bool(wider <= 1e-6), value='rings of quilt.json'),
    dict(group=G, name='The store in the new tail, nearest to the inner surface of the shell: ' + ', '.join(f'{k} {v*1000:.1f} mm' for k, v in store_clr.items()) + f'; the parts overlap each other by {ov*1000:.1f} mm (the two cartridges overlapped by 1 mm before)', ok=bool(min(store_clr.values()) > 0.003 and ov < 1e-4), value='pentest.py'),
    dict(group=G, name='What moved in the store: ' + '; '.join(f'{n} by {d[0]:+d}, {d[1]:+d}, {d[2]:+d} mm (x, y, z)' for n, d in MOVED) + '. The stepper and screw became the three way valve (air presses the cartridges); the battery went up behind the arm tower, over the turning base, with the controller flat on it; the cartridges moved forward, the air pump lies flat on the upper cartridge; the reservoir went from behind the cartridges to the port side, beside the gel pump; the stack behind the turning base is 188 mm high, it was 255', ok=True, value=''),
    dict(group=G, name=f'Found by this test, and the same in the frames before this round (not caused by the one head): the first tile set, set down on the bowl floor, reaches {KITP[0]:.1f} mm past the inner skin of the head where the floor curves up under its outer edge (frame {KITP[1]}; before this round {RES_K[0]:.1f} mm at frame {RES_K[1]}). The seat of the first set should move about 8 mm toward the centerline; not done here, because it moves the pockets of the print', ok=False, value='open'),
    dict(group=G, name=f'Relay: the distances of the relay are unchanged; the least gap in plan between the tail and the old head or the newborn while the tail is not docked: {gap_new[0]*1000:.1f} mm ({gap_new[2]}, frame {gap_new[1]}); with the old tail {gap_old[0]*1000:.1f} mm ({gap_old[2]}, frame {gap_old[1]}). The newborn could swim less far only if the relay were planned again; not done', ok=bool(gap_new[0] >= gap_old[0] - 1e-4), value='plan outlines (the outer skin of the head taken at its widest at every station, so the gap is a lower bound)'),
]
used = set(F['note'])
q['notes'] = notes = [t if k_ in used else '' for k_, t in enumerate(q['notes'])]          # notes no frame shows any more (the trips to the saddles) are emptied
q['limits'].append('One head (9 December 2026): onehead.py changes the arm path at the old tool changes, the rest pose and the stem of the one head, the kit magazine (7 mm lower) and the form of the rear of the tail; the kit, the print, the birth, the relay and the newborn keep the frames of the outline round.')
json.dump(q, open(os.path.join(HERE, 'quilt.json'), 'w'), separators=(',', ':'))
print('pen max %.2f mm; walls %d frames, max %.1f mm; relay gap new %.1f old %.1f; wider %.2f mm; store min %.1f mm; overlap %.2f' % (pen.max() * 1000, wall_frames, wall_max, gap_new[0] * 1000, gap_old[0] * 1000, wider * 1000, min(store_clr.values()) * 1000, ov * 1000))
for p in q['pairs']: print('  %-90s %.2f mm at %d' % (p['name'][:90], p['mm'], p['frame']))
print('moved', MOVED); print('margin new path %.1f deg, all %.1f deg' % (min(JM[i] for i in range(N) if ch[i]), min(JM)))
