# round 25: the feed without a pump: the numbers of whole_geom.json feed scaled with the laws of a slow (laminar) flow in a tube
import json, math
P = 'whole_geom.json'; g = json.load(open(P)); F = g['feed']; o = F['materials']['DS30']['sections_kPa']; Q = F['Q_mL_min']
D0, n0, d0, h0 = 3.2, 16, 1.0, 4.0; D, n, d, h = 5.4, 12, 2.0, 6.0
taper = lambda D, d: (1 / d**3 - 1 / D**3) / (D - d)
sec = dict(mixer=o['mixer'] * (n / n0) * (D / D0) * (D0 / D)**4, taper=o['taper'] * taper(D, d) / taper(D0, d0), outlet=o['outlet'] * (d0 / d)**4, hose=o['hose'] * (h0 / h)**4)
tot = sum(sec.values()); vol = 0.59 * n / n0 * (D / D0)**3
# a tube of the quilted pouch: Dragon Skin 30, 100 percent modulus 0.593 MPa (86 psi): neo Hooke mu = 0.593 / 1.75
mu = 0.593 / 1.75; pitch, wall = 15.0, 2.0; sig = tot * 1e-3 * (pitch / 2) / wall; lam = 1.0
for _ in range(60): lam += 0.2 * (sig / mu - (lam**2 - 1 / lam**2)) / 4
# the first meal: two channels of 8 mm in the floor of the head
eta, dc, Lc, V, tm = 20.0, 0.008, 1.05, 321e-6, 36 * 60; qm = V / tm; pm = 128 * eta * Lc * qm / (math.pi * dc**4) / 1000
F['squeeze'] = dict(sections_kPa={k: round(v, 1) for k, v in sec.items()}, total_kPa=round(tot, 1), mixer='12 elements, 5.4 mm bore, 76 mm long', mixer_mL=round(vol, 2), residence_s=round(vol / Q * 60), outlet_mm=d, hose_mm=h,
  tubes=5, pitch_mm=pitch, wall_mm=wall, hoop_kPa=round(sig * 1000), stretch_pct=round((lam - 1) * 100, 1), pump=dict(kind='disc pump, The Lee Company, HP series', stall_kPa=60, L_min=0.10, g=5, d_mm=29, h_mm=11, margin=round(60 / tot, 1)),
  meal=dict(channels=2, d_mm=8, length_m=Lc, mL_each=321, minutes=36, mL_min=round(qm * 6e7, 1), kPa=round(pm, 1)))
json.dump(g, open(P, 'w'), separators=(',', ':')); print(json.dumps(F['squeeze'], indent=1))
