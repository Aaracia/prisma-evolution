"""HYDRE 3D — production des PLANCHES d'etat (sprite-sheets) + JSON d'ancres.
Lot test : REPOS (12f boucle), CABRAGE (12f one-shot), COEUR-A-NU (12f boucle).
Cellule 512x512, fond alpha, vue 3/4 plongee, boss face au joueur, ancre corps constante.
Rend chaque frame en PNG temp -> assemble en bande horizontale (PIL) -> ecrit anchors.json.
Usage : blender --background --python hydre_sheets.py
"""
import bpy, math, os, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

HERE=os.path.dirname(__file__)
BLEND=os.path.abspath(os.path.join(HERE,"..","src","hydre.blend"))
ODIR =os.path.abspath(os.path.join(HERE,"..","renders","sheets"))
TMP  =os.path.join(ODIR,"_tmp"); os.makedirs(TMP,exist_ok=True)
CELL=512

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=CELL; scene.render.resolution_y=CELL
scene.render.film_transparent=True
# --- camera 3/4 plongee (le boss regarde le joueur, vu de dessus-devant) ---
cam=scene.camera
cam.location=(0.0,-7.6,4.0)
cam.rotation_euler=(math.radians(62),0,0)
cam.data.ortho_scale=8.4
SCALE=CELL/cam.data.ortho_scale   # px par unite monde (ortho)

arm=bpy.data.objects["hydre_arm"]
for pb in arm.pose.bones: pb.rotation_mode='XYZ'
NECK_PHASE={"C":0.0,"L":2.1,"R":4.2}

def reset_pose():
    for pb in arm.pose.bones: pb.rotation_euler=(0,0,0)

def pose_repos(fr,N):
    """lurking : les tetes se penchent vers le BAS (vers le joueur) + ondulation ample."""
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        tr=ph-idx*0.55
        lean=0.11*idx                 # flexion avant cumulative -> museau vers le joueur
        pb.rotation_euler=(lean+0.09*math.sin(tr), 0.0, 0.11*math.sin(tr+NECK_PHASE[nm]))

def rear_offset(idx):
    """redressement : le bas se dresse, le haut recule (tetes hautes/en arriere)."""
    base=-0.06 if idx<2 else -0.13*(idx-1)
    return base

def pose_cabrage(fr,N):
    k=fr/(N-1)                      # 0 -> 1 (one-shot)
    ease=0.5-0.5*math.cos(k*math.pi)  # smoothstep
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        sway=(1-ease)*0.05*math.sin(ph-idx*0.5)
        pb.rotation_euler=(rear_offset(idx)*ease, 0.0, sway)

def pose_coeur(fr,N):
    """dressee, le coeur a nu : ondulation plus ample des tetes dressees."""
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        tr=ph-idx*0.4
        pb.rotation_euler=(rear_offset(idx)+0.05*math.sin(tr), 0.0, 0.06*math.sin(tr+NECK_PHASE[nm]))

# (pose_fn, N, amplitude de pulsation du coeur)
STATES=[("repos",pose_repos,12,0.06),("cabrage",pose_cabrage,12,0.05),("coeur",pose_coeur,12,0.16)]
core_obj=bpy.data.objects.get("core"); glow_obj=bpy.data.objects.get("core_glow"); hot_obj=bpy.data.objects.get("core_hot")
core_rest=tuple(core_obj.scale) if core_obj else (1,1,1)
glow_rest=tuple(glow_obj.scale) if glow_obj else (1,1,1)
hot_rest=tuple(hot_obj.scale) if hot_obj else (1,1,1)

def proj(world):
    co=world_to_camera_view(scene,cam,Vector(world))
    return [round(co.x*CELL,1), round((1-co.y)*CELL,1)]

# positions monde des gueules au repos (pour l'ancre mouth)
NECKS=None
def mouth_world(nm):
    # approx : relit depuis les objets 'mouth_<nm>' (origine mesh skinnee ~ au repos)
    ob=bpy.data.objects.get(f"mouth_{nm}")
    return list(ob.matrix_world.translation) if ob else [0,0,0]

anchors={"cell":CELL,"scale_px_per_unit":round(SCALE,2),
         "camera":{"ortho_scale":cam.data.ortho_scale,"loc":list(cam.location),"rot_deg":[round(math.degrees(a),1) for a in cam.rotation_euler]},
         "states":{}}

for sname,posef,N,core_amp in STATES:
    frames=[]
    for fr in range(N):
        reset_pose(); posef(fr,N)
        # pulsation du coeur (echelle du coeur + halo)
        p=1.0+core_amp*math.sin(2*math.pi*fr/N)
        if core_obj: core_obj.scale=tuple(s*p for s in core_rest)
        if glow_obj: glow_obj.scale=tuple(s*(1.0+core_amp*1.4*math.sin(2*math.pi*fr/N)) for s in glow_rest)
        if hot_obj:  hot_obj.scale =tuple(s*(1.0+core_amp*1.6*math.sin(2*math.pi*fr/N)) for s in hot_rest)
        bpy.context.view_layer.update()
        fp=os.path.join(TMP,f"{sname}_{fr:02d}.png"); scene.render.filepath=fp
        bpy.ops.render.render(write_still=True); frames.append(fp)
    # ancres (constantes corps/coeur ; mouths au repos)
    anchors["states"][sname]={
        "frames":N,"loop":(sname!="cabrage"),
        "bodyCenter":proj((0,0,0)),
        "heart":proj((0,-0.5,0)),
        "mouth0":proj(mouth_world("C")),
        "mouth1":proj(mouth_world("L")),
        "mouth2":proj(mouth_world("R")),
        "headR":round(0.5*SCALE,1),
        "sheet":f"hydre-{sname}.png",
        "frame_files":[os.path.basename(x) for x in frames]}
    print("FRAMES ->",sname,N)

with open(os.path.join(ODIR,"anchors.json"),"w") as f:
    json.dump(anchors,f,indent=2,ensure_ascii=False)
print("ANCHORS ->",os.path.join(ODIR,"anchors.json"))
