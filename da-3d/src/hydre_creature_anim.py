"""Anime la creature projetee (hydre_creature.blend) : idle vivant.
Corps qui respire + 3 tetes/cous qui ondulent (pivot a la base, amplitude moderee
pour garder la projection nette). Rend N frames -> GIF.
blender --background --python hydre_creature_anim.py
"""
import bpy, math, os
from mathutils import Vector

HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); TMP=os.path.join(OUT,"_crea"); os.makedirs(TMP,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,"hydre_creature.blend"))
scene=bpy.context.scene
O=bpy.data.objects
# bases des cous (1er point de controle)
bases={"C":Vector((0,-0.3,2.3)),"L":Vector((-0.45,-0.25,2.25)),"R":Vector((0.55,-0.2,2.15))}
emp={}
for k,b in bases.items():
    e=bpy.data.objects.new("emp"+k,None); scene.collection.objects.link(e); e.location=b; e.rotation_mode='XYZ'; emp[k]=e
bpy.context.view_layer.update()   # matrices des empties valides avant parentage
for k in bases:
    e=emp[k]
    for nm in ("neck"+k,"head"+k):
        o=O[nm]; o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted()
body=O["body"]; body.rotation_mode='XYZ'
bc=Vector((0,-0.2,1.35))

N=72
def frame(f):
    ph=f/N*2*math.pi
    # respiration corps (scale autour de son centre)
    s=1.0+0.018*math.sin(ph*2)
    body.scale=(s,s,s)
    body.location=bc-Vector((bc.x*s,bc.y*s,bc.z*s))+bc*0  # garde centre ~fixe
    body.location=(bc.x*(1-s),bc.y*(1-s),bc.z*(1-s))
    # 3 tetes ondulent, phases differentes
    amps={"C":(0.055,0.045,0.33),"L":(0.07,0.05,0.9),"R":(0.065,0.05,-0.6)}
    for k,e in emp.items():
        ax,ay,phz=amps[k]
        e.rotation_euler=(ax*math.sin(ph+phz), ay*math.sin(ph*1.3+phz*0.5), 0.0)

files=[]
for f in range(N):
    frame(f); bpy.context.view_layer.update()
    fp=os.path.join(TMP,f"c_{f:03d}.png"); scene.render.filepath=fp
    bpy.ops.render.render(write_still=True); files.append(fp)
print("CREATURE anim frames",len(files))
