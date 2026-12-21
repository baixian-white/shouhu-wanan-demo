import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, ClipboardCheck, Clock3, CodeXml, FileSearch, History, Hospital,
  IdCard, Landmark, LockKeyhole, MessageCircle, Monitor, Network, Play, Presentation, ScanLine, Server,
  ShieldCheck, Smartphone, SquareTerminal, Stethoscope, Ticket, UserRound, UsersRound, X, type LucideIcon,
} from 'lucide-react'
import { events, getFinding, getService, layers, outcomeDetails } from './lesson'
import { availableRooms, currentRoom, failedTest, rooms, type Safety } from './lesson/journey'
import { clinicRequest, familyVoice, handoff, meetingHint, meetingResult, urgentRule } from './lesson/voices'
import { progressRecords, queryTime } from './lesson/querySnapshot'
import { incidentBrief, modes, planLabel, repeatsRoute, verdict, type PanelProps, type Round } from './round'
import { conditionLabel, PlanOptions, PriorityCheck } from './Student'
import { EventRecap } from './CaseLayout'
import type { SceneControls } from './world/engine'
import type { Room, TargetId } from './world/scene'

const places: Record<Room, LucideIcon> = {
  lobby: Landmark, system: Network, meeting: UsersRound, lab: SquareTerminal, clinic: Hospital, review: Presentation,
}
const points: Record<TargetId, [string, LucideIcon]> = {
  reserve: ['03 号窗口', ClipboardCheck], warrant: ['核查授权书', BookOpen], file: ['事件初报', BookOpen],
  editor: ['防护代码', CodeXml], leaflet: ['医保政策', BookOpen],
  citizen: ['老周', MessageCircle], staff: ['窗口人员', UserRound],
  kiosk: ['查询终端', Monitor], clock: ['业务时钟', Clock3],
  browser: ['浏览器前台', Monitor], application: ['应用服务', Server], storage: ['数据存储', IdCard],
  security: ['安全工程师', ShieldCheck], business: ['医保负责人', Stethoscope],
  engineer: ['技术负责人 · 李工', SquareTerminal], clerk: ['窗口代表 · 王姐', UserRound],
  query: ['A 暂停异常查询', Network], all: ['B 暂停全部线上办理', LockKeyhole], verify: ['核验条件', ClipboardCheck],
  parameters: ['参数化查询', SquareTerminal], authorization: ['服务端权限隔离', ShieldCheck], test: ['运行验收', Play],
  family: ['患者家属', MessageCircle], terminal: ['医保终端', ScanLine], desk: ['备案处置', Ticket],
  prior: ['上轮沙盘', History], current: ['本轮沙盘', FileSearch], timeline: ['回放时间线', Play],
}
export const speakers = ['security', 'business', 'engineer', 'clerk'] as const
export const opinions = [
  '老周问了我一句，别人能不能看见他的记录？咱们只查了他这一次，还答不上来。自助查询先别开。',
  '陈晓雨刚来过电话。她爸五点四十五做检查，催她回来排队，怕她明天又得请假。还剩五分钟，咱们能给她个准信吗？',
  '我得请王姐刷卡试一遍，看看关了查询还能不能收材料。试一次要八分钟，只够试一个地方。能办的话，三件都能办。',
  '替我的人六点十分才来。刚才赵师傅让晓雨先办，自己还坐在那儿看表呢。还有吴阿姨，咱们可别把他俩忘了。',
]

function lobbyReport(r: Round, target?: TargetId): [string, string, TargetId?] {
  const s = r.lesson
  const { closed, deadline, outcome } = getService(s)
  const preview = s.step === 1 && !s.decision && r.teamDraft.plan
  if (target === 'clock') return ['办理时限', deadline
    ? '今日 18:00 已停止发号。已提交的申请仍须跟进回告。'
    : '本中心今日 18:00 停止发号。受理号只保留备案顺序，不代表审批通过。']
  if (target === 'kiosk') {
    const title = '自助查询终端'
    if (s.decision) return [title, s.designPassed ? '修复已通过回归测试，待上线审批。参保进度查询仍暂停。' : '参保进度查询已暂停，正在排查并修复。']
    if (preview) return [title, '方案推演中，尚未执行。参保进度查询仍暂停。']
    if (s.revealed) return [title, incidentBrief(r).body]
    if (s.inspected.includes(1)) return [title, '老周收到了两个人的记录。须结合记录归属和代查授权判断是否越权。']
    return [title, '平台已发出跨参保人告警。市民反馈多出一条记录，具体回传内容须与服务端记录核对。']
  }
  if (closed) return [deadline ? '当日发号已截止' : '政务大厅人工窗口已关闭',
    `陈建国的急诊备案 · ${verdict(r)}。${outcomeDetails[outcome].next}`]
  if (target === 'citizen') return ['周明 · 老周', s.initial
    ? '“我连陈建国是谁都不知道。那我的记录呢？查清楚了，能给我回个电话吗？”'
    : '“你看，我选了‘仅本人’，可第二条不是我的。查这个，还得翻我的病历吗？”', 'citizen']
  if (target === 'staff') {
    if (s.decision) return ['综合受理窗口', s.decision.verified
      ? '“自助查询还关着。等我核对好您这份材料，就能给您发号了。”'
      : '“今天先发不了号。您交的材料都在，等我们核对好了再给您打电话。”', 'staff']
    return ['综合受理窗口', '“晓雨还等着给她爸办异地就医备案。现在查不了进度了，咱们还能收材料吗？”', 'staff']
  }
  if (preview) return ['方案推演 · 尚未执行', `${planLabel(preview, r.teamDraft.verified)}。${r.teamDraft.verified ? '按当前核验条件，可保留受理渠道。' : '通道条件未满足，暂不能发号。'}`]
  if (s.decision) return ['综合受理窗口', incidentBrief(r).body]
  if (s.revealed) return ['参保进度查询 · 已核实', '已确认一次越权回传。请与医保、技术和窗口负责人会商，确定受理安排。']
  if (s.diagnosis) return ['核查记录已提交', '值班负责人正在复核，影响范围仍待核实。']
  if (s.initial) return ['政务服务中心 · 核查委托', '只核实本次查询的返回范围。不得调阅市民完整病历或参保档案。']
  return [events[0].source, events[0].body]
}

export function CivicRecap({ open }: { open: boolean }) {
  return <EventRecap open={open}>
    <p>周明在自助机上发现异常，向窗口出示了手机里保存的查询截图。</p>
    <dl>
      <dt>老周</dt><dd>我选的是“仅本人”，怎么还多了一条别人的记录？</dd>
      <dt>窗口人员</dt><dd>您先别转发截图。我的系统也刚收到一条跨参保人告警。</dd>
    </dl>
    <p>登录人是<strong>周明</strong>，办件列表却多了<strong>陈建国</strong>的记录。是页面显示错了，还是“一网通办”真的返回了别人的参保信息？</p>
    <p>陈晓雨在 17:28 为父亲陈建国补交了材料，仍待核验：“我爸五点四十五做检查。进去之前，能告诉我今天还办不办得了吗？”</p>
    <p><strong>今天 18:00 停止发号。</strong>怎样查清这次异常，既守住参保人的隐私，又不耽误急诊备案？</p>
  </EventRecap>
}

export function CitizenScreen({ close }: { close: () => void }) {
  useEffect(() => {
    const dismiss = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [close])
  const owner = progressRecords[0]
  return <figure className="citizenScreen" id="citizenScreen" aria-label="老周的手机页面">
    <figcaption>
      <Smartphone size={17} />老周的手机
      <span>{queryTime} · 查询快照</span>
      <button type="button" title="关闭手机页面" aria-label="关闭手机页面" onClick={close}><X size={18} /></button>
    </figcaption>
    <div className="mobilePortal">
      <div className="portalBrand"><Landmark size={18} />皖安一网通办<span>医保服务</span></div>
      <h3>参保进度查询</h3>
      <p><UserRound size={15} />登录人　周明</p>
    </div>
    <div className="portalResults">
      <div className="portalFilter">查询范围：<b>仅本人</b><span>共 {progressRecords.length} 条</span></div>
      <ul aria-label="参保进度查询结果">
        {progressRecords.map(row => {
          const own = row.member === owner.member
          return <li key={row.filing} className={own ? 'own' : 'other'}>
            <strong>{row.name}</strong>
            <b>{own ? '本人' : '非本人'}</b>
            <small>{own?'参保进度':'异地就医备案'}</small>
            <span>{row.status}</span>
          </li>
        })}
      </ul>
    </div>
  </figure>
}

type Props = {
  p: PanelProps
  indoor: boolean
  room: Room
  changeRoom: (id: Room) => void
  safety: Safety
  toggle: () => void
  task: boolean
  inspect: (showInfo: boolean) => void
  read: () => void
  reading: boolean
}

export function RoomBar({ p, room, changeRoom, timeline, tray }: Pick<Props, 'room' | 'changeRoom' | 'p'> & {
  timeline: () => void; tray: boolean
}) {
  const [open, setOpen] = useState(false)
  const s = p.r.lesson
  const available = availableRooms(s)
  useEffect(() => setOpen(false), [room, tray, s.step])
  return (
    <div className="aiRoomTitle sceneNav" onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
    }}>
      <time><Clock3 size={15} />{events[s.step].time}</time>
      <button aria-label="场景地图" aria-expanded={open} onClick={() => setOpen(!open)}>
        {rooms[room].title}<ChevronDown size={15} />
      </button>
      <button title="事件时间线" aria-label="事件时间线" onClick={() => { setOpen(false); timeline() }}>
        <History size={18} />
      </button>
      {open && <div className="sceneMap float" aria-label="事件场景">
        {(Object.keys(rooms) as Room[]).map(id => {
          const Site = places[id]
          return <button key={id} disabled={!available.includes(id)} aria-current={room === id ? 'location' : undefined}
            onClick={() => { changeRoom(id); setOpen(false) }}>
            <Site size={16} />{rooms[id].title}
            <small>{events[rooms[id].step].time}</small>
            {available.includes(id) ? <ChevronRight size={14} /> : <LockKeyhole size={14} />}
          </button>
        })}
      </div>}
    </div>
  )
}

export function useStory({ p, indoor, room, changeRoom, safety, toggle, task: recording, inspect, read, reading }: Props, live: boolean,
  scene: RefObject<SceneControls | null>) {
  const { r, act, patch } = p
  const s = r.lesson
  const service = getService(s)
  const [focus, setFocus] = useState<TargetId>()
  const [playback, setPlayback] = useState<'normal' | 'incident'>('incident')
  const [playbackStart, start] = useState<number>()
  const [frame, setFrame] = useState(0)
  const leftDiscussion = useRef(false)
  const [auto, setAuto] = useState(false)
  const [reserve, reserveStep] = useState(0)
  const [hint, showHint] = useState(false)
  const discussing = s.step === 1 && !s.decision
  const canDiscover = !repeatsRoute(r.previous,'all',true)
  const unlocked = p.reserveFound || (r.teamDraft.plan === 'all' && r.teamDraft.verified)
  useEffect(() => {
    reserveStep(0)
    showHint(false)
  }, [s.step, !!s.decision, r.previous?.plan])
  useEffect(() => {
    if (!discussing || !live || room !== 'meeting' || reading || unlocked) return
    const timer = setTimeout(()=>showHint(true), 16000)
    return ()=>clearTimeout(timer)
  }, [discussing,live,room,reading,unlocked])
  function finishDiscussion(){
    if(!discussing||room!=='meeting')return
    leftDiscussion.current=true
    if(focus==='clerk'&&!s.listened?.meeting)act({type:'listened',value:'meeting'})
  }
  const visit = () => {
    finishDiscussion()
    if (recording) toggle()
    changeRoom('lobby')
  }
  const citizenVisible = live && !reading && !recording && room === 'lobby' && focus === 'citizen' && !service.closed
  function reset() {
    finishDiscussion()
    setAuto(false)
    setFocus(undefined)
    scene.current?.reset()
  }
  useEffect(() => {
    if (focus === 'citizen' && !citizenVisible) setFocus(undefined)
  }, [focus, citizenVisible])
  useEffect(() => {
    if (room === 'clinic' && (s.receipt || s.relief)) {
      setFocus(undefined)
      scene.current?.reset()
    }
  }, [!!s.receipt, s.relief])
  useEffect(() => {
    setFocus(undefined)
    setPlayback('incident')
    start(undefined)
    if(!discussing)leftDiscussion.current=false
    setAuto(indoor && room === 'meeting' && discussing && !s.listened?.meeting && !leftDiscussion.current && !r.previous && !unlocked)
  }, [indoor, room, s.step, !!s.diagnosis, !!s.decision])
  useEffect(() => {
    if (auto && live && !reading && !recording && room === 'meeting')
      document.querySelector<HTMLButtonElement>('.civicBoard .storyActions button')?.focus({preventScroll:true})
  }, [auto,live,reading,recording,room])
  useEffect(() => {
    if (!live || reading || recording || room !== 'meeting' || !discussing) return
    const press = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,button:not(.storyActions button)')) return
      const i = speakers.findIndex(id => id === active)
      if (i < 0) return
      e.preventDefault()
      if (!e.repeat) i < 3 ? point(speakers[i+1]) : reset()
    }
    window.addEventListener('keydown', press)
    return ()=>window.removeEventListener('keydown', press)
  })
  useEffect(() => {
    if (playbackStart === undefined) return
    if (!live || reading) {
      start(undefined)
      return
    }
    const timer = window.setInterval(() => {
      const step = Math.floor((performance.now() - playbackStart) / 2000)
      if (step >= 4) start(undefined)
      else setFrame(step)
    }, 100)
    return () => clearInterval(timer)
  }, [live, playbackStart, reading])

  function choose(plan: 'query' | 'all', manual = false) {
    const verified=plan==='query'?repeatsRoute(r.previous,'query',false):manual
    if (!live || !discussing || repeatsRoute(r.previous,plan,verified) || (manual && !unlocked)) return
    setAuto(false)
    setFocus(plan)
    scene.current?.reset()
    const draft = r.teamDraft
    if (draft.plan !== plan || draft.verified !== verified)
      patch({teamDraft:{...draft,plan,verified}})
  }

  function point(id: TargetId) {
    if (!live || !rooms[room].targets.includes(id)) return
    if (id === 'reserve') {
      if (!discussing || repeatsRoute(r.previous,'all',true)) return
      inspect(true)
      setFocus(undefined)
      reserveStep(step=>Math.max(step,1))
      scene.current?.examine(id)
      return
    }
    if (isReading(id)) {
      read()
      return
    }
    const speaking = (id === 'staff' && !service.closed) || id === 'family' || speakers.some(key => key === id)
    inspect(room === 'lobby' || room === 'review' || speaking)
    if (id === 'citizen' && citizenVisible) return reset()
    setAuto(false)
    setFocus(id)
    if (id === 'citizen') return
    if (id === 'timeline') {
      setFrame(0)
      start(playbackStart === undefined ? performance.now() : undefined)
      scene.current?.reset()
      return
    }
    if (room === 'review') start(undefined)
    if (id === 'query' || id === 'all' || id === 'verify') {
      if (!s.decision && s.step === 1) {
        const draft = r.teamDraft
        if (id === 'verify') {
          if (draft.plan === 'all' && !unlocked) {
            showHint(true)
            return
          }
          if (draft.plan && !repeatsRoute(r.previous,draft.plan,!draft.verified)) patch({ teamDraft: { ...draft, verified: !draft.verified } })
        } else return choose(id)
      }
      if (speakers.some(speaker => speaker === focus)) scene.current?.reset()
      return
    }
    if (id === 'parameters' || id === 'authorization') {
      safety.toggle(id)
      return
    }
    if (id === 'test') {
      if (s.step === 2 && !s.designPassed && safety.value && safety.value !== s.designLast)
        act({ type: 'design', value: safety.value })
      return
    }
    if (room === 'system' && !s.diagnosis && s.inspected.at(-1) !== rooms.system.targets.indexOf(id)) {
      act({ type: 'inspect', value: rooms.system.targets.indexOf(id) })
    }
    if (id === 'terminal' && s.step === 2 && !s.checked) act({ type: 'check' })
    if (focus === id && !speaking) scene.current?.reset()
    else scene.current?.examine(id)
  }
  const active = auto && !recording ? speakers[0] : focus
  const decision = s.decision ?? r.teamDraft
  const inspected = s.inspected
  const has = (target: TargetId) => {
    if (room === 'system') return inspected.includes(rooms.system.targets.indexOf(target))
    if (target === 'reserve') return unlocked
    if (target === 'verify') return decision.verified
    if (target === 'parameters' || target === 'authorization') return safety.value === 'both' || safety.value === target
    if (target === 'test') return s.designPassed
    if (target === 'terminal') return s.checked
    if (target === 'desk') return !!s.receipt || s.relief
    return target === decision.plan
  }
  const objects = rooms[room].targets
    .filter(id => id !== 'reserve' || discussing && canDiscover)
    .filter(id => !(id === 'prior' && !r.previous) && !(service.closed && id === 'citizen'))
    .map(id => ({
      id, name: id === 'query' ? '方案 A' : id === 'all' ? '方案 B'
        : service.closed && id === 'staff' ? '综合受理窗口' : points[id][0],
      marked: has(id), disabled: !live || ((id === 'query' || id === 'all') && repeatsRoute(r.previous,id)),
    }))
  const markers = objects.map(({ id, name, marked, disabled }) => {
    const [fullName, Icon] = points[id]
    const label = id === 'staff' ? name : fullName
    return <button key={id} data-target={id} className={`hotspot${isReading(id) ? ' readingPoint' : ''}${active === id ? ' focused' : ''}${marked ? ' marked' : ''}`}
      aria-expanded={id === 'citizen' ? citizenVisible : undefined} aria-controls={id === 'citizen' && citizenVisible ? 'citizenScreen' : undefined}
      aria-label={label} title={label} disabled={disabled} onClick={() => point(id)}>
      {marked ? <Check size={16} /> : <Icon size={16} />}<span>{label}</span>
    </button>
  })
  const command = (label: string, click: () => void, secondary = false) => (
    <button className={secondary ? 'soft' : 'primary'} onClick={click}>
      {label}{!secondary && <ArrowRight size={16} />}
    </button>
  )
  const task = (label: string) => command(label, toggle)
  const move = (id: Room, label: string) => command(label, () => changeRoom(id))
  const message = (title: string, body: string, actions: React.ReactNode, warning = false) => ({
    actions,
    bubble: null,
    info: <div className={`storySpeech${warning ? ' warning' : ''}`} aria-live="polite">
      <h2>{title}</h2>
      <p>{body}</p>
    </div>,
  })
  const dialogue = (id: TargetId, title: string, body: string, actions: React.ReactNode) => ({
    actions,
    info: null,
    bubble: <div className="speakerBubble" data-speaker={id}>
      <div className="storySpeech" aria-live="polite" aria-atomic="true">
        <b><MessageCircle size={16} />{title}</b>
        <p>{body.replace(/^“|”$/g, '')}</p>
      </div>
    </div>,
  })

  function guide() {
    if (room === 'lobby') {
      if (discussing && !active && canDiscover) {
        const back = command('返回会商室', () => changeRoom('meeting'), true)
        if (unlocked) return message('03 号窗口 · 预案已核对', r.teamDraft.plan === 'all' && r.teamDraft.verified
          ? '方案尚未执行。核准后仅接陈建国的急件，另两件由窗口逐一回告。'
          : '方案尚未执行。独立台账可用，启用 03 号窗口还需要医保岗核准。', back)
        if (reserve === 0) return message('大厅 · 03 号窗口', '卷帘落着，窗口旁夹着上次停机时的交接记录。',
          <>{command('查看 03 号窗口',()=>point('reserve'))}{back}</>)
        if (reserve === 1) return message('03 号窗口 · 应急预案', '上回停机，窗口用纸登记了。请李工看看，登记前还得上系统查进度吗？',
          <>{command('请李工核对台账',()=>reserveStep(2))}{back}</>)
        if(reserve===3)return message('还剩一个名额，凭什么优先？','王姐：“赵师傅说他愿意等。那咱们凭什么决定谁先办？”',
          <><PriorityCheck act={act} complete={()=>changeRoom('meeting')}/>{back}</>)
        return message('李工 · 当班核对', '“我查过了，直接用纸登记就行，不用上系统查进度。今天能办几件，还得问医保负责人。”',
          <>{command('回会商室询问医保负责人',()=>reserveStep(3))}{back}</>)
      }
      const [title, body, speaker] = lobbyReport(r, active)
      const next = currentRoom(s)
      const actions = discussing && room === 'lobby' && canDiscover ? command('查看大厅窗口',reset) : !r.accepted ? command('接收事件委托', () => {
        patch({ accepted: true })
        toggle()
      }) : next !== room ? move(next, '回到当前任务') : task(s.initial ? '选择核查范围' : '记录初判')
      return speaker ? dialogue(speaker, title, body, actions) : message(title, body, actions)
    }
    if (room === 'system') {
      const i = active ? rooms.system.targets.indexOf(active) : -1
      const done = inspected.length === layers.length
      const next = rooms.system.targets.find((_, index) => !inspected.includes(index))
      const detail = i >= 0 && inspected.includes(i) ? layers[i] : null
      const normal = done && playback === 'normal'
      const title = detail ? `${detail.title} · ${normal ? '正常回传' : detail.badge}` : `脱敏查询记录 · ${inspected.length} / 3`
      const actions = s.step > 0 ? move(currentRoom(s), '回到当前任务')
        : next ? command(`核对${points[next][0]}`, () => point(next))
        : task(s.diagnosis ? '查看研判记录' : '核对研判依据')
      if (s.diagnosis && s.step === 0 && !normal) return message(
        s.revealed ? '调查结论已复核' : '研判已提交，待复核',
        getFinding(s) ?? '三层记录已提交值班负责人复核，影响范围仍待核实。', actions)
      if (s.step > 0 && detail) return message(`17:30 核查记录 · ${detail.title}`, detail.observed, actions)
      if (s.step > 0 && !s.decision && r.teamDraft.plan) return message('方案推演 · 尚未执行',
        `${planLabel(r.teamDraft.plan, r.teamDraft.verified)}。${r.teamDraft.verified ? '受理通道符合启用条件。' : '通道条件未满足，暂停发号。'}`, actions)
      if (s.decision) return message('参保进度查询已暂停', s.designPassed
        ? '回归测试通过，待上线审批。恢复前继续监测跨参保人告警。'
        : '正在修复查询和权限校验。两项防护均须通过验收。', actions)
      return message(title, detail ? (normal ? detail.normal : detail.observed)
        : done ? normal ? '周明只收到了自己的记录。' : '周明多收到了陈建国的记录，影响范围仍待核查。'
          : '李工：“咱们一份一份看。谁登的账号？系统发来了什么？这两条记录各是谁的？”', actions)
    }
    if (room === 'meeting') {
      const i = speakers.findIndex(id => id === active)
      if (i >= 0) return dialogue(speakers[i], `${points[speakers[i]][0]} · ${s.decision ? '17:40 发言记录' : `${i + 1} / 4`}`, opinions[i], <>
        {i < 3 && command('下一位', () => point(speakers[i + 1]), true)}
        {i === 3 && !unlocked && canDiscover && command('回大厅找预案', visit)}
        {discussing && <small>空格继续</small>}
        {command('查看沙盘', reset)}
      </>)
      if (s.decision) return message(s.step === 1 ? '处置方案已提交' : '17:40 会商记录',
        `${planLabel(s.decision.plan, s.decision.verified)}，${conditionLabel(s.decision)}。${s.step === 1
          ? meetingResult(s.decision)+' '+handoff
          : `陈建国的急诊备案 · ${verdict(r)}。`}`,
        s.step === 1 ? task('回看会商记录') : move(currentRoom(s), '回到当前任务'))
      const plan = decision.plan
      const canVisit = !unlocked && canDiscover
      const verify = plan === 'query' || decision.verified
      const comparing = unlocked && !active
      return message(comparing ? '新增方案 · 03 号窗口可申请' : plan ? `方案推演 · ${planLabel(plan, decision.verified)}` : '应急会商',
        comparing ? urgentRule+' 17:43 可核准一件，17:44 回电。复验要等到 17:48，通过才接三件。'
        : decision.verified ? plan === 'query'
          ? '17:48 复验通过后能接三件。那时陈晓雨已进检查室，得先发短信。'
          : '17:43 可取得医保岗核准，赶得上给陈晓雨回电。另两件要等窗口回告。'
        : unlocked ? '医保负责人：“03 号窗口只够办陈建国这件。现在去申请，五点四十三能批下来，来得及给晓雨打电话。另两位就得等了。”'
        : hint && canVisit ? meetingHint(s.hall)
        : plan === 'query' ? '李工复验需要八分钟。17:45 陈晓雨就要陪父亲进检查室，17:50 大厅交班。'
        : '线上全停，三件都要等复核。王姐记得，上次维护时大厅接过急件。',
        <>{plan && verify && !repeatsRoute(r.previous,plan,!decision.verified) && command(decision.verified ? '撤销核验' : '复验独立受理', () => point('verify'), true)}
          {canVisit && command('回大厅看看', visit, true)}
          {task('记录会商意见')}</>)
    }
    if (room === 'lab') {
      if (s.designPassed) return message('双防线验收通过', '回归测试仅返回本人记录，越权回传已拦截。查询服务仍暂停，待上线审批。',
        s.step === 2 ? move('clinic', '前往医院急诊区') : move('review', '回到复盘中心'))
      const bad = s.designLast && s.designLast !== 'both' && safety.value === s.designLast ? s.designLast : null
      const count = safety.value === 'both' ? 2 : safety.value ? 1 : 0
      const next = safety.value === 'parameters' ? 'authorization' : 'parameters'
      return message(bad ? '单项未通过，不能上线' : !count && focus === 'test' ? '尚未部署防线，不能验收' : `修复验证 · 已部署 ${count} / 2`,
        bad ? failedTest(bad)
          : safety.value === 'both' ? '将同时验证查询含义是否固定、记录归属是否逐条校验。'
          : '输入只能作为数据，服务端还要核对每条记录的归属。两道防线都通过才能申请上线。',
        <>{count < 2 && command(`部署${points[next][0]}`, () => point(next), !!safety.value && !bad)}
          {safety.value && !bad && command('提交技术验收', () => point('test'))}</>, !!bad)
    }
    if (room === 'clinic') {
      if (s.step === 3) return message('18:00 · 发号截止', `陈建国的申请${verdict(r)}。${outcomeDetails[service.outcome].next}`, move('review', '回到复盘中心'))
      if (!s.checked) {
        const check = command('查陈建国的受理簿', () => point('terminal'))
        return active === 'desk' ? message('医保备案处置台', '尚未核对受理簿。提交不等于受理，请先核实受理号与通道状态。', check)
          : dialogue('family', events[2].source, clinicRequest(s.decision), check)
      }
      if (!s.receipt && !s.relief) {
        const handle = command('找经办岗核对陈建国的申请', () => act({ type: service.intake ? 'issue' : 'relief' }))
        if (active === 'family') return dialogue('family', '患者家属 · 陈建国的申请尚未发号',
          '材料我刚交过，还得重新排队吗？办到哪一步了，我该问谁？', handle)
        return message(`${active === 'desk' ? '处置台 · ' : ''}陈建国的申请尚未发号 · ${modes[service.service]}`,
          service.intake ? '经办岗已核实身份和材料。看一下交班记录，这件能走哪条通道？'
            : '原提交时间还在，今天没有获准发号的通道。怎么让家属少跑一趟？', handle)
      }
      return message(s.receipt ? `陈建国已取得受理号 · 已保留备案顺序` : '已登记线下应急复核',
        s.bulletin ? `已提交答复。${s.receipt ? '医保窗口将回告审核进度。' : '医保窗口将核实提交时间并回告。'}${s.designPassed ? '' : '查询修复仍待验收。'}` : outcomeDetails[service.outcome].next,
        !s.bulletin ? task('起草市民答复') : !s.designPassed ? move('lab', '返回实验室') : task('回看答复'))
    }
    const prior = active === 'prior' && r.previous
    const result = prior || s.decision!
    const record = `${planLabel(result.plan, result.verified)}，${conditionLabel(result)}。家属${familyVoice(result.verified ? result.plan : 'hold', prior ? prior.verified : !!s.receipt)}`
    const replaying = playbackStart !== undefined
    return message(replaying ? `处置回放 · ${events[frame].time}` : `${prior ? '上轮' : '本轮'} · 陈建国的申请${prior ? prior.verdict : verdict(r)}`,
      replaying ? [events[0].title, '比较处置方案与线上查询的隔离范围。', '核对受理通道是否满足启用条件。', '发号截止，核对市民最终办理结果。'][frame] : record,
      <>{command(replaying ? '结束回放' : r.previous ? '双轨同步回放' : '回放本轮', () => point('timeline'), true)}
        {s.revision ? command('查看成长档案', p.archive) : task('个人反思')}</>)
  }
  const citizenScreen = citizenVisible && <CitizenScreen close={reset} />
  return { reserve, unlocked, visit, choose, active, point, markers, objects, citizenScreen, reset, guide, playback, setPlayback, playbackStart }
}

function isReading(id: TargetId) {
  return id === 'warrant' || id === 'file' || id === 'editor' || id === 'leaflet'
}

export function SceneEvidence({ r, room, safety, story }: {
  r: Round; room: Room; safety: Safety; story: ReturnType<typeof useStory>
}) {
  const s = r.lesson
  if (room === 'system' && s.step === 0 && !s.diagnosis && story.playback === 'incident') return (
    <ul className="caseEvidence" aria-label="核对进度">
      {layers.map((layer, index) => {
        const checked = s.inspected.includes(index)
        return <li key={layer.title}>
          <b>{layer.title}</b>
          <span>{checked ? layer.badge : layer.duty}</span>
          {checked ? <Check size={17} aria-label="已核对" /> : <small>待核对</small>}
        </li>
      })}
    </ul>
  )
  if (room === 'meeting') {
    if (s.decision) return <p className="aiQuote">{s.decision.reason}</p>
    return <>
      {speakers.some(id => story.active === id) && <h2>{events[1].title}</h2>}
      <PlanOptions r={r} choose={story.choose} unlocked={story.unlocked} />
    </>
  }
  if (room === 'lab') return (
    <div className="aiSwitches">
      {(['parameters', 'authorization'] as const).map(id => (
        <button key={id} role="switch" disabled={s.designPassed}
          aria-checked={safety.value === 'both' || safety.value === id} onClick={() => story.point(id)}>
          <span><b>{points[id][0]}</b>{id === 'parameters' ? '输入只作数据，查询含义不变' : '逐条核验参保记录归属'}</span>
          <i />
        </button>
      ))}
    </div>
  )
  if (room === 'clinic' && !s.receipt && !s.relief) return <>
    <h3><Ticket size={18} />异地就医备案 · 陈建国</h3>
    <dl className="aiLines">
      <dt>申请页面</dt><dd>已提交、待核验</dd>
      <dt>受理簿</dt><dd>{s.checked ? '尚未发号' : '尚未核对'}</dd>
      <dt>今日发号截止</dt><dd>18:00</dd>
    </dl>
  </>
  return null
}
