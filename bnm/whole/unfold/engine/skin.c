/* skin.c, the small engine of Born, Not Made for soft silicone bodies. Version 1, 23 Dec 2026.
   Computes: stretching of silicone (incompressible neo-Hookean; a thin skin wrinkles instead of carrying compression), bending, one or several bodies with
   air of their own, threads between two layers (quilted double wall), gel or water outside (static pressure), weight, contact with a solid that may move,
   contact of all skins with themselves and each other, friction, a handle that pulls or pushes.
   Does not compute: flow and waves of the water, sticking, tearing, curing, swelling of the material, a body inside the air of another body.
   Units m, kg, s, N, Pa. z is up.
     native:       gcc -O3 -march=native -ffast-math skin.c -o skin -lm
     WebAssembly:  python3 -m ziglang cc -target wasm32-wasi -O3 -ffast-math -msimd128 skin.c -o skin.wasm -lm
     run:          ./skin scene.bin frames.bin -end 10 -frames 100 [options]      one line of JSON per frame, a summary at the end
   skin.py writes the scene file, starts the program and reads the frames. The options and their defaults stand at the top of main(). */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef double D;
typedef struct { D x, y, z; } V;
static inline V v3(D a, D b, D c) { return (V){a, b, c}; }
static inline V add(V a, V b) { return (V){a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V sub(V a, V b) { return (V){a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V mul(V a, D s) { return (V){a.x * s, a.y * s, a.z * s}; }
static inline D dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V crs(V a, V b) { return (V){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline D len(V a) { return sqrt(dot(a, a)); }

static int N, nT;                          /* points, triangles */
static V *X, *x, *v, *f;                   /* printed form, place, speed, force */
static D *ma;                              /* inertia (may be raised, see main) */
static int (*T)[3];
static D (*B)[4], *A0;                     /* printed metric and area of every triangle */

/* ---------------------------------------------------------------- the skin */
static void rest_setup(void) {
  B = malloc(sizeof(*B) * nT); A0 = malloc(sizeof(D) * nT);
  for (int k = 0; k < nT; k++) {
    V e1 = sub(X[T[k][1]], X[T[k][0]]), e2 = sub(X[T[k][2]], X[T[k][0]]); D L = len(e1), A2 = len(crs(e1, e2)), x2 = dot(e1, e2) / L, y2 = A2 / L;
    B[k][0] = 1 / L; B[k][1] = -x2 / (L * y2); B[k][2] = 0; B[k][3] = 1 / y2; A0[k] = A2 / 2;
  }
}
/* mu shear modulus (E / 3), t thickness. WR >= 0: tension field, the skin wrinkles and keeps the share WR of its stiffness in compression; WR < 0: full law */
static D WR = 0.02;
static void membrane(D mu, D t) {
  for (int k = 0; k < nT; k++) {
    int a = T[k][0], b = T[k][1], c = T[k][2]; V e1 = sub(x[b], x[a]), e2 = sub(x[c], x[a]); D *Q = B[k]; V F0 = mul(e1, Q[0]), F1 = add(mul(e1, Q[1]), mul(e2, Q[3]));
    D c0 = dot(F0, F0), c1 = dot(F0, F1), c2 = dot(F1, F1), s0, s1, s2, h = 0.5 * (c0 + c2), r = sqrt(0.25 * (c0 - c2) * (c0 - c2) + c1 * c1), l1 = h + r, l2 = h - r;
    if (WR < 0 || l2 * sqrt(l1) >= 1) { D J = c0 * c2 - c1 * c1; if (J < 0.02) J = 0.02; D i = 1 / (J * J); s0 = mu * (1 - c2 * i); s2 = mu * (1 - c0 * i); s1 = mu * c1 * i; }                      /* taut */
    else if (l1 > 1) { D q = 1 / sqrt(l1), n0 = (c0 - l2) / (l1 - l2), n1 = c1 / (l1 - l2), n2 = 1 - n0, A = mu * (1 - q / l1), R = 2 * mu * WR * (l2 - q); s0 = A * n0 + R * (1 - n0); s1 = (A - R) * n1; s2 = A * n2 + R * (1 - n2); }      /* wrinkled */
    else { D R = 2 * mu * WR; s0 = R * (c0 - 1); s1 = R * c1; s2 = R * (c2 - 1); }                                                                                                            /* slack */
    D w = A0[k] * t; V p0 = add(mul(F0, s0), mul(F1, s1)), p1 = add(mul(F0, s1), mul(F1, s2)), g1 = mul(add(mul(p0, Q[0]), mul(p1, Q[1])), w), g2 = mul(p1, Q[3] * w);
    f[b] = sub(f[b], g1); f[c] = sub(f[c], g2); f[a] = add(f[a], add(g1, g2));
  }
}
/* inner friction of the rubber: a point follows the mean speed of its neighbors; the motion of the whole is not braked */
static V *Sv; static D *Sw;
static void rubber(D al) {
  if (!Sv) { Sv = malloc(sizeof(V) * N); Sw = malloc(sizeof(D) * N); }
  for (int i = 0; i < N; i++) { Sv[i] = mul(v[i], ma[i]); Sw[i] = ma[i]; }
  for (int k = 0; k < nT; k++) for (int j = 0; j < 3; j++) { int a = T[k][j], b = T[k][(j + 1) % 3]; Sv[a] = add(Sv[a], mul(v[b], ma[b])); Sw[a] += ma[b]; Sv[b] = add(Sv[b], mul(v[a], ma[a])); Sw[b] += ma[a]; }
  for (int i = 0; i < N; i++) v[i] = add(mul(v[i], 1 - al), mul(Sv[i], al / Sw[i]));
}
/* bending: an angle between two triangles */
typedef struct { int a, b, c, d; D t0, k; } Hinge;
static Hinge *H; static int nH;
static D angle(V a, V b, V c, V d, V *ga, V *gb, V *gc, V *gd) {
  V e = sub(b, a); D el = len(e) + 1e-12; V n1 = crs(sub(b, a), sub(c, a)), n2 = crs(sub(d, a), sub(b, a)); D A1 = dot(n1, n1) + 1e-16, A2 = dot(n2, n2) + 1e-16, t = atan2(dot(crs(n1, n2), e) / el, dot(n1, n2));
  if (gc) { *gc = mul(n1, -el / A1); *gd = mul(n2, -el / A2); D u1 = dot(sub(c, b), e) / (el * A1), u2 = dot(sub(d, b), e) / (el * A2), w1 = dot(sub(a, c), e) / (el * A1), w2 = dot(sub(a, d), e) / (el * A2); *ga = add(mul(n1, -u1), mul(n2, -u2)); *gb = add(mul(n1, -w1), mul(n2, -w2)); }
  return t;
}
static int by_edge(const void *a, const void *b) { const long *p = a, *q = b; return p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : p[1] > q[1]; }

/* ---------------------------------------------------------------- the solid: signed distance on a grid, positive outside */
static int GX, GY, GZ, MIRY; static float *sd; static D gx0, gy0, gz0, gh;
static D solid(V p, V *n) {
  D a = (p.x - gx0) / gh, b = ((MIRY ? fabs(p.y) : p.y) - gy0) / gh, c = (p.z - gz0) / gh; if (MIRY && b < 0) b = 0;
  if (a < 1 || a > GX - 3 || b < 0 || b > GY - 3 || c < 1 || c > GZ - 3) return 1;
  int i = a, j = b, k = c; a -= i; b -= j; c -= k;
#define S(i, j, k) (D)sd[((size_t)(i) * GY + (j)) * GZ + (k)]
  D c00 = S(i, j, k) * (1 - a) + S(i + 1, j, k) * a, c10 = S(i, j + 1, k) * (1 - a) + S(i + 1, j + 1, k) * a, c01 = S(i, j, k + 1) * (1 - a) + S(i + 1, j, k + 1) * a, c11 = S(i, j + 1, k + 1) * (1 - a) + S(i + 1, j + 1, k + 1) * a, d0 = c00 * (1 - b) + c10 * b, d1 = c01 * (1 - b) + c11 * b, d = d0 * (1 - c) + d1 * c;
  if (n && d < 0.01) {
    n->z = d1 - d0; n->y = ((c10 - c00) * (1 - c) + (c11 - c01) * c) * (MIRY && p.y < 0 ? -1 : 1);
    D e00 = S(i + 1, j, k) - S(i, j, k), e10 = S(i + 1, j + 1, k) - S(i, j + 1, k), e01 = S(i + 1, j, k + 1) - S(i, j, k + 1), e11 = S(i + 1, j + 1, k + 1) - S(i, j + 1, k + 1); n->x = (e00 * (1 - b) + e10 * b) * (1 - c) + (e01 * (1 - b) + e11 * b) * c;
    *n = mul(*n, 1 / (len(*n) + 1e-12));
  }
  return d;
}

/* a cushion in the floor of the solid: the height field rises from c0 to c1 (file scene.bin.cushion), share cA, moves with the solid */
static int cX, cY; static D cx0, cy0, ch, cA, cV; static float *c0, *c1;
static D cushion(V p, V *n, D *up) {
  if (!cX || cA <= 0) return 1; D a = (p.x - cx0) / ch, b = (p.y - cy0) / ch; if (a < 1 || b < 1 || a > cX - 3 || b > cY - 3) return 1; int i = a, j = b; a -= i; b -= j; D z[4], l[4]; for (int k = 0; k < 4; k++) { size_t q = (size_t)(i + (k & 1)) * cY + j + (k >> 1); l[k] = c1[q] - c0[q]; z[k] = c0[q] + cA * l[k]; }
  D L = (l[0] * (1 - a) + l[1] * a) * (1 - b) + (l[2] * (1 - a) + l[3] * a) * b; if (L < 1e-4) return 1; if (p.z < (c0[(size_t)i * cY + j]) - 0.004) return 1; D Z = (z[0] * (1 - a) + z[1] * a) * (1 - b) + (z[2] * (1 - a) + z[3] * a) * b; *n = v3(-((z[1] - z[0]) * (1 - b) + (z[3] - z[2]) * b) / ch, -((z[2] - z[0]) * (1 - a) + (z[3] - z[1]) * a) / ch, 1); D m = 1 / len(*n); *n = mul(*n, m); *up = cV * L; D d = (p.z - Z) * m; return d < -0.03 ? 1 : d;
}

/* ---------------------------------------------------------------- the body against itself: points against triangles, looked up in cells */
#define HN (1 << 17)
static inline int hash3(int i, int j, int k) { return ((unsigned)(i * 73856093) ^ (unsigned)(j * 19349663) ^ (unsigned)(k * 83492791)) & (HN - 1); }
static int *cell, *nxt, *tri, mE; static D cs;                /* cells, their lists, size of a cell */
static void fill_cells(D m) {
  memset(cell, -1, sizeof(int) * HN); int n = 0;
  for (int k = 0; k < nT; k++) {
    V a = x[T[k][0]], b = x[T[k][1]], c = x[T[k][2]]; int i0 = floor((fmin(a.x, fmin(b.x, c.x)) - m) / cs), i1 = floor((fmax(a.x, fmax(b.x, c.x)) + m) / cs), j0 = floor((fmin(a.y, fmin(b.y, c.y)) - m) / cs), j1 = floor((fmax(a.y, fmax(b.y, c.y)) + m) / cs), k0 = floor((fmin(a.z, fmin(b.z, c.z)) - m) / cs), k1 = floor((fmax(a.z, fmax(b.z, c.z)) + m) / cs);
    if ((long)(i1 - i0 + 1) * (j1 - j0 + 1) * (k1 - k0 + 1) > 4000) continue;                    /* only after a blow up */
    for (int i = i0; i <= i1; i++) for (int j = j0; j <= j1; j++) for (int l = k0; l <= k1; l++) { if (n >= mE) { mE *= 2; nxt = realloc(nxt, sizeof(int) * mE); tri = realloc(tri, sizeof(int) * mE); } int h = hash3(i, j, l); tri[n] = k; nxt[n] = cell[h]; cell[h] = n++; }
  }
}
/* distance of a point from a triangle (Ericson, Real-Time Collision Detection, 5.1.5) */
static D ptri(V p, V a, V b, V c) {
  V ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), q; D d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return len(ap);
  V bp = sub(p, b); D d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return len(bp);
  D vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { q = add(a, mul(ab, d1 / (d1 - d3))); return len(sub(p, q)); }
  V cp = sub(p, c); D d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return len(cp);
  D vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { q = add(a, mul(ac, d2 / (d2 - d6))); return len(sub(p, q)); }
  D va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { q = add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6)))); return len(sub(p, q)); }
  D de = 1 / (va + vb + vc); q = add(a, add(mul(ab, vb * de), mul(ac, vc * de))); return len(sub(p, q));
}
typedef struct { int v, t; signed char s, in; float th; } Touch;
static Touch *C, *C2; static int nC, mC; static int *look, mL;      /* pairs that can meet; table to find a pair of the last time again */
static void pairs(D TH, D m) {
  /* the pairs of the last time: a point keeps its side of a triangle, so it can not slip through between two looks */
  while (mL < 4 * nC + 16) { mL = mL ? mL * 2 : 1 << 14; look = realloc(look, sizeof(int) * mL); } memset(look, -1, sizeof(int) * mL);
  Touch *old = C; int nO = nC; for (int i = 0; i < nO; i++) { unsigned h = ((unsigned)old[i].v * 2654435761u ^ (unsigned)old[i].t * 40503u) & (mL - 1); while (look[h] >= 0) h = (h + 1) & (mL - 1); look[h] = i; }
  C = C2; C2 = old; nC = 0; fill_cells(m);
  for (int i = 0; i < N; i++) {
    V p = x[i]; int hh = hash3(floor(p.x / cs), floor(p.y / cs), floor(p.z / cs));
    for (int e = cell[hh]; e >= 0; e = nxt[e]) {
      int t = tri[e], *Q = T[t]; if (Q[0] == i || Q[1] == i || Q[2] == i) continue;
      V a = x[Q[0]], e1 = sub(x[Q[1]], a), e2 = sub(x[Q[2]], a), n = crs(e1, e2), w = sub(p, a); D l = len(n) + 1e-14, d = dot(w, n) / l; if (fabs(d) > TH + m) continue;
      D w2 = dot(crs(e1, w), n) / (l * l), w1 = dot(crs(w, e2), n) / (l * l); if (w1 < -0.4 || w2 < -0.4 || w1 + w2 > 1.4) continue;
      int seen = 0; for (int q = nC - 1; q >= 0 && C[q].v == i; q--) if (C[q].t == t) { seen = 1; break; } if (seen) continue;      /* two cells can share a hash */
      D th = TH, r = len(sub(X[i], X[Q[0]])); if (r < 4 * TH + 0.02) { r = ptri(X[i], X[Q[0]], X[Q[1]], X[Q[2]]); if (0.85 * r < th) th = 0.85 * r; }      /* places that are close in the printed form touch later */
      if (nC >= mC) { mC *= 2; C = realloc(C, sizeof(Touch) * mC); C2 = realloc(C2, sizeof(Touch) * mC); old = C2; }
      Touch c = {i, t, d >= 0 ? 1 : -1, w1 >= 0 && w2 >= 0 && w1 + w2 <= 1, th};
      for (unsigned h = ((unsigned)i * 2654435761u ^ (unsigned)t * 40503u) & (mL - 1); look[h] >= 0; h = (h + 1) & (mL - 1)) { Touch *o = &old[look[h]]; if (o->v == i && o->t == t) { if (o->in && c.in) c.s = o->s; break; } }
      C[nC++] = c;
    }
  }
}
/* how many edges of the skin cut through a triangle of the skin: 0 in a sound result */
static long crossings(void) {
  D keep = cs; fill_cells(1e-5); long cut = 0;
  for (int k = 0; k < nT; k++) for (int j = 0; j < 3; j++) {
    int A = T[k][j], Bq = T[k][(j + 1) % 3]; if (A > Bq) continue; V p = x[A], d = sub(x[Bq], p); D L = len(d); int st = ceil(L / (0.5 * cs)) + 1, last[256], nl = 0;
    for (int s = 0; s <= st; s++) { V m = add(p, mul(d, (D)s / st)); for (int e = cell[hash3(floor(m.x / cs), floor(m.y / cs), floor(m.z / cs))]; e >= 0; e = nxt[e]) {
      int t = tri[e], *Q = T[t], z = 0; if (Q[0] == A || Q[1] == A || Q[2] == A || Q[0] == Bq || Q[1] == Bq || Q[2] == Bq) continue; for (int u = 0; u < nl; u++) if (last[u] == t) z = 1; if (z) continue; if (nl < 256) last[nl++] = t;
      V v0 = x[Q[0]], e1 = sub(x[Q[1]], v0), e2 = sub(x[Q[2]], v0), pv = crs(d, e2); D det = dot(e1, pv); if (fabs(det) < 1e-20) continue; V tv = sub(p, v0); D u = dot(tv, pv) / det; if (u <= 0 || u >= 1) continue; V qv = crs(tv, e1); D w = dot(d, qv) / det; if (w <= 0 || u + w >= 1) continue; D tt = dot(e2, qv) / det; if (tt <= 0 || tt >= 1) continue; cut++; } } }
  cs = keep; return cut;
}

/* ---------------------------------------------------------------- the timetable: t, solid x y z, force x y z, handle x y z, handle on, air of every body */
static D *TB; static int nS, NC;
static void table(D t, D *o, D *rate) {      /* values and how fast they change */
  int i = 0; while (i < nS - 2 && TB[(i + 1) * NC] < t) i++;
  for (int c = 0; c < NC; c++) { o[c] = nS ? TB[i * NC + c] : 0; rate[c] = 0; } if (nS < 2) return;
  D a = TB[i * NC], b = TB[(i + 1) * NC], u = b > a ? (t - a) / (b - a) : 1; if (t <= a) return; if (t >= b) { for (int c = 0; c < NC; c++) o[c] = TB[(i + 1) * NC + c]; return; }
  for (int c = 0; c < NC; c++) { D p = TB[i * NC + c], q = TB[(i + 1) * NC + c]; o[c] = p + (q - p) * u; rate[c] = (q - p) / (b - a); }
}
static D arg(int c, char **a, const char *k, D d) { for (int i = 3; i < c - 1; i++) if (!strcmp(a[i], k)) return atof(a[i + 1]); return d; }

int main(int ac, char **av) {
  if (ac < 3) { fprintf(stderr, "skin scene.bin frames.bin [options]\n"); return 1; }
  FILE *h = fopen(av[1], "rb"); int q[12];      /* the scene: 12 numbers, then the arrays in the order in which they are read here */
  if (!h || fread(q, 4, 12, h) != 12 || q[0] != 0x4E494B53) { fprintf(stderr, "no scene file\n"); return 1; }
  N = q[2]; nT = q[3]; GX = q[4]; GY = q[5]; GZ = q[6]; MIRY = q[7]; nS = q[8]; const int nG = q[9], nB = q[10], nTi = q[11]; NC = 11 + nB; size_t z = 0;
  X = malloc(sizeof(V) * N); x = malloc(sizeof(V) * N); v = calloc(N, sizeof(V)); f = calloc(N, sizeof(V)); ma = calloc(N, sizeof(D)); T = malloc(12 * (size_t)nT); D *ex = malloc(sizeof(D) * N), g[4] = {0, 0, 0, 1}; int *hd = malloc(4 * (size_t)(nG + 1)); TB = malloc(sizeof(D) * NC * (nS + 1));
  int *bo = malloc(4 * (size_t)nT), *mode = malloc(4 * (size_t)(nB + 1)), (*ti)[2] = malloc(8 * (size_t)(nTi + 1)); D *tl = malloc(sizeof(D) * (nTi + 1));      /* body of every triangle (-1: an open sheet); its air, 0 open to the room, 1 closed amount (timetable: volume without overpressure, m3), 2 given pressure (Pa); threads and their lengths */
  z += fread(X, sizeof(V), N, h); z += fread(x, sizeof(V), N, h); z += fread(ex, sizeof(D), N, h); z += fread(T, 12, nT, h); z += fread(bo, 4, nT, h); z += fread(mode, 4, nB, h); z += fread(hd, 4, nG, h); z += fread(ti, 8, nTi, h); z += fread(tl, sizeof(D), nTi, h); z += fread(TB, sizeof(D), (size_t)nS * NC, h);
  if (GX) { z += fread(g, 8, 4, h); sd = malloc(4 * (size_t)GX * GY * GZ); z += fread(sd, 4, (size_t)GX * GY * GZ, h); } gx0 = g[0]; gy0 = g[1]; gz0 = g[2]; gh = g[3]; fclose(h); { char nm[4096]; snprintf(nm, 4096, "%s.cushion", av[1]); if ((h = fopen(nm, "rb"))) { int c[2]; D d[3]; z += fread(c, 4, 2, h); z += fread(d, 8, 3, h); cX = c[0]; cY = c[1]; cx0 = d[0]; cy0 = d[1]; ch = d[2]; c0 = malloc(4 * (size_t)cX * cY); c1 = malloc(4 * (size_t)cX * cY); z += fread(c0, 4, (size_t)cX * cY, h); z += fread(c1, 4, (size_t)cX * cY, h); fclose(h); } } (void)z;
#define P(name, key, value) const D name = arg(ac, av, key, value)
  P(E, "-E", 0.6e6); P(th, "-t", 0.0026); P(rho, "-rho", 1080); P(bend, "-bend", 1); P(seam, "-seam", 0);      /* silicone: Young's modulus, whole thickness, density; share of the bending stiffness of one solid layer (two loose layers: 0.25); silicone in seams and webs, as a share of the skin (0.12) */
  P(mu, "-mu", 0.3); P(mus, "-mus", mu);                                                    /* friction with the solid, with itself */
  P(dt, "-dt", 1e-4); P(tEnd, "-end", 10); const int nf = arg(ac, av, "-frames", 100);
  P(grav, "-g", 9.81); P(zw, "-zw", -1e9); P(rhow, "-rhow", 1000); P(lx, "-lx", -1e9); D lz = arg(ac, av, "-lz", -1e9); P(cu0, "-cu0", 1e9); P(cu1, "-cu1", 1e9 + 1); P(cu2, "-cu2", 2e9); P(cu3, "-cu3", 2e9 + 1); /* the cushion rises from cu0 to cu1 and sinks from cu2 to cu3 */ P(lz1, "-lz1", lz); P(lzt0, "-lzt0", 0); P(lzt1, "-lzt1", 1); const D lz0 = lz;      /* the level there can rise from lz to lz1 between lzt0 and lzt1 */      /* water level; for x < lx in the frame of the solid the level is lz (gel) */
  P(airk, "-airk", 1e4); P(watk, "-watk", 3e4); P(airc, "-airc", 3000); P(pmin, "-pmin", -300); P(pmax, "-pmax", 3000);
  P(drag, "-drag", 8); P(dragl, "-dragl", 20); P(damp, "-damp", 0.012);                     /* braking by the liquid, 1/s (numerical, stronger than real water at slow speed), in the second region; inner friction of the rubber, s */
  P(gap, "-gap", th + 0.0006); P(ks, "-ks", 600); P(kw, "-kw", 1500); P(vmax, "-vmax", 0.6); P(hk, "-hk", 60); P(hf, "-hf", 5); const int nh0 = arg(ac, av, "-nh0", 0); P(kt, "-kt", 2000); P(floorz, "-floor", -1e9);      /* contact distance of two layers, contact stiffness, speed limit; handle: stiffness per point, largest force; stiffness of a thread */
  WR = arg(ac, av, "-wr", 0.02);
  rest_setup();
  D area = 0, M = 0, Mi = 0, V0 = 0, el = 0; D *ms = calloc(N, sizeof(D)), *mg = malloc(sizeof(D) * N), *K = calloc(N, sizeof(D)), *lift = calloc(N, sizeof(D));      /* the points are the middle of the skin: a closed body pushes aside its hollow, the outer half of its skin and its seams */
  for (int k = 0; k < nT; k++) {
    area += A0[k]; V a = X[T[k][0]], b = X[T[k][1]], c = X[T[k][2]]; V0 += dot(a, crs(b, c)) / 6; D l1 = len(sub(a, b)), l2 = len(sub(b, c)), l3 = len(sub(c, a)), L = fmin(l1, fmin(l2, l3)); el += (l1 + l2 + l3) / (3.0 * nT);
    for (int j = 0; j < 3; j++) { ms[T[k][j]] += A0[k] / 3 * th * rho * (1 + seam); lift[T[k][j]] += A0[k] / 3 * th * rhow * ((bo[k] < 0 ? 1 : 0.5) + seam); K[T[k][j]] += E / 3 * th * A0[k] / (L * L) * 22; }
  }
  /* explicit steps are stable only when no point is too light for its springs: such points get more inertia, not more weight */
  for (int i = 0; i < nTi; i++) { K[ti[i][0]] += 4 * kt; K[ti[i][1]] += 4 * kt; }
  int raised = 0; for (int i = 0; i < N; i++) { mg[i] = ms[i] + ex[i]; M += mg[i]; D need = fmax(0.5 * K[i], 2 * kw) * dt * dt; ma[i] = fmax(mg[i], need); raised += mg[i] < need; Mi += ma[i]; } free(K);
  { long(*Ed)[4] = malloc(sizeof(*Ed) * 3 * nT); int n = 0; for (int k = 0; k < nT; k++) for (int j = 0; j < 3; j++) { long a = T[k][j], b = T[k][(j + 1) % 3], c = T[k][(j + 2) % 3]; Ed[n][0] = a < b ? a : b; Ed[n][1] = a < b ? b : a; Ed[n][2] = c; Ed[n++][3] = a < b ? 0 : 1; }
    qsort(Ed, n, sizeof(*Ed), by_edge); H = malloc(sizeof(Hinge) * n); const D Dq = bend * E * th * th * th / 9;
    for (int i = 0; i + 1 < n; i++) if (Ed[i][0] == Ed[i + 1][0] && Ed[i][1] == Ed[i + 1][1]) { int s = Ed[i][3] ? i + 1 : i, o = s == i ? i + 1 : i; Hinge w = {Ed[i][0], Ed[i][1], Ed[s][2], Ed[o][2], 0, 0}; V A = X[w.a], Bq = X[w.b], Cq = X[w.c], Dd = X[w.d]; D e = len(sub(A, Bq)), s1 = .5 * len(crs(sub(Bq, A), sub(Cq, A))), s2 = .5 * len(crs(sub(Bq, A), sub(Dd, A))); w.t0 = angle(A, Bq, Cq, Dd, 0, 0, 0, 0); w.k = Dq * 3 * e * e / (s1 + s2); if (s1 > 1e-7 && s2 > 1e-7) H[nH++] = w; }
    free(Ed); }
  const D rr = th / 2, m = 0.0025; cs = fmax(1.4 * el, 2 * (gap + m)); mE = nT * 27 + 1024; cell = malloc(sizeof(int) * HN); nxt = malloc(sizeof(int) * mE); tri = malloc(sizeof(int) * mE); mC = 1 << 17; C = malloc(sizeof(Touch) * mC); C2 = malloc(sizeof(Touch) * mC);
  V *fb = calloc(N, sizeof(V)), *Tn = malloc(sizeof(V) * nT), *hx0 = malloc(sizeof(V) * (nG + 1)), hF = v3(0, 0, 0), wF = v3(0, 0, 0); D *Tl = malloc(sizeof(D) * nT); for (int i = 0; i < nG; i++) hx0[i] = x[hd[i]];
  int nW = 0, wn[8], wa[8], wb[8], *wr[8]; { char nm[4096]; snprintf(nm, 4096, "%s.walls", av[1]); if ((h = fopen(nm, "rb"))) { z += fread(&nW, 4, 1, h); for (int k = 0; k < nW; k++) { int c[3]; z += fread(c, 4, 3, h); wn[k] = c[0]; wa[k] = c[1]; wb[k] = c[2]; wr[k] = malloc(4 * (size_t)c[0]); z += fread(wr[k], 4, c[0], h); } fclose(h); } }
  FILE *fo = fopen(av[2], "wb"); const long steps = lround(tEnd / dt), every = steps / nf > 0 ? steps / nf : 1; D *pg = calloc(nB + 1, sizeof(D)), *Vn = calloc(nB + 1, sizeof(D)), *Vp = calloc(nB + 1, sizeof(D)), pen = 0, selfpen = 1, o[NC], r[NC], worst = 0; long fast = 0, cross0 = crossings(), crossM = 0; int bad = 0;
  fprintf(stderr, "points %d triangles %d area %.4f m2 mass %.3f kg inertia %.3f kg (%d points raised) printed volume %.3f L, crossings at the start %ld\n", N, nT, area, M, Mi, raised, V0 * 1000, cross0);
  for (long st = 0; st <= steps; st++) {
    const D t = st * dt; table(t, o, r); lz = lz0 + (lz1 - lz0) * fmin(1, fmax(0, (t - lzt0) / (lzt1 - lzt0))); { const D a = fmin(1, fmax(0, (t - cu0) / (cu1 - cu0))) - fmin(1, fmax(0, (t - cu2) / (cu3 - cu2))); cA = a * a * (3 - 2 * a); static D old = 0; cV = st ? (cA - old) / dt : 0; old = cA; } const V so = v3(o[1], o[2], o[3]), sv = v3(r[1], r[2], r[3]);
    if (st % every == 0) {      /* a frame */
      for (int i = 0; i < N; i++) { float b[3] = {x[i].x, x[i].y, x[i].z}; fwrite(b, 4, 3, fo); }
      V c = v3(0, 0, 0), lo = v3(9e9, 9e9, 9e9), hi = v3(-9e9, -9e9, -9e9); D ke = 0; for (int i = 0; i < N; i++) { c = add(c, mul(x[i], mg[i] / M)); lo = v3(fmin(lo.x, x[i].x), fmin(lo.y, x[i].y), fmin(lo.z, x[i].z)); hi = v3(fmax(hi.x, x[i].x), fmax(hi.y, x[i].y), fmax(hi.z, x[i].z)); ke += .5 * ma[i] * dot(v[i], v[i]); }
      if (isnan(c.x) || fabs(c.x) > 1e6) { bad = 1; break; } long cr = crossings(); if (cr > crossM) crossM = cr;
      printf("{\"t\":%.4f,\"com\":[%.5f,%.5f,%.5f],\"lo\":[%.4f,%.4f,%.4f],\"hi\":[%.4f,%.4f,%.4f],\"solid_N\":[%.3f,%.3f,%.3f],\"handle_N\":[%.3f,%.3f,%.3f],\"ke_J\":%.2e,\"in_solid_mm\":%.2f,\"layers_mm\":%.2f,\"touch\":%d,\"cross\":%ld,\"too_fast\":%ld", t, c.x, c.y, c.z, lo.x, lo.y, lo.z, hi.x, hi.y, hi.z, wF.x, wF.y, wF.z, hF.x, hF.y, hF.z, ke, pen * 1000, selfpen < 1 ? selfpen * 1000 : -1, nC, cr, fast); for (int j = 0; j < 2; j++) { printf(j ? "],\"p_Pa\":[" : ",\"V_L\":["); for (int b = 0; b < nB; b++) printf("%s%.*f", b ? "," : "", j ? 1 : 4, j ? pg[b] : Vn[b] * 1000); } printf("]}\n"); fflush(stdout); if (pen > worst) worst = pen; pen = 0; selfpen = 1; fast = 0;
    }
    memset(f, 0, sizeof(V) * N); membrane(E / 3, th);
    if (st % 2 == 0) { const D ds = 2 * dt; memset(fb, 0, sizeof(V) * N);      /* bending every second step, half implicit: no hinge can overshoot */
      for (int i = 0; i < nH; i++) { Hinge *w = H + i; V ga, gb, gc, gd; D a = angle(x[w->a], x[w->b], x[w->c], x[w->d], &ga, &gb, &gc, &gd), dq = a - w->t0; if (dq > M_PI) dq -= 2 * M_PI; if (dq < -M_PI) dq += 2 * M_PI;
        D W = dot(ga, ga) / ma[w->a] + dot(gb, gb) / ma[w->b] + dot(gc, gc) / ma[w->c] + dot(gd, gd) / ma[w->d], ra = dot(ga, v[w->a]) + dot(gb, v[w->b]) + dot(gc, v[w->c]) + dot(gd, v[w->d]), Cc = 0.01 * w->k, F = -(w->k * (dq + ds * ra) + Cc * ra) / (1 + 5 * ds * (w->k * ds + Cc) * W);
        fb[w->a] = add(fb[w->a], mul(ga, F)); fb[w->b] = add(fb[w->b], mul(gb, F)); fb[w->c] = add(fb[w->c], mul(gc, F)); fb[w->d] = add(fb[w->d], mul(gd, F)); } }
    if (nB) {      /* air inside, liquid outside */
      D W[nB]; for (int b = 0; b < nB; b++) W[b] = 0;
      for (int k = 0; k < nT; k++) { const int bk = bo[k]; if (bk < 0) continue; V a = x[T[k][0]], b = x[T[k][1]], c = x[T[k][2]], n = crs(sub(b, a), sub(c, a)); W[bk] += dot(a, crs(b, c)) / 6; D zc = (a.z + b.z + c.z) / 3, lv = (a.x + b.x + c.x) / 3 - so.x < lx ? lz : zw, pe = zc < lv ? rhow * grav * (lv - zc) : 0; n = mul(n, (pg[bk] - (mode[bk] == 3 ? rhow * grav * zc : 0) - pe) / 6); for (int j = 0; j < 3; j++) f[T[k][j]] = add(f[T[k][j]], n); }
      for (int k = 0; k < nW; k++) { V c = v3(0, 0, 0), F = v3(0, 0, 0); for (int i = 0; i < wn[k]; i++) c = add(c, mul(x[wr[k][i]], 1.0 / wn[k])); const D dp = pg[wa[k]] - pg[wb[k]];
        for (int i = 0; i < wn[k]; i++) { const int A = wr[k][i], Bq = wr[k][(i + 1) % wn[k]]; V a = x[A], b = x[Bq], n = crs(sub(b, a), sub(c, a)); const D v6 = dot(a, crs(b, c)) / 6; W[wa[k]] += v6; W[wb[k]] -= v6; n = mul(n, dp / 6); f[A] = add(f[A], n); f[Bq] = add(f[Bq], n); F = add(F, n); }
        F = mul(F, 1.0 / wn[k]); for (int i = 0; i < wn[k]; i++) f[wr[k][i]] = add(f[wr[k][i]], F); }
      for (int b = 0; b < nB; b++) { Vn[b] = W[b]; if (st == 0) Vp[b] = W[b]; if (mode[b] == 1 || mode[b] == 3) { D p = (mode[b] == 3 ? watk * (o[11 + b] - Vn[b]) / 4e-4 : airk * (o[11 + b] / fmax(Vn[b], 1e-6) - 1)) - airc * (Vn[b] - Vp[b]) / dt; const D lo_ = mode[b] == 3 ? -5000 : pmin, hi_ = mode[b] == 3 ? 8000 : pmax; pg[b] = p > hi_ ? hi_ : p < lo_ ? lo_ : p; }      /* 3: filled with water, pg is its pressure at z = 0 */ else pg[b] = mode[b] == 2 ? o[11 + b] : 0; Vp[b] = Vn[b]; }
    }
    for (int i = 0; i < nTi; i++) {      /* threads: they pull and never push */
      const int a = ti[i][0], b = ti[i][1]; V d = sub(x[b], x[a]); D l = len(d) + 1e-12; if (l <= tl[i]) continue; d = mul(d, 1 / l); D F = kt * (l - tl[i]) + 0.1 * dot(sub(v[b], v[a]), d) / ((1 / ma[a] + 1 / ma[b]) * dt); if (F < 0) F = 0; f[a] = add(f[a], mul(d, F)); f[b] = sub(f[b], mul(d, F)); }
    if (nG) { const V go = v3(o[7], o[8], o[9]), gv = v3(r[7], r[8], r[9]); V F = v3(0, 0, 0); D s = 0; const D hc = 2 * sqrt(hk * M / N) * 0.5;      /* handles: the first nh0 points are only held where they are, with any force; the others follow the path with at most hf */
      for (int i = nh0; i < nG; i++) { V d = sub(add(hx0[i], go), x[hd[i]]); s += hk * len(d); } D sc = s > hf ? hf / s : 1; sc *= o[10];
      for (int i = 0; i < nG; i++) { int k = hd[i]; const int w = i >= nh0; V d = mul(add(mul(sub(w ? add(hx0[i], go) : hx0[i], x[k]), hk), mul(sub(w ? gv : v3(0, 0, 0), v[k]), hc)), w ? sc : 1); f[k] = add(f[k], d); if (w) F = add(F, d); } hF = add(mul(hF, 1 - dt / 0.02), mul(F, dt / 0.02)); }
    if (st % 25 == 0) pairs(gap, m);
    for (int i = 0; i < N; i++) {      /* weight, lift of the skin itself, braking, outside force */
      int in = x[i].x - so.x < lx; D lv = in ? lz : zw, sb = (lv - x[i].z) / 0.012 + 0.5; sb = sb < 0 ? 0 : sb > 1 ? 1 : sb; D c = (in ? dragl : drag) * mg[i] * (0.15 + sb) * 2; V w = in ? sub(v[i], sv) : v[i];
      f[i] = add(f[i], add(fb[i], v3(o[4] * mg[i] / M - c * w.x, o[5] * mg[i] / M - c * w.y, o[6] * mg[i] / M - c * w.z - grav * (mg[i] - lift[i] * sb))));
    }
    for (int k = 0; k < nT; k++) { V a = x[T[k][0]], n = crs(sub(x[T[k][1]], a), sub(x[T[k][2]], a)); D l = len(n) + 1e-14; Tn[k] = mul(n, 1 / l); Tl[k] = l; }
    for (int k = 0; k < nC; k++) {      /* the body against itself */
      int *Q = T[C[k].t], I = C[k].v; V a = x[Q[0]], n = mul(Tn[C[k].t], C[k].s), w = sub(x[I], a); D l = Tl[C[k].t], d = dot(w, n), TH = C[k].th; if (d >= TH || d < -0.006) continue;
      V e1 = sub(x[Q[1]], a), e2 = sub(x[Q[2]], a); D w2 = C[k].s * dot(crs(e1, w), n) / l, w1 = C[k].s * dot(crs(w, e2), n) / l, w0 = 1 - w1 - w2; if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue; if (d < selfpen) selfpen = d;
      D Fn = ks * (TH - d), IW = 1 / ma[I] + w0 * w0 / ma[Q[0]] + w1 * w1 / ma[Q[1]] + w2 * w2 / ma[Q[2]]; V rel = sub(v[I], add(add(mul(v[Q[0]], w0), mul(v[Q[1]], w1)), mul(v[Q[2]], w2))); D vn = dot(rel, n); Fn -= 0.09 * fmin(0, vn) / (IW * dt);
      V vt = sub(rel, mul(n, vn)); D tl = len(vt), j = fmin(mus * Fn, 0.5 * tl / (IW * dt)); V F = mul(n, Fn); if (tl > 1e-9) F = sub(F, mul(vt, j / tl));
      f[I] = add(f[I], F); f[Q[0]] = sub(f[Q[0]], mul(F, w0)); f[Q[1]] = sub(f[Q[1]], mul(F, w1)); f[Q[2]] = sub(f[Q[2]], mul(F, w2));
    }
    if (st % 10 == 0) rubber(1 - exp(-10 * dt / damp));
    V wall = v3(0, 0, 0);
    for (int i = 0; i < N; i++) {      /* the solid and the floor: a stiff push, and friction that can stop a point but not push it back */
      V n = v3(0, 0, 1), p = sub(x[i], so), hv = sv; D d = GX ? solid(p, &n) - rr : 1; { V nc; D up, dc = cushion(p, &nc, &up) - rr; if (dc < d) { d = dc; n = nc; hv.z += up; } } if (x[i].z - floorz - rr < d) { d = x[i].z - floorz - rr; n = v3(0, 0, 1); hv = v3(0, 0, 0); }
      D Fn = 0; if (d < 0) { if (-d > pen) pen = -d; Fn = kw * fmin(-d, 0.004); f[i] = add(f[i], mul(n, Fn)); }
      V b = v[i] = add(v[i], mul(f[i], dt / ma[i]));
      if (Fn > 0) { V w = sub(v[i], hv); D vn = dot(w, n); V vt = sub(w, mul(n, vn)); if (vn < 0) v[i] = sub(v[i], mul(n, 0.3 * vn)); D l = len(vt), j = fmin(mu * Fn * dt / ma[i], l); if (l > 1e-12) v[i] = sub(v[i], mul(vt, j / l)); wall = add(wall, add(mul(n, Fn), mul(sub(v[i], b), ma[i] / dt))); }
      D s = len(v[i]); if (s > vmax) { v[i] = mul(v[i], vmax / s); fast++; } x[i] = add(x[i], mul(v[i], dt));
    }
    wF = add(mul(wF, 1 - dt / 0.02), mul(wall, dt / 0.02));
  }
  fclose(fo); printf("{\"done\":%s,\"steps\":%ld,\"crossings_start\":%ld,\"crossings_most\":%ld,\"deepest_in_solid_mm\":%.2f,\"mass_kg\":%.4f,\"inertia_kg\":%.4f,\"raised_points\":%d,\"printed_L\":%.4f}\n", bad ? "false" : "true", steps, cross0, crossM, worst * 1000, M, Mi, raised, V0 * 1000); return bad ? 2 : 0;
}
