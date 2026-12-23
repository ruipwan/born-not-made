"""test_skin.py: the engine against textbook values. python3 test_skin.py (about a minute), python3 test_skin.py full (finer, some minutes).
Run it after every change of skin.c, and once in a new chat before results are used. Every line must say ok."""
import math, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin

FULL = "full" in sys.argv; bad = 0


def say(name, got, want, limit, note=""):
    global bad
    e = got / want - 1; ok = abs(e) <= limit; bad += not ok
    print("%-4s %-46s %9.4f  textbook %9.4f  off by %+5.1f %% (limit %.0f %%) %s" % ("ok" if ok else "NO", name, got, want, 100 * e, 100 * limit, note), flush=True)


def truth(name, ok, note=""):
    global bad
    bad += not ok; print("%-4s %-46s %s" % ("ok" if ok else "NO", name, note), flush=True)


def sphere(n, R=0.1):
    p = (1 + 5 ** .5) / 2; v = [(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    x, t = np.array(v, float), np.array(f, np.int32)
    for _ in range(n): x /= np.linalg.norm(x, axis=1)[:, None]; t, x = skin.refine(t, x)
    return R * x / np.linalg.norm(x, axis=1)[:, None], t


def pillow(n, a=0.15):
    """two flat round skins joined at the edge"""
    P, idx = [(0., 0.)], {(0, 0): 0}
    for k in range(1, n + 1):
        for j in range(6 * k): idx[(k, j)] = len(P); w = 2 * np.pi * j / (6 * k); P.append((a * k / n * np.cos(w), a * k / n * np.sin(w)))
    P = np.array(P); F = []
    for k in range(1, n + 1):
        for s in range(6):
            for i in range(k):
                A, Q = idx[(k, (s * k + i) % (6 * k))], idx[(k, (s * k + i + 1) % (6 * k))]; C = idx[(k - 1, (s * (k - 1) + i) % (6 * (k - 1)))] if k > 1 else 0; F.append((C, A, Q))
                if i < k - 1: F.append((C, Q, idx[(k - 1, (s * (k - 1) + i + 1) % (6 * (k - 1)))]))
    F = np.array(F); m = len(P); rim = set(range(m - 6 * n, m)); keep = [i for i in range(m) if i not in rim]; new = {i: m + q for q, i in enumerate(keep)}
    lo = np.array([[new.get(i, i) for i in t] for t in F])[:, ::-1]; z = 1e-3 * (1 - (np.hypot(P[:, 0], P[:, 1]) / a) ** 2)
    return np.vstack([np.c_[P, z], np.c_[P[keep], -z[keep]]]), np.vstack([F, lo]).astype(np.int32)


t0 = time.time()
# 1. a balloon of silicone: pressure = 2 mu t / R (1/s - 1/s^7), s the stretch
mu, th, R = 106e3, 1.2e-3, 0.1; X, T = sphere(4 if FULL else 3)
for P in (800, 1252, 1500):
    lo, hi = 1.0, 7 ** (1 / 6)
    for _ in range(60): m = (lo + hi) / 2; lo, hi = (m, hi) if 2 * mu * th / R * (1 / m - m ** -7) < P else (lo, m)
    r = skin.run(X, T, end=3, frames=6, E=3 * mu, thickness=th, air=[(0, 0), (0.5, P)], air_mode="pressure", g=0, drag=12)
    say("balloon at %d Pa, growth in percent" % P, 100 * (np.linalg.norm(r.x[-1] - r.x[-1].mean(0), axis=1).mean() / R - 1), 100 * (lo - 1), 0.02 if FULL else 0.04, "" if not r.sound() else str(r.sound()))
# 2. a strip pulled over a round edge: pull = weight * exp(friction * angle)
Rr, w, nu, nw = 0.04, 0.02, 121, 5; Xs = np.array([(0.0025 * i, (j - 2) * w / 4, 0) for i in range(nu) for j in range(nw)]); Ts = np.array([t for i in range(nu - 1) for j in range(nw - 1) for a in [i * nw + j] for t in ((a, a + nw, a + nw + 1), (a, a + nw + 1, a + 1))], np.int32); q = Rr + 0.0013
s = Xs[:, 0] - 0.12; St = np.where((s < 0)[:, None], np.c_[s, Xs[:, 1], q + 0 * s], np.where((s < Rr * np.pi / 2)[:, None], np.c_[q * np.sin(s / Rr), Xs[:, 1], q * np.cos(s / Rr)], np.c_[q + 0 * s, Xs[:, 1], -(s - Rr * np.pi / 2)]))
edge = skin.Solid.of(lambda p: np.where((p[:, 0] > 0) & (p[:, 2] > 0), np.hypot(p[:, 0], p[:, 2]) - Rr, np.where(p[:, 0] <= 0, p[:, 2] - Rr, p[:, 0] - Rr)), (-0.24, -0.02, -0.26), (0.06, 0.02, 0.06), 0.002)
ex = np.zeros(len(Xs)); ex[-nw:] = 0.05 / nw
for f in (0.1, 0.3, 0.5):
    r = skin.run(Xs, Ts, St, end=4, frames=80, rho=50, E=0.6e6, mu=f, extra=ex, solid=edge, handle=np.arange(nw), handle_path=[(0, 0, 0, 0), (1, 0, 0, 0), (4, -0.06, 0, 0)], hk=400, hf=50, drag=1)
    F = r["handle_N"]; late = r["t"] > 2.5; say("friction %.1f round a quarter turn, pull / weight" % f, float(-F[late, 0].mean() / (0.05 * 9.81)), math.exp(f * math.pi / 2), 0.04, "" if not r.sound() else str(r.sound()))
# 3. a flat pillow that can not stretch, blown up: volume 1.2185 a^3 (Paulsen 1994; Mladenov and Oprea 2003)
X, T = pillow(24 if FULL else 12); r = skin.run(X, T, end=4 if FULL else 3, frames=6, E=3 * mu, thickness=th, air=[(0, 0), (0.5, 20)], air_mode="pressure", g=0, drag=6, wr=0.005, bend=0.01, gap=0.0015)
say("flat pillow, volume / radius^3", r["V_L"][-1] / 1000 / 0.15 ** 3, 1.2185, 0.03, "" if not r.sound() else str(r.sound()))
# 4. a hollow body floats: weight = water pushed aside by the hollow and by the skin
X, T = sphere(4 if FULL else 3); r = skin.run(X, T, X + [0, 0, 0.06], end=6, frames=12, thickness=0.002, air=[(0, skin.volume(X, T))], water=0.0, drag=6); x = r.x[-1].astype(float); under = 0.0
for a, b, c in x[T]:
    n = np.cross(b - a, c - a) / 2
    for u, v_, w_ in ((1 / 6, 1 / 6, 2 / 3), (1 / 6, 2 / 3, 1 / 6), (2 / 3, 1 / 6, 1 / 6)): z = (u * a + v_ * b + w_ * c)[2]; under += min(z, 0) * n[2] / 3
area = np.linalg.norm(np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]), axis=1).sum() / 2; wet = np.clip(0.5 - x[T].mean(1)[:, 2] / 0.012, 0, 1); share = (wet * np.linalg.norm(np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]), axis=1) / 2).sum() / area
say("floating ball, water pushed aside in g", 1000 * 1000 * (under + share * area * 0.002 / 2), 1000 * area * 0.002 * 1080, 0.03, "" if not r.sound() else str(r.sound()))
# 5. two balls in one scene, each with air of its own
X, T = sphere(3); n = len(X)
r = skin.run(np.vstack([X, X + [0.5, 0, 0]]), np.vstack([T, T + n]), end=3, frames=6, E=3 * mu, thickness=th, air=[[(0, 0), (0.5, 800)], [(0, 0), (0.5, 1252)]], air_mode="pressure", g=0, drag=12)
two = [100 * (np.linalg.norm(q - q.mean(0), axis=1).mean() / R - 1) for q in (r.x[-1][:n], r.x[-1][n:])]
for g, P in zip(two, (800, 1252)):
    lo, hi = 1.0, 7 ** (1 / 6)
    for _ in range(60): m = (lo + hi) / 2; lo, hi = (m, hi) if 2 * mu * th / R * (1 / m - m ** -7) < P else (lo, m)
    say("one of two balls, %d Pa, growth in percent" % P, g, 100 * (lo - 1), 0.04, "" if not r.sound() else str(r.sound()))
# 6. a quilted double wall: two flat round skins with 18 threads of 20 mm between them, blown up
P, F = pillow(12); top = {(round(p[0], 6), round(p[1], 6)): i for i, p in enumerate(P) if p[2] > 1e-7}; pair = [(top[(round(p[0], 6), round(p[1], 6))], i) for i, p in enumerate(P) if p[2] < -1e-7]
spot = [(R_ * math.cos(w), R_ * math.sin(w)) for R_, m in ((0.05, 6), (0.1, 12)) for w in np.arange(m) * 2 * math.pi / m]; ties = [min(pair, key=lambda q: np.hypot(*(P[q[0], :2] - s))) for s in spot]
r = skin.run(P, F, end=3, frames=12, air=[(0, 0), (1, 1000)], air_mode="pressure", g=0, drag=8, ties=ties, tie_length=0.02); L = [1000 * np.linalg.norm(r.x[-1][a] - r.x[-1][b]) for a, b in ties]; h = 1000 * np.ptp(r.x[-1][:, 2])
truth("quilted wall, %d threads of 20 mm at 1 kPa" % len(ties), 19 < min(L) and max(L) < 21.5 and h > 30 and r.end["crossings_most"] == 0, "threads %.1f to %.1f mm, wall up to %.0f mm thick between them, crossings %d" % (min(L), max(L), h, r.end["crossings_most"]))
# 7. a ball sucked empty folds on to itself and must not pass through itself
X, T = sphere(5 if FULL else 4); V = skin.volume(X, T); r = skin.run(X + 1e-4 * np.sin(97 * X[:, ::-1]), T, end=5, frames=25, air=[(0, V), (4, 0.25 * V)], g=0, drag=10, bend=0.25)
truth("ball sucked empty to a quarter, crossings", r.end["crossings_most"] == 0, "most %d, volume at the end %.2f of the start, %s" % (r.end["crossings_most"], r["V_L"][-1] / 1000 / V, r.sound()))
# 8. a wrong start is refused
try: skin.run(X, T, X * [1, -1, 1], end=0.01, frames=1); truth("a mirrored start is refused", False)
except ValueError: truth("a mirrored start is refused", True)
print("%s, %.0f s" % ("all ok" if not bad else "%d NOT ok: do not use results before this is solved" % bad, time.time() - t0)); sys.exit(bool(bad))
