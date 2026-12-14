"""HYDRE 3D — anim : ondulation (idle) + CABRAGE/FRAPPE (le move signature).
Pose les os par formule, rend la sequence. Demontre un vrai cycle d'attaque.
Usage : blender --background --python hydre_anim.py
"""
import bpy, math, os
BLEND=os.path.abspath(os.path.join(os.path.dirname(__file__),"..","src","hydre.blend"))
ADIR =os.path.abspath(os.path.join(os.path.dirname(__file__),"..","renders","anim"))
os.makedirs(ADIR,exist_ok=True)
for f in os.listdir(ADIR):
    if f.endswith(".png"): os.remove(os.path.join(ADIR,f))
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=460; scene.render.resolution_y=460
arm=bpy.data.objects["hydre_arm"]
for pb in arm.pose.bones: pb.rotation_mode='XYZ'

NECK_PHASE={"C":0.0,"L":2.1,"R":4.2}
N=30
A=0.05; B=0.07           # sway de base
def strike(fr):
    """windup (recul) 9-15 puis FRAPPE 15-22, sinon 0."""
    if 9<=fr<15:  return -0.55*math.sin((fr-9)/6*math.pi)
    if 15<=fr<22: return  1.15*math.sin((fr-15)/7*math.pi)
    return 0.0

for fr in range(N):
    ph=2*math.pi*fr/N; sk=strike(fr)
    for pb in arm.pose.bones:
        _,nm,idx=pb.name.split("_"); idx=int(idx)
        travel=ph - idx*0.5
        rx=A*math.sin(travel)
        rz=B*math.sin(travel + NECK_PHASE[nm])
        # la frappe plie surtout le haut du cou (idx>=3) vers l'avant/bas
        if idx>=3: rx += sk*(idx-2)*0.16
        pb.rotation_euler=(rx,0.0,rz)
    scene.render.filepath=os.path.join(ADIR,f"f{fr:02d}.png")
    bpy.ops.render.render(write_still=True)
print("ANIM FRAMES ->",ADIR,N)
