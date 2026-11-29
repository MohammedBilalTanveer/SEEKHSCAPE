"""Vegetation, rocks and field equipment for the geography field trips (generic, illustrative species forms)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

import numpy as np

from labkit import bev
from sk import Mesh, bake, export, reset
from skx import ell, sculpt

reset()
R = random.Random(4)
out = []
TAU = 2 * math.pi


def done(m, **k):
    out.append(m.build(tint_noise=0, **k))


def leafball(M, cx, cy, cz, rx, ry, n, s, m="leaf"):
    for _ in range(n):
        a, b = R.uniform(0, TAU), math.acos(R.uniform(-0.7, 1))
        q = (cx + rx * math.sin(b) * math.cos(a), cy + ry * math.cos(b), cz + rx * math.sin(b) * math.sin(a))
        t, w = R.uniform(0, TAU), s * R.uniform(0.7, 1.3)
        dx, dz = math.cos(t) * w, math.sin(t) * w
        M.face([(q[0] - dx, q[1] - w * 0.4, q[2] - dz), (q[0] + dz * 0.6, q[1], q[2] - dx * 0.6), (q[0] + dx, q[1] + w * 0.45, q[2] + dz), (q[0] - dz * 0.6, q[1] + 0.1 * w, q[2] + dx * 0.6)], m, R.uniform(0.6, 1.1))


M = Mesh("Conifer", sub=9)
M.tube([(0, 0, 0), (0.05, 3, 0), (0, 7.5, 0)], 0.17, "bark", 6)
for k in range(9):
    y = 1.6 + k * 0.68
    r = 1.75 * (1 - k / 10)
    for i in range(9):
        a = TAU * i / 9 + k * 0.5
        w = 0.42 * r
        dx, dz = math.cos(a), math.sin(a)
        M.face([(0, y + 0.35, 0), (dx * r * 0.6 - dz * w, y, dz * r * 0.6 + dx * w), (dx * r, y - 0.35, dz * r), (dx * r * 0.6 + dz * w, y, dz * r * 0.6 - dx * w)], "leaf_dark", R.uniform(0.7, 1.05))
done(M, merge=0)
M = Mesh("Broadleaf", sub=9)
M.tube([(0, 0, 0), (0.1, 2, 0.05), (0, 3.6, 0.1)], 0.2, "bark", 7)
for a in range(4):
    t = a * TAU / 4
    M.tube([(0.05, 2.4, 0.05), (math.cos(t) * 1.1, 3.9, math.sin(t) * 1.1)], 0.09, "bark", 5)
    leafball(M, math.cos(t) * 1.1, 4.3, math.sin(t) * 1.1, 1.3, 0.95, 42, 0.5)
leafball(M, 0, 5.1, 0, 1.4, 1.0, 46, 0.5)
done(M, merge=0)
M = Mesh("Mangrove", sub=9)
for i in range(7):
    a = i * TAU / 7
    M.tube([(math.cos(a) * 0.8, -0.2, math.sin(a) * 0.8), (math.cos(a) * 0.45, 0.8, math.sin(a) * 0.45), (0, 1.3, 0)], 0.045, "bark", 5)
M.tube([(0, 1.2, 0), (0.1, 2.8, 0)], 0.11, "bark", 6)
leafball(M, 0.1, 3.2, 0, 1.35, 0.9, 80, 0.42)
done(M, merge=0)
M = Mesh("Shrub", sub=9)
for i in range(12):
    a = R.uniform(0, TAU)
    h, w = R.uniform(0.4, 0.9), R.uniform(0.08, 0.2)
    dx, dz = math.cos(a), math.sin(a)
    M.face([(-dz * w, 0, dx * w), (dz * w, 0, -dx * w), (dx * 0.5 + dz * w * 0.2, h, dz * 0.5 - dx * w * 0.2), (dx * 0.5 - dz * w * 0.2, h, dz * 0.5 + dx * w * 0.2)], "shrub", R.uniform(0.7, 1.1))
done(M, merge=0)
M = Mesh("Boulder", sub=1e9)
sculpt(M, lambda p: ell(p, (0, 0.15, 0), (0.75, 0.5, 0.6)) + 0.1 * np.sin(p[..., 0] * 5 + 1) * np.sin(p[..., 1] * 6 + 2) * np.sin(p[..., 2] * 5) + 0.05 * np.sin(p[..., 0] * 11) * np.sin(p[..., 2] * 13), (-1.1, -0.6, -1), (1.1, 0.95, 1), 0.2, "gravel")
done(M, smooth=45)
M = Mesh("MeasurePost", sub=0.5)
M.tube([(0, 0, 0), (0, 2.4, 0)], 0.05, "white", 10)
for k in range(5):
    M.tube([(0, 0.3 + k * 0.45, 0), (0, 0.5 + k * 0.45, 0)], 0.054, "signal_red", 10)
bev(M, -0.35, 1.5, 0.05, 0.35, 1.95, 0.1, "white", 0.02)
done(M)
M = Mesh("RainGauge", sub=0.4)
M.tube([(0, 0, 0), (0, 1.0, 0)], 0.05, "metal", 10)
M.lathe([(0.16, 1.0), (0.16, 1.5), (0.22, 1.6), (0.2, 1.6), (0.14, 1.5), (0.14, 1.05)], 0, 0, 0, "glass", 20)
bev(M, -0.18, 0.96, -0.18, 0.18, 1.0, 0.18, "metal_dark", 0.01)
done(M)
M = Mesh("Signpost", sub=0.5)
M.tube([(0, 0, 0), (0, 2.5, 0)], 0.07, "wood", 8)
bev(M, -0.9, 1.75, 0.06, 0.9, 2.3, 0.12, "wood_shelf", 0.02)
done(M)
for o in out:
    for p in out:
        p.hide_render = p is not o
    bake([o], distance=1.2, samples=12, floor=0.45)
export("nature", 14)
