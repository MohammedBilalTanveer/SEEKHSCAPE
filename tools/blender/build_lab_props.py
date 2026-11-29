"""Interactive laboratory parts: battery, knife switch, bulb holder and the plant-cell organelles.

Pivots and terminal positions match frontend/src/features/circuit/layout.ts. The cell model is schematic, not to scale,
and its colours are conventional.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math

import numpy as np

from labkit import bev
from sk import Mesh, bake, export, reset, set_origin
from skx import cap, ell, rbox, sculpt, smin

reset()
objs = []


def part(name, fn, smooth=40, origin=None, dist=0.15):
    M = Mesh(name, sub=0.03)
    fn(M)
    ob = M.build(merge=0.00002, smooth=smooth, tint_noise=0.0)
    if origin:
        set_origin(ob, origin)
    objs.append((ob, dist))


def battery(M):
    bev(M, -0.11, 0.0, -0.075, 0.11, 0.185, 0.075, "cell_body", 0.012)
    bev(M, -0.112, 0.175, -0.077, 0.112, 0.2, 0.077, "cell_top", 0.008)
    bev(M, -0.112, 0.0, -0.077, 0.112, 0.016, 0.077, "cell_top", 0.006)
    UV = [(0, 0), (1, 0), (1, 1), (0, 1)]
    M.face([(-0.1, 0.025, 0.0756), (0.1, 0.025, 0.0756), (0.1, 0.168, 0.0756), (-0.1, 0.168, 0.0756)], "cell_label", 1.0, UV)
    M.face([(0.1, 0.025, -0.0756), (-0.1, 0.025, -0.0756), (-0.1, 0.168, -0.0756), (0.1, 0.168, -0.0756)], "cell_label", 1.0, UV)
    for x in (-0.055, 0.055):
        M.cyl(x, 0.198, 0, 0.026, 0.006, "cell_top", 20)


def switch_base(M):
    bev(M, -0.15, 0.004, -0.055, 0.15, 0.03, 0.055, "wood_dark", 0.006)
    for x in (-0.13, 0.13):
        for z in (-0.038, 0.038):
            M.cyl(x, 0, z, 0.008, 0.006, "black", 10)
            M.cyl(x, 0.03, z, 0.006, 0.002, "brass", 10)
    for x in (-0.055, 0.075):
        for z in (-0.0125, 0.0105):
            bev(M, x - 0.011, 0.03, z, x + 0.011, 0.066, z + 0.003, "brass", 0.001)
        bev(M, x - 0.016, 0.03, -0.018, x + 0.016, 0.033, 0.018, "brass", 0.001)
    M.tube([(-0.055, 0.058, -0.018), (-0.055, 0.058, 0.018)], 0.004, "brass", 10)
    bev(M, -0.1, 0.03, -0.006, -0.066, 0.033, 0.006, "brass", 0.0005)
    bev(M, 0.086, 0.03, -0.006, 0.1, 0.033, 0.006, "brass", 0.0005)


def switch_blade(M):  # pivot at the hinge
    bev(M, -0.008, -0.004, -0.008, 0.15, 0.004, 0.008, "brass", 0.001)
    M.tube([(0.145, 0, 0), (0.163, 0.0, 0)], 0.007, "brass", 12)
    M.lathe([(0, 0), (0.011, 0.002), (0.014, 0.02), (0.016, 0.04), (0.012, 0.052), (0, 0.056)], 0.163, -0.006, 0, "black", 18)


def bulb_base(M):
    bev(M, -0.11, 0.004, -0.07, 0.11, 0.04, 0.07, "bakelite", 0.008)
    for x in (-0.09, 0.09):
        for z in (-0.05, 0.05):
            M.cyl(x, 0, z, 0.009, 0.006, "black", 10)
    for s in (-1, 1):
        bev(M, min(s * 0.02, s * 0.08), 0.04, 0.027, max(s * 0.02, s * 0.08), 0.044, 0.043, "brass", 0.001)
    M.lathe([(0.042, 0.0), (0.042, 0.012), (0.034, 0.02), (0.034, 0.045), (0.037, 0.05), (0.03, 0.052)], 0, 0.04, 0, "bakelite_dark", 28)
    prof = [(0.027, 0.03)] + [(0.027 + (0.0022 if i % 2 else 0), 0.034 + i * 0.0035) for i in range(16)] + [(0.024, 0.095), (0.02, 0.1)]
    M.lathe(prof, 0, 0.04, 0, "brass", 28)


def bulb_glass(M):
    M.lathe([(0.021, 0.0), (0.022, 0.015), (0.03, 0.035), (0.05, 0.062), (0.06, 0.09), (0.058, 0.115), (0.045, 0.138), (0.024, 0.151), (0, 0.155)], 0, 0.125, 0, "bulb_glass", 36)


def bulb_stem(M):
    M.lathe([(0.012, 0.0), (0.009, 0.03), (0.005, 0.045), (0, 0.047)], 0, 0.128, 0, "glass", 16)
    for s in (-1, 1):
        M.tube([(s * 0.004, 0.15, 0), (s * 0.012, 0.172, 0), (s * 0.024, 0.19, 0)], 0.0012, "metal", 6)


part("Battery", battery)
part("SwitchBase", switch_base)
part("SwitchBlade", switch_blade)
part("BulbBase", bulb_base)
part("BulbGlass", bulb_glass, 60)
part("BulbStem", bulb_stem, 60)


def shell(hx, hy, hz, t, r, cut):
    def f(p):
        o = rbox(p, (0, 0, 0), (hx, hy, hz), r)
        i = rbox(p, (0, 0, 0), (hx - t, hy - t, hz - t), max(0.01, r - t / 2))
        return np.maximum(np.maximum(o, -i), p[..., 1] - cut - 0.012 * np.sin(p[..., 0] * 9))  # open cutaway top
    return f


def rotated(p, x, y, z, a):
    c, s = math.cos(a), math.sin(a)
    q = p - np.array([x, y, z])
    return np.stack([q[..., 0] * c + q[..., 2] * s, q[..., 1], -q[..., 0] * s + q[..., 2] * c], -1)


part("Cell_wall", lambda M: sculpt(M, shell(0.3, 0.13, 0.2, 0.02, 0.05, 0.03), (-0.33, -0.16, -0.23), (0.33, 0.12, 0.23), 0.0095, "cell_wall"), 70)
part("Cell_membrane", lambda M: sculpt(M, shell(0.276, 0.106, 0.176, 0.011, 0.04, 0.012), (-0.3, -0.13, -0.2), (0.3, 0.1, 0.2), 0.0075, "cell_membrane"), 70)
part("Cell_vacuole", lambda M: sculpt(M, lambda p: smin(ell(p, (0.06, 0.0, 0.0), (0.15, 0.085, 0.1)), ell(p, (-0.04, -0.02, 0.05), (0.1, 0.06, 0.07)), 0.05), (-0.18, -0.12, -0.14), (0.24, 0.12, 0.15), 0.009, "vacuole"), 70)
part("Cell_nucleus", lambda M: (M.sphere(-0.16, 0.0, -0.07, 0.058, "nucleus", 28, 18), M.sphere(-0.145, 0.042, -0.05, 0.022, "nucleolus", 20, 12)), 70)


def chloroplasts(M):
    for x, z, a in ((-0.2, 0.1, 0.4), (0.2, -0.12, 1.2), (0.05, 0.135, 0.1), (0.22, 0.09, 2.2), (-0.06, -0.135, 0.2)):
        sculpt(M, lambda p: ell(rotated(p, x, -0.02, z, a), (0, 0, 0), (0.042, 0.02, 0.026)), (x - 0.06, -0.06, z - 0.06), (x + 0.06, 0.02, z + 0.06), 0.005, "chloroplast")


def mitochondria(M):
    for x, z, a in ((-0.22, -0.13, 0.9), (0.1, -0.135, 0.2), (-0.12, 0.13, 2.4)):
        sculpt(M, lambda p: cap(rotated(p, x, -0.03, z, a), (-0.02, 0, 0), (0.02, 0, 0), 0.014), (x - 0.05, -0.06, z - 0.05), (x + 0.05, 0.01, z + 0.05), 0.0045, "mitochondrion")


part("Cell_chloroplast", chloroplasts, 70)
part("Cell_mitochondrion", mitochondria, 70)

for ob, d in objs:
    for o2, _ in objs:
        o2.hide_render = o2 is not ob
    bake([ob], distance=d, samples=24, floor=0.45)
export("lab_props", 14)
