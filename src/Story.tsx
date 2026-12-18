import { useEffect, useState, type RefObject } from 'react'
import {
  ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, ClipboardCheck, Clock3, CodeXml, FileSearch, History, Hospital,
  IdCard, Landmark, LockKeyhole, MessageCircle, Monitor, Network, Play, Presentation, ScanLine, Server,
  ShieldCheck, Smartphone, SquareTerminal, Stethoscope, Ticket, UserRound, UsersRound, X, type LucideIcon,
} from 'lucide-react'
import { events, getFinding, getService, layers, outcomeDetails, verification } from './lesson'
import { availableRooms, currentRoom, failedTest, rooms, type Safety } from './lesson/journey'
import { familyVoice, options, windowRequest } from './lesson/voices'
import { progressRecords, queryTime } from './lesson/querySnapshot'
import { incidentBrief, modes, planLabel, verdict, type PanelProps, type Round } from './round'
import { conditionLabel, PlanOptions } from './Student'
import { EventRecap } from './CaseLayout'
import type { SceneControls } from './world/engine'
import type { Room, TargetId } from './world/scene'

const places: Record<Room, LucideIcon> = {
  lobby: Landmark, system: Network, meeting: UsersRound, lab: SquareTerminal, clinic: Hospital, review: Presentation,
}
const points: Record<TargetId, [string, LucideIcon]> = {
  warrant: ['核查授权书', BookOpen], file: ['事件初报', BookOpen],
  editor: ['防护代码', CodeXml], leaflet: ['医保政策', BookOpen],
  citizen: ['市民甲', MessageCircle], staff: ['窗口人员', UserRound],
  kiosk: ['查询终端', Monitor], clock: ['业务时钟', Clock3],
  browser: ['浏览器前台', Monitor], application: ['应用服务', Server], storage: ['数据存储', IdCard],
  security: ['安全工程师', ShieldCheck], business: ['医保负责人', Stethoscope],
  engineer: ['技术负责人', SquareTerminal], clerk: ['窗口代表', UserRound],
  query: ['A 暂停异常查询', Network], all: ['B 暂停全部线上办理', LockKeyhole], verify: ['核验条件', ClipboardCheck],
  parameters: ['参数化查询', SquareTerminal], authorization: ['服务端权限隔离', ShieldCheck], test: ['运行验收', Play],
  family: ['患者家属', MessageCircle], terminal: ['医保终端', ScanLine], desk: ['备案处置', Ticket],
  prior: ['上轮沙盘', History], current: ['本轮沙盘', FileSearch], timeline: ['回放时间线', Play],
}
const speakers = ['security', 'business', 'engineer', 'clerk'] as const
const opinions = [
  '异常查询还在运行。先阻断这条回传链路，不能让更多参保信息越界。',
  '家属 17:45 要陪父亲进检查室。'+options.all,
  '必须确认受理服务不调用异常查询。'+options.query,
  windowRequest,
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
    if (preview) return [title, '方案推演中，尚未执行。两种方案都将暂停参保进度查询。']
    if (s.revealed) return [title, incidentBrief(r).body]
    if (s.inspected.includes(1)) return [title, '本次请求 Q17 向 M01 回传了 F01 和 F02。须结合记录归属和代查授权判断是否越权。']
    return [title, '平台已发出跨参保人告警。市民反馈多出一条记录，具体回传内容须与服务端记录核对。']
  }
  if (closed) return [deadline ? '当日发号已截止' : '政务大厅人工窗口已关闭',
    `急诊备案 M04 · ${verdict(r)}。${outcomeDetails[outcome].next}`]
  if (target === 'citizen') return ['市民甲 · M01', s.initial
    ? '“我没替别人查过。你们查清楚后，能不能告诉我哪些信息受了影响？”'
    : '“我选的是‘仅本人’，第二条不是我的。核实这件事，需要看我的整份病历吗？”', 'citizen']
  if (target === 'staff') {
    if (s.decision) return ['综合受理窗口', s.decision.verified
      ? '“查询已经暂停了。备案材料核实后，我们可以继续发号。”'
      : '“现在还不能发号。我们会保留提交记录，跟进复核。”', 'staff']
    return ['综合受理窗口', '“查询和备案都在一网通办。另一位家属已提交异地就医备案，查询暂停了，备案还能继续受理吗？”', 'staff']
  }
  if (preview) return ['方案推演 · 尚未执行', `${planLabel(preview)}。${r.teamDraft.verified ? '按当前核验条件，可保留受理渠道。' : '通道条件未满足，暂不能发号。'}`]
  if (s.decision) return ['综合受理窗口', incidentBrief(r).body]
  if (s.revealed) return ['参保进度查询 · 已核实', '已确认一次越权回传。请与医保、技术和窗口负责人会商，确定受理安排。']
  if (s.diagnosis) return ['核查记录已提交', '值班负责人正在复核，影响范围仍待核实。']
  if (s.initial) return ['政务服务中心 · 核查委托', '只核实本次查询的返回范围。不得调阅市民完整病历或参保档案。']
  return [events[0].source, events[0].body]
}

export function CivicRecap({ open }: { open: boolean }) {
  return <EventRecap open={open}>
    <p>市民甲拿着手机，快步走到医保窗口：</p>
    <dl>
      <dt>市民甲</dt><dd>我选的是“仅本人”，怎么还多了一条别人的记录？</dd>
      <dt>窗口人员</dt><dd>您先别转发截图。我的系统也刚收到一条跨参保人告警。</dd>
    </dl>
    <p>登录人是市民甲 <strong>M01</strong>，办件列表却多了市民乙 <strong>M02</strong> 的 F02。是页面显示错了，还是“一网通办”真的返回了别人的参保信息？</p>
    <p>另一位家属已在 17:28 提交异地就医备案：“17:45 我要陪爸去检查，进去前能告诉我今天还能办吗？”</p>
    <p><strong>今天 18:00 停止发号。</strong>怎样查清这次异常，既守住参保人的隐私，又不耽误急诊备案？</p>
  </EventRecap>
}

function CitizenScreen({ close }: { close: () => void }) {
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
  return <figure className="citizenScreen" id="citizenScreen" aria-label="市民甲的手机页面">
    <figcaption>
      <Smartphone size={17} />市民甲的手机
      <span>{queryTime} · Q17 脱敏快照</span>
      <button type="button" title="关闭手机页面" aria-label="关闭手机页面" onClick={close}><X size={18} /></button>
    </figcaption>
    <div className="mobilePortal">
      <div className="portalBrand"><Landmark size={18} />皖安一网通办<span>医保服务</span></div>
      <h3>参保进度查询</h3>
      <p><UserRound size={15} />登录人：{owner.name} · {owner.member}</p>
    </div>
    <div className="portalResults">
      <div className="portalFilter">查询范围：<b>仅本人</b><span>共 {progressRecords.length} 条</span></div>
      <ul aria-label="参保进度查询结果">
        {progressRecords.map(row => {
          const own = row.member === owner.member
          return <li key={row.filing} className={own ? 'own' : 'other'}>
            <strong>{row.name} · {row.member}</strong>
            <b>{own ? '本人' : '非本人'}</b>
            <small>业务编号 {row.filing}</small>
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
  const [auto, setAuto] = useState(false)
  const [speaker, setSpeaker] = useState(0)
  const citizenVisible = live && !reading && !recording && room === 'lobby' && focus === 'citizen' && !service.closed
  function reset() {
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
    setSpeaker(0)
    setAuto(indoor && room === 'meeting' && !s.decision && !r.previous && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [indoor, room, s.step, !!s.diagnosis, !!s.decision])
  useEffect(() => {
    if (!auto || !live || reading || recording) return
    const timer = window.setTimeout(() => {
      if (speaker + 1 < speakers.length) setSpeaker(speaker + 1)
      else setAuto(false)
    }, 4800)
    return () => clearTimeout(timer)
  }, [auto, live, speaker, reading, recording])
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

  function point(id: TargetId) {
    if (!live || !rooms[room].targets.includes(id)) return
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
          if (draft.plan) patch({ teamDraft: { ...draft, verified: !draft.verified } })
        } else if (id !== r.previous?.plan && draft.plan !== id) {
          patch({ teamDraft: { ...draft, plan: id, verified: false } })
        }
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
  const active = auto && !recording ? speakers[speaker] : focus
  const decision = s.decision ?? r.teamDraft
  const inspected = s.inspected
  const has = (target: TargetId) => {
    if (room === 'system') return inspected.includes(rooms.system.targets.indexOf(target))
    if (target === 'verify') return decision.verified
    if (target === 'parameters' || target === 'authorization') return safety.value === 'both' || safety.value === target
    if (target === 'test') return s.designPassed
    if (target === 'terminal') return s.checked
    if (target === 'desk') return !!s.receipt || s.relief
    return target === decision.plan
  }
  const objects = rooms[room].targets
    .filter(id => !(id === 'prior' && !r.previous) && !(service.closed && id === 'citizen'))
    .map(id => ({
      id, name: id === 'query' ? '方案 A' : id === 'all' ? '方案 B'
        : service.closed && id === 'staff' ? '综合受理窗口' : points[id][0],
      marked: has(id), disabled: !live || ((id === 'query' || id === 'all') && r.previous?.plan === id),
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
      const [title, body, speaker] = lobbyReport(r, active)
      const next = currentRoom(s)
      const actions = !r.accepted ? command('接收事件委托', () => {
        patch({ accepted: true })
        toggle()
      }) : next !== room ? move(next, '回到当前任务') : task(s.initial ? '选择核查范围' : '记录个人初判')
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
        : task(s.diagnosis ? '查看研判记录' : '提交风险研判')
      if (s.diagnosis && s.step === 0 && !normal) return message(
        s.revealed ? '调查结论已复核' : '个人研判已封存，待复核',
        getFinding(s) ?? '三层记录已提交值班负责人复核，影响范围仍待核实。', actions)
      if (s.step > 0 && detail) return message(`17:30 核查记录 · ${detail.title}`, detail.observed, actions)
      if (s.step > 0 && !s.decision && r.teamDraft.plan) return message('方案推演 · 尚未执行',
        `${planLabel(r.teamDraft.plan)}。${r.teamDraft.verified ? '受理通道符合启用条件。' : '通道条件未满足，暂停发号。'}`, actions)
      if (s.decision) return message('参保进度查询已暂停', s.designPassed
        ? '回归测试通过，待上线审批。恢复前继续监测跨参保人告警。'
        : '正在修复查询和权限校验。两项防护均须通过验收。', actions)
      return message(title, detail ? (normal ? detail.normal : detail.observed)
        : done ? normal ? '市民甲 M01 只收到了本人的 F01。' : 'Q17 多返回了市民乙 M02 的记录 F02，影响范围仍待核查。'
          : '从浏览器到服务端，再到数据存储。哪一层多出了不属于市民甲的记录？', actions)
    }
    if (room === 'meeting') {
      const i = speakers.findIndex(id => id === active)
      if (i >= 0) return dialogue(speakers[i], `${points[speakers[i]][0]} · ${s.decision ? '17:40 发言记录' : `${i + 1} / 4`}`, opinions[i], <>
        {i < 3 && command('下一位', () => point(speakers[i + 1]), true)}
        {command('查看沙盘', reset)}
      </>)
      if (s.decision) return message(s.step === 1 ? '处置方案已提交' : '17:40 会商记录',
        `${planLabel(s.decision.plan)}，${conditionLabel(s.decision)}。${s.step === 1
          ? service.intake ? '由医保窗口核对申请并发号。' : '暂停发号，保留申请记录以备复核。'
          : `急诊备案 M04 · ${verdict(r)}。`}`,
        s.step === 1 ? task('回看会商记录') : move(currentRoom(s), '回到当前任务'))
      const plan = decision.plan
      return message(plan ? `方案推演 · ${planLabel(plan)}` : '应急会商 · 数据安全与急诊备案',
        plan ? `${verification[plan].condition}${decision.verified ? '' : '条件未满足，暂停发号。'}`
          : '家属 17:45 陪父亲进检查室，等你一句准信。窗口还有两个人。听听他们在等什么。',
        <>{plan && command(decision.verified ? '撤销核验' : plan === 'query' ? '核验隔离' : '确认核准', () => point('verify'), true)}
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
      if (s.step === 3) return message('18:00 · 备案截止', `M04 ${verdict(r)}。${outcomeDetails[service.outcome].next}`, move('review', '回到复盘中心'))
      if (!s.checked) {
        const check = command('核对 M04 受理状态', () => point('terminal'))
        return active === 'desk' ? message('医保备案处置台', '尚未核对受理簿。提交不等于受理，请先核实受理号与通道状态。', check)
          : dialogue('family', events[2].source, events[2].body, check)
      }
      if (!s.receipt && !s.relief) {
        const handle = command(service.intake ? '据实发放受理号' : '登记线下应急复核', () => act({ type: service.intake ? 'issue' : 'relief' }))
        if (active === 'family') return dialogue('family', '患者家属 · M04 尚未发号',
          '刚才已经提交过了，我需要重新排队吗？接下来由谁告诉我处理进度？', handle)
        return message(`${active === 'desk' ? '处置台 · ' : ''}M04 尚未发号 · ${modes[service.service]}`,
          service.intake ? '受理簿与通道条件已核实。可以发放受理号，不能保证审批结果。'
            : '受理通道未获确认。保留提交时间并登记应急复核，不得倒签或承诺已受理。', handle)
      }
      return message(s.receipt ? `已发号 ${s.receipt.id} · 已保留备案顺序` : '已登记线下应急复核',
        s.bulletin ? `已提交答复。${s.receipt ? '医保窗口将回告审核进度。' : '医保窗口将核实提交时间并回告。'}${s.designPassed ? '' : '查询修复仍待验收。'}` : outcomeDetails[service.outcome].next,
        !s.bulletin ? task('起草市民答复') : !s.designPassed ? move('lab', '返回实验室') : task('回看答复'))
    }
    const prior = active === 'prior' && r.previous
    const result = prior || s.decision!
    const record = `${planLabel(result.plan)}，${conditionLabel(result)}。家属${familyVoice(result.verified ? result.plan : 'hold', prior ? prior.verified : !!s.receipt)}`
    const replaying = playbackStart !== undefined
    return message(replaying ? `处置回放 · ${events[frame].time}` : `${prior ? '上轮' : '本轮'} · M04 ${prior ? prior.verdict : verdict(r)}`,
      replaying ? [events[0].title, '比较处置方案与线上查询的隔离范围。', '核对受理通道是否满足启用条件。', '备案截止，核对市民最终办理结果。'][frame] : record,
      <>{command(replaying ? '结束回放' : r.previous ? '双轨同步回放' : '回放本轮', () => point('timeline'), true)}
        {s.revision ? command('查看成长档案', p.archive) : task('个人反思')}</>)
  }
  const citizenScreen = citizenVisible && <CitizenScreen close={reset} />
  return { active, point, markers, objects, citizenScreen, reset, guide, playback, setPlayback, playbackStart }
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
      <PlanOptions r={r} choose={story.point} />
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
    <h3><Ticket size={18} />异地就医备案 · M04</h3>
    <dl className="aiLines">
      <dt>申请页面</dt><dd>已提交、待核验</dd>
      <dt>受理簿</dt><dd>{s.checked ? '尚未发号' : '尚未核对'}</dd>
      <dt>今日发号截止</dt><dd>18:00</dd>
    </dl>
  </>
  return null
}
