import bpy,sys,math
from pathlib import Path
sys.path.insert(0,str(Path('media').resolve()))
import studio
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene; preview='--preview' in sys.argv
bpy.ops.object.camera_add();camera=bpy.context.object
objs=[]
for name,col in [('P01',(.028,.031,.035)),('P02',(.88,.83,.66)),('P03',(.55,.94,.018)),('REF_servo',(.026,.05,.08)),('REF_horn',(.03,.03,.03))]:
    bpy.ops.wm.stl_import(filepath=str(Path('cad',name+'-mounted.stl').resolve()),global_scale=.001)
    obj=bpy.context.object;obj.name=name;objs.append(obj);studio.apply(obj,'pla',col)
    if name=='P03':assert abs(obj.dimensions.x-.09)<.0001
    if name in ['P03','REF_horn']:
        obj.location.z=.105
        for v in obj.data.vertices:v.co.z-=.105/obj.scale.z
        obj.rotation_euler.y=math.radians(-13)
    bevel=obj.modifiers.new('edges','BEVEL');bevel.width=.00042;bevel.segments=3
bpy.ops.mesh.primitive_cube_add(location=(0,-.0119,.105));o=bpy.context.object;o.dimensions=(.082,.0002,.043);o.rotation_euler.y=math.radians(-13);studio.apply(o,'rubber',(.004,.005,.005))
bpy.ops.object.text_add(location=(0,-.0021,.038),rotation=(math.pi/2,0,0));o=bpy.context.object;o.data.body='P I P   /   0 2';o.data.align_x='CENTER';o.data.size=.009;studio.apply(o,'abs',(.02,.02,.02))
studio.studio(s,objs,camera,preview=preview,elevation=13,azimuth=-67)
s.cycles.samples=6 if preview else 32;s.cycles.device='CPU';s.render.resolution_percentage=50 if preview else 100
s.render.filepath=str(Path('media','preview.png' if preview else 'Pip.png').resolve());s.render.image_settings.file_format='PNG'
if not preview:
    bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(Path('media/Pip.blend').resolve()))
bpy.ops.render.render(write_still=True)
