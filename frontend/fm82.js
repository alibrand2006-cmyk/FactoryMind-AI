import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const main = document.querySelector('main')
const state = document.querySelector('#state')
const select = document.querySelector('select')
const label = id => 'CNC-0' + id
async function start() {
  const renderer = new T.WebGLRenderer({antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))
  const canvas = renderer.domElement
  main.append(canvas)
  const scene = new T.Scene()
  scene.background = new T.Color(0xebecee)
  const camera = new T.PerspectiveCamera(37,1,.05,95)
  const orbit = new OrbitControls(camera,canvas)
  orbit.enablePan = false
  orbit.maxPolarAngle = Math.PI*.488
  const draw = () => renderer.render(scene,camera)
  orbit.addEventListener('change',draw)
  const loader = new GLTFLoader()
  const [cnc,hall,robot,belt,marks] = await Promise.all(
    ['cnc','hall','robot','conveyor','markings'].map(async name =>
      (await loader.loadAsync('/models/fm82/'+name+'.glb')).scene))
  const sun = new T.DirectionalLight(0xfff6eb,2.05)
  sun.position.set(-5,8,5)
  const rim = new T.DirectionalLight(0xe6efff,1.2)
  rim.position.set(6,4,-3)
  scene.add(sun,rim,new T.HemisphereLight(0xffffff,0xcbc6c0,1.65))
  const ground = new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0xd8dade}))
  ground.rotation.x=-Math.PI/2
  const world = new T.Group()
  scene.add(world,ground)
  world.add(hall,marks)
  function place(asset,x,z,angle=0){
    const object=asset.clone()
    object.position.set(x,0,z)
    object.rotation.y=angle
    world.add(object)
  }
  place(robot,6.24,2.3,Math.PI)
  place(robot,-7.5,-4)
  place(belt,3.8,4,.24)
  place(belt,-7,2,Math.PI/2)
  function texture(w,h,paint){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    paint(c.getContext('2d'))
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  const shadowMap=texture(256,256,ctx=>{
    ctx.filter='blur(11px)'
    ctx.fillRect(26,26,204,204)
  })
  const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.55,depthWrite:false})
  const machines=[]
  for(let id=1;id<=6;id++){
    select.add(new Option(label(id),String(id)))
    const m=cnc.clone()
    m.userData.id=id
    const map=texture(512,128,ctx=>{
      ctx.font='bold 107px Arial';ctx.textAlign='center';ctx.fillStyle='#1f2326'
      ctx.fillText(label(id),256,103)
    })
    const plate=new T.Mesh(new T.PlaneGeometry(.82,.205),new T.MeshBasicMaterial({map,transparent:true}))
    plate.position.set(-1.58,1.86,1.11)
    const shadow=new T.Mesh(new T.PlaneGeometry(5.5,3.1),shadowMat)
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.008
    m.add(plate,shadow)
    machines.push(m);scene.add(m)
  }
  const bays=new T.Group()
  world.add(bays)
  const paint=new T.MeshBasicMaterial({color:0xe8a623})
  let id=4, mode='floor'
  const back = document.createElement('button')
  back.type = 'button'
  back.textContent = '← Back to factory'
  back.className = 'active'
  back.hidden = true
  select.before(back)
  function show(next){
    mode=next
    const solo=mode==='inspect', wide=mode==='overview'
    back.hidden = !solo
    world.visible=!solo;ground.visible=solo
    marks.visible=!wide;bays.visible=wide
    machines.forEach((m,i)=>{
      m.visible=!solo || i+1===id
      if(solo) m.position.set(0,0,0)
      else if(wide) m.position.set((i%3-1)*5.4,0,i<3?0:-6.7)
      else m.position.set(i<3?-3.94:3.94,0,-5.8*(i%3))
      if(wide && bays.children.length<24){
        for(const sign of [-1,1]){
          const a=new T.Mesh(new T.BoxGeometry(4.7,.006,.09),paint)
          const b=new T.Mesh(new T.BoxGeometry(.09,.006,3.4),paint)
          a.position.copy(m.position);a.position.z+=sign*1.7;a.position.y=.005
          b.position.copy(m.position);b.position.x+=sign*2.35;b.position.y=.005
          bays.add(a,b)
        }
      }
    })
    for(const key of ['overview','floor','inspect']) document.getElementById(key).classList.toggle('active',mode===key)
    state.textContent=solo?label(id)+'   /   Vertical machining center':wide?'Plant 01   /   Overview':'Plant 01   /   Machining hall'
    select.value=solo?String(id):''
    const aspect=Math.max(.3,main.clientWidth/main.clientHeight)
    camera.aspect=aspect
    camera.fov=2*Math.atan(18/(solo?59:wide?29:30)/Math.min(1.77,aspect))*180/Math.PI
    camera.updateProjectionMatrix()
    orbit.minDistance=solo?4.2:6
    orbit.maxDistance=solo?18:20
    orbit.maxPolarAngle=solo?1.55:1.54
    orbit.target.set(0,solo?1.33:1.46,solo?0:-3.5)
    camera.position.set(...(solo?[3.45,2.6,10.3]:wide?[0,5,15]:[0,5.25,14]))
    orbit.update();draw()
  }
  select.add(new Option('All machines',''),0)
  select.disabled=false
  const returnToFactory = () => show('floor')
  back.onclick = returnToFactory
  select.onchange = () => {
    if (select.value === '') return returnToFactory()
    id = Number(select.value)
    show('inspect')
  }
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mode === 'inspect' && !event.defaultPrevented) {
      returnToFactory()
    }
  })
  for(const key of ['overview','floor','inspect']) document.getElementById(key).onclick=()=>show(key)
  document.getElementById('reset').onclick=()=>show(mode)
  const ray=new T.Raycaster()
  let down
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]})
  canvas.addEventListener('pointerup',e=>{
    if(!down || mode==='inspect'||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
    let o=ray.intersectObjects(machines,true)[0]?.object
    while(o && !machines.includes(o))o=o.parent
    if(o){id=o.userData.id;show('inspect')}
  })
  new ResizeObserver(()=>{
    if(main.clientWidth && main.clientHeight){
      renderer.setSize(main.clientWidth,main.clientHeight,false)
      show(mode)
    }
  }).observe(main)
}
start().catch(error=>{state.textContent='Preview failed · '+error.message; console.error(error)})
