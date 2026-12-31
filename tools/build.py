# Run from the kit root with blender -b -P tools/build.py
import bpy,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
mat=bpy.data.materials.new('Brushed silver')
mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF')
for k,v in [('Base Color',(.72,.76,.75,1)),('Metallic',.94),('Roughness',.24)]:bs.inputs[k].default_value=v
for i,segments in enumerate(json.loads((root/'tools/curves.json').read_text())):
    c=bpy.data.curves.new('Curve','CURVE')
    c.dimensions='2D'
    c.fill_mode='BOTH'
    c.resolution_u=8
    c.extrude=.055
    c.bevel_depth=.004
    c.bevel_resolution=3
    s=c.splines.new('BEZIER')
    s.bezier_points.add(len(segments)-1)
    for j,p in enumerate(s.bezier_points):
        p.co=segments[j][0]
        p.handle_left_type=p.handle_right_type='FREE'
        p.handle_left=segments[j-1][2]
        p.handle_right=segments[j][1]
    s.use_cyclic_u=True
    ob=bpy.data.objects.new('Synapse_'+str(i),c)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    bpy.context.object.rotation_euler.x=1.57079632679
    bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/synapse.glb'),export_format='GLB')
