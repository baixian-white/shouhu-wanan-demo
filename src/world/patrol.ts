import * as T from 'three'
import { createHall } from './hall'
import { actor } from './arrival'
import { Part, sign, trim, ink, gold, jade } from './hallKit'
import { disposeMeshes } from './interaction'
import type { HallState, TargetId } from './scene'

export type Place = 'lobby'|'system'|'meeting'|'lab'|'clinic'
export type Nearby = 'wu'|'zhao'|'reserve'|'staff'|'door'|'warrant'
export type Spot = 'zhao'|'staff'|'warrant'|'reserve'|'li'|'browser'|'application'|'storage'|'table'|'door'|'parameters'|'authorization'|'test'|'family'|'terminal'|'desk'|'wu'
type Stop = {x:number,z:number,at:[number,number,number]}
const defaultStops:Record<Spot,Stop> = {
  zhao:{x:3.4,z:3.85,at:[4.65,1.48,3.85]},
  wu:{x:-1.85,z:2.13,at:[-3.37,1.48,2.1]},
  staff:{x:-6.95,z:2.14,at:[-7.38,2.15,-3.45]},
  warrant:{x:7.25,z:4.85,at:[8.84,1.55,5.72]},
  reserve:{x:1,z:.32,at:[1,2.55,-2.9]},
  li:{x:-2.1,z:3.55,at:[-3.35,1.32,2.57]},
  browser:{x:-6.55,z:2.85,at:[-7.12,2.15,-1.72]},
  application:{x:.52,z:2.85,at:[0,2.15,-1.72]},
  storage:{x:7.65,z:2.85,at:[7.12,2.15,-1.72]},
  table:{x:3.65,z:5.32,at:[2.1,2.8,-2.7]},
  parameters:{x:-4.55,z:3.66,at:[-4.75,2.21,-.41]},
  authorization:{x:4.75,z:3.66,at:[4.75,2.21,-.41]},
  test:{x:0,z:6.63,at:[0,1.6,5.18]},
  family:{x:-3.17,z:3.63,at:[-4.65,2.28,1.62]},
  terminal:{x:1.58,z:4.28,at:[.54,2.68,2.96]},
  desk:{x:5.24,z:1.54,at:[6.13,2.37,-2.37]},
  door:{x:9.03,z:3.3,at:[10.5,1.85,3.3]},
}
export type PatrolState={
  replying?:boolean
  explore?:{near:(spot?:Nearby)=>void; helped:Record<'wu'|'zhao',boolean>; window:boolean}
  closing?:'wait'|'wu'|'empty'|'note'|'run'|'zhou'
  caughtUp?:()=>void
  room:Place; hall:HallState; stop?:Spot; frozen:boolean; locked:boolean
  speaker?:TargetId; close?:Spot; arrive:(id:Spot)=>void
}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export function patrol(canvas:HTMLCanvasElement,marker:HTMLElement,state:()=>PatrolState){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(39,1,.1,110)
  const light=new T.DirectionalLight(0xffecd0,1.96)
  light.position.set(-6,11,7)
  const fill=new T.DirectionalLight(0xfff4dd,1.35)
  fill.position.set(2,3,7)
  scene.add(fill)
  const hall=createHall()
  const cast=new T.Group()
  scene.add(hall.root,cast,new T.HemisphereLight(0xfffaf1,0xa3bfcb,2.04),light)
  const player=actor(cast,'player',0x166c84,0,0,0)
  const li=actor(cast,'li',0x168373,3,-3.35,2.57)
  // Leave the aisle between the queue rails and the seats open during exploration.
  const stops:Record<Spot,Stop>=state().closing?defaultStops:{
    ...defaultStops,wu:{x:-.46,z:4.26,at:[-1.70,1.48,4.72]},
  }
  const [wuX,,wuZ]=stops.wu.at
  const wu=actor(cast,'wu',0x993752,3,wuX,wuZ)
  const zhao=actor(cast,'waiting',0x586c89,3,4.65,3.85)
  const wrist=zhao.node.getObjectByName('leftArm')!
  const phone=new Part(wu.arm as T.Group,'large-print-phone')
  phone.box(0,-.53,.08,.26,.44,.06,ink)
  phone.box(0,-.53,.115,.21,.37,.02,0xc9f4f3)
  phone.build()
  const note=new Part(wu.arm as T.Group,'folded-note')
  note.box(0,-.54,.08,.38,.53,.024,trim)
  for(let i=0;i<4;i++)note.box(0,-.38-i*.085,.102,.29,.023,.012,ink)
  note.build()
  const zhou=actor(cast,'zhou',0xe88a27,2,6.72,2.12)
  let caught=false
  const door=new Part(cast,'passage')
  door.box(10.88,2,3.3,.22,4,2.65,ink)
  door.box(10.73,1.82,3.3,.11,3.64,2.36,jade)
  door.box(10.63,2.35,3.3,.1,1.65,1.82,0x97dada)
  door.box(10.51,1.28,4.05,.15,.55,.09,gold)
  door.box(10.71,3.99,3.3,.31,.13,2.5,trim)
  door.build()
  const plaque=sign(door.node,10.48,3.41,3.3,2.48,.56,0,-Math.PI/2)
  const ring=new T.Mesh(new T.RingGeometry(.46,.52,48),new T.MeshBasicMaterial({color:0xffc344,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2
  cast.add(ring)
  const keys=new Set<string>()
  const release=()=>keys.clear()
  const onKey=(e:KeyboardEvent)=>{
    if(e.type==='keyup')keys.delete(e.code)
    else if(!state().locked&&!state().frozen&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) keys.add(e.code)
  }
  window.addEventListener('keydown',onKey)
  window.addEventListener('keyup',onKey)
  window.addEventListener('blur',release)
  // Frame the conversation in the space left by the dialogue, extending the image behind it.
  const frameArea=canvas.parentElement?.querySelector<HTMLElement>('.familyFrame')
  let familyAspect=1
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
    renderer.setSize(w,h,false)
    const fw=frameArea?.clientWidth||w, fh=frameArea?.clientHeight||h
    familyAspect=fw/fh
    camera.aspect=w/h
    if(fw<w||fh<h)camera.setViewOffset(fw,fh,0,0,w,h)
    else camera.clearViewOffset()
  })
  resize.observe(canvas)
  if(frameArea)resize.observe(frameArea)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const pos=player.node.position,aim=v(0,1,0)
  let room:Place|undefined, goal:Spot|undefined, route:T.Vector3[]=[]
  let frame=0,last=performance.now(),t=0,facing=Math.PI,queued=false
  const bubbles=([['wu',wu],['zhao',zhao]] as const).map(([id,{node}])=>({
    node,button:canvas.parentElement?.querySelector<HTMLElement>(`[data-visitor="${id}"]`)
  }))
  function placeBubbles(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    for(const {node,button} of bubbles){
      if(!button||button.hidden)continue
      const head=v(0,2.04,0).add(node.position).project(camera)
      const x=(1+head.x)*w/2,y=(1-head.y)*h/2
      const visible=node.visible&&Math.abs(head.z)<1&&x>2&&x<w-2&&y>44&&y<h
      button.style.visibility=visible?'visible':'hidden'
      if(!visible)continue
      button.style.left=Math.round(T.MathUtils.clamp(x-18,25,w-25))+'px'
      button.style.top=Math.round(y-3)+'px'
    }
  }
  let nearby:Nearby|undefined
  function options(s:PatrolState):Nearby[]{
    if(!s.explore||s.room!=='lobby')return []
    const ids:Nearby[]=['wu','zhao']
    if(s.explore.window)ids.push('reserve')
    return ids
  }
  function confine(point:T.Vector3){
    point.y=0
    if(room==='lobby'){
      point.clamp(v(-8.45,0,1.98),v(9.7,0,5.82))
      if(state().closing)point.x=Math.max(point.x,-2.44)
      else {
        // Guide leftward walking around the end of the bench into the clear aisle.
        const edge=2.36+Math.max(0,point.x+2.2)*1.35
        point.z=Math.min(point.z,edge)
        if(Math.hypot(point.x-wuX,point.z-wuZ)<.92)point.x=wuX+.92
      }
      if(zhao.node.visible&&point.distanceTo(zhao.node.position)<.94)point.z=2.88
      if(state().closing&&point.x < -2.2)point.z=Math.min(point.z,2.48)
      if(point.x > 7.2)point.z=Math.min(point.z,4.55)
      if(!state().closing&&point.distanceTo(v(2.34,0,3.05))<.88)point.z=2.08
    }else if(room==='system'){
      point.clamp(v(-9.45,0,2.3),v(9.5,0,6.2))
      if(point.distanceTo(v(-3.35,0,2.57))<.88)point.z=3.55
    }else if(room==='lab'){
      point.clamp(v(-5.15,0,3.3),v(5.8,0,6.65))
      if(Math.abs(point.x)<3)point.z=6.63
    }else if(room==='clinic'){
      point.clamp(v(-5.95,0,1.32),v(8.6,0,6.25))
      if(point.x<2.7)point.z=Math.max(point.z,point.x< -1.6?3.43:4.08)
      if(point.x< -2.98)point.z=Math.min(point.z,4.08)
      if(point.x>2.92)point.z=Math.min(point.z,3.36)
    }else{
      point.clamp(v(-8.7,0,4.28),v(9,0,6.56))
      if(Math.abs(point.x)<3.03||point.x< -4.15)point.z=6.38
    }
    return point
  }
  function walk(end:T.Vector3,id?:Spot){
    // Turn between the insurance kiosk and the waiting seats.
    if(room==='clinic'){
      const bend=v(2.81,0,4.12),corner=v(2.81,0,3.22)
      const leave=pos.x>2.81?[v(pos.x,0,3.22),corner,bend]:[v(pos.x,0,4.12)]
      const enter=end.x>2.81?[bend,corner,v(end.x,0,3.22)]:[v(end.x,0,4.12)]
      route=[...leave,...enter,end]
      goal=id
      return
    }
    if(id==='wu'&&state().closing){
      route=[v(pos.x,0,2.13),end]
      goal=id
      return
    }
    const via=room==='lab'?6.63:room==='meeting'?6.36:room==='lobby'?2.12:4.02
    route=room==='lab'||Math.abs(end.x-pos.x)>1.3 ? [v(pos.x,0,via),v(end.x,0,via),end] : [end]
    goal=id
  }
  const approach=(id=state().stop)=>{
    const s=state()
    if(!id||s.frozen||s.locked||goal)return
    if(s.room!==room){queued=true;return}
    const dest=stops[id]
    walk(v(dest.x,0,dest.z),id)
  }
  const ray=new T.Raycaster(), floor=new T.Plane(v(0,1,0),0)
  function click(e:MouseEvent){
    const {stop,locked,frozen}=state()
    if(locked||frozen||goal)return
    const b=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera)
    for(const id of options(state())){
      const [x,y,z]=stops[id].at
      const box=new T.Box3().setFromCenterAndSize(v(x,id==='reserve'?y:1.1,z),id==='reserve'?v(3.7,2.8,1):v(1.37,2.45,1))
      if(ray.ray.intersectsBox(box))return approach(id)
    }
    if(stop&&ray.ray.intersectsBox(new T.Box3().setFromCenterAndSize(v(...stops[stop].at),v(2.65,3.7,2))))return approach()
    const end=ray.ray.intersectPlane(floor,v(0,0,0))
    if(end)walk(confine(end))
  }
  canvas.addEventListener('click',click)
  function draw(now:number){
    frame=requestAnimationFrame(draw)
    const s=state()
    const dt=s.frozen?0:Math.min(.07,(now-last)/1000)
    last=now
    const entered=room!==s.room
    if(s.frozen&&!entered){release();return}
    t+=dt
    if(entered){
      if(room&&!reduce)canvas.animate([{opacity:.28},{opacity:1}],{duration:440,easing:'ease-out'})
      room=s.room
      // The clinic set and its residents use a larger scale than the civic hall.
      player.node.scale.setScalar(room==='clinic'?1.28:1)
      ring.scale.copy(player.node.scale)
      pos.copy(room==='lab'?v(3.51,0,6.38):room==='clinic'?v(-1.48,0,5.62):room==='lobby'?v(.2,0,3.9):room==='system'?v(1.2,0,5.15):v(7.6,0,6.12))
      scene.background=new T.Color(room==='system'||room==='lab'?0x1a324a:room==='clinic'?0xc3dfe4:room==='meeting'?0xe5cfac:0xeadabc)
      li.node.visible=room==='system'
      door.node.visible=!s.closing&&(room==='lobby'||room==='system')
      if(s.closing)pos.set(1.9,0,3.32)
      plaque(room==='lobby'?'技术值班室':'应急会商室')
      route=[];goal=undefined;release()
      if(queued){queued=false;approach()}
    }
    fill.visible=s.close==='family'
    hall.update(t,room==='clinic'?{...s.hall,still:reduce}:s.stop==='wu'||s.close==='wu'?{...s.hall,talkingToWu:true}:s.hall)
    player.node.visible=ring.visible=s.close!=='family'
    wu.node.visible=room==='lobby'
    zhao.node.visible=room==='lobby'&&!!s.explore
    if(zhao.node.visible){
      const glance=reduce||s.close==='zhao'||s.explore?.helped.zhao?0:(1+Math.sin(t*1.8))*.5
      zhao.animate(t,0,s.close==='zhao'?-1:-.52,dt)
      wrist.rotation.x=-.22-glance*1.12
      wrist.rotation.z=-.8*glance
      zhao.head.rotation.x=.05+.47*glance
    }
    zhou.node.visible=!!s.closing
    if(!s.closing&&wu.node.visible){
      note.node.visible=false
      wu.animate(t,0,s.close==='wu'?2.02:1.04,dt)
      const reading=!s.explore?.helped.wu&&s.close!=='wu'
      wu.arm.rotation.x=reading?-1.3+(reduce?0:.22*Math.sin(t*2)):-.32
      wu.head.rotation.x=reading?.41:.05
    }
    if(s.closing){
      const running=s.closing==='run'
      const z=zhou.node.position
      const gap=Math.max(0,z.x+.28)
      const pace=running&&!s.frozen?Math.min(5.5,1.7+gap*2):0
      if(running&&gap>0)z.x-=reduce?gap:Math.min(gap,dt*pace)
      if(running&&z.x<=-.279&&!caught){caught=true;s.caughtUp?.()}
      wu.animate(t,0,s.closing==='wu'||s.closing==='note'?.98:.5,dt)
      const showing=s.closing==='wu'||s.closing==='note'
      phone.node.visible=s.closing!=='note'
      note.node.visible=s.closing==='note'
      wu.arm.rotation.x=showing?-1.56:s.closing==='wait'?-1.12+.42*Math.sin(t*1.5):-.16
      wu.arm.rotation.z=showing?.2:0
      wu.head.rotation.x=s.closing==='wait'?.47:.07*Math.sin(3*t)
      zhou.animate(t,pace,running?-1.57:s.closing==='zhou'?-1.02:-.55,dt)
      zhou.node.rotation.z=pace*.035
      if(running)zhou.arm.rotation.x=-2.36+.2*Math.sin(t*9)
    }
    const extras=options(s)
    if(s.locked||s.frozen||goal&&goal!==s.stop&&!extras.some(id=>id===goal)){route=[];goal=undefined;release()}
    const d=v(+keys.has('KeyD')-+keys.has('KeyA'),0,+keys.has('KeyS')-+keys.has('KeyW'))
    let speed=0
    if(!goal&&d.lengthSq()){
      route=[]
      pos.copy(confine(pos.clone().addScaledVector(d.normalize(),dt*4.6)))
      speed=3.1;facing=Math.atan2(d.x,d.z)
    }else if(route.length){
      const delta=route[0].clone().sub(pos).setY(0)
      if(delta.length()<.055||reduce){
        pos.copy(route.shift()!)
        if(!route.length&&goal){
          const dest=goal
          goal=undefined
          const [x,,z]=stops[dest].at
          facing=Math.atan2(x-pos.x,z-pos.z)
          s.arrive(dest)
        }
      }else{
        const length=delta.length()
        speed=5.65;facing=Math.atan2(delta.x,delta.z)
        pos.addScaledVector(delta.normalize(),Math.min(length,dt*speed))
      }
    }
    let nextNear:Nearby|undefined
    if(s.explore&&!s.locked&&!goal){
      const distance=(x:number,z:number)=>Math.hypot(pos.x-x,pos.z-z)
      let closest=1.96
      for(const id of extras){
        const [x,,z]=stops[id].at
        const gap=id==='reserve'?distance(x,1.15):distance(x,z)
        if(gap<closest&&(id!=='reserve'||(pos.z<=2.35&&gap<1.86))){
          closest=gap
          nextNear=id
        }
      }
      if(s.stop==='staff'||s.stop==='warrant'||s.stop==='door'){
        const target=stops[s.stop]
        if(distance(target.x,target.z)<Math.min(closest,1.55))nextNear=s.stop
      }
    }
    if(nextNear!==nearby){
      nearby=nextNear
      s.explore?.near(nearby)
    }
    if(s.closing==='run'||s.closing==='zhou')facing=1.57
    player.animate(t,speed,facing,dt)
    li.animate(t,0,Math.atan2(pos.x+3.35,pos.z-2.57),dt)
    li.arm.rotation.x=s.close==='li'?-.95+.12*Math.sin(t*4):-.2
    ring.position.set(pos.x,.055,pos.z)
    const narrow=camera.aspect<.95
    const speaker=s.speaker&&hall.targets(s.room).find(a=>a.id===s.speaker)?.face
    const close=s.close?stops[s.close]:undefined
    const focus=speaker?v(...speaker):close?v(...close.at):v(pos.x*.78,1.65,pos.z-2.55)
    const zoom=!!speaker||!!close
    if(zoom)focus.y-=narrow?.95:.62
    const onShift=room==='lab'||room==='clinic'
    if(!zoom&&onShift){
      focus.y=narrow?1.65:2.62
      if(narrow)focus.x=pos.x*.94
    }
    if(!zoom&&narrow&&s.stop&&!s.explore){
      const dx=stops[s.stop].at[0]-focus.x
      const limit=onShift?1.12:1.62
      focus.x+=T.MathUtils.clamp(dx*.52,-limit,limit)
    }
    if(s.close==='reserve'){
      if(narrow)focus.y-=.45
      else focus.x+=Math.min(3.8,camera.aspect*1.76)
    }
    if(s.close==='family'){
      // Keep both faces on screen, including when the reply sheet moves below the scene.
      const a=s.replying?familyAspect:camera.aspect
      const privateTalk=s.hall.familyMood==='father'||s.hall.familyMood==='fatherAnswered'
      const distance=privateTalk?Math.max(2.85,3.22/a):s.replying?Math.max(3.5,6.42/a):Math.max(5.9,5.8/a)
      const targetY=s.replying?Math.min(1.75,1.39+.27*(a-.9)):1.25
      if(privateTalk)focus.set(-7.13,1.53,2.27)
      else focus.set(s.replying?-5.98:-5.64,targetY,1.96)
      const eye=focus.clone().add(v((privateTalk?.58:.32)*distance, (privateTalk?.075:.14)*distance,distance))
      const alpha=entered||reduce?1:1-Math.exp(-dt*7)
      camera.position.lerp(eye,alpha);aim.lerp(focus,alpha);camera.lookAt(aim)
      renderer.render(scene,camera)
      return
    }
    const dist=speaker?7.8:close?(s.close==='li'?6.6:9.2):
      onShift?(narrow?17.6:13.65):narrow?13.7:11.8
    if(narrow&&(s.closing==='wait'||s.stop==='wu')){
      focus.x=(pos.x-3.37)/2
      focus.z=1.64
    }
    if(s.closing==='empty'){
      // Look back down the row of seats, away from the counter.
      const a=reduce?1:1-Math.exp(-dt*4)
      camera.position.lerp(v(-5.85,2.75,-.12),a)
      aim.lerp(v(-5.12,.54,3.88),a)
      camera.lookAt(aim)
      renderer.render(scene,camera)
      return
    }
    if(s.close==='zhao'||s.close==='wu'||s.closing&&s.closing!=='wait'){
      const moving=s.closing==='run'
      const left=s.close==='wu'||s.closing==='wu'||s.closing==='note'
      const worker=s.close==='zhao'
      const x=worker?4.15:left?(wuX+pos.x)/2:moving?(zhou.node.position.x+pos.x)/2:-1.07
      const back=moving?(narrow?Math.max(8,(zhou.node.position.x-pos.x)*2.6):11):narrow?9.8:6.95
      const z=worker?3.85:left?(wuZ+pos.z)/2:2.13
      focus.set(x,narrow?.92:.32,z)
      const eye=v(x+(left?1.35:worker?-1.35:-.38),3.55,z+back)
      const a=entered||reduce?1:1-Math.exp(-dt*(moving?9:5))
      camera.position.lerp(eye,a);aim.lerp(focus,a);camera.lookAt(aim)
      renderer.render(scene,camera)
      return
    }
    const waiting=narrow&&s.closing==='wait'
    // Keep both visitors in view when returning from a conversation on smaller screens.
    const framing=!zoom&&s.explore&&camera.aspect<1.2?1-T.MathUtils.smoothstep(Math.abs(pos.x-.7),3,5.2):0
    if(framing)focus.x=T.MathUtils.lerp(pos.x,.67,framing)
    const eye=focus.clone().add(v(waiting?0:zoom?-.14*focus.x:-.19*pos.x,zoom?3.8:5.55,
      waiting?Math.max(15,(pos.x+4.85)/(.68*camera.aspect)):T.MathUtils.lerp(dist,Math.max(dist,14.2/camera.aspect),framing)))
    const blend=entered||reduce?1:1-Math.exp(-dt*5.1)
    camera.position.lerp(eye,blend);aim.lerp(focus,blend);camera.lookAt(aim)
    renderer.render(scene,camera)
    if(s.stop&&!marker.hidden){
      const {at}=stops[s.stop]
      const screen=v(at[0],at[1]+1.26,at[2]).project(camera)
      const margin=marker.offsetWidth/2+10
      marker.style.left=Math.max(margin,Math.min(canvas.clientWidth-margin,(1+screen.x)*canvas.clientWidth/2))+'px'
      const lower=canvas.clientHeight<500?104:178
      marker.style.top=Math.max(lower,Math.min(canvas.clientHeight*.69,(1-screen.y)*canvas.clientHeight/2))+'px'
    }
    if(s.explore)placeBubbles()
    const walking=route.length?'yes':'no'
    if(canvas.dataset.walking!==walking)canvas.dataset.walking=walking
  }
  frame=requestAnimationFrame(draw)
  return {approach,interact(){
    if(room==='lobby'){
      if(nearby)approach(nearby)
    }else approach()
  },dispose(){
    cancelAnimationFrame(frame);resize.disconnect()
    window.removeEventListener('keydown',onKey);window.removeEventListener('keyup',onKey);window.removeEventListener('blur',release)
    canvas.removeEventListener('click',click)
    disposeMeshes(scene);renderer.dispose()
  }}
}
