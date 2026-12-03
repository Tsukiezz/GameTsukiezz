"""Render inventory portraits from TsukiezzVIPAndMines.blend."""
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'demo/features/inventory/assets/blender'
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 320
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .26

minerals = {
    'goldOre': ('gold_ore', (1.0, .71, .32)),
    'diamond': ('diamond', (.28, .85, 1.0)),
    'krystal': ('krystal', (.67, .37, 1.0)),
    'mothball': ('mothball', (.58, 1.0, .81)),
}
for material in bpy.data.materials:
    color = material.diffuse_color
    kind = material.name.lower()
    if not kind.startswith(('gold', 'diamond', 'violet', 'frost', 'stone', 'slate', 'sand')):
        continue
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    shader = nodes.new('ShaderNodeBsdfPrincipled')
    output = nodes.new('ShaderNodeOutputMaterial')
    material.node_tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
    shader.inputs['Base Color'].default_value = tuple(c ** 2.2 for c in color[:3]) + (1,)
    shader.inputs['Metallic'].default_value = .76 if kind.startswith('gold') else .14
    shader.inputs['Roughness'].default_value = .22 if kind.startswith(('gold', 'diamond', 'violet')) else .48
    if kind.startswith(('diamond', 'violet', 'frost')):
        shader.inputs['Coat Weight'].default_value = .55
        shader.inputs['Coat Roughness'].default_value = .16

def studio_area(name, energy, size, color):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy, data.shape, data.size, data.color = energy, 'DISK', size, color
    light = bpy.data.objects.new(name, data)
    scene.collection.objects.link(light)
    return light

def aim(obj, point, target):
    obj.location = point
    obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()

key = studio_area('Mineral softbox', 260, 2.8, (1, .91, .79))
fill = studio_area('Mineral front fill', 105, 2.6, (.65, .82, 1))
rim = studio_area('Mineral facet light', 290, 1.9, (1, 1, 1))
camera_data = bpy.data.cameras.new('Inventory orthographic')
camera_data.type, camera_data.ortho_scale = 'ORTHO', 3.05
camera = bpy.data.objects.new('Inventory orthographic', camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
for group in scene.collection.children:
    group.hide_render = True
for kind, (filename, hue) in minerals.items():
    group = bpy.data.collections[kind]
    group.hide_render = False
    rock = next(o for o in group.objects if o.name.startswith('Fractured host rock'))
    points = [rock.matrix_world @ Vector(corner) for corner in rock.bound_box]
    center_x = (min(p.x for p in points) + max(p.x for p in points)) / 2
    focus = Vector((center_x, 0, .83 if kind == 'krystal' else .62))
    aim(camera, focus + Vector((2.4, -5.5, 3.4)), focus)
    aim(key, focus + Vector((-2.4, -3, 4.2)), focus)
    aim(fill, focus + Vector((1.8, -4, .7)), focus)
    aim(rim, focus + Vector((.7, 2.4, 3.1)), focus)
    rim.data.color = hue
    scene.render.filepath = str(OUTPUT / (filename + '.png'))
    bpy.ops.render.render(write_still=True)
    group.hide_render = True
