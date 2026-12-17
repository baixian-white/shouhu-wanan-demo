import * as T from 'three'
import { layers } from '../lesson/story.ts'
import type { Channels, HallState } from './hall.ts'
import { floor, gold, graphite, group, ink, jade, Part, sign, steel, trim, wood } from './hallKit.ts'

const ivory = 0xf2ede2,
  mineral = 0x8ad1c5

function workstation(k: Part) {
  const x = -7.12
  k.box(x, 1.33, -2.42, 5, 0.23, 2.41, wood)
  for (const dx of [-2.06, 2.06]) k.box(x + dx, 0.759, -2.53, 0.26, 1.01, 1.78, trim)
  k.box(x, 1.531, -2.87, 1.73, 0.17, 1.08, ink)
  k.box(x, 1.942, -2.95, 0.36, 0.96, 0.34, steel)
  k.box(x, 3.296, -2.916, 4.57, 2.846, 0.294, graphite)
  k.box(x, 3.35, -2.734, 4.27, 2.517, 0.081, trim)
  k.box(x, 4.36, -2.669, 4.272, 0.522, 0.079, jade)
  for (const [i, c] of [0xf16848, gold, 0x88ddb2].entries()) {
    k.shape(k.rod, x - 1.867 + i * 0.269, 4.36, -2.614, 0.084, 0.067, 0.084, c, 0, Math.PI / 2)
  }
  k.box(x + 0.44, 4.36, -2.621, 2.85, 0.203, 0.044, ivory)
  for (let i = 0; i < 3; i++) {
    k.box(x - 0.99, 3.733 - i * 0.432, -2.673, 1.501, 0.189, 0.064, i ? 0x93bfb6 : 0x427e78)
    k.box(x + 0.961, 3.733 - i * 0.432, -2.673, 1.648, 0.21, 0.06, 0xc1ded1)
  }
  k.box(x + 1.105, 2.421, -2.643, 1.305, 0.318, 0.11, jade)
  k.box(x, 1.499, -1.812, 2.41, 0.103, 0.697, ink)
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 3; j++) k.box(x - 1 + i * 0.224, 1.57, -2.014 + j * 0.195, 0.163, 0.042, 0.128, trim)
  }
  k.shape(k.round, x + 1.683, 1.54, -1.887, 0.202, 0.154, 0.33, graphite)
}

function application(k: Part) {
  for (const x of [-1.191, 1.191]) {
    const height = x < 0 ? 4.196 : 3.624
    k.box(x, 0.25 + height / 2, -2.254, 2.16, height, 2.58, ink)
    k.box(x, 0.271 + height / 2, -0.951, 1.963, height - 0.273, 0.076, graphite)
    k.box(x, 0.284 + height, -2.254, 2.204, 0.095, 2.671, trim)
    for (const dx of [-0.969, 0.969])
      k.box(x + dx, 0.271 + height / 2, -0.851, 0.078, height - 0.185, 0.132, steel)
    for (let j = 0; j < (x < 0 ? 7 : 6); j++) {
      const y = 0.701 + 0.549 * j
      k.box(x, y, -0.821, 1.721, 0.428, 0.203, j % 2 ? 0x516c72 : 0x607d7b)
      for (let n = 0; n < 6; n++) k.box(x - 0.689 + n * 0.128, y, -0.711, 0.064, 0.242, 0.045, graphite)
      k.box(x + 0.354, y, -0.711, 0.139, 0.092, 0.049, j % 3 ? 0x96e3b4 : gold)
      k.box(x + 0.634, y, -0.711, 0.139, 0.092, 0.049, mineral)
    }
    for (let j = 0; j < 7; j++) k.box(x, 0.35 + height, -2.81 + j * 0.216, 1.521, 0.041, 0.089, steel)
  }
}

function storage(k: Part) {
  const disk = new T.CylinderGeometry(1, 1, 1, 36)
  for (const [x, z, r, n] of [
    [6.439, -2.474, 1.579, 4],
    [8.913, -1.126, 0.911, 3],
  ]) {
    k.base.add(x, 0.267, z, 3.62 * r, 3.55 * r)
    for (let i = 0; i < n; i++) {
      const y = 0.302 + (0.3 + 0.61 * i) * r
      k.shape(disk, x, y, z, r, 0.547 * r, r, i % 2 ? 0x589e9f : 0x3b8283)
      k.shape(disk, x, y + 0.23 * r, z, r * 1.02, 0.109 * r, r * 1.02, trim)
      k.shape(disk, x, y - 0.269 * r, z, r * 0.95, 0.126 * r, r * 0.95, ink)
      k.shape(k.round, x, y, z + r, 0.072 * r, 0.072 * r, 0.031 * r, gold)
    }
    k.shape(disk, x, 0.311 + 0.61 * n * r, z, r * 0.824, 0.14, r * 0.824, mineral)
  }
}

function track(k: Part, lane: string, z: number, color: number) {
  const flow = new Part(k.node, `${lane}-flow`)
  k.box(1.56, 0.109, z, 15.153, 0.201, 0.462, graphite)
  for (const s of [-1, 1]) k.box(1.56, 0.209, z + s * 0.25, 15.234, 0.149, 0.08, steel)
  for (let i = 0; i < 4; i++) {
    const x = -4.28 + i * 3.681
    flow.box(x, 0.359, z, 0.793, 0.183, 0.44, color)
    flow.box(x, 0.471, z, 0.456, 0.069, 0.311, trim)
    flow.box(x + 0.107, 0.514, z, 0.058, 0.032, 0.245, color)
  }
  const stop = new Part(k.node, `${lane}-paused`)
  for (const x of [-2.92, 3.75]) {
    stop.box(x, 0.443, z, 0.381, 0.722, 0.913, 0xbb4939)
    stop.box(x, 0.47, z, 0.411, 0.19, 0.675, ivory)
    stop.box(x, 0.822, z, 0.233, 0.064, 0.662, ivory)
  }
  const plaque = sign(k.node, -8.239, 0.393, z, 4.21, 1.069, 1.045)
  const run = flow.build(),
    halt = stop.build()
  return (t: number, active: boolean, label: string) => {
    run.visible = active
    halt.visible = !active
    run.position.x = (((t * 0.362) % 1) - 0.5) * 3.681
    plaque(label, '', active ? (lane === 'emergency' ? '#96521d' : '#096457') : '#59676a')
  }
}

function returnLane(parent: T.Group, id: 'M01' | 'M02', z: number) {
  const lane = new Part(parent, `trace-${id}`)
  const own = id === 'M01'
  const color = own ? '#086554' : '#9d3d27'
  lane.box(1.52, 0.1, z, 15.21, 0.2, 1.06, graphite)
  for (const side of [-1, 1]) {
    lane.box(1.52, 0.22, z + side * 0.56, 15.25, 0.16, 0.08, steel)
    for (let i = -2; i <= 3; i++)
      lane.box(i * 2.4, 0.222, z + side * 0.16, 0.53, 0.04, 0.1, trim, -side * 0.67)
  }
  sign(lane.node, -8.2, 0.49, z, 4.18, 1.38, 0.97)(own ? '本人记录' : '额外记录', id, color)
  const record = new Part(lane.node, `return-${id}`)
  record.box(0, 0.4, z, 2.09, 0.32, 1.14, own ? mineral : 0xed7852)
  sign(record.node, 0, 0.65, z, 1.96, 1.05, 1.26)(id, '', color)
  const card = record.build()
  lane.build().traverse(child => { child.castShadow = false })
  return (t: number, visible: boolean) => {
    lane.node.visible = visible
    card.position.x = 8 - (t % 4) * 3.23
  }
}

const normalBadges = ['页面显示 1 条', '回传 M01', '市民甲 · M01']

export function buildSystem(parent: T.Group) {
  const node = group(parent, 'system')
  const k = new Part(node, 'business-systems')
  floor(k)
  k.box(0, 3.79, -6.838, 21.948, 7.58, 0.301, trim)
  k.box(0, 7.633, -6.72, 21.977, 0.256, 0.512, ink)
  k.box(0, 1.95, -6.628, 21.92, 3.904, 0.191, 0x7eb8ad)
  for (let i = 0; i < 65; i++) k.box(-10.658 + i * 0.333, 2.39, -6.45, 0.091, 4.789, 0.156, wood)
  k.box(0, 4.81, -6.428, 21.91, 0.181, 0.447, gold)
  k.box(0, 6.084, -6.494, 21.857, 2.44, 0.235, ink)
  const headline = sign(node, -5.4, 6.07, -6.34, 10.546, 2.199)
  const receipt = sign(node, 5.4, 6.07, -6.34, 10.546, 2.199)
  const labels = [-7.12, 0, 7.12].map((x) => {
    k.box(x, 0.112, -2.21, 6.213, 0.206, 5.931, ink)
    k.box(x, 0.225, -2.21, 6.106, 0.099, 5.872, ivory)
    k.box(x, 0.332, 0.57, 5.898, 0.157, 0.388, wood)
    k.base.add(x, 0.019, -2.21, 7.72, 9.44)
    k.box(x, 0.858, 0.987, 5.908, 1.542, 0.151, jade, 0, -0.512)
    return sign(node, x, 0.918, 1.083, 5.867, 1.511, 0.512)
  })
  workstation(k)
  application(k)
  storage(k)
  const channels = new Part(node, 'service-channels')
  const query = track(channels, 'query', 2.734, 0x48d6c5)
  const intake = track(channels, 'intake', 4.175, 0x2181b6)
  const emergency = track(channels, 'emergency', 5.746, gold)
  channels.build()
  const own = returnLane(node, 'M01', 3.21)
  const extra = returnLane(node, 'M02', 5.41)
  k.build()
  return {
    node,
    update(t: number, path: Channels, state: HallState, status: string) {
      const { closed, inquiry } = state
      const focus = inquiry?.inspected.at(-1)
      const replay = !!inquiry && inquiry.phase !== 'boundary' && layers.every((_, i) => inquiry.inspected.includes(i))
      const normal = replay && state.playback === 'normal'
      channels.node.visible = !replay
      own(t, replay)
      extra(t, replay && !normal)
      labels.forEach((label, i) => {
        const layer = layers[i]
        const detail = normal ? normalBadges[i] : inquiry?.inspected.includes(i) ? layer.badge : layer.duty
        label(layer.title, detail, focus === i ? '#a44320' : '#0a564c')
      })
      query(t, path.query, path.query ? '查询开放' : '查询暂停')
      intake(t, path.intake, path.intake ? (path.query ? '线上受理' : '独立受理') : '线上暂停')
      emergency(t, path.emergency, path.emergency ? '应急受理' : '应急未开')
      if (inquiry) {
        if (replay) {
          headline('医保线上办理', '授权范围 · 仅 M01')
          receipt(normal ? '正常回传' : inquiry.phase === 'confirmed' ? '结论已复核' : '本次查询',
            normal ? '仅返回本人记录' : '查询含义改变 · 多出 M02', normal ? '#086554' : '#8d3d24', '#fff3cb')
        } else {
          headline('医保线上办理', `脱敏材料 ${inquiry.inspected.length} / ${layers.length}`)
          receipt(focus === undefined ? '市民甲' : layers[focus].title,
            focus === undefined ? '仅限本人参保进度' : layers[focus].badge, '#13454a', '#ffdb84')
        }
        return
      }
      headline('医保线上办理', state.deadline ? '备案截止' : path.label)
      receipt(closed ? '急诊备案 M04' : '参保进度查询',
        closed ? status : state.confirmed ? '回传越界 · 范围待核' : '跨参保人告警待核', '#13454a', '#ffdb84')
    },
  }
}
