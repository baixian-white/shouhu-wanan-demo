import * as T from 'three'

export function sequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

export const TAU = 2 * Math.PI
const tmp = new T.Object3D()
const up = new T.Vector3(0, 1, 0)
type Batch = { geo: T.BufferGeometry; matrices: T.Matrix4[]; colors: T.Color[]; glow: boolean }

// Keep thousands of windows, tree crowns and road markings in a handful of draw calls.
export class Kit {
  cube = new T.BoxGeometry()
  leaf = new T.IcosahedronGeometry(1, 0)
  round = new T.DodecahedronGeometry(1)
  rod = new T.CylinderGeometry(1, 1, 1, 8)
  cone = new T.ConeGeometry(1, 1, 8)
  lamp = new T.BoxGeometry()
  tint = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffbc5c, emissiveIntensity: 0 })
  private bins = new Map<T.BufferGeometry, Batch>()
  private paint(geo: T.BufferGeometry, c: T.ColorRepresentation) {
    if (!this.bins.has(geo)) this.bins.set(geo, { geo, matrices: [], colors: [], glow: geo === this.lamp })
    const bin = this.bins.get(geo)!
    tmp.updateMatrix()
    bin.matrices.push(tmp.matrix.clone())
    bin.colors.push(new T.Color(c))
  }
  shape(
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: T.ColorRepresentation,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    tmp.rotation.set(pitch, yaw, roll, 'YXZ')
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    this.paint(geo, c)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: T.ColorRepresentation,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.shape(this.cube, x, y, z, w, h, d, c, yaw, pitch, roll)
  }
  beam(a: number[], b: number[], r: number, c: T.ColorRepresentation) {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    tmp.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    tmp.scale.set(r, v.length(), r)
    tmp.quaternion.setFromUnitVectors(up, v.normalize())
    this.paint(this.rod, c)
  }
  finish(root: T.Object3D) {
    const matte = new T.MeshLambertMaterial()
    for (const { geo, colors, matrices, glow } of this.bins.values()) {
      const mesh = new T.InstancedMesh(geo, glow ? this.tint : matte, matrices.length)
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, colors[i])
      })
      mesh.castShadow = !glow
      mesh.receiveShadow = true
      root.add(mesh)
    }
    this.bins.clear()
  }
}

export function contactTexture() {
  const data = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot(((i % 64) - 31.5) / 32, (Math.floor(i / 64) - 31.5) / 32)
    data.set([255, 255, 255, Math.max(0, 1 - r * r) ** 3 * 255], i * 4)
  }
  const texture = new T.DataTexture(data, 64, 64)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

export class Contact {
  points: number[][] = []
  add(x: number, y: number, z: number, w: number, d: number) {
    this.points.push([x, y, z, w, d])
  }
  finish(root: T.Object3D) {
    const mat = new T.MeshBasicMaterial({
      map: contactTexture(),
      color: 0x193833,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
    const mesh = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), mat, this.points.length)
    this.points.forEach(([x, y, z, w, d], i) =>
      mesh.setMatrixAt(i, new T.Matrix4().makeScale(w, 1, d).setPosition(x, y, z)),
    )
    this.points.length = 0
    root.add(mesh)
    return mesh
  }
}
