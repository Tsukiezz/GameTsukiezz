"""Build the Tsuventure rover, smelter, oil specimen and fuel can icon in Blender."""
from collections import defaultdict
import json
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.runtime/lunar-industry'
OUT.mkdir(parents=True, exist_ok=True)
COLORS = {
    'ceramic': ('dae5f3', .29, .26), 'navy': ('182742', .42, .30),
    'rubber': ('252933', .87, .0), 'titanium': ('718194', .40, .66),
    'mesh': ('49505d', .55, .38), 'silver': ('adbccd', .33, .52),
    'fabric': ('364e78', .80, .0), 'champagne': ('bc9b64', .35, .50),
    'blue': ('69eaf7', .28, .0), 'white': ('edf7ff', .30, .0),
    'orange': ('ff9a48', .42, .0), 'iron': ('353d4b', .49, .48),
    'rock': ('45465b', .91, .0), 'oil': ('252138', .20, .18),
    'oil_glint': ('7c6b9f', .25, .20)
}
EMISSIVE = {'blue', 'white', 'orange'}
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def coords(p):
    x, y, z = p
    return Vector((x, -z, y))


def srgb(s):
    return tuple(int(s[i:i+2], 16)/255 for i in (0, 2, 4))


def linear(value):
    return value/12.92 if value <= .04045 else ((value+.055)/1.055)**2.4


materials = {}
for key, (color, roughness, metalness) in COLORS.items():
    mat = bpy.data.materials.new('MAT_'+key)
    mat.diffuse_color = (*map(linear, srgb(color)), 1)
    mat.use_nodes = True
    node = next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'), None)
    if node is None:
        node=mat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
        output=next((n for n in mat.node_tree.nodes if n.type=='OUTPUT_MATERIAL'),None)
        if output is None:
            output=mat.node_tree.nodes.new('ShaderNodeOutputMaterial')
        mat.node_tree.links.new(node.outputs['BSDF'],output.inputs['Surface'])
    node.inputs['Base Color'].default_value = mat.diffuse_color
    node.inputs['Roughness'].default_value = roughness
    node.inputs['Metallic'].default_value = metalness
    if key in EMISSIVE:
        node.inputs['Emission Color'].default_value = mat.diffuse_color
        node.inputs['Emission Strength'].default_value = .8
    materials[key] = mat


def finish(obj, name, mat, part):
    obj.name = name
    obj.data.materials.append(materials[mat])
    obj['part'], obj['surface'] = part, mat
    return obj


def box(name, position, size, material, bevel=.05, part='body'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=coords(position))
    obj = bpy.context.object
    obj.dimensions = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        modifier = obj.modifiers.new('Rounded panel edges', 'BEVEL')
        modifier.width, modifier.segments = bevel, 2
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return finish(obj, name, material, part)


def shaft(name, a, b, radius, material, part='body', tip=None, sides=16):
    delta = coords(b)-coords(a)
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=radius, radius2=radius if tip is None else tip,
                                    depth=delta.length, location=(coords(a)+coords(b))*.5)
    obj = bpy.context.object
    obj.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices)==4
    return finish(obj, name, material, part)


def tube(name, points, radius, material):
    for a, b in zip(points, points[1:]):
        shaft(name, a, b, radius, material, sides=12)


def hull(name, sections, material):
    # Each section supplies Z, bottom and top Y, half-width and chamfer.
    points = []
    for z, bottom, top, width, cut in sections:
        points.extend(coords((x, y, z)) for x,y in [
            (-width+cut,bottom),(width-cut,bottom),(width,bottom+cut),(width,top-cut),
            (width-cut,top),(-width+cut,top),(-width,top-cut),(-width,bottom+cut)])
    faces = [tuple(reversed(range(8)))]
    for i in range(len(sections)-1):
        for j in range(8):
            a, b = 8*i+j, 8*i+(j+1)%8
            faces.append((a,b,b+8,a+8))
    faces.append(tuple(range(len(points)-8,len(points))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    modifier = obj.modifiers.new('Ceramic panel edges', 'BEVEL')
    modifier.width, modifier.segments = .035, 3
    obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return finish(obj,name,material,'body')


def arc_panel(name, x, y, z, inside, outside, width, start, end, material, part='body'):
    segments=18
    vertices=[]
    for i in range(segments+1):
        angle=start+(end-start)*i/segments
        for offset,radius in [(-width/2,inside),(width/2,inside),(width/2,outside),(-width/2,outside)]:
            vertices.append(coords((x+offset,y+radius*sin(angle),z+radius*cos(angle))))
    faces=[(3,2,1,0)]
    for i in range(segments):
        for j in range(4):
            a,b=i*4+j,i*4+(j+1)%4
            faces.append((a,b,b+4,a+4))
    faces.append(tuple(range(segments*4,segments*4+4)))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    for face in mesh.polygons:
        face.use_smooth=True
    return finish(obj,name,material,part)


def rover():
    hull('Armored lower tub', [(-1.90,.48,.93,.74,.13),(-1.39,.45,1.08,.91,.16),
                              (1.12,.43,.96,.87,.16),(1.95,.54,.84,.63,.12)], 'navy')
    hull('Tapered nose shell', [(.48,.86,1.12,.77,.10),(1.02,.88,1.32,.91,.11),
                               (1.66,.70,1.16,.85,.14),(1.98,.69,.99,.61,.13)], 'ceramic')
    hull('Closed rear cargo module', [(-1.97,.82,1.23,.71,.12),(-1.52,.81,1.40,.89,.16),
                                      (-.92,.84,1.25,.83,.11)], 'ceramic')
    box('Front skid plate',(0,.56,1.87),(1.25,.18,.28),'titanium')
    tube('LED brow',[(-.79,1.00,1.81),(-.61,.98,1.997),(.61,.98,1.997),(.79,1.00,1.81)],.025,'white')
    for side in [-1,1]:
        x=side*.47
        box('Bucket seat',(x,1.01,-.28),(.61,.15,.62),'fabric',.073)
        back=box('Seat back',(x,1.36,-.62),(.59,.68,.17),'navy',.074)
        back.rotation_euler.x=-.22
        pad=box('Seat upholstery',(x,1.35,-.523),(.44,.52,.08),'fabric',.038)
        pad.rotation_euler.x=-.22
        box('Headrest',(x,1.72,-.69),(.35,.25,.16),'navy',.05)
        box('Side sill',(side*.83,.93,-.20),(.18,.23,1.52),'ceramic')
        box('Side status strip',(side*.928,.94,-.21),(.018,.025,.77),'blue',.004)
        box('Adaptive corner lamp',(side*.57,.77,1.96),(.15,.09,.072),'blue',.016)
        box('Rear lamp',(side*.55,1.03,-1.972),(.29,.063,.034),'orange',.012)
        for z in [-1.34,1.34]:
            wheel_x=side*1.105
            arc_panel('Sculpted wheel arch',wheel_x,.54,z,.625,.69,.47,.12,pi-.12,'ceramic')
            for arm_z in [-.19,.19]:
                shaft('Suspension link',(side*.57,.61,z+arm_z),(wheel_x,.50,z),.039,'titanium')
            shaft('Damped strut',(side*.66,1.03,z),(side*1.03,.53,z),.057,'titanium')
    tube('Structural roll hoop',[(-.76,1.10,-.92),(-.67,1.83,-.86),(-.49,1.94,-.84),
                                 (.49,1.94,-.84),(.67,1.83,-.86),(.76,1.10,-.92)],.061,'navy')
    box('Digital dash enclosure',(0,1.322,.47),(1.32,.235,.20),'navy',.065)
    screen=box('Navigation panel',(0,1.365,.35),(.91,.135,.027),'blue',.012)
    screen.rotation_euler.x=.27
    wheel=(.47,1.41,.21)
    wx,wy,wz=wheel
    shaft('Steering column',wheel,(wx,1.31,.44),.048,'titanium')
    bpy.ops.mesh.primitive_torus_add(location=coords(wheel),rotation=(pi/2,0,0),
        major_segments=40,minor_segments=10,major_radius=.205,minor_radius=.029)
    rim=bpy.context.object
    for face in rim.data.polygons:
        face.use_smooth=True
    finish(rim,'Continuous steering rim','rubber','steering_wheel')
    for a in [pi/8,7*pi/8,1.5*pi]:
        shaft('Steering spoke',(wx,wy,wz+.012),(wx+.185*cos(a),wy+.185*sin(a),wz),
              .022,'titanium','steering_wheel',sides=8)
    shaft('Steering hub',(wx,wy,wz-.034),(wx,wy,wz+.035),.065,'navy','steering_wheel',sides=14)
    box('Steering status lamp',(wx,wy+.022,wz-.041),(.052,.014,.01),'blue',.003,'steering_wheel')
    for i in range(16):
        a,b=pi*i/16,pi*(i+1)/16
        shaft('Crescent badge',(.103*cos(a),1.236,1.41+.073*sin(a)),
              (.103*cos(b),1.236,1.41+.073*sin(b)),.014,'champagne',sides=8)
    pivots={'steering_wheel':wheel}
    for side in [-1,1]:
        for z in [-1.34,1.34]:
            name=('left' if side<0 else 'right')+('_front' if z>0 else '_rear')
            x,y=side*1.105,.535
            pivots[name]=[x,y,z]
            arc_panel('Airless wheel tread',x,y,z,.411,.535,.404,0,2*pi,'rubber',name)
            shaft('In-wheel motor',(x-.205,y,z),(x+.205,y,z),.184,'titanium',name,sides=20)
            for i in range(16):
                a=2*pi*i/16
                for edge in [-1,1]:
                    p=x+edge*.183
                    for offset in [-.13,.13]:
                        shaft('Lattice spoke',(p,y+.16*sin(a),z+.16*cos(a)),
                              (p,y+.427*sin(a+offset),z+.427*cos(a+offset)),.018,'mesh',name,sides=6)
            for i in range(22):
                a=2*pi*i/22
                lug=box('Chevron tread block',(x,y+.535*sin(a),z+.535*cos(a)),
                        (.408,.102,.035),'mesh',.009,name)
                lug.rotation_euler.x=-a
    return pivots


def smelter():
    box('Long industrial foundation',(0,.31,0),(28,.62,14),'iron',.18)
    box('Overhead structural beam',(0,10.6,-2),(26,.75,2.3),'silver',.17)
    for x in [-10,0,10]:
        box('Kiln shell',(x,4.7,-1),(6.4,8.3,7.6),'navy',.45)
        shaft('Vertical refinery vessel',(x,2,-1),(x,10.15,-1),3.13,'titanium',sides=24)
        shaft('Furnace throat',(x,5.1,2.50),(x,5.1,3.02),2.02,'iron',sides=24)
        shaft('Refractory hot glass',(x,5.1,3.01),(x,5.1,3.06),1.60,'orange','kiln',sides=24)
        for i in range(5):
            box('Heat shield fin',(x,3.9+.60*i,3.08),(2.97,.20,.17),'iron',.04)
        box('Ore transfer chute',(x,2.05,3.38),(4.0,1.08,2.2),'titanium',.18)
        box('Kiln status bar',(x,2.55,4.50),(3.7,.14,.04),'blue',.015)
        shaft('Exhaust manifold',(x,9.8,-2),(x,13.2,-2),.55,'iron')
        for s in [-1,1]:
            box('Kiln vertical brace',(x+s*2.83,4.50,2.53),(.33,7.82,.35),'silver')
    box('Front loading rail',(0,.82,5.0),(26,.29,1.6),'titanium')
    box('Control pedestal',(0,1.22,5.68),(2.8,1.62,1.28),'iron',.19)
    box('Operator touch display',(0,2.05,6.17),(2.40,.43,.14),'blue',.08)
    return {}


def oil():
    for p,s,material in [((0,.26,0),(.67,.42,.50),'rock'),((-.35,.33,.18),(.36,.34,.34),'rock'),
                         ((.27,.40,-.16),(.41,.47,.35),'rock'),((.12,.37,.35),(.50,.19,.28),'oil'),
                         ((.28,.54,.19),(.23,.19,.19),'oil'),((-.19,.55,.25),(.17,.09,.15),'oil_glint')]:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,location=coords(p))
        obj=bpy.context.object
        obj.scale=(s[0],s[2],s[1])
        finish(obj,'Bituminous ore',material,'body')
    return {}


def fuel_can():
    box('Fuel can shell',(0,.53,0),(.76,.94,.37),'champagne',.09)
    box('Impact resistant base',(0,.108,0),(.72,.16,.395),'navy',.045)
    for side in [-1,1]:
        box('Inset stamped panel',(0,.55,side*.187),(.53,.58,.045),'iron',.023)
        box('Fuel marker',(0,.55,side*.214),(.34,.30,.028),'orange',.018)
        box('Fuel marker stem',(-.058,.55,side*.233),(.027,.192,.011),'navy',.004)
        for angle,height in [(.78,.597),(-.78,.503)]:
            stroke=box('Fuel marker arm',(.015,height,side*.233),(.132,.028,.011),'navy',.004)
            stroke.rotation_euler.y=angle
    for x in [-.31,-.045]:
        box('Carry handle mount',(x,1.018,0),(.08,.17,.14),'navy',.024)
    box('Carry handle grip',(-.177,1.108,0),(.35,.075,.15),'navy',.024)
    shaft('Filler neck',(.23,.96,0),(.23,1.065,0),.101,'silver')
    shaft('Screw cap',(.23,1.045,0),(.23,1.119,0),.126,'navy',sides=12)
    return {}


def export(objects, pivots):
    groups=defaultdict(lambda: {'p': [], 'n': [], 'i': []})
    graph=bpy.context.evaluated_depsgraph_get()
    for original in objects:
        obj=original.evaluated_get(graph)
        mesh=obj.to_mesh()
        mesh.calc_loop_triangles()
        part,material=original['part'],original['surface']
        origin=Vector(pivots.get(part,(0,0,0)))
        bucket=groups[part,material]
        normals=obj.matrix_world.to_3x3().inverted().transposed()
        existing={}
        for tri in mesh.loop_triangles:
            for vertex,loop in zip(tri.vertices,tri.loops):
                p=obj.matrix_world@mesh.vertices[vertex].co
                n=(normals@mesh.corner_normals[loop].vector).normalized()
                key=tuple(round(v,4) for v in (p.x-origin.x,p.z-origin.y,-p.y-origin.z,n.x,n.z,-n.y))
                index=existing.get(key)
                if index is None:
                    index=len(bucket['p'])//3
                    existing[key]=index
                    bucket['p'].extend(key[:3]);bucket['n'].extend(key[3:])
                bucket['i'].append(index)
        obj.to_mesh_clear()
    return dict(pivots=pivots,meshes=[dict(part=p,material=m,**data) for (p,m),data in groups.items()])


scene=bpy.context.scene
models={}
collections={}
for name,builder in [('rover',rover),('smelter',smelter),('oil',oil),('fuel_can',fuel_can)]:
    before=set(bpy.data.objects)
    pivots=builder()
    objects=sorted(set(bpy.data.objects)-before,key=lambda obj:obj.name)
    collection=bpy.data.collections.new('Tsuventure_'+name)
    scene.collection.children.link(collection)
    collections[name]=collection
    for obj in objects:
        for parent in list(obj.users_collection):
            parent.objects.unlink(obj)
        collection.objects.link(obj)
    bpy.context.view_layer.update()
    if name!='fuel_can':models[name]=export(objects,pivots)

path=ROOT/'demo/features/technology/data/lunar-industry.js'
payload=dict(materials={k:[int(c,16),r,m,k in EMISSIVE] for k,(c,r,m) in COLORS.items()},models=models)
path.write_text('// Generated in Blender by tools/build_lunar_industry.py.\nconst LUNAR_INDUSTRY_ART = '+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf-8')
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=scene.render.resolution_y=512
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type='ORTHO'
scene.camera=camera
lights=[]
for p,energy,size,color in [((-4,-6,8),960,5,(1,.9,.78)),((6,-2,5),670,6,(.58,.78,1)),((3,5,6),1100,5,(.40,.66,1))]:
    bpy.ops.object.light_add(type='AREA',location=p)
    light=bpy.context.object
    light.data.energy,light.data.size,light.data.color=energy,size,color
    lights.append((light,Vector(p),energy,size))


def stage(name, target, angle, scale, light_scale=1):
    for key,collection in collections.items():
        collection.hide_render=collection.hide_viewport=key!=name
    center=Vector(target)
    camera.location=center+Vector(angle)
    camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=scale
    for light,power_base,energy,size in lights:
        light.location=center+power_base*light_scale
        light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.energy=energy*light_scale**2
        light.data.size=size*light_scale


stage('rover',(0,0,.85),(-4,-7,3.65),5.50)
destination=ROOT/'Assets/Art/Blender/Environments/TsuventureLunarIndustry.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)
for name,target,angle,scale,light_scale,preview in [
    ('rover',(0,0,.85),(-4,-7,3.65),5.5,1,'moon_rover'),
    ('smelter',(0,0,5.5),(14,-34,19),34,5,'space_smelter'),
    ('oil',(0,0,.36),(-2,-3,2),1.85,.52,'oil_ore'),
    ('fuel_can',(0,0,.60),(-2,-5,2),1.45,.55,'kerosene_can'),
]:
    stage(name,target,angle,scale,light_scale)
    scene.render.filepath=str(OUT/(preview+'.png'))
    bpy.ops.render.render(write_still=True)
