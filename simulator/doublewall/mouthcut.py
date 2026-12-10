"""Born, Not Made, quilted head simulator: the mouth cut leans further back (10 December 2026).

The owner asked for a longer, more slender head and for a mouth cut that leans inward (the top of the opening further back than the lower
lip). Every head is one design: the docked head, the old head left in the relay and the newborn (its keyframes through the birth, and at
rest the parent's own grid) are the same quilted grid. This script makes the one change that keeps them all the same without running the
generator again (it cannot be run again safely: it writes into this folder, rebuilds index.html from an older template, and reshape.py and
onehead.py were applied after it):

1. The cut. The opening was a plane through the lower lip leaning LEAN0 (21.3 degrees) back from upright. It now leans LEAN degrees, turned
   about the horizontal line along the lower lip edge (the lowest point of the rim), so the lower lip, the shelf the newborn slides over and
   the lower part of the opening stay where they were and the top of the opening comes back. Only material is removed: on each column of
   the grid (a line from the docking rim to the mouth) the new rim is the point where the column crosses the new plane (each column keeps
   its small offset from the plane, as before). The rows from K0 to the rim are spread again over what is left of the column (a smoothstep
   map), so the grid is a resampling of the same surface: no new form anywhere.
2. The rolled edge. The quilt thins toward the mouth rim (14 mm in the field, about 4 mm at the rolled edge). On every column that was cut,
   the thickness near the new rim follows the same column's old taper, measured along the surface from the rim; the inner skin moves out
   along the old wall direction, the outer skin does not move. So the rolled edge, the cuff of the mouth, has the old form at the new place.
3. The newborn is the same grid. Its keyframes (nbk) are rewritten for the cut columns: where the front of the newborn moves as a rigid body
   (from the middle of birth b to the end of the cycle, at rest in front of the mouth included) the new keys are the same rigid transform
   of the new grid; before that (the folded pack, the strip on the floor and the ramp) each remaining material point keeps the position it
   had, read off the old keyed surface at its material row. The uv of the quilt texture follows the material row (quilt.cut), so the
   cells near the new rim are cut, not squeezed. The six circuits lose the cell centers beyond the new rim.
4. The numbers that follow: the mouth (top, length in side view, lean, width), the head area and silicone, the gel film, the air in the
   cells, the weight of the newborn and its load on the floor, the head alone on the floor, the masses, the tank text, and the checks and
   readouts that quote them. The penetration test of the arm and the one head (pentest.py) runs again over every frame against the new
   inner skin; the newborn is tested against the new head and the one head over the birth; the relay gap is measured again.
Run: python3 mouthcut.py   (reads the base quilt.json from git, writes quilt.json; about 4 minutes)
"""
import json, subprocess, os, sys, math, gzip, base64, re
sys.dont_write_bytecode = True          # no __pycache__ in the repository
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = '90c5a60'                  # quilt.json as onehead.py wrote it
LEAN = 28.0                       # the new lean of the mouth cut from upright (degrees); it was 21.3
K0 = 120                          # the rows from K0 to the rim are spread over what is left of each cut column
RS, RG, G = 1070.0, 1000.0, 9.81  # Dragon Skin 30, gel, g (as calc/r2.py)
raw = subprocess.run(['git', 'show', f'{BASE}:simulator/doublewall/quilt.json'], cwd=HERE, capture_output=True, check=True).stdout
q = json.loads(raw)
Q = q['quilt']; na, nv, SC = Q['na'], Q['nv'], Q['scale']; NL = na - 1
def g16(s): return np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype='<i2')
def e16(a): return base64.b64encode(gzip.compress(np.ascontiguousarray(a, dtype='<i2').tobytes(), 9, mtime=0)).decode()
Oi = g16(Q['outer']).reshape(na, nv, 3).copy(); Ii = g16(Q['inner']).reshape(na, nv, 3).copy()
O = Oi.astype(float) * SC; I = Ii.astype(float) * SC
sm3 = lambda u: (lambda t: t * t * (3 - 2 * t))(np.clip(u, 0.0, 1.0))

# ================================================================ 1. the cut
M = q['mouth']; n0 = np.array(M['n'], float); p0 = np.array(M['p0'], float); LEAN0 = math.degrees(math.atan2(n0[2], n0[0]))
zA = float(O[NL, :, 2].min()); A = p0 + np.array([-(zA - p0[2]) * n0[2] / n0[0], 0.0, zA - p0[2]])      # on the old plane, at the height of the lowest point of the rim
nn = np.array([math.cos(math.radians(LEAN)), 0.0, math.sin(math.radians(LEAN))])
T = np.full(nv, float(NL))
for j in range(nv):
    c = float((O[NL, j] - A) @ n0); f = (O[:, j] - A) @ nn - c
    if f[NL] <= 1e-7: continue
    i = NL
    while f[i] > 0: i -= 1
    T[j] = i + (-f[i]) / (f[i + 1] - f[i])
T = np.round(T, 4)
CUT = T < NL - 1e-6
assert (NL - T).max() * 1.5 / (NL - K0) < 0.95, 'the row map would fold over'
def srow(k, j):                    # material row (old fractional row) of new row k on column j
    k = np.asarray(k, float); return k + (T[j] - NL) * sm3((k - K0) / (NL - K0))
def at(P, j, s):                   # the old grid along column j at fractional rows s (linear between rows)
    s = np.asarray(s, float); i0 = np.clip(np.floor(s).astype(int), 0, NL - 1); f = (s - i0)[..., None]; return P[i0, j] * (1 - f) + P[i0 + 1, j] * f

TH = np.linalg.norm(O - I, axis=2); DIR = (O - I) / TH[..., None]
O2, I2 = O.copy(), I.copy()
ks = np.arange(K0 + 1, na)
for j in np.where(CUT)[0]:
    s = srow(ks, j); O2[ks, j] = at(O, j, s)
    cl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(O[:, j], axis=0), axis=1))]            # arc length along the old outer column
    c_at = lambda ss: np.interp(ss, np.arange(na), cl)
    d_new = c_at(T[j]) - c_at(s)                                                              # distance from the new rim
    s_old = np.interp(cl[NL] - d_new, cl, np.arange(na))                                      # the point as far from the old rim
    taper = np.interp(s_old, np.arange(na), TH[:, j])
    t_old = np.interp(s, np.arange(na), TH[:, j]); d = at(DIR, j, s); d /= np.linalg.norm(d, axis=1, keepdims=True)
    I2[ks, j] = O2[ks, j] - d * np.minimum(t_old, taper)[:, None]
# the rolled edge again: near a rim the old quilt bulged about half as much as in the field (outer relief 1.2 mm at the rim, 2.4 mm in the
# field, measured on this grid). On the cut columns the relief of both skins (each skin less its smoothed self) fades the same way toward the
# new rim, weighted by how deep the column was cut, so the cells close flat into the rim seam and the lower lip (hardly cut) keeps its form.
from scipy.ndimage import gaussian_filter1d
def smooth(P): return gaussian_filter1d(gaussian_filter1d(P, 4, axis=1, mode='wrap'), 1.5, axis=0, mode='nearest')
SO, SI = smooth(O2), smooth(I2); FADE = np.ones((na, nv)); DEPTH = np.zeros(nv)
for j in np.where(CUT)[0]:
    cl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(O[:, j], axis=0), axis=1))]; c_at = lambda ss: np.interp(ss, np.arange(na), cl)
    DEPTH[j] = cl[NL] - c_at(T[j]); d_new = c_at(T[j]) - c_at(srow(ks, j)); gj = float(sm3(DEPTH[j] / 0.010))
    FADE[ks, j] = 1 - gj * 0.5 * (1 - sm3(d_new / 0.030))
O2 = SO + (O2 - SO) * FADE[..., None]; I2 = SI + (I2 - SI) * FADE[..., None]
O2i, I2i = Oi.copy(), Ii.copy()
O2i[K0 + 1:, CUT] = np.round(O2[K0 + 1:, CUT] / SC).astype('<i2'); I2i[K0 + 1:, CUT] = np.round(I2[K0 + 1:, CUT] / SC).astype('<i2')
O2 = O2i.astype(float) * SC; I2 = I2i.astype(float) * SC
Q['outer'] = e16(O2i.reshape(-1)); Q['inner'] = e16(I2i.reshape(-1))
Q['cut'] = dict(k0=K0, t=[float(v) for v in T], about='material row of new row k on column j: k + (t[j] - (na - 1)) * smoothstep((k - k0) / (na - 1 - k0)) for k > k0 (mouthcut.py); the quilt texture is laid on the material row')

def mouth_of(Og, Ig):               # as the generator measured it: the inner rim, top at the roof column, length from there to the keel column, width across
    rim = Ig[NL]; top = rim[0]; bot = rim[nv // 2]
    return dict(top=top, height=float(np.linalg.norm(top - bot)), width=float(2 * np.abs(rim[:, 1]).max()), center=rim.mean(0))
def quad_area(P):                  # true area of the grid (two triangles per quad, the columns closed around), per quad
    P2 = np.concatenate([P, P[:, :1]], 1); a, b, c, d = P2[:-1, :-1], P2[1:, :-1], P2[1:, 1:], P2[:-1, 1:]
    return 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=2) + 0.5 * np.linalg.norm(np.cross(c - a, d - a), axis=2)
def quad_mean(F): F2 = np.concatenate([F, F[:, :1]], 1); return 0.25 * (F2[:-1, :-1] + F2[1:, :-1] + F2[1:, 1:] + F2[:-1, 1:])
WLZ = q['WL']
def budget(Og, Ig):
    dA = quad_area(Ig); th = quad_mean(np.linalg.norm(Og - Ig, axis=2)); zc = quad_mean(0.5 * (Og + Ig)[..., 2])
    return dict(A=float(dA.sum()), air=float((np.maximum(th - 0.0026, 0) * dA).sum()), A_sub=float(dA[zc < WLZ].sum()), air_sub=float((np.maximum(th - 0.0026, 0) * dA)[zc < WLZ].sum()))
m_old, m_new = mouth_of(O, I), mouth_of(O2, I2)
B0, B1 = budget(O, I), budget(O2, I2)
rA = B1['A'] / B0['A']; rAir = B1['air'] / B0['air']
print('cut columns %d of %d, deepest cut %.1f mm along the surface; top of the opening (inner) %s -> %s mm' % (CUT.sum(), nv, DEPTH.max() * 1e3, (m_old['top'] * 1e3).round(1), (m_new['top'] * 1e3).round(1)))
print('mouth length in side view %.1f -> %.1f mm, width %.1f -> %.1f mm' % (m_old['height'] * 1e3, m_new['height'] * 1e3, m_old['width'] * 1e3, m_new['width'] * 1e3))
print('inner skin area %.4f -> %.4f m2 (ratio %.5f); air in the cells ratio %.5f; under the water line: area %.5f -> %.5f m2, air %.3f -> %.3f L' % (B0['A'], B1['A'], rA, rAir, B0['A_sub'], B1['A_sub'], B0['air_sub'] * 1e3, B1['air_sub'] * 1e3))
if os.environ.get('MOUTHCUT_STAGE') == '1':
    np.savez(os.environ['MOUTHCUT_OUT'], O=O, I=I, O2=O2, I2=I2, T=T); sys.exit()

# ================================================================ 2. the newborn: the same grid, through every keyframe
K = q['nbk']; nk = len(K['frames']); kna, knv, si, sj = K['na'], K['nv'], K['si'], K['sj']
d_ = g16(K['data']).astype(np.int64).reshape(nk, -1); KI = np.cumsum(d_, axis=0); assert np.abs(KI).max() < 32767
P_old = (KI * K['scale']).reshape(nk, kna, knv, 3)
C0 = O[::si, ::sj]; C1 = O2[::si, ::sj]                                   # the parent's grid at the newborn's vertices, before and after
def loop_area(R_):
    c = R_.mean(0); return 0.5 * float(np.linalg.norm(np.cross(R_ - c, np.roll(R_, -1, 0) - c).sum(0)))
def kabsch(A_, B_):
    ca, cb = A_.mean(0), B_.mean(0); U, S_, Vt = np.linalg.svd((A_ - ca).T @ (B_ - cb))
    D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ D @ U.T; return R, cb - R @ ca
AFF = [(i, jc) for i in range(kna) for jc in range(knv) if CUT[jc * sj] and i * si > K0]          # the newborn vertices the cut changes
TOL = 0.0002                                                              # rigid within 0.2 mm (the keys are stored to 0.05 mm)
P_new = P_old.copy(); n_rigid = n_interp = n_rowrot = 0; FR_RIGID = np.zeros(nk, bool)
ROWS_AFF = sorted(set(i for i, jc in AFF))
for k in range(nk):
    P = P_old[k]; R, t = kabsch(C0[38:].reshape(-1, 3), P[38:].reshape(-1, 3)); FR_RIGID[k] = np.linalg.norm(C0[38:] @ R.T + t - P[38:], axis=2).max() < TOL
    RT = {}
    for i in range(min(ROWS_AFF) - 8, kna):                                # every section that is an open ring is a rigid copy of the design's ring (the birth model's PO)
        Rr, tr = kabsch(C0[i], P[i])
        if np.linalg.norm(C0[i] @ Rr.T + tr - P[i], axis=1).max() < TOL: RT[i] = (Rr, tr)
    OPN = {}
    for i in ROWS_AFF:                                                    # how far each section has opened: its enclosed area against the design's (as the page reads it)
        if i in RT: continue
        r_ = loop_area(P[i]) / loop_area(C0[i]); u_ = float(np.clip((r_ - 0.12) / 0.6, 0, 1)); OPN[i] = (u_ * u_ * (3 - 2 * u_), kabsch(C0[i], P[i])[0])
    for (i, jc) in AFF:
        if i in RT:                                                       # an open section: the new ring on the same pose (the model opens a grid row at once)
            Rr, tr = RT[i]; P_new[k, i, jc] = Rr @ C1[i, jc] + tr; n_rigid += 1; continue
        s = float(srow(i * si, jc * sj)) / si; r0 = min(int(np.floor(s)), kna - 2); f = s - r0
        base_ = P[r0, jc] * (1 - f) + P[r0 + 1, jc] * f                 # still the strip: the material point where the old keyed surface carried it (the strip places a point by its station)
        o_, Ro = OPN[i]
        if o_ > 0: base_ = base_ * (1 - o_) + (P[i, jc] + Ro @ (C1[i, jc] - C0[i, jc])) * o_; n_rowrot += 1          # a section on its way open: toward the pose of its ring
        P_new[k, i, jc] = base_; n_interp += 1
KN = np.round(P_new.reshape(nk, -1) / K['scale']).astype(np.int64)
same = np.ones(KN.shape[1], bool); same.reshape(kna, knv, 3)[[a for a, b in AFF], [b for a, b in AFF]] = False
assert (KN[:, same] == KI[:, same]).all() and np.abs(KN).max() < 32767
dd = np.diff(np.vstack([np.zeros((1, KN.shape[1]), np.int64), KN]), axis=0); assert np.abs(dd).max() < 32767
K['data'] = e16(dd.reshape(-1))
P_new = (KN * K['scale']).reshape(nk, kna, knv, 3)
print('newborn: %d vertices of %d changed; %d placements on the pose of an open section, %d read off the old keyed surface at their material row (%d of them in a section on its way open, blended toward its ring); front rigid in %d of %d keyframes' % (len(AFF), kna * knv, n_rigid, n_interp, n_rowrot, FR_RIGID.sum(), nk))
# the checks of the outline round, again on the new keys: at rest the newborn is the new design; the rigid rows are still rigid
off = np.array([q['read']['nb_dock_tdx'], 0, 0]); kb = next(i for i, f in enumerate(K['frames']) if f >= next(s_['i0'] for s_ in q['stages'] if s_['key'] == 'free'))
dev = float(np.linalg.norm(P_new[kb:] - (C1 + off)[None], axis=3).max()); zlow_old, zlow = float(P_old[..., 2].min()), float(P_new[..., 2].min())
worst_rigid = 0.0
for k in range(nk):
    R, t = kabsch(C0[38:].reshape(-1, 3), P_old[k, 38:].reshape(-1, 3)); rows = np.linalg.norm(C0 @ R.T + t - P_old[k], axis=2).max(1) < TOL
    if FR_RIGID[k] and rows.sum() >= 2:
        R2, t2 = kabsch(C1[rows].reshape(-1, 3), P_new[k][rows].reshape(-1, 3)); worst_rigid = max(worst_rigid, float(np.linalg.norm(C1[rows] @ R2.T + t2 - P_new[k][rows], axis=2).max()))
print('at rest from keyframe %d: at most %.2f mm from the new design; rows rigid before are rigid now within %.2f mm; lowest point %.1f mm (was %.1f)' % (kb, dev * 1e3, worst_rigid * 1e3, zlow * 1e3, zlow_old * 1e3))
assert dev < 0.0002 and worst_rigid < 0.0003
# the folded pack: the trimmed material lies inside the envelope that the pack mesh and the schematic G-code draw
kp = [k for k in range(nk) if K['frames'][k] < next(s_['i0'] for s_ in q['stages'] if s_['key'] == 'birth_a') + 30]
env_old = [(P_old[k].reshape(-1, 3).min(0), P_old[k].reshape(-1, 3).max(0)) for k in kp]; env_new = [(P_new[k].reshape(-1, 3).min(0), P_new[k].reshape(-1, 3).max(0)) for k in kp]
env_d = max(float(np.abs(a[0] - b[0]).max()) for a, b in zip(env_old, env_new)), max(float(np.abs(a[1] - b[1]).max()) for a, b in zip(env_old, env_new))
print('pack keyframes %d..%d: bounding box moved at most %.2f mm (min side), %.2f mm (max side)' % (kp[0], kp[-1], env_d[0] * 1e3, env_d[1] * 1e3))
if os.environ.get('MOUTHCUT_STAGE') == '2':
    np.savez(os.environ['MOUTHCUT_OUT'], O=O, I=I, O2=O2, I2=I2, T=T, P_old=P_old, P_new=P_new); sys.exit()

# ================================================================ 3. the circuits: the cell centers beyond the new rim go with the material
from scipy.spatial import cKDTree
MID = 0.5 * (O + I); TR = cKDTree(MID.reshape(-1, 3)); CQ = q['q']['circuits']
n_drop = 0
for ci, c in enumerate(Q['circuits']):
    p = np.array(c['p'], float).reshape(-1, 3); _, ix = TR.query(p); ii, jj = np.unravel_index(ix, (na, nv))
    keep = ii < T[jj] - 1.5                                                # a cell center within 1.5 rows of the new rim, or beyond it, is cut away
    n_drop += int((~keep).sum()); c['p'] = [round(float(v), 4) for v in p[keep].reshape(-1)]          # the serpentine goes on through the cells that are left, in the same order
    if not keep.all(): CQ['n_cells'][ci] = int(keep.sum()); CQ['length_m'][ci] = float(np.linalg.norm(np.diff(p[keep], axis=0), axis=1).sum())
CQ['steps_note'] = 'jumps and adjacent_fraction were counted before the mouth cut (mouthcut.py); the steps that now pass over a cut cell are not counted again'
N_SEG_OLD, N_SEG = 215, int(sum(CQ['n_cells'])); q['q']['cells']['n'] = N_SEG
print('circuits: %d cell centers cut away (of %d); circuits now %s cells, %s m' % (n_drop, N_SEG_OLD, CQ['n_cells'], [round(v, 2) for v in CQ['length_m']]))
LONGEST = max(CQ['length_m']); assert LONGEST == q['q']['q5']['longest_circuit_m'], 'the longest circuit changed: the clearing pressure would follow'

# ================================================================ 4. the mouth and the numbers that follow the head's area
mo = q['mouth']; mo['top'] = [float(v) for v in m_new['top']]; mo['height'] = m_new['height']; mo['width'] = m_new['width']; mo['center'] = [float(v) for v in m_new['center']]
mo['normal_deg'] = LEAN; mo['n'] = [float(v) for v in nn]; mo['rise'] = float(m_new['top'][2] - mo['p0'][2])
hd = q['q']['head']; hd['mouth_h_mm'] = m_new['height'] * 1e3; hd['mouth_w_mm'] = m_new['width'] * 1e3; hd['area_inner_m2'] *= rA
sil = q['q']['silicone']; dM_sil = sil['mass_kg'] * (rA - 1); dM_film = q['q']['q5']['kept_L'] * (rA - 1) * RG / 1e3
for k_ in ('area_face_m2', 'V_L', 'mass_kg'): sil[k_] *= rA
sil['air_L'] *= rAir
q5 = q['q']['q5']; q5['gel_cells_L'] *= rA; q5['kept_L'] *= rA; q5['flush_min'] *= rA
R_ = q['read']; R_['sil_L'] *= rA; R_['bead_m'] *= rA
for st_ in q['stages']:
    if st_['key'] in ('print', 'print2'): st_['real'] *= rA          # the print time follows the bead (design.py: bead length / feed x 1.15)
dW = G * (dM_sil + dM_film)                                         # all of it above the water line (checked above): the buoyancy does not change
FL = q['r2']['float']; W_old, FLN_old = FL['weight_N'], FL['floor_load_N']; FL['weight_N'] += dW; FL['floor_load_N'] += dW; FL['air_L'] *= rAir
print('silicone %.4f kg, gel film %.4f kg: newborn weight %.2f -> %.2f N, on the floor %.2f -> %.2f N' % (dM_sil, dM_film, W_old, FL['weight_N'], FLN_old, FL['floor_load_N']))
# the cupped strip on the lip: the contour of the opening where the strip passes (up to 80 mm above the lowest point of the rim) may only open up
zr = np.linspace(zA + 0.002, zA + 0.080, 40)
def half_w(Ig):
    rim = Ig[NL]; out = []
    for z in zr:
        ys = []
        for a, b in zip(rim, np.roll(rim, -1, 0)):
            if (a[2] - z) * (b[2] - z) <= 0 and a[2] != b[2]: ys.append(abs(a[1] + (z - a[2]) / (b[2] - a[2]) * (b[1] - a[1])))
        out.append(max(ys) if ys else 0.0)
    return np.array(out)
dw_cup = half_w(I2) - half_w(I)
print('opening where the strip passes: half width changed by %.2f to %.2f mm' % (dw_cup.min() * 1e3, dw_cup.max() * 1e3)); assert dw_cup.min() > -1e-4
# the rolled mouth edge drawn as a tube (hull.rim, round 7: a loop of 240 points within 1.5 mm of the inner rim row): each point goes to the same place along the new inner rim
RIM = np.asarray(q['hull']['rim'], float).reshape(-1, 3); r_old, r_new = I[NL], I2[NL]; RIMN = []
for p_ in RIM:
    j0 = int(np.argmin(np.linalg.norm(r_old - p_, axis=1))); best = None
    for ja, jb in (((j0 - 1) % nv, j0), (j0, (j0 + 1) % nv)):
        e = r_old[jb] - r_old[ja]; t_ = float(np.clip((p_ - r_old[ja]) @ e / (e @ e), 0, 1)); d_ = float(np.linalg.norm(r_old[ja] + t_ * e - p_))
        if best is None or d_ < best[0]: best = (d_, ja, jb, t_)
    _, ja, jb, t_ = best; RIMN.append(r_new[ja] * (1 - t_) + r_new[jb] * t_)
q['hull']['rim'] = [round(float(v), 4) for v in np.array(RIMN).reshape(-1)]
# the side section of the page: the roof line ends at the new top of the opening and runs down the cut to the lower lip
PR = q['hull']['prof']; xt_, zt_ = m_new['top'][0], m_new['top'][2]; xl_, zl_ = mo['lip']
PR['zt'] = [round(float(zt_ + (x - xt_) / (xl_ - xt_) * (zl_ - zt_)), 4) if x > xt_ else z for x, z in zip(PR['x'], PR['zt'])]

# ================================================================ 5. the texts that quote these numbers
def rep(obj, key, a, b, n=1):
    t = obj[key]; assert t.count(a) == n, (a, t[:200]); obj[key] = t.replace(a, b)
def chk_(start): return next(c for c in q['checks'] if c['name'].startswith(start))
f1 = lambda v: f'{v:.1f}'; f2 = lambda v: f'{v:.2f}'
W_new, FLN_new = q['r2']['float']['weight_N'], q['r2']['float']['floor_load_N']
st_print = next(s_ for s_ in q['stages'] if s_['key'] == 'print')
rep(st_print, 'text', '763 m of bead, 1.42 L of Dragon Skin 30', f"{R_['bead_m']:.0f} m of bead, {R_['sil_L']:.2f} L of Dragon Skin 30")
rep(q['notes'], 37, '(4.4 N on the floor', f'({f1(FLN_new)} N on the floor')
rep(chk_('The rim zone fills last'), 'name', 'against a mouth of 209 mm', f"against a mouth of {m_new['width']*1e3:.0f} mm")
c_ = chk_("The artist's side outline (round 7)")
c_['name'] = (f"The side outline: the roof in one gentle arch from the docking rim to the top of the mouth, now at x {m_new['top'][0]*1e3:.0f}, z {m_new['top'][2]*1e3:.0f} mm "
              f"(round 7, the artist's outline: 354, 325); the mouth cut leans back {LEAN:.0f} degrees from upright (the cut of round 7 leaned {LEAN0:.0f}), turned about the lower lip edge, so the lower lip, the shelf and the lower part of the opening stay; "
              f"the mouth {m_new['height']*1e3:.0f} mm long in side view (was {m_old['height']*1e3:.0f}), {m_new['width']*1e3:.0f} mm wide (was {m_old['width']*1e3:.0f}); the lower lip at x 425, z 143 mm (target 425, 143). "
              f"The cut only removes material near the rim (at most {DEPTH.max()*1e3:.0f} mm along the surface, on the roof); the rolled edge and the thinning of the quilt toward the rim follow the new rim")
rep(chk_('Float: the free newborn does not float'), 'name', 'it weighs 17.1 N, the air in its lower cells (its lip circuit still empty) carries all but 4.4 N, which rest on the tank floor; it lies level on the floor; it swims only on its own pump',
    f'the newborn weighs {f1(W_new)} N, the air in the lower cells (the lip circuit still empty) carries all but {f1(FLN_new)} N, which rest on the tank floor; the newborn lies level on the floor and swims only on the pump of the newborn')
c_ = chk_('Flow channels (round 3, point E)')
rep(c_, 'name', '215 channel segments', f'{N_SEG} channel segments ({N_SEG_OLD - N_SEG} of the 215 of round 3 lay beyond the new mouth rim)')
c_['name'] = c_['name'].rstrip('.') + ' (the steps were counted before the mouth cut of 10 December 2026; where a serpentine now passes over a cut cell the step is not counted again: open)'
rep(chk_('Printed full of gel'), 'name', '0.40 L in the 1 mm gaps', f"{q5['gel_cells_L']:.2f} L in the 1 mm gaps")
c_ = chk_('Quilted head alone with its gel at the water level')
m_alone_old, b_alone = 6.92, 6.41; assert '6.92 kg against 6.41 kg' in c_['name'] and '5.0 N on the floor' in c_['name']
dm = dM_sil + dM_film; m_alone = m_alone_old + dm; n_alone = (m_alone - b_alone) * G
rep(c_, 'name', '6.92 kg against', f'{f2(m_alone)} kg against'); rep(c_, 'name', '5.0 N on the floor', f'{f1(n_alone)} N on the floor')
rep(chk_('The soft strip passes the mouth cupped'), 'name', '(calc/cup.py).', f'(calc/cup.py). The mouth cut of 10 December 2026 leaves this part of the contour as it was or opens it (up to 80 mm above the lower lip edge the opening is {dw_cup.max()*1e3:.0f} mm wider at most on each side, nowhere narrower), so this clearance holds.')
for v in q['verdict']:
    if '215 cells' in v['why']: v['why'] = v['why'].replace('215 cells', f'{N_SEG} cells')
    if v['why'].startswith('0.40 L printed'): v['why'] = v['why'].replace('0.40 L printed', f"{q5['gel_cells_L']:.2f} L printed")
MH = q['masses'][1]; assert MH['name'] == 'Quilted head, 6.94 kg with its gel'
MH['name'] = f'Quilted head, {f2(6.94 + dm)} kg with the gel'; MH['rows'][0][1] = f"{f2(sil['mass_kg'])} kg"; MH['rows'][2][1] = f"{f2(q5['kept_L'] * RG / 1e3)} kg"; MH['rows'][4][1] = f"{f1(sil['air_L'])} L"
MH['note'] = f'On the floor alone: {f1(n_alone)} N.'
MP = q['masses'][2]; MP['rows'][1][1] = f"{f2(sil['V_L'])} L, {f2(sil['mass_kg'])} kg"; MP['rows'][2][1] = f"{q5['gel_cells_L']:.2f} L"
tt = R_['tank_text']; import re
mpar = float(re.search(r'the parent body (\d+\.\d) kg', tt).group(1)); mfill = float(re.search(r'about (\d+) kg filled', tt).group(1))
assert f'{mpar + dm:.1f}' == f'{mpar:.1f}' and f'{mfill + dm:.0f}' == f'{mfill:.0f}', 'the tank text would change'          # 20 g less: the rounded numbers stay
# ---- no pronouns for the bodies (page rule): the texts of earlier rounds that said it or its for the newborn, a head, the tail or the pack
PRON = [
    ('each part holds its own gel behind its wall:', 'the tail and the head each hold gel behind a wall:'),
    ('around its kit, layer by layer', 'around the kit, layer by layer'),
    ('settles level in front of the mouth, its floor on the tank floor', 'settles level in front of the mouth, the floor of the newborn on the tank floor'),
    ('its own lip circuit is filled with gel only when the tail docks to it)', 'the lip circuit of the newborn is filled with gel only when the tail docks to the newborn)'),
    ('a quilted head of the same form as the parent, its gel film in its cells.', 'a quilted head of the same form as the parent, with the gel film in the cells.'),
    ('The newborn swims away by itself: its mp6 pump draws water out of its keel cells and jets it backward through the outlet', 'The newborn swims away without help: the mp6 pump of the newborn draws water out of the keel cells and jets the water backward through the outlet'),
    ('lighter, it glides just over the floor', 'lighter, the newborn glides just over the floor'),
    ('and settles on the floor where it stops.', 'and settles on the floor where the glide ends.'),
    ('The parent moves aside on the wheels of its tail, a short way forward and 200 mm to port, the head with it.', 'The parent moves aside on the wheels of the tail, a short way forward and 200 mm to port, the head going along.'),
    ('The old head stays, empty of its next head, its gel still in its lobe.', 'The old head stays, the next head gone, the gel still in the lobe of the old head.'),
    ('Behind the newborn, the tail moves onto its axis. The newborn has not moved: it lies where it came to rest.', 'Behind the newborn, the tail moves onto the axis of the newborn. The newborn has not moved: the newborn lies where the glide ended.'),
    ('The old head keeps its own 5.21 L as ballast.', 'The old head keeps the 5.21 L in the lobe as ballast.'),
    ('docks from behind, its front wall against the rear wall of the head', 'docks from behind, the front wall of the tail against the rear wall of the head'),
    ('prints the next head folded flat around its kit:', 'prints the next head folded flat around the kit:'),
    ('the parent body backs away on its wheels', 'the parent body backs away on the wheels of the tail'),
    ('200 mm to port, the head with it, clear of the lane', '200 mm to port, the head going along, clear of the lane'),
    ('to the newborn where it stopped.', 'to the newborn where the newborn stopped.'),
    ('Gel into the newborn, then its lip circuit at 9 kPa.', 'Gel into the newborn, then the lip circuit of the newborn at 9 kPa.'),
    ('docked to the newborn, now its head, the tail prints', 'docked to the newborn, now the head of the tail, the tail prints'),
    ('resting on the lip, it clears the rim offset by half its thickness plus 2 mm', 'resting on the lip, the strip clears the rim offset by half the strip thickness plus 2 mm'),
    ('As a flat box it would be 97 mm too wide', 'As a flat box the strip would be 97 mm too wide'),
    ('the strip leaves the stack along its own length, the folds travel along it and', 'the strip leaves the stack lengthwise, the folds travel along the strip and'),
    ('(61 at the lip): its weight there costs 3.17 N', '(61 at the lip): the weight of that part costs 3.17 N'),
    ('estimate); behind it the gel drags', 'estimate); behind that part the gel drags'),
    ('the needle serves it from x = 117 mm', 'the needle serves the pack from x = 117 mm'),
    ('17 mm of gel over it', '17 mm of gel over the pack'),
    ('Tail alone in 80.7 mm of water with its gel,', 'Tail alone in 80.7 mm of water with the gel of the tail,'),
    ('Quilted head alone with its gel at the water level', 'Quilted head alone with the gel of the head at the water level'),
    ('goes round it in the starboard lane, docks on the rim of the newborn where it rests, fills it with 5.19 L of gel from the bottle through its line', 'goes round the old head in the starboard lane, docks on the rim of the newborn where the newborn rests, fills the newborn with 5.19 L of gel from the bottle through the gel line of the tail'),
    ('the 6.21 L of every cycle) and its lip circuit at 9 kPa', 'the 6.21 L of every cycle) and the lip circuit of the newborn at 9 kPa'),
    ('the inner floor under it stands at most', 'the inner floor under the pack stands at most'),
    ('Tail, front wall: its floor plate and shell rise', 'Tail, front wall: the floor plate and shell of the tail rise'),
    ('340 x 320 x 340 mm): it needs a printer', '340 x 320 x 340 mm): the tail needs a printer'),
    ('the outer skin of the head taken at its widest at every station', 'the outer skin of the head taken at the widest point of every station'),
    ('0.14 L in its lip circuit.', '0.14 L in the lip circuit of the newborn.'),
    ('the folded next head is tested as its box against the arm and its points against the inner face.', 'the folded next head is tested as a box against the arm and as points against the inner face.'),
    ('so every head rests on its keel on the tank floor.', 'so every head rests on the keel on the tank floor.'),
    ('80 mm stay behind the tail when it has backed away in the relay', '80 mm stay behind the tail when the tail has backed away in the relay'),
    ('(97 mm short of the opening at its tightest height). Even narrower, it would have to leave the gel', '(97 mm short of the opening at the tightest height). Even narrower, the pack would have to leave the gel'),
    ('folded 4 across it would clear the rim by only', 'folded 4 across the strip would clear the rim by only'),
    ('Pushed flat over the lip it does not buckle,', 'Pushed flat over the lip the strip does not buckle,'),
    ('folded 3 along it stands 132 mm tall', 'folded 3 along the pack stands 132 mm tall'),
    ('With 1.0 mm skins and 0.8 mm gaps it would still be 205 mm long', 'With 1.0 mm skins and 0.8 mm gaps the pack would still be 205 mm long'),
    ('Push the strip partly inflated, so that it carries the push like a beam', 'Push the strip partly inflated, so that the strip carries the push like a beam'),
    ('70 mm more than the mouth gives at the heights it must pass.', '70 mm more than the mouth gives at the heights the strip must pass.'),
]
def visible_strings():
    for lst, key in ((q['notes'], None), (q['limits'], None)):
        for i in range(len(lst)): yield lst, i
    for s_ in q['stages']: yield s_, 'text'; yield s_, 'name'
    for c in q['checks']: yield c, 'name'; yield c, 'value'
    for v in q['verdict']: yield v, 'why'; yield v, 'point'
    for m in q['masses']:
        yield m, 'name'; yield m, 'note'
        for r in m['rows']: yield r, 0; yield r, 1
    yield q['read'], 'tank_text'
    for a in q['q']['q1']['attempts']: yield a, 'name'; yield a, 'why'
for a, b in PRON:
    n = 0
    for o, k in visible_strings():
        t = o[k] if (isinstance(o, list) or k in o) else None
        if isinstance(t, str) and a in t: o[k] = t.replace(a, b); n += t.count(a)
    assert n >= 1, ('pronoun text not found', a)
q['limits'].append(f'Mouth cut (10 December 2026): mouthcut.py leans the cut of the mouth back {LEAN:.0f} degrees (the cut of round 7 leaned {LEAN0:.0f}) about the lower lip edge, on the one head grid that every head shares; the newborn keyframes follow the new grid; the arm, the print, the birth path and the relay are those of the one head round. The pack and the schematic G-code are the envelope of the folded body and did not change: the material cut away lay inside that envelope.')
if os.environ.get('MOUTHCUT_STAGE') == '5': sys.exit()

# ================================================================ 6. the tests again, on the new head
import pentest as PT
F = q['fr']; N = len(F['q0']); stg = {}; [stg.update({i: s_['key'] for i in range(s_['i0'], s_['i1'])}) for s_ in q['stages']]
srng = lambda k: next((s_['i0'], s_['i1']) for s_ in q['stages'] if s_['key'] == k)
parts_ = PT.load(os.path.join(HERE, 'quilt.json'))[1]
RES = PT.run(q, parts_, 'one', ext=F['ext'])
KITP = RES['pairs'].pop('kit while carried, hull, rack and store', (0.0, -1))
per = RES['per'].copy()
for i in range(N):
    if F['kit'][i] == 1: per[i] = RES['per_arm'][i]
q7 = json.loads(subprocess.run(['git', 'show', 'caf2777:simulator/doublewall/quilt.json'], cwd=HERE, capture_output=True, check=True).stdout)['fr']          # the outline round: the newborn pairs of round 7
same_q = np.array([q7['q0'][i] == F['q0'][i] and q7['q1'][i] == F['q1'][i] and q7['q2'][i] == F['q2'][i] for i in range(N)])
b0, b1 = srng('birth_a')[0], srng('free')[1]; keep_old = same_q & (np.arange(N) >= b0) & (np.arange(N) < b1)
pen = np.where(keep_old, np.maximum(per, np.array(q7['pen'], float)), per)
pen_base = np.array(json.loads(raw)['fr']['pen'], float)
F['pen'] = [round(float(v), 5) for v in pen]; R_['pen_max'] = float(pen.max()); q['r2']['pen_birth'] = float(pen[b0:b1].max())
print('penetration: worst %.2f mm (before this round %.2f); frames where it grew: %d; birth %.2f mm' % (pen.max() * 1e3, pen_base.max() * 1e3, int((pen > pen_base + 1e-5).sum()), pen[b0:b1].max() * 1e3))
for k_, v_ in sorted(RES['pairs'].items(), key=lambda t: -t[1][0]): print('   %-70s %.2f mm at %d' % (k_, v_[0], v_[1]))
NEWP = [dict(name=k_.replace('arm and tool', 'arm and head (with its crank)'), mm=v_[0], frame=int(v_[1])) for k_, v_ in sorted(RES['pairs'].items(), key=lambda t: -t[1][0])]
OLDP = [p_ for p_ in q['pairs'] if not p_['name'].startswith('arm and head (with its crank)')]
q['pairs'] = [p_ for p_ in OLDP if p_['name'].startswith('arm, head and crank, newborn')] + NEWP + [p_ for p_ in OLDP if not p_['name'].startswith('arm, head and crank, newborn')]
# the newborn against the head it leaves, and the one head against the newborn, over the birth: the new keys against the new head, the old against the old
skin_old = PT.HeadSkin(json.loads(raw)); skin_new = PT.HeadSkin(q)
AFFm = np.zeros((kna, knv), bool); AFFm[[a for a, b in AFF], [b for a, b in AFF]] = True
A_ = q['arm']; base_ = np.array(q['base']); nb_in = dict(old=0.0, new=0.0); clos = dict(old=9.0, new=9.0)
for kk, fi in enumerate(K['frames']):
    if fi >= b1: break
    off_ = np.array([F['hdx'][fi], F['hdy'][fi], 0.0])
    for nm, PP, sk in (('old', P_old[kk], skin_old), ('new', P_new[kk], skin_new)):
        e = sk.e(PP.reshape(-1, 3) - off_); nb_in[nm] = max(nb_in[nm], float(np.maximum(e, 0).max()))
    qq = np.array([F['q0'][fi], F['q1'][fi], F['q2'][fi]]); ap, J_ = PT.K.link_points(parts_, A_, base_, qq, 8); tp, tc, ts = PT.tool_pts(A_, base_, qq, 'one', F['crank'][fi], F['ext'][fi])
    o_ = PT.K.head_origin(A_, base_, qq); ax_ = np.hypot(tp[:, 0] - o_[0], tp[:, 1] - o_[1]) < 0.008; low = tp[:, 2] < o_[2] - 0.030
    pts = np.vstack([ap, tp[~(ax_ & low)]]) + [F['dock'][fi] + F['tdx'][fi], F['tdy'][fi], 0]; T_ = cKDTree(pts)
    for nm, PP in (('old', P_old[kk]), ('new', P_new[kk])): clos[nm] = min(clos[nm], float(T_.query(PP[AFFm])[0].min()))
print('newborn vertices past the inner skin of the head (nearest vertex test, pentest.HeadSkin), birth: before %.2f mm, now %.2f mm' % (nb_in['old'] * 1e3, nb_in['new'] * 1e3))
print('one head and arm to the newborn vertices the cut moved, birth: before %.1f mm, now %.1f mm' % (clos['old'] * 1e3, clos['new'] * 1e3))
assert nb_in['new'] <= nb_in['old'] + 1e-4 and clos['new'] > 0.0015
# the relay: plan outlines (onehead.py), the head taken at its widest at every station
from matplotlib.path import Path as _Path
def plan_outline(xs, ws): xs = np.asarray(xs); ws = np.asarray(ws); return np.r_[np.c_[xs, ws], np.c_[xs[::-1], -ws[::-1]]]
def dense(P_, step=0.002):
    o = []
    for a, b in zip(P_, np.roll(P_, -1, 0)):
        n_ = max(1, int(np.linalg.norm(b - a) / step)); o += [a + (b - a) * t_ for t_ in np.linspace(0, 1, n_, endpoint=False)]
    return np.array(o)
def relay_gap(OUT):
    hx = OUT[:, :, 0].mean(1); hw = np.abs(OUT[:, :, 1]).max(1); o_ = np.argsort(hx); HP = dense(plan_outline(hx[o_], hw[o_]))
    Rt = np.asarray(q['hull']['tail']['v'], float).reshape(-1, 110, 3); TP = dense(plan_outline(Rt[:, 0, 0], np.abs(Rt[:, :, 1]).max(1))); best = (9.0, -1, '')
    for i in range(srng('relay_release')[0], srng('next')[1], 2):
        tp = TP + [F['dock'][i] + F['tdx'][i], F['tdy'][i]]
        for nm, off2 in (('old head', (F['hdx'][i], F['hdy'][i])), ('newborn', (R_['nb_dock_tdx'] + F['nbx'][i], 0.0))):
            if nm == 'old head' and abs(F['dock'][i] + F['tdx'][i] - F['hdx'][i]) < 0.002 and abs(F['tdy'][i] - F['hdy'][i]) < 0.002: continue
            if nm == 'newborn' and abs(F['tdx'][i] - (R_['nb_dock_tdx'] + R_.get('nb_shift', 0))) < 0.002: continue
            hp = HP + off2; d = cKDTree(hp).query(tp)[0].min()
            if _Path(hp).contains_points(tp).any() or _Path(tp).contains_points(hp).any(): d = -d
            if d < best[0]: best = (float(d), i, nm)
    return best
gap0, gap1 = relay_gap(O), relay_gap(O2)
print('relay gap in plan: before %.1f mm (%s, frame %d), now %.1f mm (%s, frame %d)' % (gap0[0] * 1e3, gap0[2], gap0[1], gap1[0] * 1e3, gap1[2], gap1[1]))
assert gap1[0] >= gap0[0] - 1e-4

# ---- the checks and readouts of the tests
c_ = chk_('Per frame penetration test over'); c_['value'] = f'{pen.max()*1000:.2f} mm'; c_['ok'] = bool(pen.max() < 0.001)
c_['name'] = re.sub(r'deepest overlap of any pair \d+\.\d\d mm', f'deepest overlap of any pair {pen.max()*1000:.2f} mm', c_['name'])
c_['name'] = c_['name'].replace('(onehead.py with pentest.py,', '(onehead.py with pentest.py, run again by mouthcut.py on the head with the new mouth cut,')
for v in q['verdict']:
    if 'Deepest overlap over the birth' in v['why']: v['why'] = re.sub(r'Deepest overlap over the birth \d+\.\d\d mm', f'Deepest overlap over the birth {pen[b0:b1].max()*1000:.2f} mm', v['why'])
c_ = chk_('Clearances of the one head')
c_['name'] = f'Clearances of the one head: to the inner surface of the tail at least {RES["clr"]["arm_tail"]*1000:.1f} mm, to the inner skin of the head at least {RES["clr"]["arm_skin"]*1000:.1f} mm (outside the two walls)'; c_['ok'] = bool(RES['clr']['arm_tail'] > 0 and RES['clr']['arm_skin'] > 0)
wall_frames = sum(v[1] for v in RES['walls'].values()); wall_max = max([v[0] for v in RES['walls'].values()] + [0])
c_ = chk_('Open: the walls at the docking plane')
c_['name'] = re.sub(r'in \d+ frames, at most \d+ mm deep \(stages: [^)]*\)', f'in {wall_frames} frames, at most {wall_max:.0f} mm deep (stages: ' + ', '.join(f'{k} {v[1]}' for k, v in RES['walls'].items()) + ')', c_['name'])
c_ = chk_('Found by this test, and the same in the frames before this round')
c_['name'] = re.sub(r'reaches \d+\.\d mm past the inner skin of the head where the floor curves up under its outer edge \(frame \d+;', f'reaches {KITP[0]:.1f} mm past the inner skin of the head where the floor curves up under its outer edge (frame {KITP[1]};', c_['name'])
c_ = chk_('Relay: the distances of the relay are unchanged')
c_['name'] = re.sub(r'while the tail is not docked: \d+\.\d mm \((\w+( \w+)?), frame \d+\)', f'while the tail is not docked: {gap1[0]*1000:.1f} mm ({gap1[2]}, frame {gap1[1]})', c_['name'])
c_['ok'] = bool(gap1[0] >= gap0[0] - 1e-4)
c_ = chk_('No collapse: from the end of the birth')
c_['name'] = re.sub(r'at most \d+\.\d mm from it', f'at most {dev*1000:.1f} mm from it', c_['name'])
c_ = chk_('Rows that have come down on the tank floor')
c_['name'] = re.sub(r'lowest point of the newborn over all keyframes -?\d+\.\d mm', f'lowest point of the newborn over all keyframes {zlow*1000:.1f} mm', c_['name'])
q['checks'].append(dict(group='Mouth cut', name=(f'One head, one cut: the head of the parent, the old head in the relay and the newborn are the same grid with the same mouth cut. The newborn keyframes follow the cut: '
    f'{len(AFF)} of the {kna * knv} newborn vertices moved; at rest at most {dev*1000:.2f} mm from the new design (the keys are stored to 0.05 mm); every section that was a rigid copy of the design is one now (within {worst_rigid*1000:.2f} mm); '
    f'a section still folded keeps each remaining material point where the birth model placed that point; a section that is opening blends toward the ring of that section. The folded pack keeps the same envelope ({env_d[1]*1000:.1f} mm change): the material cut away lay inside the envelope'),
    ok=True, value='mouthcut.py'))
q['checks'].append(dict(group='Mouth cut', name=(f'The new cut against the birth and the arm: newborn vertices past the inner skin of the head over the birth (nearest vertex test) {nb_in["new"]*1000:.2f} mm (before the cut {nb_in["old"]*1000:.2f}); '
    f'the one head and the arm come no closer than {clos["new"]*1000:.0f} mm to the newborn vertices the cut moved (before {clos["old"]*1000:.0f} mm), so the newborn pairs of round 7 stand; the arm path is unchanged'),
    ok=bool(nb_in['new'] <= nb_in['old'] + 1e-4), value='mouthcut.py'))
q['checks'].append(dict(group='Mouth cut', name=(f'Numbers that follow the smaller head: inner skin {rA*100-100:+.1f} percent of area, so the silicone {f2(sil["V_L"])} L ({f2(sil["mass_kg"])} kg), the bead {R_["bead_m"]:.0f} m and the print time {next(s_["real"] for s_ in q["stages"] if s_["key"] == "print")/3600:.1f} h, '
    f'the gel left in the gaps {q5["gel_cells_L"]:.2f} L, the air in the cells {f1(sil["air_L"])} L; the newborn {f1(W_new)} N, {f1(FLN_new)} N on the floor; all the material cut away stood above the water line, so the buoyancy is unchanged. '
    f'Scaled with the area, not derived again: the quilt solve (cells, arches) of derive.py was not run again; the cells along the new rim are cut, not drawn again'),
    ok=True, value='mouthcut.py'))
json.dump(q, open(os.path.join(HERE, 'quilt.json'), 'w'), separators=(',', ':'))
print('wrote quilt.json')
