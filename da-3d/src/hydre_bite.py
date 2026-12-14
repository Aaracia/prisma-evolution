"""HYDRE 3D — planches de MORSURE (plongee tete+cou isolee) vers le joueur.
5 angles (-60/-30/0/+30/+60), 10 frames : visee->plongee qui s'allonge->claquement->retour.
Cellule 512x1024 (portrait) pour une VRAIE portee : pivot haut (~y150), cou jusqu'a ~670px.
px/unit IDENTIQUE au corps (sensor_fit HORIZONTAL, ortho 8.4 -> 60.95 px/u) => tete meme taille.
Ancres : rootPivot (socle planche), gueule/longueur de cou par frame + SOCLES des 3 tetes (cellule corps).
Usage : blender --background --python hydre_bite.py   (TEST_ONE=1 pour l'angle 0 seul)
"""
import bpy, math, os, json
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

HERE=os.path.dirname(__file__)
BLEND=os.path.abspath(os.path.join(HERE,"..","src","hydre.blend"))
ODIR =os.path.abspath(os.path.join(HERE,"..","renders","sheets")); TMP=os.path.join(ODIR,"_tmp")
os.makedirs(TMP,exist_ok=True)
CW,CH=1408,1024   # large : la gueule a +/-60 part a ~542px du pivot -> besoin ~1325px de large
TEST_ONE=(os.environ.get("TEST_ONE")=="1")
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=CW; scene.render.resolution_y=CH; scene.render.film_transparent=True
cam=scene.camera; cam.location=(0.0,-7.6,4.0); cam.rotation_euler=(math.radians(62),0,0)
cam.data.ortho_scale=23.10; cam.data.sensor_fit='HORIZONTAL'  # ortho->largeur 1408 => 60.95 px/u (comme le corps)
SCALE=CW/cam.data.ortho_scale   # 60.95 px/unit (comme le corps) -> tete meme taille
M_ARMOR=bpy.data.materials.get("armor")
arm=bpy.data.objects["hydre_arm"]

S=Vector((0.0,-0.10,0.90))      # socle du cou central
D0=Vector((0.0,-0.75,-0.66)).normalized()   # vers le joueur (bas)
cam_fwd=(Vector((0,0,0))-cam.location).normalized()
def Ddir(th): return (Quaternion(cam_fwd,math.radians(th))@D0).normalized()

# calibrer le shift vertical pour poser le socle vers y=150 (pivot haut -> place pour la plongee)
def rooty(sh):
    cam.data.shift_y=sh; bpy.context.view_layer.update()
    return (1-world_to_camera_view(scene,cam,S).y)*CH
best=0.0
for i in range(-40,41):
    sh=i*0.02
    if abs(rooty(sh)-147)<abs(rooty(best)-147): best=sh
cam.data.shift_y=best; bpy.context.view_layer.update()

# tete centrale : retirer skinning/parent, placement direct par matrice
HEAD_PREF=["head_C","jaw_C","mouth_C","tooth_C","horn_C","eye_C","eyeglow_C"]
head_parts=[o for o in bpy.data.objects if any(o.name.startswith(p) for p in HEAD_PREF)]
TIPC=Vector((0.0,-1.0,3.45))
for o in head_parts:
    for m in list(o.modifiers):
        if m.type=='ARMATURE': o.modifiers.remove(m)
    mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
REST={o:o.matrix_world.copy() for o in head_parts}
HS=1.5
SABOUT=(Matrix.Translation(TIPC)@Matrix.Diagonal((HS,HS,HS,1.0)).to_4x4()@Matrix.Translation(-TIPC))
F_REST=Vector((0.0,-0.8,-0.5)).normalized()
def place_head(T):
    Tr=Matrix.Translation(T-TIPC)
    for o in head_parts: o.matrix_world=Tr@SABOUT@REST[o]

for o in bpy.data.objects:
    if o.type=='MESH': o.hide_render=(o not in head_parts)

def build_neck(S,T):
    n=12; pts=[S*(1-i/n)+T*(i/n) for i in range(n+1)]
    verts=[]; faces=[]; rings=[]; rn=9; r0=0.40; r1=0.17; up=Vector((0,0,1))
    for i,p in enumerate(pts):
        tang=((pts[i+1]-p) if i<len(pts)-1 else (p-pts[i-1])).normalized()
        nrm=(up-tang*up.dot(tang)); nrm=(nrm if nrm.length>1e-4 else Vector((1,0,0))).normalized()
        binm=tang.cross(nrm).normalized(); t=i/(len(pts)-1); r=r0*(1-t)+r1*t; idx=[]
        for a in range(rn):
            ang=2*math.pi*a/rn; idx.append(len(verts)); verts.append(p+nrm*math.cos(ang)*r+binm*math.sin(ang)*r)
        rings.append(idx)
    for k in range(len(rings)-1):
        for a in range(rn):
            a2=(a+1)%rn; faces.append([rings[k][a],rings[k][a2],rings[k+1][a2],rings[k+1][a]])
    me=bpy.data.meshes.new("necktmp"); me.from_pydata(verts,[],faces); me.update()
    for p in me.polygons: p.use_smooth=True
    ob=bpy.data.objects.new("necktmp",me); scene.collection.objects.link(ob)
    if M_ARMOR: ob.data.materials.append(M_ARMOR)
    return ob

# longueurs en UNITES (max ~11u = ~670px) : visee->plongee->claquement->retour
LPROF=[1.5,1.2,4.0,7.5,10.0,11.0,10.6,7.2,4.0,2.2]; N=len(LPROF)
ANGLES=[0] if TEST_ONE else [-60,-30,0,30,60]
def proj(w):
    co=world_to_camera_view(scene,cam,Vector(w)); return [round(co.x*CW,1),round((1-co.y)*CH,1)]

anchors=json.load(open(os.path.join(ODIR,"anchors.json"))); anchors.setdefault("bite",{})
for th in ANGLES:
    D=Ddir(th); files=[]; perframe=[]; key=f"bite{('m' if th<0 else 'p')}{abs(th):02d}"
    for fr in range(N):
        L=LPROF[fr]; T=S+D*L; neck=build_neck(S,T); place_head(T); bpy.context.view_layer.update()
        fp=os.path.join(TMP,f"{key}_{fr:02d}.png"); scene.render.filepath=fp
        bpy.ops.render.render(write_still=True); files.append(os.path.basename(fp))
        perframe.append({"mouth":proj(list(T+F_REST*0.55)),"neckLen_px":round(L*SCALE,1)})
        bpy.data.objects.remove(neck,do_unlink=True)
    anchors["bite"][key]={"angle_deg":th,"frames":N,"loop":False,"cell":[CW,CH],
        "rootPivot":proj(list(S)),"sheet":f"hydre-{key}.png","frame_files":files,"per_frame":perframe,
        "note":"cellule 1408x1024, pivot centre-haut (704,147), px/u=corps ; poser rootPivot au socle de la tete qui mord, +/-15deg en code, etirement borne pour coller la cible"}
    print("BITE",key,th,"root",anchors["bite"][key]["rootPivot"],"maxNeck",max(p["neckLen_px"] for p in perframe))

# --- SOCLES des 3 tetes en px de CELLULE CORPS (512^2, cam corps EXACTE : ortho 8.4, shift 0) ---
scene.render.resolution_x=512; scene.render.resolution_y=512
cam.data.sensor_fit='AUTO'; cam.data.shift_y=0.0; cam.data.ortho_scale=8.4; bpy.context.view_layer.update()
sockets={}
for X in ("C","L","R"):
    pb=arm.pose.bones.get(f"n_{X}_0")
    if pb:
        w=arm.matrix_world@pb.head; co=world_to_camera_view(scene,cam,w)
        sockets[X]=[round(co.x*512,1),round((1-co.y)*512,1)]
for v in ("repos","sansC","sansL","sansR","sansLC","sansLR","sansCR"):
    if v in anchors.get("states",{}): anchors["states"][v]["sockets"]=sockets
print("SOCKETS",sockets)
json.dump(anchors,open(os.path.join(ODIR,"anchors.json"),"w"),indent=2,ensure_ascii=False)
print("ANCHORS updated (bite 512x1024 + sockets)")
