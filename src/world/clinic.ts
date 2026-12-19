import type { Group } from 'three'
import { floor, gold, graphite, group, ink, jade, Part, readingStand, sign, steel, trim } from './hallKit.ts'
import type { FamilyMood, HallState, Target } from './scene.ts'

const blue = 0x267a92, aqua = 0x91d2d4, coral = 0xe5533d
const outcomes = {
  pending: '已提交、待核验', review: '尚未发号',
  retained: '已保留备案顺序', relief: '转线下应急复核',
}
const channels = { normal: '线上受理', limited: '独立受理', emergency: '应急受理', offline: '暂停发号' }

function department(k: Part) {
  floor(k,0xcde1e6,0xd4e8ed,0xa5c5ce)
  // Keep the emergency lane open and lead visitors to the separate insurance desk.
  k.box(5.65,.018,1.16,8.68,.03,.18,blue)
  for(const x of [3.74,6.24,8.74]) {
    k.box(x,.018,.67,.13,.03,.98,blue)
    k.box(x,.018,1.65,.13,.03,.98,blue)
  }
  k.box(0,7.16,-6.26,21.85,.25,.54,0xc4d8e6)
  for(const x of [-7,0,7]) k.box(x,7.09,-5.94,5.19,.11,.16,0xf7ffff)
  k.box(0, 3.74, -6.79, 22, 7.48, 0.42, trim)
  k.box(0, 7.57, -6.7, 22, 0.18, 0.6, blue)
  k.box(0, 1.05, -6.49, 22, 2.1, 0.19, aqua)
  k.box(0, 1.48, -6.29, 22, 0.23, 0.26, blue)
  k.box(0, 0.13, -6.3, 22, 0.26, 0.23, ink)

  // Double sliding doors and the marked corridor through to emergency care.
  k.box(-6.84, 2.33, -6.13, 6.98, 4.66, 0.44, graphite)
  for (const side of [-1, 1]) {
    const x = -6.84 + side * 1.64
    k.box(x, 2.23, -5.88, 3.21, 4.46, 0.19, blue)
    k.box(x, 2.83, -5.76, 2.72, 2.32, 0.07, aqua)
    k.box(x, 2.46, -5.7, 2.73, 0.25, 0.05, trim)
    k.box(x, 1.12, -5.74, 3.2, 0.32, 0.11, steel)
    k.box(x - side * 1.41, 1.95, -5.61, 0.09, 1.09, 0.16, trim)
    k.box(-6.84 + side * 1.37, 0.018, -3.17, 0.11, 0.03, 4.86, coral)
  }
  for (const z of [-4.7, -3.52, -2.34])
    for (const s of [-1, 1]) k.box(-6.84 + s * 0.36, 0.02, z, 0.93, 0.03, 0.21, coral, -s * 0.54)
  k.box(-6.84, 5.79, -6.13, 7.39, 2.11, 0.69, coral)
  k.box(-9.49, 5.79, -5.73, 1.45, 0.44, 0.09, trim)
  k.box(-9.49, 5.79, -5.73, 0.44, 1.45, 0.09, trim)
  sign(k.node, -5.85, 5.79, -5.76, 5.25, 1.89)('急诊服务区', '', '#ad392c')
  k.box(3.97, 5.32, -6.2, 12.96, 3.98, 0.54, ink)
  k.box(3.97, 3.27, -6.19, 13.08, 0.13, 0.59, gold)
  k.plant(-9.72, -4.4, 1.18)
  k.plant(-2.08, -4.64, 1.29)
  k.plant(9.86, 1.37, 1.01)

  for (const x of [4.12, 5.58, 7.04, 8.5]) {
    k.base.add(x, 0.025, 4.62, 2.71, 2.57)
    k.box(x, 0.31, 4.61, 0.27, 0.62, 0.27, steel)
    k.box(x, 0.08, 4.61, 0.36, 0.15, 1.04, ink)
    k.box(x, 0.64, 4.62, 1.29, 0.21, 0.99, blue)
    k.box(x, 1.17, 5.08, 1.29, 1.12, 0.18, blue, 0, 0.15)
    k.box(x, 1.24, 5.17, 1.18, 0.15, 0.05, aqua, 0, 0.15)
  }
}

function family(k: Part) {
  const chair = new Part(k.node, 'wheelchair')
  chair.box(0, 0.43, 0, 0.82, 0.13, 0.79, blue)
  chair.box(0, 0.84, -0.35, 0.83, 0.91, 0.13, blue)
  for (const s of [-1, 1]) {
    const x = s * 0.49
    chair.shape(chair.rod, x, 0.44, -0.06, 0.44, 0.12, 0.44, graphite, 0, 0, Math.PI / 2)
    chair.shape(chair.rod, x + s * 0.07, 0.44, -0.06, 0.34, 0.05, 0.34, steel, 0, 0, Math.PI / 2)
    chair.shape(chair.rod, x + s * 0.11, 0.44, -0.06, 0.09, 0.06, 0.09, blue, 0, 0, Math.PI / 2)
    chair.shape(chair.rod, x, 0.14, 0.53, 0.14, 0.11, 0.14, graphite, 0, 0, Math.PI / 2)
    chair.beam([x, 0.17, 0.54], [x, 1.31, -0.41], 0.046, steel)
    chair.box(x, 0.82, 0.06, 0.11, 0.09, 0.76, graphite)
    chair.box(x, 1.29, -0.56, 0.1, 0.1, 0.4, graphite)
  }
  const father = chair.person(0, 0, 0, 0x7db7d2, 3, true, true)!
  const glasses=new Part(father,'reading-glasses')
  for(const side of [-1,1]){
    const x=side*.105
    for(const y of [.201,.309])glasses.box(x,y,.255,.17,.013,.022,graphite)
    for(const edge of [-1,1])glasses.box(x+.08*edge,.255,.255,.012,.11,.02,graphite)
    glasses.beam([side*.19,.28,.25],[side*.255,.27,-.02],.01,graphite)
  }
  glasses.box(0,.27,.255,.052,.014,.022,graphite)
  glasses.box(0,.15,.228,.084,.017,.026,0x975c45)
  glasses.build()
  chair.build().position.set(-7.13, 0, 2.27)
  chair.node.scale.setScalar(1.39)
  chair.node.rotation.y = 0.82

  const visitor = new Part(k.node, 'family')
  const head = visitor.person(0,0,0,coral,1,false,true,true)!
  const left=visitor.node.getObjectByName('leftArm')!
  const right=visitor.node.getObjectByName('rightArm')!
  const face=new Part(head,'expression')
  for(const side of [-1,1]){
    face.box(side*.104,.322,.236,.08,.014,.024,0x633727,0,0,side*.07)
    face.box(side*.243,.17,.045,.04,.062,.04,gold)
  }
  face.box(0,.152,.228,.078,.017,.024,0x8e4232)
  face.build()
  const collar=new Part(visitor.node,'collar')
  for(const side of [-1,1]){
    collar.box(side*.095,1.37,.176,.19,.085,.04,0xffe4be,0,0,side*.43)
  }
  collar.box(0,1.15,.162,.043,.32,.018,0xbc3829)
  collar.build()
  const body = visitor.build()
  body.scale.setScalar(1.35)
  body.position.set(-4.65, 0, 1.62)
  const hold=group(body,'hands')
  const phone = new Part(hold, 'family-phone')
  phone.box(0.23, 1.11, 0.3, 0.37, 0.54, 0.11, graphite, 0, -0.33)
  phone.box(0.23, 1.13, 0.36, 0.29, 0.41, 0.02, 0x89cfe1, 0, -0.33)
  phone.box(0.23, 1.19, 0.35, 0.22, 0.085, 0.02, blue, 0, -0.33)
  const handset = phone.build()
  const slip = new Part(hold, 'issued-receipt')
  slip.box(0, 1.11, 0.38, 0.67, 0.78, 0.045, trim, 0, -0.16)
  slip.box(0, 1.39, 0.37, 0.61, 0.12, 0.024, jade, 0, -0.16)
  for (let i = 0; i < 3; i++) slip.box(-0.05, 1.25 - i * 0.1, 0.4 + i * 0.016, 0.4, 0.037, 0.023, steel)
  slip.shape(slip.rod, 0.16, 0.9, 0.45, 0.1, 0.03, 0.1, coral, 0, Math.PI / 2)
  const receipt = slip.build()
  receipt.scale.set(.88,.78,1)
  receipt.position.y=.17
  handset.position.set(-.119,.014,.105)
  let previous=0, turn=0, glance=0, worry=0
  return (t:number, issued:boolean, speaking:boolean, mood?:FamilyMood, still=false) => {
    const dt=Math.max(0,t-previous)
    previous=t
    const blend=still?1:1-Math.exp(-dt*5)
    turn+=((mood==='relief'?1:0)-turn)*blend
    glance+=((mood==='check'?1:0)-glance)*blend
    worry+=((mood==='concern'?1:0)-worry)*blend
    const privateTalk=speaking&&(mood==='father'||mood==='fatherAnswered')
    body.visible=!privateTalk
    const breath=still?0:Math.sin(t*2.3)
    const lift=.025*breath+.07*glance+.055*worry-.09*turn
    head.rotation.x=speaking?.03*breath+.22*glance+.13*turn-.1*worry:.13+.06*breath
    head.rotation.y=speaking?-.08-.81*turn+.1*worry:-.06
    head.rotation.z=-.095*worry-.05*glance
    father.rotation.y=privateTalk?-.29+.035*breath:speaking?-.17+.24*turn:.12
    father.rotation.x=privateTalk?(mood==='father' ? -.07 : .075)+.04*breath:speaking?.07+.21*glance-.18*turn+.022*breath:.15
    body.rotation.y=speaking?.22-.57*turn:(issued?.24:.95)+.05*breath
    right.rotation.x=-.79-lift
    left.rotation.x=issued?right.rotation.x:-.13
    right.rotation.z=issued?-.03:-.07
    left.rotation.z=issued?.03:0
    hold.position.set(0,.39*lift,-.025+.23*lift)
    handset.visible = !issued
    receipt.visible = issued
  }
}

function kiosk(k: Part) {
  const x = 0.54
  k.base.add(x, 0.022, 2.16, 6.11, 4.69)
  k.box(x, 0.13, 2.16, 2.92, 0.25, 1.93, ink)
  k.box(x, 1.93, 2.06, 2.56, 3.45, 1.42, trim)
  k.box(x, 3.69, 2.06, 2.71, 0.23, 1.5, blue)
  k.box(x, 2.61, 2.7, 2.32, 1.62, 0.49, graphite, 0, -0.2)
  k.box(x, 1.54, 2.84, 2.68, 0.19, 0.68, blue)
  k.box(x, 1.66, 2.94, 0.94, 0.08, 0.34, graphite)
  k.box(x, 0.99, 2.82, 1.36, 0.19, 0.17, graphite)
  return sign(k.node, x, 2.68, 2.96, 2.13, 1.41, 0.2)
}

function counter(k: Part) {
  k.base.add(6.57, 0.021, -1.21, 9, 5.6)
  k.box(6.57, 0.76, -0.94, 5.53, 1.52, 1.61, blue)
  k.box(6.57, 0.21, -0.94, 5.59, 0.33, 1.64, ink)
  k.box(6.57, 1.51, -0.94, 5.74, 0.21, 1.79, trim)
  k.box(6.57, 1.33, -0.94, 5.58, 0.08, 1.66, aqua)
  sign(k.node, 6.57, 0.86, -0.12, 4.33, 0.79)('医保备案处置台', '', '#155f74')
  const staff = new Part(k.node, 'clinic-staff')
  staff.person(0, 0, 0, 0x38aaae, 2)
  staff.box(0, 2.01, -0.02, 0.57, 0.18, 0.5, trim)
  staff.box(0, 2.04, 0.24, 0.55, 0.048, 0.035, blue)
  staff.build().position.set(6.13, 0, -2.37)
  staff.node.scale.setScalar(1.41)
  k.box(7.97, 1.89, -1.16, 0.17, 0.55, 0.13, graphite)
  k.box(7.97, 2.35, -1.16, 1.51, 1.01, 0.15, graphite, 0, -0.22)
  k.box(7.97, 2.35, -1.07, 1.28, 0.77, 0.06, aqua, 0, -0.22)
  k.box(7.97, 1.67, -0.47, 1.43, 0.1, 0.42, steel)
  const file = new Part(k.node, 'relief-file')
  file.box(4.91, 2.16, -0.81, 1.58, 1.04, 0.32, gold)
  file.box(4.56, 2.75, -0.81, 0.88, 0.16, 0.31, gold)
  file.box(4.91, 2.25, -0.62, 1.41, 0.88, 0.13, trim)
  file.box(4.91, 2.01, -0.42, 1.58, 0.78, 0.14, gold, 0, -0.25)
  sign(file.node, 4.91, 2.06, -0.33, 1.12, 0.53, 0.25)('复核', '', '#fff4cf', '#753522')
  return file.build()
}

export function buildClinic(parent: Group) {
  const node = group(parent, 'clinic')
  const k = new Part(node, 'emergency-department')
  department(k)
  const stand=new Part(k.node,'policy-stand')
  readingStand(stand, -4.51, 5.42, '医保政策')
  stand.build()
  const visitor = family(k)
  const screen = kiosk(k)
  const file = counter(k)
  const board = sign(node, 3.97, 5.94, -5.9, 12.52, 2.34)
  const clock = sign(node, 3.97, 4.07, -5.9, 12.52, 1.21)
  k.build()
  const targets: Target[] = [
    { id: 'family', center: [-4.65, 1.41, 1.62], size: [2.04, 2.82, 2.04], face: [-4.65, 2.28, 1.62] },
    { id: 'terminal', center: [0.54, 1.92, 2.16], size: [3.05, 3.84, 2.08] },
    { id: 'desk', face:[6.13,2.37,-2.37], center: [6.57, 1.5, -1.36], size: [5.64, 3, 3.22] },
    { id: 'leaflet', center: [-4.51, 1.01, 5.42], size: [2.78, 2.02, 1.8] },
  ]
  return {
    node, targets,
    update(t: number, state: HallState) {
      const { outcome, service, issued, deadline } = state
      stand.node.visible=!(state.walking&&state.active==='family')
      visitor(t,issued,state.active==='family',state.familyMood,state.still)
      file.visible = outcome === 'relief'
      const color = issued ? '#086354' : file.visible ? '#9c4229' : '#174656'
      const record = issued ? '已发号' : '受理簿'
      board('急诊备案', outcomes[outcome], color)
      screen(record, outcomes[outcome], color)
      clock(deadline ? '18:00  发号截止' : `${state.time ?? '17:50'}  ·  ${channels[service]}`,
        '', deadline || service === 'offline' ? '#9c4229' : '#096252', '#fff1b9')
    },
  }
}
