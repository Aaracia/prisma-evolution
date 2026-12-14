"""HYDRE 3D HD — tete de dragon/serpent detaillee (crane loft + machoire + crocs + cornes
+ yeux fendus + ecailles procedurales + subsurf + eclairage dramatique). Rend une image hero.
Usage : blender --background --python hydre_head_hd.py
"""
import bpy, math, os
from mathutils import Vector

HERE=os.path.dirname(__file__)
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); os.makedirs(OUT,exist_ok=True)

# --- scene propre ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE'
try: scene.eevee.use_raytracing=True
except Exception: pass
scene.render.resolution_x=900; scene.render.resolution_y=900
scene.view_settings.view_transform='Standard'
scene.render.film_transparent=False
world=bpy.data.worlds.new("w"); scene.world=world; world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(0.006,0.010,0.012,1)
world.node_tree.nodes["Background"].inputs[1].default_value=1.0

def newobj(name,verts,faces):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    for p in me.polygons: p.use_smooth=True
    ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob); return ob

def mat_skin():
    m=bpy.data.materials.new("skin"); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; L=nt.links
    bsdf=n["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value=(0.020,0.070,0.028,1)   # vert toxique sombre
    bsdf.inputs["Roughness"].default_value=0.40
    bsdf.inputs["Metallic"].default_value=0.18
    try:
        bsdf.inputs["Subsurface Weight"].default_value=0.14
        bsdf.inputs["Subsurface Radius"].default_value=(0.3,0.9,0.4)
    except Exception: pass
    # ecailles : Voronoi -> Bump
    tc=n.new("ShaderNodeTexCoord"); vor=n.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value=24.0
    try: vor.feature='DISTANCE_TO_EDGE'
    except Exception: pass
    ramp=n.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].position=0.0; ramp.color_ramp.elements[1].position=0.22
    bump=n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value=0.30; bump.inputs["Distance"].default_value=0.04
    # 2e couche fine
    noise=n.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value=70.0
    bump2=n.new("ShaderNodeBump"); bump2.inputs["Strength"].default_value=0.12
    L.new(tc.outputs["Object"],vor.inputs["Vector"]); L.new(vor.outputs["Distance"],ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"],bump.inputs["Height"]); L.new(tc.outputs["Object"],noise.inputs["Vector"])
    L.new(noise.outputs["Fac"],bump2.inputs["Height"]); L.new(bump.outputs["Normal"],bump2.inputs["Normal"])
    L.new(bump2.outputs["Normal"],bsdf.inputs["Normal"])
    # lueur VENIMEUSE dans les creux d'ecailles (Distance~0 aux jointures -> glow vert)
    inv=n.new("ShaderNodeValToRGB")
    inv.color_ramp.elements[0].position=0.0; inv.color_ramp.elements[0].color=(0.14,0.75,0.24,1)
    inv.color_ramp.elements[1].position=0.09; inv.color_ramp.elements[1].color=(0,0,0,1)
    L.new(vor.outputs["Distance"],inv.inputs["Fac"]); L.new(inv.outputs["Color"],bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value=0.20
    return m

def mat_bone():
    m=bpy.data.materials.new("bone"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(0.82,0.78,0.62,1); b.inputs["Roughness"].default_value=0.38
    b.inputs["Metallic"].default_value=0.0
    return m

def mat_horn():
    m=bpy.data.materials.new("horn"); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; L=nt.links
    b=n["Principled BSDF"]; b.inputs["Roughness"].default_value=0.33
    tc=n.new("ShaderNodeTexCoord"); sep=n.new("ShaderNodeSeparateXYZ")
    ramp=n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color=(0.03,0.05,0.04,1); ramp.color_ramp.elements[0].position=0.05
    ramp.color_ramp.elements[1].color=(0.26,0.24,0.17,1); ramp.color_ramp.elements[1].position=0.95
    L.new(tc.outputs["Generated"],sep.inputs["Vector"]); L.new(sep.outputs["Z"],ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"],b.inputs["Base Color"])
    return m

def mat_emit(col,strength=3.0):
    m=bpy.data.materials.new("emit"); m.use_nodes=True; nt=m.node_tree; n=nt.nodes
    b=n["Principled BSDF"]; b.inputs["Emission Color"].default_value=(*col,1); b.inputs["Emission Strength"].default_value=strength
    b.inputs["Base Color"].default_value=(*col,1); b.inputs["Roughness"].default_value=0.3
    return m

def mat_dark():
    m=bpy.data.materials.new("dark"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(0.01,0.01,0.01,1); b.inputs["Roughness"].default_value=0.5
    return m

NS=20
# profils du crane (loft) : x avance vers +X (museau), t 0=nuque .. 1=nez
# profil plus SVELTE et agressif : cranium resserre, museau long/anguleux qui pique vers le bas
ST=[0.00,0.08,0.16,0.26,0.36,0.46,0.56,0.66,0.76,0.86,0.93,0.97,1.00]
W =[0.25,0.42,0.50,0.52,0.47,0.41,0.35,0.29,0.24,0.19,0.14,0.095,0.035]
HT=[0.30,0.50,0.56,0.51,0.42,0.35,0.30,0.26,0.22,0.185,0.15,0.10,0.04]
HB=[0.26,0.40,0.43,0.41,0.38,0.35,0.32,0.285,0.25,0.21,0.17,0.115,0.04]
ZC=[0.00,0.03,0.05,0.05,0.04,0.02,0.00,-0.02,-0.05,-0.08,-0.11,-0.14,-0.17]
LEN=2.55
def ring(i):
    x=ST[i]*LEN; vs=[]
    for k in range(NS):
        a=2*math.pi*k/NS; c=math.cos(a); s=math.sin(a)
        y=W[i]*c; z=ZC[i]+(HT[i] if s>=0 else HB[i])*s
        vs.append((x,y,z))
    return vs
verts=[]; faces=[]; rings=[]
for i in range(len(ST)):
    base=len(verts); verts+=ring(i); rings.append(list(range(base,base+NS)))
for i in range(len(rings)-1):
    for k in range(NS):
        k2=(k+1)%NS; faces.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
# caps
cb=len(verts); verts.append((ST[0]*LEN-0.02,0,ZC[0]));
for k in range(NS): faces.append([rings[0][k],rings[0][(k+1)%NS],cb])
cf=len(verts); verts.append((ST[-1]*LEN+0.04,0,ZC[-1]))
for k in range(NS): faces.append([rings[-1][(k+1)%NS],rings[-1][k],cf])
skull=newobj("skull",verts,faces)
skull.data.materials.append(mat_skin())
m=skull.modifiers.new("sub","SUBSURF"); m.levels=2; m.render_levels=2

# --- machoire inferieure (loft aplati, pivote a l'arriere) ---
JST=[0.18,0.30,0.45,0.60,0.74,0.86,0.94,1.00]
JW =[0.34,0.40,0.38,0.33,0.27,0.21,0.15,0.05]
JH =[0.14,0.17,0.17,0.15,0.13,0.11,0.08,0.03]
jv=[]; jf=[]; jr=[]
for i,t in enumerate(JST):
    x=t*LEN; zc=ZC[min(len(ZC)-1,int(t*(len(ZC)-1)))]-HB[min(len(HB)-1,int(t*(len(HB)-1)))]-0.06
    base=len(jv)
    for k in range(NS):
        a=2*math.pi*k/NS; jv.append((x,JW[i]*math.cos(a),zc+JH[i]*math.sin(a)))
    jr.append(list(range(base,base+NS)))
for i in range(len(jr)-1):
    for k in range(NS):
        k2=(k+1)%NS; jf.append([jr[i][k],jr[i][k2],jr[i+1][k2],jr[i+1][k]])
jcb=len(jv); jv.append((JST[0]*LEN-0.02,0,ZC[2]-HB[2]-0.06))
for k in range(NS): jf.append([jr[0][k],jr[0][(k+1)%NS],jcb])
jcf=len(jv); jv.append((JST[-1]*LEN+0.03,0,ZC[-1]-HB[-1]-0.04))
for k in range(NS): jf.append([jr[-1][(k+1)%NS],jr[-1][k],jcf])
jaw=newobj("jaw",jv,jf); jaw.data.materials.append(skull.data.materials[0])
mj=jaw.modifiers.new("sub","SUBSURF"); mj.levels=2; mj.render_levels=2
# pivot arriere + ouverture
pivot=Vector((JST[0]*LEN,0,ZC[2]-HB[2]-0.06))
import mathutils
rot=mathutils.Matrix.Rotation(math.radians(-13),4,'Y')  # ouvre la gueule (crocs qui s'entrecroisent)
jaw.matrix_world=mathutils.Matrix.Translation(pivot)@rot@mathutils.Matrix.Translation(-pivot)@jaw.matrix_world

# --- crocs ---
bonem=mat_bone()
def tooth(pos,dir_down,length,rad,name):
    seg=8; v=[]; f=[]; d=Vector(dir_down).normalized()
    up=Vector((0,0,1));
    ax=up.cross(d);
    import mathutils as M
    if ax.length<1e-4: ax=Vector((1,0,0))
    quat=d.to_track_quat('-Z','Y') if False else None
    # construire un cone le long de -Z puis orienter
    for i in range(seg):
        a=2*math.pi*i/seg; v.append((math.cos(a)*rad,math.sin(a)*rad,0))
    tip=len(v); v.append((0,0,-length))
    for i in range(seg): f.append([i,(i+1)%seg,tip])
    base=len(v); v.append((0,0,0.02))
    for i in range(seg): f.append([(i+1)%seg,i,base])
    ob=newobj(name,v,f); ob.data.materials.append(bonem)
    q=d.to_track_quat('Z','Y')
    ob.rotation_mode='QUATERNION'; ob.rotation_quaternion=q; ob.location=Vector(pos)
    return ob

def curved_fang(pos,d,length,rad,bend,name,seg=8,n=6):
    d=Vector(d).normalized(); v=[]; f=[]; rings=[]
    for i in range(n+1):
        t=i/n; z=-t*length; x=bend*(t**2); r=rad*(1-t)**1.5+0.004
        base=len(v)
        for k in range(seg):
            a=2*math.pi*k/seg; v.append((x+math.cos(a)*r,math.sin(a)*r,z))
        rings.append(list(range(base,base+seg)))
    tip=len(v); v.append((bend,0,-length))
    for k in range(seg): f.append([rings[-1][k],rings[-1][(k+1)%seg],tip])
    for i in range(len(rings)-1):
        for k in range(seg):
            k2=(k+1)%seg; f.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
    ob=newobj(name,v,f); ob.data.materials.append(bonem)
    q=d.to_track_quat('Z','Y'); ob.rotation_mode='QUATERNION'; ob.rotation_quaternion=q; ob.location=Vector(pos)
    md=ob.modifiers.new("s","SUBSURF"); md.levels=1
    return ob
# crocs superieurs (pendent de la ligne de bouche) + inferieurs (sur la machoire)
teeth=[]
for i,t in enumerate([0.28,0.355,0.43,0.51,0.59,0.67,0.75,0.83]):
    idx=int(t*(len(ST)-1)); wm=W[idx]*0.94; zm=ZC[idx]-HB[idx]+0.02; x=t*LEN
    big=1.0+(0.85 if i<2 else (0.3 if i<4 else 0.0))  # canines avant
    jit=0.022*math.sin(i*2.3); lv=1.0+0.18*math.sin(i*1.7)  # longueurs irregulieres
    for sy in (1,-1):
        teeth.append(curved_fang((x,sy*wm,zm+jit),(0.10,0,-1),0.25*big*lv,0.032*big,0.11,f"toothU_{i}_{sy}"))
jaw_teeth=[]
for i,t in enumerate([0.34,0.46,0.58,0.70,0.82]):
    idxn=min(len(JST)-1,int((t-0.18)/0.82*(len(JST)-1))); x=t*LEN
    zc=ZC[int(t*(len(ZC)-1))]-HB[int(t*(len(HB)-1))]-0.06; wj=JW[idxn]*0.8
    big=1.0+(0.55 if i<2 else 0); lv=1.0+0.16*math.cos(i*1.9)
    for sy in (1,-1):
        th=curved_fang((x,sy*wj,zc+0.02),(0.05,0,1),0.19*big*lv,0.028*big,-0.08,f"toothL_{i}_{sy}"); jaw_teeth.append(th)
# attache les crocs inf a la machoire (meme transfo d'ouverture)
for th in jaw_teeth:
    th.matrix_world=mathutils.Matrix.Translation(pivot)@rot@mathutils.Matrix.Translation(-pivot)@th.matrix_world

# --- gencive sombre fine le long de la ligne de bouche (pas de blob) ---
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22,location=(0.55*LEN,0,ZC[6]-HB[6]-0.03))
mouth=bpy.context.object; mouth.scale=(2.0,0.78,0.22); mouth.name="gumline"
mm=bpy.data.materials.new("gum"); mm.use_nodes=True; mb=mm.node_tree.nodes["Principled BSDF"]
mb.inputs["Base Color"].default_value=(0.06,0.02,0.02,1); mb.inputs["Roughness"].default_value=0.7
mouth.data.materials.append(mm)
for p in mouth.data.polygons: p.use_smooth=True

# --- orbites + arcades SCULPTEES dans le crane (pas de primitives collees) ---
slitm=mat_dark()
ex=0.30*LEN; ew=W[3]; ez=ZC[3]+HT[3]*0.40
for v in skull.data.vertices:
    co=v.co.copy()
    for sy in (1,-1):
        ec=Vector((ex,sy*ew,ez)); d=(co-ec).length
        if d<0.30:
            fct=(1-d/0.30)**1.5; v.co.y-=sy*0.12*fct; v.co.z-=0.05*fct   # creuse l'orbite
        bc=Vector((ex-0.07,sy*ew*0.95,ez+0.17)); db=(co-bc).length
        if db<0.23 and co.z>ez:
            fb=(1-db/0.23); v.co.z+=0.12*fb; v.co.x-=0.04*fb              # arcade saillante
skull.data.update()
# yeux enfonces : sclere sombre + iris ambre lumineux + fente verticale
irism=bpy.data.materials.new("iris"); irism.use_nodes=True
ib=irism.node_tree.nodes["Principled BSDF"]
ib.inputs["Base Color"].default_value=(0.95,0.5,0.03,1)
ib.inputs["Emission Color"].default_value=(1.0,0.50,0.04,1); ib.inputs["Emission Strength"].default_value=6.0
ib.inputs["Roughness"].default_value=0.2
eyes=[]
for sy in (1,-1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.098,location=(ex,sy*(ew-0.05),ez-0.03)); sc=bpy.context.object
    sc.name=f"sclera_{sy}"; sc.data.materials.append(slitm)
    for p in sc.data.polygons: p.use_smooth=True
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.072,location=(ex+0.045,sy*(ew-0.02),ez-0.015)); eye=bpy.context.object
    eye.scale=(1.0,0.85,1.3); eye.name=f"eye_{sy}"; eye.data.materials.append(irism)   # iris en amande, vertical
    for p in eye.data.polygons: p.use_smooth=True
    bpy.ops.mesh.primitive_cube_add(location=(ex+0.10,sy*(ew+0.0),ez-0.015)); pu=bpy.context.object
    pu.scale=(0.010,0.016,0.085); pu.data.materials.append(slitm); pu.name=f"pupil_{sy}"
    eyes+=[sc,eye,pu]

# --- cornes (loft le long d'un arc, balayees en arriere) ---
hornm=mat_horn()
def horn(base,ydir,length,r0,name,back=1.0,up=1.0,curl=0.9):
    n=10; seg=9; v=[]; f=[]; rings2=[]
    prev=Vector(base)
    for i in range(n+1):
        t=i/n
        # direction : part vers haut/arriere, se courbe
        ang=curl*t
        d=Vector((-back*math.sin(ang)-0.15, ydir*0.35*t, up*math.cos(ang)+0.2)).normalized()
        if i==0: p=Vector(base)
        else: p=prev+d*(length/n)
        prev=p; r=r0*(1-t)**0.7+0.006
        # ring perp
        tang=d; ref=Vector((0,1,0)); nrm=(ref-tang*ref.dot(tang));
        if nrm.length<1e-4: nrm=Vector((1,0,0))
        nrm.normalize(); binm=tang.cross(nrm).normalized(); base_i=len(v)
        ridge=1.0+0.12*math.sin(t*22)  # cannelures
        for k in range(seg):
            a=2*math.pi*k/seg; v.append(tuple(p+nrm*math.cos(a)*r*ridge+binm*math.sin(a)*r*ridge))
        rings2.append(list(range(base_i,base_i+seg)))
    for i in range(len(rings2)-1):
        for k in range(seg):
            k2=(k+1)%seg; f.append([rings2[i][k],rings2[i][k2],rings2[i+1][k2],rings2[i+1][k]])
    tip=len(v); v.append(tuple(prev));
    for k in range(seg): f.append([rings2[-1][k],rings2[-1][(k+1)%seg],tip])
    ob=newobj(name,v,f); ob.data.materials.append(hornm)
    md=ob.modifiers.new("s","SUBSURF"); md.levels=1
    return ob
hb_x=0.07*LEN; hb_z=ZC[1]+HT[1]*0.74
for sy in (1,-1):
    horn((hb_x,sy*W[1]*0.46,hb_z),sy,2.0,0.090,f"horn_{sy}",back=1.7,up=0.85,curl=1.25)
    horn((hb_x+0.22,sy*W[2]*0.58,hb_z-0.14),sy,1.2,0.056,f"hornb_{sy}",back=2.0,up=0.5,curl=1.4)
    horn((hb_x+0.44,sy*W[3]*0.6,hb_z-0.26),sy,0.65,0.036,f"hornc_{sy}",back=2.25,up=0.3,curl=1.55)

# --- frill : epines dorsales le long du haut du crane->nuque ---
for i,t in enumerate([0.0,0.045,0.09,0.14,0.20,0.27]):
    idx=int(t*(len(ST)-1)); z=ZC[idx]+HT[idx]-0.02; x=t*LEN
    th=tooth((x,0,z),(-0.6,0,1),0.19-0.018*i,0.03,f"spine_{i}")

# --- naseaux ---
for sy in (1,-1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03,location=(0.95*LEN,sy*0.06,ZC[-2]-0.01)); ns=bpy.context.object
    ns.name=f"nostril_{sy}"; ns.data.materials.append(mat_dark())

# --- eclairage dramatique 3 points + rim ---
def light(name,loc,energy,color,size=3.0):
    d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.color=color; d.size=size
    o=bpy.data.objects.new(name,d); o.location=loc; scene.collection.objects.link(o)
    dirv=(Vector((0.9,0,0))-Vector(loc)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=dirv.to_track_quat('-Z','Y'); return o
light("key",(2.2,-2.6,3.4),480,(1.0,0.95,0.86),size=4)
light("rim",(-1.4,2.2,1.4),430,(0.15,1.0,0.45),size=3)
light("fill",(2.8,2.6,-0.6),100,(0.5,0.7,1.0),size=5)
light("top",(0.6,-0.4,4.2),170,(0.8,1.0,0.85),size=5)

# --- camera 3/4 face, leger contre-plongee ---
cam_d=bpy.data.cameras.new("cam"); cam=bpy.data.objects.new("cam",cam_d); scene.collection.objects.link(cam); scene.camera=cam
cam.location=(3.6,-3.1,0.7);
look=Vector((1.0,0,0.05))-cam.location; cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look.to_track_quat('-Z','Y')
cam_d.lens=70

scene.eevee.taa_render_samples=64
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,"hydre_head_hd.blend"))
scene.render.filepath=os.path.join(OUT,"head_hero.png")
bpy.ops.render.render(write_still=True)
print("HD HEAD rendered ->",scene.render.filepath)
