"""HYDRE 3D HD v2 — tete NECROTIQUE tres detaillee (os corrode pique + lueur acide,
displacement reel, epines denses, coulees de venin lumineuses, eclairage cinematique).
Rend une image hero portrait. Usage : blender --background --python hydre_head_hd2.py
"""
import bpy, math, os, mathutils
from mathutils import Vector

HERE=os.path.dirname(__file__)
OUT=os.path.abspath(os.path.join(HERE,"..","renders","hd")); os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE'
try: scene.eevee.use_raytracing=True
except Exception: pass
try: scene.eevee.taa_render_samples=96
except Exception: pass
scene.render.resolution_x=1000; scene.render.resolution_y=1300
scene.view_settings.view_transform='AgX'
scene.render.film_transparent=False
world=bpy.data.worlds.new("w"); scene.world=world; world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(0.004,0.008,0.009,1)

def newobj(name,verts,faces,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth=True
    ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob); return ob

def add_displace(ob,scale=0.22,strength=0.035,subs=3):
    s=ob.modifiers.new("sub","SUBSURF"); s.levels=subs; s.render_levels=subs
    tex=bpy.data.textures.new(ob.name+"_d",'CLOUDS'); tex.noise_scale=scale; tex.noise_depth=3
    d=ob.modifiers.new("disp","DISPLACE"); d.texture=tex; d.texture_coords='LOCAL'
    d.strength=strength; d.mid_level=0.5

# ---------- MATERIAU OS NECROTIQUE (corrode, pique, lueur acide) ----------
def mat_bone_necro():
    m=bpy.data.materials.new("bonenecro"); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; L=nt.links
    b=n["Principled BSDF"]; b.inputs["Roughness"].default_value=0.6; b.inputs["Metallic"].default_value=0.0
    try:
        b.inputs["Subsurface Weight"].default_value=0.10; b.inputs["Subsurface Radius"].default_value=(0.5,0.6,0.3)
    except Exception: pass
    tc=n.new("ShaderNodeTexCoord")
    # couleur : os creme <-> mousse olive (gros noise) <-> corrosion sombre (noise moyen)
    nbig=n.new("ShaderNodeTexNoise"); nbig.inputs["Scale"].default_value=2.6
    ncor=n.new("ShaderNodeTexNoise"); ncor.inputs["Scale"].default_value=9.0
    bone=n.new("ShaderNodeRGB"); bone.outputs[0].default_value=(0.40,0.38,0.27,1)
    moss=n.new("ShaderNodeRGB"); moss.outputs[0].default_value=(0.09,0.15,0.05,1)
    dark=n.new("ShaderNodeRGB"); dark.outputs[0].default_value=(0.035,0.045,0.03,1)
    r1=n.new("ShaderNodeValToRGB"); r1.color_ramp.elements[0].position=0.40; r1.color_ramp.elements[1].position=0.62
    mix1=n.new("ShaderNodeMixRGB"); mix2=n.new("ShaderNodeMixRGB")
    r2=n.new("ShaderNodeValToRGB"); r2.color_ramp.elements[0].position=0.52; r2.color_ramp.elements[1].position=0.75
    L.new(tc.outputs["Object"],nbig.inputs["Vector"]); L.new(tc.outputs["Object"],ncor.inputs["Vector"])
    L.new(nbig.outputs["Fac"],r1.inputs["Fac"]); L.new(r1.outputs["Color"],mix1.inputs["Fac"])
    L.new(bone.outputs[0],mix1.inputs["Color1"]); L.new(moss.outputs[0],mix1.inputs["Color2"])
    L.new(ncor.outputs["Fac"],r2.inputs["Fac"]); L.new(r2.outputs["Color"],mix2.inputs["Fac"])
    L.new(mix1.outputs["Color"],mix2.inputs["Color1"]); L.new(dark.outputs[0],mix2.inputs["Color2"])
    # PIQURES : Voronoi cellules -> trous sombres ; coeur des trous = acide
    vorP=n.new("ShaderNodeTexVoronoi"); vorP.inputs["Scale"].default_value=17.0
    try: vorP.feature='DISTANCE_TO_EDGE'
    except Exception: pass
    pit=n.new("ShaderNodeValToRGB")
    pit.color_ramp.elements[0].position=0.0; pit.color_ramp.elements[0].color=(0,0,0,1)
    pit.color_ramp.elements[1].position=0.06; pit.color_ramp.elements[1].color=(1,1,1,1)
    mix3=n.new("ShaderNodeMixRGB"); mix3.blend_type='MULTIPLY'; mix3.inputs["Fac"].default_value=0.85
    L.new(tc.outputs["Object"],vorP.inputs["Vector"]); L.new(vorP.outputs["Distance"],pit.inputs["Fac"])
    L.new(mix2.outputs["Color"],mix3.inputs["Color1"]); L.new(pit.outputs["Color"],mix3.inputs["Color2"])
    L.new(mix3.outputs["Color"],b.inputs["Base Color"])
    # EMISSION acide : dans les piqures + jointures d'ecailles (vert toxique)
    acidramp=n.new("ShaderNodeValToRGB")
    acidramp.color_ramp.elements[0].position=0.0; acidramp.color_ramp.elements[0].color=(0.22,0.9,0.12,1)
    acidramp.color_ramp.elements[1].position=0.02; acidramp.color_ramp.elements[1].color=(0,0,0,1)
    L.new(vorP.outputs["Distance"],acidramp.inputs["Fac"]); L.new(acidramp.outputs["Color"],b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value=0.05
    # BUMP : ecailles fines (voronoi edge) + grain
    vorB=n.new("ShaderNodeTexVoronoi"); vorB.inputs["Scale"].default_value=46.0
    try: vorB.feature='DISTANCE_TO_EDGE'
    except Exception: pass
    bmp=n.new("ShaderNodeBump"); bmp.inputs["Strength"].default_value=0.20; bmp.inputs["Distance"].default_value=0.025
    ngr=n.new("ShaderNodeTexNoise"); ngr.inputs["Scale"].default_value=90.0
    bmp2=n.new("ShaderNodeBump"); bmp2.inputs["Strength"].default_value=0.12
    L.new(tc.outputs["Object"],vorB.inputs["Vector"]); L.new(vorB.outputs["Distance"],bmp.inputs["Height"])
    L.new(tc.outputs["Object"],ngr.inputs["Vector"]); L.new(ngr.outputs["Fac"],bmp2.inputs["Height"])
    L.new(bmp.outputs["Normal"],bmp2.inputs["Normal"]); L.new(bmp2.outputs["Normal"],b.inputs["Normal"])
    # rugosite variee
    rr=n.new("ShaderNodeValToRGB"); rr.color_ramp.elements[0].color=(0.42,0,0,1); rr.color_ramp.elements[1].color=(0.78,0,0,1)
    L.new(ncor.outputs["Fac"],rr.inputs["Fac"]); L.new(rr.outputs["Color"],b.inputs["Roughness"])
    return m

def mat_flesh():  # chair/gencive exposee, humide
    m=bpy.data.materials.new("flesh"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(0.14,0.016,0.03,1); b.inputs["Roughness"].default_value=0.22
    try:
        b.inputs["Subsurface Weight"].default_value=0.3; b.inputs["Subsurface Radius"].default_value=(0.6,0.1,0.1)
    except Exception: pass
    return m

def mat_acid(strength=4.0):  # venin lumineux
    m=bpy.data.materials.new("acid"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(0.1,0.5,0.03,1); b.inputs["Emission Color"].default_value=(0.3,1.0,0.06,1)
    b.inputs["Emission Strength"].default_value=9.0; b.inputs["Roughness"].default_value=0.1
    try: b.inputs["Transmission Weight"].default_value=0.3
    except Exception: pass
    return m

def mat_tooth():
    m=bpy.data.materials.new("tooth"); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; L=nt.links
    b=n["Principled BSDF"]; b.inputs["Roughness"].default_value=0.3
    tc=n.new("ShaderNodeTexCoord"); sep=n.new("ShaderNodeSeparateXYZ"); ramp=n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color=(0.30,0.26,0.10,1); ramp.color_ramp.elements[0].position=0.0   # base jaunie
    ramp.color_ramp.elements[1].color=(0.86,0.84,0.72,1); ramp.color_ramp.elements[1].position=0.7   # pointe ivoire
    L.new(tc.outputs["Generated"],sep.inputs["Vector"]); L.new(sep.outputs["Z"],ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"],b.inputs["Base Color"])
    return m

def mat_dark():
    m=bpy.data.materials.new("dark"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(0.01,0.01,0.01,1); b.inputs["Roughness"].default_value=0.5
    return m

BONE=mat_bone_necro(); FLESH=mat_flesh(); ACID=mat_acid(); TOOTH=mat_tooth(); DARK=mat_dark()

# ---------- CRANE (loft) ----------
NS=22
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
        vs.append((x,W[i]*c,ZC[i]+(HT[i] if s>=0 else HB[i])*s))
    return vs
verts=[]; faces=[]; rings=[]
for i in range(len(ST)):
    base=len(verts); verts+=ring(i); rings.append(list(range(base,base+NS)))
for i in range(len(rings)-1):
    for k in range(NS):
        k2=(k+1)%NS; faces.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
cb=len(verts); verts.append((ST[0]*LEN-0.02,0,ZC[0]))
for k in range(NS): faces.append([rings[0][k],rings[0][(k+1)%NS],cb])
cf=len(verts); verts.append((ST[-1]*LEN+0.04,0,ZC[-1]))
for k in range(NS): faces.append([rings[-1][(k+1)%NS],rings[-1][k],cf])
skull=newobj("skull",verts,faces)
# orbites + arcades sculptees
ex=0.30*LEN; ew=W[3]; ez=ZC[3]+HT[3]*0.40
for v in skull.data.vertices:
    co=v.co.copy()
    for sy in (1,-1):
        ec=Vector((ex,sy*ew,ez)); d=(co-ec).length
        if d<0.30:
            fct=(1-d/0.30)**1.5; v.co.y-=sy*0.12*fct; v.co.z-=0.05*fct
        bc=Vector((ex-0.07,sy*ew*0.95,ez+0.17)); db=(co-bc).length
        if db<0.23 and co.z>ez:
            fb=(1-db/0.23); v.co.z+=0.12*fb; v.co.x-=0.04*fb
skull.data.update()
skull.data.materials.append(BONE); add_displace(skull,0.20,0.03,3)

# ---------- MACHOIRE ----------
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
jaw=newobj("jaw",jv,jf); jaw.data.materials.append(BONE); add_displace(jaw,0.18,0.025,3)
pivot=Vector((JST[0]*LEN,0,ZC[2]-HB[2]-0.06))
rot=mathutils.Matrix.Rotation(math.radians(-15),4,'Y')
jaw.matrix_world=mathutils.Matrix.Translation(pivot)@rot@mathutils.Matrix.Translation(-pivot)@jaw.matrix_world

# interieur sombre + gencive
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.24,location=(0.5*LEN,0,ZC[6]-HB[6]-0.05))
gum=bpy.context.object; gum.scale=(2.0,0.72,0.35); gum.name="gum"; gum.data.materials.append(FLESH)
for p in gum.data.polygons: p.use_smooth=True

# ---------- CROCS ----------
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
    ob=newobj(name,v,f); ob.data.materials.append(TOOTH)
    q=d.to_track_quat('Z','Y'); ob.rotation_mode='QUATERNION'; ob.rotation_quaternion=q; ob.location=Vector(pos)
    ob.modifiers.new("s","SUBSURF").levels=1
    return ob
teeth=[]
for i,t in enumerate([0.27,0.335,0.40,0.47,0.54,0.61,0.68,0.75,0.82]):
    idx=int(t*(len(ST)-1)); wm=W[idx]*0.95; zm=ZC[idx]-HB[idx]+0.02; x=t*LEN
    big=1.0+(0.9 if i<2 else (0.35 if i<5 else 0.0)); jit=0.025*math.sin(i*2.3); lv=1.0+0.22*math.sin(i*1.7)
    for sy in (1,-1):
        teeth.append(curved_fang((x,sy*wm,zm+jit),(0.10,0,-1),0.27*big*lv,0.030*big,0.12,f"toothU_{i}_{sy}"))
jaw_teeth=[]
for i,t in enumerate([0.33,0.44,0.55,0.66,0.77,0.86]):
    idxn=min(len(JST)-1,int((t-0.18)/0.82*(len(JST)-1))); x=t*LEN
    zc=ZC[int(t*(len(ZC)-1))]-HB[int(t*(len(HB)-1))]-0.06; wj=JW[idxn]*0.82
    big=1.0+(0.6 if i<2 else 0); lv=1.0+0.18*math.cos(i*1.9)
    for sy in (1,-1):
        jaw_teeth.append(curved_fang((x,sy*wj,zc+0.02),(0.05,0,1),0.21*big*lv,0.026*big,-0.09,f"toothL_{i}_{sy}"))
for th in jaw_teeth:
    th.matrix_world=mathutils.Matrix.Translation(pivot)@rot@mathutils.Matrix.Translation(-pivot)@th.matrix_world

# ---------- YEUX ----------
irism=bpy.data.materials.new("iris"); irism.use_nodes=True
ib=irism.node_tree.nodes["Principled BSDF"]
ib.inputs["Base Color"].default_value=(0.95,0.5,0.03,1); ib.inputs["Emission Color"].default_value=(1.0,0.5,0.04,1)
ib.inputs["Emission Strength"].default_value=7.0; ib.inputs["Roughness"].default_value=0.2
for sy in (1,-1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.098,location=(ex,sy*(ew-0.05),ez-0.03)); sc=bpy.context.object
    sc.name=f"sclera_{sy}"; sc.data.materials.append(DARK)
    for p in sc.data.polygons: p.use_smooth=True
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.072,location=(ex+0.045,sy*(ew-0.02),ez-0.015)); eye=bpy.context.object
    eye.scale=(1.0,0.85,1.3); eye.name=f"eye_{sy}"; eye.data.materials.append(irism)
    for p in eye.data.polygons: p.use_smooth=True
    bpy.ops.mesh.primitive_cube_add(location=(ex+0.10,sy*(ew+0.0),ez-0.015)); pu=bpy.context.object
    pu.scale=(0.010,0.016,0.085); pu.data.materials.append(DARK); pu.name=f"pupil_{sy}"

# ---------- CORNES + EPINES (denses) ----------
def horn(base,ydir,length,r0,name,back=1.0,up=1.0,curl=0.9,seg=9):
    n=10; v=[]; f=[]; rings2=[]; prev=Vector(base)
    for i in range(n+1):
        t=i/n; ang=curl*t
        d=Vector((-back*math.sin(ang)-0.15,ydir*0.35*t,up*math.cos(ang)+0.2)).normalized()
        p=Vector(base) if i==0 else prev+d*(length/n); prev=p; r=r0*(1-t)**0.7+0.006
        tang=d; ref=Vector((0,1,0)); nrm=(ref-tang*ref.dot(tang)); nrm=(nrm if nrm.length>1e-4 else Vector((1,0,0))).normalized()
        binm=tang.cross(nrm).normalized(); bi=len(v); ridge=1.0+0.13*math.sin(t*24)
        for k in range(seg):
            a=2*math.pi*k/seg; v.append(tuple(p+nrm*math.cos(a)*r*ridge+binm*math.sin(a)*r*ridge))
        rings2.append(list(range(bi,bi+seg)))
    for i in range(len(rings2)-1):
        for k in range(seg):
            k2=(k+1)%seg; f.append([rings2[i][k],rings2[i][k2],rings2[i+1][k2],rings2[i+1][k]])
    tip=len(v); v.append(tuple(prev))
    for k in range(seg): f.append([rings2[-1][k],rings2[-1][(k+1)%seg],tip])
    ob=newobj(name,v,f); ob.data.materials.append(BONE); ob.modifiers.new("s","SUBSURF").levels=1
    return ob
def spike(pos,d,length,rad,name):
    return horn(pos,0,length,rad,name,back=-d[0]*1.4,up=d[2]*1.4,curl=0.5,seg=7)
hb_x=0.07*LEN; hb_z=ZC[1]+HT[1]*0.74
for sy in (1,-1):
    horn((hb_x,sy*W[1]*0.46,hb_z),sy,2.05,0.092,f"horn_{sy}",back=1.7,up=0.85,curl=1.25)
    horn((hb_x+0.22,sy*W[2]*0.58,hb_z-0.14),sy,1.25,0.056,f"hornb_{sy}",back=2.0,up=0.5,curl=1.4)
    horn((hb_x+0.44,sy*W[3]*0.6,hb_z-0.26),sy,0.7,0.036,f"hornc_{sy}",back=2.25,up=0.3,curl=1.55)
# crete dorsale dense
for i,t in enumerate([0.0,0.04,0.08,0.12,0.16,0.21,0.26,0.31]):
    idx=int(t*(len(ST)-1)); z=ZC[idx]+HT[idx]-0.02; x=t*LEN
    horn((x,0,z),0,0.34-0.02*i,0.035,f"crest_{i}",back=1.2,up=1.4,curl=0.8,seg=7)
# epines laterales (joues) le long du crane
for i,t in enumerate([0.12,0.20,0.30,0.42,0.55]):
    idx=int(t*(len(ST)-1)); x=t*LEN; yy=W[idx]*0.96; zz=ZC[idx]+HT[idx]*0.1
    for sy in (1,-1):
        horn((x,sy*yy,zz),sy,0.30-0.02*i,0.03,f"cheek_{i}_{sy}",back=0.9,up=0.4,curl=0.7,seg=7)

# ---------- COULEES DE VENIN (acide lumineux) ----------
def drip(x,y,ztop,length,r):
    seg=7; n=6; v=[]; f=[]; rings=[]
    for i in range(n+1):
        t=i/n; rr=r*(1.0-0.5*t)+0.004; z=ztop-length*t
        wob=0.02*math.sin(t*9)
        bi=len(v)
        for k in range(seg):
            a=2*math.pi*k/seg; v.append((x+wob+math.cos(a)*rr,y+math.sin(a)*rr,z))
        rings.append(list(range(bi,bi+seg)))
    for i in range(len(rings)-1):
        for k in range(seg):
            k2=(k+1)%seg; f.append([rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]])
    ob=newobj(f"drip_{x:.2f}_{y:.2f}",v,f); ob.data.materials.append(ACID); ob.modifiers.new("s","SUBSURF").levels=1
    # goutte au bout
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r*0.9,location=(x+0.02*math.sin(length*9),y,ztop-length)); dr=bpy.context.object
    dr.scale=(1,1,1.3); dr.data.materials.append(ACID)
    for p in dr.data.polygons: p.use_smooth=True
import random; random.seed(7)
for t in [0.32,0.46,0.60,0.72]:
    idx=int(t*(len(ST)-1)); x=t*LEN; zmouth=ZC[idx]-HB[idx]-0.08
    for sy in (1,-1):
        if random.random()<0.5:
            drip(x+random.uniform(-0.04,0.04),sy*W[idx]*0.8,zmouth,random.uniform(0.14,0.32),0.013)

# (cou construit separement a l'etape creature ; image de TETE ici)

# ---------- ECLAIRAGE CINEMATIQUE ----------
def light(name,loc,energy,color,size,target=(0.6,0,-0.3)):
    d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.color=color; d.size=size
    o=bpy.data.objects.new(name,d); o.location=loc; scene.collection.objects.link(o)
    dirv=Vector(target)-Vector(loc); o.rotation_mode='QUATERNION'; o.rotation_quaternion=dirv.to_track_quat('-Z','Y'); return o
light("key",(2.4,-2.8,3.2),680,(1.0,0.96,0.88),4)
light("rim",(-1.8,2.4,1.6),720,(0.2,1.0,0.5),3)
light("rim2",(-2.2,-1.0,2.2),320,(0.4,0.8,1.0),3)
light("acidglow",(0.6,-1.4,-1.8),130,(0.3,1.0,0.15),4)   # lueur acide par en-dessous (subtile)
light("fill",(3.0,2.4,-0.4),95,(0.5,0.7,1.0),5)

cam_d=bpy.data.cameras.new("cam"); cam=bpy.data.objects.new("cam",cam_d); scene.collection.objects.link(cam); scene.camera=cam
cam.location=(3.9,-3.4,0.5); look=Vector((0.7,0,-0.35))-cam.location
cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look.to_track_quat('-Z','Y'); cam_d.lens=68

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,"hydre_head_hd2.blend"))
scene.render.filepath=os.path.join(OUT,"head_necro.png")
bpy.ops.render.render(write_still=True)
print("NECRO HEAD rendered ->",scene.render.filepath)
