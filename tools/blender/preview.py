"""Quick Cycles check of a GLB: preview.py <model> <out.png> ex ey ez tx ty tz [node,node...] (app frame, metres)."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
COL = {"brick": (.45, .2, .11), "earth": (.5, .36, .22), "earth_street": (.48, .34, .2), "limestone": (.6, .5, .36), "granite": (.4, .25, .22), "granite_red": (.4, .22, .18),
       "bedrock": (.5, .4, .28), "rough": (.5, .4, .3), "core": (.6, .48, .32), "sphinx": (.6, .46, .28), "wood": (.3, .18, .09), "stone": (.5, .45, .38), "sandstone": (.6, .45, .3)}
name, out, *n = sys.argv[1:]
e, t = [tuple(map(float, n[i:i + 3])) for i in (0, 3)]
only = n[6].split(",") if len(n) > 6 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / "frontend/public/assets/models" / f"{name}.glb"))
for o in bpy.data.objects:
    if o.type == "MESH" and (o.name.startswith("Collision") or (only and not any(o.name.startswith(k) for k in only))):
        o.hide_render = True
for m in bpy.data.materials:
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    a = nt.nodes.new("ShaderNodeVertexColor")
    x = nt.nodes.new("ShaderNodeMixRGB")
    x.blend_type = "MULTIPLY"
    x.inputs[0].default_value = 1
    x.inputs[2].default_value = (*COL.get(m.name.split(".")[0], (.5, .5, .5)), 1)
    nt.links.new(a.outputs[0], x.inputs[1])
    nt.links.new(x.outputs[0], d.inputs[0])
    nt.links.new(d.outputs[0], o.inputs[0])
sc = bpy.context.scene
w = bpy.data.worlds.new("w")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .65, .8, 1)
inside = "interior" in name or name == "science_lab"
w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
L = bpy.data.lights.new("s", "POINT" if inside else "SUN")
L.energy = 120 if inside else 3
lo = bpy.data.objects.new("s", L)
P = lambda p: Vector((p[0], -p[2], p[1]))
lo.location = P(e)
lo.rotation_euler = (0.7, 0.35, 0.6)
sc.collection.objects.link(lo)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
cam.data.lens_unit = "FOV"
cam.data.angle = 1.25
cam.data.clip_end = 5000
cam.location = P(e)
cam.rotation_euler = (P(t) - P(e)).to_track_quat("-Z", "Y").to_euler()
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.engine = "CYCLES"
sc.cycles.samples = 12
sc.render.resolution_x, sc.render.resolution_y = 800, 480
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
