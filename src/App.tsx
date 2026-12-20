import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  BellRing,
  Compass,
  BookOpenCheck,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Map as MapIcon,
  Radio,
  PanelTop,
  Presentation,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { World, icons } from './World'
import { plots, type SiteId } from './world/layout'
import { events, getService, priorityLine, type RecordReply, type Action, type Design } from './lesson'
import { PracticeQuestion, type Checkpoint } from './Practice'
import PracticeBridge from './PracticeBridge'
import { civicDesigns } from './practiceProtocol'
import { availableRooms, currentRoom, switchGuard, type Safety } from './lesson/journey'
import type { FamilyMood, Room } from './world/scene'
import { editionName, gate, newRound, type PanelProps, type Round } from './round'
import { useClassroom, useStream } from './useClassroom'
import { Archive, Projection, Teacher, TeacherAction, Timeline } from './Classroom'
import { CaseHeader, Modal, Paused, PhaseProgress } from './CaseLayout'
import { cityIncidents, tierNames, tierOf, tiers, type CaseId, type Incident } from './alerts'
import type { CourseId } from './course/stories'
import type { AiRound } from './ai/lesson'

type Panel = 'events' | 'timeline' | 'archive' | 'identity' | 'site' | null
const empty = newRound()
const classroomPhases = ['研判', '抉择', '实战', '反思']
const standalonePhases = events.map(event => event.phase)
const Closing = lazy(() => import('./Closing'))
const FieldCase = lazy(() => import('./FieldCase'))
const Arrival = lazy(() => import('./Arrival'))
const SoloCase = lazy(() => import('./solo/SoloCase'))
const AiCase = lazy(() => import('./ai/AiCase'))
const CourseCase = lazy(() => import('./course/CourseCase'))
const CityArchive = lazy(() => import('./course/CityArchive'))
function routeId(): CaseId | 'solo' {
  if (location.hash === '#solo' && window.top === window) return 'solo'
  if (['#ai', '#ai-stage', '#ai-projection'].includes(location.hash)) return 8
  const match = /^#case-([1-69])(?:-stage|-projection)?$/.exec(location.hash)
  return match ? Number(match[1]) as CourseId : 7
}
export function App() {
  const [id, setId] = useState(routeId)
  useEffect(() => {
    const route = () => setId(routeId())
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  if (id === 'solo') return <Suspense fallback={<main className="loading">正在打开个人值班记录</main>}><SoloCase /></Suspense>
  if (id === 7) return <Civic />
  return <Suspense fallback={<main className="loading">正在进入现场</main>}>
    {id === 8 ? <AiCase /> : <CourseCase key={id} id={id} />}
  </Suspense>
}

function EventRow({ item, enter }: { item: Incident; enter: (id: CaseId) => void }) {
  return <button className="eventRow" data-case={item.id} onClick={() => enter(item.id)}>
    <span>
      <small>案 {item.id} · {item.term} · {item.status}</small>
      <strong>{item.full}</strong>
      <span>{item.building} · {item.summary}</span>
    </span>
    <ChevronRight />
  </button>
}

function Civic() {
  const { snapshot, send, offline, error } = useClassroom()
  const isTeacher = snapshot?.role === 'teacher'
  const r = snapshot?.round ?? empty
  const previous = useRef<{ epoch: string; step: number; archived: boolean } | null>(null)
  const [selected, setSelected] = useState<SiteId | null>(['#civic','#civic-intro'].includes(location.hash) ? 'civic' : null)
  const [reviewEpoch,enterReview]=useState<string>()
  const [watchAgain,revisit]=useState(false)
  const [showOverview,setOverview] = useState(false)
  const [directStage,setDirectStage]=useState(location.hash==='#civic-stage')
  const [recap,setRecap] = useState(location.hash==='#civic-intro')
  useEffect(()=>{
    const direct=()=>{
      if(location.hash==='#civic'||location.hash==='#civic-intro'){
        select('civic')
        if(location.hash==='#civic-intro')setRecap(true)
      }
    }
    window.addEventListener('hashchange',direct)
    return ()=>window.removeEventListener('hashchange',direct)
  })
  useEffect(()=>{
    if(recap && location.hash==='#civic-intro')history.replaceState(null,'','#civic')
  },[recap])
  const [panel, setPanel] = useState<Panel>(null)
  const [task, setTask] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [projection, setProjection] = useState(location.hash === '#projection')
  const [presenting, setPresenting] = useState(location.hash === '#stage'||directStage)
  const [openedEpoch, setOpenedEpoch] = useState<string>()
  const [inCivic, setInCivic] = useState(false)
  const studentUrl = isTeacher ? snapshot.studentUrl : undefined
  const [room, setRoom] = useState<Room>('lobby')
  const [familyMood,setFamilyMood]=useState<FamilyMood>('listen')
  const [replyDraft,setReplyDraft]=useState('')
  const [checkpoint,ask] = useState<Checkpoint>()
  const [guards, setGuards] = useState<Design | ''>()
  const [confirm, setConfirm] = useState<'reset' | 'replay' | null>(null)
  const [toast, showToast] = useState('')
  const timer = useRef<number>(0)
  const scroll = useRef<HTMLDivElement>(null)
  const s = r.lesson
  const overview = showOverview && !(s.step === 2 && s.webReview)
  const blocker = gate(r)
  const site = plots.find((p) => p.id === selected)
  const indoor = selected === 'civic'
  const closing=indoor && s.step===3 && (watchAgain || !s.revision && reviewEpoch!==snapshot?.epoch)
  const ai = useStream<AiRound, never>('/api/ai', () => undefined, snapshot?.role === 'student' && (!indoor || panel === 'events'))
  const incidents = cityIncidents(r, ai.offline ? undefined : ai.snapshot?.round, snapshot?.progress)
  const siteCases = incidents.filter(item => item.site === selected)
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
  const recordReply:RecordReply=(topic,value)=>{
    if(!isTeacher&&!watchAgain&&!s.revision&&s.replies?.[topic]?.last!==value)send({type:'reply',topic,value})
  }
  function act(action: Action) {
    if ((action.type === 'next' || action.type === 'publishWeb') && blocker) {
      notify(blocker)
      return
    }
    if (!isTeacher && s.step === 2) {
      if (action.type === 'acceptReport' || action.type === 'design' && action.value === 'both') return ask('test')
      if (action.type === 'issue' || action.type === 'relief') return ask('desk')
      if (action.type === 'bulletin') {setReplyDraft(action.value);return ask('reply')}
    }
    send(action)
    if (action.type === 'inspect') setRoom('system')
  }
  function select(id: SiteId | null) {
    if (id && id !== 'civic') {
      const options = incidents.filter(item => item.site === id)
      if (options.length === 1) return enter(options[0].id)
    }
    setOverview(false)
    setRecap(false)
    if(!id && ['#civic','#civic-intro'].includes(location.hash))history.replaceState(null,'','#city')
    setSelected(id)
    setTask(false)
    setCollapsed(false)
    setPanel(id && id !== 'civic' ? 'site' : null)
    setRoom(currentRoom(s))
  }
  function enter(id: CaseId): void {
    if (id === 7) return select('civic')
    const route = id === 8 ? 'ai' : `case-${id}`
    if (window.top === window || !document.referrer) location.hash = route
    else window.parent.postMessage(`wanan:${route}-stage`, new URL(document.referrer).origin)
  }
  useEffect(() => {
    if (isTeacher || window.top === window || !document.referrer) return
    window.parent.postMessage(indoor ? 'wanan:civic' : 'wanan:city', new URL(document.referrer).origin)
  }, [isTeacher, indoor])
  useEffect(() => {
    if (!studentUrl || !presenting) {
      setInCivic(false)
      return
    }
    const switchStage = (e: MessageEvent) => {
      if (e.origin !== new URL(studentUrl).origin || e.source !== document.querySelector<HTMLIFrameElement>('.stageFrame')?.contentWindow) return
      if (typeof e.data === 'string' && /^wanan:(ai|case-[1-69])-stage$/.test(e.data)) location.hash = e.data.slice(6)
      if (e.data === 'wanan:city' || e.data === 'wanan:civic') setInCivic(e.data === 'wanan:civic')
    }
    window.addEventListener('message', switchStage)
    return () => window.removeEventListener('message', switchStage)
  }, [studentUrl, presenting])
  function close() {
    if (panel && panel !== 'site' && selected && !indoor) setPanel('site')
    else setPanel(null)
  }
  const student = () => {
    if(indoor && s.step<3 && !overview){close();return}
    const keep=overview
    select('civic')
    setOverview(keep)
    setTask(true)
  }
  function toggleProjection(on: boolean) {
    setProjection(on)
    history.replaceState(null, '', on ? '#projection' : presenting && studentUrl ? (directStage?'#civic-stage':'#stage') : location.pathname + location.search)
  }
  function present(on: boolean) {
    setDirectStage(false)
    setPresenting(on)
    history.replaceState(null, '', on ? '#stage' : location.pathname + location.search)
  }
  function confirmAction() {
    if (isTeacher && confirm) act({ type: confirm })
    setConfirm(null)
  }
  const props: PanelProps = {
    phases: (s.step < 2 ? snapshot?.campusPractice : s.webReview) ? classroomPhases : standalonePhases,
    reserveFound: s.replies?.priority?.last===priorityLine,
    r,
    patch,
    act,
    notify,
    advance: () => act({ type: s.step === 1 && snapshot?.campusPractice ? 'publishWeb' : 'next' }),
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
    if (last?.step !== s.step || last?.epoch !== snapshot.epoch) {
      setRoom(currentRoom(s))
      if(last)setRecap(false)
      setTask(false)
      setCollapsed(false)
      setGuards(undefined)
      if(s.step!==3)enterReview(undefined)
      revisit(false)
      ask(undefined)
      if (last && indoor) setPanel(null)
    }
    if (last && snapshot.epoch !== last.epoch) {
      setConfirm(null)
      showToast('')
      if (!isTeacher && !r.accepted && (location.hash==='#civic' || window.top !== window && location.hash === '#city')) {
        select('civic')
      } else if (!isTeacher && indoor) select(r.accepted ? 'civic' : null)
    } else if (!isTeacher && indoor && last && !last.archived && s.revision) setPanel('archive')
  }, [snapshot?.epoch, s.step, !!s.revision])
  useEffect(() => {
    if (!indoor || isTeacher) return
    if (s.step === 0 && (s.scope === 'limited' || s.scope === 'narrowed')) {
      setRoom('system')
    } else if (s.step === 1 && s.decision) {
      setRoom('meeting')
    } else if (s.step === 2 && s.bulletin) {
      setRoom('clinic')
    } else return
    setPanel(null)
    setTask(false)
    setCollapsed(false)
  }, [s.scope, !!s.diagnosis, !!s.decision, !!s.bulletin])
  useEffect(() => {
    if (!snapshot) return
    document.title = `守护皖安${isTeacher ? " · " + editionName : ""} | ${isTeacher ? (projection ? '匿名课堂投屏' : '教师控制台') : '学生端 · 皖安城'}`
    if (!isTeacher) return
    const onHash = () => {
      setProjection(location.hash === '#projection')
      setDirectStage(location.hash==='#civic-stage')
      setPresenting(location.hash === '#stage'||location.hash==='#civic-stage')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [isTeacher, !!snapshot, projection])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || s.paused && !isTeacher) return
      if (confirm) setConfirm(null)
      else if (isTeacher && projection) toggleProjection(false)
      else if (panel) close()
      else if (indoor && collapsed) setCollapsed(false)
      else if (indoor && task) setTask(false)
      else select(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [panel, s.step, r.accepted, s.revealed, !!s.initial, s.scope, !!s.diagnosis, !!s.decision, selected])
  const primary = !panel || panel === 'site' || panel === 'timeline'
  const drawerTitle =
    panel === 'events'
      ? '事件中心'
      : panel === 'identity' ? '守护者身份' : panel === 'timeline' ? '事件时间线' : site?.name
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
        <img src="./wan.svg" alt="" />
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
              {inCivic ? <>
                <strong>数字为民 · 最后的三十分钟</strong>
                <small>{blocker || '本阶段已就绪'}</small>
                <button className="soft" onClick={props.project} title="匿名投屏" aria-label="匿名投屏"><Presentation /></button>
                <button className="soft restartCase" onClick={props.reset}><RotateCcw />重新开始</button>
                <button className="soft" onClick={() => act({ type: 'pause' })}
                  title={s.paused ? '继续' : '暂停'} aria-label={s.paused ? '继续' : '暂停'}>
                  {s.paused ? <Play /> : <Pause />}
                </button>
                <TeacherAction {...props} />
              </> : <><b>皖安城 · 三阶九案</b><small>《网络攻击与防护》 · 12 章 / 18 周</small>
                <button className="soft restartCase" onClick={props.reset}><RotateCcw />案 7 · 重新开始</button>
              </>}
            </div>
            <iframe className="stageFrame" title="演示版学生现场" src={`${studentUrl}${directStage?'#civic':'#city'}`} allow="fullscreen" inert={!!confirm} />
          </> : <Teacher {...props} present={studentUrl ? () => present(true) : undefined} />}
          {confirm && (
            <div className="cover">
              <section className="dialog" role="dialog" aria-modal="true">
                <RotateCcw />
                <h2>{confirm === 'reset' ? '全班重新开始案 7？' : '重演另一方案？'}</h2>
                <p>
                  {confirm === 'reset'
                    ? '全班回到 17:30 的政务大厅。本轮课堂记录和教师反馈将清空，独立探索进度保留。'
                    : '保留个人初判、溯源记录、教师结论与本轮结果摘要。回到 17:40 改选另一方案，本轮反思和复核将被替换。'}
                </p>
                <div className="actions">
                  <button autoFocus className="soft" onClick={() => setConfirm(null)}>
                    取消
                  </button>
                  <button className="primary" onClick={confirmAction} disabled={offline}>
                    {confirm === 'reset' ? '确认重新开始' : '确认重演'}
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
    <main className={indoor ? 'aiStudent' : undefined}>
      {indoor ? <CaseHeader chapter="第三阶 · 案7" title="医保告警：最后的三十分钟"
        person={r.person} locked={!!s.initial} paused={s.paused || offline}
        change={person => patch({ person })} back={() => select(null)} archive={props.archive}>
        <PhaseProgress step={s.step} labels={props.phases} />
      </CaseHeader> : <header className="topbar">
        <button className="brand" onClick={() => select(null)} aria-label="守护皖安，返回全景">
          <img src="./wan.svg" alt="" />
          <span>
            <b>守护皖安</b>
            <small>网络空间安全沉浸式情境教学与成长评价平台</small>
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
              {id === 'events' && <i className="count">{incidents.length}</i>}
            </button>
          ))}
        </nav>
        <div className="user">
          {window.top === window && <button className="soloEntry" onClick={() => { location.hash = 'solo' }} title="案 7 · 政务服务中心独立探索，进度单独保存">
                <Compass size={17} />独立探索
              </button>}
          <span className="class-state">
            <Radio size={16} />
            {offline ? '重连中' : '学生端'}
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
      </header>}
      {indoor && !recap && !s.paused && !offline && !panel && !checkpoint && s.step === 2 && s.decision && !s.webReview &&
        <PracticeBridge key={snapshot.epoch} caseId={7} person={r.person} plan={s.decision.plan === 'query' ? 'A' : 'B'}
          current={civicDesigns.indexOf(safety.value)} labels={['参数化查询','服务端权限隔离']}
          locked={s.designPassed ? '双防线已验收，配置已锁定' : undefined}
          adopt={mask => setGuards(civicDesigns[mask])}/>}
      {indoor && (recap || !r.accepted && openedEpoch !== snapshot.epoch) ?
        <Suspense fallback={<div className="loading">正在进入政务大厅</div>}>
          <Arrival key={snapshot.epoch} paused={s.paused || offline || !!panel} finish={()=>{setOpenedEpoch(snapshot.epoch);setRecap(false)}}/>
        </Suspense> :
      <div className={indoor ? `aiPlay${collapsed || closing || (!overview && s.step < 3) ? ' aiFull' : ''}` : 'stage'} inert={indoor && (s.paused || offline)}>
        {closing ? <Suspense fallback={<div className="loading">回到服务大厅</div>}>
          <Closing key={snapshot.epoch} r={r} record={recordReply} blocked={offline || !!panel}
            finish={()=>{setRoom('review');setTask(false);enterReview(snapshot.epoch);revisit(false)}}/>
        </Suspense> : indoor && !overview && s.step < 3 ? <Suspense fallback={<div className="loading">正在进入现场</div>}>
          <FieldCase key={snapshot.epoch} p={props} safety={safety} familyMood={checkpoint==='reply'?familyMood:undefined} blocked={offline || !!panel || !!checkpoint} timeline={()=>setPanel('timeline')}
            recap={()=>setRecap(true)} overview={()=>{setRoom(currentRoom(s));setTask(false);setOverview(true)}}/>
        </Suspense> : <World
          p={props} revisit={()=>revisit(true)}
          selected={selected}
          select={select}
          tray={!!panel}
          toggle={() => setPanel(panel ? null : 'site')}
          task={task}
          setTask={setTask}
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          incidents={incidents}
          enter={enter}
          live={panel !== 'archive'}
          room={availableRooms(s).includes(room) ? room : currentRoom(s)}
          changeRoom={id => {
            if (availableRooms(s).includes(id)) setRoom(id)
          }}
          safety={safety}
          offline={offline}
          timeline={() => setPanel(panel === 'timeline' ? null : 'timeline')}
          notify={notify}
        />}
        {indoor && overview && s.step < 3 && !panel && <button className="fieldReturn" onClick={()=>{setTask(false);setOverview(false)}}>返回走动模式</button>}
        {panel && panel !== 'archive' && (
          <aside className={`drawer${selected ? ' docked' : ''}`} aria-label={drawerTitle} inert={offline}>
            <div className="drawerTitle">
              <section>
                <small>
                  {toast || (panel === 'site' ? siteCases.map(item => `${tiers[tierOf(item.id)]} · 案${item.id}`).join(' / ') : '皖安城')}
                </small>
                <h2>{drawerTitle}</h2>
              </section>
              <button
                className="icon"
                aria-label={primary && panel !== 'timeline' ? '收起工作台' : '关闭面板'}
                onClick={close}
              >
                <X />
              </button>
            </div>
            <div className="scroll" ref={scroll}>
              {panel === 'timeline' && <Timeline {...props} />}
              {panel === 'events' && (
                <>
                  <div className="metaLine">
                    <span>情境案例 · {incidents.length}</span>
                  </div>
                  {tiers.map((name, tier) => (
                    <section className="eventSet" key={name}>
                      <h3>{name} · {tierNames[tier]}</h3>
                      {incidents.filter(item => tierOf(item.id) === tier).map(item =>
                        <EventRow key={item.id} item={item} enter={enter} />)}
                    </section>
                  ))}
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
                    现场事件
                  </h3>
                  {siteCases.map(item =>
                    <EventRow key={item.id} item={item} enter={enter} />)}
                  <p>{site.summary}</p>
                </>
              )}
            </div>
            {panel === 'site' && (
              <div className="drawerFoot">
                <button className="primary wide" onClick={() => select(null)}>
                  返回城市全景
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
      </div>}
      {panel === 'archive' && !(indoor && s.paused) && <Modal title="成长档案" close={close}>
        {indoor ? <Archive {...props} /> : <Suspense fallback={<p>正在读取档案</p>}>
          <CityArchive incidents={incidents} civic={props} ai={ai.offline ? undefined : ai.snapshot?.round}/>
        </Suspense>}
      </Modal>}
      {indoor && checkpoint && !offline && !s.paused && s.step===2 &&
        <PracticeQuestion id={checkpoint} record={recordReply} mood={setFamilyMood} s={s} draft={replyDraft} close={()=>ask(undefined)} commit={answer=>{
          if(checkpoint==='test')send(s.webReview ? {type:'acceptReport'} : {type:'design',value:'both'})
          if(checkpoint==='desk')send({type:getService(s).intake?'issue':'relief'})
          if(checkpoint==='reply'&&answer)send({type:'bulletin',value:answer})
          ask(undefined)
        }}/>}
      {indoor && s.paused && <Paused />}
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
