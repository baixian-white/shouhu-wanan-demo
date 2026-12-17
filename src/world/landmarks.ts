import * as T from 'three'

const cream = 0xfff3d9,
  white = 0xfffdf3,
  stone = 0xd7cfba,
  pavement = 0xede5ce
const ink = 0x233f49,
  tile = 0x425964,
  jade = 0x167869,
  glass = 0x398d92,
  sky = 0x79bfbb
const brass = 0xe9ad4b,
  red = 0xe14031,
  lawn = 0x85bb70,
  leaf = 0x409367
const sides = [-1, 1],
  turn = Math.PI * 2
type Point = [number, number, number]

// Individual pieces stay editable until the city batches each building and its removable roof.
class Model {
  root = new T.Group()
  cube = new T.BoxGeometry()
  tube = new T.CylinderGeometry(1, 1, 1, 12)
  ball = new T.DodecahedronGeometry(1)
  materials = new Map<number, T.MeshLambertMaterial>()

  part(shape: T.BufferGeometry, color: number, x: number, y: number, z: number, w = 1, h = 1, d = 1) {
    if (!this.materials.has(color)) this.materials.set(color, new T.MeshLambertMaterial({ color }))
    const mesh = new T.Mesh(shape, this.materials.get(color)!)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    mesh.castShadow = mesh.receiveShadow = true
    this.root.add(mesh)
    return mesh
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    return this.part(this.cube, color, x, y, z, w, h, d)
  }

  post(x: number, y: number, z: number, radius: number, h: number, color: number) {
    return this.part(this.tube, color, x, y, z, radius, h, radius)
  }

  bar(a: Point, b: Point, radius: number, color: number) {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const rod = this.post((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, radius, v.length(), color)
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  }

  relief(points: number[][], x: number, y: number, z: number, depth: number, color: number) {
    const outline = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b)))
    const geo = new T.ExtrudeGeometry(outline, { bevelEnabled: false, depth })
    return this.part(geo, color, x, y, z)
  }

  tree(x: number, z: number, size = 1, color = leaf) {
    this.post(x, 0.88 * size, z, 0.105 * size, 1.55 * size, 0x76513d)
    this.part(this.ball, color, x, 1.79 * size, z, 0.83 * size, 1.07 * size, 0.79 * size)
    this.part(
      this.ball,
      color === leaf ? 0x76b757 : 0xf5b44d,
      x + 0.32 * size,
      2.2 * size,
      z,
      0.54 * size,
      0.65 * size,
      0.57 * size,
    )
  }

  person(x: number, z: number, color: number, y = 0.12) {
    this.box(x, y + 0.13, z, 0.135, 0.26, 0.12, ink)
    this.post(x, y + 0.38, z, 0.113, 0.29, color)
    this.part(this.ball, 0xfac893, x, y + 0.6, z, 0.103, 0.117, 0.105)
    this.part(this.ball, 0x49372f, x, y + 0.653, z - 0.022, 0.11, 0.085, 0.103)
  }
}

function car(m: Model, x: number, z: number, color: number, ambulance = false) {
  const d = ambulance ? 2.31 : 1.65
  m.box(x, 0.42, z, 0.79, 0.34, d, color)
  m.box(x, 0.65, z - 0.05, 0.7, 0.26, d - 0.62, ink)
  m.box(x, 0.79, z - 0.06, 0.68, 0.07, d - 0.78, color)
  for (const s of sides) {
    m.box(x + s * 0.26, 0.46, z + d / 2, 0.18, 0.11, 0.05, cream)
    for (const t of sides) m.post(x + 0.39 * s, 0.29, z + t * d * 0.31, 0.158, 0.09, ink).rotation.z = Math.PI / 2
  }
  if (ambulance) {
    m.box(x, 0.75, z - 0.38, 0.84, 0.74, 1.51, white)
    m.box(x, 0.54, z - 0.38, 0.88, 0.12, 1.54, red)
    m.box(x, 0.85, z - 0.38, 0.88, 0.12, 0.4, red)
    m.box(x, 0.85, z - 0.38, 0.88, 0.4, 0.12, red)
    m.box(x, 1.18, z + 0.19, 0.6, 0.15, 0.19, 0x2878c4)
  }
}

function star(m: Model, x: number, y: number, z: number, radius: number, angle = 0) {
  m.relief(
    Array.from({ length: 10 }, (_, i) => {
      const a = (i * turn) / 10 + angle
      const r = i % 2 ? radius * 0.382 : radius
      return [Math.sin(a) * r, Math.cos(a) * r]
    }),
    x,
    y,
    z,
    0.014,
    0xffdf54,
  )
}

function flag(m: Model, x: number, z: number) {
  m.box(x, 0.25, z, 0.84, 0.28, 0.84, stone)
  m.box(x, 0.43, z, 0.54, 0.16, 0.54, white)
  m.post(x, 3.34, z, 0.053, 5.8, 0xeae8da)
  m.part(m.ball, brass, x, 6.3, z, 0.106, 0.106, 0.106)
  m.box(x + 1.14, 5.4, z, 2.22, 1.48, 0.052, 0xf22920)
  const cx = x + 0.4,
    cy = 5.77
  star(m, cx, cy, z + 0.027, 0.222)
  for (const [dx, dy] of [
    [5, 3],
    [7, 1],
    [7, -2],
    [5, -4],
  ]) {
    star(m, cx + dx * 0.074, cy + dy * 0.074, z + 0.027, 0.074, Math.atan2(-dx, -dy))
  }
}

// Two slopes per face let the ridges of the hip roof turn up at each corner.
function civicRoof() {
  const m = new Model()
  m.root.name = 'roof'
  m.box(0, 7.21, -1.2, 21.65, 0.36, 12.6, 0x82523c)
  m.box(0, 7.36, -1.2, 22.05, 0.14, 13, brass)
  m.box(0, 7.46, -1.2, 22.4, 0.19, 13.34, ink)
  const vertices: number[] = []
  function panel(a: Point, b: Point, c: Point, d?: Point) {
    const upward = (b[2] - a[2]) * (c[0] - a[0]) > (b[0] - a[0]) * (c[2] - a[2])
    if (upward) vertices.push(...a, ...b, ...c)
    else vertices.push(...a, ...c, ...b)
    if (d) panel(a, c, d)
  }
  for (const s of sides) {
    const ridge: Point = [s * 6.5, 9.8, -1.2]
    const bends: Point[] = [],
      ends: Point[] = []
    for (const t of sides) {
      const bend: Point = [s * 9.55, 8.24, -1.2 + t * 4.34],
        end: Point = [s * 11.52, 7.8, -1.2 + t * 6.98]
      const mid: Point = [0, 8.07, bend[2]],
        tip: Point = [0, 7.48, end[2]]
      bends.push(bend)
      ends.push(end)
      panel([0, 9.8, -1.2], ridge, bend, mid)
      panel(mid, bend, end, tip)
      m.bar(ridge, bend, 0.108, ink)
      m.bar(bend, end, 0.108, ink)
      m.bar(end, tip, 0.093, tile)
      m.bar(end, [s * 11.75, 8.02, end[2] + t * 0.17], 0.102, ink)
      for (let i = 1; i < 18; i++) {
        const f = i / 18
        const knee: Point = [bend[0] * f, 8.095 + 0.17 * f, bend[2]]
        m.bar([ridge[0] * f, 9.8, -1.2], knee, 0.032, 0x627580)
        m.bar(knee, [end[0] * f, 7.5 + 0.32 * f, end[2]], 0.032, 0x627580)
      }
    }
    panel(ridge, bends[0], bends[1])
    panel(bends[0], ends[0], ends[1], bends[1])
    m.bar(ends[0], ends[1], 0.095, ink)
    m.bar(ridge, [s * 7.1, 9.94, -1.2], 0.125, tile)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.computeVertexNormals()
  m.part(geo, tile, 0, 0, 0)
  m.bar([-6.5, 9.8, -1.2], [6.5, 9.8, -1.2], 0.164, ink)
  return m.root
}

function civic(m: Model) {
  m.box(0, 0.46, -1.25, 20.2, 0.7, 11.9, stone)
  m.box(0, 0.84, -1.25, 20.42, 0.12, 12, cream)
  for (let i = 0; i < 5; i++) m.box(0, 0.19 + i * 0.154, 6.31 - i * 0.347, 10.3 - i * 0.12, 0.16, 0.36, white)
  m.box(0, 3.62, -1.9, 18.6, 5.44, 9.2, glass)
  for (let floor = 0; floor < 4; floor++) {
    const y = 1 + floor * 1.35
    m.box(0, y, -1.9, 18.72, 0.17, 9.32, ink)
    m.box(0, y + 0.19, -1.9, 18.78, 0.16, 9.36, sky)
  }
  for (let i = -8; i <= 8; i++) m.box(i * 1.08, 3.6, 2.77, 0.083, 5.4, 0.155, 0xb8d3bc)
  m.box(0, 1.84, 2.93, 4.5, 1.88, 0.34, ink)
  for (const x of [-1.5, -0.5, 0.5, 1.5]) m.box(x, 1.79, 3.12, 0.89, 1.73, 0.05, sky)
  m.box(0, 2.93, 3.43, 5.53, 0.22, 1.7, brass)
  m.box(0, 3.09, 3.43, 5.65, 0.14, 1.83, cream)
  for (const s of sides) {
    for (const z of [-6.17, -4.21, -2.25, -0.29, 1.67]) m.box(s * 9.31, 3.6, z, 0.53, 5.46, 0.49, cream)
    for (const x of [2.02, 3.94, 5.86, 7.78, 9.36]) {
      m.box(s * x, 3.57, 4.13, 0.52, 5.34, 0.59, white)
      m.box(s * x, 1.08, 4.13, 0.72, 0.44, 0.8, cream)
      m.box(s * x, 5.99, 4.13, 0.78, 0.46, 0.84, cream)
      m.box(s * x, 6.2, 4.13, 0.93, 0.14, 0.94, brass)
    }
    m.box(s * 9.24, 3.66, -1.29, 0.74, 5.52, 11.06, cream)
    m.box(s * 9.28, 3.66, -1.35, 0.78, 4.6, 8.31, glass)
    for (const z of [-5, -3, -1, 1, 2.66]) m.box(s * 9.67, 3.67, z, 0.26, 5.36, 0.21, white)
    m.box(s * 5.17, 0.71, 5.53, 0.34, 0.36, 2.28, stone).rotation.x = 0.396
    m.box(s * 7.94, 0.25, 6.73, 4.65, 0.28, 3.6, white)
    m.box(s * 7.94, 0.42, 6.73, 4.41, 0.14, 3.38, lawn)
    m.box(s * 7.92, 0.63, 7.95, 3.97, 0.39, 0.53, leaf)
    m.box(s * 7.92, 0.78, 7.95, 3.68, 0.175, 0.4, red)
    for (const z of [-6.7, -3.68, -0.66, 2.36, 5.38, 8.08]) m.tree(s * 10.88, z, 0.94)
    m.tree(s * 8.88, 6.17, 1.07)
    for (let i = 0; i < 4; i++) m.box(s * (0.75 + i * 1.5), 0.123, 7.79, 1.41, 0.014, 2.37, stone)
  }
  m.box(0, 6.62, -1.22, 20.28, 0.84, 11.95, cream)
  m.box(0, 6.37, -1.22, 20.51, 0.145, 12.08, stone)
  m.box(0, 6.99, -1.22, 21.1, 0.17, 12.35, white)
  m.box(0, 6.53, 4.92, 7.3, 0.73, 0.28, 0x9a3b2e)
  m.post(0, 6.53, 5.12, 0.611, 0.16, brass).rotation.x = Math.PI / 2
  m.post(0, 6.53, 5.23, 0.495, 0.1, red).rotation.x = Math.PI / 2
  star(m, 0, 6.53, 5.3, 0.395)
  flag(m, -5.08, 7.44)
  m.person(-2.3, 7.8, jade, 0.14)
  m.person(-1.83, 8.1, brass, 0.14)
  m.person(3.8, 7.08, ink, 0.14)
  m.person(1, 4.28, red, 0.9)
  m.root.add(civicRoof())
}

function security(m: Model) {
  const blue = 0x286579
  m.box(0, 1.91, -1.16, 18.92, 3.6, 10.1, cream)
  m.box(0, 1.82, -1.16, 19.07, 2.82, 10.25, blue)
  m.box(0, 3.38, -1.16, 19.25, 0.14, 10.45, brass)
  m.box(0, 3.8, -1.16, 19.4, 0.33, 10.6, white)
  m.box(0, 1.49, 4.03, 4.57, 2.75, 0.3, sky)
  m.box(0, 2.95, 4.67, 7.55, 0.28, 2.3, cream)
  for (let i = -8; i <= 8; i++) m.box(i * 1.08, 1.71, 4.05, 0.134, 3.16, 0.33, cream)
  for (const s of sides) {
    const x = s * 4.78,
      z = -1.65,
      height = s < 0 ? 16.7 : 14.05
    const h = height - 3.95
    m.box(x, 3.95 + h / 2, z, 6.78, h, 7.04, blue)
    for (let floor = 0; floor < (s < 0 ? 9 : 7); floor++) {
      const y = 4.71 + floor * 1.39
      m.box(x, y, z, 6.86, 0.99, 7.12, floor % 3 === 1 ? 0x3c929a : 0x36889a)
      m.box(x, y - 0.575, z, 6.93, 0.107, 7.19, sky)
    }
    for (let i = -3; i <= 3; ++i) {
      m.box(x + i * 0.96, 3.95 + h / 2, z, 0.088, h, 7.26, 0xb7dad0)
      m.box(x, 3.95 + h / 2, z + i * 0.96, 6.95, h, 0.088, sky)
    }
    for (const t of sides) {
      m.box(x + t * 3.37, 4.11 + h / 2, z, 0.46, h + 0.35, 7.52, cream)
      m.box(x + t * 3.52, 4.09 + h / 2, z, 0.26, h + 0.1, 6.55, blue)
      m.box(x + t * 3.61, 4.09 + h / 2, z, 0.2, h + 0.1, 0.35, brass)
    }
    m.box(x, height + 0.17, z, 7.34, 0.34, 7.52, white)
    m.box(x, height + 0.36, z, 6.41, 0.1, 6.54, tile)
    m.box(x, height + 0.63, z, 4.8, 0.49, 3.64, sky)
    m.box(x, height + 0.93, z, 5.14, 0.14, 4.01, white)
    m.post(x + s * 1.7, height + 1.11, z, 0.066, 0.54, ink)
    m.post(x + s * 1.7, height + 1.38, z, 0.092, 0.14, red)
    m.box(s * 3.51, 1.5, 5.47, 0.22, 2.8, 0.22, cream)
    m.box(s * 7.51, 0.24, 6.35, 6.08, 0.27, 2.97, white)
    m.box(s * 7.51, 0.39, 6.35, 5.77, 0.08, 2.65, sky)
    for (const z of [-6, -2.7, 0.6, 3.9, 7.2]) m.tree(s * 10.85, z, 0.92)
  }
  m.box(0, 9.8, -0.1, 4.2, 2.7, 4, ink)
  m.box(0, 9.88, -0.1, 4.26, 2.1, 4.19, glass)
  for (const y of [8.42, 11.23]) m.box(0, y, -0.1, 5.4, 0.29, 4.46, white)
  const badge = [
    [0, 2.51],
    [2.36, 1.73],
    [2.24, -0.36],
    [1.75, -1.28],
    [0, -2.6],
    [-1.75, -1.28],
    [-2.24, -0.36],
    [-2.36, 1.73],
  ]
  m.relief(badge, 0, 9.85, 2.02, 0.38, brass)
  m.relief(badge, 0, 9.85, 2.39, 0.17, jade).scale.set(0.88, 0.88, 1)
  m.relief(
    [
      [-1.28, 0.15],
      [-0.89, 0.58],
      [-0.32, 0.02],
      [1.02, 1.17],
      [1.4, 0.74],
      [-0.31, -0.88],
    ],
    0,
    9.65,
    2.55,
    0.12,
    white,
  )
  m.person(-1.6, 5.37, red)
  m.person(2.89, 7.36, jade)
  m.person(2.46, 7.11, ink)
}

function university(m: Model) {
  const brick = 0xbe5540,
    clay = 0xa44030
  function college(x: number, z: number, w: number, d: number, windows: number, side: number) {
    m.box(x, 2.42, z, w, 4.62, d, brick)
    m.box(x, 0.35, z, w + 0.15, 0.49, d + 0.15, stone)
    for (let i = 0; i < 3; i++) {
      const y = 1.08 + 1.36 * i
      m.box(x, y - 0.54, z, w + 0.23, 0.107, d + 0.23, cream)
      for (let j = 0; j < windows; j++) {
        const xx = x + w * ((j + 0.5) / windows - 0.5)
        m.box(xx, y, z, 0.74, 0.94, d + 0.05, cream)
        m.box(xx, y, z, 0.51, 0.82, d + 0.11, ink)
      }
      for (let j = 0; j < side; j++) {
        const zz = z + d * ((j + 0.5) / side - 0.5)
        m.box(x, y, zz, w + 0.06, 0.94, 0.74, cream)
        m.box(x, y, zz, w + 0.12, 0.82, 0.51, ink)
      }
    }
    m.box(x, 4.6, z, w + 0.5, 0.3, d + 0.48, cream)
    const rise = Math.min(w, d) * 0.26
    const cap = m.relief(
      [
        [-1, 0],
        [1, 0],
        [0, 1],
      ],
      x,
      4.75,
      z,
      1,
      clay,
    )
    if (w < d) {
      cap.position.z -= d / 2 + 0.36
      cap.scale.set(w / 2 + 0.38, rise, d + 0.72)
      m.box(x, 4.75 + rise, z, 0.19, 0.18, d + 0.92, brick)
    } else {
      cap.rotation.y = Math.PI / 2
      cap.position.x -= w / 2 + 0.36
      cap.scale.set(d / 2 + 0.38, rise, w + 0.72)
      m.box(x, 4.75 + rise, z, w + 0.92, 0.18, 0.19, brick)
    }
  }
  college(0, -4.71, 18.3, 4.66, 14, 3)
  for (const s of sides) {
    college(s * 7.68, 0.84, 4.37, 8.63, 3, 6)
    m.box(s * 3.41, 0.155, 2.02, 3.13, 0.09, 4.35, lawn)
    m.box(s * 6.25, 0.155, 7.34, 8.06, 0.09, 2.67, lawn)
    for (const z of [-5.94, -2.97, 0, 2.97]) m.tree(s * 10.88, z, 0.96)
    for (let i = 0; i < 3; i++) m.tree(s * (4.22 + 2.74 * i), 7.32, 1.08, i === 1 ? leaf : 0xe58936)
    for (const z of [1.38, 3.64]) m.tree(s * 3.48, z, 0.82)
  }
  const z = -1.54
  m.box(0, 4.64, z, 3.82, 9.08, 3.94, brick)
  m.box(0, 1.47, z, 2.64, 2.72, 4.09, cream)
  m.box(0, 1.2, z, 1.95, 2.19, 4.22, ink)
  for (const s of sides) {
    m.box(s * 1.81, 4.52, z, 0.24, 8.64, 4.09, cream)
    m.box(0, 4.52, z + s * 1.88, 3.95, 8.64, 0.29, cream)
    m.box(s * 0.6, 4.15, z, 0.64, 2.1, 4.28, ink)
  }
  for (const y of [2.77, 5.52, 8.49, 9.22]) m.box(0, y, z, 4.16, 0.24, 4.29, white)
  m.box(0, 8.92, z, 3.48, 0.61, 3.54, ink)
  for (const s of sides)
    for (let i = -2; i <= 2; i++) {
      m.box(i * 0.81, 8.92, z + s * 1.85, 0.16, 0.59, 0.31, cream)
      m.box(s * 1.82, 8.92, z + i * 0.81, 0.31, 0.59, 0.16, cream)
    }
  for (let i = 0; i < 4; i++) {
    const a = (i * turn) / 4,
      dx = Math.sin(a),
      dz = Math.cos(a)
    for (const [r, offset, c] of [
      [1.29, 2.05, brass],
      [1.12, 2.13, white],
    ]) {
      m.post(dx * offset, 7, z + dz * offset, r, 0.1, c).rotation.set(Math.PI / 2, a, 0, 'YXZ')
    }
    const center: Point = [dx * 2.23, 7, z + dz * 2.23]
    m.bar(center, [center[0], 6.09, center[2]], 0.083, ink)
    m.bar(center, [center[0] + 0.18 * dz, 6.36, center[2] - 0.18 * dx], 0.096, ink)
    for (let j = 0; j < 12; j++) {
      const v = (turn * j) / 12,
        h = 0.93 * Math.sin(v)
      m.box(center[0] + h * dz, 7 + 0.93 * Math.cos(v), center[2] - h * dx, 0.089, 0.185, 0.085, ink).rotation.set(
        0,
        a,
        -v,
        'YXZ',
      )
    }
  }
  m.part(new T.ConeGeometry(3.19, 2.25, 4), 0x217971, 0, 10.43, z).rotation.y = Math.PI / 4
  m.post(0, 11.6, z, 0.065, 0.64, brass)
  m.part(m.ball, brass, 0, 11.9, z, 0.16, 0.16, 0.16)
  m.post(0, 0.29, 4.13, 1.56, 0.36, cream)
  m.post(0, 0.46, 4.13, 1.34, 0.09, sky)
  m.post(0, 0.77, 4.13, 0.18, 0.65, stone)
  m.post(0, 1.05, 4.13, 0.67, 0.18, cream)
  m.person(-1.32, 1.76, ink)
  m.person(-1.18, 2.2, red)
  m.person(1.61, 6.09, brass)
}

function hospital(m: Model) {
  function wing(x: number, z: number, width: number, depth: number, floors: number) {
    const h = floors * 1.41 + 0.27
    m.box(x, h / 2 + 0.11, z, width, h, depth, white)
    for (let i = 0; i < floors; i++) {
      const y = i * 1.41 + 0.93
      m.box(x, y, z, width + 0.08, 0.83, depth + 0.08, glass)
      m.box(x, y + 0.24, z, width + 0.11, 0.25, depth + 0.11, sky)
      m.box(x, y - 0.43, z, width + 0.32, 0.13, depth + 0.32, cream)
    }
    for (let i = 1; i < width / 1.4; i++) m.box(x + i * 1.4 - width / 2, h / 2, z, 0.114, h, depth + 0.18, white)
    for (const s of sides) {
      m.box(x + s * (width / 2 - 0.24), h / 2 + 0.11, z, 0.6, h, depth + 0.31, white)
      m.box(x, h / 2 + 0.11, z + s * (depth / 2 - 0.46), width + 0.28, h, 0.37, white)
    }
    m.box(x, h + 0.16, z, width + 0.45, 0.27, depth + 0.47, white)
    m.box(x, h + 0.32, z, width - 0.57, 0.09, depth - 0.56, 0xbacac4)
    return h + 0.37
  }
  const h = wing(0, -4.42, 18.93, 5.6, 6)
  m.box(0, 5.51, -3.64, 4.49, 10.8, 5.26, white)
  m.box(0, 10.94, -3.64, 4.75, 0.17, 5.5, cream)
  m.box(0, 8.58, -0.88, 3.13, 0.98, 0.39, red)
  m.box(0, 8.58, -0.88, 0.98, 3.13, 0.39, red)
  for (const s of sides) {
    m.box(s * 1.97, 5.82, -0.92, 0.19, 9.3, 0.21, sky)
    m.box(s * 5.51, h + 0.46, -4.44, 3.79, 0.94, 2.81, cream)
    for (const i of [-1, 0, 1]) {
      m.box(s * 5.51 + i * 1.14, h + 0.99, -4.45, 0.99, 0.31, 1.82, white)
      for (const z of [-4.86, -4.06]) m.post(s * 5.51 + i * 1.14, h + 1.16, z, 0.36, 0.08, tile)
    }
    for (const z of [-6.73, -3.25, 0.23, 3.71, 7.19]) m.tree(s * 10.83, z, 0.89)
  }
  const west = wing(-6.65, 1.86, 5.72, 7.02, 3)
  wing(6.65, 1.18, 5.72, 5.62, 4)
  m.post(-6.65, west + 0.17, 1.86, 2.69, 0.36, white)
  m.box(-6.65, west + 0.39, 1.86, 3.67, 0.12, 1.17, red)
  m.box(-6.65, west + 0.39, 1.86, 1.17, 0.12, 3.67, red)
  m.box(0, 1.89, 0.06, 7.88, 3.56, 3.72, glass)
  m.box(0, 3.75, 0.06, 7.97, 0.36, 4.07, white)
  for (let i = -3; i <= 3; i++) m.box(i * 1.05, 1.88, 1.98, 0.158, 3.54, 0.21, cream)
  m.box(0, 2.37, 3.06, 8.44, 0.43, 3.39, white)
  m.box(0, 2.52, 3.1, 8.59, 0.29, 3.55, red)
  for (const s of sides) m.post(s * 3.16, 1.19, 4.33, 0.15, 2.19, cream)
  m.box(1.64, 0.132, 6.32, 14.83, 0.044, 3.42, 0x82928d)
  m.box(7.33, 0.132, 8.53, 2.96, 0.045, 1.15, 0x82928d)
  for (let i = -2; i <= 2; i++) m.box(1.2, 0.16, 6.33 + 0.54 * i, 1.42, 0.02, 0.24, white)
  car(m, 5.94, 6.09, white, true)
  car(m, 7.89, 5.86, sky)
  m.person(-0.65, 4.11, white)
  m.person(-0.29, 3.96, brass)
  m.person(2.01, 3.11, jade)
}

function ev(m: Model) {
  const yellow = 0xf9ad2f,
    grey = 0xb4c5c5,
    solar = 0x315973
  m.box(0, 1.78, -2.46, 19.54, 3.34, 10.22, cream)
  m.box(0, 1.19, -2.46, 19.62, 2.1, 10.34, grey)
  m.box(0, 2.77, -2.46, 19.76, 0.67, 10.31, glass)
  for (let i = 0; i < 4; i++) {
    const x = -7.35 + i * 4.9
    m.relief(
      [
        [-2.45, 0],
        [2.45, 0],
        [2.45, 1.96],
      ],
      x,
      3.43,
      -7.59,
      10.31,
      white,
    )
    m.box(x + 2.39, 4.41, -2.43, 0.14, 1.85, 10.2, sky)
    m.box(x, 4.48, -2.43, 5.52, 0.17, 10.97, white).rotation.z = Math.atan(0.4)
    m.box(x + 2.48, 5.48, -2.43, 0.22, 0.18, 11.07, yellow)
    for (let j = 0; j < 6; ++j) {
      const z = -6.66 + j * 1.68
      m.box(x + 2.43, 4.16, z, 0.12, 2.26, 0.12, grey)
      for (const dx of [-1.65, -0.55, 0.55, 1.65]) {
        m.box(x + dx, 4.61 + dx * 0.4, z, 1.12, 0.09, 1.59, solar).rotation.z = Math.atan(0.4)
      }
    }
    m.box(x, 1.31, 2.77, 3.41, 2.42, 0.22, tile)
    m.box(x, 1.23, 2.92, 2.75, 2.19, 0.13, jade)
    for (let j = 1; j <= 5; j++) m.box(x, 0.16 + j * 0.35, 3, 2.74, 0.07, 0.06, sky)
    m.box(x, 2.6, 3.05, 3.73, 0.2, 1.14, yellow)
    for (const s of sides) m.post(x + s * 1.54, 0.56, 3.44, 0.072, 0.88, yellow)
  }
  for (const z of [-6.26, -4.48]) {
    m.post(-10.27, 2.98, z, 0.38, 5.75, grey)
    for (const y of [4.68, 5.43]) m.post(-10.27, y, z, 0.407, 0.35, red)
    m.post(-10.27, 5.91, z, 0.46, 0.18, white)
    m.post(-10.27, 6.01, z, 0.33, 0.06, ink)
  }
  m.box(0, 0.14, 6.44, 19.56, 0.06, 4.61, 0x7f918f)
  for (let i = -3; i <= 3; i++) m.box(i * 2.65, 0.18, 7.88, 1.28, 0.033, 0.11, cream)
  for (let i = 0; i < 7; i++) {
    const x = -1.46 + 1.64 * i
    m.box(x, 0.19, 5.43, 1.54, 0.04, 2.53, 0x58ab86)
    m.box(x + 0.5, 0.81, 4.34, 0.33, 1.21, 0.31, white)
    m.box(x + 0.5, 1.03, 4.51, 0.22, 0.38, 0.05, ink)
    if (i !== 1 && i !== 4) car(m, x - 0.11, 5.66, [white, sky, red, brass, white, sky, white][i])
  }
  m.box(-6.76, 1.77, 5.13, 5.91, 3.33, 4.26, glass)
  m.box(-6.76, 1.63, 5.13, 6.08, 0.26, 4.48, white)
  for (const x of [-9.65, -8.38, -7.12, -5.86, -4.6, -3.9]) m.box(x, 1.8, 5.13, 0.16, 3.26, 4.54, white)
  m.box(-6.76, 3.58, 5.13, 6.51, 0.39, 4.97, white)
  m.box(-6.76, 2.1, 7.58, 2.32, 3.27, 0.38, yellow)
  m.relief(
    [
      [0.16, 1.19],
      [-0.84, -0.12],
      [-0.17, -0.12],
      [-0.38, -1.19],
      [0.83, 0.29],
      [0.14, 0.29],
      [0.46, 1.19],
    ],
    -6.76,
    2.13,
    7.78,
    0.11,
    white,
  )
  for (const s of sides) for (const z of [-1.09, 1.78, 4.65, 7.52]) m.tree(s * 10.83, z, 0.9)
  m.person(-3.86, 8.13, brass, 0.18)
}

function institute(m: Model) {
  const depth = 0.775,
    center = -0.59
  const point = (i: number, r: number, y: number): Point => [
    r * Math.sin((i * turn) / 48),
    y,
    center + depth * r * Math.cos((i * turn) / 48),
  ]
  function ring(r: number, inside: number, y: number, h: number, color: number) {
    const band = new T.Shape()
    band.absarc(0, 0, r, 0, turn, false)
    const hole = new T.Path()
    hole.absarc(0, 0, inside, 0, turn, true)
    band.holes.push(hole)
    const shell = new T.ExtrudeGeometry(band, { depth: h, bevelEnabled: false, curveSegments: 24 })
    m.part(shell, color, 0, y, center, 1, depth, 1).rotation.x = -Math.PI / 2
  }
  ring(10.48, 5.38, 0.14, 0.17, stone)
  ring(9.09, 6.04, 0.3, 2.3, glass)
  for (let i = 0; i < 48; i += 4) {
    for (const s of sides) m.bar(point(i, 9.43, 0.27), point(i + 1.8 * s, 10.21, 2.77), 0.16, white)
  }
  ring(10.71, 4.89, 2.58, 0.55, white)
  ring(10.27, 5.06, 3.1, 3.52, 0x317d89)
  ring(10.34, 5.03, 3.98, 0.37, 0x69b6bb)
  ring(10.34, 5.03, 5.8, 0.37, 0x69b6bb)
  for (let i = 0; i < 48; i++) {
    m.bar(point(i, 10.35, 3.01), point(i + 0.62, 10.35, 6.84), 0.062, white)
    if (i % 2 === 0) m.bar(point(i, 5.04, 3.01), point(i, 5.04, 6.84), 0.088, white)
  }
  ring(10.53, 5, 4.59, 0.29, cream)
  ring(10.48, 4.98, 6.42, 0.17, brass)
  ring(10.96, 4.69, 6.58, 0.67, white)
  ring(9.84, 5.82, 7.22, 0.086, sky)
  ring(9.09, 6.53, 7.28, 0.119, jade)
  for (let i = 0; i < 24; i++) {
    const p = point(i * 2, 7.8, 7.37)
    m.box(...p, 0.147, 0.115, 3.45, white).rotation.y = (i * turn) / 24
  }
  const core = new T.CylinderGeometry(1, 1, 1, 32)
  m.part(core, sky, 0, 0.245, center, 4.73, 0.27, 3.55)
  m.part(core, ink, 0, 3.83, center, 2.06, 7.18, 1.88)
  for (let i = 0; i < 12; i++) m.bar(point(4 * i, 2.14, 0.43), point(4 * i, 2.14, 7.49), 0.11, white)
  for (const y of [2.36, 4.32, 6.28, 7.29]) m.part(core, white, 0, y, center, 2.46, 0.23, 2.14)
  m.part(new T.SphereGeometry(2.57, 24, 12, 0, turn, 0, Math.PI / 2), 0x3fa5ac, 0, 7.39, center)
  for (let i = 0; i < 3; i++) {
    const arch = new T.TorusGeometry(2.57, 0.052, 6, 24, Math.PI)
    m.part(arch, white, 0, 7.39, center).rotation.y = (i * Math.PI) / 3
  }
  m.box(0, 1.44, 6.54, 3.83, 2.59, 1.43, ink)
  for (let i = -2; i <= 2; i++) m.box(i * 0.68, 1.21, 7.27, 0.61, 2.19, 0.09, sky)
  m.box(0, 2.4, 7.41, 4.93, 0.25, 2.67, white)
  m.box(0, 2.26, 8.68, 4.8, 0.109, 0.15, brass)
  for (const s of sides) {
    m.post(s * 2.19, 1.21, 8.46, 0.087, 2.24, white)
    for (const t of sides) {
      m.box(s * 8.74, 0.151, t * 6.9, 5.3, 0.083, 3.75, lawn)
      m.tree(s * 7.36, t * 7.52, 1.06)
      m.tree(s * 9.68, t * 6.34, 0.9)
    }
  }
  m.person(1.26, 8.3, jade)
  m.person(1.03, 8.72, red)
}

export function buildLandmark(id: string) {
  const m = new Model()
  m.root.name = id
  m.box(0, 0.055, 0, 23.75, 0.11, 18.3, pavement)
  switch (id) {
    case 'civic':
      civic(m)
      break
    case 'security':
      security(m)
      break
    case 'university':
      university(m)
      break
    case 'hospital':
      hospital(m)
      break
    case 'ev':
      ev(m)
      break
    case 'ai':
      institute(m)
      break
    default:
      throw new Error(`Unknown city plot: ${id}`)
  }
  return m.root
}
