"""Giza exterior kit: pyramids (today / Old Kingdom), Sphinx, temples, mastabas, workers' settlement, rocks.

Sizes come from frontend/src/features/history/egypt/giza.ts (published figures). Every piece is modelled around its own
origin; the app places it on the real elevation grid at published coordinates. Temple, mastaba and settlement plans are
simplified and labelled as reconstructions. The apex is never modelled as a capstone (unknown).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

import numpy as np

from sk import Mesh, bake, export, hash3, reset
from skx import cap, ell, rbox, sculpt, smax, smin, wall

reset()
R = random.Random(5)
built, finalize = [], []


def done(m, c=None, dist=4.0, **kw):
    ob = m.build(**kw)
    built.append((ob, dist))
    if c:
        c.build(merge=0)


def core_pyramid(name, base, full_h, y0, y1, course, material, rough=0.25, seg=2.4, tint=1.0, shade=None):
    """Stepped core masonry: each course is a ring of blocks with irregular faces and tops."""
    M = Mesh(name, sub=1e9)
    k = (base / 2) / full_h
    y, ci = y0, 0
    while y < y1 - 0.2:
        h = min(course * R.uniform(0.82, 1.2), y1 - y)
        r0 = (full_h - y) * k
        r1 = (full_h - y - h) * k
        sg = seg if y < y0 + 14 else seg * 2 if y < y0 + 60 else seg * 3
        n = max(2, int(2 * r0 / sg))
        for side in range(4):
            ca, sa = [(1, 0), (0, 1), (-1, 0), (0, -1)][side]
            T = lambda u, r: (u * ca + r * sa, u * -sa + r * ca)  # along, outward -> x, z
            for i in range(n):
                u0, u1 = -r0 + 2 * r0 * i / n, -r0 + 2 * r0 * (i + 1) / n
                o = rough * (R.random() - 0.55)
                if R.random() < 0.035:
                    o -= R.uniform(0.2, 0.55)  # weathered or robbed block
                t = h + R.uniform(-0.05, 0.05)
                a, b = T(u0, r0 + o), T(u1, r0 + o)
                c, d = T(u1 * (r1 / r0) * 0.985, r1 - 0.5), T(u0 * (r1 / r0) * 0.985, r1 - 0.5)
                tn = tint * R.uniform(0.9, 1.06) * (shade(y) if shade else 1)
                M.face([(a[0], y - 0.05, a[1]), (b[0], y - 0.05, b[1]), (b[0], y + t, b[1]), (a[0], y + t, a[1])], material, tn,
                       [(u0 + ci, 0), (u1 + ci, 0), (u1 + ci, h), (u0 + ci, h)])
                M.face([(a[0], y + t, a[1]), (b[0], y + t, b[1]), (c[0], y + h - 0.02, c[1]), (d[0], y + h - 0.02, d[1])], material, tn * 1.04,
                       [(u0, 0), (u1, 0), (u1, r0 - r1 + 0.5), (u0, r0 - r1 + 0.5)])
        y += h
        ci += 3.7
    return M, (full_h - y) * k, y


def casing(M, base, full_h, y0, y1, material, ragged=0.0, tint=1.0):
    k = (base / 2) / full_h
    nj = max(1, int((y1 - y0) / 6))
    for side in range(4):
        ca, sa = [(1, 0), (0, 1), (-1, 0), (0, -1)][side]
        T = lambda u, r: (u * ca + r * sa, u * -sa + r * ca)
        ni = max(4, int(base / 8))
        for j in range(nj):
            a0, a1 = y0 + (y1 - y0) * j / nj, y0 + (y1 - y0) * (j + 1) / nj
            for i in range(ni):
                def P(u, y, edge):
                    r = (full_h - y) * k + (1.4 if ragged else 0.02)
                    yy = y + (ragged * (0.5 + hash3((u * 3, side, 1), 0.6)) if edge else 0)
                    q = T((-1 + 2 * u) * r, r)
                    return (q[0], yy, q[1])
                u0, u1 = i / ni, (i + 1) / ni
                e = j == 0 and ragged > 0
                M.face([P(u0, a0, e), P(u1, a0, e), P(u1, a1, False), P(u0, a1, False)], material, tint * R.uniform(0.95, 1.03))
                if e:
                    M.face([tuple(np.array(P(u0, a0, e)) * [0.985, 1, 0.985]), tuple(np.array(P(u1, a0, e)) * [0.985, 1, 0.985]), P(u1, a0, e), P(u0, a0, e)], material, tint * 0.7)


def cap_top(M, r, y, material):
    M.face([(-r, y, r), (r, y, r), (r, y, -r), (-r, y, -r)], material)


def collider(name, base, full_h, y1):
    C = Mesh(f"Collision_{name}", sub=1e9)
    k = (base / 2) / full_h
    r1 = (full_h - y1) * k
    r0 = base / 2
    # vertical skirt so the player stops at the first course, then the sloping body
    C.bbox(-r0, -8, -r0, r0, 1.3, r0, "collision")
    for s in range(4):
        ca, sa = [(1, 0), (0, 1), (-1, 0), (0, -1)][s]
        T = lambda u, r: (u * ca + r * sa, u * -sa + r * ca)
        a, b, c, d = T(-r0, r0), T(r0, r0), T(r1, r1), T(-r1, r1)
        C.face([(a[0], 1, a[1]), (b[0], 1, b[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], "collision")
    return C


# ------------------------------------------------------------------ pyramids today
M, r, y = core_pyramid("Pyramid_great_today", 230.33, 146.6, 0, 138.5, 1.02, "core", rough=0.4)
cap_top(M, r, y, "core")
# original entrance (north face, about 17 m up): modelled as a recess frame with the double gable of stones
ey, er = 17.0, (146.6 - 17.0) * (115.165 / 146.6)
for s in (-1, 1):
    for k_, w in ((0, 1.1), (1.2, 1.1)):
        M.box(s * 1.55, ey + 3.1 + k_, -er + 0.6, 3.6, 0.95, 2.6, "core", tint=1.08)
M.bbox(-3.4, ey - 1.0, -er - 0.6, 3.4, ey - 0.1, -er + 2.5, "core", tint=1.05)
M.bbox(-0.55, ey - 0.1, -er - 0.75, 0.55, ey + 1.2, -er + 1.5, "dark", tint=0.2)
M.bbox(-1.5, ey - 0.1, -er - 0.7, -0.55, ey + 2.4, -er + 2, "core", tint=0.96)
M.bbox(0.55, ey - 0.1, -er - 0.7, 1.5, ey + 2.4, -er + 2, "core", tint=0.96)
M.bbox(-1.5, ey + 1.2, -er - 0.72, 1.5, ey + 2.5, -er + 2, "core", tint=1.02)
# visitors' (robbers') tunnel mouth at about 7 m
ty, tr = 7.0, (146.6 - 7.0) * (115.165 / 146.6)
M.bbox(-9.0, ty, -tr - 0.5, -7.2, ty + 1.9, -tr + 2, "dark", tint=0.2)
# modern visitor stair up to the tunnel mouth (present-day feature, simplified)
for i in range(22):
    u = i / 22
    M.box(-8.1, ty * u + 0.1, -115.6 - 1.2 + (115.6 + 1.2 - tr) * u, 2.4, 0.34, 0.55, "core", tint=1.1)
done(M)
C = collider("great", 230.33, 146.6, 138.5)
# walkable stair proxy to the entrance platform
for i in range(22):
    u = i / 22
    C.box(-8.1, ty * u / 2 - 0.5 + 0.13, -115.6 - 1.2 + (115.6 + 1.2 - tr) * u, 2.4, ty * u + 1.27, 0.6, "collision")
C.bbox(-10.5, 5.6, -tr - 1.4, -5.5, 7.0, -tr + 1, "collision")
C.build(merge=0)

M, r, y = core_pyramid("Pyramid_khafre_today", 215.25, 143.5, 0, 98, 1.05, "core", rough=0.4, shade=lambda y_: 0.97)
casing(M, 215.25, 143.5, 95.7, 136.4, "casing_old", ragged=3.2, tint=0.94)
cap_top(M, (143.5 - 136.4) * (215.25 / 2 / 143.5) + 1.4, 136.4, "casing_old")
done(M)
collider("khafre", 215.25, 143.5, 136).build(merge=0)

M, r, y = core_pyramid("Pyramid_menkaure_today", 103.4, 65, 7, 61, 1.0, "core", rough=0.45, seg=2.0)
cap_top(M, r, y, "core")
Mg, _, _ = core_pyramid("g", 103.4, 65, 0, 7, 1.1, "granite_red", rough=0.35, seg=1.8)
for f, m_, t, u in zip(Mg.f, Mg.m, Mg.t, Mg.uv):
    M.face([Mg.v[i] for i in f], m_, t, u)
# breach in the north face (documented medieval damage), shown as a shallow scar
M.bbox(-4, 5, -(65 - 5) * (51.7 / 65) - 0.2, 4, 20, -(65 - 20) * (51.7 / 65) + 1.0, "core", tint=0.5)
done(M)
collider("menkaure", 103.4, 65, 60).build(merge=0)

# Old Kingdom: smooth casing; flat top where the apex (unknown) would begin
for pid, base, h, gr in (("great", 230.33, 146.6, 0), ("khafre", 215.25, 143.5, 0), ("menkaure", 103.4, 65, 16)):
    M = Mesh(f"Pyramid_{pid}_ok", sub=1e9)
    if gr:
        casing(M, base, h, 0, gr, "granite_red")
    casing(M, base, h, gr, h - 1.2, "casing_new")
    cap_top(M, 1.2 * (base / 2 / h), h - 1.2, "casing_new")
    done(M)

# ------------------------------------------------------------------ Great Sphinx (x = east = front, ground y = 0)
def sphinx_body(p):
    q = p.copy()
    q[..., 2] = np.abs(q[..., 2])
    body = rbox(p, (-9, 5.2, 0), (25, 5.6, 6.4), 4.0)
    body = smin(body, ell(q, (-27, 5.0, 5.0), (9, 6.8, 4.8)), 2.0)
    body = smin(body, rbox(p, (10.5, 7.2, 0), (5.4, 7.0, 5.8), 2.6), 2.5)
    body = smin(body, ell(q, (11, 5.6, 4.8), (6.0, 6.6, 3.4)), 1.8)
    paws = rbox(q, (26.5, 1.9, 4.8), (13.5, 2.0, 2.5), 1.1)
    paws = smin(paws, ell(q, (38.4, 1.7, 4.8), (2.4, 2.1, 2.8)), 0.8)
    for dz in (-0.9, 0.0, 0.9):  # toes
        paws = smax(paws, -cap(q, (41.4, 0.0, 4.8 + dz), (40.2, 3.2, 4.8 + dz), 0.34), 0.3)
    hind = smin(rbox(q, (-16, 1.4, 8.0), (9.5, 1.5, 1.9), 0.9), ell(q, (-28, 3.4, 7.6), (6.5, 4.4, 2.6)), 1.2)
    tail = np.minimum(cap(p, (-34, 1.6, 2), (-33, 1.4, 9.4), 0.8), cap(p, (-33, 1.4, 9.4), (-26, 3.2, 10.2), 0.75))
    b = smin(smin(body, paws, 1.2), smin(hind, tail, 0.6), 1.2)
    # weathered strata, fading on the casing-repaired paws
    strata = 0.15 * np.sin(p[..., 1] * 2.5 + 0.5 * np.sin(p[..., 0] * 0.35) + 0.3 * p[..., 2] * 0.2) + 0.08 * np.sin(p[..., 1] * 6.3 + p[..., 0] * 0.25)
    b = b + strata * np.clip((p[..., 1] - 2.6) / 3, 0, 1)
    return smin(b, cap(p, (11.6, 10, 0), (13.0, 14.5, 0), 3.0), 1.4)


def sphinx_head(p):
    q = p.copy()
    q[..., 2] = np.abs(q[..., 2])
    neck = cap(p, (12.2, 11, 0), (13.6, 15, 0), 2.5)
    head = ell(p, (14.5, 16.4, 0), (3.5, 3.7, 2.6))
    head = smin(head, ell(p, (15.9, 14.5, 0), (2.3, 1.8, 1.85)), 0.9)
    h = smin(neck, head, 0.8)
    # nemes headdress: rounded crown with lappets flaring outwards and down to the chest, pleated
    crown = ell(p, (13.4, 17.5, 0), (4.0, 2.9, 3.3))
    t = np.clip((18.4 - p[..., 1]) / 6.4, 0, 1)
    w = 3.1 + 3.0 * t - 0.6 * np.clip(t - 0.75, 0, 1) * 4
    front = 14.9 - 0.9 * t
    lap = np.maximum.reduce([np.abs(p[..., 2]) - w, np.abs(p[..., 1] - 15.0) - 3.6, p[..., 0] - front, 10.4 - p[..., 0]]) * 0.75
    nemes = smin(crown, lap, 0.5) + 0.07 * np.sin(p[..., 1] * 8.5) * np.clip((np.abs(p[..., 2]) - 1.6) / 0.6, 0, 1)
    nemes = np.maximum(nemes, p[..., 0] - 16.4)
    h = np.minimum(h, nemes)
    h = smin(h, rbox(p, (16.5, 18.45, 0), (0.7, 0.2, 1.7), 0.2), 0.35)  # brow band
    h = smin(h, cap(q, (17.75, 17.5, 0.35), (17.0, 17.35, 1.75), 0.28), 0.25)  # brows
    h = smax(h, -ell(q, (18.05, 16.85, 1.05), (0.6, 0.42, 0.74)), 0.15)
    h = smin(h, ell(q, (17.3, 16.82, 1.05), (0.52, 0.26, 0.55)), 0.06)
    h = smin(h, ell(p, (17.9, 16.0, 0), (0.5, 0.95, 0.55)), 0.3)
    h = smax(h, -ell(p, (18.85, 15.9, 0), (0.75, 0.75, 0.9)), 0.08)  # the missing nose (documented)
    h = smin(h, ell(q, (16.9, 15.4, 1.15), (0.9, 0.9, 0.7)), 0.5)
    h = smin(h, ell(p, (17.7, 14.85, 0), (0.55, 0.36, 1.0)), 0.2)
    h = smax(h, -rbox(p, (18.2, 14.88, 0), (0.32, 0.035, 0.85), 0.03), 0.1)
    h = smin(h, ell(q, (14.9, 16.6, 2.75), (0.6, 1.2, 0.55)), 0.08)
    return h + 0.035 * np.sin(p[..., 1] * 5.3 + p[..., 2] * 2)


M = Mesh("Sphinx", sub=1e9)
sculpt(M, sphinx_body, (-40, -0.8, -13), (42, 15.4, 13), 0.5, "sphinx", 1.0)
sculpt(M, sphinx_head, (9, 10.5, -7), (20, 21.2, 7), 0.2, "sphinx", 1.03)
# dream stela between the paws (New Kingdom, plain slab: text not reproduced) and causeway of the paws
M.box(21.5, 1.8, 0, 0.7, 3.6, 2.2, "granite_red", tint=0.95, sub=1.0)
done(M, smooth=50, tint_noise=0.1)
C = Mesh("Collision_sphinx", sub=1e9)
for b in ((-34, 0, -6.4, 16, 10, 6.4), (8, 8, -5.6, 18.6, 20, 5.6), (14, 0, 2.5, 41, 3.8, 7), (14, 0, -7, 41, 3.8, -2.5), (-35, 0, -9.6, -6, 4, 9.6), (21, 0, -1.2, 22, 3.6, 1.2)):
    C.bbox(*b, "collision")
C.build(merge=0)
# quarry enclosure walls around the Sphinx
M, C = Mesh("SphinxEnclosure", sub=3.0), Mesh("Collision_enclosure", sub=1e9)
M.warp = lambda p: (p[0] + 0.5 * hash3(p, 0.3), p[1] + 0.3 * hash3((p[1], p[2], p[0]), 0.4), p[2] + 0.5 * hash3((p[2], p[0], p[1]), 0.3))
for x0, z0, x1, z1, h in ((-46, -24, -41, 24, 8.5), (-46, -27, 24, -21, 6.5), (-46, 20, 24, 26, 5.5)):
    M.bbox(x0, -3, z0, x1, h, z1, "bedrock")
    C.bbox(x0, -3, z0, x1, h, z1, "collision")
done(M, C, tint_noise=0.12)


# ------------------------------------------------------------------ Valley Temple (T-shaped pillared hall; simplified plan)
def temple(name, w, d, h, material, pillars, seed):
    r = random.Random(seed)
    M, C = Mesh(name, sub=2.5), Mesh(f"Collision_{name}", sub=1e9)
    for x0, z0, x1, z1 in ((-w / 2, -d / 2, w / 2, -d / 2), (-w / 2, d / 2, w / 2, d / 2), (-w / 2, -d / 2, -w / 2, d / 2), (w / 2, -d / 2, w / 2, d / 2)):
        along = d if x0 == x1 else w
        gaps = [(along / 2, 2.6)] if (x0 == x1 == w / 2) else ([(along * 0.3, 2.0)] if x0 == x1 else [])
        wall(M, C, x0, z0, x1, z1, h, 3.4, y=-1.0, material=material, worn=1.4, seg=2.5, gaps=gaps, batter=0.5)
    for (px, pz, ph) in pillars:
        M.box(px, ph / 2, pz, 1.3, ph, 1.3, "granite_red", tint=r.uniform(0.88, 1.05))
        C.box(px, ph / 2, pz, 1.3, ph, 1.3, "collision")
    for i in range(len(pillars) - 1):
        (ax, az, ah), (bx, bz, bh) = pillars[i], pillars[i + 1]
        if abs(ax - bx) + abs(az - bz) < 5.4 and ah > 3.9 and bh > 3.9:
            M.box((ax + bx) / 2, 4.1 + 0.45, (az + bz) / 2, abs(ax - bx) + 1.3, 0.9, abs(az - bz) + 1.3, "granite_red", tint=0.97)
            C.box((ax + bx) / 2, 4.55, (az + bz) / 2, abs(ax - bx) + 1.3, 0.9, abs(az - bz) + 1.3, "collision")
    M.quad((-w / 2, 0.03, d / 2), (w / 2, 0.03, d / 2), (w / 2, 0.03, -d / 2), (-w / 2, 0.03, -d / 2), "alabaster", 0.95)
    C.bbox(-w / 2, -2, -d / 2, w / 2, 0.03, d / 2, "collision")
    done(M, C, tint_noise=0.1)


hall = [(4 - i * 4.6, s * 2.4, 4.1) for s in (-1, 1) for i in range(5)] + [(11, -10 + i * 4.0, 4.1 if i not in (2,) else 2.2) for i in range(6)]
temple("ValleyTemple", 45, 45, 10.5, "core", hall, 1)
temple("MortuaryTemple", 40, 60, 6.5, "core", [(-6 + (i % 4) * 4, -18 + (i // 4) * 9, R.choice([1.2, 2.4, 0.9])) for i in range(16)], 2)

# mastabas: battered sides, two sizes
for nm, L, W, H in (("MastabaA", 24, 11, 5.0), ("MastabaB", 17, 8.5, 3.6)):
    M, C = Mesh(nm, sub=1e9), Mesh(f"Collision_{nm}", sub=1e9)
    n = int(H / 0.62)
    for j in range(n):
        y0, y1 = H * j / n, H * (j + 1) / n
        ins = 0.18 * j
        M.bbox(-L / 2 + ins, y0 - 0.02, -W / 2 + ins, L / 2 - ins, y1, W / 2 - ins, "core", tint=R.uniform(0.9, 1.04), sub=2.6, skip="y")
    M.bbox(L / 2 - 1.3, 0, 1.2, L / 2 + 0.08, 2.0, 2.2, "dark", tint=0.5)  # chapel doorway recess
    C.bbox(-L / 2, -3, -W / 2, L / 2, H, W / 2, "collision")
    done(M, C, tint_noise=0.12)

# workers' settlement (Heit el-Ghurab): low rubble and mudbrick walls of long gallery blocks (plan simplified)
M, C = Mesh("Village", sub=2.0), Mesh("Collision_Village", sub=1e9)
for b in range(3):
    zc = -60 + b * 44
    wall(M, C, -70, zc, 70, zc, R.uniform(0.9, 1.3), 1.0, material="mudbrick", worn=0.5, seg=2.2, gaps=[(20, 2.5), (110, 2.5)])
    wall(M, C, -70, zc + 34, 70, zc + 34, R.uniform(0.8, 1.2), 1.0, material="mudbrick", worn=0.5, seg=2.2, gaps=[(60, 2.5)])
    for i in range(13):
        x = -70 + i * 140 / 12
        wall(M, C, x, zc, x, zc + 34, R.uniform(0.6, 1.1), 0.7, material="mudbrick", worn=0.5, seg=2.2, gaps=[(R.uniform(5, 28), 1.8)])
for _ in range(26):  # ovens/vats and pottery (documented bakery installations; positions illustrative)
    x, z = R.uniform(-66, 66), R.choice([-24, 20]) + R.uniform(1, 7)
    M.lathe([(0.55, 0), (0.5, 0.45), (0.36, 0.5), (0.34, 0.1), (0, 0.08)], x, 0, z, "terracotta", 16, R.uniform(0.75, 1.0))
done(M, C, tint_noise=0.15)
# "Wall of the Crow" (documented): massive stone wall with a gateway
M, C = Mesh("WallOfTheCrow", sub=2.2), Mesh("Collision_WallOfTheCrow", sub=1e9)
wall(M, C, -50, 0, -1.4, 0, 9.5, 8.0, material="core", worn=1.6, seg=3)
wall(M, C, 1.4, 0, 70, 0, 9.0, 8.0, material="core", worn=1.8, seg=3)
M.bbox(-2.6, 7.0, -4.2, 2.6, 8.4, 4.2, "core")
C.bbox(-2.6, 7.0, -4.2, 2.6, 8.4, 4.2, "collision")
done(M, C, tint_noise=0.14)

# fallen blocks and rocks for the pyramid bases and the desert surface (instanced by the app)
for i, s in enumerate((1.0, 1.5, 0.7)):
    M = Mesh(f"Block_{i+1}", sub=0.5)
    M.warp = lambda p, i=i: (p[0] + 0.12 * hash3((p[0] + i * 9, p[1], p[2]), 0.5), p[1] + 0.12 * hash3((p[1], p[2] + i * 7, p[0]), 0.5), p[2] + 0.12 * hash3((p[2], p[0], p[1] + i), 0.5))
    M.box(0, s * 0.36, 0, s * 1.5, s * 0.8, s, "core")
    done(M, dist=1.0)
for i in range(2):
    M = Mesh(f"Rock_{i+1}", sub=1e9)
    sculpt(M, lambda p, i=i: ell(p, (0, 0.1, 0), (0.6, 0.35 + i * 0.1, 0.45)) + 0.11 * np.sin(p[..., 0] * 5 + i * 3) * np.sin(p[..., 1] * 6 + 1) * np.sin(p[..., 2] * 5), (-0.9, -0.5, -0.8), (0.9, 0.8, 0.8), 0.27, "bedrock")
    done(M, dist=0.8, smooth=40)

for ob, d in built:
    import bpy

    bpy.context.view_layer.update()
    # bake each piece alone (they share the origin)
    for o2, _ in built:
        o2.hide_render = o2 is not ob
    for o in bpy.data.objects:
        if o.name.startswith("Collision"):
            o.hide_render = True
    bake([ob], distance=d, samples=20, floor=0.35)
export("giza", 16)
