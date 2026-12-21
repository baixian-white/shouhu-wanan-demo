import * as T from 'three'
import { floor, gold, graphite, group, ink, jade, Part, readingStand, sign, steel, trim, wood } from './hallKit.ts'
import { buildSystem } from './hallSystem.ts'
import { buildMeeting } from './meeting.ts'
import { buildLab } from './lab.ts'
import { buildClinic } from './clinic.ts'
import { buildReview } from './review.ts'
import type { HallState, Room, Target } from './scene.ts'
export type { HallState } from './scene.ts'

const builders = { meeting: buildMeeting, lab: buildLab, clinic: buildClinic, review: buildReview }
type Interior = { node: T.Group; targets: Target[]; update(t: number, state: HallState): void }
const lobbyTargets: Target[] = [
  { id: 'citizen', center: [2.34, 1.26, 3.05], size: [1.7, 2.55, 1.6], face: [2.34, 2.02, 3.05] },
  { id: 'staff', center: [-7.72, 1.5, -2.91], size: [2.77, 1.94, 2.49], face: [-7.46, 1.69, -4.12] },
  { id: 'kiosk', center: [5.23, 1.56, -0.3], size: [2.1, 3.12, 2.06] },
  { id: 'clock', center: [-1.36, 1.65, 4.23], size: [2.34, 3.26, 1.26] },
  { id: 'reserve', center: [1, 2.55, -2.9], size: [3.5, 2.4, .65] },
  { id: 'warrant', center: [8.84, 1.06, 5.72], size: [2.73, 2.12, 1.83] },
]
const systemTargets: Target[] = (['browser', 'application', 'storage'] as const).map((id, i) => ({
  id, center: [(i - 1) * 7.12, 2.3, -1.68], size: [6.2, 4.6, 6.15],
}))

const receiptStatus = {
  retained: '已保留备案顺序',
  relief: '转线下应急复核',
  review: '尚未发号',
  pending: '已提交、待核验',
}

const channels = {
  normal: { query: true, intake: true, emergency: false, label: '线上服务' },
  offline: { query: false, intake: false, emergency: false, label: '线上暂停' },
  limited: { query: false, intake: true, emergency: false, label: '独立受理' },
  emergency: { query: false, intake: false, emergency: true, label: '应急受理' },
}
export type Channels = (typeof channels)[HallState['service']]

export function lobbyShell(k: Part) {
  floor(k)
  k.box(0, 3.75, -6.76, 22, 7.5, 0.42, trim)
  k.box(0, 7.59, -6.67, 22, 0.18, 0.65, ink)
  k.box(0, 0.21, -6.46, 22, 0.42, 0.18, steel)
  for (let i = 0; i < 71; i++) k.box(-10.53 + i * 0.302, 3.9, -6.47, 0.14, 7.16, 0.16, wood)
  k.box(-3.16, 6.11, -6.22, 13.48, 1.9, 0.42, ink)
  k.box(-3.16, 5.17, -6.2, 13.52, 0.09, 0.52, gold)
  sign(k.node, -3.16, 6.12, -5.98, 12.99, 1.69)('皖安市政务服务中心')

  // Double-height glazed side wall, with a deep sill and brise-soleil.
  k.box(-10.8, 0.51, 0.14, 0.4, 1.02, 13.72, trim)
  for (let i = 0; i < 6; i++) {
    const z = -5.43 + i * 2.22
    k.box(-10.89,3.92,z,.15,5.84,2.21,i%2 ? 0xffdfb1 : 0xf5dabb)
    k.box(-10.81,5.85,z,.032,2.1,2.21,0xb0d6df)
    k.box(-10.7, 3.96, z - 1.1, 0.34, 6.1, 0.095, ink)
    k.box(-10.73, 4.54, z, 0.12, 4.51, 0.18, 0xe2f6ea, 0, 0.35)
  }
  for (const y of [1.1, 4.69, 6.86]) k.box(-10.65, y, 0.14, 0.39, 0.16, 13.65, ink)
  k.box(-10.71, 7.2, 0.14, 0.54, 0.58, 13.65, trim)
  k.box(-10.67, 7.54, 0.14, 0.6, 0.15, 13.65, ink)
  k.box(-10.72, 3.42, 6.79, 0.5, 6.84, 0.36, trim)
  // A warm skyline behind the west windows.
  for (let i=0;i<24;i++) {
    const z=-6.22+i*.555, h=1.08+((i*7)%11)*.19
    k.box(-10.79,1+h/2,z,.044,h,.53,i%3===0 ? 0x7598a6 : 0x89a8b0)
    for (let y=1.34;y<h+.9;y+=.42) k.box(-10.76,y,z,.035,.11,.29,i%3 ? 0xffde9f : 0xb6ced3)
  }
  k.plant(-9.46, -1.36, 1.15)
  k.plant(-9.41, 5.6, 1.25)
  k.plant(9.48, -4.43, 1.52)
  k.plant(3.84, -3.24, 0.96)
}

export function counters(k: Part, open: Part, closed: Part, reserve: Part) {
  const bays = [-7, -3, 1]
  const titles = ['综合受理', '医保核验', '应急受理']
  k.box(-3, 0.58, -2.92, 12.18, 1.14, 1.07, trim)
  k.box(-3, 0.14, -2.92, 12.19, 0.28, 1.09, ink)
  k.box(-3, 0.89, -2.92, 12.19, 0.085, 1.09, gold)
  k.box(-3, 1.22, -2.92, 12.32, 0.19, 1.25, wood)
  k.box(-3, 1.31, -2.92, 12.39, 0.095, 1.31, trim)
  k.box(-3, 4.01, -3.56, 12.4, 0.16, 1.47, wood)
  k.box(-3, 4.63, -3.56, 12.36, 1.12, 1.38, trim)
  k.box(-3, 5.26, -3.56, 12.53, 0.16, 1.53, jade)
  for (const x of [-9, -5, -1, 3]) {
    k.box(x, 2.62, -3.06, 0.15, 2.63, 0.41, steel)
    k.box(x, 3.54, -4.62, 0.14, 0.19, 3.66, wood)
    k.box(x, 1.94, -3.85, 0.13, 1.18, 2.15, 0x8ab6ab)
  }
  for (const [i, x] of bays.entries()) {
    sign(k.node, x, 4.63, -2.843, 3.8, 0.93)(`0${i + 1} ${titles[i]}`)
    k.base.add(x, 0.02, -2.9, 7, 3.42)
    k.box(x, 1.48, -2.45, 0.52, 0.23, 0.14, jade)
    k.box(x - 0.83, 1.376, -2.76, 0.48, 0.024, 0.54, trim, -0.14)
    k.box(x - 0.83, 1.4, -2.88, 0.34, 0.02, 0.048, wood, -0.14)
    k.box(x + 1.32, 1.57, -2.61, 0.32, 0.41, 0.3, jade)
    for (let j = 0; j < 4; j++)
      k.box(x + 1.235 + j * 0.062, 1.806, -2.62, 0.038, 0.26, 0.039, j % 2 ? graphite : gold, 0, 0, 0.3 - j * 0.2)
    if (i===2) {
      reserve.box(x,2.62,-3.07,3.88,2.46,.12,steel)
      for(let j=0;j<13;j++) reserve.box(x,1.5+j*.184,-2.98,3.86,.025,.06,graphite)
    }
    open.person(x - 0.46, -4.12, 0, 0x87bccb, i + 1, false, i===0)
    open.box(x+.44,1.38,-2.91,.84,.06,.32,graphite)
    for(let j=0;j<3;j++) open.box(x+.44,1.42,-3.02+j*.105,.73,.018,.042,steel)
    open.box(x-1.42,1.65,-2.92,.55,.55,.24,trim)
    for (let j=0;j<3;j++) open.box(x-1.42,1.86+j*.09,-2.92-j*.04,.42,.41,.044,[jade,gold,steel][j],0,-.16)
    open.box(x + 0.76, 1.57, -3.23, 0.1, 0.4, 0.09, graphite)
    open.box(x + 0.76, 1.91, -3.23, 0.94, 0.59, 0.105, graphite, 0, -0.12)
    open.box(x + 0.76, 1.91, -3.167, 0.31, 0.05, 0.025, steel, 0, -0.12)
    open.box(x, 3.92, -3.06, 3.43, 0.064, 0.14, 0xffeaac)
    for (let j = 0; j < 14; j++) {
      closed.box(x, 1.452 + j * 0.183, -3.063, 3.89, 0.179, 0.095, j % 2 ? 0x92a9a6 : 0x9cb5ae)
    }
    closed.box(x, 1.434, -3.04, 3.92, 0.12, 0.185, graphite)
    sign(closed.node, x, 2.69, -2.99, 2.72, 0.83)('窗口关闭', '', '#9c3f2f')
    for (const dx of [-0.98, 0.98]) {
      for (const z of [-0.73, 1.57]) {
        k.shape(k.rod, x + dx, 0.05, z, 0.244, 0.09, 0.244, graphite)
        k.shape(k.rod, x + dx, 0.56, z, 0.054, 1.08, 0.054, steel)
        k.shape(k.round, x + dx, 1.09, z, 0.088, 0.088, 0.088, gold)
      }
      k.box(x + dx, 0.93, 0.42, 0.055, 0.146, 2.32, jade)
    }
    k.box(x, 0.024, 0.57, 1.61, 0.02, 0.112, 0xd8a94c)
    if (i!==2) open.person(x, -1.41, Math.PI, [0xc6553e, 0x385787, 0x438165][i], i)
  }
  open.person(-7, 0.03, Math.PI + 0.14, 0x4d718c, 3)
  open.person(-3, 0.42, Math.PI - 0.1, 0xf3a43d, 1)
  const reserveSign = sign(reserve.node,1,2.63,-2.9,2.96,.9)
  reserveSign('暂未启用','','#485d61')
  return reserveSign
}

export function seats(k: Part) {
  for (const z of [3.66, 5.43]) {
    k.box(-5.6, 0.52, z, 5.93, 0.125, 0.34, steel)
    for (const x of [-8.02, -3.18]) {
      k.box(x, 0.24, z, 0.17, 0.46, 0.27, steel)
      k.box(x, 0.064, z, 0.22, 0.12, 0.88, graphite)
    }
    for (let i = 0; i < 5; i++) {
      const x = -8 + i * 1.2,
        c = i === 4 ? 0xd99b53 : 0x42958d
      k.box(x, 0.674, z, 1.066, 0.182, 0.86, c)
      k.box(x, 1.092, z + 0.414, 1.064, 0.849, 0.162, c, 0, 0.164)
      k.box(x, 1.122, z + 0.497, 0.112, 0.522, 0.051, steel, 0, 0.164)
      k.box(x + 0.556, 0.783, z, 0.074, 0.39, 0.135, steel)
      k.box(x + 0.556, 0.987, z, 0.097, 0.087, 0.6, graphite)
      k.base.add(x, 0.021, z, 2.52, 2)
    }
  }
}

export function kiosk(k: Part, x: number) {
  k.base.add(x, 0.022, -0.43, 4.1, 3.3)
  k.box(x, 0.12, -0.48, 1.94, 0.227, 1.37, ink)
  k.box(x, 1.38, -0.5, 1.74, 2.57, 0.916, trim)
  k.box(x, 1.32, -0.977, 1.72, 2.33, 0.16, jade)
  k.box(x, 1.24, 0.012, 1.724, 0.152, 0.31, jade)
  k.box(x, 0.89, -0.022, 0.76, 0.125, 0.07, graphite)
  k.box(x, 2.023, -0.08, 1.582, 1.27, 0.34, graphite, 0, -0.16)
  k.box(x, 2.79, -0.48, 1.785, 0.26, 0.98, jade)
}

export function createHall() {
  const root = new T.Group()
  const lobby = group(root, 'lobby')
  const k = new Part(lobby, 'service-hall')
  const manual = new Part(lobby, 'manual-queue')
  const shutters = new Part(lobby, 'shutters')
  lobbyShell(k)
  const reserve = new Part(lobby,'reserve-shutter')
  const reserveSign = counters(k, manual, shutters, reserve)
  reserve.build()
  const clerkGaze = manual.node.getObjectByName('neck')!
  seats(k)
  readingStand(k, 8.84, 5.72, '核查授权书')
  manual.person(-6.8, 3.54, Math.PI, 0x486f78, 3, true)
  manual.person(-4.4, 5.31, Math.PI, 0xd38943, 1, true)
  const overflow = new Part(lobby, 'waiting')
  overflow.person(-8, 5.31, Math.PI, 0x9c4530, 1, true)
  overflow.person(-5.6, 3.54, Math.PI, 0xe3953a, 0, true)
  overflow.person(-3.2, 3.54, Math.PI, 0x5075a8, 2, true)
  k.box(7.22, 4.59, -6.26, 6.71, 4.88, 0.397, ink)
  k.box(7.22, 2.104, -6.25, 6.87, 0.128, 0.5, gold)
  const header = sign(lobby, 7.22, 6.19, -5.98, 6.33, 1.21)
  const queue = sign(lobby, 7.22, 4, -5.98, 6.33, 2.89)
  kiosk(k, 5.23)
  kiosk(k, 8.36)
  const visitor = new Part(lobby, 'M01')
  const gaze = visitor.person(0, 0, 0, 0xf6a53d, 2, false, true)!
  visitor.box(-0.34, 1.19, 0.31, 0.29, 0.49, 0.07, graphite, 0, -0.46)
  visitor.box(-0.34, 1.2, 0.35, 0.232, 0.397, 0.018, 0xb7f4f2, 0, -0.46)
  visitor.box(-0.31, 1.19, 0.37, 0.15, 0.06, 0.018, 0xf16c3e, 0, -0.46)
  visitor.box(0, 1.09, -0.21, 0.47, 0.59, 0.21, 0x28546d)
  visitor.node.scale.setScalar(1.2)
  const clockStand = new Part(lobby, 'clock-stand')
  clockStand.base.add(-1.36, 0.021, 4.23, 4.5, 2.3)
  clockStand.box(-1.36, 0.11, 4.23, 1.83, 0.21, 1.12, ink)
  clockStand.box(-1.36, 1.25, 4.23, 1.5, 2.33, 0.89, trim)
  clockStand.box(-1.36, 1.23, 4.68, 1.49, 0.155, 0.07, jade)
  clockStand.box(-1.36, 1.6, 4.69, 0.85, 0.16, 0.07, graphite)
  clockStand.box(-1.36, 2.55, 4.23, 2.16, 1.23, 0.97, ink)
  const clock = sign(clockStand.node, -1.36, 2.55, 4.73, 2.02, 1.12)
  clockStand.build()
  const lookup = sign(lobby, 5.23, 2.04, 0.109, 1.42, 1.1, 0.16)
  const intake = sign(lobby, 8.36, 2.04, 0.109, 1.42, 1.1, 0.16)
  const online = new Part(lobby, 'lookup-queue')
  online.person(5.16, 0.89, Math.PI + 0.11, 0x507887, 2)
  const applicants = new Part(lobby, 'submission-queue')
  applicants.person(8.34, 0.972, Math.PI - 0.02, 0x347976, 0)
  applicants.person(8.23, 2.51, Math.PI + 0.13, 0xcb764b, 1)
  const applicant = new Part(lobby, 'M04')
  applicant.person(0, 0, 0, 0xd94931, 1)
  const receipt = new Part(applicant.node, 'issued-receipt')
  receipt.box(0, 1.11, 0.375, 0.625, 0.691, 0.042, trim)
  receipt.box(0, 1.37, 0.399, 0.552, 0.111, 0.013, jade)
  for (let j = 0; j < 3; j++) receipt.box(-0.06, 1.224 - j * 0.087, 0.4, 0.39, 0.031, 0.013, steel)
  receipt.shape(receipt.rod, 0.16, 0.93, 0.401, 0.081, 0.016, 0.081, 0xe14f38, 0, Math.PI / 2)
  const title = sign(lobby, 1.1, 0.03, 5.422, 4.78, 1.18, Math.PI / 2)
  for (const p of [k, manual, shutters, overflow, online, applicants, applicant, receipt, visitor]) p.build()
  const system = buildSystem(root)
  const interiors = new Map<Room, Interior>()
  let active: Interior | undefined

  function targets(view: Room): Target[] {
    if (view === 'lobby') return lobbyTargets
    if (view === 'system') return systemTargets
    return interiors.get(view)?.targets ?? []
  }

  function update(t: number, state: HallState) {
    const { service, closed, issued } = state
    const channel = service === 'normal'
      ? { ...channels.normal, query: false, intake: false, label: '查询暂停' }
      : channels[service]
    const path = state.plan && !state.decided && !closed
      ? { ...channel, label: `推演 · ${channel.label}` }
      : channel
    const status = receiptStatus[state.outcome]
    lobby.visible = state.view === 'lobby'
    system.node.visible = state.view === 'system'
    if (active && active !== interiors.get(state.view)) {
      active.node.visible = false
      active = undefined
    }
    if (state.view === 'system') {
      system.update(t, path, state, status)
      return
    }
    if (state.view !== 'lobby') {
      // Build a room only on first entry. Reuse its textures and instances on replay.
      if (!active) {
        active = interiors.get(state.view) ?? builders[state.view](root)
        interiors.set(state.view, active)
        active.node.visible = true
      }
      active.update(t, state)
      return
    }
    visitor.node.visible = !closed
    visitor.node.position.set(2.34, 0, 3.05)
    visitor.node.rotation.y = 0.18 + 0.055 * Math.sin(t * 1.3)
    const checking = state.active==='citizen' ? 0 : (1+Math.sin(t*1.12))*.5
    gaze.rotation.set(.04+.36*checking,-.07-.29*checking,.025*Math.sin(t*1.4))
    clockStand.node.visible=!state.walking
    clock(state.time ?? '17:30',
      state.deadline ? '已截止' : '18:00 截止', '#173d40', '#ffe095')
    const receiving = path.intake || path.emergency
    manual.node.visible = !closed
    clerkGaze.rotation.set(state.active==='staff' ? .08*Math.sin(t*3.8) : .27, state.active==='staff' ? .24 : .68,.01)
    shutters.node.visible = closed
    reserve.node.visible = !closed && !path.emergency
    const stage = state.reserveCheck ?? 0
    if (stage >= 3) reserveSign('急件一席','待申请','#146756')
    else if (stage === 2) reserveSign('台账已核对','名额待确认','#83531a')
    else if (stage === 1) reserveSign('应急预案','待核对台账','#83531a')
    else if(state.walking)reserveSign('暂未启用','停机交接簿','#485d61')
    else reserveSign('暂未启用','','#485d61')
    overflow.node.visible = !path.query && !(state.walking && (state.deadline || state.talkingToWu))
    online.node.visible = path.query
    applicants.node.visible = receiving
    // The applicant moves to the active channel, or waits if every channel is down.
    applicant.node.visible = closed && !(state.walking && state.deadline)
    if (issued) applicant.node.position.set(5.49, 0, 4.67)
    else applicant.node.position.set(receiving ? 8.27 : 2.46, 0, receiving ? 4.18 : 2.39)
    applicant.node.rotation.y = issued ? 0.34 : Math.PI
    receipt.node.visible = closed && issued
    const dark = '#13454a',
      stop = '#9c3f2f'
    header(state.deadline ? '18:00 发号截止' : '医保线上办理', '', state.deadline ? stop : '#0b725f')
    if (service === 'normal' && state.active === 'kiosk') lookup('本人记录', state.confirmed ? '多出一条' : '另一条待核', stop, '#fff2cf')
    else lookup('查询', path.query ? '在线' : '暂停', path.query ? dark : stop)
    intake(path.emergency ? '应急' : '受理', receiving ? '开启' : '暂停', receiving ? dark : stop)
    if(state.walking && state.deadline)queue('今日发号结束','值班服务继续',dark,'#ffdb84')
    else queue(closed ? '急诊备案' : path.label, closed ? status : `待办 ${state.queue} 件`, dark, '#ffdb84')
    title('民生服务区', '', '#126c60')
  }
  update(0, { view: 'lobby', service: 'normal', closed: false, issued: false, outcome: 'pending', deadline: false, queue: 2 })
  return { root, update, targets }
}
