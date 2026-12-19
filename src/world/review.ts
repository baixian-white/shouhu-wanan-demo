import type { Group } from 'three'
import { events, verification } from '../lesson/story.ts'
import { floor, gold, graphite, group, ink, jade, Part, sign, steel, trim, wood } from './hallKit.ts'
import type { HallState, Target } from './scene.ts'

const verdicts = {
  retained: '已保留备案顺序',
  relief: '转线下应急复核',
  review: '尚未发号',
  pending: '已提交、待核验',
}

function timeline(k: Part) {
  k.box(0, 0.19, 4.54, 19.68, 0.38, 3.41, ink)
  k.box(0, 0.41, 4.54, 19.41, 0.08, 3.23, wood)
  k.box(0, 0.56, 4.5, 18.59, 0.24, 2.98, graphite)
  k.box(0, 0.77, 3.28, 14.1, 0.16, 0.11, gold)
  const labels = events.map((_, i) => {
    const x = (i - 1.5) * 4.7
    k.shape(k.rod, x, 0.83, 3.28, 0.32, 0.28, 0.32, gold)
    k.shape(k.rod, x, 1, 3.28, 0.18, 0.06, 0.18, ink)
    k.box(x, 1.02, 4.97, 4.29, 1.82, 0.15, ink, 0, -1.2)
    return sign(k.node, x, 1.12, 5.01, 4.16, 1.71, 1.2)
  })
  const cursor = new Part(k.node, 'playhead')
  cursor.shape(cursor.rod, 0, 1.08, 3.28, 0.26, 0.13, 0.26, 0xe36136)
  cursor.shape(cursor.rod, 0, 1.16, 3.28, 0.14, 0.07, 0.14, trim)
  const head = cursor.build()
  return (seconds?: number) => {
    const progress = seconds === undefined ? 3 : Math.max(0, Math.min(3, seconds / 2))
    const step = Math.floor(progress)
    head.position.x = (progress - 1.5) * 4.7
    labels.forEach((label, i) => label(events[i].time, events[i].phase, i === step ? '#9b402d' : '#106255'))
    return step
  }
}

function exhibit(k: Part, x: number, side: 'prior' | 'current') {
  const caption = side === 'prior' ? '上轮' : '本轮'
  k.box(x, 5.79, -6.23, 9.69, 3.06, 0.51, ink)
  k.box(x, 4.22, -6.17, 9.78, 0.1, 0.58, gold)
  const outcome = sign(k.node, x, 5.79, -5.94, 9.41, 2.79)
  k.base.add(x, 0.021, -1.41, 13, 10.8)
  k.box(x, 0.18, -1.44, 9.29, 0.34, 7, ink)
  k.box(x, 0.4, -1.44, 9.04, 0.1, 6.82, trim)
  k.box(x, 0.86, 1.45, 8.92, 1.49, 0.14, wood, 0, -0.92)
  const detail = sign(k.node, x, 0.95, 1.52, 8.76, 1.36, 0.92)

  // Keep the display case empty until this round has a real decision.
  const booth = new Part(k.node, `${side}-counter`)
  booth.node.position.set(x, 0.45, -1.77)
  booth.box(0, 0.022, 0, 7.94, 0.04, 4.83, 0xc3dbd4)
  booth.box(1.63, 0.6, -1.04, 3.4, 1.18, 1.26, wood)
  booth.box(1.63, 1.27, -1.04, 3.55, 0.16, 1.36, trim)
  booth.box(1.63, 0.77, -0.39, 3.43, 0.22, 0.08, jade)
  for (const dx of [-0.07, 3.33]) booth.box(dx, 2.01, -1.65, 0.12, 1.71, 0.14, steel)
  booth.box(1.63, 2.92, -1.43, 3.71, 0.49, 1.2, jade)
  booth.box(1.63, 3.21, -1.43, 3.89, 0.13, 1.38, trim)
  booth.box(2.57, 1.64, -0.9, 0.91, 0.56, 0.13, graphite, 0, -0.16)
  booth.box(2.57, 1.64, -0.82, 0.8, 0.46, 0.05, 0x77bcbe, 0, -0.16)
  booth.person(1.27, -2.06, -0.36, 0x428fb0, 3)
  booth.person(1.67, 0.52, Math.PI + 0.23, 0xc2573e, 1)
  const display = booth.build()

  const route = new Part(display, `${side}-model`)
  route.box(-2.04, 0.13, 0, 3.68, 0.18, 4.6, 0x91b899)
  route.box(-2.04, 0.25, 0, 2.91, 0.08, 0.83, graphite)
  for (let i = -3; i <= 3; i++) route.box(-2.04 + i * 0.4, 0.3, 0, 0.23, 0.03, 0.06, trim)
  for (const s of [-1, 1]) {
    const z = s * 1.28
    route.box(-2.04, 0.83, z, 2.54, 1.21, 1.35, trim)
    route.box(-2.04, 1.46, z, 2.82, 0.18, 1.56, s < 0 ? jade : 0x2a7999)
    for (const dx of [-0.91, -0.5, 0.5, 0.91]) route.box(-2.04 + dx, 0.95, z + 0.69, 0.22, 0.59, 0.08, steel)
    route.box(-2.04, 0.65, z + 0.69, 0.46, 0.8, 0.09, ink)
  }
  route.box(-2.04, 1.56, 1.28, 0.27, 0.06, 1.01, 0xed6846)
  route.box(-2.04, 1.56, 1.28, 1.01, 0.06, 0.27, 0xed6846)
  const buildings = route.build()
  const transfer = new Part(buildings, `${side}-transfer`)
  transfer.box(0, 0.46, 0, 0.53, 0.28, 0.33, gold)
  const packet = transfer.build()
  const ticket = new Part(display, `${side}-receipt`)
  ticket.box(-2.03, 1.59, 0, 2.21, 2.79, 0.16, jade, 0, -0.29)
  ticket.box(-2.03, 1.62, 0.11, 1.97, 2.54, 0.1, trim, 0, -0.29)
  for (let i = 0; i < 4; i++) {
    ticket.box(-2.21, 2.47 - i * 0.37, -0.07 + i * 0.11, 1.28, 0.12, 0.06, i ? steel : ink, 0, -0.29)
  }
  ticket.shape(ticket.rod, -1.56, 0.97, 0.4, 0.34, 0.09, 0.34, 0xcb4936, 0, Math.PI / 2 - 0.29)
  const receipt = ticket.build()
  const file = new Part(display, `${side}-relief`)
  file.box(-2.03, 1.22, -0.34, 2.93, 2.33, 0.21, wood)
  file.box(-2.77, 2.47, -0.34, 1.45, 0.29, 0.21, wood)
  for (let i = 0; i < 3; i++)
    file.box(-2.03, 1.29 - i * 0.08, -0.15 + i * 0.16, 2.56, 2.07, 0.14, trim, 0, -i * 0.052)
  file.box(-2.03, 0.99, 0.5, 2.93, 1.83, 0.19, gold, 0, -0.22)
  file.box(-2.03, 1.26, 0.56, 1.62, 0.44, 0.09, trim, 0, -0.22)
  const folder = file.build()
  return (t: number, step: number, plan: HallState['plan'] | 'hold', verified: boolean | undefined, result: string) => {
    display.visible = !!plan
    if (!plan) {
      outcome(caption, '暂无记录', '#455e64')
      detail(side === 'prior' ? '暂无对照' : '待确认', '', '#455e64')
      return
    }
    if (plan === 'hold') {
      buildings.visible = packet.visible = receipt.visible = false
      folder.visible = true
      outcome(caption + '  ·  暂缓发号', step === 3 ? '陈建国  ' + result : '保留提交记录', '#93502c')
      detail('应急复核  ·  窗口回告')
      return
    }
    const a = plan === 'query'
    buildings.visible = step < 3
    packet.visible = step === 2 && !!verified
    packet.position.x = -3.36 + (t % 1.5) * 1.77
    receipt.visible = step === 3 && result === verdicts.retained
    folder.visible = step === 3 && result === verdicts.relief
    if (step === 0) {
      outcome(caption, events[0].title)
      detail('周明  ·  查询异常')
      return
    }
    receipt.position.y = 0.08 + 0.06 * Math.sin(t * 2)
    folder.rotation.y = 0.05 * Math.sin(t * 1.66)
    const title = `${caption}  ·  ${a ? '方案 A' : verified ? '03 号窗口' : '方案 B'}`
    const channel = a ? '独立受理' : '应急受理'
    const condition = a ? (verified ? '已核验' : '未通过') : (verified ? '已核准' : '未核准')
    if (step === 1) {
      outcome(title, verification[plan].title)
      detail(a ? '隔离核验' : '应急通道核准')
      return
    }
    if (step === 2) outcome(title, verified ? '受理通道已开启' : '暂停发号', verified ? '#09594b' : '#944129')
    else outcome(title, `陈建国  ${result}`, receipt.visible ? '#09594b' : '#944129')
    detail(`${channel}  ·  ${condition}`, '', '#13454a', '#ffdf98')
  }
}

export function buildReview(parent: Group) {
  const node = group(parent, 'review')
  const k = new Part(node, 'replay-gallery')
  floor(k,0xc9c5b4,0xcfcab9,0xa9a598)
  for (const x of [-5.23,5.23]) {
    k.box(x,7.52,-6.13,9.88,.18,1.21,graphite)
    k.box(x,7.42,-5.74,9.64,.08,.36,0xffeac1)
    k.box(x,.041,-1.44,9.68,.08,7.28,gold)
  }
  k.box(0, 3.73, -6.79, 22, 7.46, 0.42, trim)
  k.box(0, 7.53, -6.67, 22, 0.17, 0.66, ink)
  k.box(0, 1.82, -6.5, 21.98, 3.64, 0.19, 0x8fc1b5)
  for (let j = 0; j < 65; j++) k.box((j - 32) * 0.33, 1.85, -6.37, 0.12, 3.7, 0.15, wood)
  for (const x of [-10.58, 0, 10.58]) k.box(x, 3.71, -6.32, 0.29, 7.42, 0.57, ink)
  for (const x of [-9.68, 9.68]) k.plant(x, -5.45, 1.35)
  const prior = exhibit(k, -5.23, 'prior')
  const current = exhibit(k, 5.23, 'current')
  const seek = timeline(k)
  k.build()
  const targets: Target[] = [
    { id: 'prior', center: [-5.23, 1.78, -0.92], size: [9.29, 3.56, 6] },
    { id: 'current', center: [5.23, 1.78, -0.92], size: [9.29, 3.56, 6] },
    { id: 'timeline', center: [0, 0.8, 4.54], size: [19.68, 1.6, 3.41] },
  ]
  return {
    node, targets,
    update(t: number, state: HallState) {
      const { previous, plan, verified, outcome } = state
      const step = seek(state.replayTime)
      prior(t, step, state.priorDeferred ? 'hold' : previous?.plan, previous?.verified, state.priorDeferred ? verdicts.relief : previous?.verdict ?? '')
      current(t, step, state.deferred ? 'hold' : plan, verified, verdicts[outcome])
    },
  }
}
