import { useEffect, useRef, useState } from 'react'
import {
  Building2,
  ClipboardList,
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
  Bell,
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
  Smartphone,
  Scale,
  CloudSun,
  X,
} from 'lucide-react'
import { getService, layers } from './lesson'
import { actOrder, plots, type SiteId } from './world/layout'
import type { SceneState, SceneControls } from './world/engine'
import type { Room } from './world/scene'
import { gate, incidentBrief, modes, type PanelProps } from './round'
import type { Safety } from './lesson/journey'
import { byRoom } from './lesson/materials'
import { Reader } from './Materials'
import { CivicRecap, RoomBar, SceneEvidence, useStory } from './Story'
import { BoardTop, SceneObjects, SceneTools } from './CaseLayout'
import { Student } from './Student'
import { tierNames, tierOf, tiers, type CaseId, type CityIncidents } from './alerts'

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
  revisit: () => void
  selected: SiteId | null
  select: (id: SiteId | null) => void
  tray: boolean
  toggle: () => void
  task: boolean
  setTask: (open: boolean) => void
  collapsed: boolean
  setCollapsed: (closed: boolean) => void
  incidents: CityIncidents
  enter: (id: CaseId) => void
  live: boolean
  room: Room
  changeRoom: (id: Room) => void
  safety: Safety
  offline: boolean
  timeline: () => void
  notify: (s: string) => void
}

export function World({
  p, revisit,
  selected,
  select,
  tray,
  toggle,
  task,
  setTask,
  collapsed,
  setCollapsed,
  incidents,
  enter,
  live,
  room,
  changeRoom,
  safety,
  offline,
  timeline,
  notify,
}: Props) {
  const round = p.r
  const classroom = !round.demo
  const s = round.lesson,
    ev = incidentBrief(round),
    preview = s.step === 1 && !s.decision && round.teamDraft.plan,
    service = getService(preview ? { ...s, decision: { ...round.teamDraft, plan: preview } } : s)
  const [night, setNight] = useState(false)
  const [lite, setLite] = useState(false)
  const [labels, setLabels] = useState(true)
  const [free, setFree] = useState(true)
  const [menu, setMenu] = useState<'sites' | 'layers' | null>(null)
  const [alertsOpen, setAlertsOpen] = useState(true)
  const [full, setFull] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [entering, setEntering] = useState(false)
  const [reading, setReading] = useState(false)
  const material = byRoom[room]
  const scene = useRef<SceneControls | null>(null)
  const board = useRef<HTMLElement>(null)
  const indoor = selected === 'civic'
  const [tier, setTier] = useState(() => {
    if(classroom)return tierOf(7)
    try {
      const previous = sessionStorage.getItem('wanan:map-tier')
      return previous === '0' || previous === '1' ? Number(previous) : 2
    } catch { return 2 }
  })
  const visibleIncidents = incidents.filter(item => tierOf(item.id) === tier)
  const interactive = indoor && !tray && !s.paused && !offline && (ready || error)
  const read = () => setReading(true)
  const inspect = (showInfo: boolean) => {
    setCollapsed(false)
    if (showInfo) setTask(false)
  }
  const story = useStory({
    p, indoor, safety, room, changeRoom, task, inspect, toggle: () => setTask(!task), read, reading,
  }, interactive, scene)
  const guide = interactive && !task ? story.guide() : null
  const intro = room === 'lobby' && s.step === 0
  const taskLabel = task ? '返回现场信息' : '打开任务记录'
  const point = useRef(story.point)
  point.current = story.point
  const host = useRef<HTMLDivElement>(null)
  const selectRef = useRef(select)
  selectRef.current = select
  const cfg: SceneState = {
    selected,
    civicOnly:classroom,
    tier,
    night,
    labels,
    free,
    tray: !indoor && tray,
    live: live && !reading,
    interactive,
    active: story.active,
    playbackStart: story.playbackStart,
    hall: {
      view: room,
      active: interactive ? story.active : undefined,
      reserveCheck: s.step===1&&!s.decision ? (story.unlocked?3:story.reserve) : 0,
      decided: !!s.decision,
      ...service,
      queue: s.step <= 1 ? 3 : service.queue,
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
  }, [selected, tray, room])
  useEffect(() => {
    board.current?.scrollTo(0, 0)
  }, [task, room, s.step, task ? undefined : story.active, !!s.initial, s.scope, !!s.diagnosis, !!s.decision])
  useEffect(() => { setReading(false) }, [room, selected, s.step, tray])
  useEffect(() => {
    const moving = indoor && !matchMedia('(prefers-reduced-motion: reduce)').matches
    setEntering(moving)
    if (!moving) return
    const timer = window.setTimeout(() => setEntering(false), 1800)
    return () => clearTimeout(timer)
  }, [selected, error])
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器不支持全屏')
    }
  }
  const showTools = !indoor && (!tray || !!selected)
  const choose = (id: SiteId) => {
    setMenu(null)
    select(id)
  }
  return <>
    <div className={indoor ? 'aiViewport' : 'cityViewport'} inert={indoor && tray}>
    <div
      ref={host}
      className={`world ${night && !indoor ? 'night' : ''} ${!indoor && selected && tray ? 'split' : ''} ${indoor ? 'inside' : ''}`}
      data-room={indoor ? room : 'street'}
      data-tier={tier}
    >
      <canvas key={String(lite)} aria-label="皖安城三维场景" onPointerDown={() => setMenu(null)} />
      <div className="veil" />
      {!ready && !error && (
        <div className="loading">
          <img src="./wan.svg" alt="" />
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
          {!indoor && plots.filter(site=>!classroom||site.id==='civic').map((p) => (
            <button key={p.id} onClick={() => choose(p.id)}>
              {p.name}
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
      {plots.map((p) => {
        const Icon = icons[p.id]
        const local = visibleIncidents.filter(item => item.site === p.id)
        const urgent = local.some(item => item.status !== '已归档')
        return (
          <button
            type="button"
            key={p.id}
            data-site={p.id}
            hidden={classroom&&p.id!=='civic'}
            data-current={local.length > 0}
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
      {indoor ? (
        <RoomBar p={p} room={room} changeRoom={changeRoom} timeline={timeline} tray={tray} />
      ) : selected ? (
        <div className="locationBar">
          <button className="float back" onClick={() => select(null)}>
            <ArrowLeft size={17} />
            城市全景
          </button>
        </div>
      ) : (
        <div className="cityStatus">
          <button
            className="float weather"
            onClick={() => setNight(!night)}
            aria-label={night ? '切换日景' : '切换夜景'}
            title={night ? '切换日景' : '切换夜景'}
          >
            {night ? <Moon className="sun" size={22} /> : <CloudSun className="sun" size={24} />}
            <strong>皖安城</strong>
            <i />
            <span>{night ? '夜景' : service.deadline ? '日落' : '晴朗'}</span>
            <ChevronDown size={14} />
          </button>
          {showTools && (
            <button className="compass" title="复位视角" aria-label="复位视角" onClick={() => scene.current?.reset()}>
              <span className="needle"><b>N</b><i /><i /></span>
            </button>
          )}
        </div>
      )}
      {entering && !tray && ready && <button className="float skipIntro" onClick={() => { scene.current?.skip(); setEntering(false) }}>
        <FastForward size={15} />跳过运镜
      </button>}
      {indoor && <>
        {ready && story.markers}
        {guide?.bubble && ready && <div className="guide">{guide.bubble}</div>}
        <SceneTools collapsed={collapsed} toggle={() => setCollapsed(!collapsed)}
          zoom={factor => scene.current?.zoom(factor)} reset={story.reset} />
        <SceneObjects items={story.objects} active={story.active} select={story.point} />
      </>}
      {!selected && !tray && !error && (
        <section className="cityAlerts" aria-label="事件通知">
          <button className="alertHeader" aria-expanded={alertsOpen} aria-controls="cityNotifications"
            aria-label={alertsOpen ? '收起事件通知' : '展开事件通知'} onClick={() => setAlertsOpen(!alertsOpen)}>
            <Bell size={18} />事件通知<span>{visibleIncidents.length}</span><ChevronDown size={17} />
          </button>
          <div id="cityNotifications" hidden={!alertsOpen}>
            {!classroom&&<div className="tierPicker" role="group" aria-label="课程阶梯">
              {tiers.map((name,i) => <button key={name} aria-pressed={tier === i} title={tierNames[i]}
                onClick={() => {
                  setTier(i)
                  try { sessionStorage.setItem('wanan:map-tier', String(i)) } catch { /* Tab storage is optional. */ }
                }}>{name}</button>)}
            </div>}
            <ul>
              {visibleIncidents.map(item => (
                <li key={item.id}>
                  <button data-incident={item.id === 9 ? 'guard' : item.id === 6 ? 'fleet' : item.site}
                    className={`notice site-${item.site}${item.status === '已归档' ? ' ended' : ''}`}
                    title={`${item.summary} ${item.action}`} onClick={() => enter(item.id)}>
                    <strong>{item.title}</strong>
                    <span className="notice-meta">{!classroom&&<>案 {item.id}<em /></>}{item.building}<em />{classroom?item.action:item.status}</span>
                    <ChevronRight size={17} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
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
          {!selected && !classroom && (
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
            <button title="居中视角" aria-label="居中视角" onClick={() => scene.current?.reset()}>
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
    </div>
    </div>
    {indoor && <aside ref={board} className="aiBoard civicBoard" aria-label="行动工作台" hidden={collapsed} inert={tray}>
      <BoardTop time={ev.time} phase={ev.phase} read={read}>
        {(round.accepted || task) && <button title={taskLabel} aria-label={taskLabel} onClick={() => setTask(!task)}>
          {task ? <ArrowLeft size={16} /> : <ClipboardList size={16} />}{task ? '现场' : '记录'}
        </button>}
      </BoardTop>
      {s.step > 0 && <div className="hallway" aria-live="polite">
        <span>{service.closed ? '政务窗口已关闭' : '政务窗口开放'}</span>
        <span>{preview && '推演 · '}{service.deadline ? '当日发号截止' : modes[service.service]}</span>
        <span>涉及 3 件 · 1 急件</span>
      </div>}
      {task ? <Student {...p} safety={safety} unlocked={story.unlocked} visit={story.visit} /> : <>
        {intro && <CivicRecap key={story.active ?? 'overview'} open={!story.active && !round.accepted} />}
        {story.citizenScreen}
        {room === 'system' && s.step === 0 && s.inspected.length === layers.length && (
          <div className="querySwitch" role="group" aria-label="查询回放">
            {(['normal', 'incident'] as const).map(id => (
              <button key={id} aria-pressed={story.playback === id} disabled={!interactive} onClick={() => {
                story.setPlayback(id)
                scene.current?.reset()
              }}>{id === 'normal' ? '正常查询 · 仅本人' : '本次查询 · 两人'}</button>
            ))}
          </div>
        )}
        {(!intro || story.active || round.accepted) && guide?.info}
        {error && guide?.bubble}
        <SceneEvidence r={round} room={room} safety={safety} story={story} />
        {intro && <div className="aiLinks">
          <button onClick={() => story.point('citizen')}><Smartphone />{story.citizenScreen ? '收起手机快照' : '查看手机快照'}</button>
          <button onClick={read}><Scale />查阅授权</button>
        </div>}
        <div className="storyActions">{guide?.actions}
          {room==='review'&&s.step===3&&story.playbackStart===undefined&&
            <button className="soft" onClick={revisit}>回看大厅交班</button>}
        </div>
      </>}
      <div className="aiFoot">值班安全工程师 · {s.diagnosis && !s.revealed ? '等待教师确认' :
        s.step < 3 && !gate(round) ? '等待教师发布' : '值班记录'}</div>
    </aside>}
    {indoor && reading && <Reader lesson={s} initial={material} close={() => setReading(false)} />}
  </>
}
