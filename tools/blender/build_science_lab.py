"""Science laboratory: room, benches, station furniture and dressing. The electricity bench keeps the coordinates used by
frontend/src/features/circuit/layout.ts (bench top at y = 0.9, components around the origin, student side at +z).
Interactive parts are in build_lab_props.py.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

from labkit import bev
from sk import Mesh, bake, empty, export, reset

reset()
R = random.Random(11)
S = Mesh("Static", sub=0.7)
C = Mesh("Collision", sub=1e9)
X0, X1, Z0, Z1, H = -7.5, 7.5, -6.0, 6.5, 3.4


def solid(x0, y0, z0, x1, y1, z1):
    C.bbox(x0, y0, z0, x1, y1, z1, "collision")


# ------------------------------------------------------------------ shell
S.quad((X0, 0, Z1), (X1, 0, Z1), (X1, 0, Z0), (X0, 0, Z0), "floor", sub=0.6)
S.quad((X0, H, Z0), (X1, H, Z0), (X1, H, Z1), (X0, H, Z1), "ceiling", sub=0.8)
solid(X0 - 1, -1, Z0 - 1, X1 + 1, 0, Z1 + 1)
for b in ((X0 - 1, 0, Z0 - 1, X0, H, Z1 + 1), (X1, 0, Z0 - 1, X1 + 1, H, Z1 + 1), (X0, 0, Z0 - 1, X1, H, Z0), (X0, 0, Z1, X1, H, Z1 + 1)):
    solid(*b)
S.quad((X0, 0, Z0), (X1, 0, Z0), (X1, H, Z0), (X0, H, Z0), "plaster", sub=0.6)
S.quad((X0, 0, Z1), (X0, 0, Z0), (X0, H, Z0), (X0, H, Z1), "plaster", sub=0.6)
for a, b, y0, y1 in ((X0, -1.1, 0, H), (1.1, X1, 0, H), (-1.1, 1.1, 2.3, H)):
    S.quad((b, y0, Z1), (a, y0, Z1), (a, y1, Z1), (b, y1, Z1), "plaster", sub=0.6)
WIN = [(-4.9, -2.7), (-1.9, 0.3), (1.1, 3.3)]
S.quad((X1, 0, Z0), (X1, 0, Z1), (X1, 1.0, Z1), (X1, 1.0, Z0), "plaster", sub=0.6)
S.quad((X1, 2.7, Z0), (X1, 2.7, Z1), (X1, H, Z1), (X1, H, Z0), "plaster", sub=0.6)
edges = [Z0] + [v for w in WIN for v in w] + [Z1]
for a, b in zip(edges[0::2], edges[1::2]):
    S.quad((X1, 1.0, a), (X1, 1.0, b), (X1, 2.7, b), (X1, 2.7, a), "plaster", sub=0.6)
for a, b in WIN:
    bev(S, X1 - 0.12, 0.94, a - 0.05, X1 + 0.12, 1.0, b + 0.05, "white", 0.01)
    for z in (a, (a + b) / 2 - 0.03, b - 0.06):
        bev(S, X1 + 0.02, 1.0, z, X1 + 0.09, 2.7, z + 0.06, "alu", 0.005)
    for y in (1.0, 2.0, 2.64):
        bev(S, X1 + 0.02, y, a, X1 + 0.09, y + 0.06, b, "alu", 0.005)
    S.quad((X1 + 0.14, 1.0, a), (X1 + 0.14, 1.0, b), (X1 + 0.14, 2.7, b), (X1 + 0.14, 2.7, a), "sky_glass", sub=3)
for a in ((X0, 0, Z0, X1, 0.12, Z0 + 0.02), (X0, 0, Z0, X0 + 0.02, 0.12, Z1), (X1 - 0.02, 0, Z0, X1, 0.12, Z1), (X0, 0, Z1 - 0.02, -1.1, 0.12, Z1), (1.1, 0, Z1 - 0.02, X1, 0.12, Z1)):
    S.bbox(*a, "skirting")
for x in (-4.5, 0, 4.5):
    for z in (-3.8, 0, 3.8):
        bev(S, x - 0.32, H - 0.06, z - 1.1, x + 0.32, H, z + 1.1, "white", 0.01)
        S.quad((x - 0.28, H - 0.065, z - 1.06), (x + 0.28, H - 0.065, z - 1.06), (x + 0.28, H - 0.065, z + 1.06), (x - 0.28, H - 0.065, z + 1.06), "light_panel", sub=3)
S.tube([(X0 + 0.1, H - 0.2, Z0 + 0.12), (X1 - 0.1, H - 0.2, Z0 + 0.12)], 0.045, "pipe")
S.tube([(X0 + 0.12, H - 0.3, Z0 + 0.1), (X0 + 0.12, H - 0.3, Z1 - 0.1)], 0.03, "pipe")
for s in (-1, 1):
    x0, x1 = sorted((0.02 * s, 1.06 * s))
    bev(S, x0, 0.01, Z1 + 0.0, x1, 2.26, Z1 + 0.05, "door", 0.012)
    S.bbox(x0 + 0.3, 1.2, Z1 - 0.004, x1 - 0.3, 1.95, Z1, "sky_glass")
    S.tube([(s * 0.12, 0.95, Z1 - 0.06), (s * 0.12, 1.25, Z1 - 0.06)], 0.013, "metal")
for a in ((-1.16, 0, Z1 - 0.05, -1.06, 2.36, Z1 + 0.06), (1.06, 0, Z1 - 0.05, 1.16, 2.36, Z1 + 0.06), (-1.16, 2.26, Z1 - 0.05, 1.16, 2.36, Z1 + 0.06)):
    bev(S, *a, "white", 0.01)


# ------------------------------------------------------------------ furniture
def bench(cx, cz, w, d, top="worktop", backboard=False):
    h = 0.9
    bev(S, cx - w / 2, h - 0.05, cz - d / 2, cx + w / 2, h, cz + d / 2, top, 0.012, sub=0.3)
    n = max(1, int(w / 0.75))
    dpt = d * 0.42
    bev(S, cx - w / 2 + 0.05, 0.08, cz - d / 2 + 0.05, cx + w / 2 - 0.05, h - 0.06, cz - d / 2 + 0.05 + dpt, "cabinet", 0.008)
    fz = cz - d / 2 + 0.05 + dpt
    for i in range(n):
        a = cx - w / 2 + 0.07 + (w - 0.14) * i / n
        b = a + (w - 0.14) / n - 0.02
        bev(S, a, 0.12, fz, b, h - 0.26, fz + 0.02, "cabinet_door", 0.006)
        bev(S, a, h - 0.24, fz, b, h - 0.09, fz + 0.02, "cabinet_door", 0.006)
        S.tube([((a + b) / 2 - 0.06, h - 0.165, fz + 0.045), ((a + b) / 2 + 0.06, h - 0.165, fz + 0.045)], 0.007, "metal", 6)
        S.tube([(b - 0.06, 0.45, fz + 0.045), (b - 0.06, 0.6, fz + 0.045)], 0.007, "metal", 6)
    S.bbox(cx - w / 2 + 0.08, 0, cz - d / 2 + 0.1, cx + w / 2 - 0.08, 0.08, fz - 0.05, "skirting")
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = cx + sx * (w / 2 - 0.06), cz + sz * (d / 2 - 0.06)
            bev(S, x - 0.025, 0, z - 0.025, x + 0.025, h - 0.05, z + 0.025, "metal", 0.004)
    solid(cx - w / 2, 0, cz - d / 2, cx + w / 2, h, cz + d / 2)
    if backboard:
        z = cz - d / 2 + 0.08
        bev(S, cx - w / 2 + 0.1, h, z - 0.06, cx + w / 2 - 0.1, h + 0.16, z + 0.06, "cabinet", 0.008)
        for i in range(int(w / 0.8)):
            x = cx - w / 2 + 0.5 + i * 0.8
            bev(S, x - 0.06, h + 0.045, z + 0.06, x + 0.06, h + 0.125, z + 0.072, "white", 0.004)
            for k in (-0.02, 0.02):
                S.bbox(x + k - 0.006, h + 0.07, z + 0.072, x + k + 0.006, h + 0.1, z + 0.074, "black")


def stool(x, z):
    S.cyl(x, 0.6, z, 0.17, 0.035, "wood_dark", 20)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        S.tube([(x + 0.1 * math.cos(a), 0.6, z + 0.1 * math.sin(a)), (x + 0.2 * math.cos(a), 0, z + 0.2 * math.sin(a))], 0.012, "metal", 6)
    S.tube([(x + 0.165 * math.cos(t * math.pi / 8), 0.22, z + 0.165 * math.sin(t * math.pi / 8)) for t in range(17)], 0.008, "metal", 5)
    solid(x - 0.15, 0, z - 0.15, x + 0.15, 0.63, z + 0.15)


bench(0, 0, 2.5, 1.15)
S.quad((-0.9, 0.9012, 0.45), (0.9, 0.9012, 0.45), (0.9, 0.9012, -0.35), (-0.9, 0.9012, -0.35), "mat", sub=0.3)
bench(0, -4.1, 3.0, 1.0, backboard=True)  # circuit workshop bench
bench(4.6, 0.6, 2.4, 1.1)  # physics
bench(4.7, -4.1, 2.6, 1.0, backboard=True)  # biology
bench(-4.5, -4.1, 2.8, 1.0, top="worktop_dark", backboard=True)  # chemistry
for x, z in ((-1.75, 0.5), (1.75, 0.5), (-1.9, -3.6), (1.9, -3.7), (3.1, 1.4), (6.2, 1.3), (6.5, -3.2), (-6.3, -3.0), (-2.7, -3.0)):
    stool(x, z)


def flask(x, y, z, s=1.0, liquid=None):
    S.lathe([(0, 0.002), (0.055 * s, 0.0), (0.058 * s, 0.012), (0.02 * s, 0.12 * s), (0.018 * s, 0.175 * s), (0.024 * s, 0.18 * s)], x, y, z, "glass", 18)
    if liquid:
        S.lathe([(0, 0.006), (0.052 * s, 0.006), (0.04 * s, 0.055 * s), (0, 0.055 * s)], x, y, z, liquid, 16)


def beaker(x, y, z, s=1.0, liquid=None):
    S.lathe([(0, 0.002), (0.04 * s, 0), (0.042 * s, 0.11 * s), (0.046 * s, 0.115 * s)], x, y, z, "glass", 18)
    if liquid:
        S.lathe([(0, 0.006), (0.037 * s, 0.006), (0.037 * s, 0.06 * s), (0, 0.06 * s)], x, y, z, liquid, 16)


def bottle(x, y, z, m="bottle_amber"):
    S.lathe([(0, 0), (0.038, 0), (0.04, 0.12), (0.016, 0.16), (0.016, 0.19)], x, y, z, m, 16)
    S.cyl(x, y + 0.185, z, 0.019, 0.03, "black", 12)
    S.lathe([(0.0405, 0.03), (0.041, 0.095)], x, y, z, "label", 16)


# wall cabinets with glass doors (north wall)
for cx in (-5.6, -2.5, 2.5, 5.6):
    z0, z1 = Z0 + 0.01, Z0 + 0.36
    a, b = cx - 0.75, cx + 0.75
    for p in ((a, 1.55, z0, a + 0.03, 2.5, z1), (b - 0.03, 1.55, z0, b, 2.5, z1), (a, 1.55, z0, b, 1.58, z1), (a, 2.47, z0, b, 2.5, z1), (a, 2.02, z0, b, 2.04, z1 - 0.02), (a, 1.55, z0, b, 2.5, z0 + 0.015)):
        bev(S, *p, "cabinet", 0.004)
    for i in range(9):
        x = a + 0.12 + i * 0.158
        for y in (1.58, 2.04):
            k = R.random()
            if k < 0.3:
                flask(x, y, z0 + 0.18, R.uniform(0.9, 1.4), R.choice([None, "liquid_blue", "liquid_amber"]))
            elif k < 0.55:
                beaker(x, y, z0 + 0.18, R.uniform(0.9, 1.3), R.choice([None, None, "liquid_blue"]))
            elif k < 0.85:
                bottle(x, y, z0 + 0.18, R.choice(["bottle_amber", "bottle_white"]))
    for s in (0, 1):
        gx0 = a + 0.02 + s * 0.735
        S.quad((gx0, 1.57, z1), (gx0 + 0.72, 1.57, z1), (gx0 + 0.72, 2.48, z1), (gx0, 2.48, z1), "cab_glass", sub=2)
        S.tube([(cx + (-0.05 if s == 0 else 0.05), 1.75, z1 + 0.02), (cx + (-0.05 if s == 0 else 0.05), 1.95, z1 + 0.02)], 0.007, "metal", 6)

bev(S, -1.35, 1.3, Z0, 1.35, 2.55, Z0 + 0.03, "alu", 0.006)
S.face([(-1.3, 1.34, Z0 + 0.032), (1.3, 1.34, Z0 + 0.032), (1.3, 2.51, Z0 + 0.032), (-1.3, 2.51, Z0 + 0.032)], "whiteboard", 1.0, [(0, 0), (1, 0), (1, 1), (0, 1)])
bev(S, -1.2, 1.24, Z0 + 0.03, 1.2, 1.28, Z0 + 0.1, "alu", 0.004)
for i, z in enumerate((-3.3, -1.5)):
    S.face([(X0 + 0.012, 1.25, z + 0.7), (X0 + 0.012, 1.25, z - 0.7), (X0 + 0.012, 2.3, z - 0.7), (X0 + 0.012, 2.3, z + 0.7)], f"poster_{i + 1}", 1.0, [(0, 0), (1, 0), (1, 1), (0, 1)])
S.face([(3.6, 1.15, Z1 - 0.012), (2.2, 1.15, Z1 - 0.012), (2.2, 2.2, Z1 - 0.012), (3.6, 2.2, Z1 - 0.012)], "poster_3", 1.0, [(0, 0), (1, 0), (1, 1), (0, 1)])

# component shelf on the west wall (pickup area)
for y in (0.45, 0.95, 1.45, 1.95):
    bev(S, X0 + 0.02, y, 0.4, X0 + 0.5, y + 0.035, 3.6, "wood_shelf", 0.006, sub=0.3)
for z in (0.4, 1.98, 3.56):
    bev(S, X0 + 0.02, 0, z, X0 + 0.06, 2.2, z + 0.04, "metal_dark", 0.004)
    bev(S, X0 + 0.46, 0, z, X0 + 0.5, 2.2, z + 0.04, "metal_dark", 0.004)
solid(X0, 0, 0.35, X0 + 0.52, 0.94, 3.65)
solid(X0, 0.94, 0.35, X0 + 0.1, 2.2, 3.65)
for i in range(6):
    z = 0.75 + i * 0.5
    bev(S, X0 + 0.1, 0.485, z - 0.17, X0 + 0.44, 0.72, z + 0.17, ["crate_blue", "crate_red", "crate_yellow"][i % 3], 0.012)
for i in range(5):
    z = 0.8 + i * 0.6
    bev(S, X0 + 0.1, 1.985, z - 0.18, X0 + 0.42, 2.14, z + 0.18, "cardboard", 0.006, tint=R.uniform(0.85, 1.05))
for i in range(3):
    for k in range(5):
        S.tube([(X0 + 0.26 + 0.07 * math.cos(t * math.pi / 8), 1.5 + k * 0.012, 2.6 + i * 0.28 + 0.07 * math.sin(t * math.pi / 8)) for t in range(17)], 0.006, ["wire_red", "wire_black", "wire_yellow"][i], 5)
for z in (0.8, 1.3, 1.8):
    bev(S, X0 + 0.16, 1.485, z - 0.09, X0 + 0.34, 1.6, z + 0.09, "meter_body", 0.012)
    S.face([(X0 + 0.343, 1.52, z + 0.06), (X0 + 0.343, 1.52, z - 0.06), (X0 + 0.343, 1.585, z - 0.06), (X0 + 0.343, 1.585, z + 0.06)], "label", 1.0)

# fume hood (north-west corner)
bev(S, X0 + 0.02, 0, -5.9, X0 + 0.95, 0.9, -4.4, "cabinet", 0.01)
bev(S, X0 + 0.02, 0.9, -5.9, X0 + 1.0, 0.94, -4.35, "worktop_dark", 0.01)
for p in ((X0 + 0.02, 0.94, -5.9, X0 + 0.95, 2.4, -5.84), (X0 + 0.02, 0.94, -4.45, X0 + 0.95, 2.4, -4.39), (X0 + 0.02, 2.3, -5.9, X0 + 0.95, 2.6, -4.39), (X0 + 0.02, 0.94, -5.9, X0 + 0.06, 2.4, -4.39)):
    bev(S, *p, "cabinet", 0.008)
S.quad((X0 + 0.95, 1.45, -4.42), (X0 + 0.95, 1.45, -5.87), (X0 + 0.95, 2.3, -5.87), (X0 + 0.95, 2.3, -4.42), "cab_glass", sub=2)
S.cyl(X0 + 0.45, 2.6, -5.15, 0.16, 0.8, "pipe", 20)
solid(X0, 0, -6, X0 + 1.0, 2.6, -4.35)
# sink unit on the east wall
bev(S, X1 - 0.65, 0, 4.0, X1 - 0.02, 0.86, 5.8, "cabinet", 0.01)
for p in ((X1 - 0.68, 0.86, 3.98, X1 - 0.02, 0.9, 4.5), (X1 - 0.68, 0.86, 5.3, X1 - 0.02, 0.9, 5.82), (X1 - 0.68, 0.86, 4.5, X1 - 0.55, 0.9, 5.3), (X1 - 0.15, 0.86, 4.5, X1 - 0.02, 0.9, 5.3)):
    bev(S, *p, "worktop_dark", 0.008)
S.bbox(X1 - 0.55, 0.862, 4.5, X1 - 0.15, 0.866, 5.3, "metal")
S.tube([(X1 - 0.09, 0.9, 4.9), (X1 - 0.09, 1.15, 4.9), (X1 - 0.13, 1.22, 4.9), (X1 - 0.24, 1.22, 4.9), (X1 - 0.28, 1.14, 4.9)], 0.014, "metal")
solid(X1 - 0.68, 0, 3.95, X1, 0.9, 5.85)
# fire extinguisher, first-aid box, coats, bin
S.lathe([(0, 0), (0.07, 0.0), (0.075, 0.05), (0.075, 0.4), (0.05, 0.47), (0.02, 0.5), (0.02, 0.54)], -1.6, 0.75, Z1 - 0.1, "signal_red", 20)
S.tube([(-1.6, 1.28, Z1 - 0.1), (-1.5, 1.25, Z1 - 0.12), (-1.47, 1.0, Z1 - 0.12)], 0.01, "black", 6)
bev(S, -2.5, 1.35, Z1 - 0.14, -2.1, 1.7, Z1, "white", 0.015)
S.bbox(-2.33, 1.42, Z1 - 0.143, -2.27, 1.63, Z1 - 0.14, "signal_green")
S.bbox(-2.405, 1.495, Z1 - 0.143, -2.195, 1.555, Z1 - 0.14, "signal_green")
bev(S, -3.9, 1.65, Z1 - 0.06, -2.9, 1.75, Z1 - 0.02, "wood_shelf", 0.006)
for i in range(4):
    S.tube([(-3.75 + i * 0.25, 1.7, Z1 - 0.06), (-3.75 + i * 0.25, 1.68, Z1 - 0.12), (-3.75 + i * 0.25, 1.73, Z1 - 0.15)], 0.008, "metal", 6)
for x in (-3.75, -3.25):
    S.lathe([(0.2, 0), (0.17, 0.45), (0.13, 0.85), (0.04, 0.93)], x, 0.75, Z1 - 0.2, "coat", 14)
S.lathe([(0.0, 0.005), (0.14, 0.0), (0.18, 0.5), (0.165, 0.5), (0.13, 0.02)], 6.9, 0, 3.4, "metal_dark", 20)
solid(6.7, 0, 3.2, 7.1, 0.5, 3.6)

# ------------------------------------------------------------------ station dressing
px, pz, py = 4.6, 0.45, 0.9
for x in (px - 0.65, px + 0.65):
    bev(S, x - 0.1, py, pz - 0.2, x + 0.1, py + 0.04, pz + 0.2, "metal_dark", 0.008)
    S.tube([(x, py + 0.04, pz), (x, py + 1.25, pz)], 0.014, "metal", 10)
S.tube([(px - 0.67, py + 1.22, pz), (px + 0.67, py + 1.22, pz)], 0.014, "metal", 10)
bev(S, px - 0.03, py + 1.18, pz - 0.03, px + 0.03, py + 1.24, pz + 0.03, "metal_dark", 0.004)
bev(S, px - 0.5, py, pz + 0.46, px + 0.5, py + 0.012, pz + 0.5, "ruler", 0.002)
for i in range(4):
    S.cyl(px + 0.7 + i * 0.09, py, pz + 0.42, 0.022 + 0.006 * i, 0.03 + 0.012 * i, "brass", 18)


def microscope(x, z):
    y = 0.9
    bev(S, x - 0.1, y, z - 0.13, x + 0.1, y + 0.035, z + 0.13, "metal_dark", 0.01)
    S.tube([(x, y + 0.03, z - 0.09), (x, y + 0.16, z - 0.12), (x, y + 0.28, z - 0.1), (x, y + 0.34, z - 0.03)], 0.022, "cabinet", 10)
    bev(S, x - 0.07, y + 0.13, z - 0.07, x + 0.07, y + 0.145, z + 0.08, "black", 0.004)
    S.tube([(x, y + 0.2, z), (x, y + 0.36, z)], 0.026, "cabinet", 12)
    S.tube([(x, y + 0.36, z), (x, y + 0.47, z + 0.08)], 0.018, "black", 12)
    for a in (-0.5, 0, 0.5):
        S.tube([(x, y + 0.21, z), (x + 0.03 * a, y + 0.16, z + 0.018 * (1 - abs(a)))], 0.011, "brass", 10)
    S.cyl(x, y + 0.035, z + 0.01, 0.03, 0.03, "light_panel", 14)
    S.tube([(x - 0.06, y + 0.15, z - 0.11), (x + 0.06, y + 0.15, z - 0.11)], 0.02, "black", 12)


microscope(3.75, -4.0)
microscope(5.65, -4.05)
S.lathe([(0, 0), (0.1, 0), (0.13, 0.2), (0.14, 0.2), (0.12, 0.17), (0, 0.16)], 6.05, 0.9, -4.3, "terracotta", 18)
for k in range(16):
    a = k * 2.4
    h, r = 0.25 + 0.25 * R.random(), 0.08 + 0.2 * R.random()
    x, z = 6.05, -4.3
    dx, dz = math.cos(a), math.sin(a)
    S.face([(x, 1.06, z), (x + dx * r * 0.5 - dz * 0.05, 1.06 + h * 0.7, z + dz * r * 0.5 + dx * 0.05), (x + dx * r, 1.06 + h, z + dz * r), (x + dx * r * 0.5 + dz * 0.05, 1.06 + h * 0.7, z + dz * r * 0.5 - dx * 0.05)], "leaf", R.uniform(0.75, 1.1))
bev(S, 4.32, 0.9, -4.3, 5.08, 0.94, -3.82, "wood_shelf", 0.01)  # cell model plinth
for i in range(6):
    S.lathe([(0, 0.0), (0.009, 0.006), (0.01, 0.13), (0.012, 0.132)], -5.45 + i * 0.05, 0.95, -4.0, "glass", 10)
    S.lathe([(0, 0.003), (0.008, 0.008), (0.008, 0.03 + 0.012 * i), (0, 0.03 + 0.012 * i)], -5.45 + i * 0.05, 0.95, -4.0, ["liquid_blue", "liquid_amber"][i % 2], 8)
for y in (0.95, 1.03):
    bev(S, -5.5, y, -4.04, -5.15, y + 0.012, -3.96, "wood_shelf", 0.003)
for x in (-5.5, -5.16):
    bev(S, x, 0.9, -4.04, x + 0.015, 1.06, -3.96, "wood_shelf", 0.003)
flask(-3.5, 0.9, -4.2, 1.5, "liquid_blue")
flask(-3.3, 0.9, -3.95, 1.2, "liquid_amber")
beaker(-3.65, 0.9, -3.95, 1.3, "liquid_blue")
bev(S, -4.9, 0.9, -4.32, -4.1, 0.94, -3.84, "metal_dark", 0.01)  # particle chamber heater plate
for x in (-0.9, 0.95):
    bev(S, x - 0.11, 0.9, -4.1, x + 0.11, 1.06, -3.92, "meter_body", 0.014)
    S.face([(x - 0.08, 0.945, -3.917), (x + 0.08, 0.945, -3.917), (x + 0.08, 1.04, -3.917), (x - 0.08, 1.04, -3.917)], "label", 1.0)
bev(S, -0.45, 0.9, -4.2, 0.45, 0.925, -3.75, "wood_shelf", 0.006)
for x, m in ((-0.3, "wire_red"), (0.0, "wire_yellow"), (0.3, "wire_black")):
    bev(S, x - 0.06, 0.925, -4.0, x + 0.06, 0.96, -3.9, "cabinet", 0.004)
    S.tube([(x - 0.06, 0.96, -3.95), (x, 1.06, -3.9), (x + 0.24, 0.96, -3.95)], 0.006, m, 6)
for n_, p in {"shelf": (X0 + 0.3, 1.0, 2.0), "electricity": (0, 0.9, 0), "workshop": (0, 0.9, -4.1), "physics": (px, py, pz), "biology": (4.7, 0.94, -4.06), "chemistry": (-4.5, 0.94, -4.08)}.items():
    empty(f"Station_{n_}", p)
s = S.build(smooth=35, tint_noise=0.0)
bake([s], distance=1.2, samples=32, floor=0.6, power=0.7)
C.build(merge=0)
export("science_lab", 15)
