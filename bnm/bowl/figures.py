"""Born, Not Made: bowl head design study. Figures (PNG). Run after analyze.py:  python3 figures.py"""
import json, math
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Rectangle, Ellipse
from bowl import *

OUTD = '/mnt/user-data/outputs/bnm/bowl/'
D = json.load(open(OUTD + 'bowl_design.json'))
INK, INK2, GRID = '#191919', '#666666', '#e6e6e6'
BLUE, ORANGE, AQUA, YELLOW, MAGENTA, GREEN, VIOLET, RED = '#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'
WATER, GEL, SHELL, TAILC, PINK = '#cfe4f7', '#f6e3b4', '#8a8f98', '#b9bcc2', '#ff2d9a'
plt.rcParams.update({'font.size': 9, 'font.family': 'DejaVu Sans', 'axes.edgecolor': INK2, 'axes.labelcolor': INK2, 'xtick.color': INK2, 'ytick.color': INK2,
                     'axes.spines.top': False, 'axes.spines.right': False, 'figure.dpi': 150, 'savefig.dpi': 150, 'axes.titlesize': 10, 'axes.titleweight': 'bold', 'axes.titlecolor': INK})
REC = Bowl(); a = REC.a; M = 1000.0

# ---------------------------------------------------------------- outlines
def bowl_side(b, n=200):
    """outer and inner side outlines (mm) of a bowl"""
    x = np.linspace(-b.a, b.a, n); zf = b.zf(x); lo = zf - b.keel * (1 - zf / b.hs)
    xr = np.linspace(b.xt, -b.xt, n); top = b.ztop(xr) + T_WALL
    outer = np.vstack([np.column_stack([x, lo]), [b.a + 0.004, b.hs], [b.xt + 0.004, RING_TOP + T_WALL], np.column_stack([xr, top]), [-b.xt - 0.004, RING_TOP + T_WALL], [-b.a - 0.004, b.hs]]) * M
    inner = np.vstack([np.column_stack([x, zf]), [b.xt, RING_TOP], np.column_stack([xr, b.ztop(xr)]), [-b.xt, RING_TOP]]) * M
    return outer, inner
def bowl_plan(b, n=120):
    """plan outline (mm): the widest outer line, with the rounded hoods from the port cut"""
    x = np.linspace(-b.a, b.a, n); y = b.bx(x) + T_WALL
    zz_ = np.linspace(b.hs, RING_TOP, 60); xh = b.a + b.k * (zz_ - b.hs); yh = ring_halfwidth(zz_) * 1.0 + T_WALL
    i = int(np.argmax(yh)); xh, yh = xh[i:], yh[i:]
    up = np.vstack([np.column_stack([x, y]), np.column_stack([xh, yh]), [b.xt + 0.004, 0]])
    full = np.vstack([up, up[::-1] * [1, -1]]); left = full * [-1, 1]
    return np.vstack([up, (up * [1, -1])[::-1], (up * [-1, -1]), (up * [-1, 1])[::-1]]) * M
def tail_outlines():
    V = np.array(Q['hull']['tail']['v']).reshape(-1, 3); xb = np.linspace(V[:, 0].min(), V[:, 0].max(), 90); lo, hi, yy = [], [], []
    for x0, x1 in zip(xb[:-1], xb[1:]):
        m = (V[:, 0] >= x0 - 1e-6) & (V[:, 0] <= x1 + 1e-6)
        if m.any(): lo.append(((x0 + x1) / 2, V[m, 2].min())); hi.append(((x0 + x1) / 2, V[m, 2].max())); yy.append(((x0 + x1) / 2, np.abs(V[m, 1]).max()))
    return np.array(lo), np.array(hi), np.array(yy)
TLO, THI, TY = tail_outlines()
def tail_side(k, sign=-1, a_=a):
    """side polygon of a tail (mm) docked at the port on the side `sign`, its face cut on the leaning plane"""
    xf = lambda z: XD - k * max(0.0, z - HS0)
    hi = np.array([(x, z) for x, z in THI if x <= xf(z)]); lo = TLO[TLO[:, 0] <= XD - 0.012]
    P = np.vstack([lo, [XD, HS0], [xf(hi[-1, 1]), hi[-1, 1]], hi[::-1]])
    P = P - [XD, 0]; P[:, 0] = sign * (-(P[:, 0]) + a_) if sign > 0 else P[:, 0] - a_
    return P * M
def tail_plan(k, sign=-1, a_=a):
    ty = TY[TY[:, 0] <= XD - k * 0.06]; up = np.vstack([ty, [XD - k * 0.06, ty[-1, 1]]]); P = np.vstack([up, (up * [1, -1])[::-1]]) - [XD, 0]
    P[:, 0] = (a_ - P[:, 0]) if sign > 0 else P[:, 0] - a_
    return P * M
rs, zs, RMAP = reach_map()
def envelope(ax, xbase, sign, color, alpha=0.18, zmin=0.0):
    R, Z = np.meshgrid(rs, zs, indexing='ij'); X_ = xbase + sign * R; msk = RMAP & (Z >= zmin) & ((np.abs(X_) > REC.a) | (Z >= REC.zf(np.clip(X_, -REC.a, REC.a))))
    ax.contourf((xbase + sign * R) * M, Z * M, msk.astype(float), levels=[0.5, 1.5], colors=[color], alpha=alpha, zorder=6)
    ax.contour((xbase + sign * R) * M, Z * M, msk.astype(float), levels=[0.5], colors=[color], linewidths=0.8, zorder=6)
def water_gel(ax, x0, x1, b=REC, gel=GEL0, zorder=0):
    ax.add_patch(Rectangle((x0, TANK_FLOOR * M), x1 - x0, (WL - TANK_FLOOR) * M, fc=WATER, ec='none', zorder=zorder))
    ax.plot([x0, x1], [TANK_FLOOR * M] * 2, color=INK2, lw=1.2, zorder=zorder + 1)
def gel_fill(ax, b, level, zorder=1, off=0.0):
    x = np.linspace(-b.a, b.a, 200); zf = b.zf(x); m = zf < level
    ax.fill_between((x[m] + off) * M, zf[m] * M, level * M, color=GEL, zorder=zorder, lw=0)
def arm_stub(ax, xbase, sign, color=INK2):
    ax.add_patch(Rectangle((xbase * M - 45, 5), 90, 60, fc='#ffffff', ec=color, lw=0.8, zorder=6))
    ax.plot([xbase * M, xbase * M + sign * 22], [65, 132], color=color, lw=2.2, zorder=6); ax.plot(xbase * M + sign * 22, 132, 'o', ms=3.5, color=color, zorder=7)
def clean(ax, equal=True):
    if equal: ax.set_aspect('equal')
    ax.tick_params(length=2)
xA = -a - BASE_BACK; xB = -xA

# ================================================================ figure 1: the recommended bowl, three views
def fig1():
    fig = plt.figure(figsize=(13.5, 8.3)); gs = fig.add_gridspec(2, 3, height_ratios=[1, 1.0], width_ratios=[1, 1, 0.72], hspace=0.2, wspace=0.12)
    ax = fig.add_subplot(gs[0, :]); water_gel(ax, -860, 860)
    for sgn in (-1, 1): ax.add_patch(Polygon(tail_side(REC.k, sgn), fc='#f1f1f1', ec=SHELL, lw=1.1, zorder=2))
    out, inn = bowl_side(REC); ax.add_patch(Polygon(out, fc='#dfe9f2', ec=INK, lw=1.3, alpha=0.55, zorder=3)); ax.add_patch(Polygon(inn, fc='#ffffff', ec=SHELL, lw=0.6, zorder=3))
    gel_fill(ax, REC, GEL0, zorder=4)
    envelope(ax, xA, 1, BLUE); envelope(ax, xB, -1, ORANGE)
    for xb_, sgn in ((xA, 1), (xB, -1)): arm_stub(ax, xb_, sgn)
    p = D['fold']['two_arms']['pack_x_mm']; ax.add_patch(Rectangle((p[0], 3.5), p[1] - p[0], D['fold']['pack_mm'][2], fc=MAGENTA, ec=INK, lw=0.6, alpha=0.7, zorder=5))
    ax.text(0, 45, 'pack', ha='center', va='center', fontsize=8, color=INK, zorder=8)
    ax.axhline(WL * M, color=BLUE, lw=0.7, ls=(0, (6, 3)), zorder=1); ax.text(-850, WL * M + 6, 'water 80.5 mm over the floor datum', color=INK2, fontsize=8); ax.text(850, WL * M + 6, 'tank floor at −15 mm: 96 mm of water', color=INK2, fontsize=8, ha='right')
    ax.text(-850, 395, 'gel in the bowl: 80.5 mm, 99.7 mm with the print in', color=INK2, fontsize=8)
    for sgn in (-1, 1):
        ax.annotate('sill 105 mm, 24.5 mm\nover the water', xy=(sgn * a * M, 105), xytext=(sgn * 130, 262), ha='center', fontsize=8, color=INK, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
        ax.annotate('port plane leans 14°:\ntop 56 mm out', xy=(sgn * (a + 0.03) * M, 225), xytext=(sgn * 420, 395), ha='center', fontsize=8, color=INK, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
    ax.text(xA * M, -62, 'arm base A, x = −352.5', ha='center', fontsize=8, color=INK); ax.text(xB * M, -62, 'arm base B, x = +352.5', ha='center', fontsize=8, color=INK)
    ax.text(-640, 345, 'tail A (unchanged but for the leaning face)', ha='center', fontsize=8, color=INK2); ax.text(640, 345, 'tail B (the same tail, turned half a turn)', ha='center', fontsize=8, color=INK2)
    ax.annotate('', xy=(-a * M, -62), xytext=(a * M, -62), arrowprops=dict(arrowstyle='<->', color=INK2, lw=0.7)); ax.text(0, -58, 'sill to sill 411 mm', ha='center', va='bottom', fontsize=8, color=INK)
    ax.annotate('', xy=(-REC.xt * M - 15, 392), xytext=(REC.xt * M + 15, 392), arrowprops=dict(arrowstyle='<->', color=INK2, lw=0.7)); ax.text(0, 396, 'roof 553.5 mm outside', ha='center', va='bottom', fontsize=8, color=INK)
    ax.set_xlim(-870, 870); ax.set_ylim(-80, 430); clean(ax); ax.set_title('Side view: the bowl with a tail docked at each port. Blue and orange: where each tool tip can stand; they overlap 100 mm in the middle', loc='left'); ax.set_ylabel('z, mm')
    # plan
    ax = fig.add_subplot(gs[1, :2])
    for sgn in (-1, 1): ax.add_patch(Polygon(tail_plan(REC.k, sgn), fc='#f1f1f1', ec=SHELL, lw=1.1, zorder=2))
    ax.add_patch(Polygon(bowl_plan(REC), fc='#dfe9f2', ec=INK, lw=1.3, alpha=0.55, zorder=3))
    x = np.linspace(-a, a, 100); ax.plot(x * M, REC.bx(x) * M, color=SHELL, lw=0.6, zorder=4); ax.plot(x * M, -REC.bx(x) * M, color=SHELL, lw=0.6, zorder=4)
    zc = 0.04; jz = int(np.argmin(np.abs(zs - zc))); rr = rs[RMAP[:, jz]]; r0, r1 = rr.min(), rr.max(); th = np.linspace(-YAW, YAW, 120)
    for xb_, sgn, col in ((xA, 1, BLUE), (xB, -1, ORANGE)):
        ring = np.vstack([np.column_stack([xb_ + sgn * r1 * np.cos(th), r1 * np.sin(th)]), np.column_stack([xb_ + sgn * r0 * np.cos(th[::-1]), r0 * np.sin(th[::-1])])]) * M
        ax.add_patch(Polygon(ring, fc=col, ec=col, lw=0.8, alpha=0.16, zorder=5)); ax.plot(xb_ * M, 0, 'o', color=col, ms=5, zorder=7)
    yy = np.linspace(-150, 150, 200); xl = xB * M - np.sqrt(np.clip((r1 * M) ** 2 - yy ** 2, 0, None)); xr_ = xA * M + np.sqrt(np.clip((r1 * M) ** 2 - yy ** 2, 0, None)); m = xr_ > xl
    ax.fill_betweenx(yy[m], xl[m], xr_[m], color=AQUA, alpha=0.55, zorder=6, lw=0); ax.text(0, 0, 'overlap\n100 × 300', ha='center', va='center', fontsize=8, color=INK, zorder=8)
    ax.add_patch(Rectangle((p[0], -D['fold']['pack_mm'][1] / 2), p[1] - p[0], D['fold']['pack_mm'][1], fc='none', ec=MAGENTA, lw=1.4, ls=(0, (4, 2)), zorder=7)); ax.text(p[0] + 4, 78, 'pack 174.5 × 190', fontsize=8, color=INK, zorder=8)
    ax.text(0, 185, 'bowl 338 mm wide outside (308 inside, the width of the tail)', ha='center', fontsize=8, color=INK)
    ax.set_xlim(-870, 870); ax.set_ylim(-230, 215); clean(ax); ax.set_title('Plan: tip reach of each arm at 40 mm over the floor (the walls cut it at ±154 mm)', loc='left'); ax.set_xlabel('x, mm'); ax.set_ylabel('y, mm')
    # end view
    ax = fig.add_subplot(gs[1, 2]); ax.add_patch(Rectangle((-230, TANK_FLOOR * M), 460, (WL - TANK_FLOOR) * M, fc=WATER, ec='none')); ax.plot([-230, 230], [TANK_FLOOR * M] * 2, color=INK2, lw=1.2)
    sec = REC.section(0.0) * M; full = np.vstack([sec, (sec * [-1, 1])[::-1]]); n_ = np.gradient(full, axis=0); nn = np.column_stack([n_[:, 1], -n_[:, 0]]); nn /= np.maximum(np.hypot(nn[:, 0], nn[:, 1])[:, None], 1e-9)
    ax.add_patch(Polygon(full + 15 * nn, fc='#dfe9f2', ec=INK, lw=1.3, alpha=0.55)); ax.add_patch(Polygon(full, fc='#ffffff', ec=SHELL, lw=0.6))
    low = sec[sec[:, 1] <= GEL0 * M + 0.5]; ax.add_patch(Polygon(np.vstack([low, (low * [-1, 1])[::-1]]), fc=GEL, ec='none'))
    rg = RING * M; ax.plot(np.r_[rg[:, 0], -rg[::-1, 0]], np.r_[rg[:, 1], rg[::-1, 1]], color=RED, lw=1.6, zorder=5); ax.plot([-111.4, 111.4], [105, 105], color=RED, lw=1.6, zorder=5)
    ax.add_patch(Rectangle((-D['fold']['pack_mm'][1] / 2, 105), D['fold']['pack_mm'][1], 36.5, fc=MAGENTA, ec=INK, lw=0.6, alpha=0.7, zorder=6))
    ax.text(0, 250, 'port (red):\n308 wide, 225 high,\nsill 223 wide', ha='center', fontsize=8, color=INK); ax.text(0, 150, 'raft in the port:\n16.6 mm a side', ha='center', fontsize=8, color=INK, zorder=7)
    ax.axhline(WL * M, color=BLUE, lw=0.7, ls=(0, (6, 3)), zorder=1)
    ax.set_xlim(-230, 230); ax.set_ylim(-80, 420); clean(ax); ax.set_title('End view at the middle, the port in red', loc='left'); ax.set_xlabel('y, mm')
    fig.savefig(OUTD + 'fig1_bowl_views.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 2: the exit in four frames
def strip_on_path(adv, L, b=REC):
    P = np.column_stack([D['_path']['x'], D['_path']['z']]); ds = np.hypot(*np.diff(P, axis=0).T); S = np.r_[0, np.cumsum(ds)]
    sc = S[np.argmax(P[:, 0] >= b.a + 0.015)]; s1 = sc + adv; s0 = s1 - L; ss = np.linspace(s0, s1, 160)
    return np.column_stack([np.interp(ss, S, P[:, 0]), np.interp(ss, S, P[:, 1])]) * M
def fig2():
    ex = D['exit']; L = 0.441; T = ex['newborn_at_exit']['raft']['thickness_mm']
    fig, axs = plt.subplots(2, 2, figsize=(14, 6.6)); axs = axs.ravel()
    titles = ['1  Printed: the pack lies folded in the gel; tail B lets go of its port', '2  Keel band and floor third filled (18 percent of the air): a soft raft.\n    Arm A pushes its stern, at most 3.8 N',
              '3  Over the sill: the bow floats in the water. Arm A is at the end\n    of its reach; tail B draws the rest, at most 3.3 N', '4  Outside: the raft floats level; the walls fill as it learns\n    (a dish at 39 percent); tail B keeps it company']
    for i, ax in enumerate(axs):
        water_gel(ax, -640, 1320); ax.add_patch(Polygon(tail_side(REC.k, -1), fc='#f1f1f1', ec=SHELL, lw=1.0, zorder=2))
        out, inn = bowl_side(REC); ax.add_patch(Polygon(out, fc='#dfe9f2', ec=INK, lw=1.1, alpha=0.55, zorder=3)); ax.add_patch(Polygon(inn, fc='#ffffff', ec=SHELL, lw=0.5, zorder=3))
        gel_fill(ax, REC, GEL1 if i < 3 else GEL0, zorder=4); arm_stub(ax, xA, 1)
        xt_B = [a, a + 0.33, a + 0.33, a + 0.66][i]
        tb = tail_side(REC.k, 1); tb[:, 0] += (xt_B - a) * M; ax.add_patch(Polygon(tb, fc='#f1f1f1', ec=SHELL, lw=1.0, zorder=2)); arm_stub(ax, xt_B + BASE_BACK, -1)
        if i == 0:
            p = D['fold']['two_arms']['pack_x_mm']; ax.add_patch(Rectangle((p[0], 3.5), p[1] - p[0], 79.2, fc=MAGENTA, ec=INK, lw=0.6, alpha=0.8, zorder=5))
            ax.annotate('pack 174.5 × 190 × 79', xy=(0, 83), xytext=(0, 190), ha='center', fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
            ax.annotate('', xy=(a * M + 150, 240), xytext=(a * M + 40, 240), arrowprops=dict(arrowstyle='->', color=INK, lw=1)); ax.text(a * M + 95, 250, 'tilt release', ha='center', fontsize=8)
        elif i in (1, 2):
            adv = [-0.03, D['exit']['push']['body_past_sill_at_end_of_reach_mm'] / 1000][i - 1]; sp = strip_on_path(adv, L)
            ax.plot(sp[:, 0], sp[:, 1] + T / 2, color=MAGENTA, lw=T * 0.085 * 2.2, solid_capstyle='round', alpha=0.85, zorder=5)
            gx = sp[0, 0] + (62 if i == 1 else 6); gz = float(np.interp(gx, sp[:60, 0], sp[:60, 1])) + T
            ax.plot([xA * M + 22, gx], [132, gz + 45], color=BLUE, lw=2.2, zorder=7); ax.plot([gx, gx], [gz + 45, gz], color=BLUE, lw=2.2, zorder=7)
            if i == 2:
                xb_ = (xt_B + BASE_BACK) * M; ax.plot([xb_ - 22, sp[-1, 0] - 10], [132, sp[-1, 1] + 60], color=ORANGE, lw=2.2, zorder=7); ax.plot([sp[-1, 0] - 10] * 2, [sp[-1, 1] + 60, sp[-1, 1] + T], color=ORANGE, lw=2.2, zorder=7)
                ax.annotate('264 mm outside,\n177 mm still inside', xy=(a * M + 15, 108), xytext=(a * M - 40, 215), ha='center', fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
            else:
                ax.annotate('gel 99.7, sill 105:\na climb of 5.3 mm,\nthen 24.5 mm down to the water', xy=(a * M, 105), xytext=(a * M + 150, 215), ha='center', fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
        else:
            x0 = (a + 0.33) * M; zw = WL * M; nb = Bowl(); o2, i2 = bowl_side(nb); fl = D['growth']['float_full']; dz = zw - fl['z_water'] * M
            o2 = o2 + [x0 + 60, dz]; keep = o2[:, 1] <= dz + 150
            xd = np.linspace(-a, a, 100); lo = nb.zf(xd) - nb.keel * (1 - nb.zf(xd) / nb.hs); dish = np.vstack([np.column_stack([xd, lo]), [a, 0.150], [a - 0.02, 0.150], np.column_stack([xd[::-1], nb.zf(xd[::-1]) + 0.012])[4:-4], [-a + 0.02, 0.150], [-a, 0.150]]) * M + [x0 + 60, dz]
            ax.add_patch(Polygon(o2, fc='none', ec=MAGENTA, lw=0.8, ls=(0, (3, 3)), zorder=4)); ax.add_patch(Polygon(dish, fc=MAGENTA, ec=INK, lw=0.6, alpha=0.8, zorder=5))
            ax.text(x0 + 60, dz + 250, 'adult outline\n(100 percent)', ha='center', fontsize=8, color=INK2); ax.annotate('dish: a boat, draft 50 mm,\nrim 69 mm over the water', xy=(x0 + 60, dz + 60), xytext=(x0 + 60, dz - 118), ha='center', fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
        ax.axhline(WL * M, color=BLUE, lw=0.6, ls=(0, (6, 3)), zorder=1)
        ax.set_xlim(-640, 1320); ax.set_ylim(-110, 400); clean(ax); ax.set_title(titles[i], loc='left', fontsize=9)
        if i % 2 == 0: ax.set_ylabel('z, mm')
        if i > 1: ax.set_xlabel('x, mm')
    fig.tight_layout(); fig.savefig(OUTD + 'fig2_exit_sequence.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 3: passage through the port and the force of the crossing
def fig3():
    ex = D['exit']; fig, axs = plt.subplots(1, 3, figsize=(15, 4.6), gridspec_kw=dict(width_ratios=[0.9, 1.25, 1.0]))
    ax = axs[0]; rg = RING * M; ax.fill(np.r_[rg[:, 0], -rg[::-1, 0]], np.r_[rg[:, 1], rg[::-1, 1]], fc='#f4f4f4', ec=INK, lw=1.4)
    cols = {0.0: SHELL, 0.183: MAGENTA, 0.25: ORANGE, 0.5: VIOLET}
    for pz in ex['passage']:
        f = pz['air_fraction']
        if f not in cols: continue
        w, t = pz['section_in_port_mm']; t = min(t, 300)
        ax.add_patch(Rectangle((-w / 2, 105), w, t, fc=cols[f] if f < 0.5 else 'none', ec=cols[f], lw=1.4, ls='-' if f < 0.5 else (0, (4, 2)), alpha=(0.25 if f != 0.183 else 0.6) if f < 0.5 else 1, zorder=3 if f != 0.183 else 4))
    ax.text(0, 86, 'raft, 18 percent: 16.6 mm clear a side', ha='center', fontsize=8); ax.text(0, 196, 'pack, 0 percent:\n16.6 mm a side', ha='center', fontsize=8, color=INK)
    ax.text(125, 124, '25 percent:\n7.6 mm too wide\na side at the sill', fontsize=8, color=INK, ha='left'); ax.text(0, 345, '50 percent and more (dashed): 338 wide,\nwider and higher than the port', ha='center', fontsize=8, color=INK)
    ax.set_xlim(-235, 235); ax.set_ylim(70, 420); clean(ax); ax.set_title('Body section in the port, by air fraction', loc='left'); ax.set_xlabel('y, mm'); ax.set_ylabel('z, mm')
    ax = axs[1]; c = D['_cross_curve']; adv = np.array(c['advance']) * M
    ax.axhline(PAYLOAD_N, color=RED, lw=1, ls=(0, (5, 3))); ax.text(445, PAYLOAD_N + 0.15, 'DexArm payload 4.9 N', ha='right', fontsize=8, color=INK)
    ax.plot(adv, c['push_N'], color=BLUE, lw=2, label='push at the stern, friction 0.3'); ax.plot(adv, c['push_friction_01_N'], color=AQUA, lw=2, label='push, friction 0.1'); ax.plot(adv, c['push_gel_9Pa_N'], color=YELLOW, lw=2, label='push, gel 9 Pa')
    ax.plot(adv, c['pull_N'], color=ORANGE, lw=2, label='pull at the bow, friction 0.3')
    xr = ex['push']['body_past_sill_at_end_of_reach_mm']; ax.axvline(xr, color=INK2, lw=0.8, ls=(0, (2, 2))); ax.text(xr - 5, -1.75, 'end of the reach of arm A\n(264 mm outside)', fontsize=8, color=INK, ha='right')
    ax.axhline(0, color=INK2, lw=0.6); ax.set_xlim(-20, 450); ax.set_ylim(-2.2, 8.2); ax.grid(axis='y', color=GRID, lw=0.6); ax.legend(frameon=False, fontsize=8, loc='upper right', bbox_to_anchor=(1.0, 1.0))
    ax.set_title('Force to move the soft raft over the sill', loc='left'); ax.set_xlabel('length of the body past the sill crest, mm'); ax.set_ylabel('force, N')
    ax = axs[2]; names = ['bowl, sill 105,\nsmooth hump', 'sill 105,\nupright wall', 'sill 115', 'sill 125', 'old lip 143,\nramp 51°', 'rigid body\n(upper bound)']
    keys = ['recommended bowl: sill 105 mm, smooth hump, friction 0.3', 'sill 105 mm with the upright wall of the page (quarter ellipse), friction 0.3', 'sill 115 mm, smooth hump, friction 0.3', 'sill 125 mm, smooth hump, friction 0.3', 'sill 143 mm as the old lip, ramp of 51 degrees, friction 0.3']
    vals = [ex['crossing'][k_]['push']['force_max_N'] for k_ in keys] + [ex['rigid_board_upper_bound']['push_max_N']]
    bars = ax.barh(range(len(vals))[::-1], vals, height=0.55, color=BLUE); ax.axvline(PAYLOAD_N, color=RED, lw=1, ls=(0, (5, 3)))
    for y_, v in zip(range(len(vals))[::-1], vals): ax.text(v - 0.15, y_, f'{v:.1f} N', va='center', ha='right', fontsize=8, color='#ffffff', fontweight='bold')
    ax.set_yticks(range(len(vals))[::-1]); ax.set_yticklabels(names, fontsize=8); ax.set_xlim(0, 11.5); ax.text(PAYLOAD_N + 0.1, 5.42, 'payload', fontsize=8, color=INK)
    ax.set_title('Largest push, friction 0.3', loc='left'); ax.set_xlabel('force, N')
    fig.tight_layout(); fig.savefig(OUTD + 'fig3_port_passage_and_force.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 4: two arms
def fig4():
    t = D['two_arms']; fig, axs = plt.subplots(1, 2, figsize=(13, 4.4), gridspec_kw=dict(width_ratios=[1.5, 1]))
    ax = axs[0]; out, inn = bowl_side(REC); ax.add_patch(Polygon(inn, fc='#ffffff', ec=SHELL, lw=0.8)); gel_fill(ax, REC, GEL0)
    envelope(ax, xA, 1, BLUE, 0.22); envelope(ax, xB, -1, ORANGE, 0.22)
    for xb_, sgn in ((xA, 1), (xB, -1)): arm_stub(ax, xb_, sgn)
    ax.plot([-50, 50, 50, -50, -50], [4, 4, 164, 164, 4], color=AQUA, lw=0)
    R, Z = np.meshgrid(rs, zs, indexing='ij'); xg = np.arange(-0.12, 0.121, 0.002); both = np.zeros((len(xg), len(zs)), bool)
    for i, x_ in enumerate(xg):
        ia = int(round((x_ - xA) / 0.002)); ib = int(round((xB - x_) / 0.002))
        if ia < len(rs) and ib < len(rs): both[i] = RMAP[ia] & RMAP[ib] & (zs >= 0)
    ax.contourf(xg * M, zs * M, both.T.astype(float), levels=[0.5, 1.5], colors=[AQUA], alpha=0.75, zorder=5)
    ax.annotate('both tips: 100 mm long up to 60 mm high,\n68 mm long at 120 mm, none above 164 mm', xy=(0, 120), xytext=(0, 265), ha='center', fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6), zorder=9)
    ax.text(xA * M + 120, 215, 'tip of arm A', color=INK, fontsize=8); ax.text(xB * M - 120, 215, 'tip of arm B', color=INK, fontsize=8, ha='right')
    ax.plot([-a * M] * 2, [0, 105], color=RED, lw=1.2); ax.plot([a * M] * 2, [0, 105], color=RED, lw=1.2)
    ax.set_xlim(-470, 470); ax.set_ylim(-25, 360); clean(ax); ax.set_title('Side section on the centerline: the two reach envelopes', loc='left'); ax.set_xlabel('x, mm'); ax.set_ylabel('z, mm')
    ax = axs[1]; L = [s['Lp_mm'] for s in t['sweep']]; ov = [s['longest_on_axis_mm'] for s in t['sweep']]
    ax.plot(L, ov, color=BLUE, lw=2, marker='o', ms=5); ax.axvline(411, color=INK2, lw=0.8, ls=(0, (2, 2))); ax.text(414, 165, 'recommended\n411 mm', fontsize=8, color=INK)
    ax.axhline(80, color=GRID, lw=1); ax.text(332, 84, 'a tile set or a small board: 80 mm', fontsize=8, color=INK2)
    ax.annotate('100 mm', xy=(411, 100), xytext=(380, 55), fontsize=8, arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6))
    ax.set_ylim(0, 190); ax.grid(axis='y', color=GRID, lw=0.6); ax.set_title('Length of the overlap on the centerline', loc='left'); ax.set_xlabel('sill to sill, mm'); ax.set_ylabel('overlap, mm')
    fig.tight_layout(); fig.savefig(OUTD + 'fig4_two_arm_reach.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 5: the alternatives
def old_head_side():
    V = np.array(Q['hull']['chamber']['v']).reshape(-1, 3); xb = np.linspace(V[:, 0].min(), V[:, 0].max(), 70); lo, hi = [], []
    for x0, x1 in zip(xb[:-1], xb[1:]):
        m = (V[:, 0] >= x0 - 1e-6) & (V[:, 0] <= x1 + 1e-6)
        if m.any(): lo.append(((x0 + x1) / 2, V[m, 2].min())); hi.append(((x0 + x1) / 2, V[m, 2].max()))
    lo = np.column_stack([Q['outline']['head_x'], Q['outline']['head_z']]); hi = np.array(hi)
    return np.vstack([lo, hi[::-1]]) * M
def fig5():
    fig, axs = plt.subplots(1, 3, figsize=(15, 5.6)); alt = D['alternatives']
    for i, ax in enumerate(axs):
        ax.add_patch(Rectangle((-640, TANK_FLOOR * M), 1300, (WL - TANK_FLOOR) * M, fc=WATER, ec='none')); ax.plot([-640, 660], [TANK_FLOOR * M] * 2, color=INK2, lw=1.2)
        if i == 0:
            ax.add_patch(Polygon(tail_side(REC.k, -1), fc='#f1f1f1', ec=SHELL, lw=1)); out, inn = bowl_side(REC); ax.add_patch(Polygon(out, fc='#dfe9f2', ec=INK, lw=1.2, alpha=0.6)); ax.add_patch(Polygon(inn, fc='#fff', ec=SHELL, lw=0.5)); gel_fill(ax, REC, GEL1)
            ax.plot([a * M, REC.xt * M], [105, 330], color=RED, lw=2.2); ax.plot([-a * M, -REC.xt * M], [105, 330], color=GREEN, lw=2.2)
            ax.annotate('', xy=(a * M + 150, 70), xytext=(a * M - 40, 112), arrowprops=dict(arrowstyle='->', color=MAGENTA, lw=2))
            txt = ['2 openings of 1 kind, 1.92 m of rim', 'raft in the port: 16.6 mm clear a side', 'climb over the gel 5.3 mm, push 3.8 N (margin 1.3)', 'sills 24.5 mm over the water', 'two arms: overlap 100 mm']
        elif i == 1:
            ax.add_patch(Polygon(tail_side(REC.k, -1), fc='#f1f1f1', ec=SHELL, lw=1)); x = np.linspace(-a, a, 200); zf = REC.zf(x); lo = zf - REC.keel * (1 - zf / REC.hs)
            dish = np.vstack([np.column_stack([x, lo]), [a + 0.004, 0.105], [a + 0.02, 0.150], [-a - 0.02, 0.150], [-a - 0.004, 0.105]]) * M
            ax.add_patch(Polygon(dish, fc='#dfe9f2', ec=INK, lw=1.2, alpha=0.6)); ax.add_patch(Polygon(np.column_stack([np.r_[x, x[::-1]], np.r_[zf, np.full_like(x, 0.152)]]) * M, fc='#fff', ec='none')); gel_fill(ax, REC, GEL1)
            ax.plot(x * M, zf * M, color=SHELL, lw=0.5); ax.annotate('', xy=(a * M + 150, 70), xytext=(60, 200), arrowprops=dict(arrowstyle='->', color=MAGENTA, lw=2, connectionstyle='arc3,rad=-0.35'))
            txt = ['1 opening (the top), 1.44 m of rim', 'no limit on the width of the newborn', 'lift over the rim 24.7 N: 5 times the payload', 'or 2.5 L more gel to float it over (the tail stores 1.0 L)', 'or a lowered sector: the gel runs out, a set part comes down']
        else:
            lo_, hi_, _ = TLO, THI, None; tl = np.vstack([TLO[TLO[:, 0] <= XD], THI[THI[:, 0] <= XD][::-1]]); tl = (tl - [XD + 0.2, 0]) * M
            ax.add_patch(Polygon(tl, fc='#f1f1f1', ec=SHELL, lw=1)); oh = old_head_side() - [(XD + 0.2) * M, 0]; ax.add_patch(Polygon(oh, fc='#dfe9f2', ec=INK, lw=1.2, alpha=0.6))
            xg = np.array(Q['outline']['head_x']); zg = np.array(Q['outline']['head_z']); m = (zg < GEL1 - 0.014) | (xg < 0.2)
            lipx, lipz = MOUTH['lip']; tx, tz = MOUTH['top'][0], MOUTH['top'][2]; off = (XD + 0.2) * M
            ax.plot([lipx * M - off, tx * M - off], [lipz * M, tz * M], color=RED, lw=2.2); ax.plot([-200, -200], [105, 330], color=GREEN, lw=2.2)
            ax.add_patch(Ellipse((20, 215), 130, 215, fc='none', ec=GREEN, lw=2.2, ls=(0, (3, 2)))); ax.text(20, 215, 'second\ndocking face\non a flank', ha='center', va='center', fontsize=8)
            ax.annotate('', xy=(lipx * M - off + 150, 80), xytext=(lipx * M - off - 60, 150), arrowprops=dict(arrowstyle='->', color=MAGENTA, lw=2))
            txt = ['3 openings of 2 kinds, 2.65 m of rim', 'flat raft at the lip: 14 mm too wide a side (cupped: 3.5 mm clear)', 'climb over the gel 43 mm, push 6.7 N (margin 0.7)', 'three sills to keep over the water', 'two arms only at a right angle; not symmetric']
        for j, s_ in enumerate(txt): ax.text(-630, -120 - j * 34, '•  ' + s_, fontsize=8.5, color=INK)
        ax.set_xlim(-640, 660); ax.set_ylim(-270, 400); clean(ax); ax.set_title(['A  Bowl with two identical ports (recommended)', 'a  Open top bowl, out over the rim', 'b  Present head, front mouth, plus a second docking face'][i], loc='left')
        ax.spines['left'].set_visible(False); ax.spines['bottom'].set_visible(False); ax.set_xticks([]); ax.set_yticks([])
    axs[0].text(-630, 380, 'green: docking face   red: birth opening   (in A each port is either)', fontsize=8, color=INK2)
    fig.tight_layout(); fig.savefig(OUTD + 'fig5_alternatives.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 6: growth
def fig6():
    g = D['growth']; fig = plt.figure(figsize=(14, 7.4)); gs = fig.add_gridspec(2, 5, height_ratios=[1.15, 1.0], hspace=0.12, wspace=0.08)
    names = ['raft', 'dish', 'hoops', 'flanks', 'full']; nb = Bowl(); fl = g['float_full']
    for i, st in enumerate(g['stages']):
        ax = fig.add_subplot(gs[0, i]); ax.add_patch(Rectangle((-330, -95), 660, 95, fc=WATER, ec='none')); out, inn = bowl_side(nb)
        ax.add_patch(Polygon(out - [0, fl['z_water'] * M], fc='none', ec=SHELL, lw=0.7, ls=(0, (3, 3))))
        x = np.linspace(-a, a, 160); zf = nb.zf(x); lo = zf - nb.keel * (1 - zf / nb.hs)
        if i == 0:
            T = 40.0; dr = 30.1; ax.add_patch(Rectangle((-220.5, -dr), 441, T, fc=MAGENTA, ec=INK, lw=0.6, alpha=0.85)); ax.add_patch(Rectangle((-200, T - dr), 400, 22, fc=MAGENTA, ec=INK, lw=0.4, alpha=0.4))
        else:
            dz = -fl['z_water'] * M; top = [0.150, RING_TOP + T_WALL, RING_TOP + T_WALL, None][i - 1]
            if i == 1: poly = np.vstack([np.column_stack([x, lo]), [a, 0.150], [a - 0.02, 0.150], np.column_stack([x[::-1], zf[::-1] + 0.012])[6:-6], [-a + 0.02, 0.150], [-a, 0.150]]) * M
            else:
                poly = out.copy()
                if i < 4: poly = np.vstack([np.column_stack([x, lo]) * M, [(a + 0.004) * M, 105], [(nb.xt + 0.004) * M, 345], [(nb.xt - 0.03) * M, 345], [(a - 0.03) * M, 150 if i == 2 else 270], [-(a - 0.03) * M, 150 if i == 2 else 270], [-(nb.xt - 0.03) * M, 345], [-(nb.xt + 0.004) * M, 345], [-(a + 0.004) * M, 105]])
            ax.add_patch(Polygon(poly + [0, dz], fc=MAGENTA, ec=INK, lw=0.6, alpha=0.85))
        ax.axhline(0, color=BLUE, lw=0.7, ls=(0, (6, 3)))
        ax.set_xlim(-330, 330); ax.set_ylim(-190, 380); ax.set_aspect('equal'); ax.set_xticks([]); ax.set_yticks([]); [s_.set_visible(False) for s_ in ax.spines.values()]
        ax.set_title(f"{names[i]}: {st['air_fraction'] * 100:.0f} percent, {st['air_L']:.1f} L of air", loc='left', fontsize=9)
        ax.text(-325, -185, f"{st['length_mm']:.0f} × {st['width_mm']:.0f} × {st['height_mm']:.0f} mm\ndraft {st['draft_mm']:.0f} mm, encloses {st['enclosed_volume_L']:.0f} L", fontsize=8, color=INK, va='bottom')
    ax = fig.add_subplot(gs[1, :3]); cols = [BLUE, ORANGE, AQUA]
    for (nme, c_), col in zip(D['_course'].items(), cols): ax.plot(np.array(c_['t']) / 60, np.array(c_['f']) * 100, color=col, lw=2, label=nme)
    for nm, f_ in (('boat (dish)', g['rule']['milestones']['boat']), ('can dock (hoops)', g['rule']['milestones']['can_dock']), ('upper walls', 0.683), ('closed', 1.0)):
        ax.axhline(f_ * 100, color=GRID, lw=1); ax.text(23.3, f_ * 100 + 1.2, nm, fontsize=8, color=INK2, ha='right')
    ax.axhline(18.3, color=MAGENTA, lw=1, ls=(0, (4, 2))); ax.text(23.3, 19.5, 'birth: 18 percent', fontsize=8, color=INK2, ha='right')
    ax.set_xlim(0, 23.5); ax.set_ylim(0, 108); ax.legend(frameon=False, fontsize=8, loc='lower right', bbox_to_anchor=(0.8, 0.02)); ax.set_xlabel('hours after the birth'); ax.set_ylabel('air in the wall, percent of full')
    ax.set_title('Growth tied to memory: 4.7 mL of air for each new episode stored\n(assumed: 1000 episodes to full; 3 a minute with the parent, 0.75 alone)', loc='left', fontsize=9)
    ax = fig.add_subplot(gs[1, 3:]); st = g['stages']; f = [s_['air_fraction'] * 100 for s_ in st]
    for key, col, lab in (('length_mm', BLUE, 'length'), ('width_mm', ORANGE, 'width'), ('height_mm', AQUA, 'height')):
        ax.plot(f, [s_[key] for s_ in st], color=col, lw=2, marker='o', ms=5); ax.text(101.5, st[-1][key], lab, color=INK, fontsize=8, va='center')
    ax.set_xlim(10, 112); ax.set_ylim(0, 620); ax.grid(axis='y', color=GRID, lw=0.6); ax.set_xlabel('air in the wall, percent of full'); ax.set_ylabel('mm'); ax.yaxis.set_label_position('right'); ax.yaxis.tick_right(); ax.spines['right'].set_visible(True); ax.spines['left'].set_visible(False)
    ax.set_title('Size of the body\nat each set stage', loc='left', fontsize=9)
    fig.savefig(OUTD + 'fig6_growth.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 7: five newborns
def fig7():
    ex = D['variation']['examples']; fig, axs = plt.subplots(2, 5, figsize=(16, 7.2), gridspec_kw=dict(height_ratios=[1.1, 1], hspace=0.02, wspace=0.03))
    mk = dict(camera=('s', BLUE, 'camera: flat clear window'), microphone=('o', ORANGE, 'microphone: thin membrane'), flow=('D', AQUA, 'flow sensor: nose bump'), light=('^', YELLOW, 'light sensor: flat top window'))
    for i, e in enumerate(ex):
        b = Bowl(Lp=e['Lp_mm'] / M, B=e['belly_inner_halfwidth_mm'] / M, xb=e['plan_shift_mm'] / M, crown=e['crown_mm'] / M); out, inn = bowl_side(b)
        ax = axs[0, i]; dz = -(e['draft_mm'] - 14.5); ax.add_patch(Rectangle((-340, -120), 680, 120, fc=WATER, ec='none'))
        ax.add_patch(Polygon(out + [0, dz], fc='#f7d3e3', ec=INK, lw=1.1)); ax.add_patch(Polygon(inn + [0, dz], fc='#fff', ec=SHELL, lw=0.4))
        for sgn in (-1, 1): ax.plot([sgn * b.a * M, sgn * b.xt * M], [105 + dz, 330 + dz], color=RED, lw=2)
        for f in e['features']:
            m_, col, _ = mk[f['kind']]; x_, z_ = f['x_mm'], f['z_mm'] + dz
            if f['kind'] == 'flow': x_ = np.sign(x_) * (b.a * M - 12); z_ = dz + 62; ax.add_patch(Ellipse((x_, z_), 26, 40, fc=col, ec=INK, lw=0.6, zorder=6))
            elif f['kind'] == 'light': ax.plot([x_ - 14, x_ + 14], [z_ + 15, z_ + 15], color=col, lw=4, solid_capstyle='butt', zorder=6)
            else: ax.plot(x_, z_, m_, color=col, mec=INK, mew=0.6, ms=10 if f['kind'] == 'camera' else 8, zorder=6)
        ax.axhline(0, color=BLUE, lw=0.6, ls=(0, (6, 3))); ax.set_xlim(-340, 340); ax.set_ylim(-110, 450); ax.set_aspect('equal'); ax.set_xticks([]); ax.set_yticks([]); [s_.set_visible(False) for s_ in ax.spines.values()]
        from collections import Counter
        cnt = Counter(s_.replace(' (', ' ').replace(')', '') for s_ in e['sensors']); lab = [f'{n_} × {k_}' if n_ > 1 else k_ for k_, n_ in cnt.items()]
        ax.set_title(e['name'], loc='left'); ax.text(-335, 436, '\n'.join(', '.join(lab[j:j + 2]) for j in range(0, len(lab), 2)), fontsize=7.5, color=INK2, va='top')
        ax = axs[1, i]; ax.add_patch(Polygon(bowl_plan(b), fc='#f7d3e3', ec=INK, lw=1.1))
        for sgn in (-1, 1): ax.plot([sgn * (b.a + b.k * 0.03) * M] * 2, [-154, 154], color=RED, lw=1.2, ls=(0, (3, 2)))
        for f in e['features']:
            m_, col, _ = mk[f['kind']]; x_ = f['x_mm']; y_ = f['side'] * (float(b.bx(x_ / M)) + T_WALL) * M * (0.96 if f['kind'] != 'flow' else 0.35)
            if f['kind'] == 'flow': x_ = np.sign(x_) * (b.a * M - 5)
            ax.plot(x_, y_, m_, color=col, mec=INK, mew=0.6, ms=9, zorder=6)
        ax.set_xlim(-340, 340); ax.set_ylim(-330, 200); ax.set_aspect('equal'); ax.set_xticks([]); ax.set_yticks([]); [s_.set_visible(False) for s_ in ax.spines.values()]
        ax.text(-335, -328, f"sill to sill {e['Lp_mm']:.0f}, width {e['outer_width_mm']:.0f}, height {e['outer_height_mm']:.0f} mm\ncrown {e['crown_mm']:.0f}, widest section {e['plan_shift_mm']:+.0f} mm\n{e['mass_kg']:.2f} kg, draft {e['draft_mm']:.0f} mm, pack {e['pack_mm'][0]:.0f} × {e['pack_mm'][1]:.0f} × {e['pack_mm'][2]:.0f}", fontsize=7.5, color=INK, va='bottom')
    h = [plt.Line2D([], [], marker=m_, color=col, mec=INK, mew=0.6, ms=8, ls='none', label=lab) for m_, col, lab in mk.values()] + [plt.Line2D([], [], color=RED, lw=2, label='port: identical in all five')]
    fig.legend(handles=h, loc='lower center', ncol=5, frameon=False, fontsize=8.5, bbox_to_anchor=(0.5, 0.06))
    fig.suptitle('Five newborns from five sensor sets, one scale (side view afloat, plan below). The ports are the same; length, belly, crown and marks differ', x=0.125, ha='left', fontsize=10.5, fontweight='bold', y=0.93)
    fig.savefig(OUTD + 'fig7_five_newborns.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

# ================================================================ figure 8: the pink U over the old outline
def fig8():
    fig, axs = plt.subplots(2, 1, figsize=(12.5, 9.2)); off = XD * M
    for i, ax in enumerate(axs):
        ax.add_patch(Rectangle((-520, TANK_FLOOR * M), 1240, (WL - TANK_FLOOR) * M, fc=WATER, ec='none')); ax.plot([-520, 720], [TANK_FLOOR * M] * 2, color=INK2, lw=1.2)
        if i == 0:
            tl = (np.vstack([TLO[TLO[:, 0] <= XD], THI[THI[:, 0] <= XD][::-1]]) - [XD, 0]) * M; ax.add_patch(Polygon(tl, fc='#f1f1f1', ec=SHELL, lw=1))
            oh = old_head_side() - [off, 0]; ax.add_patch(Polygon(oh, fc='#dfe9f2', ec=INK, lw=1.2, alpha=0.6))
            lipx, lipz = MOUTH['lip']; tx, tz = MOUTH['top'][0], MOUTH['top'][2]; ax.plot([lipx * M - off, tx * M - off], [lipz * M, tz * M], color=RED, lw=2); ax.text(250, 235, 'old mouth,\nleans in 28°', fontsize=8, color=INK, ha='center')
            ax.plot([0, 0], [105, 330], color=GREEN, lw=1.6); ax.text(4, 338, 'old docking plane, upright', fontsize=8, color=INK)
            zz_ = np.linspace(0, 330, 10); ax.plot(-20 - 0.25 * zz_ - off + XD * M, zz_, color=INK2, lw=0.9, ls=(0, (4, 3))); ax.annotate('white plane\n(leans back 14°)', xy=(-60, 160), xytext=(-250, 250), fontsize=8, color=INK2, ha='center', arrowprops=dict(arrowstyle='-', color=INK2, lw=0.6))
            arm_stub(ax, -BASE_BACK, 1)
            # the U as described: from the roof near the arm tower, down a leaning seam, under the head, up in front of the mouth
            L0 = 411.0; pts = [(-110, 338), (-60, 150), (-10, 20), (60, -14)]; t = np.linspace(0, 1, 60)
            def bez(P):
                P = np.array(P, float); return sum(math.comb(len(P) - 1, j) * (1 - t)[:, None] ** (len(P) - 1 - j) * t[:, None] ** j * P[j] for j in range(len(P)))
            left = bez(pts); right = left * [-1, 1] + [L0, 0]; U = np.vstack([left, right[::-1]])
            ax.plot(U[:, 0], U[:, 1], color=PINK, lw=3.2, alpha=0.9, zorder=8); ax.text(205, -52, 'the pink U, redrawn from its description (not traced from the drawing)', ha='center', fontsize=8.5, color=INK)
            ax.set_title('The old side outline with the intent of the pink line: down the leaning seam, under the head, up again in front of the mouth to the height of the roof', loc='left')
        else:
            sh = a * M; tl = tail_side(REC.k, -1) + [sh, 0]; ax.add_patch(Polygon(tl, fc='#f1f1f1', ec=SHELL, lw=1)); out, inn = bowl_side(REC)
            ax.add_patch(Polygon(out + [sh, 0], fc='#dfe9f2', ec=INK, lw=1.2, alpha=0.6)); ax.add_patch(Polygon(inn + [sh, 0], fc='#fff', ec=SHELL, lw=0.5)); gel_fill(ax, REC, GEL0, off=a)
            x = np.linspace(-a, a, 200); zf = REC.zf(x); lo = (zf - REC.keel * (1 - zf / REC.hs)) * M
            U = np.vstack([[-REC.xt * M - 4, 345], [-a * M - 4, 105], np.column_stack([x * M, lo]), [a * M + 4, 105], [REC.xt * M + 4, 345]]) + [sh, 0]
            ax.plot(U[:, 0], U[:, 1], color=PINK, lw=3.2, alpha=0.9, zorder=8); arm_stub(ax, -BASE_BACK, 1)
            ax.text(sh + a * M + 70, 215, 'free port: the mouth.\nThe same opening as\nthe docking face', fontsize=8, color=INK); ax.text(-70, 365, 'seam leans back 14°,\nparallel to the white plane', fontsize=8, color=INK, ha='center')
            ax.text(sh, -52, 'the bowl: the pink line is its lower outline and its two port planes', ha='center', fontsize=8.5, color=INK)
            ax.set_title('The recommended bowl on the same tail, same scale: both ends rise, both ends are ports', loc='left'); ax.set_xlabel('x from the sill of the tail, mm')
        ax.axhline(WL * M, color=BLUE, lw=0.6, ls=(0, (6, 3))); ax.set_xlim(-520, 720); ax.set_ylim(-75, 420); clean(ax); ax.set_ylabel('z, mm')
    fig.tight_layout(); fig.savefig(OUTD + 'fig8_pink_curve.png', bbox_inches='tight', facecolor='white'); plt.close(fig)

for f in (fig1, fig2, fig3, fig4, fig5, fig6, fig7, fig8): f(); print(f.__name__, 'done')
