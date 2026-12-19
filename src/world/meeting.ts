import { CylinderGeometry, type Group } from 'three'
import type { Plan } from '../lesson/index.ts'
import { verification } from '../lesson/story.ts'
import { floor, gold, graphite, group, ink, jade, Part, readingStand, sign, steel, trim, wood } from './hallKit.ts'
import type { HallState, Target } from './scene.ts'

const speakers = [
  { id: 'security', name: '安全工程师', x: -7.56, coat: 0x315779 },
  { id: 'business', name: '医保负责人', x: -2.09, coat: 0xb1533e },
  { id: 'engineer', name: '技术负责人', x: 2.09, coat: 0x168373 },
  { id: 'clerk', name: '窗口代表', x: 7.56, coat: 0x537faa },
] as const

function conference(k: Part) {
  floor(k,0xc3b59f,0xc8bba7,0xb1a08b)
  // Inlaid carpet, edge lighting and skyline inside each recessed window.
  k.box(0,.014,.12,19.73,.025,10.85,0x426067)
  for (const side of [-1,1]) {
    k.box(side*9.63,.032,.12,.05,.012,10.45,gold)
    k.box(0,.032,.12+side*5.21,19.28,.012,.05,gold)
  }
  k.box(0, 3.76, -6.8, 22, 7.52, 0.4, trim)
  k.box(0, 7.6, -6.7, 22, 0.2, 0.6, ink)
  for (const side of [-1, 1]) {
    const x = side * 8.93
    k.box(x, 4.14, -6.49, 3.74, 5.86, 0.22, 0xffdeac)
    k.box(x,6.24,-6.36,3.72,1.56,.08,0xb9dbe1)
    for (let j = 0; j < 5; j++) {
      const h = [1.5, 2.9, 1.8, 2.2, 1.1][j]
      k.box(x + (j - 2) * 0.73, 1.21 + h / 2, -6.34, 0.71, h, 0.1, j%2 ? 0x688599 : 0x849da6)
      for (let y=1.53;y<1.12+h;y+=.39)
        k.box(x+(j-2)*.73,y,-6.26,.5,.095,.045,j%2 ? 0xffdd8f : 0xd2e5e3)
    }
    for (const dx of [-1.82, 0, 1.82]) k.box(x + dx, 4.15, -6.28, 0.1, 5.94, 0.23, ink)
    for (const y of [1.19, 5.37, 7.07]) k.box(x, y, -6.29, 3.78, 0.12, 0.27, ink)
    k.box(x, 1.12, -6.16, 3.95, 0.17, 0.65, wood)
    k.plant(side * 9.72, -4.74, 1.39)
    k.plant(side * 9.49, 4.81, 1.04)
  }
  for (let j = 0; j < 43; j++) k.box((j - 21) * 0.32, 3.7, -6.43, 0.22, 7.4, 0.23, wood)
  k.box(0, 5.56, -6.2, 13.05, 3.68, 0.38, ink)
  for (const x of [-5.14,0,5.14]) {
    k.box(x,7.68,-6.07,3.51,.22,1.31,graphite)
    k.box(x,7.54,-5.92,3.32,.079,1.12,0xffedba)
  }
  // A laptop at each end of the table and briefing folders in reach of the speakers.
  for (const side of [-1,1]) {
    const x = side*5.05
    k.box(x,2.03,-1.59,1.72,.1,.92,steel)
    k.box(x,2.59,-1.27,1.73,1.09,.09,graphite,0,-.22)
    k.box(x,2.57,-1.21,.36,.19,.04,trim,0,-.22)
    k.box(x+side*1.33,2.24,-1.56,.38,.49,.38,trim)
    k.shape(k.rod,x+side*1.33,2.49,-1.56,.15,.035,.15,0x69422b)
    k.box(side*.51,2.012,-1.63,.85,.052,.67,jade,side*.15)
    k.box(side*.51,2.056,-1.63,.77,.04,.57,trim,side*.15)
  }
  k.box(0, 5.27, -6.17, 13.16, 0.1, 0.48, gold)

  k.base.add(0, 0.021, 0.88, 26, 11)
  for (const x of [-7.28, 0, 7.28]) {
    k.box(x, 0.6, 0.8, 2.14, 1.2, 4.41, ink)
    k.box(x, 0.17, 0.8, 2.21, 0.14, 4.49, steel)
  }
  const ends = new CylinderGeometry(1, 1, 1, 32)
  for (const [y, h, depth, color] of [[1.14, 0.24, 5.48, wood], [1.3, 0.1, 5.57, trim], [1.38, 0.06, 5.28, 0x285551]]) {
    k.box(0, y, 0.81, 16.68, h, depth, color)
    for (const side of [-1, 1]) k.shape(ends, 8.34 * side, y, 0.81, 1.31, h - 0.002, depth / 2, color)
  }
  k.box(0, 0.28, -3.26, 17.94, 0.56, 2.72, 0x8ab6ab)
  k.box(0, 1.62, -1.58, 17.88, 0.56, 0.96, wood)
  k.box(0, 1.94, -1.58, 17.98, 0.08, 1.04, trim)
}

function speaker(k: Part, { x, coat, id, name }: (typeof speakers)[number], i: number) {
  const person = new Part(k.node, id)
  k.box(x, 1.25, -3.43, 1.55, 0.32, 1.31, graphite)
  k.box(x, 2.09, -4.01, 1.61, 1.86, 0.35, 0x39596a, 0, -0.13)
  k.box(x, 0.91, -3.43, 0.26, 0.7, 0.26, steel)
  const gaze = person.person(0,0,0,coat,i,true,true)!
  const body = person.build()
  body.position.set(x, 0.96, -3.07)
  body.scale.setScalar(1.49)
  const base = x - Math.sign(x) * 1.42
  const tip = x - Math.sign(x) * 1.04
  k.box(base, 2.03, -1.58, 0.5, 0.1, 0.45, graphite)
  k.beam([base, 2.06, -1.58], [tip, 2.6, -2.02], 0.041, ink)
  k.shape(k.round, tip, 2.6, -2.02, 0.11, 0.11, 0.15, graphite)
  k.box(x, 2.35, -1.69, 2.42, 0.78, 0.14, wood, 0, -0.53)
  sign(k.node, x, 2.39, -1.61, 2.36, 0.72, 0.53)(name, '', '#fcf4df', '#163e3d')
  const mic = new Part(k.node, `${id}-speaking`)
  mic.shape(mic.round, tip, 2.62, -1.96, 0.13, 0.118, 0.15, gold)
  mic.box(x, 2.08, -1.22, 2.33, 0.066, 0.14, gold)
  mic.build()
  return (t:number, active:boolean, speakingX:number|undefined) => {
    mic.node.visible = active
    const listening = speakingX!==undefined && !active
    gaze.rotation.y = listening ? Math.sign(speakingX-x)*.56 : .095*Math.sin(t*1.4+i)
    gaze.rotation.x = active ? .11*Math.sin(t*4.2) : listening ? -.03 : .14 + .06*Math.sin(t*1.14+i)
    body.rotation.y = -x * 0.05 + (active ? 0.17 : 0.055) * Math.sin(t * 1.52 + i * 2)
    body.rotation.x = active ? 0.047 * Math.sin(t * 3.1) : 0
  }
}

function route(k: Part, x: number, id: Plan) {
  const a = id === 'query'
  const color = a ? 0x2983ae : 0xeb9d38
  const badge = a ? 'A' : 'B'
  const platform = new Part(k.node, `${id}-selected`)
  platform.box(x, 1.48, 1.32, 7.12, 0.12, 3.83, gold)
  const selection = platform.build()
  k.box(x, 1.57, 1.32, 6.91, 0.15, 3.63, trim)
  k.box(x, 1.7, 0.86, 5.72, 0.1, 0.84, graphite)
  for (let j = 0; j < 7; j++) k.box(x - 1.74 + j * 0.58, 1.77, 0.86, 0.28, 0.04, 0.063, trim)
  k.box(x - 2.51, 2.14, 0.86, 1.1, 0.99, 1.08, steel)
  k.box(x - 2.51, 2.6, 0.86, 1.28, 0.14, 1.22, ink)
  for (const dx of [-0.3, 0, 0.3]) k.box(x - 2.51 + dx, 2.14, 1.42, 0.15, 0.58, 0.06, trim)
  k.box(x + 2.44, 2.24, 0.86, 1.4, 1.18, 1.36, color)
  k.box(x + 2.44, 2.86, 0.86, 1.61, 0.15, 1.52, ink)
  if (a) {
    for (const dx of [-0.42, 0, 0.42]) k.box(x + 2.44 + dx, 2.3, 1.56, 0.24, 0.72, 0.07, trim)
  } else {
    k.box(x + 2.44, 2.25, 1.57, 0.79, 0.24, 0.09, trim)
    k.box(x + 2.44, 2.25, 1.57, 0.24, 0.79, 0.09, trim)
  }

  // The barrier pivots away from the passing records, about its back post.
  k.box(x, 1.98, 0.31, 0.33, 0.67, 0.31, graphite)
  const arm = new Part(k.node, `${id}-barrier`)
  arm.box(0, 0, 0.58, 0.2, 0.19, 1.5, 0xc14a32)
  for (const z of [0.13, 0.59, 1.05]) arm.box(0, 0, z, 0.21, 0.2, 0.23, trim)
  const gate = arm.build()
  gate.position.set(x, 2.23, 0.31)
  const flow = new Part(k.node, `${id}-flow`)
  for (const dx of [-1.26, 0, 1.26]) {
    flow.box(dx, 1.89, 0.86, 0.61, 0.19, 0.49, color)
    flow.box(dx, 2.01, 0.86, 0.4, 0.05, 0.28, trim)
  }
  const records = flow.build()
  k.box(x, 1.98, 2.65, 6.78, 1.15, 0.12, ink, 0, -0.94)
  const label = sign(k.node, x, 2.05, 2.71, 6.68, 1.09, 0.94)
  const title = `${badge}  ${verification[id].title}`
  return (t: number, state: HallState) => {
    const selected = state.plan === id
    const open = selected && !!state.verified && !state.deadline
    selection.visible = selected
    records.visible = open
    records.position.x = x + ((t * 0.84) % 1 - 0.5) * 1.26
    gate.rotation.x = open ? -1.42 : 0
    label(selected && !a && state.verified ? '03  人工接急件' : title, '', selected ? '#086554' : '#435b61')
  }
}

export function buildMeeting(parent: Group) {
  const node = group(parent, 'meeting')
  const k = new Part(node, 'conference-table')
  conference(k)
  readingStand(k, -5.85, 5.21, '会商材料')
  const floorMic = sign(node,0,4.52,-5.98,12.73,1.18)
  const title = sign(node, 0, 6.33, -5.98, 12.73, 1.78)
  const people = speakers.map((s, i) => speaker(k, s, i))
  const query = route(k, -4.61, 'query')
  const all = route(k, 4.61, 'all')
  k.box(0, 0.64, 4.63, 4.86, 1.28, 1.76, ink)
  k.box(0, 1.24, 4.63, 5.07, 0.12, 1.93, wood)
  k.box(0, 1.59, 4.66, 4.72, 1.61, 0.16, graphite, 0, -1.13)
  const check = sign(node, 0, 1.68, 4.71, 4.5, 1.47, 1.13)
  k.build()
  const targets: Target[] = speakers.map(({ id, x }) => ({
    id, center: [x, 2.66, -2.75], size: [2.57, 3.02, 2.83], face: [x, 3.05, -3.07],
  }))
  targets.push(
    { id: 'query', center: [-4.61, 1.84, 1.72], size: [7.1, 2.03, 3.85] },
    { id: 'all', center: [4.61, 1.84, 1.72], size: [7.1, 2.03, 3.85] },
    { id: 'verify', center: [0, 1.1, 4.63], size: [5.1, 2.2, 2.01] },
    { id: 'file', center: [-5.85, 1.02, 5.21], size: [2.79, 2.04, 1.82] },
  )
  return {
    node, targets,
    update(t: number, state: HallState) {
      const voice = speakers.find(({id})=>id===state.active)
      people.forEach((person,i)=>person(t,state.active===speakers[i].id,voice?.x))
      floorMic(voice ? '发言中   /   '+voice.name : '技术核验    ·    医保协调    ·    窗口回告','',voice?'#944124':'#1b414b','#fff1c6')
      query(t, state)
      all(t, state)
      const { plan, verified } = state
      const heading = state.decided ? '研判记录' : '方案推演'
      if (state.deferred) {
        title('暂缓发号  ·  保留提交记录')
        check('登记复核', '窗口回告', '#93502c')
        return
      }
      if (!plan) {
        title(state.independent ? '17:50 交班前定方案' : `${heading}  ·  18:00 发号截止`)
        check('方案待定', '', '#435b61')
        return
      }
      const a = plan === 'query'
      const channel = a ? '独立受理' : '应急受理'
      const status = state.deadline ? '当日发号截止' : verified ? `${channel}开启` : '暂停发号'
      title(`${heading}  ·  ${a ? 'A' : verified ? '03' : 'B'}  ${status}`, '', '#13454a', '#ffdf98')
      check(a ? '隔离核验' : '通道核准', verified ? (a ? '已核验' : '已核准') : '条件未满足',
        verified ? '#086554' : '#9c3f2f')
    },
  }
}
