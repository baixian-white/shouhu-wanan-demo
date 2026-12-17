import { useEffect, useRef, useState } from 'react'
import {
  Building2,
  BookOpen,
  CarFront,
  Cpu,
  GraduationCap,
  Hospital,
  ShieldCheck,
  Landmark,
  TriangleAlert,
  LocateFixed,
  Layers,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Moon,
  MapPinned,
  ChevronDown,
  ArrowRight,
  Rotate3D,
  Sunset,
  Map,
  Eye,
  EyeOff,
  Settings2,
  ChevronRight,
  ArrowLeft,
  FastForward,
  PanelRightOpen,
  PanelRightClose,
  CloudSun,
  X,
} from 'lucide-react'
import { getService, layers } from './lesson'
import { actOrder, plots, type SiteId } from './world/layout'
import type { SceneState, SceneControls } from './world/engine'
import type { Room } from './world/scene'
import { incidentBrief, modes, type PanelProps } from './round'
import type { Safety } from './lesson/journey'
import { byRoom, materials } from './lesson/materials'
import { Reader } from './Materials'
import { RoomBar, StoryStatus, useStory } from './Story'

export const icons = {
  civic: Landmark,
  university: GraduationCap,
  security: ShieldCheck,
  hospital: Hospital,
  ev: CarFront,
  ai: Cpu,
}
type Props = {
  p: PanelProps
  selected: SiteId | null
  select: (id: SiteId | null) => void
  tray: boolean
  toggle: () => void
  showIncident: boolean
  live: boolean
  room: Room
  changeRoom: (id: Room) => void
  safety: Safety
  offline: boolean
  timeline: () => void
  notify: (s: string) => void
}

export function World({
  p,
  selected,
  select,
  tray,
  toggle,
  showIncident,
  live,
  room,
  changeRoom,
  safety,
  offline,
  timeline,
  notify,
}: Props) {
  const round = p.r
  const s = round.lesson,
    ev = incidentBrief(round),
    preview = s.step === 1 && !s.decision && round.teamDraft.plan,
    service = getService(preview ? { ...s, decision: { ...round.teamDraft, plan: preview } } : s)
  const [night, setNight] = useState(false)
  const [lite, setLite] = useState(false)
  const [labels, setLabels] = useState(true)
  const [free, setFree] = useState(true)
  const [menu, setMenu] = useState<'sites' | 'layers' | null>(null)
  const [full, setFull] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [opening, setOpening] = useState(location.hash !== '#city' && !round.accepted && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [entering, setEntering] = useState(false)
  const [reading, setReading] = useState(false)
  const material = byRoom[room]
  const accepted = useRef(round.accepted)
  const scene = useRef<SceneControls | null>(null)
  const indoor = selected === 'civic'
  const interactive = indoor && !tray && !s.paused && !offline && ready
  const story = useStory({ p, safety, room, changeRoom, toggle, read: () => setReading(true), reading }, interactive, scene)
  const point = useRef(story.point)
  point.current = story.point
  const host = useRef<HTMLDivElement>(null)
  const selectRef = useRef(select)
  selectRef.current = select
  const cfg: SceneState = {
    selected,
    night,
    labels,
    free,
    tray,
    live: live && !reading,
    interactive,
    active: story.active,
    playbackStart: story.playbackStart,
    hall: {
      view: room,
      active: interactive ? story.active : undefined,
      decided: !!s.decision,
      ...service,
      time: ev.time,
      plan: s.decision?.plan ?? (round.teamDraft.plan || undefined),
      verified: s.decision?.verified ?? round.teamDraft.verified,
      previous: round.previous,
      parameters: safety.value === 'parameters' || safety.value === 'both',
      authorization: safety.value === 'authorization' || safety.value === 'both',
      passed: s.designPassed,
      attempt: s.designLast,
      playback: story.playback,
      inquiry: s.step === 0 && (s.scope === 'limited' || s.scope === 'narrowed')
        ? {
            inspected: s.inspected,
            phase: s.revealed ? 'confirmed' : s.inspected.length === layers.length ? 'incident' : 'boundary',
          }
        : undefined,
      confirmed: s.revealed,
    },
  }
  const latest = useRef(cfg)
  latest.current = cfg
  useEffect(() => {
    let dead = false
    setReady(false)
    setError(false)
    import('./world/engine')
      .then(({ mountWorld }) => {
        if (dead) return
        scene.current = mountWorld(
          host.current!,
          latest.current,
          lite,
          (id) => selectRef.current(id),
          (id) => point.current(id),
          () => setReady(true),
          () => setError(true),
        )
      })
      .catch((e) => {
        console.error(e)
        setError(true)
      })
    return () => {
      dead = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [lite])
  useEffect(() => {
    scene.current?.set(cfg)
  })
  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  useEffect(() => {
    setMenu(null)
    if (selected || tray) setOpening(false)
  }, [selected, tray, room])
  useEffect(() => { setReading(false) }, [room, selected, s.step, tray])
  useEffect(() => {
    if (accepted.current && !round.accepted && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      setOpening(true)
    accepted.current = round.accepted
  }, [round.accepted])
  useEffect(() => {
    if (!ready || !opening || selected || tray || s.paused || offline || round.accepted) return
    const enter = window.setTimeout(() => {
      if (document.hidden) return
      setOpening(false)
      setEntering(true)
      selectRef.current('civic')
    }, 3800)
    const cancel = () => setOpening(false)
    window.addEventListener('pointerdown', cancel)
    window.addEventListener('keydown', cancel)
    window.addEventListener('wheel', cancel)
    return () => {
      clearTimeout(enter)
      window.removeEventListener('pointerdown', cancel)
      window.removeEventListener('keydown', cancel)
      window.removeEventListener('wheel', cancel)
    }
  }, [opening, ready, selected, tray, s.paused, offline, round.accepted])
  useEffect(() => {
    if (!entering) return
    const timer = window.setTimeout(() => setEntering(false), 1800)
    return () => clearTimeout(timer)
  }, [entering])
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器不支持全屏')
    }
  }
  const showTools = !tray || !!selected
  const choose = (id: SiteId) => {
    setMenu(null)
    select(id)
  }
  return (
    <div
      ref={host}
      className={`world ${night && !indoor ? 'night' : ''} ${selected && tray ? 'split' : ''} ${indoor ? 'inside' : ''}`}
      data-room={indoor ? room : 'street'}
    >
      <canvas key={String(lite)} aria-label="皖安城三维场景" onPointerDown={() => setMenu(null)} />
      <div className="veil" />
      {!ready && !error && (
        <div className="loading">
          <img src="/wan.svg" alt="" />
          <b>守护皖安</b>
          <span>正在构建皖安城</span>
          <i />
        </div>
      )}
      {error && (
        <section className="fallback">
          <Building2 size={38} />
          <strong>三维场景暂不可用</strong>
          <button className="soft" onClick={() => setLite(!lite)}>
            {lite ? '重试标准模式' : '切换轻量模式'}
          </button>
          {indoor && <button className="primary" onClick={toggle}>{tray ? '收起工作台' : '展开工作台'}</button>}
          {plots.map((p) => (
            <button key={p.id} onClick={() => choose(p.id)}>
              {p.name}
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
      {plots.map((p) => {
        const Icon = icons[p.id],
          urgent = p.id === 'civic' && !s.revision
        return (
          <button
            type="button"
            key={p.id}
            data-site={p.id}
            className={`place ${urgent ? 'urgent' : ''} site-${p.id}`}
            onClick={() => choose(p.id)}
            aria-label={p.name}
          >
            <span>
              {urgent ? <TriangleAlert size={17} strokeWidth={2.6} /> : <Icon size={16} strokeWidth={2.35} />}
              {p.name}
            </span>
            <i />
          </button>
        )
      })}
      {selected ? (
        <div className="locationBar">
          <button className="float back" onClick={() => select(null)}>
            <ArrowLeft size={17} />
            城市全景
          </button>
          {indoor && <RoomBar p={p} room={room} changeRoom={changeRoom} timeline={timeline} tray={tray} />}
          {indoor && !tray && <button className="float studyLink" aria-label="随案资料" aria-haspopup="dialog"
            title={`随案资料 · ${materials[material].label}`} onClick={() => setReading(true)}>
            <BookOpen size={17} /><span>{materials[material].label}</span>
          </button>}
        </div>
      ) : (
        <button
          className="float weather"
          onClick={() => setNight(!night)}
          aria-label={night ? '切换日景' : '切换夜景'}
          title={night ? '切换日景' : '切换夜景'}
        >
          {night ? <Moon className="sun" size={22} /> : <CloudSun className="sun" size={24} />}
          <strong>{ev.time}</strong>
          <i />
          {night ? '夜景' : service.deadline ? '日落' : '晴朗'}
          <ChevronDown size={14} />
        </button>
      )}
      {indoor && reading && <Reader lesson={s} initial={material} close={() => setReading(false)} />}
      {indoor && !tray && ready && <>
        <StoryStatus p={p} room={room} />
        {story.markers}
        {story.citizenScreen}
        {entering && <button className="float skipIntro" onClick={() => { scene.current?.skip(); setEntering(false) }}>
          <FastForward size={15} />跳过运镜
        </button>}
        <div className="guide">
          {room === 'system' && s.step === 0 && s.inspected.length === layers.length && (
            <div className="querySwitch float" role="group" aria-label="查询回放">
              {(['normal', 'incident'] as const).map(id => (
                <button key={id} aria-pressed={story.playback === id} disabled={!interactive} onClick={() => {
                  story.setPlayback(id)
                  scene.current?.reset()
                }}>{id === 'normal' ? '正常查询 · M01' : '本次查询 · M01 + M02'}</button>
              ))}
            </div>
          )}
          {story.guide()}
        </div>
      </>}
      {indoor && (tray || room === 'meeting' || room === 'clinic' || preview) && (
        <div className="float hallway">
          {tray && <strong>
            <i />
            {ev.time}
          </strong>}
          <span>{service.closed ? '政务窗口已关闭' : '政务窗口开放'}</span>
          <span>{preview && '推演 · '}{service.deadline ? '当日发号截止' : modes[service.service]}</span>
          <span>待办 {service.queue}</span>
        </div>
      )}
      {!selected && showTools && (
        <button className="compass" title="复位视角" aria-label="复位视角" onClick={() => scene.current?.reset()}>
          <div className="needle">
            <b>N</b>
            <i />
            <i />
          </div>
        </button>
      )}
      {showIncident && !selected && !tray && (
        <button className={`notice incident ${s.revision ? 'ended' : ''}`} onClick={() => choose('civic')}>
          <span className="notice-meta">
            <i />
            {s.revision ? '已复盘' : service.deadline ? '待复盘' : round.accepted ? '处置中' : '突发事件'}
            <em />
            第五幕 · 数字为民  /  最后的三十分钟
          </span>
          <strong>{ev.title}</strong>
          <span className="excerpt">{ev.body}</span>
          <span className="duty">{s.step === 3 ? '当日发号截止' : '今日备案发号 18:00 截止'} · 值班安全工程师</span>
          <span className="go">
            {s.revision ? '回看处置' : round.accepted ? `继续${ev.phase}` : '进入现场'}<ArrowRight size={18} />
          </span>
          {opening && ready && !s.paused && <i className="introTimer" />}
        </button>
      )}
      {showTools && (
        <div className="mapTools">
          {selected && (
            <button
              className="float tool tray-toggle"
              title={tray ? '收起面板' : '展开面板'}
              aria-label={tray ? '收起面板' : '展开面板'}
              onClick={toggle}
            >
              {tray ? <PanelRightClose /> : <PanelRightOpen />}
            </button>
          )}
          {!selected && (
            <button
              className="float tool"
              title="地标索引"
              aria-label="地标索引"
              onClick={() => setMenu(menu === 'sites' ? null : 'sites')}
            >
              <MapPinned />
            </button>
          )}
          <div className="float toolStack">
            <button title="放大" aria-label="放大" onClick={() => scene.current?.zoom(0.76)}>
              <Plus />
            </button>
            <button title="缩小" aria-label="缩小" onClick={() => scene.current?.zoom(1.316)}>
              <Minus />
            </button>
            <button title="居中视角" aria-label="居中视角" onClick={story.citizenScreen ? story.closeCitizen : () => scene.current?.reset()}>
              <LocateFixed />
            </button>
          </div>
          <div className="float toolStack secondary">
            <button
              title="地图设置"
              aria-label="地图设置"
              onClick={() => setMenu(menu === 'layers' ? null : 'layers')}
            >
              <Layers />
            </button>
            <button
              title={full ? '退出全屏' : '全屏'}
              aria-label={full ? '退出全屏' : '全屏'}
              onClick={fullscreen}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
          {menu && (
            <section className="mapMenu float">
              <header>
                <strong>{menu === 'sites' ? '城市地标' : '地图设置'}</strong>
                <button onClick={() => setMenu(null)} aria-label="关闭设置">
                  <X size={17} />
                </button>
              </header>
              {menu === 'sites' ? (
                plots
                  .slice()
                  .sort((a, b) => actOrder.indexOf(a.id) - actOrder.indexOf(b.id))
                  .map((p) => {
                    const Icon = icons[p.id]
                    return (
                      <button className="menuLine" key={p.id} onClick={() => choose(p.id)}>
                        <Icon size={18} />
                        {p.name}
                        <ChevronRight size={15} />
                      </button>
                    )
                  })
              ) : (
                <>
                  {!selected && (
                    <div className="options">
                      <button
                        className={free ? 'selected' : ''}
                        onClick={() => {
                          setFree(true)
                          setMenu(null)
                        }}
                      >
                        <Rotate3D />
                        自由视角
                      </button>
                      <button
                        className={!free ? 'selected' : ''}
                        onClick={() => {
                          setFree(false)
                          setMenu(null)
                        }}
                      >
                        <Map />
                        等距俯视
                      </button>
                    </div>
                  )}
                  {!indoor && (
                    <button className="menuLine" onClick={() => setNight(!night)}>
                      {night ? <Moon /> : <Sunset />}城市光照<b>{night ? '夜景' : '日景'}</b>
                    </button>
                  )}
                  {!selected && (
                    <button className="menuLine" onClick={() => setLabels(!labels)}>
                      {labels ? <Eye /> : <EyeOff />}地标名称<b>{labels ? '显示' : '隐藏'}</b>
                    </button>
                  )}
                  <button
                    className="menuLine"
                    onClick={() => {
                      setLite(!lite)
                      setMenu(null)
                    }}
                  >
                    <Settings2 />
                    渲染质量<b>{lite ? '轻量' : '精细'}</b>
                  </button>
                </>
              )}
            </section>
          )}
        </div>
      )}
      {!indoor && !selected && !tray && (
        <div className="mapCredit">
          <i />
          皖安城 · 教学模拟数据
        </div>
      )}
      {indoor && tray && <div className="mobile-map-cover" />}
    </div>
  )
}
