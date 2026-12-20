import { reflectionPrompt } from './lesson/voices.ts'
import { createLesson, diagnoses, events, getService, nextBlocker, outcomeDetails, restoreLesson, verification } from './lesson/index.ts'
import type { Action, Decision, Diagnosis, Plan } from './lesson/index.ts'

export const plans = { query: verification.query.title, all: verification.all.title }
// Each plan has two distinct routes. The query group stays open for the other entrance.
export function repeatsRoute(previous: Previous | null, plan: Plan | '', verified?: boolean) {
  if (!previous || previous.plan!==plan || (plan==='query' && verified===undefined)) return false
  return previous.verified===(verified??false)
}
export function planLabel(plan: Plan, verified = false) {
  if (plan === 'all' && verified) return '03 号窗口 · 线上暂停，人工接急件'
  return `方案 ${plan === 'query' ? 'A' : 'B'} · ${plans[plan]}`
}
export const modes = {
  normal: '线上受理',
  limited: '独立受理',
  emergency: '应急受理',
  offline: '暂停受理',
}

type Previous = Pick<Decision, 'plan' | 'verified'> & { verdict: string; cost?: string }

export const editionName = '演示版'

export function newRound() {
  return {
    version: 3,
    lesson: createLesson(),
    accepted: false,
    person: 'WA-01',
    demo: true,
    initialDraft: { fact: '', unknown: '', preference: '' as Plan | '' },
    diagnosisDraft: { kind: '', reason: '' } as Diagnosis,
    teamDraft: { plan: '' as Plan | '', verified: false, reason: '', cost: '', minority: '' },
    bulletinDraft: '',
    stance: '' as '' | '保留' | '修订',
    reflection: '',
    reviewed: false,
    adjustment: 0,
    feedback: '',
    feedbackDraft: '',
    previous: null as Previous | null,
  }
}

export type Round = ReturnType<typeof newRound>
export type PanelProps = {
  phases: string[]
  reserveFound: boolean
  r: Round
  patch: (p: Partial<Round>) => void
  act: (a: Action) => void
  notify: (msg: string) => void
  advance: () => void
  student: () => void
  replay: () => void
  reset: () => void
  project: () => void
  archive: () => void
}

export function gate(r: Round) {
  if (r.lesson.paused) return '课堂已暂停'
  if (!r.accepted) return '等待学生接收委托'
  return nextBlocker(r.lesson)
}

export function verdict(r: Round) {
  const { outcome, intake } = getService(r.lesson)
  if (outcome === 'retained') return '已保留备案顺序'
  if (outcome === 'relief') return '转线下应急复核'
  if (outcome === 'review') return intake ? '待发放受理号' : '待登记线下应急复核'
  return '已提交、待核验'
}

// The timeline keeps the original reports. Live notices reflect only confirmed changes, never draft choices.
export function incidentBrief(r: Round) {
  const s = r.lesson
  const event = events[s.step]
  const service = getService(s)
  if (s.step === 0 && s.revealed) return {
    ...event, source: '网络安全监测中心', title: '已确认一次查询越权',
    body: '周明查询本人进度时，系统越权返回了陈建国的记录。其他查询是否受影响仍待核实。',
    note: '异常查询已暂停，下一步核实急诊备案能否继续受理。',
  }
  if (s.step === 1 && s.decision) return {
    ...event, source: '应急研判会议室', title: '处置方案已提交',
    body: `${planLabel(s.decision.plan, s.decision.verified)}。${service.intake ? `${modes[service.service]}通道已开启。` : '通道条件未满足，暂停发号。'}`,
  }
  if (s.step === 2 && s.webReview && !s.designPassed) return {
    ...event, source: '李工 · 技术验收室', title: '医保查询可以恢复了吗？',
    body: s.webReview === 'assigned' ? '学生正在复核校园活动报名记录。医保复测由李工另行完成。'
      : s.webReview === 'returned' ? '学生已回到现场。发放医保报告前，先问：校园练习能证明医保查询安全吗？'
      : '李工已提交医保复测记录。请学生对照报告与审批栏，写下交班结论。',
    note: '自助查询仍暂停。办理急件的通道由会商结果决定。',
  }
  if (s.step === 2 && s.checked) return {
    ...event, source: '医保窗口 · 受理簿', title: `陈建国 · ${verdict(r)}`,
    body: s.receipt || s.relief ? outcomeDetails[service.outcome].next
      : service.intake ? '受理簿中没有受理号。材料与通道已核实，可以发号。'
      : '受理通道未获确认。保留提交时间，登记线下应急复核。',
    note: s.designPassed ? '双防线验收通过，查询服务待上线审批。' : '查询服务仍暂停，两项防护须同时通过验收。',
  }
  if (s.step === 3) return {
    ...event, body: `陈建国的申请${verdict(r)}。${reflectionPrompt(s.decision?.verified ? s.decision.plan : 'hold', !!s.receipt)}`,
  }
  return event
}

const validPlan = (value: Plan) => value === 'query' || value === 'all'
const draft = (value: string, limit: number) => typeof value === 'string' && value.length <= limit

export function validAdjustment(value: number) {
  return Number.isInteger(value) && value >= -5 && value <= 5
}

export function restore(raw: string | null) {
  const empty = newRound()
  if (!raw) return empty
  try {
    const r: Round = JSON.parse(raw)
    if (r.version !== empty.version || !r.lesson || typeof r.accepted !== 'boolean' || r.demo !== true ||
        typeof r.person !== 'string' || !/^WA-(0[1-9]|[12][0-9]|30)$/.test(r.person)) return empty
    const { initialDraft: first, diagnosisDraft: diagnosis, teamDraft: team, previous } = r
    if (!draft(first.fact, 350) || !draft(first.unknown, 350) || (first.preference !== '' && !validPlan(first.preference)) ||
        typeof diagnosis.kind !== 'string' || (diagnosis.kind !== '' && !Object.hasOwn(diagnoses, diagnosis.kind)) ||
        !draft(diagnosis.reason, 500) || (team.plan !== '' && !validPlan(team.plan)) ||
        typeof team.verified !== 'boolean' || (!team.plan && team.verified) ||
        !draft(team.reason, 400) || !draft(team.cost, 300) || !draft(team.minority, 300) ||
        !draft(r.bulletinDraft, 450) || !draft(r.reflection, 800) || !['', '保留', '修订'].includes(r.stance)) return empty
    const lesson = restoreLesson(r.lesson)
    if (lesson.step !== r.lesson.step || lesson.revealed !== r.lesson.revealed || lesson.webReview !== r.lesson.webReview ||
        lesson.designPassed !== r.lesson.designPassed || lesson.relief !== r.lesson.relief ||
        lesson.receipt?.id !== r.lesson.receipt?.id || lesson.receipt?.time !== r.lesson.receipt?.time ||
        lesson.revision !== r.lesson.revision || (lesson.initial && !r.accepted)) return empty
    if (!validAdjustment(r.adjustment) || typeof r.reviewed !== 'boolean' ||
        !draft(r.feedback, 600) || !draft(r.feedbackDraft, 600) ||
        (r.reviewed ? !lesson.revision : r.adjustment !== 0 || r.feedback !== '')) return empty
    if (previous !== null && (
      lesson.step < 1 || !validPlan(previous.plan) || typeof previous.verified !== 'boolean' ||
      (previous.cost !== undefined && !draft(previous.cost, 300)) ||
      previous.verdict !== (previous.verified ? '已保留备案顺序' : '转线下应急复核') ||
      !team.plan || repeatsRoute(previous, team.plan, team.verified) || (lesson.decision && repeatsRoute(previous, lesson.decision.plan, lesson.decision.verified))
    )) return empty
    return { ...r, lesson }
  } catch {
    return empty
  }
}
