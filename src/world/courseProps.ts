import { CylinderGeometry, TorusGeometry } from 'three'
import { gold, graphite, ink, jade, Part, sign, steel, trim, wood } from './hallKit.ts'
import type { CourseId, CourseVisual } from './courseRooms.ts'

const blue = 0x267693, sky = 0x98dae1, mint = 0x62e9cb, coral = 0xd54d38, orange = 0xe28836
const navy = '#163e4c', red = '#a6392c', green = '#096752', yellow = '#ffdc88'
const half = Math.PI / 2
type Result = CourseVisual['result']
type Animate = (t: number, result: Result) => void

function desk(k: Part, width = 5.4) {
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.56)
    k.box(x, 0.82, 0, 0.5, 1.64, 2.33, ink)
    k.box(x, 0.12, 0, 0.72, 0.24, 2.63, steel)
  }
  k.box(0, 0.91, -0.7, width - 1, 0.85, 0.21, steel)
  k.box(0, 1.63, 0, width, 0.19, 2.84, wood)
  k.box(0, 1.74, 0, width + 0.07, 0.08, 2.9, trim)
}

function terminal(k: Part, width = 4.5) {
  desk(k)
  k.box(0, 1.86, -0.38, 2.23, 0.17, 0.96, steel)
  k.box(0, 2.38, -0.51, 0.42, 1, 0.27, graphite)
  k.box(0, 3.31, -0.4, width, 2.57, 0.28, graphite)
  k.box(0, 2.11, -0.24, 0.64, 0.07, 0.04, mint)
  k.box(-0.35, 1.86, 0.71, 3.06, 0.17, 0.92, graphite)
  for (let i = -4; i <= 4; i++) for (let j = -1; j <= 1; j++)
    k.box(i * 0.32 - 0.35, 1.96, 0.72 + j * 0.27, 0.26, 0.06, 0.21, i === 4 ? gold : trim)
  k.shape(k.round, 1.89, 1.9, 0.8, 0.24, 0.18, 0.39, steel)
  return sign(k.node, 0, 3.34, -0.24, width - 0.27, 2.14)
}

function phone(k: Part): Animate {
  desk(k)
  k.box(0, 2.09, 0, 3.52, 0.62, 2.14, graphite)
  k.box(0, 2.46, 0, 3.34, 0.51, 2.02, ink, 0, 0.14)
  for (let i = -1; i <= 1; i++) for (let j = 0; j < 4; j++)
    k.box(i * 0.48 + 0.6, 2.89 - j * 0.062, j * 0.41 - 0.53, 0.41, 0.16, 0.35, j === 3 ? gold : trim, 0, 0.14)
  const cord = new TorusGeometry(0.41, 0.047, 6, 22)
  for (let i = 0; i < 5; i++) k.shape(cord, -1.45 - 0.075 * i, 2.09, 1.08, 1, 1, 1, graphite, 0.62, 0.28)
  const receiver = new Part(k.node, 'handset')
  receiver.box(0, 0.32, 0, 0.45, 0.44, 2.18, coral)
  for (const end of [-1, 1]) {
    receiver.box(0, 0.11, end, 0.75, 0.58, 0.64, coral)
    receiver.shape(receiver.rod, 0, -0.19, end, 0.36, 0.1, 0.34, ink)
  }
  receiver.build().position.set(-0.92, 3.02, 0)
  const label = sign(k.node, 0, 2.08, 1.08, 2.47, 0.5)
  return (t, result) => {
    receiver.node.position.y = result ? 3.02 : 3.13 + Math.abs(Math.sin(t * 9)) * 0.11
    label(!result ? '外线来电' : result === 'good' ? '回拨已核实' : '通话记录', '', navy, yellow)
  }
}

function mandate(k: Part) {
  k.box(0, 0.17, 0, 4.12, 0.34, 2.62, ink)
  for (const x of [-1.22, 1.22]) k.box(x, 1.53, -0.75, 0.17, 2.81, 0.2, steel)
  const board = new Part(k.node, 'mandate')
  board.node.position.set(0, 2.67, 0)
  board.node.rotation.x = -0.33
  board.box(0, 0, 0, 3.98, 4.95, 0.32, wood)
  board.box(0, 0, 0.21, 3.67, 4.62, 0.13, trim)
  board.box(0, 2.3, 0.29, 1.8, 0.53, 0.17, graphite)
  board.box(0, 2.18, 0.39, 1.5, 0.11, 0.05, gold)
  sign(board.node, 0, 1.24, 0.29, 3.34, 1.39)('核查委托书', 'WA-AUTH-01', '#fff7df', navy)
  for (let i = 0; i < 6; i++) board.box(-0.12, 0.25 - 0.34 * i, 0.3, i % 2 ? 2.64 : 2.9, 0.086, 0.034, steel)
  board.shape(new TorusGeometry(0.54, 0.055, 7, 26), 0.82, -1.46, 0.35, 1, 1, 1, coral)
  sign(board.node, 0.82, -1.46, 0.36, 0.84, 0.47)('授权', '', '#fff7df', red)
  board.build()
}

function rack(k: Part, audit: boolean): Animate {
  k.box(0, 2.38, 0, 3.75, 4.76, 2.64, graphite)
  k.box(0, 4.74, 0, 3.9, 0.19, 2.78, steel)
  for (const x of [-1.83, 1.83]) k.box(x, 2.45, 1.33, 0.19, 4.43, 0.16, steel)
  const leds = new Part(k.node, 'storage-activity')
  for (let i = 0; i < 5; i++) {
    const y = 0.54 + i * 0.56
    k.box(0, y, 1.34, 3.34, 0.47, 0.18, steel)
    k.box(-0.43, y, 1.45, 2.09, 0.25, 0.07, ink)
    for (let n = 0; n < 9; n++) k.box(-1.28 + n * 0.21, y, 1.5, 0.05, 0.21, 0.05, graphite)
    k.box(0.93, y, 1.44, 0.24, 0.14, 0.09, gold)
    leds.box(1.33, y, 1.44, 0.23, 0.14, 0.09, mint)
  }
  leds.build()
  const panel = sign(k.node, 0, 3.85, 1.34, 3.33, 1.34)
  return (t, result) => {
    leds.node.visible = Math.sin(t * 4) < 0.62
    if (audit) panel('独立审计', result === 'good' ? '未越界' : result === 'bad' ? '越界已留痕' : '只读记录',
      result === 'bad' ? red : navy)
    else panel('Linux', result === 'good' ? '已核验' : result === 'bad' ? '数据异常' : '02:15 异常', result === 'good' ? green : red)
  }
}

function notice(k: Part): Animate {
  for (const x of [-2.23, 2.23]) {
    k.box(x, 2.26, 0, 0.33, 4.52, 0.44, ink)
    k.box(x, 0.16, 0, 0.66, 0.32, 2.27, steel)
  }
  k.box(0, 2.95, 0, 5.95, 3.77, 0.36, wood)
  k.box(0, 2.95, 0.19, 5.8, 3.56, 0.13, trim)
  sign(k.node, 0, 4.17, 0.28, 5.55, 0.9)('阳光公示', '', green)
  const rows = [3.19, 2.49, 1.79].map(y => sign(k.node, 0, y, 0.28, 5.44, 0.64))
  return (_, result) => {
    const good = result === 'good', bad = result === 'bad'
    const lines = good ? ['申诉受理 · 汇总', '按院系和时段公示', '个人结果请登录']
      : bad ? ['', '公示暂停', ''] : ['班别　事项　状态', '丙班　助学金　待核', '复核截止 18:00']
    rows.forEach((row, i) => row(lines[i], '', bad ? navy : i === 1 ? '#ffefc4' : '#edf5ed', bad ? yellow : navy))
  }
}

function mobile(k: Part): Animate {
  k.box(0, 0.34, 0, 3.5, 0.68, 2.31, ink)
  k.box(0, 0.76, 0, 3.77, 0.18, 2.47, wood)
  const screen = new Part(k.node, 'student-phone')
  screen.node.position.set(0, 2.9, 0)
  screen.node.rotation.x = -0.24
  screen.box(0, 0, 0, 2.58, 4.37, 0.33, graphite)
  screen.box(0, 0, 0.18, 2.33, 4.07, 0.07, sky)
  screen.box(0, 1.91, 0.24, 0.91, 0.16, 0.04, ink)
  screen.box(0, -1.89, 0.24, 0.75, 0.07, 0.04, trim)
  sign(screen.node, 0, 1.29, 0.24, 2.26, 0.85)('校园服务', '', '#236585')
  const label = sign(screen.node, 0, 0.17, 0.24, 2.16, 1.11)
  for (let i = 0; i < 3; i++) screen.box(-0.06, -0.66 - i * 0.35, 0.24, i === 2 ? 1.12 : 1.88, 0.16, 0.034, trim)
  screen.build()
  return (_, result) => label('进度查询', result === 'good' ? '加密登录' : '13:35', result === 'good' ? green : navy)
}

function wifi(k: Part): Animate {
  desk(k, 4.78)
  k.box(0, 2.04, 0, 3.75, 0.52, 1.85, ink)
  k.box(0, 2.36, 0, 3.8, 0.2, 1.88, sky)
  for (const side of [-1, 1]) {
    k.beam([side * 1.49, 2.32, -0.5], [side * 1.85, 4.23, -0.57], 0.093, graphite)
    k.box(side * 1.47, 2.02, 0.95, 0.43, 0.09, 0.05, mint)
  }
  const waves = [0.47, 0.86, 1.25].map((radius, i) => {
    const wave = new Part(k.node, `signal-${i}`)
    const band = new TorusGeometry(radius, 0.1, 6, 22, 1.72)
    wave.shape(band, 0, 3.06, 0, 1, 1, 1, blue, 0, 0, half - 0.86)
    return wave.build()
  })
  k.shape(k.round, 0, 3.12, 0, 0.21, 0.21, 0.21, blue)
  const panel = sign(k.node, 0, 0.95, -0.57, 3.13, 0.77)
  return (t, result) => {
    waves.forEach((wave, i) => { wave.visible = result !== 'bad' && (t * 2.4) % 4.3 > i })
    panel(result === 'good' ? '设备隔离' : result === 'bad' ? '服务中断' : 'Wi-Fi', '', result === 'bad' ? red : green)
  }
}

function bloodLab(k: Part): Animate {
  desk(k)
  k.box(-1.51, 2.84, -0.1, 1.96, 2.12, 1.55, blue)
  k.box(-1.51, 3.9, -0.1, 2.03, 0.17, 1.69, trim)
  k.box(-1.51, 2.41, 0.69, 1.58, 0.19, 0.09, ink)
  const screen = sign(k.node, -1.51, 3.21, 0.7, 1.71, 0.82)
  for (const y of [1.89, 2.6]) k.box(0.99, y, 0.11, 2.65, 0.18, 1.45, steel)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = i * 0.61 + 0.08, z = j * 0.72 - 0.25
    k.shape(k.rod, x, 2.67, z, 0.19, 1.38, 0.19, trim)
    k.shape(k.rod, x, 2.19, z, 0.2, 0.38, 0.2, coral)
    k.shape(k.rod, x, 3.32, z, 0.22, 0.3, 0.22, (i + j) % 2 ? coral : gold)
  }
  const slip = new Part(k.node, 'lab-paper')
  slip.box(-1.51, 2.12, 1, 1.26, 0.88, 0.05, trim, 0, -0.72)
  slip.box(-1.51, 2.17, 1, 1.05, 0.18, 0.059, jade, 0, -0.72)
  slip.build()
  return (_, result) => {
    slip.node.visible = result === 'good'
    screen(slip.node.visible ? '纸单签收' : '待回传', '', slip.node.visible ? green : red)
  }
}

function video(k: Part): Animate {
  k.box(0, 0.19, 0, 4.39, 0.38, 2.32, graphite)
  k.box(0, 1.14, -0.17, 0.84, 1.91, 0.59, steel)
  k.box(0, 3.12, 0, 5.44, 3.33, 0.38, graphite)
  k.box(0, 4.89, 0.07, 1.1, 0.38, 0.43, ink)
  k.shape(k.rod, 0, 4.89, 0.35, 0.14, 0.14, 0.14, sky, 0, half)
  k.box(0, 3.21, 0.19, 5.13, 2.8, 0.094, blue)
  const feed = new Part(k.node, 'video-call')
  feed.shape(feed.round, -1.38, 3.95, 0.27, 0.48, 0.45, 0.18, trim)
  feed.shape(feed.round, -1.38, 2.99, 0.27, 0.91, 0.46, 0.18, trim)
  const points = [-0.19, 0.3, 0.64, 0.99, 1.32, 1.65, 2.14]
  const signal = [3.46, 3.46, 3.82, 2.89, 4.1, 3.46, 3.46]
  for (let i = 1; i < points.length; i++)
    feed.beam([points[i - 1], signal[i - 1], 0.34], [points[i], signal[i], 0.34], 0.06, mint)
  feed.build()
  const glitch = new Part(k.node, 'signal-loss')
  for (let i = 0; i < 5; i++) glitch.box(i % 2 ? 0.81 : -0.99, 2.98 + 0.26 * i, 0.58, 2.82, 0.16, 0.06, i % 2 ? sky : steel)
  glitch.build()
  const status = sign(k.node, 0, 2.07, 0.36, 5.16, 0.73)
  return (t, result) => {
    glitch.node.visible = result !== 'good' && Math.sin(t * 8) > -0.44
    feed.node.visible = result !== 'bad'
    status(`远程会诊 · ${result === 'good' ? '正常' : result === 'bad' ? '中断' : '卡顿'}`, '', result === 'good' ? green : red)
  }
}

function printer(k: Part): Animate {
  k.box(0, 1.34, 0, 3.4, 2.68, 2.45, trim)
  k.box(0, 2.85, 0, 3.59, 0.48, 2.56, steel)
  k.box(0, 3.41, -0.65, 3.3, 0.85, 1.21, graphite)
  k.box(0, 3.86, -0.57, 3.54, 0.17, 1.69, trim)
  k.box(0, 3.28, 0.47, 2.41, 0.06, 1.14, trim)
  for (const y of [0.71, 1.51, 2.31]) {
    k.box(0, y, 1.25, 3.12, 0.58, 0.1, 0xc9dcd7)
    k.box(0, y + 0.11, 1.32, 1.29, 0.12, 0.09, graphite)
  }
  const plug = new Part(k.node, 'unknown-adapter')
  plug.box(-2.11, 0.29, 0.73, 0.7, 0.57, 0.92, coral)
  plug.beam([-1.7, 1.57, 0.43], [-2.1, 1.46, 0.66], 0.07, gold)
  plug.beam([-2.1, 1.46, 0.66], [-2.11, 0.54, 0.73], 0.07, gold)
  plug.build()
  const label = sign(k.node, 0, 2.87, 1.3, 2.29, 0.42)
  return (_, result) => {
    plug.node.visible = result !== 'good'
    label(result === 'good' ? '端口已隔离' : '自助打印', '', navy)
  }
}

function inspection(k: Part, fleet: boolean): Animate {
  k.box(0, 0.91, 0, 3.74, 1.82, 2.41, steel)
  k.box(0, 0.37, 0, 3.95, 0.74, 2.65, graphite)
  for (let i = -4; i <= 4; i++) k.box(i * 0.35, 0.97, 1.22, 0.19, 0.32, 0.07, ink)
  k.box(0, 1.68, 1.07, 3.95, 0.31, 1.13, trim, 0, 0.27)
  for (let i = -2; i <= 2; i++) k.shape(k.rod, i * 0.62, 1.9, 1.1, 0.18, 0.16, 0.18, i === 2 ? coral : graphite, 0, 0.27)
  k.box(0, 3.35, -0.16, 3.94, 2.75, 1.48, fleet ? jade : orange)
  k.box(0, 3.36, 0.58, 3.48, 2.32, 0.2, graphite)
  const display = sign(k.node, 0, 3.36, 0.7, 3.26, 2.13)
  return (_, result) => {
    const ok = result === 'good'
    if (fleet) display('温控采集', ok ? '边界已核验' : '长度待核', ok ? green : navy)
    else display('工控站', ok ? '加固已验' : '运行中断', ok ? green : '#17529f')
  }
}

function battery(k: Part, fleet: boolean): Animate {
  k.box(0, 0.82, 0, 5.48, 1.64, 3.02, graphite)
  for (let i = -6; i <= 6; i++) k.shape(k.rod, i * 0.41, 1.66, 0, 0.18, 2.99, 0.18, steel, 0, half)
  for (const side of [-1, 1]) {
    k.box(0, 1.52, side * 1.53, 5.62, 0.27, 0.22, gold)
    k.box(side * 2.42, 2.49, -0.12, 0.28, 2.63, 0.73, orange)
  }
  k.box(0, 3.86, -0.12, 5.21, 0.35, 0.82, orange)
  k.box(0, 3.53, -0.12, 1.18, 0.4, 0.74, ink)
  const pack = new Part(k.node, 'pack')
  pack.box(0, 1.98, 0, 3.55, 0.31, 2.35, ink)
  for (let i = -3; i <= 3; i++) for (const row of [-1, 1]) {
    pack.box(i * 0.47, 2.39, row * 0.54, 0.42, 0.64, 1, i % 2 ? blue : jade)
    for (const polarity of [-1, 1]) pack.box(i * 0.47, 2.74, row * 0.54 + polarity * 0.29, 0.22, 0.1, 0.19, polarity > 0 ? gold : trim)
  }
  pack.build()
  const label = sign(k.node, 0, 0.83, 1.53, 4.61, 0.93)
  return (t, result) => {
    pack.node.position.x = result === 'good' ? Math.sin(t * 1.6) * 0.42 : 0
    label(fleet ? result === 'good' ? '500 / 500' : '已检 180 台' : result === 'good' ? '300 块已复核' : '300 块待核',
      '', result === 'good' ? green : navy, yellow)
  }
}

function car(k: Part): Animate {
  const paint = 0x259e95
  k.box(0, 0.1, 0, 4.73, 0.2, 6.16, steel)
  for (const x of [-2.18, 2.18]) k.box(x, 0.22, 0, 0.14, 0.05, 5.98, gold)
  const body = new Part(k.node, 'electric-car')
  body.node.rotation.y = -0.22
  body.box(0, 1.17, 0, 3.04, 0.92, 5.61, paint)
  body.box(0, 0.82, 0, 3.1, 0.27, 5.71, graphite)
  body.box(0, 1.74, 0, 2.89, 0.32, 5.3, paint)
  body.box(0, 2.13, -0.27, 2.68, 1.04, 3.09, graphite)
  body.box(0, 2.18, 1.19, 2.63, 1.32, 0.17, 0x3d606c, 0, -0.74)
  body.box(0, 2.68, -0.45, 2.75, 0.15, 2.76, paint)
  body.box(0, 2.77, -0.48, 2.18, 0.05, 2.12, graphite)
  for (const s of [-1, 1]) {
    body.box(s * 1.34, 2.17, -0.09, 0.08, 0.97, 0.13, paint)
    body.box(s * 1.49, 1.81, 0.91, 0.51, 0.26, 0.29, paint)
    body.box(s * 1.03, 1.49, 2.83, 0.73, 0.23, 0.1, 0xffffc1)
    body.box(s * 1.06, 1.31, -2.83, 0.71, 0.37, 0.14, coral)
    for (const z of [-1.81, 1.81]) {
      body.shape(body.rod, s * 1.46, 0.82, z, 0.6, 0.39, 0.6, graphite, 0, 0, half)
      body.shape(body.rod, s * 1.68, 0.82, z, 0.35, 0.06, 0.35, trim, 0, 0, half)
    }
  }
  body.build()
  const label = sign(body.node, 0, 1.19, 2.85, 1.64, 0.53)
  return (_, result) => label(result === 'good' ? '复检通过' : result === 'bad' ? '召回' : '待装船', '', result === 'bad' ? red : green)
}

function imaging(k: Part): Animate {
  const screen = terminal(k)
  const lock = new Part(k.node, 'locked')
  lock.shape(new TorusGeometry(0.42, 0.11, 6, 20), 0, 3.74, 0.13, 1, 1, 1, trim)
  lock.box(0, 3.11, 0.14, 1.34, 1.05, 0.25, gold)
  lock.shape(lock.rod, 0, 3.25, 0.29, 0.14, 0.07, 0.14, graphite, 0, half)
  lock.box(0, 3.06, 0.29, 0.12, 0.27, 0.07, graphite)
  lock.build()
  const film = new Part(k.node, 'images')
  for (const x of [-0.96, 0.96]) {
    film.shape(film.rod, x, 3.3, 0, 0.83, 0.12, 0.83, steel, 0, half)
    for (const dx of [-0.31, 0.31]) film.shape(film.round, x + dx, 3.37, 0.09, 0.27, 0.5, 0.09, graphite)
    film.shape(film.round, x, 2.88, 0.09, 0.18, 0.16, 0.07, trim)
  }
  film.build()
  return (t, result) => {
    const ok = result === 'good'
    screen('', '', ok ? navy : red)
    lock.node.visible = !ok
    lock.node.rotation.z = Math.sin(t * 6) * 0.026
    film.node.visible = ok
  }
}

function vault(k: Part): Animate {
  k.box(0, 2.11, 0, 3.82, 4.22, 2.88, graphite)
  k.box(0, 2.09, 1.45, 3.48, 3.89, 0.2, steel)
  for (const y of [0.88, 2.46]) k.shape(k.rod, -1.67, y, 1.6, 0.13, 0.63, 0.13, ink)
  k.shape(k.rod, 0, 1.8, 1.65, 1.09, 0.25, 1.09, ink, 0, half)
  k.shape(new TorusGeometry(0.83, 0.093, 6, 26), 0, 1.8, 1.87, 1, 1, 1, trim)
  for (const rot of [0, Math.PI / 3, -Math.PI / 3]) k.box(0, 1.8, 1.88, 1.6, 0.11, 0.14, trim, 0, 0, rot)
  k.shape(k.rod, 0, 1.8, 1.99, 0.25, 0.17, 0.25, gold, 0, half)
  const label = sign(k.node, 0, 3.45, 1.59, 3.14, 0.91)
  return (_, result) => label(result === 'good' ? '冷备已恢复' : '23:00 冷备', '', result === 'good' ? green : navy, yellow)
}

function alarm(k: Part): Animate {
  const disk = new CylinderGeometry(1, 1, 1, 24)
  for (const [y, r, h, color] of [[0.2, 2.22, 0.4, graphite], [1.22, 2, 1.86, blue], [2.21, 2.1, 0.24, ink], [2.45, 1.39, 0.3, steel]])
    k.shape(disk, 0, y, 0, r, h, r, color)
  const lamp = new Part(k.node, 'beacon')
  lamp.shape(disk, 0, 3.43, 0, 1.12, 1.73, 1.12, coral)
  lamp.shape(lamp.round, 0, 4.17, 0, 1.16, 0.57, 1.16, coral)
  for (const z of [-1.12, 1.12]) lamp.box(0, 3.43, z, 0.77, 1.6, 0.11, gold)
  lamp.build()
  const label = sign(k.node, 0, 1.28, 2.03, 3.2, 1.5)
  return (t, result) => {
    const blocked = result === 'good' || result === 'bad'
    lamp.node.rotation.y = blocked ? 0 : t * 2.7
    label('R-07', blocked ? '已阻断' : result === 'partial' ? '转人工' : '评测工单', blocked ? green : red)
  }
}

function display(k: Part, title: string, idle: string, good: string, bad: string): Animate {
  const screen = terminal(k)
  return (_, result) => screen(title, result === 'good' ? good : result === 'bad' ? bad : idle,
    result === 'good' ? green : result === 'bad' ? red : navy, yellow)
}

function checklist(k: Part, fleet: boolean): Animate {
  const sheet = new Part(k.node, 'checklist')
  sheet.node.position.set(0, 2.42, 0)
  sheet.node.rotation.x = -0.48
  sheet.box(0, 0, 0, 4.48, 4.62, 0.31, fleet ? blue : jade)
  sheet.box(0, 0, 0.2, 4.14, 4.27, 0.15, trim)
  sheet.box(0, 2.01, 0.37, 2.11, 0.47, 0.19, graphite)
  sign(sheet.node, 0, 1.12, 0.29, 3.92, 1.04)(fleet ? '装船清单' : '纸质登记', '', '#fffff1', navy)
  const stamp = sign(sheet.node, 0, -1.52, 0.29, 3.92, 0.79)
  for (let i = 0; i < 4; i++) {
    const y = 0.31 - i * 0.38
    sheet.box(-1.61, y, 0.3, 0.24, 0.23, 0.032, i % 2 ? gold : jade)
    sheet.box(0.21, y, 0.3, 2.77, 0.11, 0.032, steel)
  }
  sheet.build()
  k.box(0, 0.35, -0.4, 3.96, 0.7, 2.02, ink)
  k.box(0, 1.53, -0.38, 0.41, 2.22, 0.39, steel)
  return (_, result) => stamp(fleet ? '本批次 500 台' : result === 'good' ? '已登记' : '按原号登记', '', navy, yellow)
}

function isolation(k: Part): Animate {
  k.box(0, 0.63, 0, 5.35, 1.26, 2.83, graphite)
  k.box(0, 1.29, 0, 5.52, 0.13, 2.94, trim)
  for (const side of [-1, 1]) {
    k.box(side * 1.67, 2.29, 0, 1.64, 1.91, 1.94, ink)
    for (let i = 0; i < 3; i++) {
      k.box(side * 1.67, 1.64 + i * 0.53, 1.03, 1.37, 0.35, 0.19, steel)
      k.box(side * 1.67, 1.64 + i * 0.53, 1.14, 0.78, 0.13, 0.12, mint)
    }
    sign(k.node, side * 1.67, 0.65, 1.44, 1.73, 0.91)(side === -1 ? '副本' : '线上', '', navy, yellow)
  }
  const barrier = new Part(k.node, 'barrier')
  barrier.box(0, 2.76, 0, 0.19, 2.84, 2.86, gold)
  for (let i = 0; i < 4; i++) barrier.box(0, 1.74 + i * 0.67, 1.44, 0.24, 0.31, 0.09, graphite)
  barrier.build()
  return (_, result) => { barrier.node.visible = result !== 'bad' }
}

// Each entry follows the same evidence order as the three hotspot labels.
type Model = (k: Part) => Animate | void
export const devices: Record<CourseId, [Model, Model, Model]> = {
  1: [phone, mandate, k => rack(k, true)],
  2: [notice, mobile, wifi],
  3: [bloodLab, video, printer],
  4: [k => inspection(k, false), k => rack(k, false), k => battery(k, false)],
  5: [imaging, k => display(k, '样本研判', '13:00', '已处置', '定时破坏'), vault],
  6: [k => inspection(k, true), k => battery(k, true), car],
  9: [alarm, k => display(k, '内容审核', '异常放行', '阻断 93%', '阻断 94%'),
      k => display(k, '学习问答', '试用记录', '通过 88%', '通过 54%')],
}

export const workstations: Record<CourseId, [Model, Model, Model]> = {
  ...devices,
  1: [phone, isolation, k => rack(k, true)],
  5: [imaging, k => checklist(k, false), vault],
  6: [k => checklist(k, true), k => inspection(k, true), car],
  9: [
    k => display(k, '意图分类', '风险与学习', '已区分', '整类拦截'),
    k => display(k, '规则校验', '场景一致性', '已核验', '待核验'),
    k => display(k, '输出复核', '正常与拒答', '通过 88%', '通过 54%'),
  ],
}
