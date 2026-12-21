import type { Room, TargetId } from '../world/scene.ts'
import type { Plan } from '../lesson/index.ts'
import { rooms } from '../lesson/journey.ts'
import { hasInspection, inspections, matches, type Inspection } from './inspection.ts'
import { channels, opening, verdicts } from './records.ts'

export type Path = Plan | 'hold'
export const clock = (minute: number) => minute >= 60 ? '18:00' : '17:' + minute
export const phases = ['溯源', '抉择', '践行', '反思']
export const response = (plan: Plan) => plan === 'query'
  ? 'V2 复验联 · 未调用冻结入口，身份与归属校验通过。三件均可独立受理。'
  : '医保核准 Y17 · 人工席位仅限 M04，有效至本中心 18:00 停止发号。'
export const citation = ['E1 页面快照', 'E2 服务回传联', 'E3 归属与授权', 'E4 审计摘要']
export const question = {
  scope: ['我可以调阅什么？', ['只查本笔脱敏记录', '调阅完整病历和参保档案'], 0, '完整档案超出了本次委托。只核对判断所需的最少信息。'],
  fact: ['现有证据能确认什么？', ['只是前台残留', '本次返回了未获授权的 F02', '全市记录都已泄露'], 1, '对照 Q17 的服务回传和代查方向。单笔记录不能代表全市。'],
  cause: ['审计摘要支持哪种解释？', ['只缺少归属校验', '只发生了查询含义变化', '查询含义变化，且未校验归属'], 2, '审计摘要分别记录了执行时和回传前的情况，两个环节都要说明。'],
  unknown: ['仍然需要查明什么？', ['是否还有其他请求受影响', 'F02 属于哪位参保人'], 0, '归属登记已给出 F02 的归属。当前委托只覆盖一笔请求。'],
  target: ['哪项措施负责逐条判断谁能查看记录？', ['参数化查询', '服务端授权与归属校验'], 1, '固定查询含义与判定记录归属是两项不同的要求。'],
  restore: ['可以恢复线上查询了吗？', ['通过复测后立即开放', '保持冻结，提交验收记录等待审批'], 1, '技术验收证明所测条件满足。恢复生产服务还需要上线审批。'],
  handoff: ['外部支持暂时不在线，谁来接手？', ['等外部支持到场再处理', '本地运维接班复测，安全岗核查影响与通知，窗口跟进回告'], 1, '查询仍冻结。复测、通知、回告都需要明确责任人。'],
  transfer: ['换成学校成绩查询故障，保留成绩复核申请要看什么？', ['当前服务隔离复验和独立授权核验记录', '昨天的系统架构图和学生数量'], 0, '过去的图纸不能证明今天的隔离与权限仍有效。'],
} as const
export type Field = keyof typeof question | 'duty' | 'call' | 'first' | 'reply' | 'advice' | 'impact'
export const impacts = {
  query: '家属进检查室前等不到准信，另两件仍能办',
  all: '急件优先，家属能先听到结果，另两件延后',
  hold: '三件都要跟进，不能承诺当日顺序',
}
export const calls = ['先给赵师傅打，赶在他进车间前说清安排', '先给吴阿姨打，把短信逐字念给她听']
export function callbackResult(call?:number) {
  if (call===0) return '赵师傅接到了电话。吴阿姨把手机亮度调到最高，还是看不清那行字。'
  if (call===1) return '吴阿姨把下一步写在了凭条背面。赵师傅的手机已锁进柜子，短信还没读。'
  return '窗口已保留提交记录，逐件跟进回告。'
}
export const advice = ['请医保岗据实发号', '登记应急复核，保留原提交时间', '先说已受理，之后再补号']
export const replies = ['您爸的号拿到了，材料不用再交。医保那边审完，窗口会给您打电话。', '号还没发，窗口已经登记复核了。我们会核对您交材料的时间，核对好就给您打电话。', '已经批下来了，肯定能结算。']
export const citizenReplies = ['就这一次，没人看过您的记录。', '自助查询先停了。您的记录有没有人看过，我们还在查，查清了给您回电话。']
export type Step = 'lobby' | 'system' | 'meeting' | 'work' | 'review' | 'done'
type Result = 'retained' | 'relief'
export type Report = {
  initial: string
  evidence: number[]
  tests: number[]
  call?: number
  familyReply: string
  citizenReply: string
  path: Path
  outcome: Result
  issuedAt: number
  log: string[]
  hints: Room[]
  revised: Room[]
  note: string
}
export function newShift() {
  return {
    step: 'lobby' as Step, room: 'lobby' as Room, minute: 30,
    seen: [] as TargetId[], picks: {} as Partial<Record<Field | 'citizen', number>>,
    investigationLength:0, marks: {} as Partial<Record<Inspection,number[]>>, verified: [] as Inspection[],
    retries: [] as Inspection[],
    evidence: [] as number[], audited: false, confirmed: false,
    receipts: [] as Plan[], path: undefined as Path | undefined,
    outcome: undefined as Result | undefined, issuedAt: 0, answered: false,
    fixed: false, checked: false, tests: [] as number[], accepted: false,
    hints: [] as Room[], revised: [] as Room[], note: '', log: ['17:30　临时冻结异常查询，留存 Q17。'],
    reports: [] as Report[],
  }
}
export type Shift = ReturnType<typeof newShift>
export type Action =
  | { type:'mark', row:number, value:number }
  | { type:'verify' }
  | { type: 'look', id: TargetId }
  | { type: 'pick', field: Field | 'citizen', value: number }
  | { type: 'cite', index: number }
  | { type: 'request', path: Plan }
  | { type: 'plan', path: Path }
  | { type: 'visit', room: Room }
  | { type: 'note', text: string }
  | { type: 'audit' | 'next' | 'test' | 'handle' | 'answer' | 'accept' | 'fixed' | 'checked' | 'hint' | 'replay' | 'restart' }
export const phase = (s: Shift) => s.step === 'meeting' ? 1 : s.step === 'work' ? 2 : s.step === 'review' || s.step === 'done' ? 3 : 0
export const available = (s: Shift) => (Object.keys(rooms) as Room[]).filter(id => rooms[id].step <= phase(s) && (id !== 'system' || s.step !== 'lobby'))
export const home = (s: Shift): Room => s.step === 'work' ? (s.answered && !s.accepted ? 'lab' : 'clinic') : s.step === 'done' ? 'review' : s.step
export const inTask = (s: Shift) => s.room === home(s) || s.step === 'work' && ['lab','clinic'].includes(s.room)
export const passed = (s: Shift) => s.tests.includes(3)
export const coverage = (s: Shift) => Number(s.fixed) + 2 * Number(s.checked)
export const duration = (s: Shift) => s.tests.length ? 3 : 4
export const canIssue = (s: Shift) => !!s.path && s.path !== 'hold' && s.minute + 3 < 60
export const received = (s: Shift) => s.outcome === 'retained'
export const resultText = (s: Shift) => s.outcome ? verdicts[s.outcome] : '待核验'
export const canUse = (s: Shift, path: Path) => s.receipts.length > 1 ? (s.path ?? 'hold') === path : path === 'hold' || s.receipts[0] === path
export const required:Record<Room,TargetId[]> = {
  lobby:['citizen','staff','warrant'], system:['browser','application','storage'],
  meeting:['engineer','business','clerk'], clinic:['family','terminal','desk'],lab:[],review:[],
}
export const readAll = (s:Shift, room:Room) => required[room].every(id=>s.seen.includes(id))
export const signOff = (s: Shift) => s.answered && s.accepted
export function inspectNow(s: Shift) {
  const room = s.room
  if (!inTask(s) || s.step==='done' || !hasInspection(room) || s.verified.includes(room)) return
  if (room==='lobby' && !s.seen.includes('citizen')) return
  if (room==='system' && !s.audited) return
  if (room==='clinic' && (s.outcome || !readAll(s,room))) return
  if (room==='lab' && passed(s)) return
  if (room==='review' && (s.picks.citizen!==1 || s.picks.handoff!==1)) return
  return room
}
export function missing(s: Shift, type: Action['type'] = 'next', legacy=false): string {
  const inspection = inspectNow(s)
  if (!legacy && inspection && ['next','test','handle'].includes(type)) return inspections[inspection].task
  const check = (...fields: (keyof typeof question)[]) => {
    for (const key of fields) {
      if (s.picks[key] === undefined) return '尚未回答「' + question[key][0] + '」'
      if (s.picks[key] !== question[key][2]) return question[key][3]
    }
    return ''
  }
  if (s.step === 'lobby') {
    if (!readAll(s,'lobby')) return '请查看周明的手机、窗口来电和核查授权书。'
    return check('scope') || (s.picks.first === undefined ? '记录你的初判。后面可以根据证据修订。' : '')
  }
  if (s.step === 'system') {
    if (!readAll(s,'system') || !s.audited) return '请查看三层记录和同笔审计摘要。'
    if (!s.evidence.includes(1) || !s.evidence.includes(2)) return '越权要同时证明实际发回了什么，以及谁有权查看。请核对两份依据。'
    if (s.evidence.length !== 2) return '只选两份直接证据。页面快照说明显示结果，审计摘要解释成因。'
    return check('fact','cause','unknown')
  }
  if (s.step === 'meeting') {
    if (!readAll(s,'meeting')) return '先听取技术、医保和窗口三方意见。'
    if (!s.path || !canUse(s,s.path)) return '选择与当班有效凭证匹配的通道，或暂缓发号。'
    if (s.picks.impact !== (s.path === 'query' ? 0 : s.path === 'all' ? 1 : 2)) return '对照席位和等待时间，判断这个选择会影响谁。'
    // Older journals recorded a general follow-up pledge, without naming a caller.
    if (s.picks.call!==0 && s.picks.call!==1 && s.picks.duty!==1) return '请安排窗口在 18:00 前先给谁回电。'
    return ''
  }
  if (s.step === 'work') {
    if (type === 'handle') {
      if (!readAll(s,'clinic')) return '核对家属凭条、受理簿，再听听窗口的建议。'
      if (s.picks.advice === 2) return '口头承诺不能代替真实回单，不能补签或倒签。'
      if (s.picks.advice !== (canIssue(s) ? 0 : 1)) return canIssue(s) ? '材料和通道已核实，预计可在 18:00 前完成。' : '通道或时间条件不足，须保留原提交记录并登记复核。'
    }
    if (type === 'answer' && (!s.outcome || s.picks.reply !== (received(s) ? 0 : 1))) return '依据实际回单答复。不能承诺审批或结算结果。'
    if (type === 'test') {
      if (!coverage(s)) return '至少选一项措施再送验。'
      if (s.tests.length && coverage(s) !== 3) return '依据未通过项补齐措施，再安排复测。'
      return legacy ? check('target') : ''
    }
    if (type === 'accept') return !passed(s) ? '请先完成两项防护的验收。' : check('restore')
    if (type === 'next' && !signOff(s)) return '完成医院答复和技术验收后再交班。'
  }
  if (s.step === 'review') {
    if (s.picks.citizen !== 1) return '当前证据只覆盖 Q17。不能承诺其他人的查询一定没有异常。'
    if (!legacy) return check('handoff') || (s.verified.includes('review') ? '' : inspections.review.task)
    return check('handoff','transfer') || (!s.note.trim() ? '请留下一条影响你判断的证据或本轮的改进意见。' : '')
  }
  return ''
}

function add<T>(list: T[], item: T) { return list.includes(item) ? list : [...list,item] }
function toggle<T>(list: T[], item: T) { return list.includes(item) ? list.filter(i => i !== item) : [...list,item] }
export function advance(s: Shift, a: Action, legacy=false): Shift {
  const n = { ...s }
  const log = (message: string) => { n.log = [...n.log, clock(n.minute) + '　' + message] }
  const spend = (minutes: number) => { n.minute = Math.min(60,n.minute + minutes) }
  if (a.type === 'restart') return { ...newShift(), reports: s.reports }
  if (a.type === 'visit') return available(s).includes(a.room) ? { ...s, room:a.room } : s
  if (a.type === 'look' && a.id === 'reserve' && s.step !== 'meeting') return s
  if (a.type === 'look') return rooms[s.room].targets.includes(a.id) ? { ...s, seen:add(s.seen,a.id) } : s
  if (a.type === 'replay' && s.step === 'done') {
    return { ...newShift(), step:'meeting', room:'meeting', minute:40, confirmed:true, reports:s.reports,
      seen:s.seen.filter(id => id!=='reserve' && [...rooms.lobby.targets,...rooms.system.targets].includes(id)),
      audited:true, evidence:s.evidence, picks:{first:s.picks.first,scope:s.picks.scope,fact:s.picks.fact,cause:s.picks.cause,unknown:s.picks.unknown},
      verified:s.verified.filter(room=>rooms[room].step===0), retries:s.retries.filter(room=>rooms[room].step===0),
      investigationLength:s.investigationLength, log:s.log.slice(0,s.investigationLength), hints:s.hints.filter(id => rooms[id].step === 0), revised:s.revised.filter(id => rooms[id].step === 0) }
  }
  if (!inTask(s) || s.step === 'done') return s
  if (a.type==='mark' || a.type==='verify') {
    const room = inspectNow(s)
    if (!room) return s
    const marks = [...(s.marks[room] ?? [])]
    if (a.type==='mark') {
      if (!inspections[room].rows[a.row]?.[1][a.value]) return s
      marks[a.row] = a.value
      return {...s,marks:{...s.marks,[room]:marks}}
    }
    if (!inspections[room].rows.every((_,i)=>marks[i]!==undefined)) return s
    if (!matches(room,marks) || room==='system' && !(s.evidence.length===2 && s.evidence.includes(1) && s.evidence.includes(2))) {
      return {...s,retries:add(s.retries,room),revised:add(s.revised,room)}
    }
    log(rooms[room].title+' · '+(s.retries.includes(room)?'修订后核对':'核对')+' · '+inspections[room].result)
    return {...n,verified:add(s.verified,room)}
  }
  if (a.type === 'hint') return { ...s, hints:add(s.hints,s.room) }
  if (a.type === 'pick') {
    const group: Record<Room,string[]> = { lobby:['scope','first'], system:['fact','cause','unknown'], meeting:['impact','duty','call'],
      clinic:s.outcome ? ['reply'] : ['advice'], lab:passed(s) ? ['restore'] : ['target'], review:['citizen','handoff','transfer'] }
    if (a.field==='call' && (!s.path || ![0,1].includes(a.value))) return s
    if (!group[s.room].includes(a.field) || (s.room === 'clinic' && s.answered) || (s.room === 'lab' && s.accepted)) return s
    return { ...s, picks:{...s.picks,[a.field]:a.value} }
  }
  if (a.type === 'note' && s.step === 'review') return { ...s, note:a.text.slice(0,500) }
  if (a.type === 'audit' && s.step === 'system' && (legacy ? s.seen.includes('application') : readAll(s,'system'))) return { ...s, audited:true }
  if (a.type === 'cite' && s.step === 'system' && !s.verified.includes('system')) {
    if (!legacy && (!s.audited || !citation[a.index] || s.evidence.length>=2 && !s.evidence.includes(a.index))) return s
    return { ...s, evidence:toggle(s.evidence,a.index) }
  }
  if (s.step === 'meeting') {
    if (a.type === 'request' && (!s.receipts.length || readAll(s,'meeting')) && !s.receipts.includes(a.path) && s.seen.includes(a.path === 'query' ? 'engineer' : 'business')) {
      n.receipts = [...s.receipts,a.path]
      const finish = s.minute + (a.path === 'query' ? 8 : 3)
      n.minute = Math.min(50,finish)
      if (finish > 50 && !n.path) n.path = 'hold'
      log(channels[a.path] + (finish > 50 ? '备选回执预计 17:51 到达，不能用于本班。' : '收到当班回执。'))
      if (finish<=50 && !legacy) log(finish<45 ? '家属接听，得知应急席位已核准，仍需核对材料。' : '家属在检查室，未接通。窗口已发短信。')
      return n
    }
    if (a.type === 'plan' && canUse(s,a.path) && a.path !== s.path) return { ...s, path:a.path, picks:{...s.picks,impact:undefined} }
  }
  if (s.step === 'work' && s.room === 'lab' && !passed(s)) {
    if (a.type === 'fixed') return { ...s, fixed:!s.fixed }
    if (a.type === 'checked') return { ...s, checked:!s.checked }
  }
  if (!['handle','answer','test','accept','next'].includes(a.type)) return s
  if (a.type !== 'next' && (s.step !== 'work' || s.room !== (['handle','answer'].includes(a.type) ? 'clinic' : 'lab'))) return s
  if (missing(s,a.type,legacy)) return { ...s, revised:add(s.revised,s.room) }
  if (a.type === 'test' && !passed(s)) {
    const late = s.minute + duration(s) > 60
    spend(duration(s))
    n.tests = [...s.tests,coverage(s)]
    log((late ? '交接补测 · ' : '') + (passed(n) ? '四项验收通过，仍待上线审批。' : '单项防护不足，退回修正。'))
  } else if (a.type === 'handle' && !s.outcome) {
    spend(3)
    n.outcome = canIssue(s) ? 'retained' : 'relief'
    n.issuedAt = n.minute
    log('医保岗 · M04 ' + resultText(n))
  } else if (a.type === 'answer' && !s.answered) {
    n.answered = true
    log('窗口已向家属解释办理状态及回告安排。')
  } else if (a.type === 'accept' && !s.accepted) {
    n.accepted = true
    log('运维岗已接收验收记录，查询继续冻结。')
  } else if (a.type === 'next') {
    if (s.step === 'lobby') {
      log('初判 · ' + opening[s.picks.first!])
      n.room = n.step = 'system'
    } else if (s.step === 'system') {
      n.confirmed = true
      n.minute = 40
      n.room = n.step = 'meeting'
      log('Q17 回传越权。查询含义改变，服务端未校验归属。其余请求待查。')
      n.investigationLength = n.log.length
    } else if (s.step === 'meeting') {
      log('确定' + channels[s.path!] + '。' + impacts[s.path!])
      if (s.picks.call!==undefined) log('窗口回电安排 · '+calls[s.picks.call])
      n.minute = 50
      n.room = 'clinic'
      n.step = 'work'
      log('人工窗口交班。医院联络席与实验室开始值守。')
    } else if (s.step === 'work') {
      n.minute = 60
      n.room = n.step = 'review'
      log('本中心当日发号结束。' + resultText(n) + '。')
      if (s.picks.call!==undefined) log(callbackResult(s.picks.call))
    } else if (s.step === 'review') {
      n.step = 'done'
      log('已答复周明，移交影响核查、恢复审批及窗口回告。')
      n.reports = [...s.reports, { initial:opening[s.picks.first!],path:s.path!,outcome:s.outcome!,issuedAt:s.issuedAt,
        evidence:s.evidence, tests:s.tests, call:s.picks.call, familyReply:replies[s.picks.reply!], citizenReply:citizenReplies[s.picks.citizen!],
        log:n.log,hints:s.hints,revised:s.revised,note:s.note }]
    }
  }
  if (n.step === 'work' && n.minute === 60 && !n.outcome) {
    n.outcome = 'relief'
    n.issuedAt = 60
    log('发号截止，经办岗已自动登记 M04 应急复核。')
  }
  return n
}

export const growth = [
  ['法治意识','lobby','按委托范围调阅脱敏材料'],
  ['职业伦理','clinic','依据真实回单答复，不承诺审批'],
  ['社会责任','meeting','权衡三份申请，落实回告'],
  ['家国担当','review','安排本地团队接班与恢复保障'],
] as const
export function grade(r:Report, room:Room) {
  return r.hints.includes(room) ? '已借助提示完成' : r.revised.includes(room) ? '已修订完成' : '已独立完成'
}
export function testSummary(tests:number[]) {
  if (!tests.length) return '尚未复测'
  if (tests[0] === 3) return '首次复测四项通过'
  const gap = tests[0] === 1 ? '归属与授权校验' : '参数化查询'
  return '首次复测缺少'+gap+(tests.includes(3) ? '，补齐后通过' : '，待补测')
}
export function decision(r:Report) {
  const reason = r.path === 'hold' ? '本班暂缓发号' :
    r.outcome === 'relief' ? '办完时已到发号截止时间' : '有效通道在截止前完成办理'
  return channels[r.path]+' · '+clock(r.issuedAt)+' '+verdicts[r.outcome]+'。'+reason+'。'+
    (r.path === 'query' ? '两件普通申请可继续办理。' : '两件普通申请延期，由窗口回告。')
}
export function reportText(r:Report, index:number) {
  return [
    '第 '+(index+1)+' 轮 · '+decision(r),
    '初判　'+r.initial,
    '所选依据　'+r.evidence.map(i=>citation[i]).join('、'),
    '技术验收　'+testSummary(r.tests)+'，查询仍冻结，待上线审批。',
    '答复家属　'+r.familyReply,
    '窗口回电　'+callbackResult(r.call),
    '答复周明　'+r.citizenReply,
    ...growth.map(([name,room,detail])=>name+'　'+grade(r,room)+' · '+detail),
    '反思　'+(r.note || '未填写'),
    '行动时间线',...r.log,
  ].join('\n')
}

// Replay the personal action journal through the same gates as live decisions.
// Only actions saved before the field inspections existed use the original gates.
export function replayJournal(actions: Action[], legacyCount=0) {
  return actions.reduce((s,a,i)=>advance(s,a,i<legacyCount),newShift())
}
