"""A pack that can really be folded: a tube whose sides are tucked in like a paper bag (4 layers), folded twice along its length (3 x 4 = 12 layers, pitch 5.14 mm, as printed on the page).
load(which) -> dict(rest, tris, start, solid, extra, NU, NV)"""
import json, os, sys, numpy as np
C = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, C + '/engine'); import skin
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; NU, NV = 49, 64
def caps(P): return np.vstack([P.reshape(-1, 3), P[0].mean(0), P[-1].mean(0)])
def tri():
    T = []
    for u in range(NU - 1):
        for w in range(NV): a = u * NV + w; b = u * NV + (w + 1) % NV; T += [(a, b, b + NV), (a, b + NV, a + NV)]
    for w in range(NV): T += [(NU * NV, (w + 1) % NV, w), (NU * NV + 1, (NU - 1) * NV + w, (NU - 1) * NV + (w + 1) % NV)]
    return np.array(T, np.int32)
def load(which='head', p=0.0050, xst=None, lift=0.0):
    d = W + ('soft/' if which == 'head' else 'soft/tail/'); Z = np.load(d + 'prep3.npz'); M = json.load(open(d + 'meta3.json')); R = Z['rest'] * [-1, -1, 1]; T = tri()
    sgn = 1 if skin.volume(caps(R), T) > 0 else -1
    if sgn < 0: T = T[:, ::-1].copy()
    gir = np.array([np.linalg.norm(np.roll(R[u], -1, 0) - R[u], axis=1).sum() for u in range(NU)]); L = M['seg'][3]; s = np.linspace(0, L, NU)[::-1]      # from the stern
    D, xs, ys, zs = Z['D'], Z['xs'], Z['ys'], Z['zs']; h = xs[1] - xs[0]; r = 2.05 * p; x0 = -0.165 if xst is None else xst
    a1 = (L - 2 * np.pi * r) * 0.40; a2 = (L - 2 * np.pi * r) * 0.33; a3 = L - 2 * np.pi * r - a1 - a2
    def line(q):
        """center line and normal at the length q from the stern, for a flat floor at z = 0"""
        if q < a1: return (x0 + q, 0.0), (0., 1.)
        q -= a1
        if q < np.pi * r: a = q / r; return (x0 + a1 + r * np.sin(a), r - r * np.cos(a)), (-np.sin(a), np.cos(a))
        q -= np.pi * r
        if q < a2: return (x0 + a1 - q, 2 * r), (0., -1.)
        q -= a2
        if q < np.pi * r: a = q / r; return (x0 + a1 - a2 - r * np.sin(a), 3 * r - r * np.cos(a)), (-np.sin(a), -np.cos(a))
        q -= np.pi * r; return (x0 + a1 - a2 + q, 4 * r), (0., 1.)
    P = np.zeros((NU, NV, 3))
    for u in range(NU):
        w = gir[u] / 8; g = np.clip((w - 0.012) / 0.02, 0, 1) * min(1, max(0, min(u, NU - 1 - u) - 1) / 3); dp = w * g; hw = 2 * w - dp; k = min(1, w / 0.012); (cx, cz), (nx, nz) = line(s[u])
        for v in range(NV):
            side = 1 if v <= NV // 2 else -1; m = v if side > 0 else NV - v; q4 = NV // 8      # four panels of 8 points each; the points 8, 16, 24 lie on the folds
            if m <= q4: y, o = hw * m / q4, -1.5 if m < q4 else -1.0
            elif m <= 2 * q4: y, o = hw - dp * (m - q4) / q4, -0.5 if m < 2 * q4 else 0.0
            elif m <= 3 * q4: y, o = hw - dp * (3 * q4 - m) / q4, 0.5 if m < 3 * q4 else 1.0
            else: y, o = hw * (4 * q4 - m) / q4, 1.5
            if q4 < m < 3 * q4: y = max(y, min(hw, 0.0022))
            if g == 0 and q4 <= m <= 3 * q4: o = -1 + 2 * (m - q4) / (2 * q4)
            o *= p * k; P[u, v] = (cx + nx * o, -sgn_y(R, u) * side * y, cz + nz * o)
    # on the floor of the head: the pack follows the bowl
    def floor(x, y):
        i = np.clip(((x - xs[0]) / h).astype(int), 0, len(xs) - 1); j = np.clip((np.abs(y) / h).astype(int), 0, len(ys) - 1); m = zs < 0.2; col = D[i, j][..., m] < 0; top = np.where(col.any(-1), zs[m][len(zs[m]) - 1 - np.argmax(col[..., ::-1], -1)] + h / 2, 0.); return top
    fx = np.linspace(-0.2, 0.05, 60); K = np.polyfit(fx, floor(fx, 0 * fx), 2); fy = np.linspace(0, 0.09, 40); Ky = np.polyfit(fy ** 2, floor(0 * fy - 0.06, fy), 1)
    P[..., 2] += np.polyval(K, P[..., 0]) + Ky[0] * P[..., 1] ** 2 + 1.5 * p + 0.0045 + lift
    N = NU * NV + 2; ex = np.zeros(N); pod = [u * NV + w for u in range(16, 28) for w in range(NV) if min(w, NV - w) < 6]; ex[pod] = 0.098 / len(pod)
    return dict(rest=caps(R), tris=T, start=caps(P), solid=skin.Solid(D, xs[0], ys[0], zs[0], h, mirror=True), extra=ex, P=P, R=R, floor=(K, Ky), Z=Z, M=M, gir=gir)
def sgn_y(R, u): return -np.sign(R[NU // 2, NV // 4, 1])
if __name__ == '__main__':
    for w in ('head', 'tail'):
        q = load(w); print(w, 'pack', q['P'].reshape(-1, 3).min(0).round(3), q['P'].reshape(-1, 3).max(0).round(3), 'vol', 1000 * skin.volume(q['start'], q['tris']), 'girth', q['gir'].min().round(3), q['gir'].max().round(3), 'floor', q['floor'])
        r = skin.run(q['rest'], q['tris'], q['start'], end=0, frames=1, allow_crossing=True, solid=q['solid'], thickness=0.0026); print(r.end)
        from numpy import interp
        i = ((q['P'][..., 0] - q['Z']['xs'][0]) / 0.0025).astype(int); j = (abs(q['P'][..., 1]) / 0.0025).astype(int); k = ((q['P'][..., 2] + 0.03) / 0.0025).astype(int); print('least room to the head mm', 1000 * q['Z']['D'][i, j, k].min())
