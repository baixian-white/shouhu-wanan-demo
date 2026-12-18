import { Group, TorusGeometry } from 'three'
import { stories, type CourseId } from '../course/stories.ts'
import { devices, workstations } from './courseProps.ts'
import { floor, gold, graphite, ink, jade, Part, readingStand, sign, steel, trim, wood } from './hallKit.ts'
import type { Target } from './scene.ts'

export type { CourseId }
export type CourseRoom = 'site' | 'meeting' | 'lab' | 'return'
export type CourseObject = 'witness' | 'partner' | 'first' | 'second' | 'third'
export type CourseVisual = {
  plan: '' | 'A' | 'B'
  mask: number
  tested: boolean
  result: '' | 'good' | 'bad' | 'partial'
  status: string
}
type Spot = Omit<Target, 'id'> & { id: CourseObject }
type Update = (t: number, state: CourseVisual) => void
const blue = 0x216582, orange = 0xde7935, coral = 0xd5553a, mint = 0x6bebc9, glass = 0xafe3e6
const navy = '#143c49', green = '#096450', red = '#9b392c', amber = '#ffdf8d'
const slots = ['first', 'second', 'third'] as const
const colors = { 1: blue, 2: jade, 3: 0x287f98, 4: orange, 5: 0x237282, 6: 0x236887, 9: 0x066d70 }
const cases = {
  1: '预约平台 · 上线前夕', 2: '皖安大学 · 申诉复核', 3: '急诊检验 · 报告超时',
  4: '电池 Pack · 质检急停', 5: '影像服务 · 病历锁屏', 6: '出口交付 · 500 台', 9: '皖知 · 开放版',
}
const timeLimits = {
  1: '20:00 公告定稿', 2: '18:00 申诉截止', 3: '胸痛绿色通道', 4: '300 块电池待核',
  5: '13:00 倒计时', 6: '明早 08:00 发船', 9: 'R-07 评测告警',
}

function room(k: Part, id: CourseId, kind: CourseRoom): Update {
  const hospital = id === 3 || id === 5
  const factory = id === 4 || id === 6
  const accent = colors[id]
  floor(k)
  k.box(0, 3.73, -6.8, 22, 7.46, 0.4, hospital ? trim : 0xb1cfca)
  k.box(0, 7.5, -6.68, 22.12, 0.23, 0.69, ink)
  k.box(0, 7.27, -6.5, 22, 0.16, 0.31, gold)
  k.box(0, 0.92, -6.48, 22, 1.84, 0.22, factory ? steel : accent)
  for (const x of [-10.68, 10.68]) k.box(x, 3.58, -6.26, 0.62, 7.15, 0.72, ink)
  if (kind === 'meeting') {
    for (let i = -25; i <= 25; i++) k.box(i * 0.4, 3.59, -6.4, 0.28, 7.18, 0.26, wood)
  } else if (kind === 'lab') {
    for (let i = -4; i <= 4; i++) {
      const x = i * 2.22
      k.box(x, 3.63, -6.4, 2.17, 7.2, 0.24, graphite)
      for (let j = 0; j < 9; j++) {
        const y = 0.43 + j * 0.45
        k.box(x, y, -6.21, 1.94, 0.37, 0.15, steel)
        k.box(x - 0.23, y, -6.1, 1.17, 0.18, 0.1, ink)
        k.box(x + 0.63, y, -6.11, 0.31, 0.09, 0.16, (i + j) % 3 ? mint : gold)
      }
    }
  } else if (id === 2) {
    for (const x of [-6.94, 0, 6.94]) {
      k.box(x, 2.22, -6.36, 6.67, 4.44, 0.31, ink)
      for (let row = 0; row < 3; row++) {
        const y = row * 1.35 + 0.4
        k.box(x, y, -5.86, 6.67, 0.16, 1.01, wood)
        for (let i = -10; i <= 10; i++) {
          const h = 0.8 + 0.09 * ((i + row + 11) % 4)
          k.box(x + i * 0.3, y + h / 2 + 0.09, -5.85, 0.27, h, 0.65, [blue, jade, trim, coral, gold][(i + row + 11) % 5])
          k.box(x + i * 0.3, y + 0.28, -5.51, 0.18, 0.08, 0.04, trim)
        }
      }
    }
  } else if (factory) {
    for (let i = -9; i <= 9; i++) k.box(i * 1.1, 2.98, -6.46, 0.17, 5.96, 0.28, trim)
    for (const x of [-6.65, 0, 6.65]) {
      k.box(x, 2.13, -6.14, 5.84, 4.26, 0.52, graphite)
      for (let i = 0; i < 9; i++) k.box(x, 0.27 + i * 0.45, -5.81, 5.63, 0.4, 0.26, steel)
      for (const dx of [-2.97, 2.97]) k.box(x + dx, 2.19, -5.91, 0.27, 4.38, 0.52, gold)
    }
    for (const z of [1.53, 6.43]) {
      k.box(0, 0.03, z, 21.91, 0.05, 0.24, graphite)
      for (let i = -16; i <= 16; i++) k.box(i * 0.64, 0.065, z, 0.32, 0.033, 0.25, gold, 0.39)
    }
  } else if (id === 9) {
    k.box(0, 2.69, -6.28, 20.87, 3.74, 0.31, graphite)
    for (let i = -24; i <= 24; i++) {
      const h = 0.48 + 2.23 * Math.abs(Math.cos(i * 0.46)) * (i % 3 ? 1 : 0.64)
      k.box(i * 0.4, 1.34 + h / 2, -6.08, 0.26, h, 0.08, i < -12 ? coral : i % 3 ? jade : mint)
    }
  } else {
    for (const x of [-6.83, 0, 6.83]) {
      k.box(x, 2.28, -6.3, 6.39, 4.56, 0.53, accent)
      for (const s of [-1, 1]) {
        k.box(x + s * 1.49, 2.81, -5.99, 2.77, 2.65, 0.11, id === 1 ? 0x2c4962 : glass)
        if (id === 1) {
          for (let i = -1; i <= 1; i++) {
            const h = 0.91 + Math.abs(Math.sin(x + s * 0.4 + i * 1.3)) * 1.12
            const dx = x + s * 1.49 + i * 0.88
            k.box(dx, 1.56 + h / 2, -5.91, 0.81, h, 0.06, ink)
            for (let j = 0; j < 2; j++) k.box(dx, h + 1.28 - j * 0.36, -5.86, 0.38, 0.11, 0.054, i ? gold : trim)
          }
        }
        k.box(x + s * 1.49, 2.46, -5.89, 2.77, 0.17, 0.08, trim)
        if (hospital) k.box(x + s * 0.26, 1.94, -5.86, 0.12, 1.48, 0.13, trim)
      }
    }
    if (hospital) {
      for (const side of [-1, 1]) {
        const x = side * 9.98
        k.box(x, 5.99, -5.99, 0.92, 0.28, 0.3, coral)
        k.box(x, 5.99, -5.99, 0.28, 0.92, 0.3, coral)
      }
    }
  }
  const header = sign(k.node, -3.46, 5.9, -5.89, 11.53, 2.4)
  const status = sign(k.node, 5.94, 5.9, -5.89, 6.84, 2.4)
  k.box(0, 5.9, -6.13, 19.02, 2.65, 0.44, ink)
  k.box(0, 4.58, -6.04, 19.07, 0.09, 0.39, accent)
  const step = { site: 0, meeting: 1, lab: 2, return: 3 }[kind]
  const story = stories[id]
  const subtitle = kind === 'return' ? '处置回访' : kind === 'site' ? cases[id] : story.short
  header(story.places[step], subtitle, navy)
  return (_, state) => {
    const active = state.tested && (kind === 'return' || kind === 'lab') && state.result
    const label = active ? state.status
      : kind === 'meeting' ? state.plan ? `方案 ${state.plan} · 推演` : '等待选择'
      : kind === 'lab' ? `已选 ${slots.filter((__, i) => state.mask & (1 << i)).length} / 3`
      : kind === 'return' ? '等待核验' : timeLimits[id]
    status(label, story.times[step], active === 'good' ? green : active === 'bad' ? red : navy, amber)
  }
}

function speaker(k: Part, targets: Spot[], id: CourseId, side: -1 | 1, kind: CourseRoom) {
  const key = side === -1 ? 'witness' : 'partner'
  const meeting = kind === 'meeting'
  const x = side * (meeting ? 4.92 : kind === 'lab' ? 6.68 : 3.83)
  const z = meeting ? -2.82 : kind === 'lab' ? 5.25 : 4.66
  const p = new Part(k.node, key)
  const doctor = (id === 3 || id === 5) && side === 1
  const engineer = id === 4 || id === 6
  const student = (id === 2 || id === 9) && side === -1
  const style = side === 1 ? 2 : id === 3 ? 1 : id === 5 || engineer ? 3 : 0
  p.person(0, 0, 0, doctor ? trim : engineer ? (side === -1 ? blue : jade) : side === -1 ? orange : blue, style)
  if (doctor) {
    p.box(0, 2.01, -0.01, 0.57, 0.18, 0.52, trim)
    p.box(0, 2.05, 0.26, 0.54, 0.045, 0.037, blue)
    p.box(0, 1.28, 0.19, 0.11, 0.36, 0.046, jade)
    p.box(-0.16, 1.32, 0.21, 0.15, 0.11, 0.042, blue)
  } else if (engineer) {
    const helmet = side === 1 ? trim : gold
    p.shape(p.rod, 0, 1.98, -0.04, 0.33, 0.27, 0.32, helmet)
    p.shape(p.rod, 0, 1.9, 0.12, 0.36, 0.06, 0.32, helmet)
    for (const s of [-1, 1]) p.box(s * 0.17, 1.18, 0.17, 0.08, 0.51, 0.055, gold)
  } else if (student) {
    p.box(0, 1.09, -0.26, 0.61, 0.75, 0.22, blue)
    for (const s of [-1, 1]) p.box(s * 0.19, 1.27, 0.16, 0.07, 0.33, 0.062, blue)
    p.box(0.22, 1.12, 0.32, 0.36, 0.53, 0.06, graphite, 0, -0.27)
    p.box(0.22, 1.13, 0.36, 0.3, 0.43, 0.04, glass, 0, -0.27)
  } else {
    p.box(-0.12, 1.21, 0.18, 0.18, 0.25, 0.04, trim)
    p.box(-0.12, 1.27, 0.21, 0.13, 0.06, 0.02, jade)
  }
  const scale = meeting ? 1.86 : 1.57
  const body = p.build()
  body.position.set(x, 0, z)
  body.scale.setScalar(scale)
  targets.push({ id: key, center: [x, meeting ? 2.76 : scale * 1.06, z], size: [1.6, meeting ? 2.48 : scale * 2.12, 1.52],
    face: [x, scale * 1.68, z + 0.2 * scale] })
  return (t: number) => {
    body.rotation.y = 0.18 - side * (meeting ? 0.32 : 0.54) + Math.sin(t * 1.57 + x) * 0.11
    body.rotation.x = Math.cos(t * 1.71 + side) * 0.021
  }
}

function furnishings(k: Part, id: CourseId) {
  if (id === 4 || id === 6) {
    const robot = new Part(k.node, 'assembly-arm')
    robot.node.position.set(-8.73, 0, 3.97)
    robot.shape(robot.rod, 0, 0.31, 0, 1.09, 0.62, 1.09, graphite)
    robot.shape(robot.rod, 0, 0.75, 0, 0.79, 0.31, 0.79, gold)
    robot.beam([0, 0.8, 0], [-0.58, 2.38, 0], 0.39, orange)
    robot.beam([-0.58, 2.38, 0], [1.22, 1.99, 0], 0.27, orange)
    for (const [x, y] of [[0, 0.9], [-0.58, 2.38], [1.22, 1.99]]) {
      robot.shape(robot.rod, x, y, 0, 0.47, 0.75, 0.47, ink, 0, Math.PI / 2)
      robot.shape(robot.rod, x, y, 0.41, 0.21, 0.08, 0.21, gold, 0, Math.PI / 2)
    }
    for (const x of [1, 1.44]) robot.box(x, 1.37, 0, 0.14, 0.66, 0.22, graphite)
    robot.build()
    for (const x of [7.79, 9.17]) for (let i = 0; i < (x > 8 ? 2 : 1); i++) {
      k.box(x, 0.63 + i * 1.26, 3.9, 1.32, 1.24, 1.25, wood)
      k.box(x, 0.64 + i * 1.26, 3.9, 0.26, 1.245, 1.272, gold)
      k.box(x - 0.34, 0.53 + i * 1.26, 4.54, 0.38, 0.24, 0.05, trim)
    }
    return (t: number) => { robot.node.rotation.y = Math.sin(t * 1.13) * 0.52 }
  }
  k.plant(9.14, 3.82, 1.5)
  if (id === 3 || id === 5) {
    for (const x of [-8.98, -7.48]) {
      k.box(x, 0.51, 3.62, 0.22, 1.02, 0.31, steel)
      k.box(x, 0.21, 3.62, 0.36, 0.18, 1.36, graphite)
      k.box(x, 0.88, 3.62, 1.46, 0.22, 1.21, blue)
      k.box(x, 1.49, 3.07, 1.46, 1.23, 0.17, blue, 0, -0.16)
    }
    if (id === 3) {
      for (const z of [3.02, 4.11, 5.21]) for (const side of [-1, 1])
        k.box(side * 0.55, 0.036, z, 1.38, 0.051, 0.27, jade, -side * 0.48)
    } else {
      const scanner = new TorusGeometry(1.27, 0.43, 8, 26)
      k.shape(scanner, 0, 1.76, 3.16, 1, 1, 1.59, trim)
      k.shape(scanner, 0, 1.76, 3.29, 1, 1, 1.44, blue)
      k.box(0, 0.52, 4.53, 0.74, 1.04, 1.67, steel)
      k.box(0, 1.21, 4.62, 1.27, 0.32, 3.35, glass)
    }
  } else if (id === 9) {
    const orbit = new Part(k.node, 'model-core')
    k.shape(k.rod, -8.28, 0.49, 3.79, 1.39, 0.98, 1.39, ink)
    orbit.node.position.set(-8.28, 2.4, 3.79)
    for (const a of [0, 1.05, 2.1]) orbit.shape(new TorusGeometry(1.18, 0.047, 5, 28), 0, 0, 0, 1, 1, 1, gold, a, 0.45)
    orbit.shape(orbit.leaf, 0, 0, 0, 0.73, 0.73, 0.73, jade)
    orbit.build()
    return (t: number) => { orbit.node.rotation.y = t * 0.85 }
  } else {
    k.plant(-9.16, 3.7, 1.28)
    for (const x of [-1.57, 1.57]) k.box(x, 0.43, 4.51, 0.27, 0.86, 1.3, ink)
    for (let i = -1; i <= 1; i++) k.box(0, 0.96, 4.51 + i * 0.5, 4.46, 0.21, 0.46, wood)
  }
}

// A verified station may recover independently; a shipment or an AI benchmark
// never inherits a passing verdict from just one selected check.
function stationResult(id: CourseId, i: number, state: CourseVisual, field: boolean): CourseVisual['result'] {
  if (!state.tested) return ''
  if (state.result !== 'partial') return state.result
  if (id === 9) return 'partial'
  let required = 1 << i
  if (id === 6) required = field ? [2, 7, 7][i] : [1, 2, 7][i]
  if (id === 5) required = field ? [5, 1, 5][i] : [5, 2, 5][i]
  return (state.mask & required) === required ? 'good' : 'partial'
}

function field(k: Part, id: CourseId, targets: Spot[]): Update {
  const motion = furnishings(k, id)
  const equipment = devices[id].map((model, i) => {
    const x = (i - 1) * 6.89, z = id === 6 && i === 2 ? -1.91 : -1.44
    const p = new Part(k.node, slots[i])
    p.node.position.set(x, 0, z)
    p.base.add(0, 0.027, 0, 8.83, 6.56)
    const update = model(p)
    p.build()
    const h = id === 6 && i === 2 ? 2.94 : (id === 1 || id === 3) && !i ? 3.74 : 4.77
    targets.push({ id: slots[i], center: [x, h / 2, z], size: [5.15, h, h < 3 ? 6.04 : 3.6] })
    return update
  })
  return (t, state) => {
    motion?.(t)
    equipment.forEach((update, i) => update?.(t, stationResult(id, i, state, true)))
  }
}

function council(k: Part, id: CourseId, targets: Spot[]): Update {
  const story = stories[id]
  for (const x of [-9.38, 9.38]) k.plant(x, -3.7, 1.52)
  k.base.add(0, 0.03, 1.02, 27, 12)
  k.box(0, 0.71, 0.82, 16.88, 1.42, 3.85, ink)
  k.box(0, 1.44, 0.82, 18.84, 0.18, 4.92, wood)
  k.box(0, 1.56, 0.82, 18.67, 0.095, 4.72, trim)
  const plans = (['A', 'B'] as const).map((option, i) => {
    const side = i === 0 ? -1 : 1
    const x = side * 4.92
    k.beam([x + side * 2.06, 1.64, -1.31], [x + side * 1.56, 2.55, -1.89], 0.06, graphite)
    k.shape(k.round, x + side * 1.56, 2.55, -1.89, 0.14, 0.14, 0.17, ink)
    const glow = new Part(k.node, `${option}-selected`)
    glow.box(x, 1.66, 1.25, 8.53, 0.19, 3.68, gold)
    glow.build()
    k.box(x, 1.76, 1.25, 8.15, 0.16, 3.33, blue)
    const model = new Part(k.node, `${option}-model`)
    const device = i === 0 ? 0 : 2
    const update = devices[id][device](model)
    model.build().position.set(x - 1.87, 1.87, 0.87)
    model.node.scale.setScalar(0.46)
    const mark = sign(k.node, x + 1.75, 2.64, 0.96, 2.63, 1.79, 0.5)
    k.box(x + 1.75, 2.57, 0.86, 2.88, 2.01, 0.2, graphite, 0, -0.5)
    k.box(x, 1.71, 3.09, 8.19, 1.4, 0.19, ink, 0, -0.8)
    const label = sign(k.node, x, 1.82, 3.18, 7.95, 1.23, 0.8)
    targets.push({ id: slots[i], center: [x, 2.16, 1.63], size: [8.18, 2.02, 3.44] })
    return (t: number, state: CourseVisual) => {
      const chosen = state.plan === option
      glow.node.visible = chosen
      update?.(t, '')
      mark(`方案 ${option}`, '', chosen ? green : navy, chosen ? amber : '#ffffff')
      label(story.plans[option].label, '', chosen ? green : navy)
    }
  })
  readingStand(k, 0, 5.28, '会商记录')
  targets.push({ id: 'third', center: [0, 1.04, 5.28], size: [2.77, 2.08, 1.96] })
  return (t, state) => plans.forEach(update => update(t, state))
}

function lab(k: Part, id: CourseId, targets: Spot[]): Update {
  const stations = slots.map((key, i) => {
    const x = (i - 1) * 6.8
    const z = -2.03
    const unit = new Part(k.node, key)
    unit.node.position.set(x, 0, z)
    unit.base.add(0, 0.026, 0, 9.91, 8.22)
    unit.box(0, 0.56, 0, 5.87, 1.12, 4.35, graphite)
    unit.box(0, 1.14, 0, 5.94, 0.1, 4.54, steel)
    unit.box(0, 1.27, 0, 5.71, 0.17, 4.22, trim)
    for (const side of [-1, 1]) {
      unit.box(side * 2.6, 2.86, -1.72, 0.28, 3.2, 0.56, colors[id])
      unit.box(side * 2.6, 4.47, -1.72, 0.46, 0.14, 0.61, gold)
    }
    const model = new Part(unit.node, `${key}-console`)
    const update = workstations[id][i](model)
    model.build().position.set(0, 1.38, -0.43)
    model.node.scale.setScalar(id === 6 && i === 2 ? 0.61 : 0.7)
    unit.box(0, 1.03, 2.51, 5.62, 1.91, 0.2, ink, 0, -0.54)
    const label = sign(unit.node, 0, 1.1, 2.63, 5.37, 1.73, 0.54)
    const link = new Part(unit.node, `${key}-link`)
    link.box(0, 1.21, -0.21, 6.1, 0.16, 4.62, mint)
    for (const side of [-1, 1]) {
      link.box(side * 2.6, 2.86, -1.4, 0.15, 2.91, 0.11, mint)
      link.shape(link.rod, side * 2.6, 4.78, -1.72, 0.17, 0.51, 0.17, mint)
    }
    const end = -x * 0.79
    unit.beam([0, 0.08, 2.24], [end, 0.08, 6.18], 0.17, graphite)
    unit.build()
    link.beam([0, 0.21, 2.24], [end, 0.21, 6.18], 0.106, mint)
    link.build()
    const pulse = new Part(link.node, 'pulse')
    pulse.box(0, 0.34, 0, 0.54, 0.24, 0.49, gold)
    pulse.build()
    targets.push({ id: key, center: [x, 2.47, z], size: [5.97, 4.94, 4.84] })
    return (t: number, state: CourseVisual) => {
      const on = !!(state.mask & (1 << i))
      link.node.visible = on
      const progress = (t * 0.75) % 1
      pulse.node.position.set(end * progress, 0, 2.24 + 3.94 * progress)
      update?.(t, stationResult(id, i, state, false))
      label(stories[id].actions[i].label, on ? '已选择' : '未选择', on ? green : navy, on ? amber : '#ffffff')
    }
  })
  k.box(0, 0.46, 4.66, 4.77, 0.92, 2.04, ink)
  k.box(0, 1.02, 4.77, 4.88, 1.87, 0.18, graphite, 0, -0.84)
  const result = sign(k.node, 0, 1.14, 4.86, 4.62, 1.66, 0.84)
  return (t, state) => {
    for (const update of stations) update(t, state)
    result(state.tested ? state.status : '等待验收', '', state.tested ? state.result === 'good' ? green : red : navy)
  }
}

export function buildCourseRoom(id: CourseId, kind: CourseRoom) {
  const node = new Group()
  node.name = kind
  const k = new Part(node, `course-${id}-${kind}`)
  const targets: Spot[] = []
  const updateRoom = room(k, id, kind)
  const witness = speaker(k, targets, id, -1, kind)
  const partner = speaker(k, targets, id, 1, kind)
  const updateProps = (kind === 'meeting' ? council : kind === 'lab' ? lab : field)(k, id, targets)
  k.build()
  return {
    node, targets,
    update(t: number, state: CourseVisual) {
      witness(t)
      partner(t)
      updateRoom(t, state)
      updateProps(t, state)
    },
  }
}
