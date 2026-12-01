"""Photograph each room in its own Blender layout. Run against the enriched .blend."""
import json, os, sys
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
out=root/'assets'/'renders'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
info=json.loads((Path(os.environ['TEMP'])/'nastr-bim-review'/'model-info.json').read_text('utf8'))
scene=bpy.context.scene
prefs=bpy.context.preferences.addons['cycles'].preferences
scene.cycles.device='CPU'
if '--cpu' not in args:
    try:
        prefs.compute_device_type='OPTIX';prefs.get_devices()
        for device in prefs.devices:device.use=device.type=='OPTIX'
        if any(d.use for d in prefs.devices):scene.cycles.device='GPU'
    except RuntimeError:pass
scene.cycles.use_auto_tile=True
scene.cycles.tile_size=128 if scene.cycles.device=='GPU' else 256
scene.cycles.use_denoising=True
selected={a.split('=',1)[1] for a in args if a.startswith('--camera=')}
layers={'open':'Проектный интерьер','guest':'С гостевой зоной','nursery':'С детской зоной'}
photo_cameras={cam['photo_id']:cam for cam in bpy.data.objects if cam.type=='CAMERA' and 'photo_id' in cam}
for pano in [False,True]:
    if (pano and '--stills' in args) or (not pano and '--panos' in args):continue
    scene.render.resolution_x=3072 if pano else 1440
    scene.cycles.samples=20 if pano else 32
    scene.cycles.adaptive_threshold=.09 if pano else .065
    for desc in info['photos']:
        if selected and desc['id'] not in selected:continue
        scene.render.resolution_y=1536 if pano else round(1440/desc.get('aspect',1.6))
        layer=scene.view_layers[layers[desc.get('layout','open')]]
        for other in scene.view_layers:other.use=other==layer
        bpy.context.window.view_layer=layer
        # Blender truncates long UTF-8 object names. The album ID survives saving and reopening.
        cam=photo_cameras.get(desc['id']) or bpy.data.objects[desc['name']]
        scene.camera=cam
        original=cam.rotation_euler.copy()
        if pano:
            forward=cam.rotation_euler.to_quaternion()@Vector((0,0,-1))
            forward.z=0;cam.rotation_euler=forward.to_track_quat('-Z','Y').to_euler()
            cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
        filename=desc['id']+('-360' if pano else '')+'.jpg'
        scene.render.filepath=str(out/filename)
        print('Rendering',filename,layer.name,scene.cycles.device,flush=True)
        bpy.ops.render.render(write_still=True,layer=layer.name)
        cam.data.type='PERSP';cam.rotation_euler=original
