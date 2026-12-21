import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createCity } from './city'
import { createFinish } from './finish'
import { createHall, type HallState } from './hall'
import { disposeMeshes, interactions } from './interaction'
import type { Room, TargetId } from './scene'
import { plots, visibleLabels, type SiteId } from './layout'

export type SceneState = {
  selected: SiteId | null
  civicOnly?: boolean
  tier: number
  hall: HallState
  night: boolean
  tray: boolean
  labels: boolean
  free: boolean
  live: boolean
  active?: TargetId
  interactive: boolean
  standaloneHall?: boolean
  focusTarget?: TargetId
  lobbyShot?: 'arrival' | 'phone' | 'counter'
  playbackStart?: number
}
export type SceneControls = {
  set: (s: SceneState) => void
  zoom: (factor: number) => void
  reset: () => void
  examine: (id: TargetId) => void
  skip: () => void
  dispose: () => void
}

type Pose = { target: T.Vector3; camera: T.Vector3; right: number; bottom: number }
type Space = 'street' | Room
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const ease = (v: number) => v * v * (3 - 2 * v)

export function mountWorld(
  container: HTMLElement,
  initial: SceneState,
  lite: boolean,
  select: (id: SiteId) => void,
  interact: (id: TargetId) => void,
  ready: () => void,
  failed: () => void,
): SceneControls {
  const canvas = container.querySelector('canvas')!
  const veil = container.querySelector<HTMLElement>('.veil')!
  const marks = initial.standaloneHall ? [] : plots.map((p) => container.querySelector<HTMLButtonElement>(`[data-site="${p.id}"]`)!)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const finish = lite ? null : createFinish(renderer)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = lite ? T.PCFShadowMap : T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  const targets = interactions(container, scene)
  const camera = new T.PerspectiveCamera(32, 1, 0.45, 560)
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, camera.near, camera.far)
  let activeCamera: T.Camera = camera
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.086
  controls.screenSpacePanning = false
  controls.rotateSpeed = 0.66
  controls.panSpeed = 0.86
  controls.zoomSpeed = 1.12
  const sky = new T.HemisphereLight()
  const key = new T.DirectionalLight()
  const fill = new T.DirectionalLight(0xc3e3f3, 0.41)
  fill.position.set(60, 42, -60)
  key.castShadow = true
  key.shadow.mapSize.setScalar(lite ? 1024 : 2048)
  key.shadow.bias = -0.00028
  key.shadow.normalBias = 0.036
  key.shadow.radius = 2
  scene.add(sky, key, key.target, fill)
  const city = createCity(lite)
  scene.add(city.root)
  let hall: ReturnType<typeof createHall> | null = null
  let state = initial,
    space: Space = 'street',
    disposed = false
  let w = 0,
    h = 0,
    hidden = false,
    right = 0,
    bottom = 0,
    first = true,
    nextDraw = 0,
    frame = 0
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let flight:
    | { from: Pose; to: Pose; start: number; duration: number; arrive?: () => void; lift: boolean }
    | undefined
  const current = (): Pose => ({ camera: camera.position.clone(), target: controls.target.clone(), right, bottom })

  const plinth = new T.MeshLambertMaterial({color:0xcadfd9})
  const interiorLight = {
    lobby:   [0xcbdcd6,0xffe2b8,0xfff1dd],
    system:  [0x233f59,0xcce9ff,0xd0edff],
    meeting: [0xe5d2b8,0xffddb2,0xfff1df],
    clinic:  [0xc2dae6,0xf7fcff,0xe1f3ff],
    lab:     [0x526f80,0xd2f7ff,0xe1edff],
    review:  [0xa6c7c5,0xffe8c0,0xfff6ec],
  }
  function light() {
    const room = space !== 'street'
    const dark = state.night && !room
    const palette = space==='street' ? undefined : interiorLight[space]
    if (palette) plinth.color.setHex(palette[0])
    const bg = palette ? palette[0] : dark ? 0x244560 : 0xffefcf
    scene.background = new T.Color(bg)
    scene.fog = new T.Fog(bg, room ? 235 : 203, room ? 340 : 349)
    sky.color.setHex(palette ? palette[2] : dark ? 0x84a1e5 : 0xe3f2ff)
    sky.groundColor.setHex(dark ? 0x506195 : 0xded6cc)
    sky.intensity = dark ? 0.64 : space==='system' ? 1.88 : room ? 2.16 : 1.82
    key.position.set(room ? 17 : -64, room ? 26 : 53, room ? 23 : 32)
    if (space==='meeting' || space==='lobby') key.position.set(-21,23,18)
    key.color.setHex(palette ? palette[1] : dark ? 0x91bdff : 0xffe6bd)
    key.intensity = dark ? 0.78 : room ? 1.82 : 2.91
    fill.intensity = dark ? 0.17 : 0.42
    const sc = key.shadow.camera,
      size = room ? 18 : 89
    Object.assign(sc, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 210 })
    sc.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
    veil.style.backgroundColor = dark ? '#152d3e' : '#e8efe8'
  }
  function fit() {
    const room = space !== 'street'
    controls.minDistance = room ? 13 : 17
    controls.maxDistance = room ? 210 : 465
    controls.minPolarAngle = room ? 0.5 : 0.13
    controls.maxPolarAngle = room ? 1.34 : 1.29
    controls.minAzimuthAngle = room ? -0.55 : -Infinity
    controls.maxAzimuthAngle = room ? 1.24 : Infinity
    controls.maxTargetRadius = room ? (state.standaloneHall ? 11 : 8) : 89
    const rotate = state.free || !!state.selected
    controls.enableRotate = rotate
    controls.mouseButtons.LEFT = rotate ? T.MOUSE.ROTATE : T.MOUSE.PAN
    controls.touches.ONE = rotate ? T.TOUCH.ROTATE : T.TOUCH.PAN
  }
  function pose(kind: Space, close = false): Pose {
    if (state.standaloneHall && state.focusTarget && kind!=='street' && hall) {
      const item = hall.targets(kind).find(o=>o.id===state.focusTarget)
      if (item) {
        const face = item.face
        const target = vec(...(face ?? item.center))
        const conference = kind==='meeting' && !!face
        if (conference) {
          target.x *= .53
          target.y = 3.45
          target.z = -2.25
        } else if (face) target.y -= .22
        const direction = vec(-target.x*.035,face ? .36 : .64,1).normalize()
        const distance = conference ? Math.max(25,21*h/w) :
          Math.max(face ? 18 : 23, (face ? 14 : 18)*h/w)
        return {target,camera:target.clone().addScaledVector(direction,distance),right:0,bottom:0}
      }
    }
    if (kind==='lobby' && state.standaloneHall && state.lobbyShot) {
      const shot = state.lobbyShot
      const mobile = window.matchMedia('(max-width:820px)').matches
      const close = shot==='phone'
      const counter = shot==='counter'
      const target = counter ? vec(-.85,2.45,0) : vec(2.34,close ? 1.72 : 2.35,3.05)
      const distance = counter ? Math.max(35,25*h/w) : close ? Math.max(13,9*h/w) : Math.max(23,17*h/w)
      const direction = counter ? vec(.3,.57,1) : vec(close ? .16 : .23,close ? .31 : .48,1)
      const reserved = !mobile && close ? Math.min(462,Math.max(374,w*.34)) : 0
      return {
        target, camera: target.clone().addScaledVector(direction.normalize(),distance),
        right: reserved, bottom: !mobile && shot==='arrival' ? Math.min(178,h*.27) : 0,
      }
    }
    const small = w <= 740
    const p = plots.find((p) => p.id === state.selected)
    const overview = kind === 'street' && !p
    const panel = kind === 'street' && state.tray && !close
    // Leave space for notifications on the right on tablets, above the sites on phones.
    const right = overview && !small ? T.MathUtils.clamp((1460 - w) * 0.36, 0, 196)
      : panel && !small ? Math.min(456, w * 0.43) : 0
    const bottom = panel && small && p ? h * 0.54 : 0
    const viewWidth = w - right
    const viewHeight = h - bottom
    let target: T.Vector3, direction: T.Vector3, distance: number
    const fitArea = (dx: number, dy: number) =>
      Math.max((dx * h) / viewWidth, (dy * h) / viewHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    if (kind !== 'street') {
      target = vec(0, kind === 'lobby' ? 2.55 : 2.48, 0)
      direction = kind === 'lobby' ? vec(0.35, 0.69, 1)
        : kind === 'review' ? vec(0.05, 0.72, 1)
        : kind === 'meeting' ? vec(0.24, 0.72, 1) : vec(0.2, 0.7, 1)
      if (state.standaloneHall) {
        const reserved = Math.min(80, h * .19)
        distance = fitArea(kind === 'lobby' ? 29.9 : 26.6, Math.max(18.2, 16.8 * viewHeight / Math.max(90, viewHeight - reserved)))
      } else distance = kind === 'lobby' ? fitArea(31.5, 21.6) : fitArea(28.4, small ? 21.6 : 19.8)
    } else if (p) {
      target = vec(p.x, p.h * 0.4, p.z + 0.45)
      direction = close ? vec(0.19, 0.45, 1) : vec(0.48, 0.67, 1)
      distance = fitArea(close ? 24 : 35, close ? 16.5 : p.h > 13 ? 31 : 25)
    } else if (small) {
      const frames = [
        { target: vec(-12, 0.65, -10), direction: vec(-0.18, 1, 1), width: 162 },
        { target: vec(2, 0.65, 15), direction: vec(0.16, 0.9, 1), width: 155 },
        { target: vec(34, 0.65, 6), direction: vec(0.39, 0.8, 1), width: 110 },
      ]
      const frame = frames[state.tier]
      target = frame.target
      direction = frame.direction
      distance = fitArea(frame.width, 164)
    } else {
      target = vec(0, 0.65, 1.8)
      direction = state.free ? vec(0.39, 0.8, 1) : vec(1, 1, 1)
      distance = fitArea(170, state.free ? 94 : 106)
    }
    return {
      target,
      camera: target.clone().addScaledVector(direction.normalize(), Math.min(distance, 460)),
      right,
      bottom: overview ? (small ? -222 : Math.min(0, h - 600)) : bottom,
    }
  }
  function citizenPose() {
    if (state.standaloneHall) return pose('lobby')
    const item = hall?.targets('lobby').find(target => target.id === 'citizen')
    if (!item) return pose('lobby')
    const target = vec(...item.center)
    const distance = Math.max(14, 12 / camera.aspect)
    target.y += w <= 740 ? 1.9 : 0.85
    const closeUp = {
      target, camera: target.clone().addScaledVector(vec(0.25, 0.34, 1).normalize(), distance),
      right: 0,
      bottom: 0,
    }
    positionSpeaker(closeUp)
    return closeUp
  }
  function positionSpeaker(end: Pose) {
    // Very short split views need room above the speaker and between the lower controls.
    if (w > 740 || h >= 270) return
    end.bottom -= Math.min(h * 0.26, 270 - h)
    end.right = Math.max(0, 390 - w)
  }
  function examination(id: TargetId) {
    if (!hall || space === 'street' || !state.interactive) return
    const item = hall.targets(space).find(item => item.id === id)
    if (!item) return
    const end = pose(space)
    const delta = vec(...item.center).sub(end.target).multiplyScalar(0.64)
    end.camera.lerp(end.target, space === 'clinic' ? 0.16 : w <= 740 ? 0.22 : 0.18).add(delta)
    end.target.add(delta)
    if (item.face && w <= 740 && !(id === 'staff' && state.hall.closed)) {
      end.bottom = -h * 0.36
      positionSpeaker(end)
    }
    return end
  }
  function apply(p: Pose) {
    controls.target.copy(p.target)
    camera.position.copy(p.camera)
    right = p.right
    bottom = p.bottom
    camera.setViewOffset(w, h, right / 2, bottom / 2, w, h)
    camera.lookAt(controls.target)
    camera.updateMatrixWorld()
  }
  function travel(to: Pose, ms: number, arrive?: () => void, lift = false) {
    controls.enabled = false
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    flight = { from: current(), to, start: performance.now(), duration: reduce ? 1 : ms, arrive, lift }
    canvas.style.cursor = 'default'
  }
  function bindTargets() {
    targets.bind(space !== 'street' && hall && state.interactive ? hall.targets(space) : [])
  }
  function showRoom(kind: Room) {
    if (space !== 'street' && space !== kind && !reduce) veil.style.opacity = '0.85'
    if (!hall) {
      hall = createHall()
      const floor = new T.Mesh(new T.PlaneGeometry(470, 470), plinth)
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -0.51
      floor.receiveShadow = true
      hall.root.add(floor)
      scene.add(hall.root)
    }
    space = kind
    hall.update(performance.now() * 0.001, state.hall)
    bindTargets()
    hall.root.visible = true
    city.root.visible = false
    city.roof.position.y = 0
    fit()
    light()
    const end = pose(space)
    const start = { ...end, camera: end.camera.clone().lerp(end.target, state.lobbyShot==='arrival' ? -0.23 : 0.14) }
    start.camera.x += 2
    apply(start)
    travel(end, 560)
  }
  function focus(animate = true) {
    if (state.standaloneHall && space === state.hall.view) {
      apply(pose(space))
      flight = undefined
      veil.style.opacity = '0'
      controls.enabled = true
      return
    }
    const inside = state.selected === 'civic'
    if (inside && space === 'street') {
      if (!animate) {
        showRoom(state.hall.view)
        return
      }
      travel(pose('street', true), 1190, () => showRoom(state.hall.view), true)
      return
    }
    if (inside && space !== state.hall.view) {
      showRoom(state.hall.view)
      return
    }
    if (!inside && space !== 'street') {
      if (hall) hall.root.visible = false
      city.root.visible = true
      space = 'street'
      bindTargets()
      light()
      apply({ target: vec(0, 4, 0), camera: vec(10, 19, 35), right: 0, bottom: 0 })
      veil.style.opacity = '1'
    }
    fit()
    city.roof.position.y = 0
    flight = undefined
    if (animate) travel(pose(space), 810)
    else {
      apply(pose(space))
      controls.enabled = true
      veil.style.opacity = '0'
    }
  }
  function resize() {
    const width = container.clientWidth,
      height = container.clientHeight
    hidden = !width || !height
    if (hidden || (w === width && h === height)) return
    w = width
    h = height
    renderer.setPixelRatio(
      Math.min(lite ? 1 : 1.65, devicePixelRatio, Math.sqrt((lite ? 1100000 : 3100000) / (w * h))),
    )
    renderer.setSize(w, h, false)
    finish?.resize()
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Opening the split view resizes the canvas during the flight from the city.
    if (flight?.lift) {
      flight.to = pose('street', true)
      return
    }
    focus(false)
    if (space === 'lobby' && state.interactive && state.active === 'citizen') apply(citizenPose())
    else if (state.active && container.querySelector('[data-speaker]')) {
      const end = examination(state.active)
      if (end) apply(end)
    }
  }
  const observer = new ResizeObserver(resize)
  light()
  resize()
  observer.observe(container)

  const fromPointer = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return new T.Vector2(((e.clientX - rect.left) / w) * 2 - 1, 1 - ((e.clientY - rect.top) / h) * 2)
  }
  const caster = new T.Raycaster()
  const ground = new T.Plane(vec(0, 1, 0), 0)
  const point = vec(0, 0, 0)
  function pick(e: PointerEvent) {
    if (flight) return
    caster.setFromCamera(fromPointer(e), activeCamera)
    if (space !== 'street') return targets.hit(caster.ray)
    if (!caster.ray.intersectPlane(ground, point)) return
    const mapping = city.sites.filter(
      (o) => Math.abs(o.position.x - point.x) < 39 && Math.abs(o.position.z - point.z) < 39,
    )
    let obj = caster.intersectObjects(mapping, true)[0]?.object
    while (obj && !obj.userData.site) obj = obj.parent!
    const id=obj?.userData.site as SiteId | undefined
    return state.civicOnly&&id!=='civic'?undefined:id
  }
  let down: T.Vector2 | undefined,
    lastMove = 0
  function press(e: PointerEvent) {
    down = e.button === 0 && e.isPrimary ? new T.Vector2(e.clientX, e.clientY) : undefined
  }
  function release(e: PointerEvent) {
    if (down && down.distanceTo(new T.Vector2(e.clientX, e.clientY)) <= 5) {
      const id = pick(e)
      if (id && space === 'street') select(id as SiteId)
      else if (id && state.interactive) interact(id as TargetId)
    }
    down = undefined
  }
  function hover(e: PointerEvent) {
    if (down && down.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 5) down = undefined
    if (e.buttons || e.pointerType === 'touch' || performance.now() - lastMove < 75) return
    lastMove = performance.now()
    const id = pick(e)
    if (space !== 'street') targets.hover(id as TargetId | undefined)
    canvas.style.cursor = id ? 'pointer' : 'grab'
  }
  function leave() { targets.hover() }
  function cancelPress() { down = undefined }
  function lost(e: Event) {
    e.preventDefault()
    failed()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', cancelPress)
  const projected = vec(0, 0, 0)
  function labels() {
    if (space !== 'street') {
      if (state.interactive) targets.draw(activeCamera, w, h, state.active, state.hall.closed)
      for (const mark of marks) mark.style.visibility = 'hidden'
      return
    }
    if (state.standaloneHall) return
    const needle = container.querySelector<HTMLElement>('.needle')
    if (needle) needle.style.transform = `rotate(${controls.getAzimuthalAngle()}rad)`
    const views = plots.map((p, i) => {
      projected.set(p.x, p.h + 0.76, p.z).project(activeCamera)
      const x = Math.round((projected.x + 1) * w * 0.5)
      const y = Math.round((1 - projected.y) * h * 0.5) - (w <= 740 ? 26 : 33)
      return { id: p.id, x, y, width: marks[i].offsetWidth || 143, current: marks[i].dataset.current === 'true' }
    })
    const obstacles = Array.from(container.querySelectorAll<HTMLElement>('.cityAlerts, .cityStatus, .mapTools, .mapCredit'),
      el => ({ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }))
    const candidates = views.filter(({ x, y, width, current }) => ((w > 740 && !state.civicOnly) || current) &&
      !obstacles.some(box => box.width && x + width / 2 + 4 > box.x && x - width / 2 - 4 < box.x + box.width &&
        y + 22 > box.y && y - 22 < box.y + box.height))
    const visible = state.labels && !state.selected ? visibleLabels(candidates, w, h) : []
    views.forEach(({ id, x, y }, i) => {
      const el = marks[i]
      const behindTray = state.tray && (w <= 740 || x + views[i].width / 2 > w - Math.min(w * 0.43, 456))
      const show = visible.includes(id) && !behindTray
      el.style.visibility = show ? 'visible' : 'hidden'
      if (show) el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
    })
  }
  function draw(now: number) {
    if (disposed) return
    frame = requestAnimationFrame(draw)
    // Opening the archive from the finale mounts the world behind a paused modal.
    if ((!state.live && !first) || hidden || document.hidden || (!flight && now < nextDraw)) return
    nextDraw = now + (lite ? 46 : 22)
    if (flight) {
      const { from, to, start, duration, arrive, lift } = flight
      const u = T.MathUtils.clamp((now - start) / duration, 0, 1),
        t = ease(u)
      const eye = from.camera.clone().lerp(to.camera, t)
      if (lift) eye.y += Math.sin(u * Math.PI) * 6.24
      apply({
        camera: eye,
        target: from.target.clone().lerp(to.target, t),
        right: T.MathUtils.lerp(from.right, to.right, t),
        bottom: T.MathUtils.lerp(from.bottom, to.bottom, t),
      })
      if (lift) {
        if (state.selected === 'civic') city.roof.position.y = 13 * ease(Math.max(0, (u - 0.59) / 0.41))
        veil.style.opacity = String(ease(Math.max(0, (u - 0.82) / 0.18)))
      } else veil.style.opacity = String(Math.max(0, 1 - u * 2.44) * parseFloat(veil.style.opacity || '0'))
      if (u >= 1) {
        flight = undefined
        controls.enabled = true
        arrive?.()
      }
    } else controls.update()
    const t = now * 0.001
    if (space === 'street') {
      const fog = scene.fog as T.Fog
      fog.near = Math.max(118, controls.getDistance() + 36)
      fog.far = fog.near + 146
      city.update(t, state.night)
    } else {
      const replayTime = state.playbackStart === undefined ? undefined : Math.min(8, Math.max(0, (now - state.playbackStart) / 1000))
      if (replayTime !== undefined) renderer.shadowMap.needsUpdate = true
      const frameState = replayTime === undefined ? state.hall : { ...state.hall, replayTime }
      hall?.update(reduce ? 0 : t, frameState)
    }
    camera.updateMatrixWorld()
    activeCamera = camera
    // Both lenses share the orbit target and zoom distance. Picking follows the actual projection.
    if (!state.free && !state.selected && space === 'street') {
      const top = controls.getDistance() * Math.tan((camera.fov * Math.PI) / 360)
      ortho.top = top
      ortho.bottom = -top
      ortho.left = -top * camera.aspect
      ortho.right = -ortho.left
      ortho.position.copy(camera.position)
      ortho.quaternion.copy(camera.quaternion)
      ortho.setViewOffset(w, h, right / 2, bottom / 2, w, h)
      ortho.updateProjectionMatrix()
      ortho.updateMatrixWorld()
      activeCamera = ortho
    }
    labels()
    if (finish) finish.draw(scene, activeCamera, controls.getDistance(), space === 'street', state.night)
    else renderer.render(scene, activeCamera)
    if (first) {
      first = false
      ready()
    }
  }
  frame = requestAnimationFrame(draw)
  return {
    set(next) {
      const prev = state
      state = next
      if (prev.interactive !== state.interactive) bindTargets()
      if (prev.playbackStart !== state.playbackStart || prev.hall.closed !== state.hall.closed ||
          prev.hall.parameters !== state.hall.parameters ||
          prev.hall.authorization !== state.hall.authorization || prev.hall.passed !== state.hall.passed ||
          prev.hall.plan !== state.hall.plan || prev.hall.outcome !== state.hall.outcome ||
          prev.hall.active!==state.hall.active || prev.hall.playback!==state.hall.playback)
        renderer.shadowMap.needsUpdate = true
      if (prev.night !== state.night) light()
      if (prev.free !== state.free) focus()
      if (
        prev.selected !== state.selected ||
        (state.selected === 'civic' &&
          (state.hall.view !== prev.hall.view || (!prev.hall.closed && state.hall.closed)))
      ) {
        focus()
      } else if (state.standaloneHall && (state.focusTarget!==prev.focusTarget ||
          (space==='lobby' && state.lobbyShot!==prev.lobbyShot))) {
        travel(pose(space), 520)
      } else if (w <= 740 && prev.tier !== state.tier && !state.selected) {
        travel(pose('street'), 420)
      } else if (prev.tray !== state.tray && state.selected && !flight?.lift) {
        travel(pose(space), 450)
      } else if (space === 'lobby' && prev.active === 'citizen' && !state.active && !state.tray) {
        travel(pose(space), 460)
      } else if (space === 'lobby' && state.active === 'citizen' && prev.active !== 'citizen' && state.interactive) {
        travel(citizenPose(), 460)
      } else if (
        prev.hall.service !== state.hall.service ||
        state.hall.issued !== prev.hall.issued ||
        prev.hall.closed !== state.hall.closed
      ) {
        renderer.shadowMap.needsUpdate = true
      }
    },
    reset: () => focus(),
    skip() {
      if (!flight) return
      if (flight.lift) showRoom(state.hall.view)
      apply(pose(space))
      flight = undefined
      controls.enabled = true
      veil.style.opacity = '0'
    },
    examine(id) {
      const end = examination(id)
      if (end) travel(end, 460)
    },
    zoom(factor) {
      if (flight) return
      const end = current()
      const v = end.camera.sub(end.target)
      v.setLength(T.MathUtils.clamp(v.length() * factor, controls.minDistance, controls.maxDistance))
      end.camera.add(end.target)
      travel(end, 282)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointermove', hover)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', cancelPress)
      city.water.dispose()
      disposeMeshes(scene)
      key.shadow.dispose()
      finish?.dispose()
      renderer.dispose()
    },
  }
}
