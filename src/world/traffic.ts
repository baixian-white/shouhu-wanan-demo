import * as T from 'three'
import { Kit, sequence } from './kit'
import { crossesRiver, river } from './layout'
import { deck } from './water'

type Vehicle = {
  vertical: boolean
  lane: number
  direction: number
  speed: number
  from: number
  bus: boolean
  color: number
}

function pool(size: number, geo: T.BufferGeometry, root: T.Group, glow = false) {
  const material = new T.MeshLambertMaterial({ emissive: 0xffd899, emissiveIntensity: 0 })
  const mesh = new T.InstancedMesh(geo, material, size)
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.receiveShadow = true
  root.add(mesh)
  const local = new T.Object3D(),
    color = new T.Color(),
    matrix = new T.Matrix4()
  let count = 0
  let first = true
  function put(
    parent: T.Matrix4,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    pitch = 0,
  ) {
    local.position.set(x, y, z)
    local.scale.set(w, h, d)
    local.rotation.set(pitch, 0, 0)
    local.updateMatrix()
    mesh.setMatrixAt(count, matrix.multiplyMatrices(parent, local.matrix))
    if (first) mesh.setColorAt(count, color.setHex(c))
    count++
  }
  function end(night: boolean) {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (first && mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    if (glow) material.emissiveIntensity = night ? 1.5 : 0.16
    first = false
    count = 0
  }
  return { put, end }
}

export function traffic(root: T.Group, lite: boolean) {
  const rand = sequence(298)
  const vehicles: Vehicle[] = []
  const matrix = new T.Object3D()
  const cube = pool(3200, new T.BoxGeometry(), root)
  const lights = pool(800, new T.BoxGeometry(), root, true)
  const wheels = pool(680, new T.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2), root)
  const heads = pool(600, new T.IcosahedronGeometry(1), root)
  const bodies = [0xede9d6, 0xeff1e9, 0xffb842, 0xf7fcfb, 0xe04634, 0x39667c, 0x9ec6cd, 0x289888, 0x273847]
  const coats = [0xe4482d, 0x83be98, 0x3b6c92, 0xfee6c8, 0xf7ab32, 0x333f48, 0xf2f3ef]
  const rows = [-39, -13, 13, 43, 69]
  for (const vertical of [true, false]) {
    for (const lane of vertical ? [-75, -45, -15, 15, 45, 75] : rows) {
      if (vertical && !crossesRiver(lane)) continue
      for (const direction of [1, -1]) {
        const spacing = lite ? 42 : 24
        const offset = rand() * spacing
        const speed = 2.7 + rand() * 1.5
        for (let i = 0; i < Math.floor(168 / spacing); i++) {
          const bus = i === 1 && (Math.abs(lane) === 15 || lane === 13 || lane === 43)
          vehicles.push({
            vertical,
            lane,
            direction,
            speed,
            from: i * spacing + offset + rand() * 4,
            bus,
            color: bus ? 0x149e93 : bodies[Math.floor(rand() * bodies.length)],
          })
        }
      }
    }
  }
  const walkers = Array.from({ length: lite ? 45 : 126 }, (_, i) => ({
    x: ((i % 5) - 2) * 30,
    z: [0, -26, 0, 56][i % 4] + (rand() > 0.5 ? 1 : -1) * 10.73,
    stride: rand() * 6,
    dir: rand() < 0.5 ? 1 : -1,
    offset: rand() * 20,
    c: coats[i % coats.length],
  }))
  const ships = [-1, 1].map((s) => {
    const k = new Kit(),
      boat = new T.Group()
    k.box(0, 0.16, 0, 3.85, 0.32, 1.32, 0x20546a)
    k.box(0, 0.36, 0, 4.06, 0.16, 1.38, 0xffffff)
    k.box(-0.11, 0.69, 0, 2.48, 0.57, 1.12, 0x364f59)
    k.box(-0.11, 1.02, 0, 2.68, 0.15, 1.3, s < 0 ? 0xffaa35 : 0xf7eddd)
    for (let j = -2; j < 3; j++) k.box(j * 0.57, 0.68, 0, 0.085, 0.62, 1.16, 0xfff4db)
    for (const side of [-1, 1]) {
      k.box(-3.7, 0.044, 1.08 * side, 4.5, 0.014, 0.11, 0xbae9dd, -side * 0.19)
      k.box(-3.7, 0.048, 0.48 * side, 3.15, 0.018, 0.17, 0x7cdecf, -side * 0.14)
    }
    k.finish(boat)
    root.add(boat)
    return { s, boat }
  })
  return (t: number, night: boolean) => {
    for (const { lane, vertical, from, direction: s, speed, bus, color } of vehicles) {
      const v = (((t * speed + from) % 168) - 84) * s
      const z = vertical ? v + 9 : lane + s * 0.98
      const y = vertical ? deck(z) : 0
      const x = vertical ? lane - s * 0.98 : v
      const pitch = vertical ? (deck(z - 0.5) - deck(z + 0.5)) * s : 0
      matrix.position.set(x, y, z)
      matrix.rotation.set(pitch, vertical ? (s === 1 ? 0 : Math.PI) : (Math.PI / 2) * s, 0, 'YXZ')
      matrix.updateMatrix()
      const m = matrix.matrix
      const w = bus ? 0.9 : 0.73,
        l = bus ? 3.81 : 1.68
      cube.put(m, 0, 0.284, 0, w, 0.33, l, color)
      cube.put(m, 0, bus ? 0.693 : 0.51, -0.052, w - 0.084, bus ? 0.55 : 0.29, bus ? l - 0.17 : l * 0.61, 0x253c4c)
      cube.put(m, 0, bus ? 1 : 0.667, -0.087, w - 0.06, 0.078, bus ? l - 0.12 : l * 0.5, bus ? 0xfffae7 : color)
      if (bus) {
        for (let i = -2; i <= 2; i++) cube.put(m, 0, 0.69, i * 0.64, w - 0.04, 0.56, 0.063, 0xe5f3eb)
        cube.put(m, 0, 1.086, -0.66, 0.62, 0.17, 0.99, 0xe9f1ed)
      }
      for (const side of [-1, 1]) {
        wheels.put(m, 0, 0.153, side * l * 0.322, w + 0.036, 0.145, 0.145, 0x25313e)
        lights.put(m, side * w * 0.32, 0.323, l * 0.5, 0.145, 0.095, 0.052, 0xfff3b1)
        cube.put(m, side * w * 0.31, 0.33, -l * 0.5, 0.149, 0.105, 0.039, 0xeb442e)
      }
    }
    for (const { x, z, stride, dir, offset, c } of walkers) {
      const phase = t * 5 + stride
      matrix.rotation.set(0, (dir * Math.PI) / 2, 0)
      matrix.position.set(x + (((offset + t * 0.64) % 20) - 10) * dir, 0.022 + 0.023 * Math.sin(phase) ** 2, z)
      matrix.updateMatrix()
      const m = matrix.matrix
      cube.put(m, 0, 0.425, 0, 0.235, 0.31, 0.156, c)
      for (const s of [-1, 1]) {
        cube.put(
          m,
          0.064 * s,
          0.172,
          0.041 * Math.cos(phase) * s,
          0.103,
          0.32,
          0.112,
          0x334354,
          Math.cos(phase) * s * 0.38,
        )
        cube.put(
          m,
          0.142 * s,
          0.433,
          -0.058 * Math.cos(phase) * s,
          0.065,
          0.269,
          0.094,
          c,
          -Math.cos(phase) * s * 0.57,
        )
      }
      heads.put(m, 0, 0.672, 0, 0.123, 0.147, 0.128, 0xf3bb88)
      heads.put(m, 0, 0.74, -0.017, 0.134, 0.095, 0.138, 0x43352f)
    }
    for (const { s, boat } of ships) {
      const x = ((((s > 0 ? 94 : 128) + t * 1.66) % 170) - 85) * s
      boat.position.set(x, -0.974, river(x) + s * 2.25)
      boat.rotation.y = (s > 0 ? 0 : Math.PI) - Math.atan((river(x + 1) - river(x - 1)) * 0.5)
    }
    for (const b of [wheels, lights, cube, heads]) b.end(night)
  }
}
