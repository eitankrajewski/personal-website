# Ex Nihilo Outcast Blue Extrait, built from the product photo.
# Run: blender -b --factory-startup --python models/outcast_blue.py -- assets/models/outcast-blue.glb
# Blender is Z-up with the label facing -Y; the glTF export turns that into Y-up facing +Z.
import bpy, bmesh, math, sys
from mathutils import Vector

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)

PX = 0.17 / 517  # metres per pixel of the 494x619 photo (cap top to base = 517 px)
def px(v): return v * PX

def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m
MATS = {n: material(n) for n in ("glass", "gold", "gold-cap", "label")}

def block(name, w, d, h, z0, rounds, mat):
    """A box with its vertical, top and bottom edges bevelled: rounds = [(which, width, segments)]."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h + z0 + h / 2))
    for which, width, segs in rounds:
        bm.edges.ensure_lookup_table()
        if which == "vertical":
            edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6]
        else:
            zt = z0 + h if which == "top" else z0
            edges = [e for e in bm.edges if all(abs(v.co.z - zt) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=edges, offset=width, segments=segs, profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(MATS[mat])
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(32))
    return ob

def wrap_uv(ob, z0, h):
    """u runs once round the sides, v up the height; top faces sit in the plain band at v = 0."""
    me = ob.data; uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = math.atan2(co.x, -co.y) / (2 * math.pi) + 0.5
            uv.data[li].uv = (u, 0.02 if p.normal.z > 0.6 else (co.z - z0) / h)

# body: thick navy glass slab, flat chamfers down the corners and round the foot
BW, BD, BH = px(180), px(112), px(357)
block("body", BW, BD, BH, 0, [("vertical", px(10), 1), ("bottom", px(5), 1), ("top", px(3), 2)], "glass")

# polished collar and the engraved cap
CH, KW, KD, KH = px(25), px(130), px(96), px(135)
block("collar", px(108), px(78), CH, BH, [("vertical", px(10), 4), ("top", px(2), 2)], "gold")
cap = block("cap", KW, KD, KH, BH + CH, [("vertical", px(16), 6), ("top", px(10), 5), ("bottom", px(2), 1)], "gold-cap")
wrap_uv(cap, BH + CH, KH)

# label: a flat print on the front face, uv 0..1
LW, LH, LZ = px(141), px(188), px(168)
me = bpy.data.meshes.new("label")
y = -BD / 2 - 0.00015
me.from_pydata([(-LW / 2, y, LZ - LH / 2), (LW / 2, y, LZ - LH / 2), (LW / 2, y, LZ + LH / 2), (-LW / 2, y, LZ + LH / 2)], [], [(0, 1, 2, 3)])
uv = me.uv_layers.new(name="UVMap")
for li, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = c
me.materials.append(MATS["label"])
ob = bpy.data.objects.new("label", me); bpy.context.collection.objects.link(ob)

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_normals=True, export_texcoords=True, export_materials="EXPORT", export_apply=True)
print("exported", out, "height", round(BH + CH + KH, 4))
