import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  BellRing,
  BookOpenCheck,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Map as MapIcon,
  Clock3,
  Radio,
  PanelTop,
  Presentation,
  Pause,
  Play,
  PanelRightClose,
  RotateCcw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { World, icons } from './World'
import { plots, type SiteId } from './world/layout'
import { events, type Action, type Design } from './lesson'
import { availableRooms, currentRoom, switchGuard, type Safety } from './lesson/journey'
import type { Room } from './world/scene'
import { editionName, gate, incidentBrief, newRound, type PanelProps, type Round } from './round'
import { useClassroom } from './useClassroom'
import { Archive, EditionBadge, Exports, Projection, Teacher, TeacherAction, Timeline } from './Classroom'
import { Student } from './Student'
import { MaterialsButton } from './Materials'

type Panel = 'task' | 'events' | 'timeline' | 'archive' | 'identity' | 'site' | null
const empty = newRound()
const AiCase = lazy(() => import('./ai/AiCase'))
const isAi = () => ['#ai', '#ai-stage', '#ai-projection'].includes(location.hash)
export function App() {
  const [ai, setAi] = useState(isAi)
  useEffect(() => {
    const route = () => setAi(isAi())
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  return ai
    ? <Suspense fallback={<main className="loading">正在进入科技馆</main>}><AiCase /></Suspense>
    : <Civic />
}

function Civic() {
  const { snapshot, send, offline, error } = useClassroom()
  const isTeacher = snapshot?.role === 'teacher'
  const r = snapshot?.round ?? empty
  const previous = useRef<{ epoch: string; step: number; archived: boolean } | null>(null)
  const [selected, setSelected] = useState<SiteId | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [projection, setProjection] = useState(location.hash === '#projection')
  const [presenting, setPresenting] = useState(location.hash === '#stage')
  const studentUrl = isTeacher ? snapshot.studentUrl : undefined
  const [room, setRoom] = useState<Room>('lobby')
  const [guards, setGuards] = useState<Design | ''>()
  const [confirm, setConfirm] = useState<'reset' | 'replay' | null>(null)
  const [toast, showToast] = useState('')
  const timer = useRef<number>(0)
  const scroll = useRef<HTMLDivElement>(null)
  const s = r.lesson,
    ev = incidentBrief(r)
  const blocker = gate(r)
  const site = plots.find((p) => p.id === selected)
  const indoor = selected === 'civic'
  const safety: Safety = {
    value: s.designPassed ? 'both' : guards ?? s.designLast,
    toggle: id => {
      if (s.step === 2 && !s.designPassed && !s.paused && !offline)
        setGuards(value => switchGuard(value ?? s.designLast, id))
    },
  }
  const notify = (msg: string) => {
    window.clearTimeout(timer.current)
    showToast(msg)
    timer.current = window.setTimeout(() => showToast(''), 2450)
  }
  function patch(data: Partial<Round>) {
    send({ type: 'patch', value: data })
  }
  function act(action: Action) {
    if (action.type === 'next' && blocker) {
      notify(blocker)
      return
    }
    send(action)
    if (action.type === 'inspect') setRoom('system')
  }
  function select(id: SiteId | null) {
    setSelected(id)
    setPanel(id && id !== 'civic' ? 'site' : null)
    setRoom(currentRoom(s))
  }
  function enterAi() {
    if (window.top === window) location.hash = 'ai'
    else window.parent.postMessage('wanan:ai-stage', '*')
  }
  useEffect(() => {
    if (!studentUrl || !presenting) return
    const switchStage = (e: MessageEvent) => {
      if (e.origin === new URL(studentUrl).origin && e.source === document.querySelector('iframe')?.contentWindow &&
        e.data === 'wanan:ai-stage') location.hash = 'ai-stage'
    }
    window.addEventListener('message', switchStage)
    return () => window.removeEventListener('message', switchStage)
  }, [studentUrl, presenting])
  function close() {
    if (panel && panel !== 'site' && selected && !indoor) setPanel('site')
    else setPanel(null)
  }
  const student = () => {
    setSelected('civic')
    setRoom(currentRoom(s))
    setPanel('task')
  }
  function toggleProjection(on: boolean) {
    setProjection(on)
    history.replaceState(null, '', on ? '#projection' : presenting && studentUrl ? '#stage' : location.pathname + location.search)
  }
  function present(on: boolean) {
    setPresenting(on)
    history.replaceState(null, '', on ? '#stage' : location.pathname + location.search)
  }
  function confirmAction() {
    if (isTeacher && confirm) act({ type: confirm })
    setConfirm(null)
  }
  const props: PanelProps = {
    r,
    patch,
    act,
    notify,
    advance: () => act({ type: 'next' }),
    student,
    reset: () => setConfirm('reset'),
    replay: () => setConfirm('replay'),
    project: () => toggleProjection(true),
    archive: () => setPanel('archive'),
  }
  useEffect(() => {
    if (!snapshot) return
    const last = previous.current
    previous.current = { epoch: snapshot.epoch, step: s.step, archived: !!s.revision }
    if (!last && !isTeacher && r.accepted && location.hash === '#scene') select('civic')
    if (last?.step !== s.step || last?.epoch !== snapshot.epoch) {
      setRoom(currentRoom(s))
      setGuards(undefined)
      if (last && indoor) setPanel(null)
    }
    if (last && snapshot.epoch !== last.epoch) {
      setConfirm(null)
      showToast('')
      if (!isTeacher) select(r.accepted ? 'civic' : null)
    } else if (!isTeacher && last && !last.archived && s.revision) setPanel('archive')
  }, [snapshot?.epoch, s.step, !!s.revision])
  useEffect(() => {
    if (!indoor || isTeacher) return
    if (s.step === 0 && (s.scope === 'limited' || s.scope === 'narrowed')) {
      setRoom('system')
      setPanel(null)
    } else if (s.step === 1 && s.decision) {
      setRoom('meeting')
      setPanel(null)
    } else if (s.step === 2 && s.bulletin) {
      setRoom('clinic')
      setPanel(null)
    }
  }, [s.scope, !!s.diagnosis, !!s.decision, !!s.bulletin])
  useEffect(() => {
    if (!snapshot) return
    document.title = `守护皖安 · ${editionName} | ${isTeacher ? (projection ? '匿名课堂投屏' : '教师控制台') : '学生端 · 皖安城'}`
    if (!isTeacher) return
    const onHash = () => {
      setProjection(location.hash === '#projection')
      setPresenting(location.hash === '#stage')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [isTeacher, !!snapshot, projection])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (confirm) setConfirm(null)
      else if (isTeacher && projection) toggleProjection(false)
      else if (panel) close()
      else select(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [panel, s.step, r.accepted, s.revealed, !!s.initial, s.scope, !!s.diagnosis, !!s.decision, selected])
  const primary = !panel || panel === 'task' || panel === 'site' || panel === 'timeline'
  const drawerTitle =
    panel === 'events'
      ? '事件中心'
      : panel === 'archive'
        ? '成长档案'
        : panel === 'identity'
          ? '守护者身份'
          : panel === 'timeline'
            ? '事件时间线'
            : panel === 'site'
              ? site?.name
              : '数字为民'
  const nav = [
    { id: 'city', label: '皖安城', Icon: MapIcon, active: primary, click: () => select(null) },
    {
      id: 'events',
      label: '事件中心',
      Icon: BellRing,
      active: panel === 'events',
      click: () => (panel === 'events' ? close() : setPanel('events')),
    },
    {
      id: 'archive',
      label: '成长档案',
      Icon: BookOpenCheck,
      active: panel === 'archive',
      click: () => (panel === 'archive' ? close() : setPanel('archive')),
    },
  ]
  const connectionIssue = offline ? '课堂连接已断开，正在重连' : error
  const status = connectionIssue && (
    <div role="alert" className="storage">
      {connectionIssue}
    </div>
  )
  if (!snapshot)
    return (
      <main className="loading">
        <img src="/wan.svg" alt="" />
        <b>守护皖安</b>
        <span>{connectionIssue || '正在连接课堂'}</span>
      </main>
    )
  if (isTeacher && projection && !(presenting && studentUrl))
    return (
      <>
        <Projection {...props} exit={() => toggleProjection(false)} />
        {status}
      </>
    )
  if (isTeacher)
    return (
      <>
        <main className="teacherPage" hidden={projection} inert={offline || projection}>
          {presenting && studentUrl ? <>
            <div className="director">
              <button className="soft" onClick={() => present(false)} title="返回教师控制台" aria-label="返回教师控制台">
                <PanelTop /><span>教师控制台</span>
              </button>
              <strong>数字为民 · 最后的三十分钟</strong>
              <small>{blocker || '本阶段已就绪'}</small>
              <button className="soft" onClick={props.project} title="匿名投屏" aria-label="匿名投屏"><Presentation /></button>
              <button className="soft" onClick={props.reset} title="重开本轮" aria-label="重开本轮"><RotateCcw /></button>
              <button className="soft" onClick={() => act({ type: 'pause' })}
                title={s.paused ? '继续' : '暂停'} aria-label={s.paused ? '继续' : '暂停'}>
                {s.paused ? <Play /> : <Pause />}
              </button>
              <TeacherAction {...props} />
            </div>
            <iframe className="stageFrame" title="演示版学生现场" src={`${studentUrl}#scene`} allow="fullscreen" inert={!!confirm} />
          </> : <Teacher {...props} present={studentUrl ? () => present(true) : undefined} />}
          {confirm && (
            <div className="cover">
              <section className="dialog" role="dialog" aria-modal="true">
                <RotateCcw />
                <h2>{editionName} · {confirm === 'reset' ? '重开第五幕？' : '重演另一方案？'}</h2>
                <p>
                  {confirm === 'reset'
                    ? '师生两端的本轮模拟材料、个人记录及教学反馈将清空，时间回到 17:30。'
                    : '保留个人初判、溯源记录、教师结论与本轮结果摘要。回到 17:40 改选另一方案，本轮反思和复核将被替换。'}
                </p>
                <div className="actions">
                  <button autoFocus className="soft" onClick={() => setConfirm(null)}>
                    取消
                  </button>
                  <button className="primary" onClick={confirmAction} disabled={offline}>
                    {confirm === 'reset' ? '确认重开' : '确认重演'}
                  </button>
                </div>
              </section>
            </div>
          )}
          {toast && !connectionIssue && (
            <div className="toast" role="status">
              {toast}
            </div>
          )}
        </main>
        {projection && <Projection {...props} exit={() => toggleProjection(false)} />}
        {status}
      </>
    )
  return (
    <main>
      <header className="topbar">
        <button className="brand" onClick={() => select(null)} aria-label="守护皖安，返回全景">
          <img src="/wan.svg" alt="" />
          <span>
            <b>守护皖安</b>
            <small>{indoor ? '第五幕 · 数字为民  /  最后的三十分钟' : '网络空间安全沉浸式情境教学与成长评价平台'}</small>
          </span>
        </button>
        <nav>
          {nav.map(({ id, label, Icon, active, click }) => (
            <button
              key={id}
              onClick={click}
              className={active ? 'active' : ''}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={19} />
              {label}
              {id === 'events' && <i className="count">2</i>}
            </button>
          ))}
        </nav>
        <div className="user">
          <EditionBadge />
          <span className="class-state">
            <Radio size={16} />
            {offline ? '重连中' : s.paused ? '等待教师继续' : indoor ? '教学模拟数据' : '学生端'}
          </span>
          <i />
          <button
            className="identity"
            onClick={() => (panel === 'identity' ? close() : setPanel('identity'))}
            aria-label="守护者身份"
          >
            <span className="avatar">
              <UserRound size={18} strokeWidth={2.3} />
            </span>
            <span>守护者 · {r.person}</span>
            <ChevronDown size={15} />
          </button>
        </div>
      </header>
      <div className="stage">
        <World
          p={props}
          selected={selected}
          select={select}
          tray={!!panel}
          toggle={() => setPanel(panel ? null : indoor ? 'task' : 'site')}
          showIncident={!selected}
          live={panel !== 'archive'}
          room={availableRooms(s).includes(room) ? room : currentRoom(s)}
          changeRoom={id => {
            if (availableRooms(s).includes(id)) setRoom(id)
          }}
          safety={safety}
          offline={offline}
          timeline={() => setPanel(panel === 'timeline' ? null : 'timeline')}
          notify={notify}
        />
        {panel && (
          <aside className={`drawer ${panel === 'archive' ? 'archiveDrawer' : selected ? 'docked' : ''}`} aria-label={drawerTitle} inert={offline}>
            <div className="drawerTitle">
              <section>
                <small>
                  {toast ||
                    (panel === 'task'
                      ? '政务服务中心  /  值班工作台'
                      : panel === 'archive'
                        ? `第五幕 · 数字为民  /  守护者 ${r.person}`
                      : panel === 'site'
                        ? `${site?.chapter}  /  ${site?.phase}`
                        : '守护皖安  /  教学模拟数据')}
                </small>
                <h2>{drawerTitle}</h2>
              </section>
              {panel === 'task' && (
                <>
                  <MaterialsButton key={s.step} lesson={s} initial={s.step === 3 ? 'review'
                    : s.step === 2 ? 'code' : s.step === 1 || s.revealed ? 'report'
                    : s.scope === 'limited' || s.scope === 'narrowed' ? 'records' : 'mandate'} />
                  <time>
                    {ev.time}
                    <small>{s.step === 3 ? '已截止' : `剩余 ${30 - s.step * 10} 分钟`}</small>
                  </time>
                </>
              )}
              {panel === 'archive' && <Exports r={r} />}
              <button
                className="icon"
                aria-label={primary && panel !== 'timeline' ? '收起工作台' : '关闭面板'}
                onClick={close}
              >
                {panel === 'task' ? <PanelRightClose /> : <X />}
              </button>
            </div>
            <div className="scroll" ref={scroll}>
              {panel === 'task' && <Student {...props} safety={safety} />}
              {panel === 'archive' && <Archive {...props} />}
              {panel === 'timeline' && <Timeline {...props} />}
              {panel === 'events' && (
                <>
                  <div className="metaLine">
                    <span>情境案例 · 2</span>
                    <span>{ev.time}</span>
                  </div>
                  <button className="eventRow" onClick={student}>
                    <span>
                      <small>
                        <i className="dot" />
                        {s.revision ? '已复盘' : r.accepted ? '处置中' : '待接收'} · 政务服务中心
                      </small>
                      <strong>{events[0].title}</strong>
                      <span>{s.step === 0 && !s.revealed ? '医保线上办理 · 今日 18:00 停止发号' : ev.title}</span>
                    </span>
                    <ChevronRight />
                  </button>
                  <button className="eventRow" onClick={enterAi}>
                    <span>
                      <small>第六幕 · 人工智能产业园</small>
                      <strong>AI守正：被改写的1066秒</strong>
                      <span>科技馆的科普助手说，“人造太阳”已经给合肥居民供电了。</span>
                    </span>
                    <ChevronRight />
                  </button>
                  <Timeline {...props} />
                </>
              )}
              {panel === 'identity' && (
                <>
                  <div className="profile">
                    <ShieldCheck size={35} />
                    <div>
                      <b>值班安全工程师 · {r.person}</b>
                      <p>皖安市数字安全保障中心</p>
                    </div>
                  </div>
                  <label>守护者代号
                    <select value={r.person} disabled={s.paused || !!s.initial} onChange={(e) => patch({ person: e.target.value })}>
                      {Array.from({ length: 30 }, (_, i) => `WA-${String(i + 1).padStart(2, '0')}`).map(id => (
                        <option key={id}>{id}</option>
                      ))}
                    </select>
                  </label>
                  {s.initial && <p className="fine">初判已封存 · 本轮身份已锁定</p>}
                  <div className="note">
                    安徽大学 · 《网络攻击与防护》
                    <br />
                    {editionName} · 身份和医保材料均为虚构。
                  </div>
                </>
              )}
              {panel === 'site' && site && (
                <>
                  <div className="profile">
                    <LandmarkIcon id={site.id} />
                    <div>
                      <b>{site.title}</b>
                      <p>{site.term}</p>
                    </div>
                  </div>
                  <h3>
                    <GraduationCap />
                    情境委托
                  </h3>
                  <p>{site.summary}</p>
                  {site.id === 'ai'
                    ? <div className="note">皖安科技馆 · 科普问答公测<p>AI守正：被改写的1066秒</p></div>
                    : <div className="note">政务服务中心 · {s.revision ? '已复盘' : r.accepted ? '处置中' : '待接收'}<p>{ev.title}</p></div>}
                </>
              )}
            </div>
            {panel === 'task' && r.accepted && s.step < 3 && (
              <div className="drawerFoot">
                <div className="stepStatus">
                  <span>{s.paused ? '已暂停' : '示例演练'}</span>
                  <small>{blocker || '本阶段已就绪'}</small>
                </div>
                <span className="class-state" aria-live="polite">
                  {s.paused || !blocker || (s.diagnosis && !s.revealed) ? (
                    <>
                      <Clock3 size={16} />
                      {s.paused ? '等待继续' : !s.revealed && s.diagnosis ? '等待确认' : '等待教师发布'}
                    </>
                  ) : (
                    <>
                      <Radio size={16} />
                      {ev.phase}
                    </>
                  )}
                </span>
              </div>
            )}
            {panel === 'site' && (
              <div className="drawerFoot">
                <button className="primary wide" onClick={site?.id === 'ai' ? enterAi : student}>
                  {site?.id === 'ai' ? '进入第六幕 · 智启未来' : '前往政务服务中心'}
                  <ChevronRight />
                </button>
              </div>
            )}
            {panel === 'timeline' && (
              <div className="drawerFoot">
                <button className="primary wide" onClick={student}>
                  返回研判工作台
                </button>
              </div>
            )}
            {panel === 'identity' && (
              <div className="drawerFoot">
                <button className="soft wide" onClick={props.archive}>
                  <ChartNoAxesCombined />
                  查看成长档案
                </button>
              </div>
            )}
          </aside>
        )}
      </div>
      {toast && (
        <div role="status" className={panel ? 'statusAnnouncement' : 'toast'}>
          {toast}
        </div>
      )}
      {status}
    </main>
  )
}
function LandmarkIcon({ id }: { id: SiteId }) {
  const Icon = icons[id]
  return <Icon size={36} />
}
