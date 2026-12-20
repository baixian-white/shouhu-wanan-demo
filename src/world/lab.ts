import type { Group } from 'three'
import { floor, gold, graphite, group, ink, jade, Part, sign, steel, trim, wood } from './hallKit.ts'
import type { HallState, Target } from './scene.ts'

const blue = 0x307fa7, mint = 0x76dec1, red = 0xc94935
const targets: Target[] = [
  { id: 'parameters', center: [-4.75, 2.21, -0.41], size: [6.08, 4.38, 6.68] },
  { id: 'authorization', center: [4.75, 2.21, -0.41], size: [6.08, 4.38, 6.68] },
  { id: 'test', center: [0, 1.38, 4.54], size: [5.04, 2.76, 3.2] },
  { id: 'editor', face: [-8.20,1.54,6.33], center: [-7.7, 1.32, 5.01], size: [3.07, 2.64, 2.58] },
]

function workshop(k: Part) {
  floor(k,0x7290a1,0x7e9aa9,0x4c6573)
  for (const side of [-1,1]) {
    k.box(side*10.41,.036,-.22,.16,.062,12.34,mint)
    k.box(side*9.14,7.14,-5.1,3.13,.19,2.23,graphite)
    k.box(side*9.14,7.14,-3.97,2.96,.086,.055,mint)
    for(let j=0;j<9;j++) k.box(side*(7.53+j*.36),.032,2.36,.19,.028,.45,j%2?gold:ink,.42)
  }
  k.box(0, 3.71, -6.8, 22, 7.42, 0.4, trim)
  k.box(0, 7.49, -6.65, 22.02, 0.22, 0.65, ink)
  k.box(0, 2.07, -6.44, 21.94, 4.14, 0.33, 0x8dc7bb)
  for (let i = -6; i <= 6; i++) k.box(i * 1.69, 2.07, -6.24, 0.065, 4.14, 0.1, steel)
  k.box(0, 5.76, -6.36, 14.1, 3.09, 0.51, graphite)
  k.box(0, 4.2, -6.33, 14.19, 0.11, 0.64, gold)
  for (const side of [-1, 1]) {
    const x = 9.13 * side
    k.box(x, 3.44, -5.12, 2.91, 6.88, 2.1, ink)
    k.box(x, 6.94, -5.12, 3.01, 0.16, 2.18, steel)
    for (let j = 0; j < 9; j++) {
      const y = 0.62 + j * 0.69
      k.box(x, y, -4.02, 2.52, 0.56, 0.18, graphite)
      for (let i = 0; i < 7; i++) k.box(x - 0.93 + i * 0.2, y, -3.92, 0.08, 0.32, 0.04, steel)
      for (const dx of [0.69, 0.97]) k.box(x + dx, y, -3.91, 0.16, 0.12, 0.06, j % 3 ? mint : gold)
    }
    k.base.add(x, 0.018, -5.01, 5.8, 4.8)
    k.plant(side * 10.06, 2.68, 1.06)
    const operator = new Part(k.node, 'development-workstation')
    operator.node.position.set(side < 0 ? -7.7 : 8.54, 0, 5.01)
    operator.node.rotation.y = -side * 0.55
    operator.node.scale.setScalar(0.91)
    operator.box(0, 1.14, -0.19, 3.39, 0.15, 1.52, wood)
    operator.box(0, 1.23, -0.19, 3.42, 0.055, 1.55, trim)
    for (const dx of [-1.38, 1.38]) operator.box(dx, 0.53, -0.19, 0.22, 1.06, 1.32, steel)
    operator.box(0, 1.57, -0.52, 0.2, 0.61, 0.23, graphite)
    operator.box(0, 2.12, -0.49, 2.17, 1.29, 0.17, ink, 0, -0.1)
    operator.box(0, 2.11, -0.39, 1.98, 1.12, 0.035, 0x203949, 0, -0.1)
    for (let n = 0; n < 6; n++) {
      const indent = (n % 3) * 0.13
      const y = 2.55 - n * 0.173
      operator.box(-0.69 + indent, y, -0.403 + n * 0.017, 0.33, 0.071, 0.03, n % 2 ? gold : mint)
      operator.box(-0.06 + indent, y, -0.403 + n * 0.017, 0.58 + (n % 2) * 0.18, 0.062, 0.03, 0x84b9d4)
    }
    operator.box(0, 1.3, 0.27, 1.43, 0.08, 0.42, graphite)
    for (let n = 0; n < 3; n++) operator.box(0, 1.35, 0.14 + n * 0.11, 1.28, 0.03, 0.062, steel)
    operator.base.add(0, 0.023, 0, 5.8, 3)
    operator.person(side * 1.23, 0.95, -side * 2.23, side < 0 ? blue : jade, side < 0 ? 0 : 1)
    operator.build()
  }
  // Twin rails carry the two simulated records through independent checks.
  k.base.add(0, 0.028, -0.69, 32, 10)
  k.box(0, 0.62, -0.72, 18.98, 1.24, 5.21, ink)
  k.box(0, 1.25, -0.72, 19.49, 0.16, 5.45, wood)
  k.box(0, 1.4, -0.72, 19.37, 0.15, 5.41, trim)
  for (const z of [-0.52, 0.94]) {
    k.box(0, 1.53, z, 18.89, 0.12, 1.23, graphite)
    for (const side of [-1, 1]) k.box(0, 1.62, z + side * 0.57, 18.98, 0.11, 0.09, steel)
    for (let i = -11; i <= 11; i++) k.box(i * 0.79, 1.6, z, 0.09, 0.04, 0.82, steel)
  }
}

function device(k: Part, x: number, title: string, color: number) {
  const left = x < 0
  k.box(x, 2.89, -2.4, 5.53, 2.82, 1.33, color)
  k.box(x, 2.93, -1.71, 5.2, 2.48, 0.16, graphite)
  for (const dx of [-2.56, 2.56]) k.box(x + dx, 2.87, -1.59, 0.09, 2.36, 0.18, trim)
  if (left) {
    for (const s of [-1, 1]) {
      k.box(x + s * 1.42, 2.95, -1.57, 0.22, 1.68, 0.22, gold)
      for (const y of [2.21, 3.69]) k.box(x + s * 1.15, y, -1.57, 0.71, 0.22, 0.22, gold)
    }
    for (let i = -1; i <= 1; i++) k.box(x + i * 0.59, 2.95, -1.56, 0.44, 0.64, 0.2, mint)
  } else {
    k.box(x, 3.81, -1.53, 1.22, 0.21, 0.17, trim)
    for (const s of [-1, 1]) k.box(x + s * 0.52, 3.47, -1.53, 0.2, 0.71, 0.17, trim)
    k.box(x, 2.7, -1.5, 1.89, 1.15, 0.28, gold)
    k.shape(k.rod, x, 2.81, -1.34, 0.18, 0.08, 0.18, graphite, 0, Math.PI / 2)
    k.box(x, 2.61, -1.33, 0.14, 0.36, 0.07, graphite)
  }
  for (const z of [-1.31, 1.73]) {
    k.box(x, 2.11, z, 0.58, 1.29, 0.33, color)
    k.box(x, 2.8, z, 0.68, 0.17, 0.43, ink)
  }
  const bridge = new Part(k.node, left ? 'parameter-scanner' : 'ownership-scanner')
  bridge.box(x, 2.75, 0.21, 0.45, 0.16, 2.91, mint)
  for (const z of [-0.52, 0.94]) bridge.box(x, 2.64, z, 0.51, 0.11, 0.8, gold)
  const scanner = bridge.build()
  k.box(x, 0.95, 2.46, 5.99, 1.64, 0.2, color, 0, -0.49)
  const display = sign(k.node, x, 1.01, 2.57, 5.8, 1.49, 0.49)
  return (enabled: boolean, status?: string) => {
    scanner.visible = enabled
    display(title, status ?? (enabled ? '已部署' : '未部署'), enabled ? '#086554' : '#455c65')
  }
}

function sample(parent: Group, id: string, z: number, color: number) {
  const card = new Part(parent, `${id}-flow`)
  card.box(0, 1.74, z, 1.87, 0.25, 1, color)
  sign(card.node, 0, 1.88, z, 1.69, 0.9, Math.PI / 2)(id==='F01'?'周明':'陈先生', '', color === red ? '#a63d29' : '#086554')
  const body = card.build()
  body.traverse(child => { child.castShadow = false })
  return body
}

export function buildLab(parent: Group) {
  const node = group(parent, 'lab')
  const k = new Part(node, 'test-bench')
  workshop(k)
  const headline = sign(node, 0, 5.77, -6.08, 13.69, 2.78)
  const parameters = device(k, -4.75, '参数化查询', blue)
  const authorization = device(k, 4.75, '服务端权限隔离', jade)
  const own = sample(node, 'F01', -0.52, jade)
  const other = sample(node, 'F02', 0.94, red)
  k.box(0, 0.57, 5.18, 4.78, 1.14, 1.9, ink)
  k.base.add(0, 0.03, 5.18, 8.67, 4.79)
  k.box(0, 1.18, 5.18, 4.97, 0.15, 2.03, wood)
  k.box(0, 1.54, 5.18, 4.82, 1.97, 0.27, graphite, 0, -1.13)
  const panel = sign(node, 0, 1.68, 5.25, 4.52, 1.76, 1.13)
  k.build()
  return {
    node, targets,
    update(t: number, state: HallState) {
      const { parameters: fixed, authorization: checked, passed, attempt, webReview } = state
      const both = fixed && checked
      const accepted = !!(passed && both)
      const rejected = !both && ((fixed && attempt === 'parameters') || (checked && attempt === 'authorization'))
      const reported = webReview === 'released' || webReview === 'accepted'
      const result = webReview && (reported ? '复测通过' : '复测中')
      parameters(!!fixed || reported, result)
      authorization(!!checked || reported, result)
      own.visible = other.visible = accepted
      if (accepted) {
        const x = (t % 5) * 3.4 - 8.5
        own.position.x = x
        other.position.x = Math.min(x, 3.35)
        headline('双防线验收通过', '仅返回本人  ·  他人记录已拦截', '#086554')
        panel('回归测试通过', '待上线审批')
      } else if (webReview) {
        headline('技术验收室', webReview === 'released' ? '复测报告已送达' : '医保自助查询暂停')
        panel('医保查询', webReview === 'assigned' ? '校园实训' : webReview === 'returned' ? '等待报告' : '待验收')
      } else if (rejected) {
        headline('单项验收未通过', fixed ? '记录归属未核验' : '查询含义未固定', '#943b2c')
        panel('禁止上线', '防线不完整', '#943b2c')
      } else {
        const progress = both ? '双防线已部署  ·  待验收'
          : fixed ? '待部署服务端权限隔离' : checked ? '待部署参数化查询' : '测试环境  ·  等待部署'
        headline('应急开发实验室', progress)
        panel('技术验收', both ? '待验收' : `部署 ${fixed || checked ? 1 : 0} / 2`, both ? '#0a564c' : '#455c65')
      }
    },
  }
}
