"""Mohenjo-daro street-level environment (RECONSTRUCTION). Run: <venv>/python tools/blender/build_mohenjo_daro.py

Evidence used (see DATA_SOURCES.md): straight main street with lanes at near right angles, baked 1:2:4 bricks, covered
drains along streets, courtyard houses entered from the lanes, brick-lined wells, the Great Bath (about 12 x 7 x 2.4 m,
stairs at both ends, bitumen-sealed), the block podium once called the 'Granary' on a raised western mound.
Inferred and labelled in the app: wall heights, the number and position of houses, colonnade height, doors, colours.
The distance between the lower town and the citadel mound is shortened. No people, markets or rituals are shown.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

from sk import Mesh, bake, empty, export, hash3, reset, set_origin

reset()
S = Mesh("Static", sub=1.1)
G = Mesh("Ground", sub=2.2)
C = Mesh("Collision", sub=1e9)
R = random.Random(42)


def rough(p):
    k = 0.035
    return (p[0] + k * hash3(p), p[1] + (0.03 * hash3((p[2], p[0], p[1])) if p[1] > 0.3 else 0), p[2] + k * hash3((p[1], p[2], p[0])))


S.warp = rough


def wall(x0, z0, x1, z1, h, t=0.55, y=0.0, doors=(), tint=1.0, worn=0.35):
    """Axis-aligned wall run with an eroded top. doors: list of (centre distance along, width, lintel height)."""
    L = math.hypot(x1 - x0, z1 - z0)
    along_x = abs(x1 - x0) > abs(z1 - z0)
    cuts = sorted((d - w / 2, d + w / 2, lh) for d, w, lh in doors)
    spans, a = [], 0.0
    for d0, d1, lh in cuts:
        spans.append((a, d0, None))
        spans.append((d0, d1, lh))
        a = d1
    spans.append((a, L, None))
    sx = (x1 - x0) / L
    sz = (z1 - z0) / L
    for d0, d1, lh in spans:
        if d1 - d0 < 0.02:
            continue
        # collision: one box per span
        mx, mz = x0 + sx * (d0 + d1) / 2, z0 + sz * (d0 + d1) / 2
        w = d1 - d0
        dims = (w, t) if along_x else (t, w)
        if lh is None:
            C.box(mx, y + h / 2, mz, dims[0], h, dims[1], "collision")
            n = max(1, int(w / 1.1))
            for i in range(n):
                e0, e1 = d0 + w * i / n, d0 + w * (i + 1) / n
                top = lambda d: y + h - worn * max(0, 0.5 + hash3((x0 + sx * d, 5.0, z0 + sz * d), 0.35)) * 1.2
                px = lambda d, o: (x0 + sx * d + (o if not along_x else 0), z0 + sz * d + (o if along_x else 0))
                a0, a1 = px(e0, -t / 2), px(e1, -t / 2)
                b0, b1 = px(e0, t / 2), px(e1, t / 2)
                y0, y1 = top(e0), top(e1)
                flip = (sx + sz) < 0
                def q(p, r, s, u):
                    S.quad(*( (p, r, s, u) if not (flip ^ (not along_x)) else (u, s, r, p) ), "brick", tint)
                q((b0[0], y, b0[1]), (b1[0], y, b1[1]), (b1[0], y1, b1[1]), (b0[0], y0, b0[1]))
                q((a1[0], y, a1[1]), (a0[0], y, a0[1]), (a0[0], y0, a0[1]), (a1[0], y1, a1[1]))
                q((b0[0], y0, b0[1]), (b1[0], y1, b1[1]), (a1[0], y1, a1[1]), (a0[0], y0, a0[1]))
                if i == 0:
                    q((a0[0], y, a0[1]), (b0[0], y, b0[1]), (b0[0], y0, b0[1]), (a0[0], y0, a0[1]))
                if i == n - 1:
                    q((b1[0], y, b1[1]), (a1[0], y, a1[1]), (a1[0], y1, a1[1]), (b1[0], y1, b1[1]))
        else:
            # wooden lintel (inferred) with brick above
            S.box(mx, y + lh + 0.09, mz, dims[0] + (0.3 if along_x else 0.02), 0.18, dims[1] + (0.02 if along_x else 0.3), "wood", tint=0.75)
            S.box(mx, y + (lh + 0.18 + h - 0.12) / 2, mz, dims[0], max(0.05, h - 0.12 - lh - 0.18), dims[1], "brick", tint=tint)
            C.box(mx, y + (lh + h) / 2, mz, dims[0], h - lh, dims[1], "collision")
            S.box(mx, y + 0.03, mz, dims[0], 0.06, dims[1], "brick", tint=0.85)


def well(x, z, r=0.75):
    prof = [(r + 0.32, 0), (r + 0.32, 0.62), (r + 0.25, 0.7), (r, 0.68), (r, -3.2)]
    S.lathe(prof, x, 0, z, "brick", seg=28, tint=0.95)
    S.lathe([(r, -3.15), (0, -3.15)], x, 0, z, "water_dark", seg=20)
    C.box(x, 0.4, z, 2 * r + 0.5, 0.9, 2 * r + 0.5, "collision")


def mud_floor(x0, z0, x1, z1, y=0.03, m="pave", tint=1.0):
    G.quad((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), m, tint, sub=1.2)


def jar(x, z, y=0.0, s=1.0, tint=1.0):
    prof = [(0, 0), (0.16, 0.01), (0.3, 0.22), (0.34, 0.42), (0.26, 0.62), (0.15, 0.72), (0.14, 0.78), (0.2, 0.84), (0.16, 0.83), (0.11, 0.74)]
    S.lathe([(r * s, h * s) for r, h in prof], x, y, z, "terracotta", seg=20, tint=tint)
    C.box(x, y + 0.35 * s, z, 0.5 * s, 0.75 * s, 0.5 * s, "collision")


def house(x0, z0, x1, z1, side, h=3.4, has_well=False, detail=False, tint=1.0):
    """Courtyard house: outer walls, a door on `side` (w/e/n/s), rooms around an open court (plan inferred)."""
    W, D = x1 - x0, z1 - z0
    door = (1.15, 2.05)
    dn = [(W * 0.55, *door)] if side == "n" else []
    ds = [(W * 0.55, *door)] if side == "s" else []
    dw = [(D * 0.55, *door)] if side == "w" else []
    de = [(D * 0.55, *door)] if side == "e" else []
    wall(x0, z0, x1, z0, h, doors=dn, tint=tint)
    wall(x0, z1, x1, z1, h - 0.15, doors=ds, tint=tint * 0.98)
    wall(x0, z0, x0, z1, h + 0.1, doors=dw, tint=tint * 1.02)
    wall(x1, z0, x1, z1, h - 0.05, doors=de, tint=tint)
    mud_floor(x0, z0, x1, z1, 0.025)
    # rooms along the side opposite the door, leaving an open courtyard
    ih = h - 0.45
    if side in "we":
        rx = x0 + W * (0.62 if side == "w" else 0.38)
        wall(rx, z0, rx, z1, ih, 0.42, doors=[(D * 0.25, 1.0, 1.95), (D * 0.75, 1.0, 1.95)], tint=tint * 0.96)
        a, b = (rx, x1) if side == "w" else (x0, rx)
        wall(a, z0 + D * 0.5, b, z0 + D * 0.5, ih, 0.42, tint=tint * 0.94)
        c0, c1 = (x0, rx) if side == "w" else (rx, x1)
        wall(c0, z0 + D * 0.3, c0 + (c1 - c0) * 0.55, z0 + D * 0.3, ih, 0.42, tint=tint * 0.97)
        court = ((c0 + c1) / 2, z0 + D * 0.68)
    else:
        rz = z0 + D * (0.62 if side == "n" else 0.38)
        wall(x0, rz, x1, rz, ih, 0.42, doors=[(W * 0.25, 1.0, 1.95), (W * 0.75, 1.0, 1.95)], tint=tint * 0.96)
        a, b = (rz, z1) if side == "n" else (z0, rz)
        wall(x0 + W * 0.5, a, x0 + W * 0.5, b, ih, 0.42, tint=tint * 0.94)
        court = (x0 + W * 0.35, (z0 + rz) / 2 if side == "n" else (rz + z1) / 2)
    if has_well:
        well(court[0] - 0.2, court[1])
    if detail:
        # bathing platform with a channel to the street drain (documented feature; details inferred)
        S.box(court[0] - 2.2, 0.07, court[1] - 1.6, 1.7, 0.14, 1.5, "brick", tint=1.05, sub=0.5)
        S.box(court[0] - 3.3, 0.04, court[1] - 1.6, 0.6, 0.06, 0.3, "brick_dark", sub=0.4)
        for i in range(4):
            jar(x1 - 0.8 - (i % 2) * 0.65, z0 + 0.9 + (i // 2) * 0.7, 0.02, R.uniform(0.7, 1.05), R.uniform(0.85, 1.05))
        S.box(court[0] + 1.9, 0.2, court[1] + 0.9, 1.6, 0.4, 0.5, "brick", tint=0.9)
        C.box(court[0] + 1.9, 0.2, court[1] + 0.9, 1.6, 0.4, 0.5, "collision")
    return court


# ------------------------------------------------------------------ lower town (east). Main street runs north-south at x=0.
# Main street 9 m wide (x -4.5..4.5), z from -62 to 58. Lanes run east-west.
blocks_e = [(-60, -44), (-41.6, -24), (-21.4, -4), (4, 20), (22.4, 38), (40.4, 56)]
COURT = None
for i, (a, b) in enumerate(blocks_e):
    d = b - a
    t = R.uniform(0.92, 1.05)
    if i == 2:
        COURT = house(5.2, a, 18.5, b, "w", 3.5, has_well=True, detail=True, tint=t)
    else:
        house(5.2, a, 18.0, b, "w" if i % 2 else "n" if i in (4,) else "w", R.uniform(3.0, 4.2), has_well=i in (0, 4), tint=t)
    house(20.6, a + R.uniform(0, 0.4), 33.5, b, "w", R.uniform(2.9, 3.9), has_well=i == 3, tint=R.uniform(0.9, 1.04))
    # west side of the street
    house(-18.5, a, -5.2, b, "e", R.uniform(3.0, 4.2), has_well=i in (1, 5), tint=R.uniform(0.9, 1.05))
    if i not in (2, 3):
        house(-33.5, a + 0.3, -20.8, b, "e", R.uniform(2.8, 3.8), tint=R.uniform(0.9, 1.04))

# public well beside the lane at z ~ 0 (open plot between blocks)
well(8.2, 0.1, 0.9)
S.box(8.2, 0.035, 0.1, 4.6, 0.07, 4.2, "brick", tint=0.9, sub=0.6)

# ------------------------------------------------------------------ street drains (covered, with removable covers)
def drain(x, z0, z1, open_at=()):
    """North-south drain along the street: brick-lined channel under slabs; `open_at` z-ranges have no static slab."""
    S.quad((x - 0.3, -0.55, z1), (x + 0.3, -0.55, z1), (x + 0.3, -0.55, z0), (x - 0.3, -0.55, z0), "brick_dark", sub=1.2)
    S.quad((x - 0.3, -0.55, z0), (x - 0.3, 0.04, z0), (x - 0.3, 0.04, z1), (x - 0.3, -0.55, z1), "brick", 0.8, sub=0.9)
    S.quad((x + 0.3, -0.55, z1), (x + 0.3, 0.04, z1), (x + 0.3, 0.04, z0), (x + 0.3, -0.55, z0), "brick", 0.8, sub=0.9)
    for s in (-1, 1):
        S.bbox(x + s * 0.3 - (0.28 if s < 0 else 0), -0.1, z0, x + s * 0.3 + (0.28 if s > 0 else 0), 0.05, z1, "brick", sub=1.0, skip="y")
    z = z0
    while z < z1 - 0.1:
        w = min(R.uniform(0.55, 0.8), z1 - z)
        if not any(a <= z + w / 2 <= b for a, b in open_at):
            S.box(x, 0.07 + R.uniform(-0.008, 0.012), z + w / 2, 1.02, 0.13, w - 0.03, "stone_slab", tint=R.uniform(0.85, 1.08), sub=0.6)
        z += w


OPEN = (6.6, 9.4)
drain(-3.4, -60, 56, [OPEN])
drain(3.4, -60, 56, [(-99, -99)])
C.bbox(-4.6, -0.2, -60, -2.4, 0.1, OPEN[0], "collision")
C.bbox(-4.6, -0.2, OPEN[1], -2.4, 0.1, 56, "collision")
C.bbox(2.4, -0.2, -60, 4.6, 0.1, 56, "collision")
C.bbox(-4.6, -0.2, OPEN[0], -2.4, 0.1, OPEN[1], "collision")  # the covers are walkable; lifting them is visual only
covers = []
for i in range(4):
    m = Mesh(f"DrainCover_{i+1:02d}", sub=0.4)
    z = OPEN[0] + 0.36 + i * 0.69
    m.box(-3.4, 0.085, z, 1.04, 0.14, 0.66, "stone_slab", tint=R.uniform(0.9, 1.06))
    covers.append((m, (-3.4, 0.085, z)))
# side channel from the well plot joining the main drain (documented: house drains joined street drains)
S.bbox(3.9, 0.0, -0.15, 6.0, 0.06, 0.15, "brick_dark", sub=0.6)

# ------------------------------------------------------------------ ground (flat alluvial plain with soft relief away from streets)
def ground_y(x, z):
    d = max(abs(x) - 60, abs(z) - 75, 0)
    return 0.0 if d <= 0 else 0.9 * hash3((x * 0.02, 0, z * 0.02)) * min(1, d / 40)


N = 46
for i in range(N):
    for j in range(N):
        x0, x1 = -230 + i * 10, -220 + i * 10
        z0, z1 = -230 + j * 10, -220 + j * 10
        if -10 <= x0 < 10 and -60 <= z0 < 60:
            continue  # rebuilt below with slots, so the drain channels are really open
        pts = [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]
        G.face([(x, ground_y(x, z) - 0.02, z) for x, z in pts], "earth", 1.0 + 0.1 * hash3((x0 * 0.05, 1, z0 * 0.05)))
for x0, x1 in ((-10, -3.7), (-3.1, 3.1), (3.7, 10)):
    G.quad((x0, -0.02, 60), (x1, -0.02, 60), (x1, -0.02, -60), (x0, -0.02, -60), "earth", sub=3)
# trodden street surface
G.quad((-4.9, 0.012, 60), (-3.95, 0.012, 60), (-3.95, 0.012, -64), (-4.9, 0.012, -64), "earth_street", 0.95, sub=1.6)
G.quad((-2.85, 0.014, 60), (2.85, 0.014, 60), (2.85, 0.014, -64), (-2.85, 0.014, -64), "earth_street", 1.05, sub=1.4)
G.quad((3.95, 0.012, 60), (4.9, 0.012, 60), (4.9, 0.012, -64), (3.95, 0.012, -64), "earth_street", 0.95, sub=1.6)
for k in range(len(blocks_e) - 1):
    a, b = blocks_e[k][1], blocks_e[k + 1][0]
    G.quad((-36, 0.01, b), (-4.9, 0.01, b), (-4.9, 0.01, a), (-36, 0.01, a), "earth_street", 0.92, sub=1.5)
    G.quad((4.9, 0.01, b), (36, 0.01, b), (36, 0.01, a), (4.9, 0.01, a), "earth_street", 0.92, sub=1.5)
C.quad((-240, -0.02, 240), (240, -0.02, 240), (240, -0.02, -240), (-240, -0.02, -240), "collision")

# scattered fallen bricks and rubble along walls
for _ in range(420):
    x = R.choice([-1, 1]) * R.uniform(4.0, 5.0) if R.random() < 0.6 else R.uniform(-36, 36)
    z = R.uniform(-62, 58)
    if abs(x) < 3.9:
        continue
    S.box(x, 0.03, z, 0.28, 0.07, 0.14, "brick", rot=R.uniform(0, 6.28), tint=R.uniform(0.8, 1.1), sub=9)

# ------------------------------------------------------------------ citadel mound (west): x -118..-58, top at y=6
TOP = 6.0
mx0, mx1, mz0, mz1 = -122.0, -62.0, -44.0, 46.0
def mound_side(p0, p1, o0, o1):
    n = 22
    m = 5
    for i in range(n):
        for j in range(m):
            def P(u, v):
                bx, bz = o0[0] + (o1[0] - o0[0]) * u, o0[1] + (o1[1] - o0[1]) * u
                tx, tz = p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u
                k = 0.7 * hash3((bx * 0.12 + v * 2, v * 3, bz * 0.12)) * math.sin(math.pi * v)
                return (bx + (tx - bx) * v + k, TOP * v, bz + (tz - bz) * v + k)
            u0, u1, v0, v1 = i / n, (i + 1) / n, j / m, (j + 1) / m
            G.face([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], "earth" if j < 3 else "earth_street", 0.95 + 0.1 * hash3((u0 * 9, v0 * 5, 2)))
sk = 11.0
A, B, Cc, D = (mx0, mz1), (mx1, mz1), (mx1, mz0), (mx0, mz0)
a, b, c, d = (mx0 - sk, mz1 + sk), (mx1 + sk, mz1 + sk), (mx1 + sk, mz0 - sk), (mx0 - sk, mz0 - sk)
mound_side(A, B, a, b); mound_side(B, Cc, b, c); mound_side(Cc, D, c, d); mound_side(D, A, d, a)
for (p0, p1, o0, o1) in ((A, B, a, b), (B, Cc, b, c), (Cc, D, c, d), (D, A, d, a)):
    C.face([(o0[0], 0, o0[1]), (o1[0], 0, o1[1]), (p1[0], TOP, p1[1]), (p0[0], TOP, p0[1])], "collision")
BX, BZ = -96.0, -8.0  # Great Bath centre
TW, TL, TD = 7.0, 12.0, 2.4  # tank: 7 m east-west, 12 m north-south, 2.4 m deep (documented)
def top_quads(fn):
    hx, hz = TW / 2, TL / 2
    fn(mx0, BZ + hz, mx1, mz1); fn(mx0, mz0, mx1, BZ - hz); fn(mx0, BZ - hz, BX - hx, BZ + hz); fn(BX + hx, BZ - hz, mx1, BZ + hz)
top_quads(lambda x0, z0, x1, z1: G.quad((x0, TOP, z1), (x1, TOP, z1), (x1, TOP, z0), (x0, TOP, z0), "earth_street", 1.0, sub=3.0))
top_quads(lambda x0, z0, x1, z1: C.quad((x0, TOP, z1), (x1, TOP, z1), (x1, TOP, z0), (x0, TOP, z0), "collision"))
# processional stair/ramp up the east side (position inferred)
n = 24
for i in range(n):
    y = TOP * (i + 1) / n
    x = mx1 + sk + 1.5 - i * (sk + 2.2) / n
    S.box(x - (sk + 2.2) / n / 2 - 3, y - 0.6, 2, (sk + 2.2) / n + 6.0, 1.2, 6, "brick", tint=0.95 + 0.06 * (i % 2), sub=1.6, skip="yx")
    C.box(x - (sk + 2.2) / n / 2 - 3, y - 0.6, 2, (sk + 2.2) / n + 6.0, 1.2, 6, "collision")

# ------------------------------------------------------------------ Great Bath
hx, hz = TW / 2, TL / 2
P = TOP
S.quad((BX - hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ - hz), (BX - hx, P - TD, BZ - hz), "brick", 1.0, sub=0.8)
S.quad((BX - hx, P - TD, BZ - hz), (BX - hx, P - TD, BZ + hz), (BX - hx, P + 0.12, BZ + hz), (BX - hx, P + 0.12, BZ - hz), "brick", 1.0, sub=0.7)
S.quad((BX + hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ - hz), (BX + hx, P + 0.12, BZ - hz), (BX + hx, P + 0.12, BZ + hz), "brick", 1.0, sub=0.7)
S.quad((BX + hx, P - TD, BZ - hz), (BX - hx, P - TD, BZ - hz), (BX - hx, P + 0.12, BZ - hz), (BX + hx, P + 0.12, BZ - hz), "brick", 1.0, sub=0.7)
S.quad((BX - hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ + hz), (BX + hx, P + 0.12, BZ + hz), (BX - hx, P + 0.12, BZ + hz), "brick", 1.0, sub=0.7)
# bitumen line (documented waterproofing layer) and paved surround
for x0, z0, x1, z1 in ((-hx - 0.5, -hz - 0.5, hx + 0.5, -hz), (-hx - 0.5, hz, hx + 0.5, hz + 0.5), (-hx - 0.5, -hz, -hx, hz), (hx, -hz, hx + 0.5, hz)):
    S.bbox(BX + x0, P, BZ + z0, BX + x1, P + 0.13, BZ + z1, "brick", tint=1.08, sub=0.6, skip="y")
for x0, z0, x1, z1 in ((-hx - 0.62, -hz - 0.62, hx + 0.62, -hz - 0.5), (-hx - 0.62, hz + 0.5, hx + 0.62, hz + 0.62), (-hx - 0.62, -hz - 0.5, -hx - 0.5, hz + 0.5), (hx + 0.5, -hz - 0.5, hx + 0.62, hz + 0.5)):
    S.bbox(BX + x0, P, BZ + z0, BX + x1, P + 0.09, BZ + z1, "bitumen", sub=1.2, skip="y")
for x0, z0, x1, z1 in ((-11, -14, 11, -hz - 0.6), (-11, hz + 0.6, 11, 14), (-11, -hz - 0.6, -hx - 0.6, hz + 0.6), (hx + 0.6, -hz - 0.6, 11, hz + 0.6)):
    S.quad((BX + x0, P + 0.05, BZ + z1), (BX + x1, P + 0.05, BZ + z1), (BX + x1, P + 0.05, BZ + z0), (BX + x0, P + 0.05, BZ + z0), "brick", 1.0, sub=1.0)
# stairs at north and south ends
for s in (-1, 1):
    k = 8
    for i in range(k):
        y1 = P - TD + (TD * (k - i) / (k + 0.0)) - 0.02
        z0 = BZ + s * (hz - (i + 1) * 0.32)
        z1 = BZ + s * (hz - i * 0.32)
        S.bbox(BX - 1.25, P - TD, min(z0, z1), BX + 1.25, y1, max(z0, z1), "brick", tint=0.97, sub=0.6, skip="y")
        C.bbox(BX - 1.25, P - TD, min(z0, z1), BX + 1.25, y1, max(z0, z1), "collision")
    S.bbox(BX - hx, P - TD, BZ + s * (hz - 8 * 0.32 - 0.45) - 0.45, BX + hx, P - TD + 0.28, BZ + s * (hz - 8 * 0.32 - 0.45) + 0.45, "brick", tint=1.05, sub=0.8, skip="y")
    C.bbox(BX - hx, P - TD, BZ + s * (hz - 8 * 0.32 - 0.45) - 0.45, BX + hx, P - TD + 0.28, BZ + s * (hz - 8 * 0.32 - 0.45) + 0.45, "collision")
C.quad((BX - hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ + hz), (BX + hx, P - TD, BZ - hz), (BX - hx, P - TD, BZ - hz), "collision")
for x in (BX - hx, BX + hx):
    C.box(x, P - TD / 2 - 0.02, BZ, 0.1, TD, TL, "collision")
for z in (BZ - hz, BZ + hz):
    for x0, x1 in ((BX - hx, BX - 1.25), (BX + 1.25, BX + hx)):
        C.bbox(x0, P - TD, z - 0.05, x1, P, z + 0.05, "collision")
# colonnade piers (evidence for piers; height inferred) and perimeter rooms
for i in range(7):
    z = BZ - 8.4 + i * 2.8
    for x in (BX - 6.0, BX + 6.0):
        h = 2.5 if (i * 7 + int(x)) % 3 else 1.5
        S.box(x, P + h / 2, z, 0.95, h, 0.95, "brick", tint=R.uniform(0.93, 1.05), sub=0.6)
        C.box(x, P + h / 2, z, 0.95, h, 0.95, "collision")
for i in range(5):
    x = BX - 4.0 + i * 2.0
    if i == 2:
        continue
    for z in (BZ - 9.2, BZ + 9.2):
        h = 2.3 if (i + int(z)) % 2 else 1.4
        S.box(x, P + h / 2, z, 0.9, h, 0.9, "brick", tint=R.uniform(0.93, 1.05), sub=0.6)
        C.box(x, P + h / 2, z, 0.9, h, 0.9, "collision")
wall(BX - 11, BZ - 14, BX + 11, BZ - 14, 3.0, 0.9, y=P, doors=[(11, 2.4, 2.4)])
wall(BX - 11, BZ + 14, BX + 11, BZ + 14, 2.8, 0.9, y=P, doors=[(11, 2.4, 2.3)])
wall(BX - 11, BZ - 14, BX - 11, BZ + 14, 3.1, 0.9, y=P)
wall(BX + 11, BZ - 14, BX + 11, BZ + 14, 2.9, 0.9, y=P, doors=[(14, 2.6, 2.35), (24, 1.2, 2.0)])
# small rooms on the east side
for z in (BZ - 8, BZ - 3, BZ + 3, BZ + 8):
    wall(BX + 8.4, z, BX + 11, z, 2.3, 0.45, y=P)

# 'Granary' / Great Hall podium: brick blocks separated by passages (function debated)
gx, gz = -98, 26
for i in range(5):
    for j in range(3):
        x, z = gx - 13 + i * 6.4, gz - 7.6 + j * 6.6
        w, dd = 5.3, 5.4
        h = R.uniform(1.15, 1.6)
        S.box(x, P + h / 2, z, w, h, dd, "brick", tint=R.uniform(0.9, 1.04), sub=0.9, skip="y")
        C.box(x, P + h / 2, z, w, h, dd, "collision")
# stupa drum remains (later Kushan-period Buddhist stupa stands on the citadel: documented, later date)
S.lathe([(7.2, 0), (7.0, 1.4), (6.2, 1.9), (5.9, 4.0), (5.0, 5.4), (3.2, 6.0), (0, 6.1)], -84, P, -31, "mudbrick", seg=28, tint=0.95)
C.lathe([(7.0, 0), (6.0, 4.0), (3.0, 6.0), (0, 6.1)], -84, P, -31, "collision", seg=10)

# ------------------------------------------------------------------ artefact inspection shelter: a brick bench on the lane at z ~ -22.7..-23
for i, name in enumerate(("seal", "weights", "beads", "pottery")):
    x = -12.4 + i * 1.9
    S.box(x, 0.46, 2.4, 1.1, 0.92, 0.7, "brick", tint=0.98 + 0.02 * i, sub=0.5)
    C.box(x, 0.46, 2.4, 1.1, 0.92, 0.7, "collision")
    empty(f"Hotspot_{name}", (x, 1.05, 2.4))
for i in range(10):
    jar(R.uniform(-30, -22), R.uniform(-3, 3), 0, R.uniform(0.6, 1.1), R.uniform(0.8, 1.05))
# tamarisk-like dry shrubs (generic, illustrative)
V = Mesh("Vegetation", sub=9)
for _ in range(150):
    ang, r = R.uniform(0, 6.283), R.uniform(85, 210)
    x, z = math.cos(ang) * r, math.sin(ang) * r
    if -140 < x < -48 and -62 < z < 64 or (abs(x) < 40 and abs(z) < 66):
        continue
    for k in range(R.randint(6, 10)):
        a = R.uniform(0, 6.283)
        h, w = R.uniform(0.5, 1.5), R.uniform(0.15, 0.4)
        dx, dz = math.cos(a), math.sin(a)
        V.face([(x - dz * w, 0, z + dx * w), (x + dz * w, 0, z - dx * w), (x + dx * 0.7 + dz * w * 0.3, h, z + dz * 0.7 - dx * w * 0.3), (x + dx * 0.7 - dz * w * 0.3, h, z + dz * 0.7 + dx * w * 0.3)], "shrub", R.uniform(0.7, 1.1))

s, g = S.build(), G.build(smooth=60)
# The ground must stay open over both drains: otherwise lifting a cover shows only earth.
# (Blender is z-up: scene x, z, y become x, -z, y.)
for dx in (-3.4, 3.4):
    for dz in (-40, -10, 8, 30):
        assert not g.ray_cast((dx, -dz, 5.0), (0, 0, -1))[0], f"ground covers the drain at x={dx}, z={dz}"
v = V.build(merge=0, tint_noise=0.0)
cov = []
for m, p in covers:
    o = m.build()
    cov.append((o, p))
bake([s, g, *[o for o, _ in cov]], distance=2.2, samples=24)
bake([v], distance=0.5, samples=4, floor=0.6)
for o, p in cov:
    set_origin(o, p)
c = C.build(merge=0)
for n_, p in {"courtyard": COURT, "well": (8.2, 0.1), "bath": (BX, BZ)}.items():
    empty(f"Hotspot_{n_}", (p[0], 0, p[1]))
    print(n_, p)
export("mohenjo_daro", 15)
