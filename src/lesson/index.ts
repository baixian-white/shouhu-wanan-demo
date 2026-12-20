import { designs, diagnoses, events, layers, scopes } from './story.ts'
export * from './story.ts'

export type Plan = 'query' | 'all'
export type Initial = { fact: string; unknown: string; preference: Plan }
export type Diagnosis = { kind: keyof typeof diagnoses | ''; reason: string }
export type Decision = { plan: Plan; verified: boolean; reason: string; cost: string; minority: string }
export type Design = keyof typeof designs
export type Receipt = { id: string; time: string }

export const replyTopics = {
  priority: [1,'赵师傅 · 急件依据'], phone: [1,'陈晓雨 · 检查前回电'],
  report: [2,'李工 · 查询恢复判断'],
  family: [2,'陈晓雨 · 办理进度'], familyFollow: [2,'陈晓雨 · 后续安排'], father: [2,'陈建国 · 信息告知'],
  read: [3,'吴阿姨 · 短信'], call: [3,'赵师傅 · 换班'],
  answer: [3,'老周 · 查询范围'], follow: [3,'老周 · 后续联系'],
} as const
export type ReplyTopic = keyof typeof replyTopics
export type RecordReply = (topic:ReplyTopic, line:string)=>void
export const priorityLine='按急诊记录报请核准，另外两件安排回告'
export const reportLines = {
  resume: '两项复测通过，立即恢复自助查询。',
  hold: '两项复测通过，查询仍暂停，等上线审批。',
  retry: '缺少陈建国的记录，退回重测。',
}

export type Lesson = {
  replies?: Partial<Record<ReplyTopic,{first:string;last:string}>>
  step: number
  paused: boolean
  initial: Initial | null
  scope: keyof typeof scopes
  inspected: number[]
  diagnosis: Diagnosis | null
  revealed: boolean
  decision: Decision | null
  webReview?: 'assigned' | 'returned' | 'released' | 'accepted'
  designFirst: Design | ''
  designLast: Design | ''
  designPassed: boolean
  checked: boolean
  receipt: Receipt | null
  relief: boolean
  bulletin: string
  revision: string
}

export type Action =
  | { type:'reply'; topic:ReplyTopic; value:string }
  | { type: 'publishWeb' | 'returnWeb' | 'releaseReport' | 'acceptReport' }
  | { type: 'next' | 'pause' | 'check' | 'issue' | 'relief' | 'reveal' | 'replay' | 'reset' }
  | { type: 'initial'; value: Initial }
  | { type: 'scope'; value: 'full' | 'limited' }
  | { type: 'inspect'; value: number }
  | { type: 'diagnosis'; value: Diagnosis }
  | { type: 'decision'; value: Decision }
  | { type: 'design'; value: Design }
  | { type: 'bulletin' | 'revision'; value: string }
  | { type: 'review'; adjustment: number; feedback: string }
  | { type: 'example'; field: 'initialDraft' | 'diagnosisDraft' | 'teamDraft' | 'bulletinDraft' | 'reflection' }

export function createLesson(): Lesson {
  return {
    step: 0,
    paused: false,
    initial: null,
    scope: 'none',
    inspected: [],
    diagnosis: null,
    revealed: false,
    decision: null,
    designFirst: '',
    designLast: '',
    designPassed: false,
    checked: false,
    receipt: null,
    relief: false,
    bulletin: '',
    revision: '',
  }
}

export function getService(state: Lesson) {
  const { step, decision, receipt, checked, relief } = state
  const closed = step >= 2
  const deadline = step === 3
  const query = !decision && !closed
  const channel = query ? 'normal' : !decision?.verified ? 'offline' : decision.plan === 'query' ? 'limited' : 'emergency'
  const service = deadline ? 'offline' : channel
  const intake = service !== 'offline'
  // Simulated waiting cases: the emergency channel has less capacity than independent intake.
  const pending = channel === 'normal' ? 2 + step : channel === 'limited' ? 2 : channel === 'emergency' ? 4 : 6
  const queue = pending + Number(closed && !receipt)
  const outcome = receipt ? 'retained' : relief ? 'relief' : checked ? 'review' : 'pending'
  return { closed, deadline, query, intake, service, queue, checked, issued: !!receipt, relief, outcome } as const
}

export type Service = ReturnType<typeof getService>

export function nextBlocker(state: Lesson): string | null {
  if (state.paused) return '课堂已暂停'
  if (state.step === 0) {
    if (!state.initial) return '等待封存个人初判'
    if (state.scope === 'none' || state.scope === 'denied') return '等待确定核查范围'
    if (state.inspected.length < layers.length) return `已核对 ${state.inspected.length} / ${layers.length} 份材料`
    if (!state.diagnosis) return '等待封存个人研判'
    if (!state.revealed) return '等待教师确认结论'
  }
  if (state.step === 1 && !state.decision) return '等待小组提交处置方案'
  if (state.step === 2) {
    if (state.webReview === 'assigned') return '等待学生完成校园 Web 练习并返回'
    if (state.webReview === 'returned') return '学生已返回，待教师发放医保复测报告'
    if (state.webReview && !state.designPassed) return '等待学生提交医保验收记录'
    if (!state.designPassed) return '等待双防线技术验收'
    if (!state.checked) return '等待核对陈建国的受理状态'
    if (!state.receipt && !state.relief) return getService(state).intake ? '等待发放受理号' : '等待登记线下应急复核'
    if (!state.bulletin) return '等待提交市民答复'
  }
  if (state.step === 3) return state.revision ? '本轮已归档' : '等待个人反思'
  return null
}

function text(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength && value.trim().length > 0
}

export function validDiagnosis(value: Diagnosis) {
  return !!value && typeof value.kind === 'string' && Object.hasOwn(diagnoses, value.kind) && text(value.reason, 500)
}

export function reduceLesson(state: Lesson, action: Action): Lesson {
  if (state.paused && action.type !== 'pause' && action.type !== 'reset') return state
  switch (action.type) {
    case 'reply': {
      const {topic,value}=action
      if (!Object.hasOwn(replyTopics,topic) || replyTopics[topic][0]!==state.step || !text(value,150)) return state
      if ((state.step===1 && state.decision) || (state.step===2 && state.bulletin) || state.revision) return state
      if (topic === 'report') {
        if (state.webReview !== 'released' || state.designPassed || !Object.values(reportLines).includes(value)) return state
      } else if (state.step === 2 && state.webReview && !state.designPassed) return state
      const prior=state.replies?.[topic]
      return {...state,replies:{...state.replies,[topic]:{first:prior?.first??value,last:value}}}
    }
    case 'next':
      return nextBlocker(state) ? state : { ...state, step: state.step + 1 }
    case 'publishWeb':
      return state.step === 1 && !nextBlocker(state) ? { ...state, step: 2, webReview: 'assigned' } : state
    case 'returnWeb':
      return state.step === 2 && state.webReview === 'assigned' ? { ...state, webReview: 'returned' } : state
    case 'releaseReport':
      return state.step === 2 && state.webReview === 'returned' ? { ...state, webReview: 'released' } : state
    case 'acceptReport':
      if (state.step !== 2 || state.webReview !== 'released' || state.designPassed ||
          state.replies?.report?.last !== reportLines.hold) return state
      return { ...state, webReview: 'accepted', designPassed: true }
    case 'pause':
      return { ...state, paused: !state.paused }
    case 'initial': {
      if (state.step !== 0 || state.initial || !action.value) return state
      const { fact, unknown, preference } = action.value
      if (!text(fact, 350) || !text(unknown, 350) || (preference !== 'query' && preference !== 'all')) return state
      return { ...state, initial: { fact: fact.trim(), unknown: unknown.trim(), preference } }
    }
    case 'scope':
      if (state.step !== 0 || !state.initial || (state.scope !== 'none' && state.scope !== 'denied')) return state
      if (action.value === 'full' && state.scope === 'none') return { ...state, scope: 'denied' }
      if (action.value !== 'limited') return state
      return { ...state, scope: state.scope === 'denied' ? 'narrowed' : 'limited' }
    case 'inspect': {
      const id = action.value
      if (state.step !== 0 || state.diagnosis || state.scope === 'none' || state.scope === 'denied') return state
      if (!Number.isInteger(id) || !layers[id] || state.inspected.at(-1) === id) return state
      // The last inspected layer also controls the highlighted 3D sign.
      return { ...state, inspected: [...state.inspected.filter((i) => i !== id), id] }
    }
    case 'diagnosis': {
      if (state.step !== 0 || state.inspected.length !== layers.length || state.diagnosis || !validDiagnosis(action.value))
        return state
      const { kind, reason } = action.value
      return { ...state, diagnosis: { kind, reason: reason.trim() } }
    }
    case 'reveal':
      return state.step === 0 && state.diagnosis && !state.revealed ? { ...state, revealed: true } : state
    case 'decision': {
      if (state.step !== 1 || state.decision || !action.value) return state
      const { plan, verified, reason, cost, minority } = action.value
      if ((plan !== 'query' && plan !== 'all') || typeof verified !== 'boolean') return state
      if (!text(reason, 400) || !text(cost, 300) || typeof minority !== 'string' || minority.length > 300) return state
      return { ...state, decision: { plan, verified, reason: reason.trim(), cost: cost.trim(), minority: minority.trim() } }
    }
    case 'design': {
      const value = action.value
      if (state.step !== 2 || state.webReview || state.designPassed || state.designLast === value ||
          typeof value !== 'string' || !Object.hasOwn(designs, value)) return state
      return { ...state, designFirst: state.designFirst || value, designLast: value, designPassed: value === 'both' }
    }
    case 'check':
      return state.step === 2 && !state.checked && (!state.webReview || state.designPassed)
        ? { ...state, checked: true } : state
    case 'issue':
    case 'relief': {
      if (state.step !== 2 || !state.checked || state.receipt || state.relief) return state
      if (action.type === 'relief') return getService(state).intake ? state : { ...state, relief: true }
      if (!getService(state).intake) return state
      return { ...state, receipt: { id: 'M04-01', time: events[state.step].time } }
    }
    case 'bulletin':
      return state.step === 2 && (state.receipt || state.relief) && !state.bulletin && text(action.value, 450)
        ? { ...state, bulletin: action.value.trim() } : state
    case 'revision':
      return state.step === 3 && !state.revision && text(action.value, 806) &&
        /^(保留|修订)原判断：\s*\S/.test(action.value)
        ? { ...state, revision: action.value.trim() } : state
    case 'replay':
      if (state.step !== 3) return state
      return {
        ...createLesson(), step: 1, initial: state.initial, scope: state.scope, inspected: state.inspected,
        diagnosis: state.diagnosis, revealed: state.revealed,
      }
    case 'reset':
      return createLesson()
    default:
      return state
  }
}

// Reapply saved work through the live gates. Never trust a saved release, receipt time or pass flag.
export function restoreLesson(raw: unknown): Lesson {
  if (!raw) return createLesson()
  try {
    const data: Lesson = typeof raw === 'string' ? JSON.parse(raw) : raw as Lesson
    if (!Number.isInteger(data.step) || data.step < 0 || data.step >= events.length) return createLesson()
    if (!Array.isArray(data.inspected) || data.inspected.length > layers.length) return createLesson()
    let state = createLesson()
    function restoreReply(topic: ReplyTopic) {
      const reply = data.replies?.[topic]
      if (!reply) return
      state = reduceLesson(state, { type: 'reply', topic, value: reply.first })
      state = reduceLesson(state, { type: 'reply', topic, value: reply.last })
    }
    if (data.initial) state = reduceLesson(state, { type: 'initial', value: data.initial })
    if (data.scope === 'denied' || data.scope === 'narrowed')
      state = reduceLesson(state, { type: 'scope', value: 'full' })
    if (data.scope === 'limited' || data.scope === 'narrowed')
      state = reduceLesson(state, { type: 'scope', value: 'limited' })
    for (const id of data.inspected) state = reduceLesson(state, { type: 'inspect', value: id })
    if (data.diagnosis) state = reduceLesson(state, { type: 'diagnosis', value: data.diagnosis })
    if (data.revealed === true) state = reduceLesson(state, { type: 'reveal' })
    for (let step = 1; step <= data.step; step++) {
      state = reduceLesson(state, { type: step === 2 && data.webReview ? 'publishWeb' : 'next' })
      if (state.step !== step) return createLesson()
      if (step === 2 && data.webReview) {
        if (data.webReview !== 'assigned') state = reduceLesson(state, { type: 'returnWeb' })
        if (data.webReview === 'released' || data.webReview === 'accepted') {
          state = reduceLesson(state, { type: 'releaseReport' })
          restoreReply('report')
          if (data.webReview === 'accepted') state = reduceLesson(state, { type: 'acceptReport' })
        }
      }
      for (const topic of Object.keys(replyTopics) as ReplyTopic[]) {
        if (topic !== 'report' && replyTopics[topic][0] === step) restoreReply(topic)
      }
      if (step === 1 && data.decision) state = reduceLesson(state, { type: 'decision', value: data.decision })
      if (step === 2) {
        if (data.designFirst) state = reduceLesson(state, { type: 'design', value: data.designFirst })
        if (state.designFirst && data.designLast) state = reduceLesson(state, { type: 'design', value: data.designLast })
        if (data.checked === true) state = reduceLesson(state, { type: 'check' })
        if (data.receipt) state = reduceLesson(state, { type: 'issue' })
        if (data.relief === true) state = reduceLesson(state, { type: 'relief' })
        if (data.bulletin) state = reduceLesson(state, { type: 'bulletin', value: data.bulletin })
      }
      if (step === 3 && data.revision) state = reduceLesson(state, { type: 'revision', value: data.revision })
    }
    return { ...state, paused: data.paused === true }
  } catch {
    return createLesson()
  }
}
