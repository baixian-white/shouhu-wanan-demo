import * as T from 'three'
import { Contact, Kit, TAU } from './kit.ts'

export const jade = 0x087563,
  ink = 0x173d40,
  gold = 0xfab452,
  trim = 0xfbf7ec
export const steel = 0x77918f,
  wood = 0xc58857,
  graphite = 0x283c46

export function group(parent: T.Group, name: string) {
  const node = new T.Group()
  node.name = name
  parent.add(node)
  return node
}

// Each moving or toggled part has its own instance batches and contact shadows.
export class Part extends Kit {
  base = new Contact()
  node: T.Group
  constructor(parent: T.Group, name: string) {
    super()
    this.node = group(parent, name)
  }
  build() {
    this.finish(this.node)
    if (this.base.points.length) this.base.finish(this.node)
    return this.node
  }

  plant(x: number, z: number, size = 1) {
    this.base.add(x, 0.026, z, 1.98 * size, 1.98 * size)
    this.shape(this.rod, x, 0.38 * size, z, 0.46 * size, 0.75 * size, 0.46 * size, trim)
    this.shape(this.rod, x, 0.71 * size, z, 0.49 * size, 0.1 * size, 0.49 * size, wood)
    for (let i = 0; i < 13; i++) {
      const a = (i * TAU) / 5.3,
        s = Math.sin(a),
        c = Math.cos(a)
      const r = (i < 7 ? 0.4 : 0.23) * size,
        y = (1.05 + i * 0.075) * size
      this.beam([x, 0.65 * size, z], [x + s * r, y, z + c * r], 0.025 * size, 0x377957)
      this.shape(
        this.leaf,
        x + s * r,
        y,
        z + c * r,
        0.21 * size,
        0.64 * size,
        0.12 * size,
        [0x388757, 0x67ab56, 0xadd259, 0x258559][i % 4],
        a,
        i < 7 ? 0.96 : 0.44,
      )
    }
  }

  // Give speaking actors a neck pivot while keeping background crowds batched.
  person(x: number, z: number, yaw: number, coat: number, style = 0, sitting = false, articulate = false, walking = false) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const point = (u: number, y: number, v: number) =>
      [x + u * cos + v * sin, y - (sitting ? 0.28 : 0), z + v * cos - u * sin] as const
    const hair = [0x282e38, 0x543930, 0x332b30, 0x676568][style % 4]
    const skin = [0xffc195, 0xd9986a, 0xf4b183][style % 3]
    const suit = style % 2 ? 0x374850 : 0x263547
    this.base.add(x, 0.033, z, 1.6, 1.2)
    for (const sign of [-1, 1]) {
      const u = sign * 0.14,
        offset = sitting ? 0.29 : 0
      if (walking) {
        const leg = new Part(this.node, sign<0 ? 'leftLeg' : 'rightLeg')
        leg.box(0,-.35,0,.19,.7,.215,suit)
        leg.box(0,-.67,.038,.21,.145,.31,graphite)
        leg.build().position.set(u,.75,0)
        const arm = new Part(this.node, sign<0 ? 'leftArm' : 'rightArm')
        arm.shape(arm.round,0,-.22,0,.12,.32,.13,coat)
        arm.shape(arm.round,0,-.52,.045,.108,.12,.11,skin)
        arm.build().position.set(sign*.33,1.39,0)
        continue
      }
      this.box(...point(u, 0.4 + offset * 0.48, offset), 0.19, sitting ? 0.52 : 0.71, 0.215, suit, yaw)
      if (sitting) this.box(...point(u, 0.76, 0.15), 0.2, 0.2, 0.46, suit, yaw)
      this.box(...point(u, 0.08 + offset, 0.038 + offset), 0.21, 0.145, 0.31, graphite, yaw)
      this.shape(this.round, ...point(sign * 0.32, 1.19, 0.065), 0.12, 0.295, 0.127, coat, yaw, -0.34)
      this.shape(this.round, ...point(sign * 0.32, 1.01, 0.225), 0.108, 0.105, 0.11, skin)
    }
    this.box(...point(0, 1.09, 0), 0.49, 0.655, 0.32, coat, yaw)
    this.shape(this.round, ...point(0, 1.4, 0), 0.325, 0.131, 0.18, coat, yaw)
    const joint = articulate ? new Part(this.node,'neck') : undefined
    const head = joint ?? this
    const at = joint ? (u:number, y:number, v:number)=>[u,y-1.41,v] as const : point
    const angle = joint ? 0 : yaw
    head.shape(head.round, ...at(0,1.685,0),.276,.304,.265,skin,angle)
    head.shape(head.round, ...at(0,1.818,-.05),.304,.239,.29,hair,angle)
    if (style%2) head.shape(head.round,...at(0,1.68,-.28),.15,.176,.15,hair)
    else head.box(...at(0,1.7,-.17),.49,.32,.2,hair,angle)
    for (const s of [-1,1]) head.box(...at(s*.102,1.67,.233),.034,.049,.039,hair,angle)
    if (joint) {
      joint.build().position.set(...point(0,1.41,0))
      joint.node.rotation.y = yaw
    }
    if (walking) return joint?.node
    if (!sitting) {
      this.box(...point(0.23, 1.085, 0.263), 0.35, 0.42, 0.046, trim, yaw, -0.33)
      this.box(...point(0.23, 1.175, 0.264), 0.228, 0.048, 0.047, jade, yaw, -0.33)
    } else {
      this.box(...point(0, 1.28, 0.17), 0.09, 0.31, 0.03, 0xc64338, yaw)
    }
    return joint?.node
  }
}

// Only the sign lettering is rasterised. Reuse the same surface across lesson changes.
export function sign(parent: T.Group, x: number, y: number, z: number, w: number, h: number, tilt = 0, yaw = 0) {
  const material = new T.MeshBasicMaterial({ toneMapped: false })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material)
  mesh.position.set(x, y, z)
  mesh.rotation.set(-tilt, yaw, 0, 'YXZ')
  parent.add(mesh)
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) {
    canvas.width = Math.min(1536, Math.round(w * 110))
    canvas.height = Math.round((canvas.width * h) / w)
    material.map = new T.CanvasTexture(canvas)
    material.map.colorSpace = T.SRGBColorSpace
    material.map.anisotropy = 4
  }
  let previous = ''
  return (title: string, subtitle = '', color = '#0a564c', foreground = '#ffffff') => {
    const key = [title, subtitle, color, foreground].join('|')
    if (key === previous) return
    previous = key
    mesh.name = subtitle ? `${title} · ${subtitle}` : title
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    ctx.fillStyle = color
    ctx.fillRect(0, 0, width, height)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const line = (content: string, size: number, center: number) => {
      ctx.font = `bold ${Math.round(height * size)}px "Microsoft YaHei", "PingFang SC", sans-serif`
      ctx.fillText(content, width / 2, height * center, width * 0.91)
    }
    ctx.fillStyle = foreground
    line(title, subtitle ? 0.41 : 0.68, subtitle ? 0.315 : 0.53)
    if (subtitle) line(subtitle, 0.276, 0.758)
    material.map!.needsUpdate = true
  }
}

export function floor(k: Part, light=0xe4eadd, shade=0xe6e8dd, grout=0xacc7bc) {
  k.box(0, -0.37, 0, 21.86, 0.38, 13.86, ink)
  k.box(0, -0.179, 0, 21.92, 0.063, 13.92, wood)
  k.box(0, -0.088, 0, 22, 0.15, 14, grout)
  for (let x = -10; x <= 10; x += 2) {
    for (let z = -6; z <= 6; z += 2) {
      k.box(x, -0.013, z, 1.983, 0.026, 1.983, (x + z) % 4 ? light : shade)
    }
  }
}

// Sloped reading stand, with page tabs and a bound folio. Coordinates also drive picking.
export function readingStand(k: Part, x: number, z: number, title: string) {
  k.base.add(x, 0.021, z, 4.14, 2.99)
  k.box(x, 0.12, z, 2.41, 0.23, 1.49, ink)
  k.box(x, 0.83, z, 2.18, 1.27, 1.17, wood)
  k.box(x, 1.52, z, 2.58, 0.2, 1.7, jade, 0, 0.25)
  k.box(x, 1.68, z, 1.76, 0.15, 1.28, trim, 0, 0.25)
  k.box(x - 0.81, 1.71, z, 0.19, 0.17, 1.3, 0x276285, 0, 0.25)
  for (let i = 0; i < 4; i++) {
    k.box(x, 1.87 - i * 0.052, z - 0.36 + i * 0.2, i ? 1.14 : 0.68, 0.03, 0.063, i ? steel : jade, 0, 0.25)
  }
  k.box(x + 0.76, 1.73, z + 0.23, 0.48, 0.065, 0.2, gold, 0, 0.25)
  sign(k.node, x, 0.86, z + 0.6, 2.12, 0.71)(title, '', '#155d65')
}
