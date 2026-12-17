import * as T from 'three'
import { Contact, Kit, sequence, TAU } from './kit'
import { crossesRiver, plots, river, shore } from './layout'
import { bridge } from './water'

const chalk = 0xede8d8
const slate = 0x394954
const trunks = 0x665444
const line = 0xf8f2db
const leaves = [0x257b55, 0x69a849, 0x82b23c, 0x4e9545, 0x278467, 0x98c546, 0x429b4c, 0x88b949, 0xe3a62b]
const facades = [0xf3e6ca, 0xe5eee5, 0xded9cd, 0xe0e5db, 0xfff1d9, 0xd7bba0, 0xcb9974]
const glasses = [0x31536a, 0x42758a, 0x528898, 0x4a7187, 0x2f6271, 0x406473]
const grey = 0x556568

export function districts(root: T.Group, kit: Kit, shadow: Contact, pools: Contact, lite: boolean) {
  const rand = sequence(3156)
  const pick = (palette: number[]) => palette[Math.floor(rand() * palette.length)]
  const box = kit.box.bind(kit)
  const shape = kit.shape.bind(kit)
  const cyl = (x: number, y: number, z: number, r: number, h: number, c: number) =>
    shape(kit.rod, x, y, z, r, h, r, c)

  function tree(x: number, z: number, k = 1, base = 0, detail = true) {
    const r = rand(),
      height = k * (2.1 + rand() * 1.58),
      radius = k * (0.72 + rand() * 0.55)
    const color = pick(leaves)
    const tint = new T.Color(color)
    const y = base + height * 0.69
    cyl(x, base + height * 0.27, z, 0.103 * k, height * 0.54, trunks)
    if (r < 0.16) {
      shape(kit.cone, x, y - 0.16 * k, z, 0.79 * k, height * 0.81, 0.79 * k, color)
      if (detail) shape(kit.cone, x, y + 0.32 * k, z, 0.63 * k, height * 0.75, 0.63 * k, tint.multiplyScalar(1.18))
    } else {
      shape(detail ? kit.round : kit.leaf, x, y, z, radius, height * 0.405, radius, color, r * 5, rand())
      if (detail && !lite) {
        shape(
          kit.leaf,
          x - 0.38 * k,
          y + 0.28 * k,
          z - 0.24 * k,
          radius * 0.79,
          radius * 0.83,
          radius * 0.78,
          tint.multiplyScalar(1.18),
          rand(),
        )
        shape(
          kit.leaf,
          x + 0.34 * k,
          y - 0.13 * k,
          z + 0.3 * k,
          radius * 0.76,
          radius * 0.91,
          radius * 0.74,
          tint.multiplyScalar(0.77),
          rand(),
        )
      }
    }
    if (detail) shadow.add(x, base + 0.024, z, radius * 3.45, radius * 3.45)
  }
  function bush(x: number, z: number, k = 1) {
    shape(kit.leaf, x, 0.24 * k, z, k * 0.72, k * 0.52, k * 0.64, pick(leaves), rand() * TAU)
  }
  function garden(x: number, z: number, w: number, d: number, count: number) {
    box(x, -0.032, z, w, 0.14, d, 0x91bb59)
    for (let i = 0; i < count; i++) {
      const xx = x + (rand() - 0.5) * (w - 1),
        zz = z + (rand() - 0.5) * (d - 1)
      if (rand() < 0.48) tree(xx, zz, 0.78 + rand() * 0.54, 0.04)
      else bush(xx, zz, 0.72 + rand())
    }
  }
  function lamp(x: number, z: number, dir: number) {
    cyl(x, 1.42, z, 0.045, 2.84, grey)
    cyl(x, 0.16, z, 0.1, 0.32, slate)
    kit.beam([x, 2.67, z], [x, 2.97, z + dir * 0.48], 0.042, grey)
    box(x, 2.98, z + dir * 0.58, 0.18, 0.082, 0.51, grey)
    shape(kit.lamp, x, 2.92, z + dir * 0.62, 0.17, 0.075, 0.36, 0xffdf93)
    pools.add(x, 0.035, z + dir * 1.32, 6.7, 6.7)
  }
  function house(x: number, z: number, w: number, d: number, h: number) {
    box(x, h / 2, z, w, h, d, pick([0xfff9e8, 0xece8da, 0xf6f0e1]))
    box(x, 0.18, z, w + 0.04, 0.36, d + 0.08, 0x7e8784)
    const rise = d * 0.26
    for (const s of [-1, 1]) {
      box(x, h + rise * 0.46, z + s * d * 0.271, w + 0.42, 0.2, d * 0.68, slate, 0, Math.atan(0.51) * s)
      box(x, h - 0.06, z + s * (d * 0.5 + 0.22), w + 0.46, 0.14, 0.2, 0x263944)
      const xx = x + s * w * 0.5
      for (let b = -1; b <= 1; b++) {
        const edge = h + rise * (b === 0 ? 1.23 : 0.71)
        box(xx, edge - 0.76, z + b * d * 0.33, 0.205, 1.56, d * 0.34, chalk)
        box(xx, edge + 0.06, z + b * d * 0.33, 0.335, 0.14, d * 0.365, slate)
      }
    }
    box(x, h + rise, z, w + 0.6, 0.17, 0.21, slate)
    box(x, 0.69, z + d * 0.5, 0.78, 1.38, 0.1, 0x6e4531)
    for (const s of [-1, 1]) {
      box(x + w * 0.285 * s, h * 0.61, z + d * 0.5, 0.73, 0.86, 0.1, 0x664737)
      box(x + w * 0.285 * s, h * 0.61, z + d * 0.5 + 0.045, 0.56, 0.69, 0.07, 0x2e4349)
      if (h > 2.7) {
        box(x + w * 0.285 * s, 0.89, z + d * 0.5, 0.74, 0.79, 0.1, slate)
        shape(kit.round, x + 0.73 * s, 1.42, z + d * 0.5 + 0.22, 0.16, 0.21, 0.16, 0xeb4b2c)
      }
    }
    shadow.add(x, 0.012, z, 1.87 * w, d * 2.15)
  }

  function office(x: number, z: number, w: number, d: number, floors: number, detail: boolean) {
    const h = 1.15 * floors + 0.42,
      glass = pick(glasses),
      front = pick(facades)
    const band = rand() > 0.52
    const stripe = rand() < 0.47
    box(x, h / 2, z, w, h, d, front)
    box(x, 0.32, z, w + 0.16, 0.64, d + 0.16, grey)
    box(x, h - 0.07, z, w + 0.38, 0.24, d + 0.38, 0xfff8e6)
    box(x, h + 0.062, z, w - 0.47, 0.12, d - 0.47, 0xa7afa9)
    box(x + w * 0.14, h + 0.41, z - 0.31, w * 0.4, 0.69, d * 0.52, front)
    if (detail) {
      for (let i = 0; i < 3; i++) {
        box(x - w * 0.28, h + 0.29, z + 1.06 * (i - 1), 0.88, 0.39, 0.87, chalk)
        cyl(x - w * 0.28, h + 0.49, z + 1.06 * (i - 1), 0.31, 0.06, grey)
      }
      shadow.add(x, 0.024, z, w * 2.2, d * 2.2)
    }
    for (let j = 0; j < floors; j++) {
      const y = 0.92 + j * 1.15
      const c = detail && rand() < 0.28 ? new T.Color(glass).multiplyScalar(1.26) : glass
      box(x, y, z, w + 0.04, band ? 0.89 : 0.71, d + 0.04, c)
      if (detail && stripe && j % 2 === 0) box(x, y - 0.486, z, w + 0.23, 0.125, d + 0.21, chalk)
      if (rand() < 0.68) {
        const dx = (Math.floor(rand() * 4) - 1.5) * w * 0.25
        shape(kit.lamp, x + dx, y, z + d * 0.5 + 0.024, w * 0.165, 0.58, 0.034, 0x69959d)
      }
    }
    const n = detail ? Math.round(w / (stripe ? 1.03 : 1.62)) : 2
    for (let i = 0; i <= n; i++) {
      const xx = x + (i / n - 0.5) * (w - 0.26)
      box(xx, h * 0.5, z, band ? 0.135 : 0.29, h - 0.12, d + 0.145, front)
    }
    box(x, h * 0.5, z - d * 0.19, w + 0.16, h - 0.21, stripe ? 0.46 : 1.24, front)
    if (detail && floors > 6) kit.beam([x, h, z], [x, h + 1.98, z], 0.036, grey)
  }

  function pagoda(x: number, z: number) {
    cyl(x, 0.34, z, 2.64, 0.68, 0xded6c1)
    for (let i = 0; i < 5; i++) {
      const r = 2.38 - i * 0.258,
        h = 0.68 + i * 1.62
      cyl(x, h + 0.67, z, r * 0.69, 1.48, 0xa34c30)
      cyl(x, h + 0.88, z, r * 0.705, 0.68, 0x62483e)
      cyl(x, h + 1.28, z, r * 0.958, 0.15, 0x87422b)
      cyl(x, h + 1.4, z, r, 0.13, slate)
      shape(kit.cone, x, h + 2.01, z, r, 1.21, r, slate)
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8,
          u = Math.cos(a) * r,
          v = Math.sin(a) * r
        cyl(x + u * 0.71, h + 0.66, z + v * 0.71, 0.081, 1.32, 0xf0ae59)
        kit.beam([x + u * 0.83, h + 1.46, z + v * 0.83], [x + u * 1.12, h + 1.68, z + v * 1.12], 0.083, slate)
      }
    }
    cyl(x, 9.69, z, 0.11, 2.72, 0xe5ab48)
    for (let i = 0; i < 5; i++) cyl(x, 9.86 + i * 0.21, z, 0.28 - i * 0.039, 0.11, 0xd89532)
  }

  function stadium(x: number, z: number) {
    const oval = new T.CylinderGeometry(1, 1, 1, 40)
    function field(w: number, d: number, y: number, c: number) {
      shape(oval, x, y, z, w, 0.014, d, c)
    }
    field(10.9, 6.75, 0.071, 0xe9dfcb)
    field(10.4, 6.2, 0.094, 0xd27754)
    for (let lane = 0; lane < 4; lane++) {
      field(10.08 - lane * 0.42, 5.88 - lane * 0.42, 0.11 + lane * 0.034, line)
      field(10.02 - lane * 0.42, 5.82 - lane * 0.42, 0.127 + lane * 0.034, 0xd27754)
    }
    field(8.44, 4.24, 0.249, 0x6dab58)
    for (let j = -2; j <= 2; j++) box(x + 2.28 * j, 0.27, z, 1.13, 0.018, 5.28, 0x649e51)
    for (const s of [-1, 1]) {
      box(x, 0.289, z + s * 2.64, 11.46, 0.02, 0.063, line)
      box(x + 5.72 * s, 0.289, z, 0.062, 0.02, 5.28, line)
      box(x + 5.14 * s, 0.34, z, 0.055, 0.029, 2.48, line)
      box(x + 5.84 * s, 0.56, z, 0.32, 0.52, 1.34, line)
      for (const side of [-1, 1]) box(x + s * 5.43, 0.34, z + side * 1.228, 0.64, 0.028, 0.056, line)
    }
    box(x, 0.29, z, 0.078, 0.016, 5.25, line)
    shape(oval, x, 0.312, z, 1.22, 0.02, 1.22, line)
    shape(oval, x, 0.332, z, 1.14, 0.018, 1.14, 0x6dab58)
    for (let i = 0; i < 5; i++)
      box(x, 0.25 + i * 0.27, z - 6.53 - i * 0.39, 12, 0.45, 0.43, i % 2 ? 0x46869a : line)
    box(x, 2.24, z - 8.39, 12, 0.22, 2.12, chalk, 0, -0.16)
    for (const s of [-1, 1]) cyl(x + 5.32 * s, 1, z - 8.72, 0.14, 2.3, slate)
    for (let i = 0; i < 12; i++) tree(x - 10 + i * 1.87, z + 8, 0.82)
  }

  for (let n = -5; n <= 5; n++) {
    const x = 30 * n
    for (let j = -5; j <= 5; j++) {
      if (j === 1) continue
      const z = j >= 2 ? 56 + (j - 2) * 26 : j * 26
      const detail = Math.abs(x) <= 91 && Math.abs(z) <= 58
      box(x, -0.082, z, 26, 0.16, 22, 0xdedbc9)
      box(x, -0.122, z, 26.35, 0.141, 22.35, 0xf4ead6)
      if (detail) {
        for (const s of [-1, 1]) {
          for (let t = -3; t <= 3; t++) {
            tree(x + t * 3.32, 0.0 + z + s * 10.08, 0.65 + rand() * 0.27)
            if (Math.abs(t) < 3) tree(x + 12.39 * s, z + 3.9 * t, 0.64 + rand() * 0.21)
          }
          lamp(x + 5.31 * s, z + s * 10.68, s)
          lamp(x - 5.31 * s, z + s * 10.68, s)
        }
      }
      if (!detail && Math.abs(x) <= 121 && Math.abs(z) <= 85) {
        for (let t = -3; t <= 3; t++) {
          tree(x + t * 3.39, z + 9.73, 0.93, 0, false)
          tree(x - 11.45, z + 2.65 * t, 0.97, 0, false)
        }
        box(x + 5.4, 0.028, z + 4.36, 9.4, 0.11, 6.6, 0x95b361)
        for (let i = 0; i < 6; i++) tree(x + 2 + rand() * 7, z + 2 + rand() * 5, 1.33, 0.08, false)
      }
      if (plots.some((p) => p.x === x && p.z === z)) {
        shadow.add(x, 0.14, z, 29, 22)
        continue
      }
      if (x === -30 && j === 0) {
        stadium(x, z)
        continue
      }
      if ((x === 30 && !j) || (x === 0 && j === 2) || (x === -60 && j === 2)) {
        box(x, -0.032, z, 23, 0.14, 18, 0x91bb59)
        for (let i = 0; i < 8; i++) tree(x + rand() * 19 - 9.5, z + 8.6, 0.86, 0.03)
        box(x, 0.058, z, 1.24, 0.044, 18, 0xe5d0ab)
        box(x, 0.059, z, 24, 0.045, 1.17, 0xe5d0ab)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            const xx = x + a * 6.4,
              zz = z + b * 4.82
            box(xx, 0.076, zz, 10.56, 0.06, 7.3, 0xc7c4af)
            if (x === 30 && a === -1 && b === -1) {
              pagoda(xx, zz)
              continue
            }
            for (const m of [-1, 1])
              for (const l of [-1, 1]) {
                house(xx + m * 2.51, zz + l * 1.81, 4.02, 2.68, 1.83 + Math.floor(rand() * 2) * 1.23)
              }
          }
        continue
      }
      if ((x === 0 && j === -1) || (x === 30 && j === 2) || rand() < 0.091) {
        box(x, -0.032, z, 23.85, 0.14, 18.74, 0x8ebe5b)
        for (let t = 0; t < (detail ? 106 : 19); t++) {
          const u = (rand() - 0.5) * 22.65,
            v = (rand() - 0.5) * 17.65
          if (Math.abs(Math.abs(u) * 0.614 - Math.abs(v)) < 1.18 || Math.hypot(u, v) < 4.65) continue
          if (t % 3) tree(x + u, z + v, 0.86 + rand() * 0.62, 0.04, detail)
          else bush(x + u, z + v, 0.74 + rand())
        }
        box(x, 0.069, z, 21, 0.065, 1.56, 0xe4d5aa, 0.55)
        box(x, 0.066, z, 21, 0.066, 1.3, 0xe4d5aa, -0.55)
        if (x === 0 && j === -1) {
          cyl(x, 0.23, z, 4.28, 0.38, chalk)
          cyl(x, 0.44, z, 3.94, 0.08, 0x52c2bd)
          for (const side of [-1, 1]) box(x + side * 1.01, 2.35, z, 0.69, 4.65, 1.4, 0xca4329, 0, 0.1, 0.38 * side)
        }
        continue
      }
      const high = j < -1 || Math.abs(x) > 60
      const count = detail ? 4 : 3
      for (let k = 0; k < count; k++) {
        const xx = x + (k % 2 === 1 ? 6 : -6) + rand() - 0.5
        const zz = z + (k > 1 ? 4.52 : -4.53)
        const floors = high ? 4 + Math.floor(rand() * 12) : 2 + Math.floor(rand() * 4)
        if (detail && k === 2 && rand() < 0.52) garden(xx, zz, 9.74, 7.83, 12)
        else office(xx, zz, 6 + rand() * 3.6, 4.74 + rand() * 2.17, floors, detail)
      }
      if (detail) {
        for (let k = -3; k <= 3; k++) bush(x + 0.37, z + k * 2.39, 1.21)
        box(x, 0.012, z, 2.5, 0.044, 17.82, 0x93b557)
        box(x, 0.011, z, 22, 0.042, 1.38, 0xa2c063)
        for (const s of [-1, 1])
          for (let k = -1; k <= 1; k++) {
            tree(x + 6 * s + k * 2.12, z, 0.81, 0.04)
          }
      }
    }
  }

  for (let j = -6; j < 6; j++) {
    const x = 15 + j * 30
    for (const s of [-1, 1]) {
      box(x, -0.108, 28 + s * 99, 4.27, 0.08, 168, 0x767f81)
      for (let i = 4; i < 86; i++) {
        const z = 28 + s * (i * 2 + 8)
        if (Math.abs((z - 15 * s - 28) % 26) < 3) continue
        box(x, -0.054, z, 0.065, 0.012, 1, 0xf1e2b6)
      }
    }
    if (crossesRiver(x)) bridge(kit, x, pools)
    const z = 13 + j * 26 + (j >= 1 ? 4 : 0)
    box(0, -0.095, z, 360, 0.089, 4.21, 0x737f81)
    if (Math.abs(z) > 86) continue
    for (let i = -5; i <= 5; i++) {
      const cx = 30 * i
      for (let k = -5; k <= 5; k++) box(cx + k * 2, -0.032, z, 0.98, 0.018, 0.071, 0xf3dd9b)
      for (const s of [-1, 1]) {
        box(cx, -0.023, z + s * 1.82, 24, 0.018, 0.056, line)
        if (Math.abs(cx) > 96) continue
        for (let k = -4; k <= 4; k++) {
          box(cx + s * 11.95, -0.018, z + k * 0.383, 0.89, 0.025, 0.207, line)
          box(cx + 15 + k * 0.383, -0.018, z + s * 3.17, 0.207, 0.025, 0.895, line)
        }
      }
    }
  }
  for (const s of [-1, 1])
    for (let i = -99; i < 99; i += 1.14) {
      const z = river(i) + s * (shore(i) + 2.85)
      if (Math.abs(Math.abs(i % 30) - 15) < 3.41 || z < 15.62 || z > 40.38) continue
      if (rand() < 0.57) tree(i, z, 0.62 + rand() * 0.6, -0.16)
      else bush(i, z, 0.74 + rand() * 0.57)
      if (z > 18 && z < 38 && rand() < 0.7) tree(i, z + s * 1.71, 0.66 + rand() * 0.61, -0.16)
    }
  for (let i = 0; i < 120; i++) {
    const a = (i * TAU) / 120,
      distance = 158 + rand() * 38
    const far = distance > 176
    shape(
      kit.round,
      Math.cos(a) * distance,
      -7,
      Math.sin(a) * distance,
      18 + 17 * rand(),
      16 + rand() * 37,
      23 + rand() * 15,
      far ? 0x97ad9b : 0x81a079,
      a,
    )
  }
}
