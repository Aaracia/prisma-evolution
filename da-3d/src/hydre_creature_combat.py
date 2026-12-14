"""Test COMBAT : la tete centrale cabre puis MORD vers le joueur.
Valide que la projection ensemble tient sur l'attaque (swing cou+tete).
blender --background --python hydre_creature_combat.py
"""
import bpy, math, os
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); TMP=os.path.join(OUT,"_cbt"); os.makedirs(TMP,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,"hydre_creature.blend"))
scene=bpy.context.scene; O=bpy.data.objects
bases={"C":Vector((0,-0.3,2.3)),"L":Vector((-0.45,-0.25,2.25)),"R":Vector((0.55,-0.2,2.15))}
emp={}
for k,b in bases.items():
    e=bpy.data.objects.new("emp"+k,None); scene.collection.objects.link(e); e.location=b; e.rotation_mode='XYZ'; emp[k]=e
bpy.context.view_layer.update()
for k in bases:
    for nm in ("neck"+k,"head"+k):
        o=O[nm]; o.parent=emp[k]; o.matrix_parent_inverse=emp[k].matrix_world.inverted()
body=O["body"]; bc=Vector((0,-0.2,1.35))
def sm(a,b,t): t=max(0.,min(1.,t)); t=t*t*(3-2*t); return a+(b-a)*t
N=66; files=[]
for f in range(N):
    ph=f/N*2*math.pi
    s=1.0+0.016*math.sin(ph*2); body.scale=(s,s,s); body.location=(bc.x*(1-s),bc.y*(1-s),bc.z*(1-s))
    # tetes laterales : idle + petit flinch a l'impact
    emp["L"].rotation_euler=(0.06*math.sin(ph+0.9),0.05*math.sin(ph*1.3),0.0)
    emp["R"].rotation_euler=(0.06*math.sin(ph-0.6),0.05*math.sin(ph*1.2),0.0)
    # tete centrale : idle -> cabrage -> MORSURE (fonce+grossit, PAS de grosse rotation) -> recul
    eC=emp["C"]; rx=0.0; sc=1.0
    if f<14:
        rx=0.04*math.sin(ph); eloc=Vector((0,0,0))
    elif f<26:      # cabrage (recule/haut + se tasse)
        t=(f-14)/12.0; rx=sm(0,-0.30,t); eloc=Vector((0,sm(0,0.12,t),0)); sc=sm(1.0,0.92,t)
    elif f<34:      # MORSURE : fonce vers le joueur + grossit (translation+scale = projection nette)
        t=(f-26)/8.0; tt=t*t*(3-2*t); rx=sm(-0.30,0.14,tt); eloc=Vector((0,sm(0.12,-0.75,tt),0)); sc=sm(0.92,1.5,tt)
    elif f<40:      # snap/overshoot
        t=(f-34)/6.0; ov=0.06*math.sin(t*math.pi*2)*(1-t); rx=0.14+ov; eloc=Vector((0,-0.75,0)); sc=1.5+ov*0.5
    else:           # recul amorti
        t=(f-40)/26.0; e=t*t*(3-2*t); rx=sm(0.14,0.04,e); eloc=Vector((0,sm(-0.75,0,e),0)); sc=sm(1.5,1.0,e)
    eC.location=bases["C"]+eloc; eC.rotation_euler=(rx,0,0); eC.scale=(sc,sc,sc)
    bpy.context.view_layer.update()
    fp=os.path.join(TMP,f"b_{f:03d}.png"); scene.render.filepath=fp
    bpy.ops.render.render(write_still=True); files.append(fp)
print("COMBAT frames",len(files))
