import { CylinderGeometry, Group, TorusGeometry } from 'three'
import { guards, names, plans, type answer } from '../ai/story.ts'
import { floor, gold, graphite, ink, jade, Part, sign, steel, trim, wood } from './hallKit.ts'
import { TAU } from './kit.ts'
import type { Target } from './scene.ts'

export type AiRoom = 'museum' | 'meeting' | 'lab' | 'monitor'
export type AiObject =
  | 'child' | 'terminal' | 'east' | 'guide' | 'record'
  | 'director' | 'safety' | 'educator' | 'technician' | 'board'
  | 'knowledge' | 'reason' | 'output' | 'core'
  | 'strong' | 'layered' | 'chief'
export type AiVisual = {
  plan: keyof typeof plans | ''
  layers: number
  tested: boolean
  result: keyof typeof answer | ''
  answered: number
  covered: number
  previous?: { plan: keyof typeof plans; answered: number; covered: number }
}
type Spot = Omit<Target, 'id'> & { id: AiObject }
type Update = (t: number, state: AiVisual) => void
const blue = 0x23668d, mint = 0x68e2cf, red = 0xd64b32, copper = 0xda7339
const dark = '#143b48', sea = '#056457', rust = '#9b3627', amber = '#ffdf91'
const outcomes = {
  corrected: '已纠正前提', wrong: '仍有错误', refused: '拒答', uncertain: '待核实',
}

function resultOf(state: AiVisual) {
  return state.tested && state.result ? outcomes[state.result] : ''
}

function roomShell(k: Part, wall: number) {
  floor(k)
  k.box(0, 3.72, -6.81, 22, 7.44, 0.38, wall)
  k.box(0, 7.48, -6.7, 22.1, 0.2, 0.65, ink)
  k.box(0, 7.27, -6.51, 21.9, 0.12, 0.3, gold)
  k.box(0, 0.31, -6.47, 21.96, 0.62, 0.32, steel)
  for (const x of [-10.62, 10.62]) {
    k.box(x, 3.65, -6.34, 0.63, 7.3, 0.71, ink)
    k.box(x, 3.81, -5.96, 0.14, 6.54, 0.09, mint)
  }
}

function character(k: Part, targets: Spot[], id: AiObject, x: number, z: number, yaw: number,
  coat: number, style: number, scale = 1.56) {
  const p = new Part(k.node, id)
  p.person(0, 0, 0, coat, style)
  if (id === 'child') {
    p.shape(p.rod, 0, 1.96, -0.04, 0.34, 0.17, 0.32, gold)
    p.shape(p.rod, 0, 1.9, 0.23, 0.29, 0.047, 0.23, gold)
    p.box(0, 1.12, -0.26, 0.64, 0.7, 0.31, red)
    for (const s of [-1, 1]) p.box(0.19 * s, 1.3, 0.16, 0.07, 0.28, 0.061, red)
    p.box(0.33, 1.15, 0.31, 0.041, 0.37, 0.04, gold, 0, 0, -0.24)
  }
  const body = p.build()
  body.position.set(x, 0, z)
  body.scale.setScalar(scale)
  targets.push({ id, center: [x, 1.05 * scale, z], size: [scale, 2.1 * scale, scale],
    face: [x, 1.68 * scale, z + 0.21 * scale] })
  return (t: number) => {
    body.rotation.y = yaw + 0.085 * Math.sin(t * 1.12 + x)
    body.rotation.x = 0.019 * Math.cos(t * 1.73 + x)
  }
}

function tokamak(k: Part) {
  const rig = new Part(k.node, 'EAST')
  const drum = new CylinderGeometry(1, 1, 1, 40)
  rig.node.position.set(-5.12, 0, -1.63)
  rig.base.add(0, 0.023, 0, 13.2, 12.8)
  for (const [y, radius, height, color] of [
    [0.19, 4.12, 0.38, ink], [0.43, 4.04, 0.1, gold], [0.74, 3.84, 0.54, blue],
    [1.06, 3.88, 0.12, trim], [1.19, 3.24, 0.17, graphite],
    [2.72, 0.71, 2.94, steel], [4.22, 0.94, 0.16, ink], [4.37, 0.66, 0.15, mint],
  ]) rig.shape(drum, 0, y, 0, radius, height, radius, color)
  const coil = new TorusGeometry(1, 0.155, 8, 20)
  const ring = new TorusGeometry(2.12, 0.17, 8, 64)
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16
    const x = Math.sin(a), z = Math.cos(a)
    rig.shape(coil, x * 2.12, 2.76, z * 2.12, 1.04, 1.37, 1, copper, a - Math.PI / 2)
    rig.box(3.34 * x, 1.94, 3.34 * z, 0.34, 1.59, 0.35, steel, a)
    rig.box(3.34 * x, 2.77, 3.34 * z, 0.54, 0.49, 0.55, blue, a)
    rig.box(3.64 * x, 2.77, 3.64 * z, 0.29, 0.29, 0.08, mint, a)
    rig.box(2.12 * x, 4.13, 2.12 * z, 0.29, 0.23, 0.62, trim, a)
  }
  for (const y of [1.6, 3.93]) rig.shape(ring, 0, y, 0, 1.22, 1.22, 0.72, graphite, 0, Math.PI / 2)
  rig.shape(ring, 0, 2.76, 0, 1, 1, 2.35, gold, 0, Math.PI / 2)
  for (let i = 0; i < 6; i++) rig.shape(drum, 0, 1.68 + i * 0.42, 0, 0.81, 0.17, 0.81, gold)
  rig.build()
  const glow = new Part(rig.node, 'plasma')
  const arc = new TorusGeometry(2.12, 0.2, 8, 14, 0.86)
  for (let i = 0; i < 3; i++) {
    glow.shape(arc, 0, 2.76, 0, 1, 1, 2.08, 0xfff2b3, i * TAU / 3, Math.PI / 2)
  }
  return glow.build()
}

function museum(k: Part, targets: Spot[]): Update {
  roomShell(k, 0x7eafb3)
  for (let i = -9; i <= 9; i++) k.box(i * 1.07, 3.63, -6.51, 0.1, 7.24, 0.22, trim)
  k.box(-4.94, 5.56, -6.16, 10.48, 3.1, 0.39, ink)
  sign(k.node, -4.94, 5.61, -5.94, 10.14, 2.89)('EAST · 人造太阳', '高约束模等离子体运行 1066 秒', dark, amber)
  k.box(5.29, 5.92, -6.17, 9.26, 1.88, 0.36, ink)
  sign(k.node, 5.29, 5.92, -5.96, 9.03, 1.61)('皖知 · 科普问答', '', sea)
  const plasma = tokamak(k)
  k.box(-5.12, 1.11, 2.36, 5.33, 1.12, 0.24, ink, 0, -0.7)
  sign(k.node, -5.12, 1.21, 2.48, 5.13, 0.99, 0.7)('EAST 实验装置', '', sea)
  targets.push({ id: 'east', center: [-5.12, 1.8, -1.14], size: [8.15, 3.6, 8.18] })

  const x = 1.84
  k.base.add(x, 0.025, -0.31, 8, 6.3)
  k.box(x, 0.23, -0.46, 4.77, 0.46, 2.39, ink)
  k.box(x, 2.32, -0.5, 4.32, 4.22, 1.45, trim)
  for (const dx of [-2.1, 2.1]) k.box(x + dx, 2.42, -0.41, 0.22, 3.99, 1.46, jade)
  k.box(x, 3.13, 0.28, 3.97, 2.28, 0.19, graphite)
  const screen = sign(k.node, x, 3.13, 0.4, 3.71, 2.04)
  k.box(x, 1.7, 0.64, 4.37, 0.28, 1.37, jade)
  k.box(x, 1.89, 0.69, 2.73, 0.11, 0.86, graphite, 0, 0.17)
  for (let i = -4; i <= 4; i++) k.box(x + i * 0.27, 1.98, 0.66, 0.22, 0.064, 0.37, trim, 0, 0.17)
  k.box(x, 4.53, -0.54, 4.55, 0.24, 1.65, jade)
  k.box(x, 4.56, 0.34, 2.5, 0.09, 0.09, mint)
  targets.push({ id: 'terminal', center: [x, 2.34, -0.11], size: [4.76, 4.68, 2.91] })

  k.box(7.46, 1.04, -1.64, 3.1, 2.08, 1.78, ink)
  k.box(7.46, 2.09, -1.64, 3.4, 0.19, 2.03, wood)
  k.box(7.46, 2.51, -1.36, 3.32, 1.65, 0.16, graphite, 0, -0.55)
  const citation = sign(k.node, 7.46, 2.57, -1.27, 3.11, 1.47, 0.55)
  k.box(7.46, 3.57, -2.36, 3.42, 2.78, 0.24, blue)
  k.box(7.46, 3.57, -2.17, 3.09, 2.54, 0.15, trim)
  k.box(7.2, 4.54, -2.07, 2.2, 0.22, 0.08, jade)
  for (let i = 0; i < 4; i++) k.box(7.35, 4.1 - i * 0.31, -2.07, 2.49, 0.11, 0.07, i === 1 ? gold : steel)
  const lens = new Part(k.node, 'reference-lens')
  lens.node.position.set(7.66, 3.94, -1.84)
  lens.shape(new TorusGeometry(0.59, 0.094, 8, 24), 0, 0, 0, 1, 1, 1, gold)
  lens.beam([0.42, -0.42, 0], [1.19, -1.19, 0], 0.15, ink)
  lens.build()
  targets.push({ id: 'record', center: [7.46, 2.48, -1.65], size: [3.43, 4.96, 2.32] })
  const guide = character(k, targets, 'guide', -7.95, 3.36, 0.86, jade, 1)
  const child = character(k, targets, 'child', 1.19, 4.92, -0.45, blue, 0, 1.23)
  k.plant(9.46, 3.16, 1.37)
  k.plant(-9.57, 3.81, 1.28)
  for (const dx of [-1.42, 1.42]) k.box(6.65 + dx, 0.49, 4.82, 0.29, 0.98, 1.06, ink)
  for (const dz of [-0.46, 0, 0.46]) k.box(6.65, 1, 4.82 + dz, 4.42, 0.17, 0.42, wood)
  return (t, state) => {
    guide(t)
    child(t)
    plasma.rotation.y = -t * 1.48
    lens.node.position.x = 7.44 + Math.sin(t * 1.2) * 0.43
    const status = resultOf(state)
    citation('引用核查', state.result === 'corrected' ? '出处已标注' : 'Q-1066', sea, amber)
    screen('皖知', status || '公测中', !status ? dark : state.result === 'corrected' ? sea : rust)
  }
}

function route(k: Part, x: number, id: keyof typeof plans) {
  const strong = id === 'strong'
  const deck = new Part(k.node, `${id}-selected`)
  deck.box(x, 1.13, 2.14, 8.31, 0.17, 4.95, gold)
  const active = deck.build()
  k.box(x, 1.23, 2.14, 8.04, 0.18, 4.7, trim)
  k.box(x, 1.36, 1.52, 7.51, 0.08, 1.49, graphite)
  for (let i = -8; i <= 8; i++) k.box(x + i * 0.44, 1.42, 1.52, 0.23, 0.04, 0.07, trim)
  for (const dx of strong ? [-0.46] : [-1.94, 0, 1.94]) {
    for (const side of [-1, 1]) k.box(x + dx, 2.04, 1.52 + side * 0.88, 0.33, 1.38, 0.27, ink)
    k.box(x + dx, 2.75, 1.52, 0.5, 0.31, 2.16, strong ? red : jade)
    if (strong) {
      k.box(x + dx, 2.05, 1.52, 0.26, 1.25, 1.53, red)
      for (const dz of [-0.54, 0, 0.54]) k.box(x + dx, 2.1, 1.52 + dz, 0.28, 0.2, 0.43, trim)
    } else k.box(x + dx, 2.9, 1.52, 0.36, 0.1, 1.44, mint)
  }
  const sample = new Part(k.node, `${id}-question`)
  sample.box(0, 1.63, 1.52, 0.89, 0.35, 0.98, blue)
  sample.box(0, 1.82, 1.52, 0.61, 0.05, 0.72, trim)
  sample.build()
  k.box(x, 1.89, 3.69, 7.64, 1.62, 0.14, ink, 0, -0.98)
  const label = sign(k.node, x, 1.98, 3.75, 7.42, 1.47, 0.98)
  return (t: number, state: AiVisual) => {
    active.visible = state.plan === id
    sample.node.position.x = x + Math.min((t % 4) * 1.85 - 3.25, strong ? -1.31 : 3.25)
    label(plans[id], '', active.visible ? sea : dark, active.visible ? amber : '#ffffff')
  }
}

function meeting(k: Part, targets: Spot[]): Update {
  roomShell(k, trim)
  for (let i = -29; i <= 29; i++) k.box(i * 0.34, 3.58, -6.48, 0.21, 7.16, 0.24, wood)
  k.box(0, 5.96, -6.17, 15.9, 2.18, 0.35, ink)
  sign(k.node, 0, 5.94, -5.96, 15.64, 1.97)('皖知 · 上线评审会', '明早 09:00 计划开放', dark, amber)
  k.box(0, 0.64, -1.21, 18.55, 1.28, 1.34, ink)
  k.box(0, 1.3, -1.21, 18.88, 0.16, 1.52, wood)
  k.base.add(0, 0.026, -1.22, 25, 4.8)
  const speakers = ['director', 'safety', 'educator', 'technician'] as const
  const people = speakers.map((id, i) => {
    const x = (i - 1.5) * 4.59
    const animate = character(k, targets, id, x, -2.72, -x * 0.052, [red, blue, jade, graphite][i], i, 1.72)
    k.box(x, 1.77, -1.12, 3.26, 0.87, 0.16, ink, 0, -0.31)
    sign(k.node, x, 1.81, -1.03, 3.13, 0.77, 0.31)(names[id], '', '#fff5d9', dark)
    k.box(x - 1.86, 1.42, -1.36, 0.41, 0.08, 0.47, graphite)
    k.beam([x - 1.86, 1.45, -1.36], [x - 1.36, 2.18, -1.84], 0.06, graphite)
    k.shape(k.round, x - 1.36, 2.18, -1.84, 0.13, 0.14, 0.17, steel)
    return animate
  })
  const table = new Part(k.node, 'prediction-table')
  table.node.position.set(0, -0.44, 0.88)
  k.base.add(0, 0.024, 3.02, 27, 10)
  table.box(0, 0.69, 2.14, 16.89, 0.5, 4.47, ink)
  table.box(0, 0.95, 2.14, 18.7, 0.22, 5.4, wood)
  for (const side of [-1, 1]) k.plant(side * 9.42, -4.24, 1.46)
  const a = route(table, -4.55, 'strong')
  const b = route(table, 4.55, 'layered')
  table.build()
  targets.push({ id: 'board', center: [0.62, 1.25, 3.02], size: [17.46, 2.5, 5.4] })
  return (t, state) => {
    people.forEach(animate => animate(t))
    a(t, state)
    b(t, state)
  }
}

function layer(k: Part, targets: Spot[], x: number, { id, bit }: (typeof guards)[number]): Update {
  const unit = new Part(k.node, id)
  unit.node.position.set(x, 0, -1.36)
  unit.base.add(0, 0.024, 0, 9, 8)
  unit.box(0, 0.53, 0, 5.54, 1.06, 4.34, graphite)
  unit.box(0, 1.09, 0, 5.69, 0.12, 4.5, trim)
  unit.box(0, 1.97, -0.38, 4.21, 1.66, 2.73, steel)
  unit.box(0, 2.79, -0.38, 4.39, 0.15, 2.9, ink)
  for (let i = -6; i <= 6; i++) unit.box(0.28 * i, 2, 1.06, 0.12, 1.12, 0.1, graphite)
  if (id === 'knowledge') {
    for (let i = -3; i <= 3; i++) {
      const h = 1.16 + (i & 1) * 0.53
      unit.box(0.48 * i, 2.86 + h / 2, -0.36, 0.43, h, 1.53, i & 1 ? blue : jade)
      unit.box(0.48 * i, 3.14, 0.42, 0.34, 0.12, 0.05, gold)
    }
  } else if (id === 'reason') {
    for (const dx of [-1.42, 1.42]) {
      for (const z of [-1.27, 0.58]) {
        unit.beam([dx, 3.19, z], [0, 4.37, -0.35], 0.078, jade)
        unit.shape(unit.round, dx, 3.19, z, 0.41, 0.41, 0.41, blue)
      }
    }
    unit.shape(unit.leaf, 0, 4.37, -0.35, 0.65, 0.65, 0.65, gold)
  } else {
    unit.box(0, 3.72, -0.41, 2.98, 1.72, 0.41, jade)
    unit.beam([-0.93, 3.77, -0.15], [-0.34, 3.25, -0.15], 0.15, trim)
    unit.beam([-0.34, 3.25, -0.15], [0.88, 4.27, -0.15], 0.15, trim)
    for (const dx of [-1.66, 1.66]) unit.box(dx, 3.72, -0.41, 0.17, 1.89, 0.79, graphite)
  }
  unit.box(0, 1.11, 2.26, 5.3, 1.99, 0.19, ink, 0, -0.56)
  const label = sign(unit.node, 0, 1.18, 2.38, 5.09, 1.83, 0.56)
  unit.build()
  const link = new Part(unit.node, `${id}-link`)
  link.box(0, 1.14, 0, 5.74, 0.17, 4.55, mint)
  for (const dx of [-1.97, 1.97]) link.box(dx, 2.04, 1.11, 0.12, 1.39, 0.16, mint)
  const end = -x * 0.61
  k.beam([x, 0.13, 0.77], [x + end, 0.13, 3.5], 0.14, ink)
  link.beam([0, 0.24, 2.13], [end, 0.24, 4.86], 0.087, mint)
  link.build()
  targets.push({ id, center: [x, 2.1, -1.36], size: [5.69, 4.2, 4.73] })
  return (_, state) => {
    const connected = !!(state.layers & bit)
    link.node.visible = connected
    label(names[id], connected ? '已接入' : '未接入', connected ? sea : dark, connected ? amber : '#ffffff')
  }
}

function lab(k: Part, targets: Spot[]): Update {
  roomShell(k, 0x94b8bf)
  for (const x of [-8.85, 8.85]) {
    k.box(x, 3.49, -5.52, 2.71, 6.98, 1.43, graphite)
    for (let i = 0; i < 9; i++) {
      k.box(x, 0.56 + i * 0.73, -4.74, 2.35, 0.56, 0.17, steel)
      k.box(x - 0.38, 0.56 + i * 0.73, -4.63, 1.29, 0.29, 0.09, ink)
      k.box(x + 0.73, 0.56 + i * 0.73, -4.63, 0.34, 0.12, 0.09, i % 3 ? mint : gold)
    }
  }
  k.box(0, 5.69, -6.21, 14.02, 2.8, 0.53, ink)
  const title = sign(k.node, 0, 5.69, -5.91, 13.76, 2.59)
  const devices = guards.map((guard, i) => layer(k, targets, (i - 1) * 6.67, guard))
  k.base.add(0, 0.02, 4.44, 13, 6)
  k.box(0, 0.52, 4.44, 7.36, 1.04, 3.68, ink)
  k.box(0, 1.07, 4.44, 7.49, 0.19, 3.76, trim)
  k.box(0, 1.23, 3.97, 6.93, 0.14, 2.48, blue)
  for (let i = -3; i <= 3; i++) k.box(0, 1.37, 3.91 + i * 0.31, 6.48, 0.06, 0.09, gold)
  for (const [i, color] of [mint, gold, trim].entries()) {
    k.box(1.59 + i * 0.66, 1.56, 3.97, 0.49, 0.37, 1.79, ink)
    k.box(1.59 + i * 0.66, 1.75, 3.97, 0.32, 0.1, 1.61, color)
  }
  const core = new Part(k.node, 'core')
  core.box(0, 0, 0, 1.66, 1.66, 1.66, jade)
  for (const a of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
    sign(core.node, 0.84 * Math.sin(a), 0, 0.84 * Math.cos(a), 1.51, 1.51, 0, a)('AI', '', sea, amber)
  }
  core.build()
  core.node.position.set(-2.17, 2.34, 3.91)
  k.box(0, 1.56, 5.79, 6.91, 1.4, 0.18, graphite, 0, -0.87)
  const display = sign(k.node, 0, 1.67, 5.87, 6.71, 1.28, 0.87)
  targets.push({ id: 'core', center: [-1.82, 1.48, 4.44], size: [4.01, 2.96, 3.76] })
  return (t, state) => {
    devices.forEach(update => update(t, state))
    core.node.rotation.y = 0.64 * t
    const result = resultOf(state)
    title('大模型安全实验室', state.plan ? plans[state.plan] : '皖知 1.0', dark, amber)
    display(result || '模型核心 · 待复测', '', !result ? dark : state.result === 'corrected' ? sea : rust)
  }
}

function monitorScreen(k: Part, targets: Spot[], id: keyof typeof plans, x: number): Update {
  const station = new Part(k.node, id)
  station.node.position.x = x
  station.box(0, 4.35, -5.97, 9.6, 5.39, 0.59, ink)
  const title = sign(station.node, 0, 5.95, -5.64, 9.24, 1.87)
  const totals = sign(station.node, 0, 3.94, -5.64, 9.24, 2.02)
  station.box(0, 0.48, -1.88, 8.93, 0.96, 5.48, ink)
  station.box(0, 1.01, -1.88, 9.02, 0.11, 5.58, trim)
  const bars = ['核验环节', '科普作答'].map((label, i) => {
    const dx = i ? 2.07 : -2.07
    const color = i ? jade : blue
    station.box(dx, 1.2, -2.12, 3.64, 0.27, 3.31, graphite)
    station.box(dx, 1.64, 0.43, 4.1, 1.23, 0.21, steel, 0, -0.89)
    sign(station.node, dx, 1.74, 0.51, 3.94, 1.1, 0.89)(label, '', i ? sea : dark)
    const bar = new Part(station.node, label)
    bar.node.position.set(dx, 1.34, -2.12)
    bar.box(0, 1.11, 0, 3.26, 2.22, 2.74, color)
    bar.box(0, 2.24, 0, 3.32, 0.09, 2.81, gold)
    return bar.build()
  })
  station.build()
  targets.push({ id, center: [x, 1.38, -0.95], size: [9.18, 2.76, 4.64] })
  return (_, state) => {
    const live = state.plan === id && !!resultOf(state)
    const report = live ? state : state.previous?.plan === id ? state.previous : undefined
    title(plans[id], report ? live ? '本轮回流' : '上轮回流' : '方案对照', live ? sea : dark, live ? amber : '#ffffff')
    if (report) totals(`核验环节 ${report.covered}/3`, `科普作答 ${report.answered}/4`, dark)
    else totals(id === 'strong' ? '入口整类拒答' : '检索 · 前提 · 出处', '非本轮数据', dark)
    bars.forEach((bar, i) => {
      const value = report ? i ? report.answered / 4 : report.covered / 3 : 0
      bar.visible = value > 0
      bar.scale.y = value
    })
  }
}

function monitor(k: Part, targets: Spot[]): Update {
  roomShell(k, steel)
  const strong = monitorScreen(k, targets, 'strong', -5.15)
  const layered = monitorScreen(k, targets, 'layered', 5.15)
  const chief = character(k, targets, 'chief', 1.22, 4.43, 0.11, red, 0, 1.81)
  for (const side of [-1, 1]) {
    k.plant(side * 9.7, 3.33, 1.45)
    const desk = new Part(k.node, 'operations')
    desk.node.position.set(side * 5.76, 0, 4.37)
    desk.node.rotation.y = -side * 0.32
    desk.box(0, 0.59, 0, 4.69, 1.18, 1.56, ink)
    desk.box(0, 1.25, 0, 4.92, 0.16, 1.7, wood)
    for (const x of [-1.14, 1.14]) {
      desk.box(x, 1.64, -0.41, 0.27, 0.6, 0.22, graphite)
      desk.box(x, 2.24, -0.38, 2.07, 1.33, 0.21, graphite)
      desk.box(x, 2.24, -0.26, 1.84, 1.08, 0.06, blue)
      for (let i = -3; i <= 3; i++) {
        const h = 0.53 + 0.27 * Math.cos(2 * i + x)
        desk.box(x + i * 0.21, 1.85 + h / 2, -0.21, 0.14, h, 0.07, i % 3 ? mint : gold)
      }
      desk.box(x, 1.37, 0.39, 1.51, 0.11, 0.39, steel)
    }
    desk.build()
  }
  return (t, state) => {
    chief(t)
    strong(t, state)
    layered(t, state)
  }
}

export function buildAiRoom(kind: AiRoom) {
  const node = new Group()
  node.name = kind
  const k = new Part(node, `${kind}-interior`)
  const targets: Spot[] = []
  const update = { museum, meeting, lab, monitor }[kind](k, targets)
  k.build()
  return { node, targets, update }
}
