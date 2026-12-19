import bpy as b, bmesh, os, math
from mathutils import Vector as V
from math import pi,cos,sin
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
mats={}
for k,h in dict(white='eeeae1',trim='c6c4bd',black='232629',dark='383c40',steel='858c91',silver='d3d9dd',teal='008580',red='cb3926',amber='ffad12',green='23bc68',orange='ef741a',floor='9c9b99',sky='e3f3ff',screen='649bc0',glass='34495a').items():
 m=mats[k]=b.data.materials.new(k);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');rgb=[(c/255)**2.2 for c in bytes.fromhex(h)]+[1]
 p.inputs['Base Color'].default_value=rgb;p.inputs['Roughness'].default_value=.38 if k!='floor' else .64
 if k in ['steel','silver']:p.inputs['Metallic'].default_value=.55
 if k in ['sky','screen','green','amber']:
  p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=1.4 if k=='sky' else .34
 if k=='glass':p.inputs['Alpha'].default_value=.19;m.surface_render_method='BLENDED'
parts={};assets={}
def geom(k,v,f,r=0):
 vs,fs=parts.setdefault((k,r),([],[]));n=len(vs);vs.extend(v);fs.extend([tuple(n+i for i in face) for face in f])
def B(k,x,y,z,w,d,h,r=0):
 geom(k,[(x+i*w/2,y+j*d/2,z+l*h/2) for l in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],r)
def rod(k,a,c,r,n=16):
 a=V(a);c=V(c);q=(c-a).to_track_quat('Z','Y')
 geom(k,[o+q@V((r*cos(i*2*pi/n),r*sin(i*2*pi/n),0)) for o in (a,c) for i in range(n)],[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def C(k,x,y,z,r,h):rod(k,(x,y,z-h/2),(x,y,z+h/2),r,24)
def save(name):
 b.ops.object.select_all(action="DESELECT")
 objs=[]
 for (k,r),(v,f) in parts.items():
  me=b.data.meshes.new(k);me.from_pydata(v,[],f);me.materials.append(mats[k]);me.update()
  if r:
   bm=bmesh.new();bm.from_mesh(me);bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r,segments=2,affect='EDGES');bm.to_mesh(me);bm.free()
  o=b.data.objects.new(name+'_'+k,me);s.collection.objects.link(o);objs.append(o);o.select_set(True)
 b.context.view_layer.objects.active=objs[0];b.ops.object.join();o=objs[0];o.name=name
 b.ops.export_scene.gltf(filepath=os.path.abspath('pack/public/models/fm82/'+name+'.glb'),use_selection=True,export_format='GLB',export_yup=True)
 o.select_set(False);o.hide_render=True;assets[name]=o;parts.clear()
# CNC
for x in [-1.72,-.72,.88,1.72]:
 for y in [-.84,.84]:
  C('black',x,y,.062,.11,.095);C('steel',x,y,.115,.07,.06)
B('black',0,0,.22,3.96,2.08,.23,.035)
B('white',0,0,.43,4.1,2.18,.24,.025)
B('trim',0,.99,1.3,4.04,.19,1.85)
B('white',0,0,2.16,4.02,2.12,.16,.03)
for x,w in [(-1.58,.94),(1.65,.8)]:
 B('white',x,0,1.35,w,2.18,1.79,.055)
 B('trim',x,-1.097,1.02,w-.06,.012,.012)
 B('teal',x,-1.105,.87,w-.05,.018,.076)
 B('white',x,.16,2.25,w-.07,1.68,.115,.023)
for i in range(12):B('dark',2.054,.32,.87+.045*i,.014,.69,.019)
B('trim',2.052,-.52,1.44,.02,.61,1.15)
B('white',2.07,-.52,1.44,.02,.565,1.1)
B('black',2.09,-.71,1.4,.03,.04,.35)
for x in [-.94,1.08]:
 B('dark',x,-1.077,1.375,.33,.17,1.83,.023)
 B('black',x,-1.17,1.35,.24,.024,1.32)
 for z in [1.05,1.65]:rod('silver',(x,-1.16,z),(x,-1.28,z),.022)
 C('silver',x,-1.28,1.35,.025,.63)
for z in [.57,2.16]:B('dark',.07,-1.082,z,1.72,.16,.17,.014)
B('glass',.07,-1.09,1.36,1.7,.009,1.42)
B('steel',.07,.49,1.32,1.97,.58,1.52)
for x in [-.52,.64]: B('silver',x,.17,1.42,.1,.09,1.21)
B('dark',.07,-.1,2.34,.55,1.44,.48,.028)
B('dark',.5,.4,2.36,.4,.51,.23,.04)
for z,r,h,k in [(1.92,.29,.43,'silver'),(1.68,.23,.07,'dark'),(1.6,.15,.12,'steel'),(1.51,.09,.08,'black'),(1.39,.026,.18,'silver')]:C(k,.07,-.44,z,r,h)
rod('teal',(.46,-.43,1.91),(.26,-.43,1.48),.026)
rod('orange',(.26,-.43,1.48),(.19,-.43,1.43),.03)
B('dark',.07,-.38,.65,1.69,1.13,.2)
for i in range(9):B('silver',.07,-.9+i*.127,.795,1.62,.112,.09,.007)
B('steel',.07,-.44,.94,.58,.46,.2,.012)
C('silver',.07,-.44,1.08,.18,.08);C('dark',.07,-.44,1.12,.087,.006)
for x in [-.28,.42]:B('dark',x,-.44,.94,.12,.49,.21,.011)
# HMI
B('trim',1.59,-1.23,1.47,.68,.3,1.1,.04)
B('black',1.59,-1.393,1.47,.6,.038,1.01,.016)
B('screen',1.59,-1.417,1.715,.48,.012,.34)
for i in range(7):B('silver',1.485,-1.426,1.59+i*.039,.19-.018*(i%3),.008,.012)
for i in range(4):rod('white',(1.61,-1.43,1.7),(1.71+.07*cos(i*pi/2),-1.43,1.7+.07*sin(i*pi/2)),.007,6)
for i in range(7):
 for j in range(6):B('trim' if i!=4 else 'steel',1.36+.052*i,-1.431,1.074+.063*j,.039,.02,.045)
for z,k in [(1.4,'red'),(1.19,'steel'),(1.06,'black')]:
 rod('amber' if k=='red' else 'trim',(1.8,-1.41,z),(1.8,-1.45,z),.066)
 rod(k,(1.8,-1.45,z),(1.8,-1.5,z),.05)
for x in [1.51,1.68]:C('black',x,-1.24,.67,.019,.52)
rod('black',(1.51,-1.24,.41),(1.68,-1.24,.41),.019)
C('black',1.72,-.32,2.54,.056,.49)
for i,k in enumerate(['green','amber','red']):C(k,1.72,-.32,2.49+i*.103,.063,.087)
save('cnc')
C('black',0,0,.09,.43,.18);C('orange',0,0,.29,.33,.28);C('dark',0,0,.47,.29,.09)
pts=[(0,0,.6),(-.5,0,1.98),(.66,0,2.29),(1.28,0,1.89)]
for i,(a,c) in enumerate(zip(pts,pts[1:])):rod('orange',a,c,.19-i*.045)
for i,(x,y,z) in enumerate(pts):
 r=.254-i*.046
 for k,d,u in [('orange',1,1),('black',1.05,.72),('steel',1.1,.45)]:rod(k,(x,-d*r,z),(x,d*r,z),u*r,24)
wire=[(0,.2,.55),(-.76,.2,1.92),(-.61,.2,2.2),(.65,.14,2.51),(1.29,.11,2.01)]
for a,c in zip(wire,wire[1:]):rod('black',a,c,.043)
C('dark',1.28,0,1.73,.11,.23)
for x in [1.2,1.36]:B('steel',x,0,1.51,.043,.08,.23)
save('robot')
for y in [-.45,.45]:
 B('dark',0,y,.81,5,.09,.19)
 for x in [-2.34,0,2.34]:
  B('steel',x,y,.39,.09,.09,.78);B('black',x,y,.03,.19,.19,.06)
for i in range(33):rod('silver',(-2.4+.15*i,-.42,.83),(-2.4+.15*i,.42,.83),.067,12)
for x in [-2,-1,0,1,2]:
 B('steel',x,0,.96,.45,.46,.12,.01);C('silver',x,0,1.07,.155,.108);C('dark',x,0,1.125,.08,.01)
save('conveyor')
# hall 
B('floor',0,0,-.12,24,36,.24)
for i in range(-5,6):B('steel',2*i,0,.001,.009,36,.002)
for i in range(-8,9):B('steel',0,2*i,.001,24,.009,.002)
B('trim',0,18,4,24,.2,8);B('trim',0,0,8.1,24,36,.18)
for x in range(-11,12,2):B('steel',x,17.86,4,.11,.12,8)
B('dark',0,17.74,1.56,2.6,.18,3.12)
for x in [-.6,.6]:B('steel',x,17.63,1.58,1.16,.09,3);B('screen',x,17.56,1.85,.65,.05,.67)
for h in [-1,1]:
 x=h*11.9
 B('trim',x,0,1.19,.19,36,2.38);B('sky',x,0,5.18,.12,36,5.62)
 for i in range(-18,19):B('dark',x*.991,i,5.2,.08,.047,5.6)
 for z in [2.39,3.65,4.9,6.15,7.4]:B('dark',x*.991,0,z,.1,36,.06)
 for y in range(-17,18,4):
  B('dark',x*.965,y,4,.32,.31,8);B('amber',x*.965,y,.57,.39,.39,1.14)
  B('amber',h*9.3,y,.66,.09,.09,1.32)
 for z in [.61,1.27]:B('amber',h*9.3,0,z,.055,35,.055)
for y in range(-17,18,4):
 for z in [6.98,7.89]:B('dark',0,y,z,23.4,.16,.14)
 for i in range(-11,11):rod('steel',(i,y,7+.87*(i%2)),(i+1,y,7+.87*((i+1)%2)),.055,6)
 for x in [-8,-4,0,4,8]:B('sky',x,y,6.87,2.4,.36,.05)
B('amber',0,12,6.28,23,.55,.69);B('dark',0,12,5.84,2,.8,.27)
C('black',0,12,5.1,.035,1.27)
save('hall')
def put(name,x,y,a=0):
 o=assets[name].copy();s.collection.objects.link(o);o.hide_render=False;o.location=(x,y,0);o.rotation_euler.z=a
def label(x,y,i):
 b.ops.object.text_add(location=(x-1.58,y-1.106,1.86),rotation=(pi/2,0,0));t=b.context.object.data;t.body='CNC-0'+str(i);t.size=.184;t.align_x='CENTER';t.materials.append(mats['black']);t.font=b.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
s.world=b.data.worlds.new('studio');s.world.color=(.8,.83,.86)
def light(x,y,z,e,size):
 b.ops.object.light_add(type='AREA',location=(x,y,z));o=b.context.object;o.data.energy=e;o.data.size=size;o.rotation_euler=(V((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
light(-4,-4,6,480,5); light(5,2,5,350,4)
b.ops.object.camera_add();cam=s.camera=b.context.object
s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=False;s.render.resolution_x=1400;s.render.resolution_y=790;s.render.resolution_percentage=100
def render(name,pos,target,lens):
 cam.location=pos;cam.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens;s.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(write_still=True)
put('cnc',0,0);label(0,0,4)
b.ops.mesh.primitive_plane_add(size=100);b.context.object.data.materials.append(mats['trim'])
render('Inspector',(3.45,-10.3,2.6),(0,0,1.33),59)
b.context.object.hide_render=True
for o in s.objects:
 if o.type in ['MESH','FONT']:o.hide_render=True
put('hall',0,0)
for i in range(6):
 x=(-1 if i%2==0 else 1)*3.94;y=i//2*5.8;put('cnc',x,y);label(x,y,[1,4,2,5,3,6][i])
 for dx in [-2.29,2.29]:B('amber',x+dx,y,.005,.095,3.4,.006)
 for dy in [-1.7,1.7]:B('amber',x,y+dy,.005,4.67,.095,.006)
save('markings');put('markings',0,0)
put('robot',6.24,-2.3,pi);put('robot',-7.5,4);put('conveyor',3.8,-4,.24);put('conveyor',-7,-2,pi/2)
for y in [-4,3,10,15]:light(0,y,6.75,1600,6)
render('Factory',(0,-14,5.25),(0,3.5,1.46),30)
