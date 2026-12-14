"""HYDRE 3D — PREUVE D'ANIMATION FLUIDE (cinematique).
Reutilise la tete HD (hydre_head_hd.blend), lui attache un cou reconstruit par frame,
et joue un LUNGE cinematique : idle doux -> armement (anticipation) -> frappe -> recul amorti,
60 frames @30fps, easing + secondary motion. Sort un GIF.
Usage : blender --background --python hydre_anim_test.py
"""
import bpy, math, os
from mathutils import Vector, Matrix
HERE=os.path.dirname(__file__)
BLEND=os.path.join(HERE,"hydre_head_hd.blend")
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); TMP=os.path.join(OUT,"_anim"); os.makedirs(TMP,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene=bpy.context.scene
scene.render.resolution_x=560; scene.render.resolution_y=560
scene.eevee.taa_render_samples=32
# --- regroupe la tete sous un empty HEAD a la nuque ---
NAPE=Vector((0.0,0.0,0.0))
head_parts=[o for o in bpy.data.objects if o.type=='MESH' and not o.name.startswith("necktmp")]
root=bpy.data.objects.new("HEAD_ROOT",None); scene.collection.objects.link(root); root.location=NAPE; root.rotation_mode='XYZ'
for o in head_parts:
    mw=o.matrix_world.copy(); o.parent=root; o.matrix_world=mw
SKIN=bpy.data.materials.get("skin")

def build_neck(S,T,coil):
    # polyligne courbe S->T (le 'coil' cambre le cou facon S pendant l'armement)
    n=14; pts=[]
    mid=(S+T)*0.5; d=(T-S); L=d.length
    side=Vector((0,1,0)); up=Vector((0,0,1))
    for i in range(n+1):
        t=i/n
        base=S*(1-t)+T*t
        # cambrure : sinus sur l'axe vertical + petit lateral, module par 'coil'
        bend=math.sin(t*math.pi)*coil
        pts.append(base+up*bend*0.0+ Vector((-bend*0.6,0,bend*0.9)))
    verts=[]; faces=[]; rings=[]; rn=10; r0=0.55; r1=0.14
    for i,p in enumerate(pts):
        tang=((pts[i+1]-p) if i<len(pts)-1 else (p-pts[i-1])).normalized()
        nrm=(up-tang*up.dot(tang)); nrm=(nrm if nrm.length>1e-4 else Vector((1,0,0))).normalized()
        binm=tang.cross(nrm).normalized(); t=i/(len(pts)-1); r=r0*(1-t)**0.8+r1
        idx=[]
        for a in range(rn):
            ang=2*math.pi*a/rn; idx.append(len(verts)); verts.append(p+nrm*math.cos(ang)*r+binm*math.sin(ang)*r)
        rings.append(idx)
    for k in range(len(rings)-1):
        for a in range(rn):
            a2=(a+1)%rn; faces.append([rings[k][a],rings[k][a2],rings[k+1][a2],rings[k+1][a]])
    me=bpy.data.meshes.new("necktmp"); me.from_pydata(verts,[],faces); me.update()
    for pp in me.polygons: pp.use_smooth=True
    ob=bpy.data.objects.new("necktmp",me); scene.collection.objects.link(ob)
    if SKIN: ob.data.materials.append(SKIN)
    md=ob.modifiers.new("s","SUBSURF"); md.levels=1
    return ob

def smooth(a,b,t):  # smoothstep ease in/out
    t=max(0.0,min(1.0,t)); t=t*t*(3-2*t); return a+(b-a)*t

# socle du cou (le corps), bien en bas-arriere
S=Vector((-1.7,0.2,-1.9))
N=60; FPS=30
# phases (frames) : idle 0-16 | armement 16-30 | frappe 30-40 | impact 40-46 | recul 46-60
cam=scene.camera; cam.location=(5.6,-5.2,1.7); look=Vector((0.4,0,-0.5))-cam.location
cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look.to_track_quat('-Z','Y'); cam.data.lens=58

files=[]
for f in range(N):
    # position de la tete (monde) + orientation + cambrure du cou
    sway=Vector((0.05*math.sin(f*0.5),0.12*math.sin(f*0.37),0.05*math.sin(f*0.6)))  # vie/respiration
    if f<16:      # IDLE
        pos=Vector((0,0,0))+sway; pitch=0.0; coil=0.15
    elif f<30:    # ARMEMENT (recule/monte, anticipation)
        t=(f-16)/14.0; pos=Vector((smooth(0,-0.7,t),0,smooth(0,0.7,t)))+sway*0.5; pitch=smooth(0,-0.35,t); coil=smooth(0.15,0.9,t)
    elif f<40:    # FRAPPE (lunge avant+bas, rapide ease-out)
        t=(f-30)/10.0; tt=t*t*(3-2*t)
        pos=Vector((smooth(-0.7,2.3,tt),0,smooth(0.7,-1.2,tt))); pitch=smooth(-0.35,0.55,tt); coil=smooth(0.9,-0.1,tt)
    elif f<46:    # IMPACT (petit overshoot + vibration)
        t=(f-40)/6.0; ov=0.12*math.sin(t*math.pi*2)*(1-t)
        pos=Vector((2.3+ov,0,-1.2-ov*0.5)); pitch=0.55+ov*0.3; coil=-0.1
    else:         # RECUL amorti vers idle
        t=(f-46)/14.0; e=t*t*(3-2*t)
        pos=Vector((smooth(2.3,0,e),0,smooth(-1.2,0,e)))+sway*e; pitch=smooth(0.55,0.0,e); coil=smooth(-0.1,0.15,e)
    root.location=pos
    # oriente la tete : regarde vers l'avant/bas pendant la frappe (pitch autour de Y)
    root.rotation_euler=(0.0,pitch,0.0)
    neck=build_neck(S,pos,coil)
    bpy.context.view_layer.update()
    fp=os.path.join(TMP,f"anim_{f:03d}.png"); scene.render.filepath=fp
    bpy.ops.render.render(write_still=True); files.append(fp)
    bpy.data.objects.remove(neck,do_unlink=True)
print("FRAMES",len(files))
