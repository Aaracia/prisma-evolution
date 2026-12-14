"""HYDRE 3D — TEST de PROJECTION de l'art IA sur le modele 3D.
Projette le concept IA (tete necrotique B) depuis une camera sur la geometrie 3D
(UV de projection cuites par sommet), en EMISSION (garde l'eclairage de l'image).
Rend l'angle de projection + une legere rotation => le detail IA suit la 3D qui bouge.
Usage : blender --background --python hydre_project.py
"""
import bpy, math, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

HERE=os.path.dirname(__file__)
BLEND=os.path.join(HERE,"hydre_head_hd2.blend")
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); TMP=os.path.join(OUT,"_proj"); os.makedirs(TMP,exist_ok=True)
IMG=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","da-revue","concept-hydre-3d","hydre-tete-variante-B.png")
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
# aspect ~ image B (1024x1536 => 2:3)
scene.render.resolution_x=760; scene.render.resolution_y=1140
scene.view_settings.view_transform='Standard'
scene.eevee.taa_render_samples=48
# monde noir (l'image porte sa propre lumiere)
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(0,0,0,1)
# enleve toutes les lampes (emission = pas besoin)
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o,do_unlink=True)

# --- camera de PROJECTION : cadre la tete, museau vers la gauche (comme B) ---
cam=scene.camera
cam.location=(3.5,-3.1,0.5)
look=Vector((0.75,0,-0.25))-cam.location
cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look.to_track_quat('-Z','Y')
cam.data.lens=58; cam.data.sensor_fit='VERTICAL'
bpy.context.view_layer.update()

# --- regroupe la tete sous un empty (pour l'animer apres projection) ---
head=[o for o in bpy.data.objects if o.type=='MESH']
root=bpy.data.objects.new("ROOT",None); scene.collection.objects.link(root); root.location=(0.4,0,0); root.rotation_mode='XYZ'
for o in head:
    mw=o.matrix_world.copy(); o.parent=root; o.matrix_world=mw

# --- cuit les UV de PROJECTION (par sommet, depuis la camera) ---
for o in head:
    me=o.data
    uvl=me.uv_layers.get("proj") or me.uv_layers.new(name="proj")
    me.uv_layers.active=uvl
    mw=o.matrix_world
    for loop in me.loops:
        co=mw@me.vertices[loop.vertex_index].co
        ndc=world_to_camera_view(scene,cam,co)
        uvl.data[loop.index].uv=(ndc.x,ndc.y)

# --- materiau EMISSION = image IA projetee + ALPHA = fond noir de l'image (masque silhouette) ---
img=bpy.data.images.load(IMG)
pm=bpy.data.materials.new("proj"); pm.use_nodes=True; nt=pm.node_tree; n=nt.nodes; L=nt.links
for nd in list(n): n.remove(nd)
uv=n.new("ShaderNodeUVMap"); uv.uv_map="proj"
tex=n.new("ShaderNodeTexImage"); tex.image=img; tex.extension='EXTEND'
emi=n.new("ShaderNodeEmission")
bw=n.new("ShaderNodeRGBToBW")
msk=n.new("ShaderNodeMath"); msk.operation='GREATER_THAN'; msk.inputs[1].default_value=0.035  # fond noir -> 0
transp=n.new("ShaderNodeBsdfTransparent")
mix=n.new("ShaderNodeMixShader")
out=n.new("ShaderNodeOutputMaterial")
L.new(uv.outputs["UV"],tex.inputs["Vector"]); L.new(tex.outputs["Color"],emi.inputs["Color"])
L.new(tex.outputs["Color"],bw.inputs["Color"]); L.new(bw.outputs["Val"],msk.inputs[0])
L.new(msk.outputs["Value"],mix.inputs["Fac"])
L.new(transp.outputs["BSDF"],mix.inputs[1]); L.new(emi.outputs["Emission"],mix.inputs[2])
L.new(mix.outputs["Shader"],out.inputs["Surface"])
try: pm.blend_method='HASHED'
except Exception: pass
try: pm.surface_render_method='DITHERED'
except Exception: pass
for o in head:
    o.data.materials.clear(); o.data.materials.append(pm)

# --- rend : LUNGE cinematique (reste dans l'angle de projection) ---
def sm(a,b,t): t=max(0.0,min(1.0,t)); t=t*t*(3-2*t); return a+(b-a)*t
BASE=Vector(root.location); N=60; files=[]
for f in range(N):
    sway=Vector((0,0,0)); yaw=math.radians(2.5*math.sin(f*0.33)); nod=math.radians(2*math.sin(f*0.5))
    if f<18:      # idle respire
        loc=Vector((0,0,0)); pitch=0.0
    elif f<30:    # armement (recule/haut, anticipation)
        t=(f-18)/12.0; loc=Vector((sm(0,-0.35,t),0,sm(0,0.35,t))); pitch=math.radians(sm(0,-16,t))
    elif f<42:    # avancee menacante (modere -> la projection reste nette)
        t=(f-30)/12.0; tt=t*t*(3-2*t)
        loc=Vector((sm(-0.35,0.5,tt),sm(0,-0.32,tt),sm(0.35,-0.28,tt))); pitch=math.radians(sm(-16,13,tt))
    elif f<48:    # tenue + leger overshoot
        t=(f-42)/6.0; ov=0.06*math.sin(t*math.pi*2)*(1-t)
        loc=Vector((0.5+ov,-0.32,-0.28)); pitch=math.radians(13+ov*14)
    else:         # recul amorti
        t=(f-48)/12.0; e=t*t*(3-2*t)
        loc=Vector((sm(0.5,0,e),sm(-0.32,0,e),sm(-0.28,0,e))); pitch=math.radians(sm(13,0,e))
    root.location=BASE+loc
    root.rotation_euler=(0,pitch+nod,yaw)
    bpy.context.view_layer.update()
    fp=os.path.join(TMP,f"proj_{f:03d}.png"); scene.render.filepath=fp
    bpy.ops.render.render(write_still=True); files.append(fp)
print("PROJ frames",len(files))
