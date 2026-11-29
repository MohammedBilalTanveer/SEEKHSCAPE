"""Shared Blender build helpers for SEEKHSCAPE worlds (Blender 4.5 LTS, run headless through the `bpy` module).

Conventions
  * Scripts work in the app's frame: metres, x = east, y = up, z = south (three.js). Converted to Blender Z-up here,
    and back to Y-up by the glTF exporter.
  * Materials are only *named* here ("brick", "granite", ...). The app binds the CC0 PBR textures at runtime, so the
    GLBs stay small and textures are shared. UVs are in metres (1 UV unit = 1 m).
  * Every static mesh gets baked ambient occlusion (Cycles) and a soft tint in COLOR_0.
  * Meshes whose name starts with "Collision" are invisible, simplified proxies used only by the player controller.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend" / "public" / "assets" / "models"


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.unit_settings.system = "METRIC"
    w = bpy.data.worlds.new("w")
    sc.world = w
    random.seed(7)


def mat(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    return m


def hash3(p, k=1.0):
    return noise.noise(Vector((p[0] * 3.1 * k + 17, p[1] * 2.7 * k, p[2] * 3.7 * k)))


class Mesh:
    """Geometry accumulator. Faces are quads or triangles with a material, a tint and world-scale UVs."""

    def __init__(self, name, sub=1.0):
        self.name = name
        self.sub = sub
        self.v, self.f, self.m, self.t, self.uv = [], [], [], [], []
        self.warp = None  # optional fn(p)->p applied at build time

    # -- primitives ---------------------------------------------------------------------------------
    def face(self, pts, material, tint=1.0, uv=None):
        i = len(self.v)
        self.v.extend(tuple(map(float, p)) for p in pts)
        self.f.append(tuple(range(i, i + len(pts))))
        self.m.append(material)
        self.t.append(tint)
        if uv is None:
            a, b, c = (np.array(pts[k], float) for k in (0, 1, 2))
            n = np.cross(b - a, c - a)
            ax = np.abs(n)
            if ax[1] >= ax[0] and ax[1] >= ax[2]:
                uv = [(p[0], -p[2]) for p in pts]
            elif ax[0] >= ax[2]:
                uv = [(p[2], p[1]) for p in pts]
            else:
                uv = [(p[0], p[1]) for p in pts]
        self.uv.append([(float(x), float(y)) for x, y in uv])

    def quad(self, a, b, c, d, material, tint=1.0, sub=None, uvscale=None):
        """Counter-clockwise quad seen from outside, split into cells no larger than `sub` metres."""
        s = sub or self.sub
        a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
        nu = max(1, int(math.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / s)))
        nv = max(1, int(math.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / s)))

        def P(i, j):
            u, v = i / nu, j / nv
            return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * u * v + d * (1 - u) * v

        for i in range(nu):
            for j in range(nv):
                self.face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], material, tint)

    def box(self, cx, cy, cz, sx, sy, sz, material, rot=0.0, tint=1.0, sub=None, skip=""):
        """Axis-aligned (or y-rotated, radians) box centred at (cx, cy, cz). skip: letters from 'xXyYzZ' (neg/pos faces)."""
        hx, hy, hz = sx / 2, sy / 2, sz / 2
        co, si = math.cos(rot), math.sin(rot)

        def T(x, y, z):
            return (cx + x * co + z * si, cy + y, cz - x * si + z * co)

        F = {
            "X": [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)],
            "x": [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)],
            "Y": [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)],
            "y": [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)],
            "Z": [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)],
            "z": [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)],
        }
        for k, pts in F.items():
            if k not in skip:
                self.quad(*[T(*p) for p in pts], material, tint, sub)

    def bbox(self, x0, y0, z0, x1, y1, z1, material, **kw):
        self.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, material, **kw)

    def lathe(self, profile, cx, cy, cz, material, seg=24, tint=1.0, a0=0.0, a1=2 * math.pi, uvr=None):
        """Revolve (radius, height) pairs around the vertical axis. Outward facing when heights increase."""
        for j in range(len(profile) - 1):
            (r0, h0), (r1, h1) = profile[j], profile[j + 1]
            for i in range(seg):
                t0, t1 = a0 + (a1 - a0) * i / seg, a0 + (a1 - a0) * (i + 1) / seg
                p = lambda r, t, h: (cx + r * math.cos(t), cy + h, cz - r * math.sin(t))
                R = uvr or max(r0, r1, 0.05)
                q = math.hypot(r1 - r0, h1 - h0)
                v0 = sum(math.hypot(profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]) for k in range(j))
                pts = [p(r0, t0, h0), p(r0, t1, h0), p(r1, t1, h1), p(r1, t0, h1)]
                uv = [(t0 * R, v0), (t1 * R, v0), (t1 * R, v0 + q), (t0 * R, v0 + q)]
                if r0 < 1e-6:
                    pts, uv = pts[1:], uv[1:]
                elif r1 < 1e-6:
                    pts, uv = pts[:3], uv[:3]
                self.face(pts, material, tint, uv)

    def cyl(self, cx, y0, cz, r, h, material, seg=20, tint=1.0, r1=None, cap=True):
        r1 = r if r1 is None else r1
        prof = [(r, 0), (r1, h)]
        if cap:
            prof = [(0, 0)] + prof + [(0, h)]
        self.lathe(prof, cx, y0, cz, material, seg, tint)

    def tube(self, pts, r, material, seg=8, tint=1.0):
        pts = [np.array(p, float) for p in pts]
        rings = []
        L = 0
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            d = d / (np.linalg.norm(d) or 1)
            up = np.array([0, 1, 0]) if abs(d[1]) < 0.9 else np.array([1, 0, 0])
            s = np.cross(d, up)
            s /= np.linalg.norm(s)
            u = np.cross(s, d)
            if i:
                L += np.linalg.norm(p - pts[i - 1])
            rings.append(([p + r * (math.cos(a) * s + math.sin(a) * u) for a in [2 * math.pi * k / seg for k in range(seg)]], L))
        for (a, la), (b, lb) in zip(rings, rings[1:]):
            for k in range(seg):
                n = (k + 1) % seg
                w = 2 * math.pi * r / seg
                self.face([a[k], a[n], b[n], b[k]], material, tint, [(k * w, la), ((k + 1) * w, la), ((k + 1) * w, lb), (k * w, lb)])
        for ring, flip in ((rings[0][0], True), (rings[-1][0], False)):
            self.face(ring[::-1] if flip else ring, material, tint)

    def prism(self, poly, y0, y1, material, tint=1.0, sub=None):
        """Vertical extrusion of a counter-clockwise (seen from above, z south) outline [(x, z)...]."""
        n = len(poly)
        for i in range(n):
            (x0, z0), (x1, z1) = poly[i], poly[(i + 1) % n]
            self.quad((x0, y0, z0), (x1, y0, z1), (x1, y1, z1), (x0, y1, z0), material, tint, sub)
        self.face([(x, y1, z) for x, z in poly], material, tint)
        self.face([(x, y0, z) for x, z in poly[::-1]], material, tint)

    def sphere(self, cx, cy, cz, r, material, seg=20, rings=12, tint=1.0, sy=1.0):
        prof = [(r * math.sin(math.pi * i / rings), -r * sy * math.cos(math.pi * i / rings)) for i in range(rings + 1)]
        prof[0] = (0, prof[0][1])
        prof[-1] = (0, prof[-1][1])
        self.lathe(prof, cx, cy, cz, material, seg, tint)

    # -- build --------------------------------------------------------------------------------------
    def build(self, merge=0.0005, smooth=32, parent=None, tint_noise=0.06):
        if not self.f:
            return None
        vs = self.v if self.warp is None else [self.warp(p) for p in self.v]
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(x, -z, y) for x, y, z in vs], [], self.f)
        names = list(dict.fromkeys(self.m))
        for n in names:
            me.materials.append(mat(n))
        me.polygons.foreach_set("material_index", [names.index(n) for n in self.m])
        uvl = me.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", [c for f in self.uv for p in f for c in p])
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent:
            ob.parent = parent
        # tint per corner -> point attribute later (averaged)
        tn = np.repeat(np.array(self.t), [len(f) for f in self.f])
        at = me.attributes.new("tint", "FLOAT", "CORNER")
        at.data.foreach_set("value", tn)
        if merge:
            import bmesh

            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge)
            bm.to_mesh(me)
            bm.free()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(smooth))
        ob["tint_noise"] = tint_noise
        return ob


def bake(objs, distance=2.5, samples=32, floor=0.28, power=0.9):
    """Bake AO into COLOR_0 (point domain) and multiply by each face tint and a gentle noise."""
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.world.light_settings.distance = distance
    for ob in objs:
        me = ob.data
        ca = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        me.color_attributes.active_color = ca
        me.color_attributes.render_color_index = me.color_attributes.find("Color")
    for ob in objs:
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        me = ob.data
        n = len(me.vertices)
        col = np.empty(n * 4, np.float32)
        ca = me.color_attributes["Color"]
        ca.data.foreach_get("color", col)
        ao = np.clip(col.reshape(n, 4)[:, 0], 0, 1)
        ao = floor + (1 - floor) * np.power(ao, power)
        tint = np.ones(n, np.float32)
        if "tint" in me.attributes:
            lv = np.empty(len(me.loops), np.int32)
            me.loops.foreach_get("vertex_index", lv)
            tv = np.empty(len(me.loops), np.float32)
            me.attributes["tint"].data.foreach_get("value", tv)
            acc = np.zeros(n)
            cnt = np.zeros(n)
            np.add.at(acc, lv, tv)
            np.add.at(cnt, lv, 1)
            tint = acc / np.maximum(cnt, 1)
        k = float(ob.get("tint_noise", 0.06))
        co = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", co)
        co = co.reshape(n, 3)
        ns = np.array([noise.noise(Vector((p[0] * 0.21, p[1] * 0.21, p[2] * 0.35))) for p in co]) if k else 0
        val = np.clip(ao * tint * (1 + k * 2 * ns), 0, 1)
        out = np.ones((n, 4), np.float32)
        out[:, 0] = out[:, 1] = out[:, 2] = val
        ca.data.foreach_set("color", out.ravel())


def empty(name, p):
    """Named anchor (snap point, hotspot) exported as a glTF node."""
    o = bpy.data.objects.new(name, None)
    o.location = (p[0], -p[2], p[1])
    bpy.context.scene.collection.objects.link(o)
    return o


def set_origin(ob, p):
    """Move an object's pivot to app-space point p without moving its geometry."""
    q = Vector((p[0], -p[2], p[1]))
    for v in ob.data.vertices:
        v.co -= q
    ob.location = q
    return ob


def export(name, position_bits=14, draco=True):
    for me in bpy.data.meshes:
        if "tint" in me.attributes:
            me.attributes.remove(me.attributes["tint"])
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_apply=True,
        export_texcoords=True, export_normals=True, export_materials="EXPORT", export_image_format="NONE",
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_extras=False,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=position_bits, export_draco_normal_quantization=8,
        export_draco_texcoord_quantization=12, export_draco_color_quantization=8,
    )
    tris = sum(len(m.loop_triangles) or sum(len(p.vertices) - 2 for p in m.polygons) for m in bpy.data.meshes)
    print(f"EXPORTED {path.name}: {path.stat().st_size/1e6:.2f} MB, {tris} triangles, {len(bpy.data.objects)} nodes", flush=True)
    sys.stdout.flush()
