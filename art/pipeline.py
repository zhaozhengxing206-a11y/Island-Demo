"""Generate the editable studio, or re-export a saved artist revision."""
import bpy
import json
import struct
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "art"))
sys.dont_write_bytecode = True
scene = bpy.context.scene
assets = ROOT / "public" / "assets"
scratch = ROOT / ".aitest"
scratch.mkdir(parents=True, exist_ok=True)
targets = (('Beacon', 'beacon.glb'), ('Scout', 'traveler.glb'))
pivots = {'Traveler', 'Body', 'ArmL', 'ArmR', 'LegL', 'LegR', 'Scarf'}


def clear_browser_paths():
    """Factory startup can leave a local Documents folder in the Shading screen."""
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    # Overwrite the entire old string before shortening it. Blender
                    # serializes the fixed-width directory field including padding.
                    space.params.directory = b'/' * max(2, len(space.params.directory))
                    space.params.directory = b'//'


def generate():
    import beacon, traveler
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 940
    scene.render.resolution_y = 940
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.52,0.79,1.0,1.0)
    for label,module,offset in [('Beacon',beacon,(0,0,0)), ('Scout',traveler,(-2.8,-2,0))]:
        section = bpy.data.collections.new(label)
        scene.collection.children.link(section)
        bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[label]
        before = set(scene.objects)
        module.build()
        bpy.context.view_layer.update()
        for obj in set(scene.objects) - before:
            if not obj.parent:
                obj.location += Vector(offset)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=6.8,depth=.65,location=(1.2,0,-.325))
    stage = bpy.context.object
    stage.name = "Display plinth (studio only)"
    bevel = stage.modifiers.new("Rim",'BEVEL')
    bevel.width = 0.11
    bevel.segments = 3
    mat = bpy.data.materials.new('Sea green')
    mat.diffuse_color = (0.105,0.34,0.3,1)
    stage.data.materials.append(mat)
    bpy.ops.object.camera_add(location=(12,-29,14))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 18.7
    cam.rotation_euler = (Vector((1.25,0,5.45))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.camera = cam
    for position, energy, tint in [((-7,-8,16),3400,(1,.86,.65)),((6,4,12),2400,(1,.94,.83))]:
        bpy.ops.object.light_add(type='AREA',location=position)
        lamp = bpy.context.object
        lamp.data.energy = energy
        lamp.data.color = tint
        lamp.data.shape = 'DISK'
        lamp.data.size = 6
        lamp.rotation_euler = (Vector((1,0,3))-lamp.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.color_type = 'MATERIAL'
            space.shading.type = 'MATERIAL'
    import motion
    motion.author()
    clear_browser_paths()
    bpy.context.preferences.filepaths.save_version = 0
    status = bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'art' / 'Workshop.blend'))
    if 'FINISHED' not in status:
        raise RuntimeError('Could not save Workshop.blend')


def check_model(path, label):
    """Catch empty selections and missing gameplay attachment points before publishing."""
    with path.open('rb') as stream:
        magic, version, size, length, kind = struct.unpack('<4sIII4s', stream.read(20))
        if magic != b'glTF' or version != 2 or kind != b'JSON' or size != path.stat().st_size:
            raise RuntimeError(f'Invalid GLB file: {path.name}')
        model = json.loads(stream.read(length))
    if not model.get('meshes'):
        raise RuntimeError(f'No visible meshes exported from {label}')
    if label == 'Scout':
        clips = {a['name'] for a in model.get('animations', [])}
        if not {'Run','Chop','Swim'} <= clips:
            raise RuntimeError('Missing character animation clips: '+str(clips))
        missing = pivots.difference(n.get('name') for n in model.get('nodes', []))
        if missing:
            raise RuntimeError('Missing Scout pivots: ' + ', '.join(sorted(missing)))


def export():
    # Save both exports to a staging directory first. A missing pivot or a failed
    # second export must not leave a new lighthouse with the old character.
    with TemporaryDirectory(dir=scratch, prefix='glb-') as temp:
        for label, filename in targets:
            section = bpy.data.collections.get(label)
            if section is None:
                raise RuntimeError(f'Missing collection: {label}')
            bpy.ops.object.select_all(action='DESELECT')
            for obj in section.all_objects:
                obj.select_set(True)
            traveler = None
            if label == 'Scout':
                traveler = section.all_objects.get('Traveler')
                if traveler is None:
                    raise RuntimeError('Scout needs a Traveler root')
                studio_position = traveler.location.copy()
                traveler.location = (0, 0, 0)
            path = Path(temp) / filename
            try:
                status = bpy.ops.export_scene.gltf(
                    filepath=str(path), export_format='GLB', use_selection=True,
                    export_yup=True, export_animations=label=='Scout', export_apply=True,
                    export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                    export_cameras=False, export_lights=False)
            finally:
                if traveler is not None:
                    traveler.location = studio_position
            if 'FINISHED' not in status or not path.is_file():
                raise RuntimeError('Export failed: ' + filename)
            check_model(path, label)
        assets.mkdir(parents=True, exist_ok=True)
        for _, filename in targets:
            # A Windows private temp directory has a restrictive ACL. Copy out
            # before the atomic rename so the game and other tools can read it.
            staging = scratch / ('ready-' + filename)
            shutil.copyfile(Path(temp) / filename, staging)
            path = staging.replace(assets / filename)
            print(filename, path.stat().st_size, 'bytes')


mode = sys.argv[-1]
if mode == 'make':
    generate()
if mode == 'motion':
    # Only upgrade pre-animation projects. Stage the revision before replacing the studio.
    import motion
    original=ROOT/'art'/'Workshop.blend'
    motion.author()
    clear_browser_paths()
    bpy.context.preferences.filepaths.save_version=0
    staged=scratch/'Workshop-motion.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(staged))
    export()
    shutil.copy2(original,scratch/'Workshop-before-motion.blend')
    staged.replace(original)
elif mode in ('make','export'):
    export()
elif mode == 'render':
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(scratch / 'studio.png')
    if 'FINISHED' not in bpy.ops.render.render(write_still=True):
        raise RuntimeError('Studio preview render failed')
else:
    raise ValueError('Unknown art command: ' + mode)
