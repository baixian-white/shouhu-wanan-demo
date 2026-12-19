import * as T from 'three'
import {lobbyShell,kiosk} from '../../src/world/hall'
import {Part,sign,ink,jade,wood,gold,trim,graphite} from '../../src/world/hallKit'
import {actor} from '../../src/world/arrival'
import {buildClinic} from '../../src/world/clinic'
import {buildLab} from '../../src/world/lab'

export function stage(canvas){
 const gl=new T.WebGLRenderer({canvas,antialias:true})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,1,.1,90)
 const v=(x,y,z)=>new T.Vector3(x,y,z)
 const sun=new T.DirectionalLight(0xffe0bc,1.94)
 sun.position.set(-5,8,5)
 scene.add(sun,new T.HemisphereLight(0xfff6de,0xadbcc1,2.1))
 const hall=new T.Group();scene.add(hall)
 const k=new Part(hall,'hall');lobbyShell(k)
 const board=sign(hall,6.65,5.02,-5.91,6.1,2.16)
 for(const [x,label] of [[-6.6,'医保窗口'],[-1.75,'应急受理']]){
   k.box(x,.68,-2.86,4.7,1.35,1.55,trim);k.box(x,.94,-2.86,4.74,.25,1.59,jade)
   k.box(x,1.38,-2.86,4.82,.13,1.63,wood)
   k.box(x,4.22,-3.62,4.8,1,1.03,ink)
   sign(hall,x,4.22,-3.09,4.7,.92)(label)
   for(const dx of [-2.24,2.24])k.box(x+dx,2.59,-3.45,.11,2.49,.12,graphite)
   if(x>-5){
     for(let i=0;i<13;i++)k.box(x,1.53+i*.17,-3.41,4.39,.16,.15,0x95a7a2)
     sign(hall,x,2.64,-3.30,2.72,.85)('轮值预案','','#694735')
   }
 }
 k.box(-6,2,-2.9,1.19,.9,.14,graphite);k.box(-6,2,-2.81,1,.72,.04,0x508781)
 k.box(-6,1.44,-2.55,1.2,.08,.34,ink)
 k.person(-7,-4.15,0,0x438f98,1)
 for(const x of [4.9,7.5]){kiosk(k,x);sign(hall,x,2.04,.109,1.42,1.1,.16)('查询暂停','','#9c4726')}
 k.plant(2.28,-2.46,1)
 for(const x of [-8.35,-7.06,-5.77,-4.48]){
    k.box(x,.53,4.15,1.17,.19,1.12,0x3b807b);k.box(x,1.14,4.68,1.17,1.05,.17,0x39746b)
    for(const dx of [-.43,.43])k.box(x+dx,.25,4.12,.12,.5,.73,graphite)
 }
 k.box(5.3,.57,4.49,3.35,1.14,1.04,trim);k.box(5.3,1.2,4.49,3.6,.15,1.28,wood)
 sign(hall,5.3,.72,5.02,3.07,.65)('便民服务台')
 for(let i=0;i<3;i++) k.box(4.8+i*.12,1.34+i*.09,4.53,1.33,.08,.88,i===2?jade:0xe0ad57,0,.12)
 k.build()
 const shutter=new Part(hall,'closed')
 shutter.box(-6.59,2.62,-2.31,4.6,2.35,.1,0x929f95)
 sign(shutter.node,-6.59,2.62,-2.23,3.12,.86)('已交班','','#8f4629')
 shutter.build()
 const zhao=actor(hall,'waiting',0x526d87,3,-4.22,1.6)
 const wu=actor(hall,'wu',0xa43e5a,3,.02,1.6)
 const zhou=actor(hall,'zhou',0xe8892c,2,3.97,1.6)
 const player=actor(hall,'player',0x166c84,0,-1.85,4.46)
 const wang=actor(hall,'staff',0x16776a,1,-7.46,-1.26)
 const item=(person,w,h,color)=>{
    const part=new Part(person.arm,'pocket')
    part.box(0,-.51,.09,w,h,.07,color);part.box(0,-.51,.132,w*.78,h*.78,.01,0xfff6d6)
    part.build()
 }
 item(wu,.24,.41,graphite);item(zhou,.23,.38,ink)
 const receipt=new Part(zhao.node,'slip')
 receipt.box(-.26,1.1,.3,.52,.38,.045,trim,0,0,.18)
 receipt.box(-.26,1.18,.34,.39,.055,.02,jade,0,0,.18)
 receipt.build()
 const ring=new T.Mesh(new T.RingGeometry(.48,.55,40),new T.MeshBasicMaterial({color:gold,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2;hall.add(ring)
 const coords={zhou:[3.97,2.44,1.6],zhao:[-4.22,2.44,1.6],wu:[.02,2.44,1.6],counter:[-7.46,2.3,-1.26],reserve:[-1.74,4.1,-2.9],book:[5.31,1.95,4.48]}
 const poses={arrival:[0,1.86,.84,17],call:[3.97,.85,1.6,10.5],wide:[0,2.05,.84,16.8],zhou:[3.97,1.1,1.6,7],zhao:[-4.22,1.1,1.6,7],wu:[.02,1.1,1.6,7],counter:[-6.18,1.45,-.81,9.1],reserve:[-1.74,2,-2.9,8],book:[5.3,1,4.5,6.8],lab:[0,2.16,.1,15.7],clinic:[-5.3,1.7,1.2,10],run:[1.48,1.55,1.8,12.4],end:[.12,1.26,2.13,8.8]}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let info={},lab,clinic,t=0,rt=0,last=0
 function change(next){
    if(next.key==='run'&&info.key!=='run')rt=0
    info=next
    if(next.view==='clinic'&&!clinic)clinic=buildClinic(scene)
    if(next.view==='lab'&&!lab)lab=buildLab(scene)
    hall.visible=!['clinic','lab'].includes(info.view)
    if(clinic)clinic.node.visible=info.view==='clinic'
    if(lab)lab.node.visible=info.view==='lab'
    zhao.node.visible=!info.late
    shutter.node.visible=!!info.late;wang.node.visible=!info.late||info.view==='counter'
    board(info.time,info.late?'今日发号结束':'自助查询暂停','#164540','#ffdd9f')
    scene.background=new T.Color(info.late?0xe1c49f:0xd7d8c9)
 }
 const aim=v(0,0,0)
 function draw(now){
   const dt=Math.min(.075,(now-last)/1000)
   const first=!last;last=now;t+=dt
   const {view,key,tags,late,plan}=info
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(w&&h&&(w!==gl.w||h!==gl.h)){
     gl.w=w;gl.h=h;gl.setPixelRatio(Math.min(devicePixelRatio,1.6))
     gl.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
   }
   if(view==='clinic')clinic.update(t,{service:plan==='hold'?'offline':plan==='three'?'limited':'emergency',outcome:plan==='hold'?'relief':'retained',issued:plan!=='hold',active:'family',time:'17:55'})
   if(view==='lab')lab.update(t,{passed:key==='lab',parameters:key==='lab',authorization:key==='lab'})
   if(key==='run')rt+=dt
   const moving=key==='run'&&!reduced
   const x=moving?Math.max(1.22,6.7-rt*3.55):view==='end'?1.22:3.97
   zhou.node.position.x=x
   zhou.animate(t,moving&&x>1.23?3.6:0,moving?-1.57:view==='end'?-.9:-.32,dt)
   zhou.arm.rotation.x=moving?-2.2:-.99
   const wave=reduced?0:Math.sin(t*5)*.16
   if(view==='call')zhou.node.getObjectByName('leftArm').rotation.z=-2.48+wave
   wu.animate(t,0,.18,dt);wu.arm.rotation.x=-1.26+.2*Math.sin(2.4*t)
   wu.head.rotation.x=.23+.2*Math.sin(2*t)
   zhao.animate(t,0,.49,dt);zhao.head.rotation.y=.28*Math.sin(1.7*t)
   zhao.node.getObjectByName('leftArm').rotation.x=-.58
   wang.animate(t,0,.2,dt)
   if(view==='arrival')wang.node.getObjectByName('leftArm').rotation.z=-2.5+wave
   const end=view==='end'||view==='run'
   wu.node.position.x=end?-2.54:.02
   player.node.position.set(end?-.24:-1.85,0,end?2.26:4.46)
   player.animate(t,0,end?2:Math.PI,dt)
   ring.position.set(player.node.position.x,.041,player.node.position.z)
   player.node.visible=ring.visible=['arrival','wide','end','run'].includes(view)
   const [a,b,c,d]=poses[view]||poses.wide
   const dist=view==='arrival'?Math.max(d,Math.min(26,17/cam.aspect)):view==='wide'?Math.max(d,19.3/cam.aspect):view==='run'?Math.max(d,12/cam.aspect):d
   const focus=v(view==='arrival'&&cam.aspect<1?-3.45:a,b-(view==='wide'?.93:.46),c)
   const eye=focus.clone().add(v(view==='wide'?1.3:view==='call'?-3.4:view==='zhou'?-2.35:view==='zhao'?2.55:view==='counter'?-1.55:0,view==='wide'||view==='arrival'?6.9:dist*.36,dist))
   const blend=first||reduced?1:1-Math.exp(-dt*6.6)
   cam.position.lerp(eye,blend);aim.lerp(focus,blend);cam.lookAt(aim)
   gl.render(scene,cam)
   for(const el of tags){
     const p=v(...coords[el.dataset.act]).project(cam)
     const margin=el.offsetWidth/2+5
     el.style.left=Math.min(w-margin,Math.max(margin,w*(1+p.x)/2))+'px'
     const y=h*(1-p.y)/2
     el.style.top=Math.max(h<450?83:110,Math.min(h*.68,y))+'px'
   }
   if(key==='run'&&(rt>1.7||reduced))info.arrive()
   requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
 return change
}
