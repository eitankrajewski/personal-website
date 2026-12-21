# Shared helpers for the bottle scripts. Blender is Z-up with the front facing -Y; the glTF export turns that into Y-up facing +Z.
# UVs follow Blender's convention (v = 0 at the bottom); the site reads the textures with flipY = false, so a canvas is drawn top-down.
import bpy, bmesh, math, sys
from mathutils import Vector

def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return sys.argv[sys.argv.index("--") + 1]

MATS = {}
def material(name):
    if name not in MATS:
        MATS[name] = bpy.data.materials.new(name); MATS[name].use_nodes = True
    return MATS[name]

def _obj(name, bm, mat, sharp=32):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(material(mat))
    for p in me.polygons: p.use_smooth = True
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    return ob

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
    return _obj(name, bm, mat)

def lathe(name, prof, mat, segs=64, arc=None, sharp=32):
    """Spin a (r, z) profile, bottom to top, round Z. arc = (a0, a1) in radians from the front, rightwards; default a full turn.
    u runs along the arc, v up the profile's height."""
    a0, a1 = arc or (0, 2 * math.pi)
    full = arc is None
    zs = [z for _, z in prof]; zmin, zh = min(zs), (max(zs) - min(zs)) or 1
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("UVMap")
    n = segs if full else segs + 1
    rings = []
    for r, z in prof:
        if r == 0: rings.append([bm.verts.new((0, 0, z))])
        else: rings.append([bm.verts.new((r * math.sin(a0 + (a1 - a0) * i / segs), -r * math.cos(a0 + (a1 - a0) * i / segs), z)) for i in range(n)])
    for (A, za), (B, zb) in zip(zip(rings, zs), zip(rings[1:], zs[1:])):
        va, vb = (za - zmin) / zh, (zb - zmin) / zh
        for i in range(segs):
            j = (i + 1) % n; ui, uj = i / segs, (i + 1) / segs
            if len(A) == 1 and len(B) == 1: break
            if len(A) == 1: f, uv = bm.faces.new((A[0], B[j], B[i])), [((ui + uj) / 2, va), (uj, vb), (ui, vb)]
            elif len(B) == 1: f, uv = bm.faces.new((A[i], A[j], B[0])), [(ui, va), (uj, va), ((ui + uj) / 2, vb)]
            else: f, uv = bm.faces.new((A[i], A[j], B[j], B[i])), [(ui, va), (uj, va), (uj, vb), (ui, vb)]
            for l, c in zip(f.loops, uv): l[uvl].uv = c
    return _obj(name, bm, mat, sharp)

def wrap_uv(ob, z0, h):
    """u runs once round the sides (front at u = 0.5), v up the height; top faces sit in the band at v = 0.02."""
    me = ob.data; uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = math.atan2(co.x, -co.y) / (2 * math.pi) + 0.5
            uv.data[li].uv = (u, 0.02 if p.normal.z > 0.6 else (co.z - z0) / h)

def box_uv(ob, z0, h, w, d):
    """Planar UVs per side, so each face shows the whole image upright."""
    me = ob.data; uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        n = p.normal
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if abs(n.x) > abs(n.y): u = co.y / d + 0.5 if n.x > 0 else 0.5 - co.y / d
            else: u = co.x / w + 0.5 if n.y < 0 else 0.5 - co.x / w
            uv.data[li].uv = (u, (co.z - z0) / h)

def label_quad(name, w, h, zc, y, mat):
    """A flat print just proud of a front face at y, uv 0..1."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, y, zc - h / 2), (w / 2, y, zc - h / 2), (w / 2, y, zc + h / 2), (-w / 2, y, zc + h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for li, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = c
    me.materials.append(material(mat))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

def export(out):
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_normals=True, export_texcoords=True, export_materials="EXPORT", export_apply=True)
    zs = [(ob.matrix_world @ Vector(c)).z for ob in bpy.data.objects for c in ob.bound_box]
    print("exported", out, "height", round(max(zs) - min(zs), 4))
