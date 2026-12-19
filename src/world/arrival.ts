import * as T from 'three'
import { counters, kiosk, lobbyShell, seats } from './hall'
import { Part, sign, ink, trim, gold, jade, graphite } from './hallKit'
import { disposeMeshes } from './interaction'

export type Beat = 'intro'|'evidence'|'call'|'zhou'|'privacy'|'terminal'|'records'|'clerk'|'daughter'|'zhao'|'wu'|'handoff'
export type ArrivalState = { beat:Beat; paused:boolean; arrived:()=>void }

export function actor(parent:T.Group, role:string, coat:number, style:number, x:number, z:number) {
  const body = new Part(parent,role)
  const head=body.person(0,0,0,coat,style,false,true,true)!
  const part=(name:string)=>body.node.getObjectByName(name)!
  const [left,right,hand,arm]=['leftLeg','rightLeg','leftArm','rightArm'].map(part)
  if(role==='player') {
    body.box(0,1.19,-.17,.39,.17,.02,trim)
    body.box(0,1.19,-.19,.3,.06,.02,jade)
    body.box(.12,1.21,.18,.17,.22,.035,trim)
    body.box(.12,1.26,.21,.13,.06,.02,0x3181ac)
  }
  if(role==='waiting'){
    body.box(-.16,1.15,.18,.15,.12,.05,trim)
    body.box(-.16,1.17,.21,.13,.03,.02,0xe39734)
    const bag=new Part(arm as T.Group,'work-bag')
    bag.box(0,-.6,.09,.08,.31,.11,graphite)
    bag.box(0,-.92,.06,.4,.5,.56,0x825536)
    bag.box(0,-.81,.06,.42,.05,.59,gold)
    bag.build()
  }
  if(role==='daughter') {
    const phone=new Part(arm as T.Group,'phone')
    phone.box(0,-.51,.06,.17,.34,.076,graphite)
    phone.box(0,-.51,.105,.14,.29,.02,0xc1f1f1)
    phone.build()
    body.box(-.05,1.07,.23,.62,.54,.09,0xdd923e,0,0,-.14)
    body.box(-.05,1.2,.28,.44,.13,.02,trim,0,0,-.14)
  }
  const node=body.build()
  node.position.set(x,0,z)
  let stride=0
  function animate(t:number,speed:number,angle:number,dt:number) {
    node.rotation.y+=Math.atan2(Math.sin(angle-node.rotation.y),Math.cos(angle-node.rotation.y))*Math.min(dt*10,1)
    stride+=speed*dt*4.4
    const swing=Math.sin(stride)*Math.min(.56,speed*.35)
    left.rotation.x=swing
    right.rotation.x=-swing
    hand.rotation.x=role==='daughter' ? -1.05 : -swing
    hand.rotation.z=role==='daughter' ? .48 : 0
    arm.rotation.x=swing
    node.position.y=Math.abs(swing)*.085
    head.rotation.y=.14*Math.sin(t*1.25)
    head.rotation.x=.045*Math.sin(t*2)
  }
  return {node,arm,head,animate}
}

export function arrival(canvas:HTMLCanvasElement, marker:HTMLElement, state:()=>ArrivalState, solo:boolean) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  const scene=new T.Scene()
  scene.background=new T.Color(0xecd9b8)
  const cam=new T.PerspectiveCamera(37,1,.1,100)
  const sun=new T.DirectionalLight(0xffe2bb,2.05)
  sun.position.set(-8,11,7)
  scene.add(new T.HemisphereLight(0xfff7e6,0xb2cccc,2.05),sun)
  const root=new T.Group()
  scene.add(root)
  const shell=new Part(root,'hall'), queue=new Part(root,'queue'), shutters=new Part(root,'shutters')
  lobbyShell(shell)
  counters(shell,queue,shutters,shell)
  shutters.node.visible=false
  seats(shell)
  shell.person(-6.8,3.54,Math.PI,0x386a76,3,true)
  shell.person(-4.4,5.31,Math.PI,0xba6341,1,true)
  shell.person(-8,5.31,Math.PI,0xedac52,0,true)
  shell.box(7.08,4.56,-6.25,6.71,4.8,.4,ink)
  shell.box(7.08,2.1,-6.25,6.88,.12,.5,gold)
  sign(root,7.08,6.04,-6,6.34,1.12)('17:30   医保服务大厅')
  sign(root,7.08,4,-6,6.33,2.75)('请到综合受理窗口','等候办理   6 人','#173d40','#ffe097')
  for(const x of [5.23,8.36]){
    kiosk(shell,x)
    const screen=sign(root,x,2.04,.109,1.42,1.1,.16)
    if(x<6&&!solo)screen('查询暂停','','#9c4726')
    else screen(x<6?'医保查询':'自助取号',x<6?'参保进度':'窗口办理')
    sign(root,x,2.79,.02,1.68,.31)('皖安政务')
  }
  shell.plant(9.75,2.54,.98)
  shell.build()
  queue.build()
  const player=actor(root,'player',0x166c84,0,2.2,4.05)
  const zhou=actor(root,'zhou',0xe88a27,2,4.02,1.34)
  const wang=solo?null:actor(root,'staff',0x177764,1,-1.38,-1.42)
  if(!solo){
    const phone=new Part(zhou.arm as T.Group,'phone')
    phone.box(0,-.53,.09,.24,.39,.07,ink)
    phone.box(0,-.53,.13,.205,.34,.015,0xfff3d8)
    phone.build()
  }
  const daughter=actor(root,'daughter',0xae4046,1,-1.5,2.1)
  const wu=solo?null:actor(root,'wu',0x993752,3,-3.37,2.1)
  if(wu){
    const phone=new Part(wu.arm as T.Group,'phone')
    phone.box(0,-.53,.08,.26,.44,.06,ink)
    phone.box(0,-.53,.115,.21,.37,.02,0xc9f4f3)
    phone.build()
  }
  const walker=actor(root,'waiting',0x586c89,3,8.5,4.2)
  const ring=new T.Mesh(new T.RingGeometry(.49,.55,48),new T.MeshBasicMaterial({color:0xffbd49,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2
  root.add(ring)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const keys=new Set<string>()
  const release=()=>keys.clear()
  const key=(e:KeyboardEvent)=>{
    if(!['KeyW','KeyA','KeyS','KeyD'].includes(e.code)||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.type==='keyup') keys.delete(e.code)
    else if(!state().paused) keys.add(e.code)
  }
  window.addEventListener('keydown',key)
  window.addEventListener('keyup',key)
  window.addEventListener('blur',release)
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
    renderer.setSize(w,h,false)
    cam.aspect=w/h
    cam.updateProjectionMatrix()
  })
  resize.observe(canvas)
  const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
  let dest:T.Vector3|undefined, interact=false, facing=Math.PI
  const approach=()=>{
    const {beat,paused}=state()
    if(paused||interact||!['call','terminal'].includes(beat))return
    dest=beat==='call'?v(3.15,0,2.68):v(5.23,0,1.64)
    interact=true
  }
  const ray=new T.Raycaster(), ground=new T.Plane(v(0,1,0),0)
  const click=(e:MouseEvent)=>{
    const {beat,paused}=state()
    if(paused||interact||!['call','terminal'].includes(beat))return
    const box=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-box.left)*2/box.width-1,1-(e.clientY-box.top)*2/box.height),cam)
    const hit=v(0,0,0)
    const target=beat==='call'?v(4.02,1.12,1.34):v(5.23,1.5,-.35)
    if(ray.ray.intersectsBox(new T.Box3().setFromCenterAndSize(target,v(1.6,3,1.45))))return approach()
    if(ray.ray.intersectPlane(ground,hit))dest=hit.clamp(v(-2,0,2.96),v(7.2,0,6.25))
  }
  canvas.addEventListener('click',click)
  let frame=0,last=performance.now(),t=0
  const aim=v(1.7,1.85,.4)
  cam.position.set(3.7,6.9,16.8)
  const draw=(now:number)=>{
    frame=requestAnimationFrame(draw)
    const {beat,paused}=state()
    const dt=paused?0:Math.min(.08,(now-last)/1000)
    last=now
    if(paused){ release();return }
    t+=dt
    const free=beat==='call'||beat==='terminal'
    const intro=beat==='intro'
    const photo=!solo&&(beat==='records'||beat==='evidence')
    const talk=beat==='zhou'||beat==='privacy'||photo
    const family=beat==='daughter'
    const p=player.node.position
    const d=v(+keys.has('KeyD')-+keys.has('KeyA'),0,+keys.has('KeyS')-+keys.has('KeyW'))
    let speed=0
    if(free && !interact && d.lengthSq()){
      dest=undefined
      const move=p.clone().addScaledVector(d.normalize(),dt*3).clamp(v(-2,0,2.8),v(7.2,0,6.25))
      move.y=0
      if(move.distanceTo(daughter.node.position)>.88){
        p.copy(move)
        facing=Math.atan2(d.x,d.z)
        speed=2.4
      }
    } else if(dest && free){
      const offset=dest.clone().sub(p).setY(0)
      const dist=offset.length()
      if(dist<.055||reduced){
        p.copy(dest)
        dest=undefined
        if(interact){
          interact=false
          facing=beat==='call'?2.56:Math.PI
          state().arrived()
        }
      }else{
        speed=3.45
        facing=Math.atan2(offset.x,offset.z)
        p.addScaledVector(offset.normalize(),Math.min(dist,speed*dt))
      }
    }
    player.animate(t,speed,facing,dt)
    ring.position.set(p.x,.036,p.z)
    if(wang){
      wang.animate(t,0,intro?.69:.36,dt)
      if(intro)wang.node.getObjectByName('leftArm')!.rotation.z=-2.43+(reduced?0:.19*Math.sin(t*5))
    }
    zhou.animate(t,0,beat==='call'||intro?-.35:talk?-.58:1.98,dt)
    if(solo){
      zhou.arm.rotation.x=beat==='call'?-2.45:talk?-.6:-1.4
      zhou.arm.rotation.z=beat==='call'?.45+.27*Math.sin(t*6):.1
    }else{
      zhou.arm.rotation.x=talk?-1.35:-.85
      if(beat==='call')zhou.node.getObjectByName('leftArm')!.rotation.z=-2.44+(reduced?0:.22*Math.sin(t*5))
    }
    const pace=t*1.28
    if(!family)daughter.node.position.x=-.64+1.46*Math.sin(pace)
    daughter.animate(t,family?0:Math.abs(1.87*Math.cos(pace)),family?.28:Math.cos(pace)>0?1.45:-1.45,dt)
    daughter.arm.rotation.x=family?-2.49:-1.17
    daughter.head.rotation.x=family?.09:.34
    if(wu){
      wu.animate(t,0,beat==='wu'?.38:.66,dt)
      wu.arm.rotation.x=-1.36+(reduced?0:.23*Math.sin(t*2))
      wu.head.rotation.x=beat==='wu'?.08:.46
    }
    const worker=beat==='zhao'
    walker.node.position.z=worker?2.8:3.7+1.67*Math.cos(t*.82)
    walker.animate(t,worker?0:Math.abs(1.37*Math.sin(t*.82)),worker?-.55:Math.sin(t*.82)>0?Math.PI:0,dt)
    if(worker){
      walker.head.rotation.x=.12+.09*Math.sin(t*2)
      const hand=walker.node.getObjectByName('leftArm')!
      hand.rotation.x=-.65
      hand.rotation.z=-.91+.14*Math.sin(t*3)
    }
    const slim=cam.aspect<1
    const atWindow=beat==='clerk'||beat==='handoff'
    let focus:T.Vector3, distance=7.4
    if(intro){
      focus=v(slim?-.85:0,slim?1.2:1.58,.6)
      distance=slim?22:17.6
    }else if(beat==='wu'){
      focus=v(-3.37,1.26,2.1)
      distance=5.65
    }else if(worker)focus=v(8.5,1.42,2.8)
    else if(family){
      focus=v(daughter.node.position.x,1.2,2.1)
      distance=6.35
    }else if(atWindow)focus=wang?v(wang.node.position.x,1.48,wang.node.position.z):v(-7,1.76,-3.35)
    else if(photo&&!slim)focus=v(5.05,1.8,1.6)
    else if(talk)focus=v(3.78,1.33,1.63)
    else if(beat==='terminal'||beat==='records'){
      focus=v(4.8,1.48,.5)
      if(beat==='terminal')distance=8.6
    }else if(solo){
      focus=slim?v(3.2,1.54,1.86):v(1.94,1.6,.55)
      distance=slim?14.7:13.2
    }else{
      focus=v(3.6,.93,1.5)
      distance=slim?12:10.8
    }
    if(free && !interact && (keys.size||dest||p.x<1||p.x>6.3)) focus.x=(focus.x+p.x)/2
    const eye=focus.clone().add(v(worker?-2.4:beat==='clerk'?1.6:talk?.65:1.45,beat==='clerk'?2.15:distance*.33,distance))
    if(!free&&!intro)focus.y-=slim?.45:.72
    const blend=reduced||intro?1:1-Math.exp(-dt*4)
    cam.position.lerp(eye,blend)
    aim.lerp(focus,blend)
    cam.lookAt(aim)
    renderer.render(scene,cam)
    if(free){
      const point=(beat==='call'?v(4.02,2.45,1.34):v(5.23,3.26,-.35)).project(cam)
      const margin=marker.offsetWidth/2+10
      marker.style.left=Math.max(margin,Math.min(canvas.clientWidth-margin,(point.x+1)*canvas.clientWidth/2))+'px'
      marker.style.top=Math.max(92,Math.min(canvas.clientHeight-12,(1-point.y)*canvas.clientHeight/2))+'px'
    }
  }
  frame=requestAnimationFrame(draw)
  return {approach,dispose(){
    cancelAnimationFrame(frame)
    resize.disconnect()
    window.removeEventListener('keydown',key)
    window.removeEventListener('keyup',key)
    window.removeEventListener('blur',release)
    canvas.removeEventListener('click',click)
    disposeMeshes(scene)
    renderer.dispose()
  }}
}
