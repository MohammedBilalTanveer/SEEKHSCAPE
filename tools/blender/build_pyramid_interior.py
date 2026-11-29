"""Great Pyramid interior as one connected, walkable cavity.

The section coordinates and sizes mirror frontend/src/features/history/egypt/pyramidData.ts (published figures, schematic).
App frame: z = -section_x (north is -z), y = height above the base, x = east. All spaces are boolean-united volumes, so
junctions are real openings; the same surface is used for rendering and for collision.
Only documented spaces are modelled. The Big Void and the North Face Corridor are NOT modelled as rooms.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import math
import random

import bpy
import bmesh
import numpy as np
from mathutils import Vector

from sk import Mesh, bake, empty, export, hash3, mat, reset

reset()
R = random.Random(3)
rad = math.radians
HB, FACE = 115.2, 51.84
faceX = lambda y: HB - y / math.tan(rad(FACE))
along = lambda p, deg, L, d: (p[0] - math.cos(rad(deg)) * L, p[1] + d * math.sin(rad(deg)) * L)
ENTR = (faceX(17), 17)
JUNC = along(ENTR, 26.5, 28, -1)
DEND = along(ENTR, 26.5, 100, -1)
SUBT = (2, DEND[1] - 0.5)
ASCT = along(JUNC, 26.1, 39, 1)
QUEEN = (0, ASCT[1])
GTOP = along(ASCT, 26.3, 47, 1)
ANTE = (GTOP[0] - 3, GTOP[1] + 0.4)
KING = (GTOP[0] - 7.6, GTOP[1] + 0.4)
KX, QX, SX = -3.6, -1.5, -4.0  # room centres lie west of the passage axis (documented: passages enter near the east side)

vols = []


def solid(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, s, y) for x, y, s in verts], [], faces)  # (x east, y up, s north) -> Blender (x, north=+y, z up)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    vols.append(ob)
    return ob


def extrude(name, a, b, profile, x0=0.0, ext=(0.0, 0.0)):
    """Sweep a vertical cross-section [(x, height)...] from section point a=(s, y) to b. ext extends both ends (metres)."""
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    a = (a[0] - d[0] * ext[0], a[1] - d[1] * ext[0])
    b = (b[0] + d[0] * ext[1], b[1] + d[1] * ext[1])
    n = len(profile)
    vs = [(x0 + x, a[1] + h, a[0]) for x, h in profile] + [(x0 + x, b[1] + h, b[0]) for x, h in profile]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return solid(name, vs, fs)


rect = lambda w, h: [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]


def room(name, c, size, x0, gable=0.0):
    sx, w, h = size
    prof = rect(w, h) if not gable else [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
    if not gable:
        return extrude(name, (c[0] - sx / 2, c[1]), (c[0] + sx / 2, c[1]), prof, x0)
    # gable ridge runs east-west: build from its north-south profile
    n, s = c[0] + sx / 2, c[0] - sx / 2
    prof = [(s, c[1]), (n, c[1]), (n, c[1] + h - gable), (c[0], c[1] + h), (s, c[1] + h - gable)]
    vs = [(x0 - w / 2, y, k) for k, y in prof] + [(x0 + w / 2, y, k) for k, y in prof]
    m = len(prof)
    return solid(name, vs, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)])


PW, PH = 1.05, 1.22
# vertical clear height of a sloping passage: perpendicular height / cos(26.5)
extrude("descending", ENTR, DEND, rect(PW, PH / math.cos(rad(26.5))), ext=(0.4, 0.3))
# entrance landing just outside, under the gabled stones (open to a short forecourt niche)
extrude("forecourt", (ENTR[0] - 0.3, 17.0), (ENTR[0] + 5.0, 17.0), rect(2.6, 2.6))
extrude("sub_passage", (DEND[0] + 0.6, DEND[1] + 0.02), (SUBT[0] + 4.0, SUBT[1] + 0.05), rect(0.95, 1.1))
room("subterranean", SUBT, (8.4, 14.1, 3.6), SX)
extrude("ascending", JUNC, ASCT, rect(PW, PH / math.cos(rad(26.1))), ext=(0.5, 0.3))
extrude("queens_passage", (ASCT[0] + 0.2, ASCT[1]), (QUEEN[0] + 2.4, QUEEN[1]), rect(PW, 1.2))
room("queens", QUEEN, (5.2, 5.75, 6.2), QX, gable=1.5)
# Queen's Chamber niche in the east wall: corbelled recess
for i in range(5):
    w = 1.57 - i * 0.25
    y0 = QUEEN[1] + i * 0.93
    solid(f"niche{i}", [(QX + 2.8, y0 - 0.01, QUEEN[0] - 0.3 - w / 2), (QX + 2.8, y0 - 0.01, QUEEN[0] - 0.3 + w / 2), (QX + 2.8, y0 + 0.94, QUEEN[0] - 0.3 + w / 2), (QX + 2.8, y0 + 0.94, QUEEN[0] - 0.3 - w / 2),
                       (QX + 3.95, y0 - 0.01, QUEEN[0] - 0.3 - w / 2), (QX + 3.95, y0 - 0.01, QUEEN[0] - 0.3 + w / 2), (QX + 3.95, y0 + 0.94, QUEEN[0] - 0.3 + w / 2), (QX + 3.95, y0 + 0.94, QUEEN[0] - 0.3 - w / 2)],
          [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
# Grand Gallery: side benches (0.5 x 0.6 m), walls to 2.3 m, then seven corbels
g = [(-0.525, 0), (0.525, 0), (0.525, 0.6), (1.03, 0.6), (1.03, 2.3)]
w, h = 1.03, 2.3
for i in range(7):
    w -= 0.074
    g += [(w, h), (w, h + 0.87)]
    h += 0.87
g += [(-x, y) for x, y in reversed(g) if x > 0.0][0:]
left = [(-x, y) for x, y in reversed([q for q in g[:g.index((-g[-1][0], g[-1][1])) + 1] if q[0] > 0])] if False else None
right = [(0.525, 0), (0.525, 0.6), (1.03, 0.6), (1.03, 2.3)]
w, h = 1.03, 2.3
for i in range(7):
    w -= 0.074
    right += [(w, h), (w, h + 0.87)]
    h += 0.87
prof = right + [(-x, y) for x, y in reversed(right)]
extrude("gallery", ASCT, GTOP, prof, ext=(0.0, 0.2))
# level landing at the top of the gallery ("great step"), then the passage, antechamber and King's Chamber
extrude("landing", (GTOP[0] - 1.1, GTOP[1] + 0.4), (GTOP[0] + 0.6, GTOP[1] + 0.4), rect(2.06, 5.0))
extrude("ante_passage", (GTOP[0] - 0.8, GTOP[1] + 0.4), (KING[0] + 2.2, KING[1]), rect(PW, 1.15))
room("ante", (ANTE[0] - 0.2, ANTE[1]), (2.3, 1.2, 3.8), 0.0)
for i in range(3):  # portcullis slots in the side walls
    s = ANTE[0] - 0.2 - 0.7 + i * 0.62
    extrude(f"slot{i}", (s - 0.22, ANTE[1]), (s + 0.22, ANTE[1]), rect(1.65, 3.0))
room("kings", KING, (5.24, 10.47, 5.84), KX)
# 'air' shafts: small openings, only their mouths are shown
for nm, c, size, x0, y in (("k", KING, 5.24, KX + 2.4, 0.95), ("q", QUEEN, 5.2, QX + 0.6, 1.5)):
    for sgn in (-1, 1):
        s0 = c[0] + sgn * size / 2
        extrude(f"shaft_{nm}{sgn}", (min(s0 - sgn * 0.1, s0 + sgn * 1.6), c[1] + y), (max(s0 - sgn * 0.1, s0 + sgn * 1.6), c[1] + y), rect(0.2, 0.2), x0)
# Well shaft mouth at the foot of the gallery, west side (barred: not walkable)
solid("well", [(x, y, s) for x in (-2.2, -0.6) for y in (ASCT[1] - 1.5, ASCT[1] + 0.55) for s in (ASCT[0] - 1.6, ASCT[0] - 0.9)],
      [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
# Visitors' route (traditionally al-Ma'mun's tunnel), simplified: level bypass west of the axis, around the plugs
TY = 7.15
s_link = ENTR[0] - (17 - 7.0) / math.tan(rad(26.5))  # where the descending floor is at y = 7.0
asc_s = JUNC[0] - (TY - JUNC[1]) / math.tan(rad(26.1))
extrude("tunnel", (asc_s - 0.5, TY), (faceX(7) - 0.5, TY - 0.0), rect(1.7, 1.9), -3.0)
def cross(name, s, y0, y1, x_a, x_b, wd, ht):
    vs = [(x, y + k, s + o) for x, y in ((x_a, y0), (x_b, y1)) for k in (0, ht) for o in (-wd / 2, wd / 2)]
    solid(name, vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
cross("link_desc", s_link, 7.1, 7.12, -0.2, -2.6, 1.5, 1.75)
cross("link_asc", asc_s + 0.3, TY, TY + 0.05, -2.6, 0.3, 1.5, 1.75)

# ---- union
base = vols[0]
for ob in vols[1:]:
    m = base.modifiers.new("u", "BOOLEAN")
    m.operation, m.solver, m.object = "UNION", "EXACT", ob
    bpy.context.view_layer.objects.active = base
    bpy.ops.object.modifier_apply(modifier="u")
for ob in vols[1:]:
    bpy.data.objects.remove(ob)
me = base.data
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bmesh.ops.triangulate(bm, faces=bm.faces)
for it in range(7):
    long_ = [e for e in bm.edges if e.calc_length() > 0.75]
    if not long_:
        break
    bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1, use_grid_fill=False)
    bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
for i, n in enumerate(["limestone", "granite", "bedrock", "rough"]):
    if i >= len(me.materials):
        me.materials.append(mat(n))
uv = bm.loops.layers.uv.new("UVMap")


def classify(c):
    x, s, y = c.x, c.y, c.z
    if y > GTOP[1] + 0.2 and s < GTOP[0] - 1.05:
        return 1
    if y < SUBT[1] + 4.2 and s < DEND[0] + 2:
        return 2
    if x < -1.0 and y < 10 and s > 60:
        return 3
    if y < -1:
        return 2
    return 0


for f in bm.faces:
    f.material_index = classify(f.calc_center_median())
    n = f.normal
    ax = max(range(3), key=lambda i: abs(n[i]))
    for l in f.loops:
        p = l.vert.co
        l[uv].uv = (p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y)
# roughen: subtle everywhere, strong in the unfinished chamber and the tunnel
amp = {0: 0.012, 1: 0.006, 2: 0.13, 3: 0.09}
for v in bm.verts:
    k = min(amp[f.material_index] for f in v.link_faces)
    n = Vector((hash3(v.co, 0.35), hash3((v.co.y, v.co.z, v.co.x), 0.35), hash3((v.co.z, v.co.x, v.co.y), 0.35)))
    if v.normal.z > 0.8:
        n.z *= 0.35
    v.co += n * k
bm.to_mesh(me)
bm.free()
base.name = "Static"
me.name = "Static"
me.shade_smooth()
me.set_sharp_from_angle(angle=rad(26))

# collision copy of the bare cavity
col = base.copy()
col.data = me.copy()
col.name = "Collision_cavity"
col.data.materials.clear()
col.data.materials.append(mat("collision"))
col.data.uv_layers.remove(col.data.uv_layers[0])
bpy.context.scene.collection.objects.link(col)
col.hide_render = True

P = Mesh("Props", sub=0.5)
C = Mesh("Collision_props", sub=1e9)
Z = lambda s: -s
# granite plugs in the lower Ascending Passage (documented; they block the way)
d = (math.cos(rad(26.1)), math.sin(rad(26.1)))
for i in range(3):
    a0, a1 = 1.9 + i * 1.0, 1.9 + (i + 1) * 1.0 - 0.05
    q = []
    for t in (a0, a1):
        s, y = JUNC[0] - d[0] * t, JUNC[1] + d[1] * t
        q.append([(x, y + k, Z(s)) for k in (-0.05, PH / math.cos(rad(26.1)) + 0.05) for x in (-0.53, 0.53)])
    A, B = q
    for mesh, m_ in ((P, "granite"), (C, "collision")):
        mesh.quad(A[0], A[1], A[3], A[2], m_, 0.95)
        mesh.quad(B[1], B[0], B[2], B[3], m_, 0.95)
        mesh.quad(A[2], A[3], B[3], B[2], m_, 1.0)
# granite coffer (sarcophagus) near the west wall, no lid (documented); about 2.28 x 0.98 x 1.05 m, long axis north-south
cx, cz, cy = KX - 3.4, Z(KING[0] + 0.1), KING[1] + 0.02
for x0, z0, x1, z1 in ((-0.49, -1.14, -0.34, 1.14), (0.34, -1.14, 0.49, 1.14), (-0.34, -1.14, 0.34, -0.98), (-0.34, 0.98, 0.34, 1.14)):
    P.bbox(cx + x0, cy, cz + z0, cx + x1, cy + 1.05, cz + z1, "coffer", sub=0.25)
P.bbox(cx - 0.34, cy, cz - 0.98, cx + 0.34, cy + 0.18, cz + 0.98, "coffer", sub=0.3)
C.bbox(cx - 0.49, cy, cz - 1.14, cx + 0.49, cy + 1.05, cz + 1.14, "collision")
# roof beams of the King's Chamber: nine granite slabs (shown by shadow gaps)
for i in range(8):
    x = KX - 5.2 + 10.4 * (i + 1) / 9
    P.box(x, KING[1] + 5.83, Z(KING[0]), 0.02, 0.05, 5.2, "dark", sub=2)
# portcullis leaf (the granite leaf hanging in the antechamber grooves: documented)
P.box(0, ANTE[1] + 1.85, Z(ANTE[0] + 0.75), 1.5, 1.1, 0.4, "granite", sub=0.4)
C.box(0, ANTE[1] + 1.85, Z(ANTE[0] + 0.75), 1.5, 1.1, 0.4, "collision")
# modern visitor fittings (present-day, not ancient): ramp boards with battens, handrails, floor lamps
def boards(a, b, x0, x1, name="wood", lift=0.03):
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    n = int(L / 0.42)
    A = [(x0, a[1] + lift, Z(a[0])), (x1, a[1] + lift, Z(a[0]))]
    B = [(x0, b[1] + lift, Z(b[0])), (x1, b[1] + lift, Z(b[0]))]
    P.quad(A[0], A[1], B[1], B[0], name, 0.9, sub=0.7)
    for i in range(n):
        t = (i + 0.5) / n
        P.box((x0 + x1) / 2, a[1] + (b[1] - a[1]) * t + lift + 0.015, Z(a[0] + (b[0] - a[0]) * t), x1 - x0, 0.03, 0.05, "wood", tint=0.65, sub=9)
def at(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
boards(at(ENTR, DEND, 0.005), at(ENTR, DEND, 0.985), -0.4, 0.4)
boards(at(JUNC, ASCT, 0.16), ASCT, -0.4, 0.4)
# bridge over the horizontal passage mouth: west half only, so both routes stay open (modern fitting, simplified)
ga, gb = at(ASCT, GTOP, 0.0), at(ASCT, GTOP, 0.085)
P.quad((-1.0, ga[1] + 0.02, Z(ga[0] - 0.1)), (-0.12, ga[1] + 0.02, Z(ga[0] - 0.1)), (-0.12, gb[1] + 0.06, Z(gb[0])), (-1.0, gb[1] + 0.06, Z(gb[0])), "wood", 0.9)
for m_ in (C,):
    m_.quad((-1.0, ga[1] + 0.02, Z(ga[0] - 0.1)), (-0.12, ga[1] + 0.02, Z(ga[0] - 0.1)), (-0.12, gb[1] + 0.06, Z(gb[0])), (-1.0, gb[1] + 0.06, Z(gb[0])), "collision")
boards(at(ASCT, GTOP, 0.08), at(ASCT, GTOP, 0.985), -0.45, 0.45, lift=0.04)
# steps up to the landing
for i in range(3):
    s = GTOP[0] + 1.1 - i * 0.28
    y = GTOP[1] - 0.45 + i * 0.28
    P.bbox(-0.5, y - 0.5, Z(s), 0.5, y + 0.2, Z(s - 0.3), "limestone", sub=0.5)
    C.bbox(-0.5, y - 0.5, Z(s), 0.5, y + 0.2, Z(s - 0.3), "collision")
for s_ in (-1, 1):
    pts = []
    for i in range(24):
        q = at(ASCT, GTOP, 0.1 + 0.87 * i / 23)
        pts.append((s_ * 0.56, q[1] + 1.25, Z(q[0])))
    P.tube(pts, 0.02, "metal", 6)
    for p in pts[::2]:
        P.tube([(p[0], p[1] - 0.66, p[2]), p], 0.015, "metal", 5)
# bars on the well shaft mouth
for i in range(4):
    P.tube([(-1.04, ASCT[1] - 0.4, Z(ASCT[0] - 0.98 - i * 0.18)), (-1.04, ASCT[1] + 0.56, Z(ASCT[0] - 0.98 - i * 0.18))], 0.015, "metal", 5)
C.bbox(-1.1, ASCT[1] - 0.6, Z(ASCT[0] - 0.8), -1.02, ASCT[1] + 0.6, Z(ASCT[0] - 1.7), "collision")
# closing walls: the tunnel's outer end and the forecourt's open end are exits, marked by the app
# rough blocks and the pit in the unfinished Subterranean Chamber (west half left as rough humps: documented)
for i in range(26):
    x = SX - R.uniform(1.5, 6.6)
    s = SUBT[0] + R.uniform(-3.8, 3.8)
    if abs(s - SUBT[0]) < 0.7:
        continue
    w, dd, h = R.uniform(0.7, 2.0), R.uniform(0.6, 1.8), R.uniform(0.3, 1.5)
    P.box(x, SUBT[1] + h / 2 - 0.1, Z(s), w, h, dd, "bedrock", rot=R.uniform(-0.15, 0.15), sub=0.4, tint=R.uniform(0.85, 1.05))
    C.box(x, SUBT[1] + h / 2 - 0.1, Z(s), w, h, dd, "collision")
P.box(SX + 2.2, SUBT[1] + 0.02, Z(SUBT[0] - 0.4), 2.0, 0.05, 2.0, "dark", sub=1)
for a, b, c_, d_ in ((-1.05, -1.1, 1.05, -1.0), (-1.05, 1.0, 1.05, 1.1), (-1.1, -1.1, -1.0, 1.1), (1.0, -1.1, 1.1, 1.1)):
    P.bbox(SX + 2.2 + a, SUBT[1], Z(SUBT[0] - 0.4) + b, SX + 2.2 + c_, SUBT[1] + 0.95, Z(SUBT[0] - 0.4) + d_, "metal", sub=1, tint=0.6)
C.bbox(SX + 1.1, SUBT[1] - 0.5, Z(SUBT[0] - 0.4) - 1.1, SX + 3.3, SUBT[1] + 0.95, Z(SUBT[0] - 0.4) + 1.1, "collision")
P.warp = lambda p: p
p = P.build()
bake([base, p], distance=1.4, samples=32, floor=0.22, power=1.0)
C.build(merge=0)
anchors = {
    "entrance": (0, 17.0, Z(ENTR[0] + 2.5)), "descending": (0, *[(lambda q: (q[1], Z(q[0])))(at(ENTR, JUNC, 0.4))][0]),
    "plugs": (0, JUNC[1], Z(JUNC[0])), "subterranean": (SX + 4, SUBT[1], Z(SUBT[0])), "ascending": (0, *[(lambda q: (q[1], Z(q[0])))(at(JUNC, ASCT, 0.5))][0]),
    "queens": (QX, QUEEN[1], Z(QUEEN[0])), "gallery": (0, *[(lambda q: (q[1], Z(q[0])))(at(ASCT, GTOP, 0.3))][0]), "ante": (0, ANTE[1], Z(ANTE[0])),
    "kings": (KX, KING[1], Z(KING[0])), "link": (-3.0, TY, Z(s_link)), "asc_link": (-3.0, TY, Z(asc_s - 0.4)), "tunnel_exit": (-3.0, TY, Z(faceX(7) - 1.0)),
    "coffer": (cx, cy, cz), "gallery_foot": (0, ASCT[1], Z(ASCT[0])), "gallery_top": (0, GTOP[1] + 0.4, Z(GTOP[0])), "niche": (QX + 2.9, QUEEN[1], Z(QUEEN[0] - 0.3)),
}
for k, v in anchors.items():
    empty(f"Hotspot_{k}", v)
    print("ANCHOR", k, [round(t, 2) for t in v])
export("pyramid_interior", 16)
