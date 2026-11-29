"""Dholavira and Sanchi: two separate, distinct environments (RECONSTRUCTIONS).

Dholavira: zones, streams, dams and reservoirs follow frontend/src/features/history/india/sites.ts. Wall heights, gate form,
house plans and reservoir positions are simplified or inferred. Dry stone masonry (not brick).
Sanchi: dome 36.6 m across and 16.5 m high, raised terrace with a double stair, stone railings, four gateways, the harmika
and triple umbrella. Carved narrative reliefs are NOT reproduced: gateway panels are left plain.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

from sk import Mesh, bake, empty, export, hash3, reset
from skx import ground_with_holes, wall

# =================================================================== Dholavira
reset()
R = random.Random(21)
S = Mesh("Static", sub=3.0)
G = Mesh("Ground", sub=14)
C = Mesh("Collision", sub=1e9)
S.warp = lambda p: (p[0] + 0.07 * hash3(p, 0.5), p[1] + (0.06 * hash3((p[2], p[0], p[1]), 0.5) if p[1] > 0.3 else 0), p[2] + 0.07 * hash3((p[1], p[2], p[0]), 0.5))
RES = {"east": ((95, 160, 175, 172), 7.0), "south": ((-60, 262, 60, 286), 5.0), "west": ((-240, 170, -195, 230), 4.0)}
ST = {"mansar": -370, "manhar": 370}
BED = 1.6
holes = [r for r, _ in RES.values()] + [(-620, z - 17, 620, z + 17) for z in ST.values()]
CAS = (-40, 150, 80, 245)
CH = 8.0  # castle terrace height used in the model (illustrative)


def ground(x0, z0, x1, z1):
    G.quad((x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0), "earth", sub=16)
    C.quad((x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0), "collision")


ground_with_holes((-620, -520, 620, 520), holes, ground)
for z in ST.values():  # seasonal stream beds with sloping banks
    for s in (-1, 1):
        a, b = z + s * 17, z + s * 11
        p = [(-620, 0, a), (620, 0, a), (620, -BED, b), (-620, -BED, b)]
        for M, m, sub in ((G, "earth_dark", 16), (C, "collision", 1e9)):
            M.quad(*(p if s > 0 else p[::-1]), m, sub=sub)
    for M, m, sub in ((G, "gravel", 12), (C, "collision", 1e9)):
        M.quad((-620, -BED, z + 11), (620, -BED, z + 11), (620, -BED, z - 11), (-620, -BED, z - 11), m, sub=sub)
    # check dam across the bed at x = 450, with a diversion channel towards the city
    S.bbox(445, -BED - 0.5, z - 18, 455, 0.9, z + 18, "stone")
    C.bbox(445, -BED - 0.5, z - 18, 455, 0.9, z + 18, "collision")
    s = 1 if z < 0 else -1
    S.bbox(436, 0, z + s * 18 - 0.6, 438, 0.5, z + s * 70, "stone") if s > 0 else S.bbox(436, 0, z + s * 70, 438, 0.5, z + s * 18 + 0.6, "stone")
    S.bbox(441, 0, z + s * 18 - 0.6, 443, 0.5, z + s * 70, "stone") if s > 0 else S.bbox(441, 0, z + s * 70, 443, 0.5, z + s * 18 + 0.6, "stone")
    for _ in range(160):
        S.box(R.uniform(-600, 600), -BED + 0.08, z + R.uniform(-9, 9), R.uniform(0.3, 1.2), R.uniform(0.2, 0.6), R.uniform(0.3, 0.9), "stone", rot=R.uniform(0, 3), tint=R.uniform(0.75, 1.0), sub=9)

for rid, ((x0, z0, x1, z1), d) in RES.items():  # reservoirs: stone-lined, stepped at one end
    for a, b in (((x0, z0), (x0, z1)), ((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0))):
        S.quad((a[0], -d, a[1]), (a[0], 0.4, a[1]), (b[0], 0.4, b[1]), (b[0], -d, b[1]), "stone", sub=1.6) if False else S.quad((b[0], -d, b[1]), (a[0], -d, a[1]), (a[0], 0.4, a[1]), (b[0], 0.4, b[1]), "stone", sub=1.8)
        C.quad((b[0], -d, b[1]), (a[0], -d, a[1]), (a[0], 0.0, a[1]), (b[0], 0.0, b[1]), "collision")
    G.quad((x0, -d, z1), (x1, -d, z1), (x1, -d, z0), (x0, -d, z0), "earth_dark", sub=4)
    C.quad((x0, -d, z1), (x1, -d, z1), (x1, -d, z0), (x0, -d, z0), "collision")
    for p in ((x0 - 1.4, z0 - 1.4, x1 + 1.4, z0), (x0 - 1.4, z1, x1 + 1.4, z1 + 1.4), (x0 - 1.4, z0, x0, z1), (x1, z0, x1 + 1.4, z1)):
        S.bbox(p[0], -0.3, p[1], p[2], 0.3, p[3], "stone", sub=2.0, skip="y")
        C.bbox(p[0], -0.3, p[1], p[2], 0.3, p[3], "collision")
    n = int(d / 0.3)
    w = min(6.0, (z1 - z0) - 2)
    zc = (z0 + z1) / 2
    for i in range(n):  # flight of steps down from the west end
        y = -0.3 * (i + 1) + 0.3
        S.bbox(x0 + i * 0.55, -d, zc - w / 2, x0 + (i + 1) * 0.55, y, zc + w / 2, "stone", tint=0.95 + 0.07 * (i % 2), sub=2.0, skip="yx")
        C.bbox(x0 + i * 0.55, -d, zc - w / 2, x0 + (i + 1) * 0.55, y, zc + w / 2, "collision")


def ring(rect, h, t, gaps, material="stone", batter=0.8, worn=0.9, y=0.0, seg=3.0):
    x0, z0, x1, z1 = rect
    g = lambda k: gaps.get(k, ())
    wall(S, C, x0, z0, x1, z0, h, t, y, material, worn=worn, seg=seg, gaps=g("n"), batter=batter)
    wall(S, C, x0, z1, x1, z1, h * 0.96, t, y, material, worn=worn, seg=seg, gaps=g("s"), batter=batter)
    wall(S, C, x0, z0, x0, z1, h, t, y, material, worn=worn, seg=seg, gaps=g("w"), batter=batter)
    wall(S, C, x1, z0, x1, z1, h * 0.98, t, y, material, worn=worn, seg=seg, gaps=g("e"), batter=batter)


# city wall with gateways
ring((-385, -308, 385, 308), 4.2, 5.5, {"n": [(385, 10)], "s": [(300, 10)], "w": [(308, 10), (505, 10)], "e": [(300, 12), (474, 12)]}, batter=1.2, worn=1.6, seg=6)
# castle: battered retaining terrace with a gate ramp on the north side (x = 20)
x0, z0, x1, z1 = CAS
for a, b in (((x0, z1), (x0, z0)), ((x1, z0), (x1, z1)), ((x0, z1), (x1, z1))):
    pass
def retaining(ax, az, bx, bz, nx, nz):
    L = math.hypot(bx - ax, bz - az)
    n = int(L / 2.4)
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        P = lambda u, y: (ax + (bx - ax) * u + nx * (2.6 * (1 - y / CH)), y, az + (bz - az) * u + nz * (2.6 * (1 - y / CH)))
        S.quad(P(u0, 0), P(u1, 0), P(u1, CH), P(u0, CH), "stone", R.uniform(0.93, 1.04), sub=1.7)
    p = [(ax + nx * 2.6, 0, az + nz * 2.6), (bx + nx * 2.6, 0, bz + nz * 2.6), (bx, CH, bz), (ax, CH, az)]
    C.quad(*p, "collision")
GX0, GX1, GZ = 15.0, 25.0, 178.0  # gate passage (a stepped ramp cut into the terrace)
retaining(x0, z0, GX0, z0, 0, -1) if False else retaining(GX0, z0, x0, z0, 0, -1)
retaining(x1, z0, GX1, z0, 0, -1)
retaining(x0, z0, x0, z1, -1, 0)
retaining(x0, z1, x1, z1, 0, 1)
retaining(x1, z1, x1, z0, 1, 0)
ground_with_holes(CAS, [(GX0, z0, GX1, GZ)], lambda a, b, c, d: (G.quad((a, CH, d), (c, CH, d), (c, CH, b), (a, CH, b), "earth", sub=6), C.quad((a, CH, d), (c, CH, d), (c, CH, b), (a, CH, b), "collision")))
for X, flip in ((GX0, False), (GX1, True)):
    p = [(X, 0, z0), (X, 0, GZ), (X, CH, GZ), (X, CH, z0)]
    S.quad(*(p[::-1] if flip else p), "stone", sub=1.6)
    C.quad(*p, "collision")
n = 27
for i in range(n):
    y = CH * (i + 1) / n
    a, b = z0 - 2 + (GZ - z0 + 2) * i / n, z0 - 2 + (GZ - z0 + 2) * (i + 1) / n
    S.bbox(GX0, y - 0.9, a, GX1, y, b, "stone", tint=0.96 + 0.06 * (i % 2), sub=2.2, skip="y")
    C.bbox(GX0, -0.5, a, GX1, y, b, "collision")
# gate chambers and polished-stone pillar members (documented at Dholavira; arrangement simplified)
for x in (GX0 - 4, GX1 + 4):
    wall(S, C, x, z0 + 4, x, z0 + 20, 2.6, 1.4, CH, "stone", worn=0.6)
for x in (GX0 + 1.2, GX1 - 1.2):
    for z in (z0 + 22, z0 + 26):
        S.lathe([(0.75, 0), (0.75, 0.3), (0.5, 0.42), (0.46, 1.3), (0.56, 1.55), (0, 1.56)], x, CH + (-0.3 if z < GZ else 0), z, "polished_stone", 24)
        C.box(x, CH + 0.6, z, 1.0, 1.4, 1.0, "collision")
wall(S, C, x0 + 1, z0 + 1, GX0 - 1, z0 + 1, 1.5, 1.8, CH, "stone", worn=0.7)
wall(S, C, GX1 + 1, z0 + 1, x1 - 1, z0 + 1, 1.4, 1.8, CH, "stone", worn=0.7)
wall(S, C, x0 + 1, z0 + 1, x0 + 1, z1 - 1, 1.5, 1.8, CH, "stone", worn=0.7)
wall(S, C, x1 - 1, z0 + 1, x1 - 1, z1 - 1, 1.5, 1.8, CH, "stone", worn=0.7)
wall(S, C, x0 + 1, z1 - 1, x1 - 1, z1 - 1, 1.6, 1.8, CH, "stone", worn=0.7)
# rooms and a stone-lined channel on the castle
for (a, b, c, d) in ((-34, 190, -14, 212), (-10, 198, 8, 216), (30, 188, 52, 206), (54, 196, 74, 222), (-30, 220, -4, 238), (20, 218, 48, 240)):
    wall(S, C, a, b, c, b, R.uniform(1.0, 1.9), 0.8, CH, "stone", worn=0.5, gaps=[((c - a) * 0.5, 1.6)])
    wall(S, C, a, d, c, d, R.uniform(1.0, 1.9), 0.8, CH, "stone", worn=0.5)
    wall(S, C, a, b, a, d, R.uniform(1.0, 1.9), 0.8, CH, "stone", worn=0.5)
    wall(S, C, c, b, c, d, R.uniform(1.0, 1.9), 0.8, CH, "stone", worn=0.5, gaps=[((d - b) * 0.4, 1.4)])
    wall(S, C, (a + c) / 2, b, (a + c) / 2, d, R.uniform(0.8, 1.4), 0.6, CH, "stone", worn=0.5, gaps=[((d - b) * 0.6, 1.4)])
# bailey, middle town and lower town blocks: straight streets, stone foundations
ring((-170, 150, -55, 245), 2.6, 2.6, {"n": [(60, 6)], "e": [(47, 6)], "s": [(30, 5)]}, worn=0.9)
ring((-150, -170, 150, 75), 3.4, 3.4, {"n": [(150, 8)], "s": [(150, 8), (60, 6)], "w": [(122, 8)], "e": [(122, 8)]}, batter=0.6, worn=1.1, seg=4)
def blocks(rect, bx, bz, street, hmin=0.7, hmax=1.9):
    X0, Z0, X1, Z1 = rect
    x = X0
    while x + bx <= X1:
        z = Z0
        while z + bz <= Z1:
            h = R.uniform(hmin, hmax)
            t = R.uniform(0.9, 1.05)
            wall(S, C, x, z, x + bx, z, h, 0.75, 0, "stone", t, 0.45, 2.6, gaps=[(bx * 0.3, 1.5)])
            wall(S, C, x, z + bz, x + bx, z + bz, h * R.uniform(0.7, 1.1), 0.75, 0, "stone", t, 0.45, 2.6)
            wall(S, C, x, z, x, z + bz, h * R.uniform(0.8, 1.1), 0.75, 0, "stone", t, 0.45, 2.6, gaps=[(bz * 0.6, 1.5)])
            wall(S, C, x + bx, z, x + bx, z + bz, h * R.uniform(0.7, 1.1), 0.75, 0, "stone", t, 0.45, 2.6)
            wall(S, C, x + bx * 0.55, z, x + bx * 0.55, z + bz, h * 0.7, 0.55, 0, "stone", t, 0.4, 2.6, gaps=[(bz * 0.35, 1.4)])
            wall(S, C, x, z + bz * 0.5, x + bx * 0.55, z + bz * 0.5, h * 0.7, 0.55, 0, "stone", t, 0.4, 2.6, gaps=[(bx * 0.2, 1.4)])
            z += bz + street
        x += bx + street
blocks((-138, -158, 140, 64), 26, 24, 6.5)
blocks((185, -275, 370, 280), 36, 34, 10, 0.5, 1.3)
blocks((-160, 162, -66, 238), 22, 20, 6)
# low benches around the open ground (documented stepped edges; simplified)
for i in range(3):
    S.bbox(-140, 0, 86 - i * 0.9, 143, 0.28 * (i + 1), 86.9 - i * 0.9, "stone", sub=5, skip="y")
    C.bbox(-140, 0, 86 - i * 0.9, 143, 0.28 * (i + 1), 86.9 - i * 0.9, "collision")
# the find spot of the ten large signs: plain wooden board outline (signs not reproduced)
S.box(GX0 - 5.5, CH + 0.25, z0 + 12, 1.0, 0.08, 3.0, "wood", tint=0.8, sub=1)
# thorn scrub and stones
V = Mesh("Vegetation", sub=9)
for _ in range(420):
    x, z = R.uniform(-600, 600), R.uniform(-500, 500)
    if -390 < x < 390 and -312 < z < 312 or any(abs(z - s) < 20 for s in ST.values()):
        continue
    for k in range(R.randint(5, 9)):
        a = R.uniform(0, 6.283)
        h, w = R.uniform(0.6, 2.2), R.uniform(0.2, 0.5)
        dx, dz = math.cos(a), math.sin(a)
        V.face([(x - dz * w, 0, z + dx * w), (x + dz * w, 0, z - dx * w), (x + dx + dz * w * 0.3, h, z + dz - dx * w * 0.3), (x + dx - dz * w * 0.3, h, z + dz + dx * w * 0.3)], "shrub", R.uniform(0.6, 1.0))
for _ in range(500):
    x, z = R.uniform(-600, 600), R.uniform(-500, 500)
    if any(a - 2 < x < c + 2 and b - 2 < z < d + 2 for (a, b, c, d) in holes) or (CAS[0] - 4 < x < CAS[2] + 4 and CAS[1] - 4 < z < CAS[3] + 4):
        continue
    S.box(x, 0.06, z, R.uniform(0.2, 0.8), R.uniform(0.12, 0.4), R.uniform(0.2, 0.6), "stone", rot=R.uniform(0, 3), tint=R.uniform(0.8, 1.05), sub=9)
s, g, v = S.build(), G.build(smooth=60), V.build(merge=0, tint_noise=0)
bake([s, g], distance=3.5, samples=16)
bake([v], distance=0.5, samples=4, floor=0.6)
C.build(merge=0)
export("dholavira", 16)

# =================================================================== Sanchi
reset()
R = random.Random(33)
S = Mesh("Static", sub=0.9)
G = Mesh("Ground", sub=4)
C = Mesh("Collision", sub=1e9)
RD, HD = 18.3, 16.46  # dome radius and height
RM, HM = 21.6, 4.3  # terrace (medhi) radius and height (approximate)
RV = 27.5  # ground railing radius (approximate)
TAU = 2 * math.pi


def gy(x, z):
    d = math.hypot(x, z)
    return 0.0 if d < 46 else -min(9.0, (d - 46) * 0.13) + 1.2 * hash3((x * 0.015, 1, z * 0.015)) * min(1, (d - 46) / 30)


N, step = 60, 6.0
for i in range(N):
    for j in range(N):
        a, b = -N * step / 2 + i * step, -N * step / 2 + j * step
        p = [(a, b + step), (a + step, b + step), (a + step, b), (a, b)]
        q = [(x, gy(x, z) - 0.02, z) for x, z in p]
        d = math.hypot(a, b)
        G.face(q, "grass" if d > 52 else "earth", 1.0 + 0.1 * hash3((a * 0.05, 1, b * 0.05)))
        C.face(q, "collision")


def ringfloor(r0, r1, y, m, n=72, mesh=S):
    for i in range(n):
        a, b = TAU * i / n, TAU * (i + 1) / n
        P = lambda r, t: (r * math.cos(t), y, -r * math.sin(t))
        mesh.quad(P(r0, a), P(r1, a), P(r1, b), P(r0, b), m, sub=1.6)


ringfloor(RM, RV + 9, 0.02, "paving")
ringfloor(RD - 0.5, RM, HM, "paving")
ringfloor(RD - 0.5, RM, HM, "collision", 48, C)
# terrace wall with mouldings
S.lathe([(RM + 0.25, 0), (RM + 0.25, 0.4), (RM, 0.5), (RM, HM - 0.5), (RM + 0.18, HM - 0.4), (RM + 0.18, HM)], 0, 0, 0, "sandstone", 96)
C.lathe([(RM, 0), (RM, HM)], 0, 0, 0, "collision", 64)
# dome: slightly flattened top; baked courses by fine lathe rings with per-block tint
rings = 26
prof = []
for i in range(rings + 1):
    t = (math.pi / 2) * i / rings
    r = RD * max(0.0, math.cos(t)) ** 0.92
    h = HM + (HD - 0.0) * math.sin(t) * 0.93 if i else HM
    prof.append((max(r, 0), min(h, HM + HD * 0.9)))
for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
    n = max(12, int(TAU * r0 / 1.5))
    for k in range(n):
        a, b = TAU * k / n, TAU * (k + 1) / n
        P = lambda r, t, h: (r * math.cos(t), h, -r * math.sin(t))
        S.face([P(r0, a, h0), P(r0, b, h0), P(r1, b, h1), P(r1, a, h1)], "sandstone", R.uniform(0.9, 1.06), [(a * r0, h0), (b * r0, h0), (b * r0, h1 + 0.2), (a * r0, h1 + 0.2)])
C.lathe([(RD, HM), (RD * 0.92, HM + 6), (RD * 0.6, HM + 12), (0, HM + HD * 0.9)], 0, 0, 0, "collision", 32)
TOP = HM + HD * 0.9


def rail(M, pts, h, post=0.42, bars=3, closed=False, y=0.0, gap=2.1, tint=1.0):
    """Stone railing (vedika): uprights, lens-like crossbars and a rounded coping, following a polyline of (x, z)."""
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, z1 - z0)
        a = math.atan2(-(z1 - z0), x1 - x0)
        M.box(x0, y + h * 0.43, z0, post, h * 0.86, post * 0.6, "sandstone", rot=a, tint=R.uniform(0.92, 1.04) * tint, sub=1.2)
        for k in range(bars):
            yy = y + h * (0.16 + 0.24 * k)
            M.box((x0 + x1) / 2, yy, (z0 + z1) / 2, L, h * 0.17, post * 0.3, "sandstone", rot=a, tint=R.uniform(0.92, 1.04) * tint, sub=2)
        M.box((x0 + x1) / 2, y + h * 0.93, (z0 + z1) / 2, L + 0.02, h * 0.16, post * 0.8, "sandstone", rot=a, tint=R.uniform(0.95, 1.05) * tint, sub=2)
        C.box((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2, L, h, post * 0.6, "collision", rot=a)


def arc(r, a0, a1, n):
    return [(r * math.cos(a0 + (a1 - a0) * i / n), -r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


GA = math.radians(6.6)  # half-opening of each gateway
for k in range(4):
    c = math.pi / 2 * k
    rail(S, arc(RV, c + GA, c + math.pi / 2 - GA, 22), 3.1, post=0.5)
    # staggered entrance: L-shaped railing projecting in front of each opening
    ca, sa = math.cos(c), math.sin(c)
    T = lambda u, v: (u * ca - v * sa, -(u * sa + v * ca))  # u outward, v tangential
    v = RV * math.sin(GA)
    rail(S, [T(RV * math.cos(GA), -v), T(RV + 2.2, -v), T(RV + 4.2, -v)], 3.1, post=0.5)
    rail(S, [T(RV + 4.2, -v), T(RV + 4.2, -v / 2), T(RV + 4.2, 0)], 3.1, post=0.5)
# double stair on the south side rising east and west to the terrace
SW = 1.9
for s in (-1, 1):
    n = 16
    run = 6.0
    for i in range(n):
        y = HM * (i + 1) / n
        x0 = s * (run - (run - 1.9) * i / n)
        x1 = s * (run - (run - 1.9) * (i + 1) / n)
        for M, m, sk in ((S, "sandstone", "y"), (C, "collision", "")):
            M.bbox(min(x0, x1), 0 if M is S else -0.3, RM + 0.2, max(x0, x1), y, RM + 0.2 + SW, m, sub=1.2, skip=sk)
    for a, b, yy in ((6.0, 4.0, 1.5), (4.0, 2.0, 2.5), (2.0, 0.0, 3.5)):
        rail(S, [(s * a, RM + 0.25 + SW), (s * b, RM + 0.25 + SW)], 0.95, 0.26, 2, y=yy)
S.bbox(-1.9, 0, RM - 2.2, 1.9, HM, RM + 0.2 + SW, "sandstone", sub=1.2, skip="y")
C.bbox(-1.9, 0, RM - 2.2, 1.9, HM, RM + 0.2 + SW, "collision")
# terrace railing, open at the head of the stair
rail(S, arc(RM - 0.25, -math.pi / 2 + 0.11, TAU - math.pi / 2 - 0.11, 92), 1.15, 0.26, 2, y=HM)
# harmika and triple umbrella on the summit
for p0, p1 in (((-2.6, -2.6), (2.6, -2.6)), ((2.6, -2.6), (2.6, 2.6)), ((2.6, 2.6), (-2.6, 2.6)), ((-2.6, 2.6), (-2.6, -2.6))):
    pts = [(p0[0] + (p1[0] - p0[0]) * i / 4, p0[1] + (p1[1] - p0[1]) * i / 4) for i in range(5)]
    rail(S, pts, 1.7, 0.34, 2, y=TOP - 0.25)
S.bbox(-1.3, TOP - 0.4, -1.3, 1.3, TOP + 0.5, 1.3, "sandstone")
S.cyl(0, TOP + 0.4, 0, 0.17, 3.9, "sandstone", 16)
for r, y in ((1.35, 1.9), (1.05, 2.9), (0.75, 3.8)):
    S.lathe([(0.17, 0.0), (r, -0.12), (r, 0.0), (r * 0.6, 0.2), (0.17, 0.26)], 0, TOP + y, 0, "sandstone", 32)
done_torana = []


def torana(angle, name):
    """Gateway: two square pillars, capitals, three slightly arched architraves with scrolled ends (no figure carving)."""
    M = Mesh(name, sub=0.5)
    H = 10.0
    hw = 1.95
    for s in (-1, 1):
        M.box(s * hw, 2.15, 0, 0.72, 4.3, 0.72, "sandstone", tint=1.0)
        for y in (1.1, 2.2, 3.3):  # plain framed panels (narrative reliefs deliberately not reproduced)
            M.box(s * hw, y, 0, 0.78, 0.1, 0.78, "sandstone", tint=1.06)
        M.box(s * hw, 4.45, 0, 0.95, 0.3, 0.95, "sandstone", tint=1.04)
        M.lathe([(0.34, 0), (0.5, 0.35), (0.36, 0.7), (0.52, 0.85), (0.52, 0.95), (0, 0.96)], s * hw, 4.6, 0, "sandstone", 20)
        for y0, y1 in ((6.15, 6.95), (7.7, 8.45)):
            M.box(s * hw, (y0 + y1) / 2, 0, 0.6, y1 - y0, 0.6, "sandstone", tint=0.97)
            for k in (-0.62, 0.0, 0.62):
                M.box(k * hw, (y0 + y1) / 2, 0, 0.2, y1 - y0, 0.28, "sandstone", tint=0.95)
        C2.append((s * hw, angle))
    for y, half, th in ((5.75, 3.45, 0.62), (7.3, 3.3, 0.58), (8.75, 3.1, 0.55)):
        n = 14
        for i in range(n):
            u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
            b = lambda u: y + 0.16 * (1 - u * u)
            M.quad((u0 * half, b(u0) - th / 2, 0.29), (u1 * half, b(u1) - th / 2, 0.29), (u1 * half, b(u1) + th / 2, 0.29), (u0 * half, b(u0) + th / 2, 0.29), "sandstone")
            M.quad((u1 * half, b(u1) - th / 2, -0.29), (u0 * half, b(u0) - th / 2, -0.29), (u0 * half, b(u0) + th / 2, -0.29), (u1 * half, b(u1) + th / 2, -0.29), "sandstone")
            M.quad((u0 * half, b(u0) + th / 2, 0.29), (u1 * half, b(u1) + th / 2, 0.29), (u1 * half, b(u1) + th / 2, -0.29), (u0 * half, b(u0) + th / 2, -0.29), "sandstone", 1.04)
            M.quad((u0 * half, b(u0) - th / 2, -0.29), (u1 * half, b(u1) - th / 2, -0.29), (u1 * half, b(u1) - th / 2, 0.29), (u0 * half, b(u0) - th / 2, 0.29), "sandstone", 0.9)
            for e in (-th / 2 + 0.05, th / 2 - 0.05):
                M.quad((u0 * half, b(u0) + e - 0.04, 0.33), (u1 * half, b(u1) + e - 0.04, 0.33), (u1 * half, b(u1) + e + 0.04, 0.33), (u0 * half, b(u0) + e + 0.04, 0.33), "sandstone", 1.08)
        for s in (-1, 1):  # spiral ends
            for zz in (0.3, -0.3):
                pts = [(s * (half - 0.02 + 0.26 * (1 - t / 22) * math.cos(t * 0.6)), y + 0.26 * (1 - t / 22) * math.sin(t * 0.6), zz) for t in range(20)]
                M.tube(pts, 0.045, "sandstone", 6, 1.05)
            M.lathe([(0, -0.0), (0.33, 0.0), (0.33, 0.6), (0, 0.6)], 0, 0, 0, "sandstone", 4) if False else None
            M.box(s * (half + 0.02), y, 0, 0.36, th * 0.85, 0.56, "sandstone", sub=0.5)
    # symbols on top: wheel on a lotus base (simplified) and flanking triratna outlines
    M.lathe([(0.42, 0), (0.5, 0.12), (0.3, 0.3), (0, 0.32)], 0, 9.1, 0, "sandstone", 20)
    M.tube([(0.5 * math.cos(t * TAU / 24), 9.9 + 0.5 * math.sin(t * TAU / 24), 0) for t in range(25)], 0.07, "sandstone", 8)
    for k in range(8):
        a = k * TAU / 8
        M.tube([(0, 9.9, 0), (0.46 * math.cos(a), 9.9 + 0.46 * math.sin(a), 0)], 0.025, "sandstone", 5)
    for s in (-1, 1):
        M.tube([(s * 1.95 + 0.34 * math.sin(t), 9.45 + 0.55 * (1 - math.cos(t)) * 0.6, 0) for t in [k * 0.25 - 2.2 for k in range(18)]], 0.06, "sandstone", 6)
        M.box(s * 1.95, 9.2, 0, 0.3, 0.4, 0.3, "sandstone")
    ca, sa = math.cos(angle), math.sin(angle)
    r = RV + 3.0
    cx, cz = r * ca, -r * sa
    tx, tz = -sa, -ca
    base = M.v
    M.v = [(cx + p[0] * tx + p[2] * ca, p[1], cz + p[0] * tz - p[2] * sa) for p in base]
    for s in (-1, 1):
        C.box(cx + s * hw * tx, 2.2, cz + s * hw * tz, 0.8, 4.4, 0.8, "collision", rot=angle)
    return M


C2 = []
tor = [torana(a, n) for a, n in ((-math.pi / 2, "Torana_south"), (math.pi / 2, "Torana_north"), (0, "Torana_east"), (math.pi, "Torana_west"))]
# Ashokan pillar stump beside the south gateway, with broken shaft lying nearby
S.lathe([(0.75, 0), (0.75, 0.35), (0.52, 0.42), (0.48, 2.6), (0.4, 2.85), (0.2, 2.9), (0, 2.8)], 9, 0, 31, "polished_stone", 28)
C.box(9, 1.4, 31, 1.2, 2.8, 1.2, "collision")
S.tube([(12, 0.45, 33), (17.5, 0.42, 34.5)], 0.43, "polished_stone", 20)
S.tube([(18.2, 0.4, 35.5), (21, 0.4, 37.5)], 0.41, "polished_stone", 20)
C.box(14.8, 0.4, 33.7, 6, 0.8, 1.0, "collision", rot=-0.27)
# small stupa remains and a ruined monastery court on the hilltop (simplified)
for x, z, r in ((-36, 22, 3.2), (-40, 6, 2.2), (38, -18, 2.6), (34, 24, 1.8)):
    S.lathe([(r * 1.2, 0), (r * 1.2, 0.6), (r, 0.7), (r * 0.94, r * 0.5), (r * 0.6, r * 0.85), (0, r)], x, gy(x, z), z, "sandstone", 36, R.uniform(0.9, 1.0))
    C.lathe([(r * 1.2, 0), (r, 0.7), (r * 0.6, r * 0.85), (0, r)], x, gy(x, z), z, "collision", 12)
for (a, b, c, d) in ((-62, -40, -38, -18),):
    wall(S, C, a, b, c, b, 1.4, 0.9, gy(-50, -30), "sandstone", worn=0.5)
    wall(S, C, a, d, c, d, 1.1, 0.9, gy(-50, -30), "sandstone", worn=0.5, gaps=[(12, 2)])
    wall(S, C, a, b, a, d, 1.3, 0.9, gy(-50, -30), "sandstone", worn=0.5)
    wall(S, C, c, b, c, d, 1.2, 0.9, gy(-50, -30), "sandstone", worn=0.5)
# trees and shrubs around the hilltop (illustrative)
V = Mesh("Vegetation", sub=9)
for _ in range(70):
    a, r = R.uniform(0, TAU), R.uniform(58, 165)
    x, z = r * math.cos(a), r * math.sin(a)
    y = gy(x, z) - 0.1
    if abs(x) < 7 and z > 0:
        continue
    h = R.uniform(2.5, 5.5)
    V.tube([(x, y, z), (x + R.uniform(-0.3, 0.3), y + h * 0.55, z + R.uniform(-0.3, 0.3)), (x + R.uniform(-0.6, 0.6), y + h, z + R.uniform(-0.6, 0.6))], 0.16, "bark", 6)
    for k in range(60):
        u, v_ = R.uniform(0, TAU), math.acos(R.uniform(-0.5, 1))
        q = (x + 1.7 * math.sin(v_) * math.cos(u), y + h + 1.0 * math.cos(v_), z + 1.7 * math.sin(v_) * math.sin(u))
        s1, s2 = R.uniform(0, TAU), R.uniform(0.35, 0.7)
        dx, dz = math.cos(s1) * s2, math.sin(s1) * s2
        V.face([(q[0] - dx, q[1] - 0.2, q[2] - dz), (q[0] + dz * 0.6, q[1] + R.uniform(-0.2, 0.2), q[2] - dx * 0.6), (q[0] + dx, q[1] + 0.25, q[2] + dz), (q[0] - dz * 0.6, q[1] + R.uniform(-0.1, 0.3), q[2] + dx * 0.6)], "leaf", R.uniform(0.6, 1.1))
    C.box(x, y + 1, z, 0.4, 2, 0.4, "collision")
s, g, v = S.build(smooth=38), G.build(smooth=60), V.build(merge=0, tint_noise=0)
t = [m.build(smooth=38) for m in tor]
bake([s, g, *t], distance=2.5, samples=20)
bake([v], distance=0.6, samples=6, floor=0.5)
C.build(merge=0)
print("TOP", TOP)
export("sanchi", 15)
