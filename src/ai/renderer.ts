import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createFinish } from '../world/finish'
import type { Target } from '../world/scene'
import { disposeMeshes, interactions } from '../world/interaction'

type RoomModel<Id, Visual> = {
  node: T.Group
  targets: (Omit<Target, 'id'> & { id: Id })[]
  update: (time: number, state: Visual) => void
}

export function mountScene<Room extends string, Id extends string, Visual>(
  container: HTMLElement, select: (id: Id) => void, lost: () => void, build: (room: Room) => RoomModel<Id, Visual>,
) {
  const canvas = container.querySelector('canvas')!
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  const finish = createFinish(renderer)
  const scene = new T.Scene()
  scene.background = new T.Color(0xdcefe8)
  const camera = new T.PerspectiveCamera(32, 1, 0.45, 560)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = true
  controls.minDistance = 10
  controls.maxDistance = 130
  controls.minPolarAngle = 0.36
  controls.maxPolarAngle = 1.33
  controls.minAzimuthAngle = -0.85
  controls.maxAzimuthAngle = 0.96
  const key = new T.DirectionalLight(0xfff0de, 1.9)
  key.position.set(16, 27, 20)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  key.shadow.normalBias = 0.036
  key.shadow.bias = -0.00026
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 100 })
  key.shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const floor = new T.Mesh(new T.PlaneGeometry(300, 300), new T.MeshLambertMaterial({ color: 0xc9e4dd }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.51
  floor.receiveShadow = true
  scene.add(new T.HemisphereLight(0xe3f2ff, 0xded6cc, 2.25), key, floor)
  const marks = interactions<Id>(container, scene)
  const rooms = new Map<Room, RoomModel<Id, Visual>>()
  let room: RoomModel<Id, Visual> | undefined
  let visual: Visual, active: Id | undefined, paused = false
  let width = 0, height = 0, frame = 0, next = 0
  let flight: { eye: T.Vector3; at: T.Vector3; start: number; from: T.Vector3; aim: T.Vector3 } | undefined
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function focus(id?: Id, instant = false) {
    const point = room?.targets.find(t => t.id === id)
    const at = new T.Vector3(0, 2.45, 0)
    const eye = new T.Vector3(0.22, 0.68, 1)
    const extent = Math.max(27.3 / camera.aspect, width <= 740 ? 21.6 : 19.4)
    const council = room?.node.name === 'meeting'
    if (point) {
      at.lerp(new T.Vector3(...point.center), council ? 0.1 : point.face ? 0.84 : 0.52)
      if (point.face) {
        at.y += council ? 0.35 : 1
        eye.y = council ? 0.65 : 0.44
      }
    }
    const distance = extent / (2 * Math.tan(T.MathUtils.degToRad(16)))
    eye.setLength(distance * (council ? 0.98 : point?.face ? 0.57 : point ? 0.81 : 1)).add(at)
    flight = { eye, at, start: performance.now(), from: camera.position.clone(), aim: controls.target.clone() }
    if (instant || reduced) {
      flight = undefined
      camera.position.copy(eye)
      controls.target.copy(at)
      controls.update()
    }
  }
  function resize() {
    width = container.clientWidth
    height = container.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2800000 / (width * height))))
    renderer.setSize(width, height, false)
    finish.resize()
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    focus(active, true)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  let down: T.Vector2 | undefined
  function pick(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect()
    pointer.set((event.clientX - bounds.left) / width * 2 - 1, 1 - (event.clientY - bounds.top) / height * 2)
    ray.setFromCamera(pointer, camera)
    return marks.hit(ray.ray)
  }
  function press(event: PointerEvent) {
    flight = undefined
    down = event.isPrimary && !event.button ? new T.Vector2(event.clientX, event.clientY) : undefined
  }
  function move(event: PointerEvent) {
    if (down && down.distanceTo(new T.Vector2(event.clientX, event.clientY)) > 5) down = undefined
    if (!event.buttons && event.pointerType !== 'touch') {
      const id = pick(event)
      marks.hover(id)
      canvas.style.cursor = id ? 'pointer' : 'grab'
    }
  }
  function release(event: PointerEvent) {
    const id = down && pick(event)
    down = undefined
    if (id && !paused) select(id)
  }
  function leave() { marks.hover(); down = undefined }
  const events = new AbortController()
  const opts = { signal: events.signal }
  canvas.addEventListener('pointerdown', press, opts)
  canvas.addEventListener('pointermove', move, opts)
  canvas.addEventListener('pointerup', release, opts)
  canvas.addEventListener('pointercancel', leave, opts)
  canvas.addEventListener('pointerleave', leave, opts)
  canvas.addEventListener('webglcontextlost', lost, opts)
  function draw(time: number) {
    frame = requestAnimationFrame(draw)
    if (!room || !width || !height || document.hidden || time < next) return
    next = time + (flight ? 16 : 32)
    if (flight) {
      const progress = T.MathUtils.smoothstep(time - flight.start, 0, 440)
      camera.position.lerpVectors(flight.from, flight.eye, progress)
      controls.target.lerpVectors(flight.aim, flight.at, progress)
      if (progress === 1) flight = undefined
    }
    controls.update()
    camera.updateMatrixWorld()
    room.update(time / 1000, visual)
    marks.draw(camera, width, height, active)
    finish.draw(scene, camera, controls.getDistance(), false, false)
  }
  frame = requestAnimationFrame(draw)
  return {
    set(kind: Room, state: Visual, id: Id | undefined, frozen: boolean) {
      const incoming = rooms.get(kind) ?? build(kind)
      const changed = room !== incoming
      if (changed) {
        if (room) room.node.visible = false
        if (!rooms.has(kind)) {
          rooms.set(kind, incoming)
          scene.add(incoming.node)
        }
        room = incoming
        room.node.visible = true
      }
      if (changed || paused !== frozen) marks.bind(incoming.targets)
      if (changed || id !== active) focus(id, changed)
      active = id
      paused = frozen
      visual = state
      renderer.shadowMap.needsUpdate = true
    },
    reset: () => focus(),
    zoom(factor: number) {
      flight = undefined
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target)
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      events.abort()
      controls.dispose()
      disposeMeshes(scene)
      key.shadow.dispose()
      finish.dispose()
      renderer.dispose()
    },
  }
}
