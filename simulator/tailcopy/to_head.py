"""Tail copy, 10 Dec 2026: the born body becomes the quilted HEAD of the doublewall simulator (open mouth, open rear cuff).
A post process on tailcopy.json, no rerun of build.py: the new body's skins, its folded pack and its birth keyframes are
taken as they are from ../doublewall/quilt.json (read only); the parent's pose and arm during the birth follow that run.
Everything after the birth is the tail copy run replayed with the head in place of the tail shaped body (not recomputed).
The tank is made larger so that nothing stands at a glass wall."""
import json, gzip, base64, re, numpy as np
Q = json.load(open('../doublewall/quilt.json')); T = json.load(open('tailcopy.json'))
if T.get('head_born'): raise SystemExit('already converted; restore tailcopy.json from git first')
dec = lambda s, t='<i2': np.frombuffer(gzip.decompress(base64.b64decode(s)), dtype=t)
enc = lambda a: base64.b64encode(gzip.compress(np.ascontiguousarray(a).tobytes(), 9)).decode()
# ---- the head's skins, in the frame of the new body (pose x, y, yaw = 0.5953, 0, pi; the rear cuff at local x = 0.032)
NA, NV = Q['quilt']['na'], Q['quilt']['nv']
qo = dec(Q['quilt']['outer']).reshape(NA, NV, 3) * 5e-5; qi = dec(Q['quilt']['inner']).reshape(NA, NV, 3) * 5e-5
K = Q['nbk']; m = K['na'] * K['nv'] * 3; A = np.cumsum(dec(K['data']).reshape(-1, m).astype(np.int64), axis=0).reshape(-1, K['na'], K['nv'], 3) * K['scale']
kfin = int(np.argmax(np.all(np.abs(A - A[-1]).reshape(len(A), -1) < 1e-6, axis=1)))          # the first keyframe at rest
DX_DW = float((A[-1] - qo[::K['si'], ::K['sj']]).reshape(-1, 3).mean(0)[0])                      # where the newborn rests, ahead of its parent head
NEWPOSE = T['newpose']; FACE = 0.032
SHIFT = (NEWPOSE[0] - FACE) - (qo[0].mean(0)[0] + DX_DW)                                       # doublewall world -> tail copy world, so the cuff lands where the old face was
X0 = SHIFT                                                                                      # the parent's pose x while it prints and gives birth
def to_local(P): L = P.copy(); L[..., 0] = NEWPOSE[0] - (P[..., 0] + DX_DW + SHIFT); L[..., 1] = -P[..., 1]; return L
lo, li = to_local(qo), to_local(qi); xs = lo[..., 0].mean(1)
B = T['bodies']['F']; one = np.full(NA * NV, 255, np.uint8); span = xs[-1] - xs[0]
B.update(na=NA, nv=NV, x=[round(float(v), 5) for v in xs], outer=enc(np.round(lo / 5e-5).astype('<i2')), inner=enc(np.round(li / 5e-5).astype('<i2')), puff=enc(one), wall=enc(one),
         rims=[round(float(xs[0]), 4), round(float(xs[-1]), 4)], nose=False, se=[round(float(xs[0] + span * f), 4) for f in (1 / 3, 2 / 3)], so=[round(float(xs[0] + span * f), 4) for f in (1 / 6, 1 / 2, 5 / 6)], nch=NV // 4, kj=4)
# ---- the birth keyframes, as they are, moved into this tank
nk = kfin + 1; W = A[:nk].copy(); W[..., 0] += SHIFT
th_fin = np.linalg.norm(qo - qi, axis=2)[::K['si'], ::K['sj']]
s = np.clip((np.arange(nk) - 60) / max(1, nk - 70), 0, 1); s = 0.12 + 0.88 * (3 * s * s - 2 * s ** 3)
TH = np.clip(np.round(th_fin[None] * s[:, None, None] * 1e4), 1, 255).astype(np.uint8)
I16 = np.round(W / 5e-5).astype(np.int64).reshape(nk, -1); D = np.diff(I16, axis=0, prepend=np.zeros((1, I16.shape[1]), np.int64))
assert np.abs(D).max() < 32767
T['keys']['F'] = dict(idx=list(range(nk)), na=K['na'], nv=K['nv'], si=K['si'], sj=K['sj'], data=enc(D.astype('<i2')), th=enc(TH)); T['keys']['child'] = ['F'] * nk
# ---- the timeline of the print and the birth: the doublewall run, frame for frame
st = {x['key']: x for x in T['stages']}; dq = {x['key']: x for x in Q['stages']}; F = Q['fr']; fr = T['fr']
END = K['frames'][0] + 3 * kfin
MAP = [(st['birtha']['i0'], st['birtha']['i1'], dq['birth_a']['i0'], dq['birth_a']['i1']), (st['birthb']['i0'], st['birthb']['i1'], dq['birth_b']['i0'], dq['birth_c']['i1']), (st['birthd']['i0'], st['birthd']['i1'], dq['birth_d']['i0'], END)]
def at(a, g): i = int(np.floor(g)); j = min(len(a) - 1, i + 1); return a[i] + (a[j] - a[i]) * (g - i)
x_end = fr[st['birthd']['i1'] + 1]['red'][0]; hd_end = at(F['hdx'], END); rest_q = fr[st['birthd']['i1'] + 1]['q']
for f in range(0, st['birtha']['i0']):
    fr[f]['red'][0] = fr[f]['head'][0] = round(X0, 4); fr[f]['F'][1] = 0.0
for a, b, g0, g1 in MAP:
    for f in range(a, b + 1):
        g = g0 + (g1 - g0) * (f - a) / (b - a); r = fr[f]
        x = X0 + at(F['hdx'], g) * ((x_end - X0) / hd_end if hd_end else 1); r['red'] = [round(x, 4), 0.0, 0.0]; r['head'] = [round(x, 4), 0.0, 0.0]
        q = [at(F['q0'], g), at(F['q1'], g), at(F['q2'], g)]; w = max(0.0, (f - (st['birthd']['i1'] - 20)) / 20); w = w * w * (3 - 2 * w)
        r['q'] = [round(q[i] * (1 - w) + rest_q[i] * w, 4) for i in range(3)]; r['crank'] = round(at(F['crank'], g) * (1 - w), 3)
        r['F'][1] = round(min(kfin, (g - K['frames'][0]) / 3), 3); r['pen'] = 0.0
rx = F['rimx']; T['birth']['F'].update(push_h=round(abs(rx[dq['birth_b']['i1']] - rx[dq['birth_b']['i0']]), 4), push_c=round(abs(rx[dq['birth_c']['i1']] - rx[dq['birth_c']['i0']]), 4), back=round(abs(X0 - x_end), 4))
T['pack']['F'] = [round(v / 1000, 4) for v in Q['pack']['size_mm']]
# ---- a larger tank: nothing at a glass wall
tk = T['tank']; tk.update(x0=-1.62, x1=1.50, y1=0.56); g = tk['glass']
tk['inner_mm'] = [round((tk['x1'] - tk['x0'] - 2 * g) * 1000), round((2 * tk['y1'] - 2 * g) * 1000), tk['inner_mm'][2]]
tk['name'] = f"made to order (estimate): {tk['x1'] - tk['x0']:.2f} x {2 * tk['y1']:.2f} m outside, {tk['inner_mm'][0] / 1000:.2f} x {tk['inner_mm'][1] / 1000:.2f} m inside"
# ---- words
P = Q['pack']['size_mm']
st['print'].update(name='Print the new body', text=f"The needle prints the new body whole, in one print, folded flat on the bowl floor: a quilted head like the parent's own, laid flat and Z folded, {Q['pack']['layers']} layers, {P[0]:.0f} x {P[1]:.0f} x {P[2]:.0f} mm, two skins and the webs between them in Dragon Skin 30.")
st['birtha'].update(text='The ball needle of the holder in the valve at the rim. The keel fills first and straightens the lengthwise folds; the mouth end slides over the lower lip, cupped, on the keel.')
st['birthb'].update(text='The holder pushes the rim at 2 mm/s, then takes the valve again with its folding crank and pushes as far as the arm reaches. Air is fed with the advance, so each section opens only outside the lip.')
st['birthd'].update(text=f"The needle leaves the valve. The parent backs {abs(X0 - x_end) * 1000:.0f} mm on the wheels of its tail, its head with it; the new body slides over the lip and settles on the tank floor, its mouth open ahead and its rear cuff open toward the parent.")
T['text']['birth'] = "The new body is a quilted head, the same as the parent's head: an open mouth with a bowl like lower lip in front, an open cuff at the rear. It is printed whole, in one print, folded flat on the bowl floor, and born empty the way the quilted head simulator shows it: the keel fills first and opens the lengthwise folds, the holder and its folding crank push the rim while air is fed with the advance so each section fills only outside the lip, then the parent backs away and the new body settles on the tank floor."
SUB = [(r'at the starboard glass', 'on the starboard side'), (r'at the port glass', 'on the port side'), (r'at the tank edge', 'in the tank'), (r"new tail's face cuff", "new body's rear cuff"), (r"new tail's face", "new body's rear cuff"), (r'The new tail', 'The new body'), (r'the new tail', 'the new body'), (r'New tail', 'New body'), (r'new tail', 'new body'), (r'through its open face', 'through its open rear cuff')]
def walk(o):
    if isinstance(o, str):
        for a, b in SUB: o = re.sub(a, b, o)
        return o
    if isinstance(o, list): return [walk(v) for v in o]
    if isinstance(o, dict): return {k: (v if k in ('outer', 'inner', 'data', 'th', 'puff', 'wall') else walk(v)) for k, v in o.items()}
    return o
for k in ('stages', 'checks', 'notes', 'text', 'masses', 'pairs', 'parts', 'about'): T[k] = walk(T[k])
NOTE = "10 Dec 2026: the born body is now the quilted head (open mouth, open rear cuff), its skins, fold and birth taken as they are from the quilted head simulator. The stages after the birth are the earlier tail copy run replayed with this body in place of the tail shaped one; reach, fit and overlap in those stages are not recomputed yet. The tank is larger so that nothing stands at a glass wall."
T['notes'] = [NOTE] + T['notes']
T['checks'] = [dict(group='Bodies', name='Stages after the birth recomputed with the head shaped new body', ok=False, value='not yet: replayed from the run with a tail shaped body; the checks below that concern the new body date from that run')] + T['checks']
st['end'].update(name='Two bodies', short='Two bodies')
T['head_born'] = True
json.dump(T, open('tailcopy.json', 'w'), separators=(',', ':'))
print('kfin', kfin, 'shift', round(SHIFT, 4), 'parent x', round(X0, 4), '->', x_end, 'cuff world', round(NEWPOSE[0] - xs[0], 4), 'mouth world', round(NEWPOSE[0] - lo[..., 0].min(), 4), 'birth', T['birth']['F'], tk)
