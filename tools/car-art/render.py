"""Front portraits of the real car models inside a lit garage, for the ranking page.

blender -b --factory-startup -P tools/car-art/render.py -- --glb car.glb --paint BodyPaint --colors a8d5bb,171a20 --out folder --name byd-dolphin-mini
Without --glb it renders the empty garage. Only real models go in: nothing here draws a car.
"""
import argparse, math, os, sys
import bpy
from mathutils import Vector

args = argparse.ArgumentParser()
args.add_argument('--glb'); args.add_argument('--paint', default='BodyPaint'); args.add_argument('--colors', default='')
args.add_argument('--out', required=True); args.add_argument('--name', default='garagem')
args.add_argument('--samples', type=int, default=160); args.add_argument('--scale', type=int, default=100)
a = args.parse_args(sys.argv[sys.argv.index('--') + 1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for d in prefs.devices: d.use = d.type == kind
        scene.cycles.device = 'GPU'
        break
    except TypeError:
        pass
scene.cycles.samples = a.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.sample_clamp_indirect = 6
scene.render.use_persistent_data = True
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 2000, 860, a.scale
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.05
scene.world = bpy.data.worlds.new('w')
scene.world.use_nodes = True
back = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
back.inputs['Color'].default_value = (0.02, 0.035, 0.03, 1); back.inputs['Strength'].default_value = 0.6

linear = lambda h: [((int(h[i:i + 2], 16) / 255) / 12.92 if int(h[i:i + 2], 16) / 255 <= 0.04045 else ((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4) for i in (0, 2, 4)] + [1]

def material(name, color, rough=0.5, metal=0.0, glow=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = linear(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    if glow: p.inputs['Emission Color'].default_value = linear(color); p.inputs['Emission Strength'].default_value = glow
    return m

def box(at, size, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o

# The room: plain green-black walls, polished floor.
wall = material('wall', '22372f', 0.75)
floor = material('floor', '26352f', 0.2, coat=0.3)
white, lime = material('tube', 'fff6e4', glow=16), material('lime', 'd4ee88', glow=7)
dark, frame = material('dark', '0d1614', 0.35, coat=0.5), material('frame', '101a17', 0.6)
box((-3, 0, -0.05), (26, 24, 0.1), floor)
box((-3, 5.1, 2), (26, 0.2, 4.2), wall)
box((7.2, 0, 2), (0.2, 24, 4.2), wall)
box((-3, 0, 4.1), (26, 24, 0.1), frame)
# Light: a frame of tubes over the car, a line at the foot of the wall, a panel in front.
for x in (-1.7, 1.7): box((x, 0.2, 3.78), (0.09, 6.4, 0.05), white)
for y in (-3.0, 3.4): box((0, y, 3.78), (3.49, 0.09, 0.05), white)
for x in (-6.4, -10.4): box((x, 1.2, 3.78), (0.07, 5.0, 0.05), white)
box((-3, 4.96, 0.12), (26, 0.03, 0.035), lime)
def area(at, aim, size, power, color=(1, 0.965, 0.9)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color
    o = bpy.data.objects.new('a', l); scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    return o
area((0, -5.6, 3.5), (0, -1.6, 0.7), (4.6, 1.3), 330)
area((-4.6, -3.6, 1.9), (0, -1.4, 0.8), (0.7, 2.6), 120, (0.9, 1, 0.94))
area((4.6, -3.2, 1.9), (0, -1.4, 0.8), (0.7, 2.6), 120, (0.9, 1, 0.94))
area((0, 3.9, 3.0), (0, 1.0, 1.4), (4.5, 0.6), 160, (0.86, 1, 0.8))
# A wall charger, so the place reads as an EV garage.
def charger(x):
    box((x, 4.86, 1.35), (0.46, 0.2, 0.86), dark, 0.05)
    box((x, 4.75, 1.56), (0.3, 0.02, 0.03), lime)
    curve = bpy.data.curves.new('cable', 'CURVE'); curve.dimensions = '3D'; curve.bevel_depth = 0.022
    s = curve.splines.new('BEZIER'); s.bezier_points.add(2)
    for p, co in zip(s.bezier_points, ((x + 0.14, 4.74, 1.0), (x + 0.42, 4.66, 0.36), (x + 0.2, 4.7, 1.24))):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('cable', curve); o.data.materials.append(dark); scene.collection.objects.link(o)
charger(-2.6); charger(2.75)

# Straight at the nose, low, the car right of the middle so the text has the left side.
cam = bpy.data.cameras.new('c'); cam.lens = 54; cam.sensor_width = 36; cam.shift_x = -0.2; cam.shift_y = -0.02
eye = bpy.data.objects.new('c', cam); scene.collection.objects.link(eye); scene.camera = eye
eye.location = (0, -9.6, 1.25); eye.rotation_euler = (math.radians(89.0), 0, 0)
cam.dof.use_dof = True; cam.dof.focus_distance = 7.6; cam.dof.aperture_fstop = 4.0

paint = None
if a.glb:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(a.glb))
    car = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in car if o.type == 'MESH' for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    size = hi - lo
    k = min(2.12 / size.x, 4.75 / size.y, 1.95 / size.z)
    rig = bpy.data.objects.new('rig', None); scene.collection.objects.link(rig)
    for o in car:
        if o.parent is None: o.parent = rig
    rig.scale = (k, k, k); rig.location = (-(lo.x + hi.x) / 2 * k, -(lo.y + hi.y) / 2 * k, -lo.z * k)
    print('SIZE', [round(v * k, 2) for v in size])
    names = a.paint.split('|')
    paint = [m for m in bpy.data.materials if m.name in names]
    assert paint, 'paint not found: ' + a.paint
    for m in paint:
        p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for s in ('Base Color', 'Metallic', 'Roughness'):
            for link in list(p.inputs[s].links): m.node_tree.links.remove(link)
        p.inputs['Metallic'].default_value = 0.35; p.inputs['Roughness'].default_value = 0.3
        p.inputs['Coat Weight'].default_value = 1; p.inputs['Coat Roughness'].default_value = 0.04

scene.render.image_settings.file_format = 'WEBP'; scene.render.image_settings.quality = 86
for color in a.colors.split(',') if paint else ['']:
    for m in paint or []:
        next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = linear(color)
    scene.render.filepath = os.path.join(os.path.abspath(a.out), a.name + ('-' + color if color else '') + '.webp')
    bpy.ops.render.render(write_still=True)
