/* hit.c, the part of the small engine of Born, Not Made for hard parts: do they touch, and how much room is left. Version 1, 23 Dec 2026.
   Computes: the exact distance between triangle meshes (0 when they cut each other); the room round a jointed arm in every pose, against shells, platforms,
   loose parts, a second arm and itself; whether a whole movement is free, not only its two ends (conservative advancement: a step is never longer than the room
   allows, so nothing thin can be jumped over); a free way from one pose to another (two trees that grow toward each other, then shortened).
   Does not compute: forces, weight, bending, soft bodies (skin.c), what happens after a touch (MuJoCo).
   Units m, rad. Poses are 3 x 4 matrices, row by row.   gcc -O3 -march=native -shared -fPIC hit.c -o hit.so -lm   Used through hit.py. */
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
static inline D cl(D x, D a, D b) { return x < a ? a : x > b ? b : x; }

/* ---------------------------------------------------------------- two triangles */
static D pt2(V p, const V *t) {      /* point to triangle, squared (Ericson) */
  V ab = sub(t[1], t[0]), ac = sub(t[2], t[0]), ap = sub(p, t[0]); D d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
  V bp = sub(p, t[1]); D d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return dot(bp, bp);
  D vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { V q = sub(ap, mul(ab, d1 / (d1 - d3))); return dot(q, q); }
  V cp = sub(p, t[2]); D d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return dot(cp, cp);
  D vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { V q = sub(ap, mul(ac, d2 / (d2 - d6))); return dot(q, q); }
  D va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { V q = sub(bp, mul(sub(t[2], t[1]), (d4 - d3) / ((d4 - d3) + (d5 - d6)))); return dot(q, q); }
  D den = va + vb + vc; if (den <= 1e-30) return 1e30; V q = sub(ap, add(mul(ab, vb / den), mul(ac, vc / den))); return dot(q, q); }
static D seg2(V p1, V q1, V p2, V q2) {
  V d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2); D a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), s, t;
  if (a < 1e-20 && e < 1e-20) return dot(r, r); if (a < 1e-20) { s = 0; t = cl(f / e, 0, 1); } else { D c = dot(d1, r); if (e < 1e-20) { t = 0; s = cl(-c / a, 0, 1); } else {
    D b = dot(d1, d2), den = a * e - b * b; s = den > 1e-20 ? cl((b * f - c * e) / den, 0, 1) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a, 0, 1); } else if (t > 1) { t = 1; s = cl((b - c) / a, 0, 1); } } }
  V w = add(r, sub(mul(d1, s), mul(d2, t))); return dot(w, w); }
static int pierce(V a, V b, const V *t) {      /* does the segment go through the triangle */
  V ab = sub(b, a), e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), n = crs(e1, e2); D h = dot(n, ab); if (fabs(h) < 1e-18) return 0; D s = dot(n, sub(t[0], a)) / h; if (s < 0 || s > 1) return 0;
  V p = sub(add(a, mul(ab, s)), t[0]); D nn = dot(n, n), u = dot(crs(p, e2), n) / nn, w = dot(crs(e1, p), n) / nn; return u >= 0 && w >= 0 && u + w <= 1; }
static D tri2(const V *a, const V *b) {
  for (int i = 0; i < 3; i++) if (pierce(a[i], a[(i + 1) % 3], b) || pierce(b[i], b[(i + 1) % 3], a)) return 0;
  D m = 1e30; for (int i = 0; i < 3; i++) { m = fmin(m, fmin(pt2(a[i], b), pt2(b[i], a))); for (int j = 0; j < 3; j++) m = fmin(m, seg2(a[i], a[(i + 1) % 3], b[j], b[(j + 1) % 3])); } return m; }

/* ---------------------------------------------------------------- a mesh with a tree of boxes */
typedef struct { V c, h; int l, r, a, n; } Node;      /* middle, half size; children, or n triangles from a */
typedef struct { V *p; int nt, nn; Node *nd; V lo, hi; } Mesh;
static int build(Mesh *m, int a, int n) {
  int id = m->nn++; Node *q = &m->nd[id]; V lo = v3(1e9, 1e9, 1e9), hi = v3(-1e9, -1e9, -1e9), cl_ = lo, ch = hi;
  for (int i = a; i < a + n; i++) { V g = v3(0, 0, 0); for (int k = 0; k < 3; k++) { V p = m->p[3 * i + k]; g = add(g, mul(p, 1. / 3)); lo = v3(fmin(lo.x, p.x), fmin(lo.y, p.y), fmin(lo.z, p.z)); hi = v3(fmax(hi.x, p.x), fmax(hi.y, p.y), fmax(hi.z, p.z)); } cl_ = v3(fmin(cl_.x, g.x), fmin(cl_.y, g.y), fmin(cl_.z, g.z)); ch = v3(fmax(ch.x, g.x), fmax(ch.y, g.y), fmax(ch.z, g.z)); }
  q->c = mul(add(lo, hi), .5); q->h = mul(sub(hi, lo), .5); q->a = a; q->n = n; q->l = q->r = -1; if (n <= 4) return id;
  V e = sub(ch, cl_); int ax = e.x > e.y ? (e.x > e.z ? 0 : 2) : (e.y > e.z ? 1 : 2); D mid = ax == 0 ? (cl_.x + ch.x) / 2 : ax == 1 ? (cl_.y + ch.y) / 2 : (cl_.z + ch.z) / 2; int i = a, j = a + n - 1;
  while (i <= j) { V *t = m->p + 3 * i; D g = ax == 0 ? t[0].x + t[1].x + t[2].x : ax == 1 ? t[0].y + t[1].y + t[2].y : t[0].z + t[1].z + t[2].z; if (g / 3 < mid) i++; else { for (int k = 0; k < 3; k++) { V w = m->p[3 * i + k]; m->p[3 * i + k] = m->p[3 * j + k]; m->p[3 * j + k] = w; } j--; } }
  int nl = i - a; if (nl == 0 || nl == n) nl = n / 2; int L = build(m, a, nl), R = build(m, a + nl, n - nl); m->nd[id].l = L; m->nd[id].r = R; m->nd[id].n = 0; return id; }
Mesh *mesh_new(const D *v, const int *t, int nt) { Mesh *m = calloc(1, sizeof *m); m->nt = nt; m->p = malloc(sizeof(V) * 3 * nt); m->nd = malloc(sizeof(Node) * (2 * nt + 2)); for (int i = 0; i < 3 * nt; i++) m->p[i] = v3(v[3 * t[i]], v[3 * t[i] + 1], v[3 * t[i] + 2]); build(m, 0, nt); return m; }
void mesh_free(Mesh *m) { free(m->p); free(m->nd); free(m); }

typedef struct { D m[12]; } M;
static M mm(const M *a, const M *b) { M o; for (int r = 0; r < 3; r++) for (int c = 0; c < 4; c++) o.m[4 * r + c] = a->m[4 * r] * b->m[c] + a->m[4 * r + 1] * b->m[4 + c] + a->m[4 * r + 2] * b->m[8 + c] + (c == 3 ? a->m[4 * r + 3] : 0); return o; }
static M inv(const M *a) { M o; for (int r = 0; r < 3; r++) { for (int c = 0; c < 3; c++) o.m[4 * r + c] = a->m[4 * c + r]; } for (int r = 0; r < 3; r++) o.m[4 * r + 3] = -(o.m[4 * r] * a->m[3] + o.m[4 * r + 1] * a->m[7] + o.m[4 * r + 2] * a->m[11]); return o; }
static inline V ap(const M *a, V p) { const D *m = a->m; return v3(m[0] * p.x + m[1] * p.y + m[2] * p.z + m[3], m[4] * p.x + m[5] * p.y + m[6] * p.z + m[7], m[8] * p.x + m[9] * p.y + m[10] * p.z + m[11]); }

typedef struct { const Mesh *A, *B; M R; D ab[9]; D best; } Q;      /* A brought into the frame of B; best: squared */
static D gap(const Q *q, const Node *a, const Node *b) {      /* least possible distance of two boxes, squared; in the frame of B, and in the frame of A */
  V c = ap(&q->R, a->c); const D *r = q->ab; V d = sub(c, b->c);
  D x = fabs(d.x) - b->h.x - (r[0] * a->h.x + r[1] * a->h.y + r[2] * a->h.z), y = fabs(d.y) - b->h.y - (r[3] * a->h.x + r[4] * a->h.y + r[5] * a->h.z), z = fabs(d.z) - b->h.z - (r[6] * a->h.x + r[7] * a->h.y + r[8] * a->h.z); D s = 0; if (x > 0) s += x * x; if (y > 0) s += y * y; if (z > 0) s += z * z;
  const D *m = q->R.m; D u = fabs(m[0] * d.x + m[4] * d.y + m[8] * d.z) - a->h.x - (r[0] * b->h.x + r[3] * b->h.y + r[6] * b->h.z), v = fabs(m[1] * d.x + m[5] * d.y + m[9] * d.z) - a->h.y - (r[1] * b->h.x + r[4] * b->h.y + r[7] * b->h.z), w = fabs(m[2] * d.x + m[6] * d.y + m[10] * d.z) - a->h.z - (r[2] * b->h.x + r[5] * b->h.y + r[8] * b->h.z); D t = 0; if (u > 0) t += u * u; if (v > 0) t += v * v; if (w > 0) t += w * w; return s > t ? s : t; }
static void walk(Q *q, int ia, int ib) {
  const Node *a = &q->A->nd[ia], *b = &q->B->nd[ib];
  if (a->n && b->n) { for (int i = a->a; i < a->a + a->n && q->best > 0; i++) { V t[3]; for (int k = 0; k < 3; k++) t[k] = ap(&q->R, q->A->p[3 * i + k]); for (int j = b->a; j < b->a + b->n; j++) { D d = tri2(t, q->B->p + 3 * j); if (d < q->best) q->best = d; if (d <= 0) return; } } return; }
  int da = !a->n && (b->n || a->h.x + a->h.y + a->h.z > b->h.x + b->h.y + b->h.z); int c0 = da ? a->l : b->l, c1 = da ? a->r : b->r;
  D g0 = da ? gap(q, &q->A->nd[c0], b) : gap(q, a, &q->B->nd[c0]), g1 = da ? gap(q, &q->A->nd[c1], b) : gap(q, a, &q->B->nd[c1]); if (g1 < g0) { D g = g0; g0 = g1; g1 = g; int c = c0; c0 = c1; c1 = c; }
  if (g0 < q->best) { if (da) walk(q, c0, ib); else walk(q, ia, c0); } if (g1 < q->best && q->best > 0) { if (da) walk(q, c1, ib); else walk(q, ia, c1); } }
/* the distance of two meshes, never more than cut */
D mesh_dist(const Mesh *A, const D *Ta, const Mesh *B, const D *Tb, D cut) {
  M a, b; memcpy(a.m, Ta, 96); memcpy(b.m, Tb, 96); Q q; q.A = A; q.B = B; M ib = inv(&b); q.R = mm(&ib, &a); for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) q.ab[3 * r + c] = fabs(q.R.m[4 * r + c]) + 1e-12; q.best = cut * cut; if (gap(&q, &A->nd[0], &B->nd[0]) < q.best) walk(&q, 0, 0); return sqrt(q.best); }

/* ---------------------------------------------------------------- a field: the distance to things that stand still, kept on a grid, for quick looks. It is a guide for the search only; what counts is the exact test */
typedef struct { D lo[3], h; int n[3]; float *d; } Field;
static void pwalk(const Mesh *m, int i, V p, D *b) { const Node *n = &m->nd[i]; if (n->n) { for (int k = n->a; k < n->a + n->n; k++) *b = fmin(*b, pt2(p, m->p + 3 * k)); return; }
  D g[2]; int c[2] = {n->l, n->r}; for (int k = 0; k < 2; k++) { const Node *q = &m->nd[c[k]]; D x = fmax(fabs(p.x - q->c.x) - q->h.x, 0), y = fmax(fabs(p.y - q->c.y) - q->h.y, 0), z = fmax(fabs(p.z - q->c.z) - q->h.z, 0); g[k] = x * x + y * y + z * z; } int f = g[1] < g[0]; for (int k = 0; k < 2; k++) { int e = k ? !f : f; if (g[e] < *b) pwalk(m, c[e], p, b); } }
Field *field_new(const D *lo, D h, const int *n, D far) { Field *f = calloc(1, sizeof *f); memcpy(f->lo, lo, 24); f->h = h; memcpy(f->n, n, 12); long N = (long)n[0] * n[1] * n[2]; f->d = malloc(4 * N); for (long i = 0; i < N; i++) f->d[i] = far; return f; }
void field_add(Field *f, const Mesh *m, const D *T) { M t; memcpy(t.m, T, 96); M it = inv(&t); long k = 0; for (int x = 0; x < f->n[0]; x++) for (int y = 0; y < f->n[1]; y++) for (int z = 0; z < f->n[2]; z++, k++) { V p = ap(&it, v3(f->lo[0] + x * f->h, f->lo[1] + y * f->h, f->lo[2] + z * f->h)); D b = (D)f->d[k] * f->d[k]; pwalk(m, 0, p, &b); f->d[k] = sqrt(b); } }
void field_free(Field *f) { free(f->d); free(f); }
static inline D fat(const Field *f, V p) { D x = (p.x - f->lo[0]) / f->h, y = (p.y - f->lo[1]) / f->h, z = (p.z - f->lo[2]) / f->h; int i = x, j = y, k = z; if (x < 0 || y < 0 || z < 0 || i >= f->n[0] - 1 || j >= f->n[1] - 1 || k >= f->n[2] - 1) return 0; x -= i; y -= j; z -= k; const float *d = f->d + ((long)i * f->n[1] + j) * f->n[2] + k; long a = (long)f->n[1] * f->n[2], b = f->n[2];
  return (1 - x) * ((1 - y) * ((1 - z) * d[0] + z * d[1]) + y * ((1 - z) * d[b] + z * d[b + 1])) + x * ((1 - y) * ((1 - z) * d[a] + z * d[a + 1]) + y * ((1 - z) * d[a + b] + z * d[a + b + 1])); }

/* ---------------------------------------------------------------- the arm and what stands round it */
#define NL 20
#define NO 160
typedef struct { const Mesh *m; M T; int skip; } Ob;      /* skip: links (bits) that may touch this body, such as the seat under the base */
typedef struct {
  int nj; M base, org[NL]; D lo[NL], hi[NL];                   /* joints turn round z of their own frame */
  int nb; const Mesh *bm[NL]; int bl[NL]; M bT[NL]; D rad[NL][NL];      /* bodies: mesh, the link it sits on, its place there; rad[b][j]: the longest way of a point of body b from the axis of joint j, in any pose */
  int no; Ob ob[NO]; unsigned char self[NL][NL]; D selfgap; D wet; int wetmask;      /* wet: the level of a liquid the links must stay over */
  D cone;      /* how far the tool may lean from straight down, radians; 0: as it likes */
  const Field *fd; int fskip; V *fp[NL]; int nf[NL];              /* the field and the points of every body that look into it */
  int who[2]; } Arm;
Arm *arm_new(int nj, const D *base, const D *org, const D *lim, D selfgap) { Arm *a = calloc(1, sizeof *a); a->nj = nj; memcpy(a->base.m, base, 96); for (int i = 0; i < nj; i++) { memcpy(a->org[i].m, org + 12 * i, 96); a->lo[i] = lim[2 * i]; a->hi[i] = lim[2 * i + 1]; } a->selfgap = selfgap; a->wet = -1e9; return a; }
void arm_free(Arm *a) { for (int b = 0; b < a->nb; b++) free(a->fp[b]); free(a); }
static D lean(const Arm *a, const D *F) { const D *e = F + 12 * a->nj; return acos(cl(-e[10], -1, 1)); }
void arm_cone(Arm *a, D c) { a->cone = c; }
void arm_field(Arm *a, const Field *f, int skip) { a->fd = f; a->fskip = skip; }
int arm_body(Arm *a, const Mesh *m, int link, const D *T) { if (a->nb >= NL) return -1; int b = a->nb++; a->bm[b] = m; a->bl[b] = link; memcpy(a->bT[b].m, T, 96);
  int cap = 256; a->fp[b] = malloc(cap * sizeof(V)); a->nf[b] = 0; for (int i = 0; i < m->nt; i++) for (int k = 0; k < 4; k++) { V p = k < 3 ? m->p[3 * i + k] : mul(add(add(m->p[3 * i], m->p[3 * i + 1]), m->p[3 * i + 2]), 1. / 3); p = ap(&a->bT[b], p); int old = 0; for (int e = 0; e < a->nf[b] && !old; e++) { V d = sub(p, a->fp[b][e]); old = dot(d, d) < 0.007 * 0.007; } if (old) continue; if (a->nf[b] == cap) a->fp[b] = realloc(a->fp[b], (cap *= 2) * sizeof(V)); a->fp[b][a->nf[b]++] = p; }
  D r = 0; for (int i = 0; i < 3 * m->nt; i++) { V p = ap(&a->bT[b], m->p[i]); r = fmax(r, sqrt(dot(p, p))); } for (int j = link; j >= 1; j--) { a->rad[b][j - 1] = r; const D *o = a->org[j - 1].m; r += sqrt(o[3] * o[3] + o[7] * o[7] + o[11] * o[11]); } return b; }
/* a body gets another place on its link (a nozzle that slides out) */
void arm_body_at(Arm *a, int b, const D *T) { M t; memcpy(t.m, T, 96); M iv = inv(&a->bT[b]), d = mm(&t, &iv); a->bT[b] = t; for (int i = 0; i < a->nf[b]; i++) a->fp[b][i] = ap(&d, a->fp[b][i]);
  const Mesh *m = a->bm[b]; D r = 0; for (int i = 0; i < 3 * m->nt; i++) { V p = ap(&t, m->p[i]); r = fmax(r, sqrt(dot(p, p))); } for (int j = a->bl[b]; j >= 1; j--) { a->rad[b][j - 1] = r; const D *o = a->org[j - 1].m; r += sqrt(o[3] * o[3] + o[7] * o[7] + o[11] * o[11]); } }
void arm_pair(Arm *a, int i, int j, int on) { a->self[i][j] = a->self[j][i] = on; }
void arm_clear(Arm *a) { a->no = 0; a->wet = -1e9; }
int arm_ob(Arm *a, const Mesh *m, const D *T, int skip) { if (a->no >= NO) return -1; Ob *o = &a->ob[a->no]; o->m = m; memcpy(o->T.m, T, 96); o->skip = skip; return a->no++; }
void arm_ob_move(Arm *a, int i, const D *T) { memcpy(a->ob[i].T.m, T, 96); }
void arm_wet(Arm *a, D z, int mask) { a->wet = z; a->wetmask = mask; }
void arm_fk(const Arm *a, const D *q, D *out) { M m = a->base; memcpy(out, m.m, 96); for (int i = 0; i < a->nj; i++) { m = mm(&m, &a->org[i]); D c = cos(q[i]), s = sin(q[i]); M r = {{c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0}}; m = mm(&m, &r); memcpy(out + 12 * (i + 1), m.m, 96); } }
static D low(const Mesh *m, const M *T) { D z = 1e9; for (int i = 0; i < 3 * m->nt; i++) { V p = m->p[i]; z = fmin(z, T->m[8] * p.x + T->m[9] * p.y + T->m[10] * p.z + T->m[11]); } return z; }
/* the room of a pose: the least distance to anything, never more than cut. Stops early below stop. who: the body of the arm and the thing next to it (160 + body: itself, -2: the liquid) */
D arm_room(Arm *a, const D *q, D cut, D stop) {
  D F[12 * (NL + 1)]; arm_fk(a, q, F); M B[NL]; for (int b = 0; b < a->nb; b++) { M L; memcpy(L.m, F + 12 * a->bl[b], 96); B[b] = mm(&L, &a->bT[b]); } D m = cut; a->who[0] = a->who[1] = -1; if (a->cone > 0 && lean(a, F) > a->cone) { a->who[1] = -4; return 0; }
  if (a->fd) for (int b = a->nb - 1; b >= 0; b--) if (!(a->fskip >> b & 1)) { M L; memcpy(L.m, F + 12 * a->bl[b], 96); for (int i = 0; i < a->nf[b]; i++) { D d = fat(a->fd, ap(&L, a->fp[b][i])) - 0.0008; if (d < m) { m = fmax(d, 0); a->who[0] = b; a->who[1] = -3; if (m <= stop) return m; } } }
  if (a->wet > -1e8) for (int b = 0; b < a->nb; b++) if (a->wetmask >> b & 1) { const Node *n = a->bm[b]->nd; V c = ap(&B[b], n->c); const D *r = B[b].m; if (c.z - fabs(r[8]) * n->h.x - fabs(r[9]) * n->h.y - fabs(r[10]) * n->h.z - a->wet > m) continue; D d = low(a->bm[b], &B[b]) - a->wet; if (d < m) { m = fmax(d, 0); a->who[0] = b; a->who[1] = -2; if (m <= stop) return m; } }
  for (int b = a->nb - 1; b >= 0; b--) for (int o = 0; o < a->no; o++) { if (a->ob[o].skip >> b & 1) continue; D d = mesh_dist(a->bm[b], B[b].m, a->ob[o].m, a->ob[o].T.m, m); if (d < m) { m = d; a->who[0] = b; a->who[1] = o; if (m <= stop) return m; } }
  for (int i = 0; i < a->nb; i++) for (int j = i + 1; j < a->nb; j++) if (a->self[i][j]) { D d = mesh_dist(a->bm[i], B[i].m, a->bm[j], B[j].m, m + a->selfgap) - a->selfgap; if (d < m) { m = fmax(d, 0); a->who[0] = i; a->who[1] = NO + j; if (m <= stop) return m; } }
  return m; }
void arm_who(const Arm *a, int *w) { w[0] = a->who[0]; w[1] = a->who[1]; }
/* the longest way any point of the arm can go while the joints go from p to q */
static D reach_(const Arm *a, const D *p, const D *q) { D m = 0; for (int b = 0; b < a->nb; b++) { D s = 0; for (int j = 0; j < a->bl[b]; j++) s += fabs(q[j] - p[j]) * a->rad[b][j]; m = fmax(m, s); } return m; }
static D CUT = 0.03;      /* how far a movement looks round itself at each step */
/* is the whole straight way in joint space free, with at least margin of room (things round the arm stand still)?
   Every pair of things is followed by itself: at the middle of a stretch, if two things are further apart than they can come together on that stretch, the pair is done with; if not, the stretch is halved for this pair only.
   Returns 1 or 0; at: the share of the way where the room ends; least: the least distance seen */
typedef struct { short b, o; } Pr;       /* o: an obstacle, NO + body: the arm itself, -2 the liquid, -3 the field */
typedef struct { Arm *a; const D *p, *dq; D margin, at, least; V c[NL]; D R[NL]; } Mv;
static int stretch(Mv *v, D s0, D s1, const Pr *in, int n) {
  if (!n) return 1; Arm *a = v->a; D h = (s1 - s0) / 2, s = (s0 + s1) / 2, z[NL], F[12 * (NL + 1)]; for (int j = 0; j < a->nj; j++) z[j] = v->p[j] + v->dq[j] * s; arm_fk(a, z, F); M B[NL]; D mv[NL][NL + 1];
  for (int b = 0; b < a->nb; b++) { M L; memcpy(L.m, F + 12 * a->bl[b], 96); B[b] = mm(&L, &a->bT[b]); V c = ap(&L, v->c[b]); mv[b][a->bl[b]] = 0;      /* mv[b][j]: how far b can go against link j on half the stretch */
    for (int j = a->bl[b]; j >= 1; j--) { const D *f = F + 12 * j; V w = v3(f[2], f[6], f[10]), l = crs(w, sub(c, v3(f[3], f[7], f[11]))); D r = fmin(a->rad[b][j - 1], sqrt(dot(l, l)) + v->R[b] + mv[b][j]); mv[b][j - 1] = mv[b][j] + fabs(v->dq[j - 1]) * h * r; } }
  Pr *out = malloc(n * sizeof(Pr)); int m = 0; for (int i = 0; i < n; i++) { int b = in[i].b, o = in[i].o; D way = o >= NO ? 0 : mv[b][0], d, cut; if (o >= NO) { int c = o - NO, lo = a->bl[b] < a->bl[c] ? a->bl[b] : a->bl[c]; way = mv[b][lo] + mv[c][lo]; } cut = v->margin + way + 1e-9;
    if (o == -4) { D g = 0; for (int j = 0; j < a->nj; j++) g += fabs(v->dq[j]) * h; if (a->cone - lean(a, F) <= 0) { v->at = s; a->who[0] = 0; a->who[1] = -4; free(out); return 0; } if (a->cone - lean(a, F) <= g && g > 1e-5) out[m++] = in[i]; continue; }
    if (o == -2) d = low(a->bm[b], &B[b]) - a->wet; else if (o == -3) { M L; memcpy(L.m, F + 12 * a->bl[b], 96); d = cut; for (int k = 0; k < a->nf[b]; k++) { D e = fat(a->fd, ap(&L, a->fp[b][k])) - 0.0008; if (e < d) { d = e; if (d <= v->margin) break; } } }
    else if (o >= NO) d = mesh_dist(a->bm[b], B[b].m, a->bm[o - NO], B[o - NO].m, cut + a->selfgap) - a->selfgap; else d = mesh_dist(a->bm[b], B[b].m, a->ob[o].m, a->ob[o].T.m, cut);
    v->least = fmin(v->least, fmax(d, 0)); if (d <= v->margin) { v->at = s; a->who[0] = b; a->who[1] = o; free(out); return 0; } if (d < cut - 1e-12) { if (way < 5e-5) continue;      /* nearer than 0.05 mm is not looked at */
      out[m++] = in[i]; } }
  int ok = stretch(v, s0, s, out, m) && stretch(v, s, s1, out, m); free(out); return ok; }
int arm_move(Arm *a, const D *p, const D *q, D margin, D *at, D *least) {
  D dq[NL]; for (int j = 0; j < a->nj; j++) dq[j] = q[j] - p[j]; Mv v = {a, p, dq, margin, 1, 1e9}; Pr *in = malloc(sizeof(Pr) * (a->nb * (a->no + a->nb + 2) + 1)); int n = 0; if (a->cone > 0) in[n++] = (Pr){0, -4}; a->who[0] = a->who[1] = -1;
  for (int b = a->nb - 1; b >= 0; b--) { const Node *k = a->bm[b]->nd; v.c[b] = ap(&a->bT[b], k->c); v.R[b] = sqrt(dot(k->h, k->h));
    if (a->fd && !(a->fskip >> b & 1)) in[n++] = (Pr){b, -3}; if (a->wet > -1e8 && a->wetmask >> b & 1) in[n++] = (Pr){b, -2}; for (int o = 0; o < a->no; o++) if (!(a->ob[o].skip >> b & 1)) in[n++] = (Pr){b, o}; for (int c = b + 1; c < a->nb; c++) if (a->self[b][c]) in[n++] = (Pr){b, NO + c}; }
  D z = arm_room(a, p, margin * 1.01 + 1e-6, margin); int ok = z > margin && arm_room(a, q, margin * 1.01 + 1e-6, margin) > margin; if (!ok) { *at = z > margin ? 1 : 0; *least = 0; free(in); return 0; }
  ok = stretch(&v, 0, 1, in, n); *at = v.at; *least = v.least; free(in); return ok; }

/* ---------------------------------------------------------------- a free way between two poses */
static unsigned long long SEED = 88172645463325252ull; static D rnd(void) { SEED ^= SEED << 13; SEED ^= SEED >> 7; SEED ^= SEED << 17; return (SEED >> 11) * (1.0 / 9007199254740992.0); }
void seed(unsigned long long s) { SEED = s * 2654435761ull + 88172645463325252ull; }
typedef struct { D q[NL]; int up; } P;
static D jd(const Arm *a, const D *p, const D *q) { D s = 0; for (int j = 0; j < a->nj; j++) { D w = j < 3 ? 1 : 0.5, d = (p[j] - q[j]) * w; s += d * d; } return s; }
/* p to q; out: up to max poses; returns their number, 0: none found */
int arm_plan(Arm *a, const D *p, const D *q, D margin, int tries, D *out, int max) {
  int n = a->nj; D at, le; if (arm_room(a, p, 0.05, margin) <= margin || arm_room(a, q, 0.05, margin) <= margin) return -1; if (arm_move(a, p, q, margin, &at, &le)) { memcpy(out, p, 8 * n); memcpy(out + n, q, 8 * n); return 2; }
  P *T[2]; int N[2] = {1, 1}; for (int k = 0; k < 2; k++) T[k] = malloc(sizeof(P) * (tries + 8)); memcpy(T[0][0].q, p, 8 * n); memcpy(T[1][0].q, q, 8 * n); T[0][0].up = T[1][0].up = -1; int k = 0, res = 0;
  for (int it = 0; it < tries && !res; it++, k ^= 1) { D z[NL]; for (int j = 0; j < n; j++) z[j] = a->lo[j] + (a->hi[j] - a->lo[j]) * rnd(); if (rnd() < 0.15) { P *o = &T[k ^ 1][(int)(rnd() * N[k ^ 1])]; memcpy(z, o->q, 8 * n); }
    D *goal = z; int joined = -1; for (int side = 0; side < 2; side++) { int t = side ? k ^ 1 : k, bi = 0; D bd = 1e30; for (int i = 0; i < N[t]; i++) { D d = jd(a, T[t][i].q, goal); if (d < bd) { bd = d; bi = i; } }
      int hit = 0; for (int g = 0; g < (side ? 40 : 1); g++) { D d = sqrt(jd(a, T[t][bi].q, goal)), st = 0.35, w[NL]; int last = d <= st; for (int j = 0; j < n; j++) w[j] = last ? goal[j] : T[t][bi].q[j] + (goal[j] - T[t][bi].q[j]) * st / d; if (N[t] >= tries + 7 || !arm_move(a, T[t][bi].q, w, margin, &at, &le)) break; memcpy(T[t][N[t]].q, w, 8 * n); T[t][N[t]].up = bi; bi = N[t]++; if (last) { hit = 1; break; } }
      if (side == 0) { if (bi != N[t] - 1 || N[t] == 1) { break; } goal = T[t][bi].q; joined = bi; } else if (hit) { int L[2] = {k == 0 ? joined : bi, k == 0 ? bi : joined}, c = 0; int st[4000], ns = 0; for (int i = L[0]; i >= 0 && ns < 4000; i = T[0][i].up) st[ns++] = i; static D way[8000][NL]; while (ns) memcpy(way[c++], T[0][st[--ns]].q, 8 * n); for (int i = T[1][L[1]].up; i >= 0 && c < 7999; i = T[1][i].up) memcpy(way[c++], T[1][i].q, 8 * n);
        for (int s = 0; s < 260 && c > 2; s++) { int i = rnd() * (c - 1), j = rnd() * (c - 1); if (i > j) { int e = i; i = j; j = e; } if (i == j) continue; D u = rnd(), v = rnd(), x[NL], y[NL]; for (int e = 0; e < n; e++) { x[e] = way[i][e] + (way[i + 1][e] - way[i][e]) * u; y[e] = way[j][e] + (way[j + 1][e] - way[j][e]) * v; } if (!arm_move(a, x, y, margin, &at, &le)) continue; int cut = j - i - 2; if (cut < 0) { if (c + 1 >= 7999) continue; memmove(way[j + 2], way[j + 1], sizeof(way[0]) * (c - j - 1)); c++; } else if (cut > 0) { memmove(way[i + 3], way[j + 1], sizeof(way[0]) * (c - j - 1)); c -= cut; } memcpy(way[i + 1], x, sizeof x); memcpy(way[i + 2], y, sizeof y); }
        if (c <= max) { for (int i = 0; i < c; i++) memcpy(out + n * i, way[i], 8 * n); res = c; } } } if (N[0] > tries || N[1] > tries) break; }
  free(T[0]); free(T[1]); return res; }
/* a field for something that slides along +x: near anything it passes on its way */
void field_sweep(Field *f, const Field *g, int cells) { long s = (long)f->n[1] * f->n[2]; for (int x = 0; x < f->n[0]; x++) for (int d = 0; d <= cells && d <= x; d++) { float *a = f->d + x * s; const float *b = g->d + (x - d) * s; for (long k = 0; k < s; k++) if (b[k] < a[k]) a[k] = b[k]; } }
void field_beyond(Field *f, int ax, D v) { long i = 0; for (int x = 0; x < f->n[0]; x++) for (int y = 0; y < f->n[1]; y++) for (int z = 0; z < f->n[2]; z++, i++) { int c[3] = {x, y, z}; if (f->lo[ax] + c[ax] * f->h > v) f->d[i] = 0; } }      /* all that lies past v along an axis counts as taken */
/* how many of the arm's points are nearer than m to what the field g holds */
static int inway(const Arm *a, const D *q, const Field *g, D m) { D F[12 * (NL + 1)]; arm_fk(a, q, F); int c = 0; for (int b = 0; b < a->nb; b++) if (!(a->fskip >> b & 1)) { M L; memcpy(L.m, F + 12 * a->bl[b], 96); for (int i = 0; i < a->nf[b]; i++) c += fat(g, ap(&L, a->fp[b][i])) < m; } return c; }
int arm_inway(const Arm *a, const D *q, const Field *g, D m) { return inway(a, q, g, m); }
/* from q, by ways that can really be gone, to a pose that is out of the way of g. A tree that grows most where the least is in the way. Gives the way back in out; best: how much was left */
int arm_fold(Arm *a, const D *q, const Field *g, D gm, D margin, int tries, D *out, int max, int *best) { int n = a->nj, N = 1; P *T = malloc(sizeof(P) * (tries + 1)); int *co = malloc(4 * (tries + 1)), *used = calloc(tries + 1, 4), bi = 0; memcpy(T[0].q, q, 8 * n); T[0].up = -1; co[0] = inway(a, q, g, gm);
  for (int it = 0; it < tries && co[bi] > 0; it++) { int i = 0; D bs = 1e30; int m = N < 24 ? N : 24; for (int k = 0; k < m; k++) { int j = k == 0 ? bi : (int)(rnd() * N); D s = co[j] + 3. * used[j]; if (s < bs) { bs = s; i = j; } } used[i]++;
    D w[NL]; D sc = rnd() < 0.5 ? 0.25 : 0.9; for (int j = 0; j < n; j++) w[j] = cl(T[i].q[j] + (rnd() < 0.5 ? (rnd() * 2 - 1) * sc : 0), a->lo[j], a->hi[j]); D at, le; if (arm_room(a, w, 0.02, margin) <= margin) continue; if (!arm_move(a, T[i].q, w, margin, &at, &le)) continue;
    memcpy(T[N].q, w, 8 * n); T[N].up = i; co[N] = inway(a, w, g, gm); if (co[N] < co[bi]) bi = N; N++; }
  *best = co[bi]; int c = 0; for (int i = bi; i >= 0; i = T[i].up) c++; if (c > max) c = 0; else for (int i = bi, k = c - 1; i >= 0; i = T[i].up, k--) memcpy(out + n * k, T[i].q, 8 * n); free(T); free(co); free(used); return c; }
/* the tip at t, the tool along ax (both in the frame of the arm's world), from the pose q on: least squares. L: length of the tool on the last frame. 1: found, within the limits */
int arm_ik(const Arm *a, const D *t, const D *ax, D L, D *q, int iters) {
  int n = a->nj; const D W = 0.12; for (int it = 0; it <= iters; it++) { D F[12 * (NL + 1)]; arm_fk(a, q, F); const D *E = F + 12 * n; V z = v3(E[2], E[6], E[10]), tp = add(v3(E[3], E[7], E[11]), mul(z, L)); D e[6] = {t[0] - tp.x, t[1] - tp.y, t[2] - tp.z, W * (ax[0] - z.x), W * (ax[1] - z.y), W * (ax[2] - z.z)}; D p2 = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], r2 = e[3] * e[3] + e[4] * e[4] + e[5] * e[5]; if (p2 < 1e-9 && r2 < 1e-7) return 1; if (it == iters) return 0;
    D J[6][NL]; for (int j = 0; j < n; j++) { const D *f = F + 12 * (j + 1); V w = v3(f[2], f[6], f[10]), l = crs(w, sub(tp, v3(f[3], f[7], f[11]))), r = crs(w, z); J[0][j] = l.x; J[1][j] = l.y; J[2][j] = l.z; J[3][j] = W * r.x; J[4][j] = W * r.y; J[5][j] = W * r.z; }
    D A[6][7], lam = 1e-6 + 0.02 * (p2 + r2); for (int r = 0; r < 6; r++) { for (int c = 0; c < 6; c++) { D s = r == c ? lam : 0; for (int j = 0; j < n; j++) s += J[r][j] * J[c][j]; A[r][c] = s; } A[r][6] = e[r]; }
    for (int c = 0; c < 6; c++) { int b = c; for (int r = c + 1; r < 6; r++) if (fabs(A[r][c]) > fabs(A[b][c])) b = r; for (int k = 0; k < 7; k++) { D s = A[c][k]; A[c][k] = A[b][k]; A[b][k] = s; } for (int r = 0; r < 6; r++) if (r != c) { D f = A[r][c] / A[c][c]; for (int k = c; k < 7; k++) A[r][k] -= f * A[c][k]; } }
    for (int j = 0; j < n; j++) { D d = 0; for (int r = 0; r < 6; r++) d += J[r][j] * A[r][6] / A[r][r]; q[j] = cl(q[j] + cl(d, -0.3, 0.3), a->lo[j], a->hi[j]); } } return 0; }
