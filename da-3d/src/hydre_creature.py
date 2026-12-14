"""HYDRE 3D complete par PROJECTION — corps + 3 cous + 3 tetes.
Construit une geometrie simple dont les parties occupent les bonnes zones de la
vue d'ensemble Codex (vue de face), projette l'image en emission + masque alpha
(fond noir -> transparent), rend statique pour valider l'alignement.
blender --background --python hydre_creature.py
"""
import bpy, math, os
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); os.makedirs(OUT,exist_ok=True)
IMG="/Users/melty/Documents/projet_dev/geo-swarm-jeu/da-revue/concept-hydre-3d/hydre-ensemble-3tetes.png"

# ---- scene neuve ----
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=900; scene.render.resolution_y=1125
scene.render.film_transparent=True
scene.view_settings.view_transform='Standard'
try: scene.eevee.taa_render_samples=48
except Exception: pass
w=bpy.data.worlds.new("w"); scene.world=w; w.use_nodes=True
w.node_tree.nodes["Background"].inputs[0].default_value=(0,0,0,1)

def newobj(name,verts,faces):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    for p in me.polygons: p.use_smooth=True
    ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob); return ob

def tube(name,pts,segs=18):
    """pts: list of (x,y,z,r). ellipse ronde par anneau, caps fan."""
    V=[]; F=[]; rings=[]
    for (x,y,z,r) in pts:
        bi=len(V)
        for k in range(segs):
            a=2*math.pi*k/segs
            V.append((x+math.cos(a)*r, y+math.sin(a)*r*0.9, z+math.sin(a)*r*0.0))  # anneau dans plan X,Y? -> on veut tube le long de Z/chemin
        rings.append(list(range(bi,bi+segs)))
    # relie
    for i in range(len(rings)-1):
        for k in range(segs):
            k2=(k+1)%segs
            F.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
    return newobj(name,V,F)

def blob(name,center,scale,rot=(0,0,0),nseg=22,nring=14):
    cx,cy,cz=center; sx,sy,sz=scale
    R=Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[1],4,'Y')@Matrix.Rotation(rot[0],4,'X')
    V=[]; F=[]
    for i in range(nring+1):
        th=math.pi*i/nring
        for j in range(nseg):
            ph=2*math.pi*j/nseg
            p=Vector((math.sin(th)*math.cos(ph)*sx, math.sin(th)*math.sin(ph)*sy, math.cos(th)*sz))
            p=R@p; V.append((cx+p.x,cy+p.y,cz+p.z))
    for i in range(nring):
        for j in range(nseg):
            j2=(j+1)%nseg
            a=i*nseg+j; b=i*nseg+j2; c=(i+1)*nseg+j2; d=(i+1)*nseg+j
            F.append([a,b,c,d])
    return newobj(name,V,F)

parts=[]
# ---- CORPS (dome aplati, bombe vers la camera -Y) ----
body=blob("body",(0,-0.2,1.35),(1.78,1.15,1.55),nseg=30,nring=20); parts.append(body)
# ---- COUS (chemins) : anneaux dans le plan perpendiculaire au chemin facon tube vertical ----
def neck(name,pts,segs=16):
    V=[]; F=[]; rings=[]
    for i,(x,y,z,r) in enumerate(pts):
        # direction tangente
        if i<len(pts)-1: nx,ny,nz,_=pts[i+1]
        else: nx,ny,nz,_=pts[i-1] if i>0 else (x,y,z+1,0)
        t=Vector((nx-x,ny-y,nz-z));
        if t.length<1e-6: t=Vector((0,0,1))
        t.normalize()
        up=Vector((1,0,0)); u=(up-t*up.dot(t));
        if u.length<1e-5: u=Vector((0,1,0))
        u.normalize(); v=t.cross(u).normalized()
        bi=len(V)
        for k in range(segs):
            a=2*math.pi*k/segs
            p=Vector((x,y,z))+u*(math.cos(a)*r)+v*(math.sin(a)*r)
            V.append((p.x,p.y,p.z))
        rings.append(list(range(bi,bi+segs)))
    for i in range(len(rings)-1):
        for k in range(segs):
            k2=(k+1)%segs
            F.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
    return newobj(name,V,F)

nkC=neck("neckC",[(0,-0.3,2.3,0.6),(0.02,-0.6,2.8,0.5),(0.04,-0.85,3.3,0.42),(0.02,-0.95,3.75,0.36)]); parts.append(nkC)
nkL=neck("neckL",[(-0.45,-0.25,2.25,0.56),(-0.85,-0.45,2.7,0.47),(-1.25,-0.6,3.05,0.4),(-1.55,-0.68,3.35,0.34)]); parts.append(nkL)
nkR=neck("neckR",[(0.55,-0.2,2.15,0.54),(0.9,-0.38,2.55,0.45),(1.2,-0.5,2.85,0.38),(1.42,-0.58,3.1,0.33)]); parts.append(nkR)
# ---- TETES (blobs orientes vers leur direction de regard) ----
hC=blob("headC",(0.02,-1.05,4.05),(0.5,0.6,0.46),rot=(math.radians(18),0,0),nseg=22,nring=14); parts.append(hC)
hL=blob("headL",(-1.78,-0.75,3.55),(0.62,0.42,0.42),rot=(0,0,math.radians(28)),nseg=22,nring=14); parts.append(hL)
hR=blob("headR",(1.62,-0.65,3.25),(0.6,0.42,0.42),rot=(0,0,math.radians(-26)),nseg=22,nring=14); parts.append(hR)

# ---- CAMERA de face ----
cam_d=bpy.data.cameras.new("cam"); cam=bpy.data.objects.new("cam",cam_d); scene.collection.objects.link(cam); scene.camera=cam
cam.location=(0,-11,2.05); cam_d.lens=55; cam_d.sensor_fit='VERTICAL'
look=Vector((0,0,2.05))-cam.location; cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look.to_track_quat('-Z','Y')
bpy.context.view_layer.update()

# ---- PROJECTION : UV par sommet depuis la camera ----
for o in parts:
    me=o.data; uvl=me.uv_layers.new(name="proj"); me.uv_layers.active=uvl; mw=o.matrix_world
    for loop in me.loops:
        co=mw@me.vertices[loop.vertex_index].co
        ndc=world_to_camera_view(scene,cam,co); uvl.data[loop.index].uv=(ndc.x,ndc.y)

# ---- MATERIAU emission + alpha (fond noir -> transparent) ----
img=bpy.data.images.load(IMG)
pm=bpy.data.materials.new("proj"); pm.use_nodes=True; nt=pm.node_tree; n=nt.nodes; L=nt.links
for nd in list(n): n.remove(nd)
uv=n.new("ShaderNodeUVMap"); uv.uv_map="proj"
tex=n.new("ShaderNodeTexImage"); tex.image=img; tex.extension='EXTEND'
emi=n.new("ShaderNodeEmission"); bw=n.new("ShaderNodeRGBToBW")
msk=n.new("ShaderNodeMath"); msk.operation='GREATER_THAN'; msk.inputs[1].default_value=0.03
transp=n.new("ShaderNodeBsdfTransparent"); mix=n.new("ShaderNodeMixShader"); out=n.new("ShaderNodeOutputMaterial")
L.new(uv.outputs["UV"],tex.inputs["Vector"]); L.new(tex.outputs["Color"],emi.inputs["Color"])
L.new(tex.outputs["Color"],bw.inputs["Color"]); L.new(bw.outputs["Val"],msk.inputs[0])
L.new(msk.outputs["Value"],mix.inputs["Fac"]); L.new(transp.outputs["BSDF"],mix.inputs[1]); L.new(emi.outputs["Emission"],mix.inputs[2])
L.new(mix.outputs["Shader"],out.inputs["Surface"])
try: pm.blend_method='HASHED'
except Exception: pass
try: pm.surface_render_method='DITHERED'
except Exception: pass
for o in parts:
    o.data.materials.clear(); o.data.materials.append(pm)

scene.render.filepath=os.path.join(OUT,"creature_static.png")
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,"hydre_creature.blend"))
print("CREATURE static OK")
