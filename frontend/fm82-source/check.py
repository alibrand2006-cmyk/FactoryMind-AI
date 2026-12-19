import bpy as b,glob
for f in glob.glob('pack/public/models/fm82/*.glb'):
 b.ops.wm.read_factory_settings(use_empty=True)
 b.ops.import_scene.gltf(filepath=f)
 mesh=[o for o in b.context.scene.objects if o.type=='MESH']
 assert mesh and all(len(o.data.polygons) for o in mesh)
 print('PASS',f,sum(len(o.data.polygons) for o in mesh))
