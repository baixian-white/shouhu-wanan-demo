import * as T from 'three'
import { actor } from './arrival'
import { createHall } from './hall'
import { Part, sign, ink, trim, gold, jade } from './hallKit'
import { createCity } from './city'
import { disposeMeshes } from './interaction'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const smooth=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp

// The camera passes the duty desk on the way out. Only one record belongs to this shift.
function dutyDesk(root:T.Group,booked:boolean){
  const desk=new Part(root,'duty-desk')
  desk.box(0,.53,0,2.34,1.06,.83,ink)
  desk.box(0,1.08,0,2.54,.11,1.04,0xad7656)
  desk.box(0,1.02,.43,2.37,.04,.045,gold)
  desk.build().position.set(-1.96,0,6.45)
  const pad=new Part(desk.node,'shift-book')
  pad.box(0,0,0,1.26,.086,.78,0x166566)
  pad.box(0,.055,0,1.19,.04,.73,trim)
  pad.box(-.52,.078,0,.03,.015,.71,gold)
  for(let j=0;j<5;j++)pad.box(.02,.084,-.23+j*.117,.88,.01,.012,0x93aaa9)
  if(!booked){
    pad.box(0,.099,0,.95,.018,.51,0xfbe5ac)
    pad.box(0,.116,0,.009,.01,.5,0xe7c895)
  }
  pad.box(.8,.015,0,.052,.052,.63,jade)
  pad.box(.8,.015,.31,.047,.047,.11,gold)
  pad.build().position.set(0,1.18,0)
  pad.node.rotation.y=booked?-.12:.12
  const writing=new T.Group()
  pad.node.add(writing)
  writing.position.y=.122
  writing.scale.setScalar(.2)
  sign(writing,0,0,0,booked?4.9:4.3,1.9,Math.PI/2)(
    booked?'明早 8:30':'下班后请回电',booked?'赵师傅 · 王姐回电':'赵师傅 · 早八点半',booked?'#fff9eb':'#fbe5ac','#173d40')
}

export function createFinale(canvas:HTMLCanvasElement,booked:boolean,helped:boolean) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(39,1,.07,650)
  const sky=new T.HemisphereLight(0xfff8de,0xd6c0a7,1.88)
  const sun=new T.DirectionalLight(0xffdfae,2.05)
  const fill=new T.DirectionalLight(0xfff4dd,.55)
  fill.position.set(4,6,9)
  const hall=createHall()
  const inside=new T.Group()
  scene.add(inside,sky,sun,fill)
  inside.add(hall.root)
  hall.update(0,{view:'lobby',closed:true,walking:true,deadline:true,issued:false,service:'offline',outcome:'pending',queue:0,time:'18:00'})
  const engineer=actor(inside,'player',0x166c84,0,-1.23,1.95)
  const wu=actor(inside,'wu',0x993752,3,-3.32,2.14)
  const wavingHand=wu.node.getObjectByName('leftArm')!
  const phone=new Part(wu.arm as T.Group,'phone')
  phone.box(0,-.53,.08,.26,.44,.06,ink)
  phone.box(0,-.53,.115,.21,.37,.02,0xc9f4f3)
  phone.build()
  const zhou=actor(inside,'zhou',0xe88a27,2,-.18,2.31)
  dutyDesk(inside,booked)
  const entrance=new Part(inside,'lobby-doors')
  for(const side of [-1,1]){
    entrance.box(side*2.1,2.5,10.55,.18,5,.2,ink)
    entrance.box(side*2.1,1.4,10.66,.19,.18,.035,gold)
  }
  entrance.box(0,4.72,10.55,9,.28,.32,ink)
  entrance.build()
  const city=createCity(false)
  scene.add(city.root)
  const fog=new T.Fog(0x20394b,95,205)
  const bg=new T.Color()
  scene.background=bg
  const aim=v(0,0,0)
  let previous=0
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,Math.sqrt(2500000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  }
  resize()
  function lobby(t:number,dt:number){
    const portrait=camera.aspect<1
    const leave=smooth(t,.65,1.5)
    const follow=smooth(t,1.1,1.8)
    const step=(start:number)=>Math.max(0,t-start)
    zhou.node.position.set(-.18+1.05*smooth(t,.8,2.48),0,2.31+step(.94)*2.03*leave)
    // Round the end of the seats, then pass in front of the engineer into the aisle.
    const cross=smooth(t,1.15,3.16)
    wu.node.position.set(-3.32+3.38*cross,0,2.14+.94*smooth(t,1.12,2.24)+step(2.42)*2.04)
    zhou.animate(t,2.04*leave,mix(-1.38,.05,leave),dt)
    zhou.head.rotation.x=.32*Math.sin(Math.PI*smooth(t,.04,.76))
    engineer.animate(t,0,mix(1.36,-.63,follow)+1.09*smooth(t,1.85,3.05),dt)
    wu.animate(t,2.2*follow,mix(.87,1.4,follow)-1.38*smooth(t,2.22,3.1),dt)
    // The two visitors pass through the entrance before the camera clears the doors.
    zhou.node.visible=zhou.node.position.z<10.64
    wu.node.visible=wu.node.position.z<10.64
    const wave=helped?Math.sin(Math.PI*smooth(t,.12,1.44)):0
    wu.arm.rotation.x+=-1.14*(1-smooth(t,.04,.65))
    wavingHand.rotation.z=wave*(-2.4+.25*Math.sin(t*12))
    phone.node.visible=t<.6
    const paper=smooth(t,2.55,4.24)
    const retreat=smooth(t,5.02,6.88)
    const pull=smooth(t,0,3.2)
    const center=mix(portrait?-1.92:-1.72,portrait?-.73:-.9,pull)
    const distance=Math.max(5.85,(portrait?6.3:5.98)/camera.aspect)
    camera.position.set(center,(portrait?4.65:2.68)+1.22*pull,2.15+distance+1.48*pull)
    aim.set(center,1.07,2.25+1.42*pull)
    const deskScale=Math.max(1,1.18/camera.aspect)
    camera.position.lerp(v(-1.96,1.2+1.64*deskScale,6.63+deskScale),paper)
    aim.lerp(v(-1.96,1.2,6.63),paper)
    camera.position.lerp(v(0,3.32,13.7),retreat)
    entrance.node.visible=t>5.14
    aim.lerp(v(0,1.9,1.8),retreat)
    bg.setHex(0xcfb18c)
    sky.color.setHex(0xfff8de);sky.groundColor.setHex(0xd6c0a7);sky.intensity=1.88
    sun.position.set(-6,11,7);sun.intensity=2.05;sun.color.setHex(0xffdfae)
    fill.intensity=.55
    scene.fog=null
  }
  function skyline(t:number){
    const dusk=smooth(t,7,15.7)
    const pull=smooth(t,6.55,10.8)
    const wide=smooth(t,8.85,17.7)
    const portrait=camera.aspect<1
    const distance=Math.max(146,(portrait?103:160)/(.708*camera.aspect))
    const end=Math.min(422,distance)
    const target=v(0,1.8,portrait?9:4)
    const eye=v(.39,.84,1).normalize().multiplyScalar(end).add(target)
    const front=Math.max(32,Math.min(58,31/camera.aspect))
    camera.position.set(0,2.15,9.1).lerp(v(front*.18,front*.55,front),pull).lerp(eye,wide)
    aim.set(0,1.88,2.5).lerp(v(0,4.5,0),pull).lerp(target,wide)
    bg.setHex(0xffc991).lerp(new T.Color(0x213a58),dusk)
    fog.color.copy(bg)
    fog.near=camera.position.distanceTo(aim)+24
    fog.far=fog.near+132
    scene.fog=fog
    sky.color.setHex(0xffe7cb).lerp(new T.Color(0x8faeef),dusk)
    sky.groundColor.setHex(0xf4c299).lerp(new T.Color(0x3c5084),dusk)
    sky.intensity=mix(1.92,.62,dusk)
    sun.position.set(-64,48,28)
    sun.color.setHex(0xffc48a).lerp(new T.Color(0x92c4fa),dusk)
    sun.intensity=mix(2.6,.82,dusk)
    fill.intensity=mix(.42,.13,dusk)
    city.update(t,dusk>.56,t)
  }
  return {
    resize,
    draw(t:number){
      const dt=Math.min(.12,Math.max(0,t-previous))
      const cut=t<previous||t-previous>.4||previous===0
      previous=t
      inside.visible=t<6.5
      city.root.visible=!inside.visible
      if(inside.visible)lobby(t,cut?.1:dt)
      else skyline(t)
      camera.lookAt(aim)
      renderer.render(scene,camera)
    },
    dispose(){
      city.water.dispose()
      disposeMeshes(scene)
      renderer.dispose()
    }
  }
}
