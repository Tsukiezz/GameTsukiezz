"""Build the editable Tsuventure cast and bake bone-local game geometry in Blender."""
from collections import defaultdict
import json
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
WINGS_ONLY = '--wings-only' in sys.argv
NINJA_ONLY = '--ninja-only' in sys.argv
ARMOR_ONLY = '--new-armors' in sys.argv
CAST = dict(zip(('space_moon_ninja','mars_robot','millennium_dragon','monkey_king','ocean_queen'), range(-6,7,3)))
EXPORT_MODELS = ({'space_moon_ninja'} if NINJA_ONLY else {'crystal_wings'} if WINGS_ONLY
                 else {'legendary','titan'} if ARMOR_ONLY else CAST.keys() if '--cast-only' in sys.argv else None)
PALETTE = {
    'ink': '181B32', 'carbon': '28243C', 'violet': '5F4686', 'lavender': 'A884D3',
    'silver': 'D5DFEC', 'ivory': 'F1DEBB', 'gold': 'E5AE54', 'bronze': '865030',
    'clay': 'AD442E', 'rust': '622C2A', 'amber': 'FFAE4C', 'red': 'B72946',
    'burgundy': '631B35', 'fur': '8F4C39', 'skin': 'A15E48', 'peach': 'DB9875',
    'jade': '218676', 'darkjade': '144D50', 'mint': '79D8AB', 'teal': '148B9E',
    'aqua': '64E5F1', 'blue': '3159A7', 'abyss': '1C345B', 'pearl': 'F9C9D9',
    'emerald': '2BA954', 'leaf': '8DE775', 'wood': '583C3A', 'steel': '677C95',
    'lightsteel': 'A5BAD0', 'glass': '426D8B', 'sand': 'C7A16E',
    'wing_night': '283B76', 'wing_iris': '625EAD', 'wing_blue': '389CCB',
    'wing_lilac': 'AD91E7', 'wing_cyan': '78E9EF', 'wing_frost': 'D9F8FF',
    'wing_silver': '91A8C6', 'eye_white': 'FFF4E4', 'blush': 'E88B91',
    'soft_aqua': '3B9DAD', 'soft_violet': '8562B0', 'soft_honey': 'AA6440',
    'mooncloth': '3B2C61', 'moontrim': 'BFABD9', 'moonfur': 'F1E3D7',
    'copperpaint': 'BE5936', 'porcelain': 'E4B185', 'visor': '221725',
    'sage': '86A27A', 'dragoncloth': '536B55', 'gilt': 'EAC280',
    'coral': 'DC7F73', 'seaglass': '80CEC4', 'deepwater': '213C68'
}
METAL = {'gold', 'bronze', 'steel', 'lightsteel', 'silver', 'wing_silver', 'moontrim', 'gilt'}
GLOW = {'aqua', 'amber', 'lavender', 'leaf', 'wing_cyan'}
RIG = {
    'root': (None, (0, 0, 0)), 'body': ('root', (0, 1.07, 0)),
    'head': ('body', (0, 2.09, 0)), 'cape': ('body', (0, 1.99, -.30)),
    'tail': ('body', (0, 1.05, -.28)),
}
for side, sign in [('L', -1), ('R', 1)]:
    RIG.update({
        f'arm_{side}': ('body', (.58*sign, 1.83, 0)),
        f'forearm_{side}': (f'arm_{side}', (.76*sign, 1.43, .05)),
        f'hand_{side}': (f'forearm_{side}', (.84*sign, 1.14, .15)),
        f'leg_{side}': ('root', (.29*sign, 1.05, 0)),
        f'shin_{side}': (f'leg_{side}', (.32*sign, .58, 0)),
        f'foot_{side}': (f'shin_{side}', (.32*sign, .17, 0)),
        f'wing_{side}': ('body', (.24*sign, 1.74, -.41)),
    })

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
materials = {}
for key, color in PALETTE.items():
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    rgb = [int(color[i:i+2], 16)/255 for i in (0, 2, 4)]
    linear = tuple(c/12.92 if c < .04045 else ((c+.055)/1.055)**2.4 for c in rgb)
    mat.diffuse_color = (*linear, 1)
    shader = next((node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)
    if shader is None:
        shader = mat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
        output = next((node for node in mat.node_tree.nodes if node.type == 'OUTPUT_MATERIAL'), None)
        if output is None:
            output = mat.node_tree.nodes.new('ShaderNodeOutputMaterial')
        mat.node_tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .34 if key in METAL else .55
    shader.inputs['Metallic'].default_value = .59 if key in METAL else .05
    if key in GLOW:
        shader.inputs['Emission Color'].default_value = mat.diffuse_color
        shader.inputs['Emission Strength'].default_value = .65
    materials[key] = mat

models = {}
offset = 0
collection = None
bone_objects = {}
model_name = ''


def xyz(point):
    x, y, z = point
    # A character facing +Z has its anatomical right on the negative X side.
    return Vector((offset-x, -z, y))


def begin(name, x, rig=True):
    global offset, collection, bone_objects, model_name
    offset, model_name = x, name
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    models[name] = []
    bone_objects = {}
    if rig:
        for bone, (parent, position) in RIG.items():
            node = bpy.data.objects.new(bone, None)
            collection.objects.link(node)
            node.empty_display_size = .08
            if parent:
                node.parent = bone_objects[parent]
                position = tuple(a-b for a, b in zip(position, RIG[parent][1]))
                node.location = (-position[0], -position[2], position[1])
            else:
                node.location = xyz(position)
            bone_objects[bone] = node
        bpy.context.view_layer.update()


def record(obj, name, material, bone):
    obj.name = name
    palette = (material,) if isinstance(material, str) else material
    for color in palette:
        obj.data.materials.append(materials[color])
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)
    parent = 'hand_R' if bone == 'weapon' else bone
    if parent in bone_objects:
        obj.parent = bone_objects[parent]
        obj.matrix_parent_inverse = obj.parent.matrix_world.inverted()
    models[model_name].append((obj, palette, bone))
    return obj


def ell(name, center, scale, mat, bone='body', tilt=0, *, segments=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=xyz(center))
    obj = bpy.context.object
    obj.scale = (scale[0], scale[2], scale[1])
    obj.rotation_euler.y = -tilt
    for face in obj.data.polygons:
        face.use_smooth = True
    return record(obj, name, mat, bone)


def block(name, center, size, mat, bone='body', bevel=.05, tilt=0, *, bevel_segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(center))
    obj = bpy.context.object
    obj.dimensions = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.y = -tilt
    if bevel:
        modifier = obj.modifiers.new('Rounded edges', 'BEVEL')
        modifier.width, modifier.segments = bevel, bevel_segments
        modifier = obj.modifiers.new('Face-weighted normals', 'WEIGHTED_NORMAL')
        modifier.keep_sharp = True
    return record(obj, name, mat, bone)


def tube(name, points, radii, mat, bone='body', sides=8):
    vertices, faces = [], []
    for i, p in enumerate(points):
        direction = (xyz(points[min(i+1, len(points)-1)])-xyz(points[max(0, i-1)])).normalized()
        right = direction.cross(Vector((0, 1, 0)))
        if right.length < .01:
            right = direction.cross(Vector((1, 0, 0)))
        right.normalize()
        other = direction.cross(right)
        for k in range(sides):
            angle = k*2*pi/sides
            vertices.append(xyz(p) + radii[i]*(right*cos(angle)+other*sin(angle)))
    for i in range(len(points)-1):
        for k in range(sides):
            j = i*sides+k
            nxt = i*sides+(k+1)%sides
            faces.append((j, nxt, nxt+sides, j+sides))
    faces.extend((tuple(reversed(range(sides))), tuple(range(len(vertices)-sides, len(vertices)))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    for face in mesh.polygons:
        face.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    return record(obj, name, mat, bone)


def plate(name, outline, mat, bone='body', thickness=.05):
    if sum(x*v-u*y for (x,y,_),(u,v,_) in zip(outline,outline[1:]+outline[:1])) > 0:
        outline = list(reversed(outline))
    points = [xyz((x, y, z+d)) for d in (-thickness/2, thickness/2) for x, y, z in outline]
    n = len(outline)
    faces = [tuple(reversed(range(n))), tuple(range(n, n*2))]
    faces.extend((i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bevel = obj.modifiers.new('Polished rim', 'BEVEL')
    bevel.width = min(.025, thickness*.32)
    bevel.segments = 2
    return record(obj, name, mat, bone)


def ring(name, x, y, z, rx, ry, width, mat, bone='body'):
    points = [(x+rx*cos(i*pi/12), y+ry*sin(i*pi/12), z) for i in range(25)]
    return tube(name, points, [width]*len(points), mat, bone)


def sweep(name, controls, radii, mat, bone='body', sides=8):
    """Sample a soft bend through the supplied guide points."""
    guides = [Vector(p) for p in controls]
    points, widths = [], []
    for i, (a, b) in enumerate(zip(guides, guides[1:])):
        start = (b-guides[max(0,i-1)])*.5
        end = (guides[min(len(guides)-1,i+2)]-a)*.5
        for t in (0, 1/3, 2/3):
            points.append(a.lerp(b, t*t*(3-2*t)) + start*t*(1-t)**2 - end*t*t*(1-t))
            widths.append(radii[i]*(1-t) + radii[i+1]*t)
    return tube(name, points+[guides[-1]], widths+[radii[-1]], mat, bone, sides)


def edged_panel(name, outline, color, edge, bone='body', thickness=.055, width=.014):
    plate(name, outline, color, bone, thickness)
    trim = [(x,y,z+thickness*.40) for x,y,z in outline]
    tube(name+' edge', trim+trim[:1], [width]*(len(trim)+1), edge, bone, sides=6)


def crest(name, x, y, z, rx, ry, edge, jewel, bone='body'):
    plate(name+' setting', [(x,y+ry,z),(x+rx,y,z),(x,y-ry,z),(x-rx,y,z)], edge, bone, .042)
    plate(name+' inset', [(x,y+ry*.68,z+.026),(x+rx*.67,y,z+.026),
                          (x,y-ry*.68,z+.026),(x-rx*.67,y,z+.026)], jewel, bone, .024)


def crescent(name, x, y, z, size, mat, bone='body', tilt=0):
    outer = [(cos(pi*i/12), sin(pi*i/12)) for i in range(13)]
    inner = [(cos(pi*i/12), .47*sin(pi*i/12)) for i in range(11,0,-1)]
    outline = [(x+size*(a*cos(tilt)-b*sin(tilt)), y+size*(a*sin(tilt)+b*cos(tilt)), z)
               for a,b in outer+inner]
    return plate(name, outline, mat, bone, .028)


def battle_coat(color, edge, center, z=.34):
    """Three cloth panels and the back of a belt, attached to existing joints."""
    for side, s in [('L',-1),('R',1)]:
        edged_panel('Split hip panel', [(s*.095,1.195,z),(s*.390,1.217,z-.094),
                   (s*.548,.756,z-.075),(s*.311,.657,z-.017),(s*.145,.789,z+.014)],
                   color, edge, f'leg_{side}', .055)
    edged_panel('Center tabard', [(-.132,1.23,z+.029),(.132,1.23,z+.029),(.139,.797,z+.058),
                 (0,.683,z+.075),(-.139,.797,z+.058)], center, edge, thickness=.044)


def layered_plate(name, outline, accent, edge, bone):
    for i in range(2):
        tier = [(x, y-.103*i, z-.022*i) for x,y,z in outline]
        edged_panel(name, tier, accent, edge, bone, thickness=.045, width=.012)


def relief(name, center, outline, depth, color, bone='head'):
    x,y,z=center
    vertices=[xyz((x+a*r,y+b*r,z+depth*(1-r*r)**.5))
              for r in (1,.76,.40) for a,b in outline]
    vertices.append(xyz((x,y,z+depth)))
    n=len(outline)
    faces=[]
    for ring_index in range(2):
        for i in range(n):
            a=ring_index*n+i
            b=ring_index*n+(i+1)%n
            faces.append((a,a+n,b+n,b))
    faces.extend((2*n+i,3*n,2*n+(i+1)%n) for i in range(n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    for face in mesh.polygons:
        face.use_smooth=True
    return record(bpy.data.objects.new(name,mesh),name,color,bone)


def eyes(y, z, left, right, x=.225, opening=.106, slant=.17, pupil=.047):
    for side,color in [(-1,left),(1,right)]:
        cx=x*side
        arc=[]
        for i in range(20):
            theta=i*pi/10
            dx=.135*cos(theta)
            arc.append((dx,opening*sin(theta)*abs(sin(theta))**.42+side*slant*dx))
        relief('Almond eyelid',(cx,y,z+.004),[(a*1.11,b*1.19) for a,b in arc],.040,'carbon')
        relief('Almond sclera',(cx,y,z+.021),arc,.043,'eye_white')
        iris_y=y+opening*.02
        ell('Colored iris',(cx-side*.010,iris_y,z+.061),(.073,opening*.85,.021),color,'head')
        ell('Pupil',(cx-side*.009,iris_y,z+.080),(pupil,opening*.62,.011),'ink','head')
        ell('Key catchlight',(cx-.028,iris_y+opening*.40,z+.091),(.019,.021,.007),'eye_white','head')
        ell('Fill catchlight',(cx+.026,iris_y-opening*.33,z+.088),(.009,.009,.005),'eye_white','head')


def smile(y, z, width, dip, color):
    tube('Friendly smile', [(width*t, y+dip*t*t, z-.028*t*t)
                            for t in [-1,-.75,-.5,-.25,0,.25,.5,.75,1]],
         [.009,.012,.014,.015,.015,.015,.014,.012,.009], color, 'head')


def clothes(fabric, boot, cuff, hand, broad=1, plated=False):
    ell('Torso', (0, 1.52, -.01), (.58*broad, .65, .365), fabric)
    ell('Pelvis', (0, 1.02, -.015), (.48, .24, .32), fabric)
    ell('Utility belt', (0, 1.19, 0), (.543*broad, .101, .376), cuff)
    block('Belt clasp', (0, 1.18, .379), (.26, .19, .076), cuff)
    for side, s in [('L', -1), ('R', 1)]:
        for name, point, size, material, joint in [
            ('Shoulder', (.61, 1.83, 0), (.255*broad, .22, .26), cuff, 'arm'),
            ('Sleeve', (.69, 1.63, .024), (.185*broad, .29, .185), fabric, 'arm'),
            ('Bracer', (.797, 1.31, .09), (.173*broad, .23, .173), cuff, 'forearm'),
            ('Glove', (.846, 1.15, .159), (.135, .158, .148), hand, 'hand'),
            ('Thigh', (.31, .83, -.012), (.23, .325, .231), fabric, 'leg'),
            ('Greave', (.325, .39, .02), (.175, .255, .181), boot, 'shin'),
            ('Foot', (.329, .133, .093), (.198, .132, .269), boot, 'foot'),
        ]:
            x, y, z = point
            ell(name, (s*x, y, z), size, material, f'{joint}_{side}')
        if plated:
            block('Knee guard', (.32*s, .53, .162), (.29, .22, .13), cuff, f'shin_{side}')
            block('Sole', (.33*s, .049, .091), (.36, .095, .48), 'ink', f'foot_{side}', .037)


def grip(x=.84, y=1.14, z=.19):
    return x, y, z


def pole(mat, long):
    x, y, z = grip()
    tube('Staff shaft', [(x, y-.91, z), (x, y+long, z)], [.044, .044], mat, 'weapon')
    for h in [-.87, -.61, .21, long-.04]:
        tube('Staff band', [(x, y+h, z), (x, y+h+.1, z)], [.062, .062], 'gold', 'weapon')


begin('space_moon_ninja', CAST['space_moon_ninja'])
clothes('carbon', 'ink', 'mooncloth', 'ink', .94)
battle_coat('mooncloth','moontrim','carbon')
ell('Crossed night tunic', (0,1.58,.077), (.487,.426,.315), 'mooncloth')
for side,s in [('L',-1),('R',1)]:
    sweep('Crossed collar braid', [(s*.315,1.98,.188),(s*.224,1.813,.359),(-s*.033,1.656,.397),
                                   (-s*.188,1.411,.305)], [.026,.030,.024,.012], 'moontrim')
    layered_plate('Moon guard', [(s*.416,1.987,.162),(s*.650,2.008,.183),(s*.779,1.869,.193),
                                  (s*.635,1.778,.267),(s*.447,1.815,.241)],
                  'mooncloth','moontrim',f'arm_{side}')
    edged_panel('Ninja arm guard', [(s*.68,1.427,.229),(s*.817,1.47,.218),(s*.918,1.264,.242),
                                    (s*.849,1.188,.263),(s*.745,1.244,.256)],
                'mooncloth','moontrim',f'forearm_{side}')
    block('Ivory toe guard', (s*.33,.125,.240), (.371,.175,.264), 'moonfur', f'foot_{side}', .064)
    edged_panel('Crescent greave',[(s*.177,.54,.165),(s*.453,.56,.164),(s*.461,.332,.186),
                                   (s*.313,.222,.184),(s*.192,.329,.185)],
                'mooncloth','moontrim',f'shin_{side}')
    crescent('Hem embroidery',s*.281,.86,.386,.088,'moonfur',f'leg_{side}',s*.39)
    ell('Belt buckle stud',(s*.224,1.204,.372),(.042,.043,.027),'moontrim')
ring('Moon belt clasp',0,1.202,.421,.096,.105,.022,'moontrim')
ell('Amethyst clasp', (0,1.204,.423),(.064,.074,.046),'violet')
ell('Panda head',(0,2.56,-.008),(.616,.541,.506),'moonfur','head',segments=24,rings=16)
for s in [-1,1]:
    ell('Rounded panda ear',(s*.468,2.975,-.059),(.204,.215,.149),'ink','head',s*.21,segments=16,rings=12)
    ell('Velvet inner ear',(s*.488,2.986,.068),(.126,.133,.041),'violet','head',s*.21)
    ell('Panda eye marking',(s*.242,2.621,.424),(.211,.174,.087),'carbon','head',s*.22)
    sweep('Cheek fur tuft', [(s*.385,2.56,.347),(s*.528,2.52,.235),(s*.656,2.558,.188)],
          [.119,.091,.009],'moonfur','head')
eyes(2.615,.480,'soft_aqua','soft_violet',.229,opening=.111,slant=.18)
ell('Padded ninja mask',(0,2.306,.298),(.525,.191,.305),'carbon','head',segments=24,rings=16)
sweep('Violet mask seam',[(-.420,2.372,.459),(-.253,2.331,.565),(0,2.307,.605),
                          (.253,2.331,.565),(.420,2.372,.459)],[.009,.013,.016,.013,.009],'mooncloth','head')
sweep('Moonstone forehead band',[(-.521,2.766,.261),(-.314,2.841,.423),(0,2.849,.478),
                                 (.314,2.841,.423),(.521,2.766,.261)],[.051,.065,.074,.065,.051],'moontrim','head',10)
crescent('Silver crescent crest',-.015,2.871,.561,.112,'silver','head',pi*.43)
crest('Forehead moonstone',.161,2.872,.535,.045,.057,'moontrim','aqua','head')
for x,y,size in [(-.29,2.91,.105),(-.11,3.004,.135),(.054,2.984,.110)]:
    sweep('Swept ivory forelock', [(x-.104,y-.108,.355),(x-.046,y+.012,.384),(x+.084,y+.111,.257)],
          [size*.50,size,.008],'moonfur','head',10)
ell('Teal scarf collar',(0,2.084,-.016),(.428,.126,.372),'teal')
sweep('Scarf upper fold',[(-.367,2.115,.151),(-.197,2.131,.322),(.077,2.108,.364),
                         (.335,2.144,.218)],[.019,.032,.031,.016],'soft_aqua')
for i in range(2):
    y=1.98-i*.15
    edged_panel('Forked scarf', [(-.08,y+.09,-.334),(.25,y+.06,-.415),(.548+i*.12,y+.152,-.525),
                 (.735+i*.095,y+.080,-.577),(.582+i*.105,y-.049,-.605),(.177,y-.089,-.425)],
                 'teal','soft_aqua','cape',.038,.012)
    crescent('Scarf moon',.55+i*.10,y+.022,-.537,.063,'moontrim','cape',.51)
x,y,z=grip()
tube('Moon blade hilt',[(x,y-.12,z),(x,y+.135,z)],[.053,.050],'mooncloth','weapon')
crescent('Moon blade guard',x,y+.168,z,.112,'moontrim','weapon')
edge=[(x-.104,y+.19,z),(x-.128,y+.337,z),(x-.114,y+.50,z),(x-.042,y+.648,z),
      (x+.091,y+.791,z),(x+.217,y+.846,z),(x+.159,y+.757,z),(x+.105,y+.667,z),
      (x+.087,y+.534,z),(x+.072,y+.362,z),(x+.041,y+.209,z)]
edged_panel('Crescent steel blade',edge,'silver','soft_aqua','weapon',.048,.011)

begin('mars_robot', CAST['mars_robot'])
clothes('rust','copperpaint','porcelain','visor',.98)
block('Copper pressure chest',(0,1.613,.001),(1.028,.698,.659),'copperpaint',bevel=.148)
edged_panel('Segmented reactor fascia',[(-.483,1.802,.313),(-.337,1.922,.327),(.337,1.922,.327),
             (.483,1.802,.313),(.353,1.398,.333),(-.353,1.398,.333)],'rust','porcelain',thickness=.067)
ring('Chamfered reactor mount',0,1.636,.405,.194,.183,.041,'steel')
ring('Copper reactor trim',0,1.636,.448,.153,.153,.026,'porcelain')
ell('Amber reactor',(0,1.636,.457),(.113,.113,.052),'amber')
block('Excursion pack',(0,1.620,-.455),(.776,.720,.387),'rust',bevel=.080)
block('Central belt latch',(0,1.18,.383),(.244,.192,.113),'porcelain',bevel=.041)
for s,side in [(-1,'L'),(1,'R')]:
    arm, fore, hand = f'arm_{side}', f'forearm_{side}', f'hand_{side}'
    shin, foot = f'shin_{side}', f'foot_{side}'
    block('Copper shoulder shell',(.608*s,1.889,.009),(.411,.332,.472),'copperpaint',arm,.096)
    block('Ivory shoulder inset',(.615*s,1.927,.228),(.287,.211,.096),'porcelain',arm,.046,s*-.22)
    ell('Arm hinge',(.726*s,1.449,.055),(.147,.147,.167),'visor',fore)
    block('Copper forearm shell',(.781*s,1.333,.093),(.331,.281,.363),'copperpaint',fore,.061)
    block('Ivory forearm shell',(.821*s,1.207,.142),(.311,.149,.330),'porcelain',fore,.045)
    block('Armored knuckle',(.853*s,1.152,.252),(.199,.157,.113),'visor',hand,.039)
    block('Copper thigh shield',(.308*s,.851,.165),(.287,.290,.197),'copperpaint',f'leg_{side}',.071)
    block('Thigh hinge accent',(.316*s,.785,.253),(.139,.074,.040),'porcelain',f'leg_{side}',.019)
    block('Padded knee',(.326*s,.526,.179),(.295,.233,.136),'porcelain',shin,.047)
    ell('Knee bolt',(.326*s,.535,.249),(.040,.040,.020),'steel',shin)
    block('Copper boot',(.330*s,.133,.090),(.387,.252,.514),'copperpaint',foot,.083)
    block('Boot tread',(.330*s,.041,.094),(.405,.080,.535),'visor',foot,.026)
    block('Toe bumper',(.330*s,.114,.328),(.352,.103,.108),'porcelain',foot,.038)
    block('Thruster case',(.424*s,1.645,-.497),(.251,.613,.292),'porcelain',bevel=.063)
    for i in range(3):
        block('Pack vent',(.423*s,1.524+.105*i,-.649),(.132,.026,.021),'visor',bevel=.007)
    ell('Ear gasket',(.559*s,2.567,-.021),(.137,.250,.246),'rust','head')
    ell('Ceramic comm housing',(.624*s,2.566,-.006),(.095,.202,.202),'porcelain','head',segments=16,rings=10)
    ell('Copper comm hub',(.696*s,2.566,.000),(.027,.120,.115),'copperpaint','head')
block('Exploration helmet',(0,2.569,-.015),(1.153,1.019,.943),'copperpaint','head',.222,bevel_segments=5)
for name,rx,ry,z,depth,color in [
    ('Rubber visor gasket',.519,.362,.418,.100,'rust'),
    ('Ceramic visor surround',.475,.327,.462,.104,'porcelain'),
    ('Smoked visor',.407,.251,.530,.109,'visor'),
]:
    outline=[]
    for i in range(32):
        a,b=cos(i*pi/16),sin(i*pi/16)
        outline.append((rx*abs(a)**.71*(1 if a>=0 else -1),ry*abs(b)**.61*(1 if b>=0 else -1)))
    relief(name,(0,2.587,z),outline,depth,color)
block('Helmet brow plate',(0,3.037,.080),(.450,.118,.598),'porcelain','head',.043)
for s in [-1,1]:
    eye_x=s*.176
    ell('Amber eye',(eye_x,2.595,.632),(.059,.094,.021),'amber','head',-s*.30)
    ell('Optic cutout',(eye_x-s*.037,2.620,.651),(.032,.063,.010),'visor','head',-s*.28)
    sweep('Swept amber brow',[(s*.106,2.663,.639),(s*.187,2.701,.629),(s*.255,2.673,.617)],
          [.011,.022,.011],'amber','head')
    for i in range(2):
        block('Visor status light',(s*(.285+i*.042),2.516+.018*i,.604-i*.010),(.024,.041,.020),'amber','head',.008,s*.29)
for i in range(-2,3):
    block('Jaw breathing slot',(i*.067,2.291,.510),(.027,.049,.038),'visor','head',.008)
sweep('Radio mast',[(.411,2.857,-.240),(.495,3.093,-.198),(.509,3.318,-.213)],
      [.054,.032,.025],'steel','head')
ell('Amber antenna beacon',(.509,3.339,-.213),(.062,.062,.060),'amber','head')

begin('millennium_dragon', CAST['millennium_dragon'])
clothes('dragoncloth','darkjade','darkjade','jade',1.06)
battle_coat('dragoncloth','gilt','rust')
ell('Dragon armor waist',(0,1.405,.019),(.512,.369,.333),'dragoncloth')
edged_panel('Jade breastplate',[(-.506,1.829,.183),(-.319,1.943,.323),(0,1.894,.386),
             (.319,1.943,.323),(.506,1.829,.183),(.365,1.560,.335),(0,1.463,.399),
             (-.365,1.560,.335)],'darkjade','gilt',thickness=.065)
for i in range(3):
    y=1.529-.100*i
    edged_panel('Bronze stomach plate',[(-.375+i*.033,y,.285),(0,y-.069,.401),(.375-i*.033,y,.285),
                 (.309-i*.033,y+.062,.291),(0,y+.019,.401),(-.309+i*.033,y+.062,.291)],
                 'dragoncloth','gilt',thickness=.029,width=.009)
crest('Breastplate jade',0,1.702,.435,.100,.126,'gilt','sage')
ell('Russet waist wrap',(0,1.219,.010),(.516,.104,.352),'rust')
crest('Jade belt seal',0,1.206,.393,.115,.102,'bronze','mint')
for side,s in [('L',-1),('R',1)]:
    layered_plate('Dragon shoulder scales',[(s*.408,1.964,.154),(s*.621,2.040,.130),(s*.799,1.951,.151),
                  (s*.835,1.805,.172),(s*.638,1.735,.221),(s*.468,1.808,.221)],'dragoncloth','gilt',f'arm_{side}')
    layered_plate('Jade shin armor',[(s*.184,.541,.167),(s*.440,.578,.160),(s*.487,.437,.182),
                  (s*.317,.362,.218),(s*.173,.427,.184)],'jade','gilt',f'shin_{side}')
    for i in range(3):
        ell('Ivory toe claw',(s*.33+(i-1)*.102,.102,.324+(.020 if i==1 else 0)),(.051,.064,.093),'ivory',f'foot_{side}')
ell('Dragon head',(0,2.589,-.010),(.552,.474,.471),'sage','head',segments=24,rings=16)
ell('Dragon snout',(0,2.424,.397),(.393,.179,.336),'sage','head',segments=20,rings=12)
ell('Ivory dragon jaw',(0,2.278,.409),(.319,.111,.269),'ivory','head',segments=16,rings=10)
eyes(2.643,.447,'soft_honey','soft_honey',.218,opening=.091,slant=.30,pupil=.025)
smile(2.346,.699,.190,.029,'darkjade')
for s in [-1,1]:
    sweep('Dragon brow',[(s*.083,2.686,.526),(s*.207,2.752,.526),(s*.350,2.738,.459)],
          [.040,.058,.023],'sage','head')
    ell('Dragon nostril',(s*.158,2.466,.700),(.043,.030,.020),'darkjade','head')
    sweep('Antique dragon horn',[(s*.334,2.875,.024),(s*.510,3.017,-.026),(s*.688,3.115,-.049),
          (s*.743,3.276,-.075),(s*.688,3.408,-.095)],[.129,.124,.098,.066,.006],'ivory','head',10)
    sweep('Gold horn mount',[(s*.331,2.877,.023),(s*.398,2.937,.005),(s*.435,2.970,-.010)],
          [.134,.135,.116],'bronze','head',10)
    for i in range(3):
        y=2.40+.136*i
        sweep('Ivory cheek fringe',[(s*.366,y,.408),(s*.477,y-.043,.285),(s*(.615+i*.044),y+.041,.151)],
              [.076,.077,.006],'ivory','head')
    sweep('Dragon whisker',[(s*.318,2.436,.579),(s*.477,2.409,.625),(s*.597,2.452,.589),
                            (s*.662,2.532,.510)], [.024,.025,.019,.004],'gilt','head')
    wing = 'wing_L' if s<0 else 'wing_R'
    a=(s*.27,1.74,-.412)
    b=(s*.727,2.235,-.532)
    c=(s*1.389,2.384,-.671)
    d=(s*1.180,1.942,-.625)
    e=(s*1.264,1.627,-.635)
    f=(s*.802,1.712,-.543)
    plate('Jade wing membrane',[a,b,c,d,e,f],'jade',wing,.028)
    for point in [c,e,f]:
        sweep('Wing spars',[a,b,point],[.071,.045,.006],'darkjade',wing)
crest('Dragon diadem',0,2.875,.441,.149,.149,'gilt','mint','head')
sweep('Jade dragon tail',[(0,1.045,-.300),(.035,.739,-.667),(.31,.522,-.947),
                         (.637,.610,-1.168),(.778,.810,-1.302),(.687,1.02,-1.439)],
      [.216,.179,.142,.100,.059,.012],'sage','tail',12)
for i in range(4):
    x=.11+i*.133
    sweep('Tail spur',[(x,.76-.033*i,-.64-.145*i),(x+.04,.918-.025*i,-.70-.153*i)],
          [.069,.006],'ivory','tail')
ell('Dragon buckler',(-.91,1.329,.270),(.305,.341,.097),'bronze','forearm_L',segments=20,rings=12)
ring('Gold buckler rim',-.91,1.329,.342,.277,.310,.031,'gilt','forearm_L')
ell('Buckler jade enamel',(-.91,1.329,.350),(.231,.264,.043),'dragoncloth','forearm_L')
for i in range(3):
    angle=2*pi*i/3
    crescent('Buckler cloud',-.91+.121*cos(angle),1.329+.137*sin(angle),.402,.084,'gilt','forearm_L',angle)
crest('Buckler gem',-.91,1.329,.433,.072,.090,'gilt','sage','forearm_L')
x,y,z=grip()
tube('Dragon sword hilt',[(x,y-.206,z),(x,y+.205,z)],[.052,.056],'wood','weapon')
edged_panel('Ancient straight sword',[(x-.095,y+.17,z),(x-.139,y+.946,z),(x+.017,y+1.144,z),
              (x+.116,y+.943,z),(x+.105,y+.17,z)],'silver','gilt','weapon',.053,.012)
sweep('Ornate sword guard',[(x-.160,y+.161,z),(x,y+.126,z),(x+.169,y+.164,z)],
      [.031,.060,.030],'bronze','weapon')
crest('Sword jade inlay',x,y+.269,z+.033,.051,.088,'gilt','jade','weapon')

begin('monkey_king', CAST['monkey_king'])
clothes('burgundy','rust','burgundy','fur',.97)
battle_coat('red','gilt','burgundy')
edged_panel('Crimson cuirass',[(-.502,1.857,.178),(-.280,1.982,.303),(0,1.897,.364),
             (.280,1.982,.303),(.502,1.857,.178),(.380,1.497,.293),(0,1.415,.372),
             (-.380,1.497,.293)],'burgundy','gilt',thickness=.071)
for i in range(3):
    y=1.69-.113*i
    edged_panel('Gilded lamella',[(-.327,y,.309),(0,y-.039,.407),(.327,y,.309),
                (.296,y+.070,.320),(0,y+.047,.412),(-.296,y+.070,.320)],
                'gold','bronze',thickness=.039,width=.008)
crest('Sun belt seal',0,1.195,.417,.120,.117,'gilt','red')
ell('Crimson scarf wrap',(0,2.072,-.004),(.420,.126,.349),'red')
edged_panel('Trailing crimson mantle',[(-.427,2.038,-.243),(.427,2.038,-.242),(.539,1.455,-.510),
             (.414,.903,-.668),(-.124,1.041,-.702),(-.594,.849,-.722),(-.564,1.463,-.541)],
             'red','gilt','cape',.041,.016)
ell('Monkey head',(0,2.551,-.011),(.556,.515,.445),'fur','head',segments=24,rings=16)
ell('Warm face mask',(0,2.525,.332),(.444,.332,.180),'peach','head',segments=24,rings=16)
ell('Warm rounded muzzle',(0,2.362,.437),(.314,.143,.157),'peach','head',segments=16,rings=10)
eyes(2.616,.474,'soft_honey','soft_honey',.217,opening=.096,slant=.29)
ell('Button nose',(0,2.463,.590),(.064,.039,.033),'rust','head')
smile(2.337,.597,.150,.056,'rust')
ell('Smile highlight',(.061,2.363,.595),(.087,.021,.013),'ivory','head',.09)
for side,s in [('L',-1),('R',1)]:
    layered_plate('Celestial shoulder tile',[(s*.441,1.983,.158),(s*.660,1.998,.172),(s*.801,1.860,.168),
                  (s*.654,1.765,.221),(s*.465,1.831,.204)],'gold','gilt',f'arm_{side}')
    edged_panel('Cloud boot guard',[(s*.18,.520,.167),(s*.456,.555,.167),(s*.447,.327,.187),
                 (s*.317,.262,.201),(s*.192,.325,.191)],'burgundy','gilt',f'shin_{side}')
    ell('Gold boot cap',(s*.33,.13,.248),(.196,.109,.116),'bronze',f'foot_{side}')
    ell('Monkey ear',(s*.515,2.545,.009),(.158,.205,.123),'fur','head',s*.08)
    ell('Inner ear',(s*.576,2.547,.103),(.091,.128,.044),'peach','head',s*.07)
    for i in range(2):
        sweep('Swept crown tuft',[(s*.279,2.789-.09*i,.184),(s*.462,2.859-.09*i,.136),
                                 (s*(.593+.043*i),2.962-.079*i,.034)],
              [.116,.114,.007],'fur','head',10)
    sweep('Monkey brow',[(s*.075,2.695,.538),(s*.186,2.769,.506),(s*.329,2.748,.457)],
          [.023,.038,.014],'wood','head')
    sweep('Crown band',[(0,2.859,.435),(s*.237,2.885,.423),(s*.472,2.834,.240)],
          [.050,.054,.047],'gold','head')
    sweep('Crown cloud',[(s*.019,2.872,.499),(s*.098,2.925,.487),(s*.192,2.960,.467),
                         (s*.239,2.899,.460),(s*.198,2.864,.464),(s*.145,2.896,.481)],
          [.021,.027,.030,.026,.018,.009],'gilt','head')
    points=[(s*.220,2.970,.016),(s*.290,3.292,-.026),(s*.430,3.507,-.092),(s*.625,3.509,-.164),
            (s*.774,3.327,-.189),(s*.817,3.121,-.195)]
    sweep('Pheasant feather shaft',points,[.037,.027,.025,.020,.012,.004],'gilt','head')
    feather=[points[0],(s*.184,3.284,-.021),(s*.322,3.501,-.060),(s*.515,3.602,-.141),
             (s*.692,3.533,-.174),points[5],(s*.649,3.313,-.180),(s*.492,3.424,-.124),
             (s*.354,3.395,-.087),points[1]]
    plate('Swept crimson pheasant feather',feather,'red','head',.031)
crest('Crown ruby',0,2.955,.453,.091,.111,'gilt','red','head')
sweep('Monkey tail curl',[(0,1.08,-.24),(.158,.967,-.631),(.482,1.119,-.894),
                         (.639,1.428,-1.014),(.530,1.594,-1.101),(.354,1.503,-1.142)],
      [.117,.112,.097,.081,.058,.018],'fur','tail',10)
pole('red',1.05)
x,y,z=grip()
for offset in [-.795,.994]:
    ring('Staff gilded cap',x,y+offset,z+.003,.056,.081,.018,'gilt','weapon')
    crescent('Staff cloud ornament',x,y+offset-.119,z+.054,.045,'gilt','weapon',.45)

begin('ocean_queen', CAST['ocean_queen'])
clothes('deepwater','teal','deepwater','deepwater',.88)
ell('Sea queen bodice',(0,1.602,.063),(.491,.449,.339),'deepwater')
edged_panel('Sea queen corset',[(-.446,1.847,.213),(-.302,1.899,.317),(0,1.782,.408),
             (.302,1.899,.317),(.446,1.847,.213),(.365,1.429,.315),(0,1.289,.395),
             (-.365,1.429,.315)],'teal','gilt',thickness=.053)
crest('Corset shell jewel',0,1.670,.437,.129,.148,'gilt','seaglass')
battle_coat('teal','gilt','deepwater')
edged_panel('Blue silk mantle',[(-.356,2.004,-.261),(.367,2.004,-.274),(.557,1.364,-.573),
             (.322,.661,-.696),(-.172,.785,-.718),(-.527,.914,-.675)],'deepwater','gilt','cape',.034)
ell('Queen face',(0,2.539,.098),(.474,.484,.406),'skin','head',segments=24,rings=16)
ell('Ocean hair volume',(0,2.644,-.153),(.557,.565,.425),'deepwater','head',segments=20,rings=12)
eyes(2.575,.461,'soft_aqua','soft_aqua',.188,opening=.081,slant=.24)
ell('Queen nose',(0,2.457,.515),(.054,.053,.046),'skin','head')
smile(2.345,.495,.116,.034,'burgundy')
for side,s in [('L',-1),('R',1)]:
    ell('Queen cheek',(s*.270,2.423,.439),(.067,.030,.026),'coral','head')
    sweep('Arched brow',[(s*.075,2.672,.486),(s*.173,2.710,.502),(s*.310,2.668,.453)],
          [.010,.023,.009],'deepwater','head')
    for i in range(3):
        sweep('Sculpted ocean curl',[(s*(.045+.08*i),2.984-i*.03,.265-i*.102),
              (s*(.311+.070*i),2.961-i*.089,.392-i*.138),
              (s*(.491+.059*i),2.755-i*.071,.297-i*.155),
              (s*(.448+.061*i),2.479-i*.086,.201-i*.128),
              (s*(.567+.039*i),2.265-i*.081,.171-i*.174),
              (s*(.483+.097*i),2.158-i*.081,.214-i*.216)],
              [.140,.152,.127,.105,.082,.012],['blue','deepwater','teal'][i],'head',10)
    ell('Pearl earring',(s*.458,2.371,.289),(.052,.085,.046),'pearl','head')
    sweep('Tiara gold rim',[(0,3.000,.468),(s*.170,3.021,.461),(s*.329,2.970,.410),
                            (s*.465,3.004,.297)],[.035,.037,.030,.012],'gilt','head')
    for i in range(2):
        x=s*(.200+.119*i)
        y=3.020-i*.038
        sweep('Branching coral tiara',[(x,y,.462-i*.053),(x+s*.018,y+.136,.451-i*.051),
                                       (x+s*.066,y+.228,.440-i*.046)],[.038,.031,.007],'coral','head')
        sweep('Coral fork',[(x+s*.015,y+.133,.448-i*.050),(x-s*.039,y+.177,.438-i*.044)],
              [.026,.008],'coral','head')
    for i in range(3):
        cx=s*(.505+.075*i)
        y=1.976-.049*i
        ell('Nacre scallop',(cx,y,.106),(.119,.126,.201),'pearl',f'arm_{side}',s*.31)
        sweep('Nacre shell ribs',[(cx,y+.093,.242),(cx+s*.013,y+.001,.303),(cx+s*.011,y-.059,.257)],
              [.008,.012,.006],'gilt',f'arm_{side}')
    edged_panel('Tide bracer',[(s*.669,1.432,.159),(s*.809,1.466,.215),(s*.899,1.237,.238),
                 (s*.809,1.195,.275),(s*.723,1.276,.232)],'teal','gilt',f'forearm_{side}',.061)
    for i in range(2):
        y=1.187-i*.144
        edged_panel('Pearlescent skirt scale',[(s*.158,y,.382),(s*.387,y+.081,.291),
                     (s*.440,y-.044,.264),(s*.326,y-.142,.336),(s*.208,y-.108,.388)],
                     'seaglass','gilt',f'leg_{side}',.049,.011)
    edged_panel('Shell greave',[(s*.176,.501,.166),(s*.325,.565,.212),(s*.464,.511,.173),
                 (s*.438,.392,.183),(s*.324,.295,.195),(s*.204,.400,.182)],
                 'seaglass','gilt',f'shin_{side}',.066)
    block('Gold ocean sandal',(s*.33,.074,.210),(.376,.105,.362),'gilt',f'foot_{side}',.047)
ell('Crown pearl',(0,3.071,.460),(.105,.099,.059),'pearl','head',segments=16,rings=10)
crest('Crown drop',0,2.863,.492,.049,.074,'gilt','seaglass','head')
pole('bronze',.98)
x,y,z=grip()
crest('Trident sea crystal',x,y+1.163,z,.104,.175,'gilt','aqua','weapon')
for s in [-1,1]:
    path=[(x,y+.877,z),(x+s*.161,y+.965,z),(x+s*.222,y+1.111,z),(x+s*.184,y+1.288,z)]
    sweep('Coral trident prong',path,[.032,.052,.042,.007],'gilt','weapon')
    sweep('Pink coral fork',[(x+s*.143,y+.966,z+.021),(x+s*.093,y+1.031,z+.044),
                            (x+s*.114,y+1.121,z+.045)],[.030,.027,.007],'coral','weapon')
plate('Central trident spear',[(x-.066,y+1.248,z),(x,y+1.481,z),(x+.068,y+1.248,z),
                              (x,y+1.278,z)],'gilt','weapon',.055)

bpy.context.view_layer.update()
for name, factor in {
    'space_moon_ninja':.88, 'mars_robot':.93, 'millennium_dragon':.92,
    'monkey_king':.87, 'ocean_queen':.89
}.items():
    parts = [obj for obj, _, bone in models[name] if bone=='head']
    pivot = parts[0].parent.matrix_world.translation
    shift = Vector((0,0,.07))
    transform = Matrix.Translation(pivot+shift) @ Matrix.Scale(factor,4) @ Matrix.Translation(-pivot)
    for obj in parts:
        obj.matrix_world = transform @ obj.matrix_world

def armor(style, x, main, rim, textile, gem):
    begin(style,x)
    clothes(textile, main, main, textile, .98, True)
    ell('Forged backplate',(0,1.57,-.239),(.494,.47,.176),main)
    ell('Plated waist',(0,1.16,.02),(.512,.13,.37),main)
    brow=[(-.48,2.79,.37),(-.41,2.99,.34),(-.19,3.08,.39),(0,3.13,.42),
          (.19,3.08,.39),(.41,2.99,.34),(.48,2.79,.37),(.25,2.86,.50),
          (0,2.78,.54),(-.25,2.86,.50)]
    plate('Open-face helmet crest',brow,main,'head',.083)
    tube('Helmet edging',brow+[brow[0]],[.021]*(len(brow)+1),rim,'head')
    ell('Helmet seal',(0,2.96,.51),(.083,.081,.041),gem,'head')
    for s in [-1,1]:
        tube('Helmet temple guard',[(s*.46,2.95,.35),(s*.54,2.75,.29),(s*.49,2.56,.33)],
             [.067,.065,.028],main,'head')
        if style=='samurai':
            tube('Kabuto crescent',[(0,2.96,.57),(s*.22,3.03,.53),(s*.38,3.23,.44)],
                 [.046,.056,.008],rim,'head')
        if style=='rage':
            tube('Obsidian helmet horn',[(s*.31,2.99,.30),(s*.47,3.17,.25),(s*.47,3.29,.18)],
                 [.080,.065,.008],rim,'head')
    shape=[(-.55,1.86,.36),(-.30,1.99,.36),(.30,1.99,.36),(.55,1.86,.36),
           (.48,1.56,.40),(.32,1.35,.414),(0,1.25,.442),(-.32,1.35,.414),(-.48,1.56,.40)]
    plate('Forged breastplate',shape,main,thickness=.105)
    tube('Breastplate edge',shape+[shape[0]],[.024]*(len(shape)+1),rim)
    plate('Raised center crest',[(-.24,1.76,.461),(0,1.91,.47),(.24,1.76,.461),
                                (0,1.42,.48)],rim,thickness=.07)
    ell('Inset seal',(0,1.70,.522),(.119,.145,.04),gem)
    for s,side in [(-1,'L'),(1,'R')]:
        ell('Armored boot cap',(.33*s,.133,.222),(.190,.103,.153),rim,f'foot_{side}')
        ell('Thigh plating',(.31*s,.772,.126),(.186,.244,.161),main,f'leg_{side}')
        for i in range(3):
            ell('Articulated shoulder lame',(s*(.65+i*.072),2.02-i*.105,-.006),
                (.291-i*.028,.126,.30-i*.025),rim if i==0 else main,f'arm_{side}',s*.15)
        ell('Forged wrist cuff',(.807*s,1.30,.103),(.190,.199,.196),main,f'forearm_{side}')
        block('Wrist facing',(.812*s,1.29,.271),(.22,.251,.071),rim,f'forearm_{side}',.029)
        block('Greave facing',(.327*s,.371,.197),(.232,.389,.094),main,f'shin_{side}',.035)
        for i in range(2):
            block('Tasset',((.30+i*.032)*s,1.01-i*.129,.261),(.37,.142,.099),
                  main if i==0 else textile,f'leg_{side}',.032)
    if style=='samurai':
        for s in [-1,1]:
            tube('Kabuto-style crest',[(s*.30,1.93,.43),(s*.45,2.05,.40),(s*.50,2.17,.33)],
                 [.053,.041,.006],'gold')
            for i in range(3):
                tube('Silk lacing',[(s*(.09+.12*i),1.83,.517),(s*(.11+.12*i),1.62,.511)],
                     [.018,.016],'red')
    if style=='rage':
        for s,side in [(-1,'L'),(1,'R')]:
            for i in range(3):
                tube('Volcanic pauldron spike',[(s*(.56+i*.08),2.06-i*.035,-.12+i*.13),
                                               (s*(.68+i*.12),2.29-i*.061,-.13+i*.14)],
                     [.097,.007],'bronze',f'arm_{side}')
        tube('Molten fracture',[(-.33,1.80,.47),(-.16,1.67,.51),(-.09,1.70,.54),
                                (0,1.46,.48),(.20,1.64,.47)],[.021]*5,'amber')
    if style=='legendary':
        for s,side in [(-1,'L'),(1,'R')]:
            plate('Sunburst shoulder',[(s*.53,2.01,.28),(s*.68,2.26,.30),
                  (s*.98,2.29,.15),(s*.92,1.92,.32)],'gold',f'arm_{side}',.075)
            tube('Relic filigree',[(0,1.56,.55),(s*.29,1.7,.54),(s*.43,1.87,.45)],
                 [.028,.022,.013],'aqua')
    if style=='titan':
        ell('Pressure visor',(0,2.57,.45),(.49,.28,.142),'glass','head')
        for s,side in [(-1,'L'),(1,'R')]:
            ell('Titan oxygen cell',(s*.31,1.62,-.43),(.14,.44,.14),'teal')
            tube('Breathing loop',[(s*.16,2.34,.48),(s*.41,2.36,.27),(s*.53,2.21,-.12),
                 (s*.36,2.05,-.40)],[.045]*4,'aqua','head')
            plate('Swim fin',[(s*.40,.53,-.07),(s*.58,.52,-.20),(s*.45,.25,-.25)],
                  'mint',f'shin_{side}',.045)


armor('iron', -4.5, 'steel','lightsteel','ink','aqua')
armor('samurai', -1.5, 'red','gold','burgundy','amber')
armor('rage', 1.5, 'carbon','bronze','rust','amber')
armor('legendary', 8.5, 'darkjade','gold','ink','aqua')
armor('titan', 12.5, 'abyss','lightsteel','deepwater','mint')
begin('diving',4.5)
clothes('abyss','blue','teal','ink',.98)
ell('Streamlined dive harness',(0,1.58,.045),(.626,.574,.436),'abyss')
block('Dive control display',(0,1.61,.455),(.398,.250,.10),'steel',bevel=.064)
block('Depth display',(0,1.64,.513),(.260,.122,.032),'aqua',bevel=.023)
for s,side in [(-1,'L'),(1,'R')]:
    ell('Oxygen cylinder',(.254*s,1.63,-.557),(.159,.546,.17),'gold')
    for h in [1.31,1.89]:
        ell('Tank retainer',(.254*s,h,-.557),(.169,.054,.179),'steel')
    tube('Pressure hose',[(.25*s,2.11,-.55),(.50*s,2.22,-.40),(.55*s,2.21,.07),
                         (.24*s,2.12,.368)],[.048,.042,.042,.036],'ink')
    ell('Neoprene cuff',(.807*s,1.30,.108),(.192,.211,.197),'teal',f'forearm_{side}')
    plate('Swimming fin',[(.33*s,.102,-.02),(.55*s,.061,.39),(.40*s,.071,.62),
                          (.19*s,.071,.59),(.15*s,.085,.33)],'blue',f'foot_{side}',.029)
ell('Mask face gasket',(0,2.57,.510),(.505,.262,.110),'ink','head')
ell('Aquamarine lens',(0,2.57,.576),(.461,.220,.084),'glass','head')
for s in [-1,1]:
    tube('Lens surround',[(s*.45,2.58,.603),(s*.37,2.73,.636),(0,2.76,.653),
                          (s*.37,2.42,.636),(s*.45,2.58,.603)],[.024]*5,'lightsteel','head')
ell('Oxygen regulator',(0,2.278,.560),(.188,.136,.106),'steel','head')
ell('Regulator indicator',(0,2.278,.666),(.082,.060,.030),'aqua','head')

def cut_crystal(name, outline, center, depth, colors, bone):
    """Cut opaque facets in different tones so the crystal reads at game scale."""
    reverse = sum(x*v-u*y for (x,y,_),(u,v,_) in zip(outline,outline[1:]+outline[:1])) > 0
    if reverse:
        outline = outline[::-1]
    count = len(outline)
    x,y,z = center
    vertices = [xyz(p) for p in outline]+[xyz((x,y,z+depth*.65)),xyz((x,y,z-depth))]
    front = [(i,(i+1)%count,count) for i in range(count)]
    back = [((i+1)%count,i,count+1) for i in range(count)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], front+back)
    obj = bpy.data.objects.new(name,mesh)
    record(obj,name,colors,bone)
    face_colors = (2,1,0,1,2)
    for i, face in enumerate(mesh.polygons):
        face.material_index = face_colors[(-2-i)%count if reverse else i%count]


begin('crystal_wings',0)
plate('Silver clasp with swept shoulders',
      [(-.28,1.84,-.45),(-.12,1.96,-.42),(0,2.04,-.46),(.12,1.96,-.42),
       (.28,1.84,-.45),(.23,1.62,-.46),(0,1.45,-.48),(-.23,1.62,-.46)],
      'wing_silver',thickness=.16)
cut_crystal('Lunar heart prism',[(0,1.98,-.54),(.14,1.78,-.54),(0,1.54,-.55),(-.14,1.78,-.54)],
            (0,1.79,-.55),.108,('wing_iris','wing_cyan','wing_frost'),'body')
ring('Prism halo',0,1.78,-.535,.194,.255,.017,'wing_frost')
for s,side in [(-1,'L'),(1,'R')]:
    bone=f'wing_{side}'
    base=(s*.24,1.74,-.43)
    ell('Wing hinge',base,(.136,.142,.107),'wing_silver',bone)
    tube('Swept silver wing spar',[base,(s*.49,1.91,-.52),(s*.84,2.14,-.61),(s*1.25,2.49,-.71)],
         [.085,.081,.056,.008],'wing_silver',bone)
    # Stagger the long outer crystals to create a curved, feathered edge.
    rays = [
        (.50,2.03,2.11,2.91,.23,'wing_blue','wing_cyan'),
        (.60,1.93,2.30,2.54,.22,'wing_iris','wing_blue'),
        (.66,1.81,2.17,2.16,.21,'wing_night','wing_iris'),
        (.64,1.68,1.97,1.80,.19,'wing_iris','wing_lilac'),
        (.56,1.60,1.65,1.48,.17,'wing_night','wing_blue'),
        (.46,1.55,1.28,1.19,.14,'wing_iris','wing_lilac'),
        (.35,1.58,.91,1.00,.12,'wing_blue','wing_cyan')
    ]
    for i,(x,y,tip_x,tip_y,width,dark,mid) in enumerate(rays):
        dx,dy=tip_x-x,tip_y-y
        length=(dx*dx+dy*dy)**.5
        nx,ny=-dy/length,dx/length
        z=-.53-.018*i

        def point(t, lateral, offset_z=0):
            return (s*(x+t*dx+lateral*nx),y+t*dy+lateral*ny,z-.17*t+offset_z)

        outline=[point(0,0),point(.47,width),point(.72,width*.67),point(1,0),point(.59,-width*.61)]
        cut_crystal('Primary crystal %d'%(i+1),outline,point(.52,width*.12),.065,
                    (dark,mid,'wing_frost' if i in (0,1,6) else 'wing_lilac'),bone)
        if i in (0,2,4):
            tube('Luminous crystal vein',[point(.23,.015,-.040),point(.52,width*.12,-.069),point(.87,.02,-.027)],
                 [.010,.012,.003],'wing_cyan',bone,5)
    for i,(x,y) in enumerate([(.41,1.87),(.58,2.00),(.77,2.13),(.93,2.26)]):
        z=-.65-.035*i
        cut_crystal('Overlapping shoulder crystal',
                    [(s*(x-.18),y-.16,z),(s*(x-.04),y+.15,z),
                     (s*(x+.30),y+.19,z-.03),(s*(x+.15),y-.08,z-.02)],
                    (s*(x+.02),y+.027,z),.064,('wing_iris','wing_blue','wing_cyan'),bone)

begin('forest_sword',0,False)
tube('Rootwood grip',[(0,-.04,0),(0,.25,0),(0,.54,0)],[.078,.073,.083],'wood','root')
for i in range(6):
    ring('Bronze grip binding',0,.08+i*.061,0,.078,.025,.014,'bronze','root')
for s in [-1,1]:
    tube('Antler quillon',[(0,.54,0),(s*.23,.58,.01),(s*.35,.75,.01),
                          (s*.30,.86,0)],[.09,.079,.048,.007],'gold','root')
    tube('Quillon vine',[(s*.05,.58,.056),(s*.18,.52,.053),(s*.29,.64,.053),
                        (s*.38,.71,.01)],[.044,.037,.024,.005],'emerald','root')
ell('Emerald pommel',(0,-.052,0),(.11,.103,.097),'emerald','root')
plate('Tempered emerald leaf',[(0,.55,0),(-.20,.75,0),(-.19,1.05,0),(-.25,1.41,0),
                              (-.14,1.78,0),(.015,2.26,0),(.16,1.78,0),(.245,1.42,0),
                              (.19,1.07,0),(.18,.78,0)],'emerald','root',.10)
for z in [-.066,.066]:
    tube('Raised living fuller',[(0,.57,z),(0,1.13,z),(0,1.64,z),(.015,2.21,z)],
         [.054,.036,.022,.004],'mint','root')
    for y in [.90,1.19,1.48,1.71]:
        for s in [-1,1]:
            tube('Luminous leaf vein',[(0,y,z),(s*.096,y+.068,z),(s*.155,y+.14,z)],
                 [.013,.011,.004],'leaf','root')
ell('Forest heart gem',(0,.65,.102),(.110,.124,.065),'leaf','root')

begin('iron_pickaxe',0,False)
tube('Ash handle',[(0,.02,0),(.006,.43,0),(.021,.79,0)],[.040,.033,.037],'wood','root')
tube('Leather grip',[(0,.025,0),(0,.237,0)],[.045,.044],'carbon','root')
for i in range(5):
    ring('Copper grip stitching',0,.055+i*.032,0,.043,.016,.004,'bronze','root')
block('Riveted collar',(.021,.745,0),(.12,.134,.127),'steel','root',.025)
plate('Forged iron head',[(-.36,.66,0),(-.29,.79,0),(-.13,.855,0),(.05,.878,0),
                          (.25,.826,0),(.36,.718,0),(.37,.632,0),(.269,.690,0),
                          (.139,.738,0),(-.045,.766,0),(-.203,.743,0)],'steel','root',.091)
tube('Honed iron edge',[(-.358,.661,.037),(-.225,.730,.043),(-.072,.766,.049),
                        (.116,.753,.048),(.259,.693,.041),(.368,.634,.036)],
     [.004,.009,.011,.010,.008,.003],'lightsteel','root')
ell('Collar rivet',(.018,.797,.071),(.023,.023,.01),'bronze','root')

def export():
    output = {}
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for name, parts in models.items():
        if EXPORT_MODELS and name not in EXPORT_MODELS:
            continue
        grouped = defaultdict(lambda: [[], [], [], {}])
        for obj, palette, bone in parts:
            evaluated = obj.evaluated_get(depsgraph)
            mesh = evaluated.to_mesh()
            mesh.calc_loop_triangles()
            normal_matrix = evaluated.matrix_world.to_3x3().inverted().transposed()
            x,y,z = RIG['hand_R' if bone=='weapon' else bone][1]
            origin = Vector((-x,y,z))
            shift = evaluated.matrix_world.translation
            # The empty root stores each preview placement outside the model coordinates.
            parent = obj
            while parent.parent:
                parent = parent.parent
            if parent.type == 'EMPTY':
                shift = parent.matrix_world.translation
            else:
                shift = Vector((0,0,0))
            corner_normals = mesh.corner_normals
            for tri in mesh.loop_triangles:
                vertices, normals, indices, cache = grouped[(bone,palette[tri.material_index])]
                for vertex, loop in zip(tri.vertices,tri.loops):
                    pos = evaluated.matrix_world @ mesh.vertices[vertex].co - shift
                    normal = (normal_matrix @ corner_normals[loop].vector).normalized()
                    p = (pos.x-origin.x,pos.z-origin.y,-pos.y-origin.z)
                    n = (normal.x,normal.z,-normal.y)
                    key = tuple(round(v,4) for v in (*p,*n))
                    index = cache.get(key)
                    if index is None:
                        index = len(vertices)//3
                        cache[key] = index
                        vertices.extend(key[:3])
                        normals.extend(key[3:])
                    indices.append(index)
            evaluated.to_mesh_clear()
        output[name] = [[bone,material,v,n,i] for (bone,material),(v,n,i,_) in grouped.items()]
    rig = {bone:(parent,(-x,y,z)) for bone,(parent,(x,y,z)) in RIG.items()}
    data = {'rig': rig, 'colors': PALETTE, 'metal': sorted(METAL), 'glow': sorted(GLOW), 'models': output}
    target = ROOT/'demo/features/characters/hero-collection-data.js'
    prefix = '// Generated with Blender by tools/characters/build_tsuv_hero_collection.py.\nconst HERO_COLLECTION = '
    if EXPORT_MODELS:
        existing = json.loads(target.read_text(encoding='utf-8').removeprefix(prefix).strip().removesuffix(';'))
        if existing['rig'] != json.loads(json.dumps(rig)):
            raise ValueError('The game rig changed. Run a full export first.')
        existing['models'].update(output)
        exported_colors = {part[1] for parts in output.values() for part in parts}
        existing['colors'].update({key:value for key,value in PALETTE.items() if key in exported_colors})
        for prop, values in [('metal',METAL),('glow',GLOW)]:
            existing[prop] = sorted(set(existing[prop])|(values&exported_colors))
        data = existing
    target.write_text(prefix+json.dumps(data,separators=(',', ':'))+';\n', encoding='utf-8')


def preview():
    scene = bpy.context.scene
    scene.world.color = (.20,.20,.20)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1560
    scene.render.resolution_y = 500
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    bpy.ops.object.camera_add(location=(.9,-15,5.6))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((0,0,1.63))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 15.5
    scene.camera = camera
    lights=[]
    for location, power, size, color in [
        ((-4,-7,8),1200,8,(1,.84,.67)),((6,-4,6),950,7,(.52,.79,1)),
        ((0,5,7),1500,8,(.42,.69,1))
    ]:
        bpy.ops.object.light_add(type='AREA',location=location)
        light = bpy.context.object
        light.rotation_euler = (Vector((0,0,1))-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.energy,light.data.shape,light.data.size,light.data.color=power,'DISK',size,color
        lights.append((light, Vector(location)))
    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.object.name='Preview floor'
    bpy.context.object.data.materials.append(materials['abyss'])
    for name in ('iron','samurai','rage','legendary','titan','diving','crystal_wings','forest_sword','iron_pickaxe'):
        bpy.data.collections[name].hide_render = True
        bpy.data.collections[name].hide_viewport = True
    destination=ROOT/'Assets/Art/Blender/Characters/TsuventureHeroCollection.blend'
    destination.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)
    if '--ninja-preview' in sys.argv:
        target=ROOT/'.runtime/ninja-redesign'
        target.mkdir(parents=True,exist_ok=True)
        for name in models:
            bpy.data.collections[name].hide_render = name != 'space_moon_ninja'
        bpy.data.objects['Preview floor'].hide_render = True
        scene.render.film_transparent = True
        scene.render.resolution_x,scene.render.resolution_y = 600,780
        center=Vector((-6,0,1.55))
        camera.location=center+Vector((2.4,-7,2.0))
        camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=3.7
        scene.render.filepath=str(target/'ninja-blender.png')
        bpy.ops.render.render(write_still=True)
    if '--render' in sys.argv:
        target=ROOT/'.runtime/hero-collection'
        target.mkdir(parents=True,exist_ok=True)
        scene.render.filepath=str(target/'cast.png')
        bpy.ops.render.render(write_still=True)
    if '--cast-preview' in sys.argv:
        target=ROOT/'.runtime/hero-concept-match'
        target.mkdir(parents=True,exist_ok=True)
        floor=bpy.data.objects['Preview floor']
        floor.hide_render = True
        scene.render.film_transparent = True
        scene.render.resolution_x,scene.render.resolution_y = 440,540
        scene.cycles.samples = 16
        camera.data.ortho_scale = 4.2
        for name,x in CAST.items():
            for model in models:
                bpy.data.collections[model].hide_render = model != name
            center=Vector((x,0,1.69))
            for light,location in lights:
                light.location=location+Vector((x,0,0))
                light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
            camera.location=center+Vector((2.1,-7.0,1.44))
            camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath=str(target/(name+'.png'))
            bpy.ops.render.render(write_still=True)
    if '--icons' in sys.argv or '--portraits' in sys.argv:
        paths = {
            'iron':'iron_armor.png', 'samurai':'progression/samurai_armor.png',
            'rage':'rage_armor.png', 'diving':'diving_suit.png',
            'crystal_wings':'crystal_wings.png', 'forest_sword':'progression/forest_sword.png'
        }
        if WINGS_ONLY:
            paths = {'crystal_wings':paths['crystal_wings']}
        if ARMOR_ONLY:
            paths = {'legendary':'legendary_armor.png','titan':'titan_armor.png'}
        if '--portraits' in sys.argv:
            paths = {'iron_pickaxe':'progression/iron_pickaxe.png'}
        items = ROOT/'demo/features/inventory/assets'
        staged = ROOT/'.runtime/hero-collection/icons'
        staged.mkdir(parents=True,exist_ok=True)
        scene.render.film_transparent = True
        scene.cycles.samples = 16
        bpy.data.objects['Preview floor'].hide_render = True
        for name in models:
            bpy.data.collections[name].hide_render = True
        for name, filename in paths.items():
            scene.render.resolution_x = scene.render.resolution_y = 480 if name=='crystal_wings' else 320
            source = bpy.data.collections[name]
            source.hide_render = source.hide_viewport = False
            bpy.context.view_layer.update()
            center_x = {'iron':-4.5,'samurai':-1.5,'rage':1.5,'diving':4.5,'legendary':8.5,'titan':12.5}.get(name,0)
            center_y = {'crystal_wings':1.95,'forest_sword':1.10,'diving':1.41,'iron_pickaxe':.45}.get(name,1.75)
            center = Vector((center_x,0,center_y))
            direction = (.48,5.2,.73) if name=='crystal_wings' else (2.5,-5,1.0)
            camera.location = center+Vector(direction)
            camera.rotation_euler = (center-camera.location).to_track_quat('-Z','Y').to_euler()
            camera.data.ortho_scale = {'crystal_wings':5.10,'forest_sword':2.86,'iron_pickaxe':1.18}.get(name,3.50)
            image = staged/(name+'.png')
            scene.render.filepath = str(image)
            bpy.ops.render.render(write_still=True)
            image.replace(items/filename)
            source.hide_render = source.hide_viewport = True
        if '--portraits' in sys.argv:
            scene.render.resolution_x = scene.render.resolution_y = 360
            for name, x in CAST.items():
                source = bpy.data.collections[name]
                source.hide_render = source.hide_viewport = False
                center = Vector((x,-.06,2.42))
                camera.location = center+Vector((.58,-5,.56))
                camera.rotation_euler = (center-camera.location).to_track_quat('-Z','Y').to_euler()
                camera.data.ortho_scale = 2.30
                scene.render.filepath = str(staged/(name+'.png'))
                bpy.ops.render.render(write_still=True)
                source.hide_render = source.hide_viewport = True


export()
preview()
