"""HYDRE 3D — production des etats d'ATTAQUE/MORT (bakes) + anchors etendu.
CABRAGE (12 one-shot), CRACHAT (8), SOUFFLE_ARM (13), SOUFFLE_LOOP (12),
GAZ (12 one-shot), MORT (24 one-shot). Memes camera/bodyCenter/format que le coeur.
Mouth anchors calcules PAR FRAME (origine des attaques).
Usage : blender --background --python hydre_states.py
"""
import bpy, math, os, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

HERE=os.path.dirname(__file__)
BLEND=os.path.abspath(os.path.join(HERE,"..","src","hydre.blend"))
ODIR =os.path.abspath(os.path.join(HERE,"..","renders","sheets")); TMP=os.path.join(ODIR,"_tmp")
os.makedirs(TMP,exist_ok=True)
CELL=512
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=CELL; scene.render.resolution_y=CELL; scene.render.film_transparent=True
cam=scene.camera; cam.location=(0.0,-7.6,4.0); cam.rotation_euler=(math.radians(62),0,0); cam.data.ortho_scale=8.4
SCALE=CELL/cam.data.ortho_scale
arm=bpy.data.objects["hydre_arm"]
for pb in arm.pose.bones: pb.rotation_mode='XYZ'
NECK_PHASE={"C":0.0,"L":2.1,"R":4.2}

core=bpy.data.objects.get("core"); hot=bpy.data.objects.get("core_hot"); glow=bpy.data.objects.get("core_glow")
body=bpy.data.objects.get("body"); ring=bpy.data.objects.get("ring"); alv=bpy.data.objects.get("alveole")
mouths={n:bpy.data.objects.get(f"mouth_{n}") for n in ("C","L","R")}
REST={o.name:(tuple(o.scale),tuple(o.location)) for o in [core,hot,glow,body,ring,alv]+list(mouths.values()) if o}

def reset():
    for pb in arm.pose.bones: pb.rotation_euler=(0,0,0)
    for o in [core,hot,glow,body,ring,alv]+list(mouths.values()):
        if o: o.scale=REST[o.name][0]; o.location=REST[o.name][1]

def smoothstep(k): return 0.5-0.5*math.cos(max(0,min(1,k))*math.pi)
def rear(idx): return (-0.06 if idx<2 else -0.13*(idx-1))

# ---- poses ; chacune renvoie None, agit sur les os + objets ----
def repos_bend(idx): return 0.11*idx

def p_cabrage(fr,N):
    k=fr/(N-1); e=smoothstep(k); ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        start=repos_bend(idx)            # part de la pose a l'affut
        tgt=rear(idx)                    # vers la pose dressee
        val=start*(1-e)+tgt*e
        pb.rotation_euler=(val+(1-e)*0.04*math.sin(ph-idx*0.5),0,0.05*math.sin(ph+NECK_PHASE[nm])*(0.4+0.6*e))

def p_crachat(fr,N):
    # jab rapide des 3 tetes vers l'avant/bas puis retour ; gueule qui enfle
    k=fr/(N-1); jab=math.sin(k*math.pi)       # 0->1->0
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        base=repos_bend(idx)
        f=(jab*0.14*(idx-1)) if idx>=2 else 0
        pb.rotation_euler=(base+f,0,0.04*math.sin(ph+NECK_PHASE[nm]))
    for n,mo in mouths.items():
        if mo: mo.scale=tuple(s*(1+1.1*jab) for s in REST[mo.name][0])

def p_souffle_arm(fr,N):
    # armement : tete centrale recule (windup), gueule charge ; laterales basses
    k=fr/(N-1); e=smoothstep(k); ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        if nm=="C":
            pb.rotation_euler=(rear(idx)*e - 0.10*(idx-1 if idx>=2 else 0)*e, 0, 0)
        else:
            pb.rotation_euler=(repos_bend(idx)+0.03*e,0,0.04*math.sin(ph+NECK_PHASE[nm]))
    mo=mouths["C"]
    if mo: mo.scale=tuple(s*(1+1.6*e) for s in REST[mo.name][0])

def p_souffle_loop(fr,N):
    # souffle : tete centrale penchee en avant, gueule ouverte, legere tremblote (boucle)
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        if nm=="C":
            pb.rotation_euler=(0.14*(idx-1 if idx>=2 else 0)+0.02*math.sin(ph*3),0,0.015*math.sin(ph*4))
        else:
            pb.rotation_euler=(repos_bend(idx),0,0.04*math.sin(ph+NECK_PHASE[nm]))
    mo=mouths["C"]
    if mo: mo.scale=tuple(s*(2.4+0.3*math.sin(ph*3)) for s in REST[mo.name][0])

def p_gaz(fr,N):
    # le corps GONFLE puis relache (one-shot) ; tetes ecartees
    k=fr/(N-1); sw=math.sin(k*math.pi)
    ph=2*math.pi*fr/N
    for o in [body,ring,alv,core,glow,hot]:
        if o: o.scale=tuple(s*(1+0.28*sw) for s in REST[o.name][0])
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        out=0.10*sw*(1 if nm=="R" else -1 if nm=="L" else 0)
        pb.rotation_euler=(repos_bend(idx),0,out*idx*0.3+0.03*math.sin(ph+NECK_PHASE[nm]))

def p_mort(fr,N):
    # agonie : les cous s'affaissent vers l'avant/bas, tetes qui pendent, coeur qui s'eteint
    k=fr/(N-1); e=smoothstep(k)
    wob=(1-e)*0.08*math.sin(fr*0.9)    # soubresauts au debut
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        droop=0.30*idx*e                # s'effondre vers l'avant
        pb.rotation_euler=(repos_bend(idx)+droop+wob, 0, (1-e)*0.05*math.sin(fr*0.7+NECK_PHASE[nm]))
    for o in [core,hot,glow]:
        if o: o.scale=tuple(s*max(0.05,(1-e)) for s in REST[o.name][0])  # le coeur s'eteint

STATES=[("cabrage",p_cabrage,12,False),("crachat",p_crachat,8,False),
        ("souffle_arm",p_souffle_arm,13,False),("souffle_loop",p_souffle_loop,12,True),
        ("gaz",p_gaz,12,False),("mort",p_mort,24,False)]

ANCHORS_ONLY = (os.environ.get("ANCHORS_ONLY")=="1")   # recalcule les ancres sans re-rendre

def proj(w):
    co=world_to_camera_view(scene,cam,Vector(w)); return [round(co.x*CELL,1),round((1-co.y)*CELL,1)]

def mouth_pos(n):
    """position REELLE de la gueule APRES pose : les sommets sont skinnes a l'os de la tete,
    donc on transporte la position rest de la gueule par (pose @ rest^-1) de l'os tip."""
    mo=mouths[n]
    if not mo: return [0,0,0]
    tip=f"n_{n}_6"
    pb=arm.pose.bones.get(tip); bone=arm.data.bones.get(tip)
    rest_world=Vector(REST[mo.name][1])
    if not pb or not bone: return list(rest_world)
    Minv=arm.matrix_world.inverted()
    P_arm_rest=Minv@rest_world
    P_arm_posed=pb.matrix@bone.matrix_local.inverted()@P_arm_rest
    return list(arm.matrix_world@P_arm_posed)

anchors=json.load(open(os.path.join(ODIR,"anchors.json")))  # etend l'existant
for sname,posef,N,loop in STATES:
    files=[]; mouth_frames=[]
    for fr in range(N):
        reset(); posef(fr,N); bpy.context.view_layer.update()
        fp=os.path.join(TMP,f"{sname}_{fr:02d}.png"); scene.render.filepath=fp
        if not ANCHORS_ONLY: bpy.ops.render.render(write_still=True)
        files.append(os.path.basename(fp))
        mouth_frames.append({"mouth0":proj(mouth_pos("C")),"mouth1":proj(mouth_pos("L")),"mouth2":proj(mouth_pos("R"))})
    anchors["states"][sname]={"frames":N,"loop":loop,"bodyCenter":proj((0,0,0)),"heart":proj((0,-0.5,0)),
        "headR":round(0.5*SCALE,1),"sheet":f"hydre-{sname}.png","frame_files":files,"mouth_per_frame":mouth_frames}
    print("STATE",sname,N)
json.dump(anchors,open(os.path.join(ODIR,"anchors.json"),"w"),indent=2,ensure_ascii=False)
print("ANCHORS updated")
