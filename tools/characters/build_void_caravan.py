"""Author and export the articulated Void Merchant caravan from Blender."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
colors = {
    "indigo": "243852", "fold": "384f72", "linen": "d5b78e", "gold": "bf8d50",
    "skin": "a36b50", "ink": "24262d", "leather": "704735", "sand": "b98556",
    "cream": "ddbd91", "teal": "348b83", "ruby": "983b4a", "jade": "69dfca",
}
materials = {}
for name, color in colors.items():
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    srgb = [int(color[i:i+2], 16) / 255 for i in (0, 2, 4)]
    linear = [v/12.92 if v < .04045 else ((v+.055)/1.055)**2.4 for v in srgb]
    shader.inputs["Base Color"].default_value = (*linear, 1)
    shader.inputs["Roughness"].default_value = .68
    shader.inputs["Metallic"].default_value = .48 if name == "gold" else .02
    material.diffuse_color = (*linear, 1)
    materials[name] = material

def blender(point):
    return Vector((point[0], -point[2], point[1]))

def blob(name, color, at, scale, segments=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=10, location=blender(at))
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale[0], scale[2], scale[1]
    obj.data.materials.append(materials[color])
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj

def bone(name, color, a, b, width, depth=None):
    a, b = Vector(a), Vector(b)
    obj = blob(name, color, (a+b)*.5, (width, (a-b).length*.55, depth or width), 12)
    obj.rotation_euler = (blender(b)-blender(a)).to_track_quat("Z", "Y").to_euler()
    return obj

def wrap(name, color, rings):
    vertices = [blender((x+rx*math.cos(i*math.tau/24),y,z+rz*math.sin(i*math.tau/24)))
                for x,y,z,rx,rz in rings for i in range(24)]
    faces = [(r*24+i,r*24+(i+1)%24,(r+1)*24+(i+1)%24,(r+1)*24+i)
             for r in range(len(rings)-1) for i in range(24)]
    faces += [tuple(range(23,-1,-1)), tuple(range((len(rings)-1)*24,len(rings)*24))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], [tuple(reversed(face)) for face in faces])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(materials[color])
    for polygon in mesh.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return obj

parts = {"Traveler":{}, "Camel":{}}
def add(actor, joint, pivot, *objects):
    parts[actor].setdefault(joint, {"pivot":pivot, "objects":[]})["objects"].extend(objects)

t = "Traveler"
body = [
    wrap("Fitted indigo coat","indigo",[(0,.36,.02,.506,.31),(0,.52,.02,.47,.31),(0,.96,.02,.34,.25),
         (0,1.25,.02,.33,.22),(0,1.57,0,.43,.25),(0,1.66,0,.26,.20)]),
    wrap("Sash","ruby",[(0,1.06,0,.375,.259),(0,1.18,0,.365,.251)]),
    blob("Sash clasp","gold",(.055,1.127,-.264),(.104,.072,.027)),
    blob("Jade buckle","jade",(.055,1.127,-.29),(.042,.045,.014)),
    blob("Hood","linen",(0,1.94,.027),(.295,.345,.28)),
    blob("Face","skin",(0,1.94,-.195),(.213,.201,.13)),
    blob("Nose","skin",(0,1.955,-.31),(.044,.06,.044)),
    wrap("Turban bands","linen",[(0,2.05,.015,.289,.278),(0,2.11,0,.306,.286),(0,2.18,.016,.292,.257),(0,2.25,.029,.216,.213)]),
    wrap("Wrapped scarf","teal",[(0,1.67,0,.277,.214),(0,1.77,-.005,.304,.264),(0,1.82,-.019,.275,.27)]),
    bone("Hanging scarf","teal",(.2,1.75,.14),(.45,1.25,.39),.13,.051),
    blob("Satchel","leather",(.415,1.0,.09),(.16,.235,.167)),
    blob("Satchel flap","fold",(.43,1.11,.096),(.172,.095,.176)),
    bone("Leather strap","leather",(-.27,1.61,-.23),(.4,.97,-.22),.043,.021),
    bone("Staff","leather",(-.62,.06,-.26),(-.62,1.92,-.28),.037),
    blob("Staff crystal","jade",(-.62,1.93,-.28),(.079,.12,.075)),
]
for side in (-1,1):
    body += [
        bone("Sleeve","fold",(side*.375,1.57,0),(side*.54,1.19,-.09),.143),
        bone("Cuff","linen",(side*.54,1.23,-.082),(side*.574,1.14,-.155),.095),
        blob("Hand","skin",(side*.59,1.16,-.19),(.072,.102,.073)),
        blob("Eye","ink",(side*.087,1.994,-.306),(.033,.018,.014)),
        bone("Embroidery","gold",(side*.21,1.02,-.246),(side*.30,.42,-.259),.016,.009),
    ]
    pivot=(side*.19,.64,.01)
    add(t,"Leg"+str(side),pivot,bone("Boot shaft","leather",pivot,(side*.19,.15,0),.113),
        blob("Boot toe","leather",(side*.19,.095,-.061),(.126,.092,.196)))
add(t,"Body",(0,0,0),*body)

c = "Camel"
trunk = [
    blob("Barrel chest","sand",(0,1.62,0),(.53,.56,1.06),24),
    blob("Shoulder","sand",(0,1.65,-.66),(.46,.61,.48)),
    blob("Hindquarters","sand",(0,1.57,.66),(.45,.50,.47)),
    blob("Hump","sand",(0,2.08,.26),(.41,.625,.54),24),
    bone("Lower neck","sand",(0,1.48,-.71),(0,2.15,-1.15),.27,.30),
    bone("Upright neck","sand",(0,1.99,-1.13),(0,2.98,-1.20),.19,.23),
    bone("Tail","leather",(0,1.64,1.01),(0,.97,1.22),.065),
    blob("Tail tuft","ink",(0,.93,1.22),(.074,.139,.075)),
    blob("Saddle pad","teal",(0,2.04,.29),(.51,.348,.66)),
    blob("Pack saddle","leather",(0,2.27,.31),(.37,.205,.38)),
]
head = [
    blob("Camel skull","sand",(0,2.89,-1.32),(.23,.28,.391)),
    blob("Long muzzle","cream",(0,2.78,-1.606),(.19,.181,.318)),
    blob("Lower lip","leather",(0,2.686,-1.627),(.167,.061,.247)),
    blob("Noseband","ruby",(0,2.85,-1.649),(.201,.058,.115)),
]
for side in (-1,1):
    head += [
        blob("Eye","ink",(side*.20,2.99,-1.47),(.035,.035,.048)),
        blob("Nostril","ink",(side*.13,2.828,-1.857),(.031,.019,.026)),
        bone("Ear","sand",(side*.15,3,-1.18),(side*.25,3.21,-1.13),.067,.08),
        bone("Bridle","ruby",(side*.21,2.94,-1.32),(side*.163,2.82,-1.69),.023,.018)
    ]
    trunk += [
        blob("Patterned pannier","indigo",(side*.50,1.67,.23),(.26,.412,.52)),
        blob("Pannier flap","ruby",(side*.555,1.91,.23),(.221,.16,.52)),
        bone("Pannier braid","gold",(side*.757,1.89,-.16),(side*.757,1.89,.62),.022),
        blob("Water gourd","leather",(side*.50,1.65,.77),(.171,.229,.163)),
    ]
    for z in (-.63,.66):
        pivot=(side*.31,1.43,z)
        knee=(side*.34,.77,z-.07)
        ankle=(side*.34,.15,z+.06)
        add(c,"Leg"+str(side)+str(z),pivot,bone("Thigh","sand",pivot,knee,.128),
            bone("Shin","sand",knee,ankle,.084),
            blob("Split hoof","ink",(side*.34,.101,z+.016),(.105,.10,.15)),
            blob("Knee","cream",knee,(.107,.133,.106)))
add(c,"Body",(0,0,0),*trunk)
add(c,"Head",(0,2.76,-1.21),*head)

output={}
triangle_count=0
for actor,joints in parts.items():
    parent=bpy.data.objects.new(actor,None)
    bpy.context.collection.objects.link(parent)
    output[actor]={}
    for name,part in joints.items():
        bins={}
        for obj in part["objects"]:
            bpy.context.view_layer.update()
            obj.data.calc_loop_triangles()
            palette=obj.data.materials[0].name
            batch=bins.setdefault(palette,{"p":[],"n":[],"i":[]})
            offset=len(batch["p"])//3
            normal_matrix=obj.matrix_world.to_3x3().inverted().transposed()
            for v in obj.data.vertices:
                p=obj.matrix_world @ v.co
                point=(p.x,p.z,-p.y)
                n=(normal_matrix @ v.normal).normalized()
                batch["p"].extend(round(value-pivot,4) for value,pivot in zip(point,part["pivot"]))
                batch["n"].extend(round(value,4) for value in (n.x,n.z,-n.y))
            for triangle in obj.data.loop_triangles:
                batch["i"].extend(offset+i for i in triangle.vertices)
                triangle_count+=1
            obj.parent=parent
        output[actor][name]={"pivot":part["pivot"], "bins":bins}
    if actor=="Camel":
        parent.location=blender((1.9,0,1.2))
assert 0 < triangle_count < 25_000, triangle_count

destination=ROOT/"demo/features/world/data/void-caravan.js"
destination.write_text("// Blender export. See tools/characters/build_void_caravan.py.\nconst VOID_CARAVAN_ART = "+
    json.dumps({"colors":colors,"actors":output},separators=(",",":"))+";\n",encoding="utf-8")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"Assets/Art/Blender/Characters/VoidMerchantCaravan.blend"),compress=True)
print("Caravan triangles:",triangle_count)
