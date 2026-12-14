"""Pipeline test : prouve que Blender tourne en headless, rend un PNG transparent
avec caméra orthographique front + lumière, au style toxique vert de l'Hydre.
Usage : blender --background --python pipeline_test.py
"""
import bpy, math, os

OUT = os.path.join(os.path.dirname(__file__), "..", "renders", "pipeline_test.png")
OUT = os.path.abspath(OUT)

# --- reset scene ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# --- render engine : EEVEE Next (rapide, bloom/emission) ---
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'   # tonemap doux

# --- matériaux helpers ---
def mat_armor():
    m = bpy.data.materials.new("armor"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.09, 0.18, 0.07, 1)  # vert sombre
    b.inputs["Metallic"].default_value = 0.75
    b.inputs["Roughness"].default_value = 0.38
    return m

def mat_emit(color, strength):
    m = bpy.data.materials.new("emit"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1); e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m

# --- corps hexagonal armuré + coeur émissif (placeholder Hydre) ---
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.3, depth=0.6, location=(0,0,0))
body = bpy.context.object; body.rotation_euler[0] = math.radians(90)
body.data.materials.append(mat_armor())

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.55, location=(0,-0.35,0))
core = bpy.context.object; core.data.materials.append(mat_emit((0.5,1.0,0.42), 7.0))

# --- caméra orthographique, front, léger plongé (le joueur est en bas) ---
cam_data = bpy.data.cameras.new("cam"); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 4.0
cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam)
cam.location = (0, -6, 1.1); cam.rotation_euler = (math.radians(80), 0, 0)
scene.camera = cam

# --- lumières : key froide + rim vert ---
key = bpy.data.lights.new("key", 'AREA'); key.energy = 400; key.size = 5
ko = bpy.data.objects.new("key", key); ko.location=(-3,-4,4); ko.rotation_euler=(math.radians(55),0,math.radians(-35)); scene.collection.objects.link(ko)
rim = bpy.data.lights.new("rim", 'AREA'); rim.energy = 300; rim.size = 4; rim.color=(0.4,1.0,0.4)
ro = bpy.data.objects.new("rim", rim); ro.location=(3,2,2); ro.rotation_euler=(math.radians(110),0,math.radians(30)); scene.collection.objects.link(ro)

scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("RENDERED ->", OUT)
