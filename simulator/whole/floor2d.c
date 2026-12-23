/* Born, Not Made, whole process: the raised floor of the first head, a double wall filled with gel, under the new arm. A strip 100 mm wide along the way of the arm:
   top skin (silicone, 2 mm) as a chain of masses, threads to the lower skin every 10 mm (they only pull), gel that cannot be pressed together (the rest of the floor takes what the plate pushes away),
   the turntable as a stiff plate with the weight of the arm, friction toward the platform of the tail. The floor is filled 3.5 mm higher than the platform needs, because the plate sinks in by that much. Quiet states for every place of the plate, by damped motion. Units m, N, kg */
#include <stdio.h>
#include <math.h>
#include <stdlib.h>
#define N 230
static double x[N], z[N], vx[N], vz[N], fx[N], fz[N], X0[N];
int main(int c, char **v) {
  double P0 = c > 1 ? atof(v[1]) : 1600, com = c > 2 ? atof(v[2]) : 0.010, mu = c > 3 ? atof(v[3]) : 0.3, W = (c > 4 ? atof(v[4]) : 1.37) * 9.81, E = c > 5 ? atof(v[5]) : 1.0e6; double zpl = c > 6 ? atof(v[6]) : -0.0045; int verb = c > 7;
  const double xa = -0.1775, xb = 0.28, H = 0.089, a = 0.010, wS = 0.100, tS = 0.002, dth = 0.002, Ath = M_PI * dth * dth / 4, Ar = 0.155 - (xb - xa) * wS, rear = 0.036, front = 0.050, rr = 0.004;
  int n = N; double dx = (xb - xa) / (n - 1), EAs = E * tS * wS, kth = E * Ath * (wS / a), L0 = H / (1 + P0 * a * a / (E * Ath)); for (int i = 0; i < n; i++) { X0[i] = x[i] = xa + i * dx; z[i] = 0; vx[i] = vz[i] = 0; }
  double Vt = H * (xb - xa) * wS + Ar * H, ds0 = dx / 1.02;      /* the skin is held with 2 percent of stretch */
  double zp = 0.001, th = 0, vzp = 0, vth = 0, m = 0.004, mp = 1.4, Ip = 0.004, dt = 0.45 * sqrt(m / (2 * EAs / dx)), worst = 0, tiltm = 0, resm = 0, wave = 0, Pmax = 0, thm = 0;
  int row = (int)(a / dx + 0.5);
  for (int k = 0; k <= 44; k++) { double xp = -0.010 - 0.005 * k; double res = 0, P = P0, N_ = 0; long it = 0, IT = k ? 160000 : 400000; double sres = 0; int cnt = 0;
    for (it = 0; it < IT; it++) { double V = 0; for (int i = 0; i < n - 1; i++) V += 0.5 * (z[i] + z[i + 1] + 2 * H) * (x[i + 1] - x[i]); V *= wS; P = ((Vt - V) / Ar / L0 - 1) * E * Ath / (a * a); if (P < 0) P = 0;
      for (int i = 0; i < n; i++) fx[i] = fz[i] = 0;
      for (int i = 0; i < n - 1; i++) { double dX = x[i + 1] - x[i], dZ = z[i + 1] - z[i], L = sqrt(dX * dX + dZ * dZ), T = EAs * (L / ds0 - 1); if (T < 0) T = 0; double ux = dX / L, uz = dZ / L; fx[i] += T * ux; fz[i] += T * uz; fx[i + 1] -= T * ux; fz[i + 1] -= T * uz;
        double q = P * wS / 2; fx[i] += -q * dZ; fz[i] += q * dX; fx[i + 1] += -q * dZ; fz[i + 1] += q * dX; }
      double tmax = 0; for (int i = 0; i < n; i += row) { double dX = x[i] - X0[i], dZ = z[i] + H, L = sqrt(dX * dX + dZ * dZ), T = kth / L0 * (L - L0); if (T > 0) { fx[i] -= T * dX / L; fz[i] -= T * dZ / L; if (T > tmax) tmax = T; } }
      double Fz = -W, M = 0, cs = cos(th), sn = sin(th), kc = 4e3; res = 0; N_ = 0; M += -W * com * cs;
      for (int i = 0; i < n; i++) { double u = x[i] - xp; if (u < -rear || u > front) continue; double up = 0; if (u < -rear + rr) { double e = -rear + rr - u; up = rr - sqrt(fmax(0, rr * rr - e * e)); } if (u > front - rr) { double e = u - front + rr; up = rr - sqrt(fmax(0, rr * rr - e * e)); }
        double zb = zp + u * sn + up, d = z[i] - zb; if (d <= 0) continue; double f = kc * d, sl = sn; if (u < -rear + rr) sl -= (-rear + rr - u) / sqrt(fmax(1e-9, rr * rr - (-rear + rr - u) * (-rear + rr - u))); if (u > front - rr) sl += (u - front + rr) / sqrt(fmax(1e-9, rr * rr - (u - front + rr) * (u - front + rr))); double nl = sqrt(1 + sl * sl), nx = sl / nl, nz = -1 / nl;      /* down on the skin */
        fx[i] += f * nx - mu * f; fz[i] += f * nz; Fz -= f * nz; M -= f * nz * u; res += f * nx; N_ += f; }
      for (int j = 0; j <= 20; j++) { double u = -rear + (rear + front) * j / 20, X = xp + u; if (X > xa) continue; double d = zpl - (zp + u * sn); if (d > 0) { double f = 3e4 / 21 * d * 10; Fz += f; M += f * u; } }
      double g = 0.02; for (int i = 1; i < n - 1; i++) { vx[i] = (vx[i] + dt * fx[i] / m) * (1 - g); vz[i] = (vz[i] + dt * fz[i] / m) * (1 - g); x[i] += dt * vx[i]; z[i] += dt * vz[i]; }
      vzp = (vzp + dt * Fz / mp) * (1 - 0.01); vth = (vth + dt * M / Ip) * (1 - 0.01); zp += dt * vzp; th += dt * vth; if (it > IT * 9 / 10) { sres += res; cnt++; } if (it == IT - 1 && tmax > thm) thm = tmax; }
    double hi = 0; for (int i = 0; i < n; i++) if (x[i] < xp - rear && z[i] > hi) hi = z[i]; res = sres / cnt;
    double lo = fmin(zp - rear * th, zp + front * th) - zpl; if (verb) printf("%6.1f  plate %5.2f mm  tilt %5.2f deg  low edge over the platform %5.2f  before it %5.2f  push %5.2f N  gel %5.0f Pa  on skin %5.1f N\n", 1000 * xp, 1000 * zp, th * 57.3, 1000 * lo, 1000 * hi, res + mu * N_, P, N_);
    if (k == 0 || 1000 * lo < worst) worst = 1000 * lo; if (fabs(th * 57.3) > fabs(tiltm)) tiltm = th * 57.3; if (res + mu * N_ > resm) resm = res + mu * N_; if (hi > wave) wave = hi; if (P > Pmax) Pmax = P; }
  printf("{\"fill_Pa\":%.0f,\"com_mm\":%.0f,\"mu\":%.2f,\"low_edge_mm\":%.2f,\"tilt_deg\":%.2f,\"push_N\":%.2f,\"wave_mm\":%.2f,\"gel_max_Pa\":%.0f,\"thread_N\":%.3f,\"thread_pct\":%.1f}\n", P0, 1000 * com, mu, worst, tiltm, resm, 1000 * wave, Pmax, thm / (wS / a), 100 * thm / (wS / a) / (E * Ath)); return 0; }
