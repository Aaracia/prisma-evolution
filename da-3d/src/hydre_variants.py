"""HYDRE 3D — variantes de REPOS avec 1 ou 2 tetes RETIREES (pour la morsure 3D permanente).
6 variantes : sansC, sansL, sansR, sansLC, sansLR, sansCR.
POSE IDENTIQUE a hydre-repos (meme formule, meme pulse) -> bascule repos<->repos-sans-X sans saut.
Usage : blender --background --python hydre_variants.py
"""
import bpy, math, os, json
HERE=os.path.dirname(__file__)
BLEND=os.path.abspath(os.path.join(HERE,"..","src","hydre.blend"))
ODIR =os.path.abspath(os.path.join(HERE,"..","renders","sheets")); TMP=os.path.join(ODIR,"_tmp")
os.makedirs(TMP,exist_ok=True); CELL=512
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=CELL; scene.render.resolution_y=CELL; scene.render.film_transparent=True
cam=scene.camera; cam.location=(0.0,-7.6,4.0); cam.rotation_euler=(math.radians(62),0,0); cam.data.ortho_scale=8.4
arm=bpy.data.objects["hydre_arm"]
for pb in arm.pose.bones: pb.rotation_mode='XYZ'
NECK_PHASE={"C":0.0,"L":2.1,"R":4.2}
core=bpy.data.objects.get("core"); hot=bpy.data.objects.get("core_hot"); glow=bpy.data.objects.get("core_glow")
core_rest=tuple(core.scale); glow_rest=tuple(glow.scale); hot_rest=tuple(hot.scale)
CORE_AMP=0.06  # identique a hydre_sheets repos

def pose_repos(fr,N):   # COPIE EXACTE de hydre_sheets.pose_repos
    ph=2*math.pi*fr/N
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        tr=ph-idx*0.55; lean=0.11*idx
        pb.rotation_euler=(lean+0.09*math.sin(tr),0.0,0.11*math.sin(tr+NECK_PHASE[nm]))
    p=1.0+CORE_AMP*math.sin(ph)
    core.scale=tuple(s*p for s in core_rest)
    glow.scale=tuple(s*(1.0+CORE_AMP*1.4*math.sin(ph)) for s in glow_rest)
    hot.scale =tuple(s*(1.0+CORE_AMP*1.6*math.sin(ph)) for s in hot_rest)

def head_objs(X):
    pref=[f"neck_{X}",f"head_{X}",f"jaw_{X}",f"mouth_{X}",f"tooth_{X}",f"horn_{X}",f"eye_{X}",f"eyeglow_{X}",f"plate_{X}_"]
    out=[]
    for o in bpy.data.objects:
        for p in pref:
            if o.name.startswith(p): out.append(o); break
    return out

VARIANTS={"sansC":["C"],"sansL":["L"],"sansR":["R"],"sansLC":["L","C"],"sansLR":["L","R"],"sansCR":["C","R"]}
N=12
anchors=json.load(open(os.path.join(ODIR,"anchors.json")))
for vname,hide_heads in VARIANTS.items():
    # reset visibilite
    for o in bpy.data.objects: o.hide_render=False
    for X in hide_heads:
        for o in head_objs(X): o.hide_render=True
    files=[]
    for fr in range(N):
        pose_repos(fr,N); bpy.context.view_layer.update()
        fp=os.path.join(TMP,f"{vname}_{fr:02d}.png"); scene.render.filepath=fp
        bpy.ops.render.render(write_still=True); files.append(os.path.basename(fp))
    anchors["states"][vname]={"frames":N,"loop":True,"bodyCenter":[256.0,253.8],"heart":[256.0,268.1],
        "headR":round(CELL/cam.data.ortho_scale*0.5,1),"sheet":f"hydre-{vname}.png","frame_files":files,
        "sync":"repos","hidden_heads":hide_heads}
    print("VARIANT",vname,hide_heads)
json.dump(anchors,open(os.path.join(ODIR,"anchors.json"),"w"),indent=2,ensure_ascii=False)
print("ANCHORS updated")
