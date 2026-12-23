# quick pictures of lines and thin skins on black: triangles sorted by depth, a skin is brighter where seen edge on
import numpy as np, cairocffi as cairo
def look(az, el, dist, target, fov=28):
    az, el = np.radians(az), np.radians(el); d = np.array([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)]); eye = np.array(target) + d * dist
    f = -d; r = np.cross(f, [0, 0, 1.0]); r /= np.linalg.norm(r); u = np.cross(r, f); return eye, r, u, f, 1 / np.tan(np.radians(fov) / 2)
def project(P, cam, W, H):
    eye, r, u, f, k = cam; Q = np.asarray(P) - eye; z = Q @ f; s = k * H / 2; return np.stack([W / 2 + s * (Q @ r) / z, H / 2 - s * (Q @ u) / z, z], -1)
class Pic:
    def __init__(s, W, H, cam, bg=(0.02, 0.02, 0.022)):
        s.W, s.H, s.cam, s.items = W, H, cam, []; s.su = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); s.c = cairo.Context(s.su); s.c.set_source_rgb(*bg); s.c.paint(); s.c.set_line_cap(cairo.LINE_CAP_ROUND); s.c.set_line_join(cairo.LINE_JOIN_ROUND)
    def skin(s, V, T, col=(0.85, 0.9, 0.95), a0=0.05, a1=0.55, edge=0.0, light=(0.3, -0.5, 0.8)):
        V = np.asarray(V); p = project(V, s.cam, s.W, s.H); t = V[T]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); L = np.linalg.norm(n, axis=1, keepdims=True) + 1e-15; n = n / L; c = t.mean(1); v = s.cam[0] - c; v /= np.linalg.norm(v, axis=1, keepdims=True); nv = np.abs((n * v).sum(1)); l = np.array(light) / np.linalg.norm(light); h = v + l; h /= np.linalg.norm(h, axis=1, keepdims=True); sp = np.abs((n * h).sum(1)) ** 60; al = a0 + (a1 - a0) * (1 - nv) ** 2.2 + 0.5 * sp; z = p[T][:, :, 2].mean(1)
        for i in range(len(T)): s.items.append((z[i], 0, p[T[i]][:, :2], tuple(min(1, x + 0.6 * sp[i]) for x in col), min(0.95, al[i]), edge))
    def line(s, P, w=0.002, col=(1, 1, 1), a=1.0, closed=False):
        P = np.asarray(P); p = project(P, s.cam, s.W, s.H); k = s.cam[4] * s.H / 2; n = len(P)
        for i in range(n if closed else n - 1): j = (i + 1) % n; z = (p[i, 2] + p[j, 2]) / 2; s.items.append((z - 0.0005, 1, p[[i, j]][:, :2], col, a, max(0.6, w * k / z)))
    def ball(s, c, r, col=(1, 1, 1), a=1.0): p = project(np.array([c]), s.cam, s.W, s.H)[0]; s.items.append((p[2], 2, p[:2], col, a, r * s.cam[4] * s.H / 2 / p[2]))
    def floor(s, z=0.0, size=1.0, n=10, a=0.10, c0=(0, 0)):
        for i in range(-n, n + 1): 
            for P in (np.array([[c0[0] + i * size / n, c0[1] - size, z], [c0[0] + i * size / n, c0[1] + size, z]]), np.array([[c0[0] - size, c0[1] + i * size / n, z], [c0[0] + size, c0[1] + i * size / n, z]])): p = project(P, s.cam, s.W, s.H); s.items.append((99, 1, p[:, :2], (1, 1, 1), a, 0.6))
    def text(s, x, y, t, size=15, a=0.9): c = s.c; s._txt = getattr(s, '_txt', []) + [(x, y, t, size, a)]
    def done(s, path=None):
        c = s.c
        for z, k, p, col, a, w in sorted(s.items, key=lambda q: -q[0]):
            c.set_source_rgba(*col, a)
            if k == 0: c.move_to(*p[0]); c.line_to(*p[1]); c.line_to(*p[2]); c.close_path(); c.fill()
            elif k == 1: c.set_line_width(w); c.move_to(*p[0]); c.line_to(*p[1]); c.stroke()
            else: c.arc(p[0], p[1], w, 0, 7); c.fill()
        for x, y, t, size, a in getattr(s, '_txt', []): c.select_font_face("DejaVu Sans"); c.set_font_size(size); c.set_source_rgba(1, 1, 1, a); c.move_to(x, y); c.show_text(t)
        if path: s.su.write_to_png(path)
        a = np.frombuffer(bytes(s.su.get_data()), np.uint8).reshape(s.H, s.su.get_stride(), )[:, :4 * s.W].reshape(s.H, s.W, 4); return a[:, :, [2, 1, 0]].copy()
