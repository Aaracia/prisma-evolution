"""HYDRE 3D v2 — modele rigge, cous SERPENTINS courbes + vraies tetes.
Tube a transport parallele le long d'une polyligne par cou ; os par segment ;
tetes allongees (crane + machoire + yeux emissifs + cornes). Coeur vert glow.
Usage : blender --background --python hydre_build.py
"""
import bpy, math, os
from mathutils import Vector, Matrix

OUT   = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "renders", "hydre_model.png"))
BLEND = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src", "hydre.blend"))

# ---------------------------------------------------------------- reset / rendu
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=720; scene.render.resolution_y=720
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'; scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
# monde : leger ambiant vert pour que le metal attrape la couleur toxique
world=bpy.data.worlds.new("w"); scene.world=world
world.color=(0.02,0.05,0.03)

# ---------------------------------------------------------------- materiaux
def P(m): return m.node_tree.nodes.get("Principled BSDF")
def mat_armor(base=(0.03,0.075,0.028), metal=0.9, rough=0.24):
    m=bpy.data.materials.new("armor"); nt=m.node_tree; b=P(m)
    b.inputs["Base Color"].default_value=(*base,1)
    b.inputs["Metallic"].default_value=metal; b.inputs["Roughness"].default_value=rough
    if "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value=(0.08,0.22,0.03,1)
        b.inputs["Emission Strength"].default_value=0.35
    # ECAILLES : bump procedural (voronoi) sur la normale -> surface chitineuse detaillee
    tc=nt.nodes.new("ShaderNodeTexCoord")
    vor=nt.nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value=14.0
    vor.feature='DISTANCE_TO_EDGE'
    bump=nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value=0.35; bump.inputs["Distance"].default_value=0.06
    nt.links.new(tc.outputs["Object"],vor.inputs["Vector"])
    nt.links.new(vor.outputs["Distance"],bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"],b.inputs["Normal"])
    # roughness module par les ecailles (aretes plus brillantes)
    return m
def mat_plate():  # plaques acide, leger glow de bord
    m=bpy.data.materials.new("plate"); b=P(m)
    b.inputs["Base Color"].default_value=(0.10,0.30,0.06,1)
    b.inputs["Metallic"].default_value=0.6; b.inputs["Roughness"].default_value=0.33
    if "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value=(0.3,0.9,0.15,1); b.inputs["Emission Strength"].default_value=0.6
    return m
def mat_glow(color=(0.4,1.0,0.3), strength=2.5):  # halo additif : emission + alpha fresnel (faux bloom)
    m=bpy.data.materials.new("glow"); nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new("ShaderNodeEmission"); e.inputs["Color"].default_value=(*color,1); e.inputs["Strength"].default_value=strength
    tr=nt.nodes.new("ShaderNodeBsdfTransparent")
    fr=nt.nodes.new("ShaderNodeLayerWeight"); fr.inputs["Blend"].default_value=0.75
    mix=nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fr.outputs["Facing"],mix.inputs[0]); nt.links.new(tr.outputs[0],mix.inputs[1]); nt.links.new(e.outputs[0],mix.inputs[2])
    o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mix.outputs[0],o.inputs[0])
    m.blend_method='BLEND';
    try: m.shadow_method='NONE'
    except: pass
    return m
def mat_emit(color,strength):
    m=bpy.data.materials.new("emit"); nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new("ShaderNodeEmission"); e.inputs["Color"].default_value=(*color,1)
    e.inputs["Strength"].default_value=strength
    o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0],o.inputs[0]); return m
def mat_core():   # coeur VERT qui NE crame plus. Cible : centre ~(110,200,50), bord ~(40,120,30), pas d'anneau blanc.
    m=bpy.data.materials.new("coreM"); nt=m.node_tree; nt.nodes.clear()
    ecen=nt.nodes.new("ShaderNodeEmission"); ecen.inputs["Color"].default_value=(0.30,1.0,0.07,1) # centre vert-citron sature
    ecen.inputs["Strength"].default_value=0.55                                                    # bas -> ne clip pas a 255
    eedge=nt.nodes.new("ShaderNodeEmission"); eedge.inputs["Color"].default_value=(0.12,0.5,0.10,1) # bord vert PROFOND (plus sombre)
    eedge.inputs["Strength"].default_value=0.5
    fr=nt.nodes.new("ShaderNodeFresnel"); fr.inputs["IOR"].default_value=1.45
    mix=nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fr.outputs[0],mix.inputs[0]); nt.links.new(ecen.outputs[0],mix.inputs[1]); nt.links.new(eedge.outputs[0],mix.inputs[2])
    o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mix.outputs[0],o.inputs[0]); return m

M_ARMOR=mat_armor(); M_PLATE=mat_plate(); M_CORE=mat_core()
M_EYE=mat_emit((0.85,1.0,0.15),9.0); M_MOUTH=mat_emit((0.5,1.0,0.3),2.6)
M_GLOW=mat_glow((0.3,0.9,0.15), strength=0.8); M_GLOW_EYE=mat_glow((0.9,1.0,0.3), strength=2.2)
M_TOOTH=mat_plate
def add(ob,m): ob.data.materials.append(m)
def smooth(ob):
    for p in ob.data.polygons: p.use_smooth=True

# ---------------------------------------------------------------- CORPS
bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=1.5,depth=0.9,location=(0,0,0))
body=bpy.context.object; body.name="body"; body.rotation_euler[0]=math.radians(90)
bpy.ops.object.transform_apply(rotation=True)
bv=body.modifiers.new("bev","BEVEL"); bv.width=0.1; bv.segments=2
add(body,M_ARMOR); smooth(body)
bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=1.64,depth=0.34,location=(0,0,0))
ring=bpy.context.object; ring.name="ring"; ring.rotation_euler[0]=math.radians(90)
bpy.ops.object.transform_apply(rotation=True); add(ring,M_PLATE); smooth(ring)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.6,location=(0,-0.5,0))
core=bpy.context.object; core.name="core"; add(core,M_CORE); smooth(core)
# lueur INTERNE : hotspot vert-or ~25% plus clair que le bord (appelle le tir, sans blanchir)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.32,location=(0,-1.02,0.02))
hot=bpy.context.object; hot.name="core_hot"; add(hot,mat_emit((0.5,1.0,0.18),0.9)); smooth(hot)
# halo de glow autour du coeur (faux bloom)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.05,location=(0,-0.55,0))
hal=bpy.context.object; hal.name="core_glow"; add(hal,M_GLOW); smooth(hal)
bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=0.82,depth=0.4,location=(0,-0.25,0))
alv=bpy.context.object; alv.name="alveole"; alv.rotation_euler[0]=math.radians(90)
bpy.ops.object.transform_apply(rotation=True); add(alv,M_ARMOR); smooth(alv)

# ---------------------------------------------------------------- polylignes des cous (rest)
# chaque cou : liste de points 3D formant une courbe serpentine (socle -> haut, arc exterieur)
def arc(socket, out, up, n=7, forward=0.35, curl=0.5):
    """construit n+1 points : monte en 'up', s'etale en 'out', recourbe vers l'avant (-y) en haut."""
    pts=[]
    for i in range(n+1):
        t=i/n
        x=socket.x+out*math.sin(t*1.3)
        z=socket.z+up*t
        # avance puis recourbe vers le joueur en haut
        y=socket.y - forward*math.sin(t*math.pi) - curl*t*t
        pts.append(Vector((x,y,z)))
    return pts

NECKS={
 "C":arc(Vector((0.0,-0.1,0.95)), out=0.0,  up=2.5, forward=0.2, curl=0.9),
 "L":arc(Vector((-0.9,-0.1,0.45)),out=-1.7, up=2.1, forward=0.3, curl=0.7),
 "R":arc(Vector(( 0.9,-0.1,0.45)),out= 1.7, up=2.1, forward=0.3, curl=0.7),
}

# ---------------------------------------------------------------- armature
arm_data=bpy.data.armatures.new("hydre_arm")
arm=bpy.data.objects.new("hydre_arm",arm_data); scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
chains={}
for name,pts in NECKS.items():
    prev=None; chain=[]
    for i in range(len(pts)-1):
        b=arm_data.edit_bones.new(f"n_{name}_{i}")
        b.head=pts[i].copy(); b.tail=pts[i+1].copy()
        if prev: b.parent=prev; b.use_connect=True
        prev=b; chain.append(b.name)
    chains[name]=chain
bpy.ops.object.mode_set(mode='OBJECT')

def skin_to_bone(ob, bonename):
    """rend l'objet rigide a UN os (vertex group plein + modifier armature) ;
    garde sa position rest et le fait suivre l'os quand on pose."""
    vg=ob.vertex_groups.new(name=bonename)
    vg.add(list(range(len(ob.data.vertices))),1.0,'REPLACE')
    md=ob.modifiers.new("arm","ARMATURE"); md.object=arm
    ob.parent=arm

# ---------------------------------------------------------------- tube a frames (parallel transport)
def tube_from_polyline(pts, r0, r1, ring_n=10):
    # tangentes
    tang=[]
    for i in range(len(pts)):
        if i==0: t=(pts[1]-pts[0])
        elif i==len(pts)-1: t=(pts[-1]-pts[-2])
        else: t=(pts[i+1]-pts[i-1])
        tang.append(t.normalized())
    # frame initiale
    up=Vector((0,0,1))
    nrm=(up-tang[0]*up.dot(tang[0]))
    if nrm.length<1e-4: nrm=Vector((1,0,0))
    nrm.normalize(); binm=tang[0].cross(nrm).normalized()
    verts=[]; faces=[]; rings=[]
    for i,p in enumerate(pts):
        if i>0:  # parallel transport
            v=tang[i-1].cross(tang[i])
            if v.length>1e-5:
                ang=math.asin(min(1,v.length)); R=Matrix.Rotation(ang,4,v.normalized())
                nrm=(R@nrm).normalized(); binm=(R@binm).normalized()
        nrm=(nrm-tang[i]*nrm.dot(tang[i])).normalized(); binm=tang[i].cross(nrm).normalized()
        t=i/(len(pts)-1); r=r0*(1-t)+r1*t
        idx=[]
        for a in range(ring_n):
            ang=2*math.pi*a/ring_n
            off=nrm*math.cos(ang)*r+binm*math.sin(ang)*r
            idx.append(len(verts)); verts.append(p+off)
        rings.append(idx)
    for k in range(len(rings)-1):
        for a in range(ring_n):
            a2=(a+1)%ring_n
            faces.append([rings[k][a],rings[k][a2],rings[k+1][a2],rings[k+1][a]])
    return verts,faces,rings

def make_neck(name,pts,chain):
    verts,faces,rings=tube_from_polyline(pts,0.42,0.2,ring_n=10)
    me=bpy.data.meshes.new(f"neck_{name}"); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new(f"neck_{name}",me); scene.collection.objects.link(ob)
    add(ob,M_ARMOR); smooth(ob)
    for bn in chain: ob.vertex_groups.new(name=bn)
    for k,idx in enumerate(rings):
        seg=min(k,len(chain)-1); vg=ob.vertex_groups[chain[seg]]
        for vi in idx: vg.add([vi],1.0,'REPLACE')
    md=ob.modifiers.new("arm","ARMATURE"); md.object=arm; ob.parent=arm
    # anneaux-plaques le long du cou (look blinde)
    for k in range(1,len(pts)-1,2):
        p=pts[k]; t=(pts[k+1]-pts[k-1]).normalized()
        bpy.ops.mesh.primitive_torus_add(location=p, major_radius=0.30*(1-k/len(pts))+0.22, minor_radius=0.06)
        tor=bpy.context.object; tor.name=f"plate_{name}_{k}"
        z=Vector((0,0,1)); axis=z.cross(t)
        if axis.length>1e-4: tor.rotation_euler=axis.normalized().to_track_quat('Z','Y').to_euler()
        add(tor,M_PLATE); smooth(tor)
        seg=min(k,len(chain)-1); skin_to_bone(tor,chain[seg])
    return ob

def make_head(name,pts,chain,sidebias):
    """tete orientee vers le JOUEUR (bas-avant). Repere local : f=avant(-y,-z),
    r=droite, u=haut. Les yeux/gueule regardent la camera."""
    tip=pts[-1]
    f=Vector((sidebias,-0.8,-0.5)).normalized()        # la tete regarde en bas vers le joueur
    r=f.cross(Vector((0,0,1)))
    if r.length<1e-4: r=Vector((1,0,0))
    r.normalize(); u=r.cross(f).normalized()
    quat=Matrix((r,f,u)).transposed().to_quaternion()  # +Y local -> f (museau), +Z local -> u
    rotE=quat.to_euler()
    parts=[]
    # crane allonge (museau vers l'avant)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=0.42,location=tip)
    hd=bpy.context.object; hd.name=f"head_{name}"; hd.scale=(1.0,1.55,0.82)
    hd.rotation_euler=rotE; add(hd,M_ARMOR); smooth(hd); parts.append(hd)
    # machoire inferieure (prisme sous le museau)
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=0.3,radius2=0.05,depth=0.78,location=tip+f*0.5)
    jw=bpy.context.object; jw.name=f"jaw_{name}"
    jw.rotation_euler=f.to_track_quat('Z','Y').to_euler(); add(jw,M_PLATE); smooth(jw); parts.append(jw)
    # gueule emissive (lueur toxique dans la bouche)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16,location=tip+f*0.34-u*0.04)
    mo=bpy.context.object; mo.name=f"mouth_{name}"; add(mo,M_MOUTH); parts.append(mo)
    # 2 cornes vers l'arriere-haut
    for sx in (-0.22,0.22):
        bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=0.09,radius2=0.0,depth=0.55,
            location=tip+r*sx-f*0.15+u*0.3)
        hn=bpy.context.object; hn.name=f"horn_{name}"
        hn.rotation_euler=(u-f*0.4).to_track_quat('Z','Y').to_euler()
        add(hn,M_ARMOR); smooth(hn); parts.append(hn)
    # couronne de CROCS autour de la gueule (plus gros/marques)
    for a in range(10):
        ang=2*math.pi*a/10
        pos=tip+f*0.46+(r*math.cos(ang)+u*math.sin(ang))*0.19
        bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=0.055,radius2=0.0,depth=0.24,location=pos)
        th=bpy.context.object; th.name=f"tooth_{name}"
        th.rotation_euler=f.to_track_quat('Z','Y').to_euler(); add(th,M_PLATE); smooth(th); parts.append(th)
    # 2 yeux emissifs (regardent le joueur) + halo
    for sx in (-0.19,0.19):
        ep=tip+r*sx+f*0.16+u*0.07
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12,location=ep)
        ey=bpy.context.object; ey.name=f"eye_{name}"; add(ey,M_EYE); parts.append(ey)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22,location=ep)
        eg=bpy.context.object; eg.name=f"eyeglow_{name}"; add(eg,M_GLOW_EYE); parts.append(eg)
    for ob in parts:
        skin_to_bone(ob,chain[-1])

SIDEBIAS={"C":0.0,"L":-0.35,"R":0.35}

for name,pts in NECKS.items():
    make_neck(name,pts,chains[name]); make_head(name,pts,chains[name],SIDEBIAS[name])

# ---------------------------------------------------------------- camera + lumieres
cam_data=bpy.data.cameras.new("cam"); cam_data.type='ORTHO'; cam_data.ortho_scale=7.6
cam=bpy.data.objects.new("cam",cam_data); scene.collection.objects.link(cam)
cam.location=(0,-9,1.9); cam.rotation_euler=(math.radians(84),0,0); scene.camera=cam
def light(name,typ,energy,loc,rot,col=(1,1,1),size=5):
    l=bpy.data.lights.new(name,typ); l.energy=energy
    if typ=='AREA': l.size=size
    l.color=col; o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=rot
    scene.collection.objects.link(o); return o
light("key",'AREA',1100,(-4.5,-5,6.5),(math.radians(50),0,math.radians(-33)),size=7)
light("rim",'AREA',850,(4.5,3.5,3.5),(math.radians(118),0,math.radians(32)),col=(0.35,1.0,0.35),size=6)
light("fill",'AREA',320,(2,-7,-2),(math.radians(100),0,math.radians(20)),col=(0.55,0.8,1.0),size=9)
light("top",'AREA',400,(0,-2,7),(math.radians(10),0,0),col=(0.6,1.0,0.5),size=6)

scene.render.filepath=OUT
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("RENDERED ->",OUT)
