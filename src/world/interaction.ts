import * as T from 'three'
import type { Target, TargetId } from './scene.ts'
import { placeSpeech, type Rect } from './speech.ts'

// Batched geometry can contain many different props. Pick their local volumes rather
// than selecting an entire InstancedMesh (which might include a wall or the floor).
type Spot<Id> = Omit<Target, 'id'> & { id: Id }
export function interactions<Id extends string = TargetId>(container: HTMLElement, scene: T.Scene) {
  const ring = new T.Group()
  const arc = new T.RingGeometry(0.91, 1, 16, 1, 0, Math.PI * 0.39)
  const material = new T.MeshBasicMaterial({ color: 0xffb43a, side: T.DoubleSide, toneMapped: false })
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(arc, material)
    m.rotation.z = i * Math.PI / 2
    ring.add(m)
  }
  ring.rotation.x = -Math.PI / 2
  ring.visible = false
  scene.add(ring)
  const v = new T.Vector3()
  let hovered: Id | undefined
  let points: { target: Spot<Id>; box: T.Box3; label: HTMLButtonElement }[] = []

  function bind(targets: Spot<Id>[]) {
    for (const { label } of points) label.style.visibility = 'hidden'
    points = []
    hovered = undefined
    ring.visible = false
    for (const target of targets) {
      const label = container.querySelector<HTMLButtonElement>(`[data-target="${target.id}"]`)
      if (!label || label.disabled) continue
      const box = new T.Box3().setFromCenterAndSize(
        new T.Vector3(...target.center), new T.Vector3(...target.size),
      )
      points.push({ target, box, label })
    }
  }

  function hit(ray: T.Ray) {
    let nearest = Infinity
    let id: Id | undefined
    for (const { target, box } of points) {
      if (!ray.intersectBox(box, v)) continue
      const distance = v.distanceToSquared(ray.origin)
      if (distance < nearest) {
        nearest = distance
        id = target.id
      }
    }
    return id
  }

  function draw(camera: T.Camera, w: number, h: number, active?: Id, closed = false) {
    ring.visible = false
    const bubble = container.querySelector<HTMLElement>('[data-speaker]')
    const footprints: Rect[] = []
    let speaker: Spot<Id> | undefined
    let markerTop = Infinity
    let markerWidth = 0
    const small = w <= 740
    const controls: Rect[] = []
    for (const item of container.querySelectorAll<HTMLElement>('.aiTools, .aiRoomTitle, .aiWatermark, .objectPicker')) {
      if (item.offsetWidth && item.offsetHeight)
        controls.push({ x: item.offsetLeft, y: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight })
    }
    for (const { target, label } of points) {
      const [cx, cy, cz] = target.center
      const [dx, dy, dz] = target.size
      const over = hovered === target.id || label.matches(':hover, :focus-visible')
      label.classList.toggle('over', over)
      if (over || (!hovered && active === target.id)) {
        ring.visible = true
        ring.position.set(cx, Math.max(0.05, cy - dy * 0.5 + 0.05), cz)
        ring.scale.set(Math.max(0.78, dx * 0.65), Math.max(0.68, dz * 0.69), 1)
      }
      if (target.face && target.id === 'staff' && !closed) {
        const [fx, fy, fz] = target.face
        v.set(fx, fy + 0.47, fz).project(camera)
      } else v.set(cx, cy + dy * 0.42, cz).project(camera)
      const x = Math.round((v.x + 1) * w / 2)
      const anchor = Math.round((1 - v.y) * h / 2)
      let y = anchor - (small ? 24 : 29)
      const width = label.offsetWidth
      // Displace only the label; the stem stays connected to the actual model.
      for (let i = 0; i < 3 && footprints.some(p =>
        Math.abs(p.x + p.width / 2 - x) < (p.width + width) / 2 + 5 && Math.abs(p.y + 16 - y) < 39); i++) y -= 40
      const visible = width > 0 && Math.abs(v.z) <= 1 && x > width / 2 + 4 && x < w - width / 2 - 4 &&
        y > 25 && y < h - 40 &&
        !controls.some(box => x + width / 2 > box.x && x - width / 2 < box.x + box.width &&
          y + 16 > box.y && y - 16 < box.y + box.height)
      if (bubble && target.id === bubble.dataset.speaker) {
        speaker = target
        if (visible) {
          markerTop = y - 16
          markerWidth = width
        }
      }
      label.style.visibility = visible ? 'visible' : 'hidden'
      if (visible) {
        if (!label.classList.contains('sQuiet') || over) footprints.push({ x: x - width / 2, y: y - 16, width, height: 32 })
        label.style.setProperty('--stem', `${anchor - y - (small ? 14 : 16)}px`)
        label.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
      }
    }
    if (!bubble || !speaker?.face) return
    const [fx, fy, fz] = speaker.face
    v.set(fx, fy, fz).project(camera)
    const x = (v.x + 1) * w / 2, y = (1 - v.y) * h / 2
    if (Math.abs(v.z) > 1 || x < 0 || x > w || y < 0 || y > h) {
      bubble.style.visibility = 'hidden'
      return
    }
    const projectY = (worldY: number) => (1 - v.set(fx, worldY, fz).project(camera).y) * h / 2
    const head = y - projectY(fy + 0.57)
    const radius = Math.max(16, head, markerWidth / 2 - 7)
    const top = Math.min(markerTop, y - head)
    const bottom = projectY(speaker.center[1] - speaker.size[1] / 2)
    const solo = container.closest('.soloView')
    if (solo) {
      const box = container.getBoundingClientRect()
      for (const item of solo.querySelectorAll<HTMLElement>('.sViewModes, .soloPlace, .soloZoom')) {
        const rect = item.getBoundingClientRect()
        if (rect.width && rect.height)
          controls.push({ x: rect.x - box.x, y: rect.y - box.y, width: rect.width, height: rect.height })
      }
    }
    let minY = solo ? Math.min(68, h * .14) : 12, maxY = h - 10
    if (small) {
      for (const box of controls) {
        if (box.width + bubble.offsetWidth <= w - 20) continue
        if (box.y < h / 3) minY = Math.max(minY, box.y + box.height + 5)
        if (box.y > h * 2 / 3) maxY = Math.min(maxY, box.y - 5)
      }
    }
    const position = placeSpeech({ x, y, radius, top, bottom },
      { width: bubble.offsetWidth, height: bubble.offsetHeight },
      { x: 10, y: minY, width: w - 20, height: maxY - minY }, footprints.concat(controls),
      container.dataset.room === 'meeting' || (solo && bubble.dataset.speaker === 'family') || small)
    if (bubble.dataset.side !== position.side) bubble.dataset.side = position.side
    bubble.style.setProperty('--tip-at', `${position.tip}px`)
    bubble.style.transform = `translate3d(${position.x}px,${position.y}px,0)`
    bubble.style.visibility = 'visible'
  }

  return { bind, hit, draw, hover(id?: Id) { hovered = id } }
}

export function disposeMeshes(root: T.Object3D) {
  const materials = new Set<T.Material>()
  root.traverse((n) => {
    if (n instanceof T.Mesh) {
      n.geometry.dispose()
      if (n instanceof T.InstancedMesh) n.dispose()
      for (const m of Array.isArray(n.material) ? n.material : [n.material]) materials.add(m)
    }
  })
  for (const material of materials) {
    if ('map' in material && material.map instanceof T.Texture) material.map.dispose()
    material.dispose()
  }
}
