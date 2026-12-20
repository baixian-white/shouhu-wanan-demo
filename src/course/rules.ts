import { validAdjustment } from '../round.ts'
import { stories, type CourseId } from './stories.ts'

export const phases = ['溯源', '抉择', '践行', '反思']
export const courseIds = Object.values(stories).map(story => story.id)
export type Plan = 'A' | 'B'
export const plans: Plan[] = ['A', 'B']
export type Track = { plan: Plan; mask: number; decision: string }
export type CourseRound = ReturnType<typeof fresh>
export type CourseAction =
  | { type: 'next' | 'pause' | 'replay' | 'reset' | 'initial' | 'decision' | 'visit' | 'archive' }
  | { type: 'see' | 'toggle'; bit: number }
  | { type: 'test' | 'adopt'; mask: number }
  | { type: 'plan'; plan: Plan }
  | { type: 'stance'; stance: 'keep' | 'revise' }
  | { type: 'patch'; value: Partial<CourseRound> }
  | { type: 'review'; adjustment: number; feedback: string }

function fresh(id: CourseId) {
  return {
    version: 1, demo: true, id, person: 'WA-01',
    lesson: {
      step: 0, paused: false, seen: 0, initial: '', plan: '' as '' | Plan, decision: '',
      mask: 0, tested: false, attempts: 0, firstMask: null as number | null, visited: false,
      stance: '' as '' | 'keep' | 'revise', reflection: '',
    },
    initialDraft: '', decisionDraft: '', reflectionDraft: '', feedbackDraft: '',
    previous: null as Track | null, reviewed: false, adjustment: 0, feedback: '',
  }
}

export function outcome(id: CourseId, plan: Plan, mask: number) {
  if (plan !== stories[id].goodPlan || (id === 1 && !(mask & 2))) return 'bad'
  return mask === 7 ? 'good' : 'partial'
}

export function resultOf({ id, lesson: s }: CourseRound) {
  return s.tested && s.plan ? outcome(id, s.plan, s.mask) : ''
}

export function blocker({ lesson: s }: CourseRound) {
  if (s.paused) return '课堂已暂停'
  if (s.step === 0 && !s.initial) return s.seen === 7 ? '等待封存个人初判' : '等待核对三份现场证据'
  if (s.step === 1 && !s.decision) return '等待小组提交方案'
  if (s.step === 2 && !s.tested) return '等待验证当前方案'
  if (s.step === 3) return s.reflection ? '个人反思已归档' : s.visited ? '等待提交个人反思' : '等待回访现场'
  return null
}

const text = (v: unknown): v is string => typeof v === 'string' && v.length <= 600
const ready = (v: unknown) => text(v) && v.trim().length >= 8
const mask = (v: number) => Number.isInteger(v) && v >= 0 && v <= 7
const person = (v: unknown) => text(v) && /^WA-(0[1-9]|[12][0-9]|30)$/.test(v)
type Role = 'student' | 'teacher'

export function courseRules(id: CourseId) {
  const story = stories[id]
  function valid(r: CourseRound) {
    const s = r?.lesson
    if (!s || r.id !== id || r.demo !== true || r.version !== 1 || !person(r.person) ||
      ![0,1,2,3].includes(s.step) || !mask(s.seen) || !mask(s.mask) ||
      ![r.reviewed,s.tested,s.visited,s.paused].every(b => typeof b === 'boolean') ||
      ![r.initialDraft,r.decisionDraft,r.reflectionDraft,r.feedbackDraft,r.feedback,s.initial,s.decision,s.reflection].every(text)) return false
    if ((s.initial && (!ready(s.initial) || s.seen !== 7)) || (s.step > 0 && !s.initial)) return false
    if (!['','A','B'].includes(s.plan) || (s.plan && !s.step) ||
      (s.decision && (!s.plan || !ready(s.decision))) || (s.step > 1 && !s.decision)) return false
    if (!Number.isSafeInteger(s.attempts) || s.attempts < 0 || (s.tested && !s.attempts) ||
      (s.attempts ? s.firstMask === null || !mask(s.firstMask) : s.firstMask !== null) ||
      ((s.attempts || s.mask) && s.step < 2) || (s.step === 3 && !s.tested)) return false
    if ((s.visited && s.step !== 3) || !['','keep','revise'].includes(s.stance) ||
      (s.stance && !s.visited) || (s.reflection && (!s.stance || !ready(s.reflection)))) return false
    if (!validAdjustment(r.adjustment) || (r.reviewed ? !s.reflection : r.adjustment !== 0 || r.feedback)) return false
    const p = r.previous
    return p === null || (!!p && !!s.plan && plans.includes(p.plan) && p.plan !== s.plan && mask(p.mask) && ready(p.decision))
  }
  function apply(role: Role, r: CourseRound, a: CourseAction): CourseRound | number {
    if (!a || typeof a.type !== 'string' || r.id !== id) return 400
    const s = r.lesson
    const update = (changes: Partial<typeof s>, extra?: Partial<CourseRound>) =>
      ({ ...r, ...extra, lesson: { ...s, ...changes } })
    const teacher = role === 'teacher'
    if (!teacher && s.paused) return 409
    if (a.type === 'patch') {
      if (!a.value || typeof a.value !== 'object' || Object.keys(a.value).length !== 1) return 400
      const [key] = Object.keys(a.value)
      const value = a.value[key as keyof CourseRound]
      const allowed = teacher ? key === 'feedbackDraft' :
        (!s.step && !s.initial && (key === 'person' || (key === 'initialDraft' && s.seen === 7))) ||
        (s.step === 1 && s.plan && !s.decision && key === 'decisionDraft') ||
        (s.visited && !s.reflection && key === 'reflectionDraft')
      if (!allowed) return 403
      if (key === 'person' ? !person(value) : !text(value)) return 400
      return { ...r, [key]: value }
    }
    if (teacher !== ['pause','reset','replay','next','review'].includes(a.type)) return 403
    switch (a.type) {
      case 'reset': return fresh(id)
      case 'pause': return update({paused: !s.paused})
      case 'next': return blocker(r) ? 409 : update({step: s.step + 1})
      case 'review':
        if (!validAdjustment(a.adjustment) || !text(a.feedback)) return 400
        if (!s.reflection || s.paused) return 409
        return { ...r, reviewed: true, adjustment: a.adjustment, feedback: a.feedback.trim() }
      case 'replay': {
        if (s.step !== 3 || s.paused || !s.plan) return 409
        const plan = s.plan === 'A' ? 'B' : 'A'
        const next = fresh(id)
        return { ...next, person: r.person, previous: {plan:s.plan, decision:s.decision, mask:s.mask},
          lesson: {...next.lesson, seen:s.seen, initial:s.initial, step:1, plan}, decisionDraft:story.plans[plan].draft }
      }
      case 'see': {
        if (s.step || s.initial || ![1,2,4].includes(a.bit)) return 409
        const seen = s.seen | a.bit
        return update({seen}, seen === 7 && s.seen !== 7 ? {initialDraft:story.initial} : {})
      }
      case 'initial':
        if (s.step || s.initial || s.seen !== 7 || !ready(r.initialDraft)) return 409
        return update({initial:r.initialDraft.trim()})
      case 'plan':
        if (s.step !== 1 || s.decision || !plans.includes(a.plan) || a.plan === r.previous?.plan) return 409
        return a.plan === s.plan ? r : update({plan:a.plan}, {decisionDraft:story.plans[a.plan].draft})
      case 'decision':
        if (s.step !== 1 || !s.plan || s.decision || !ready(r.decisionDraft)) return 409
        return update({decision:r.decisionDraft.trim()})
      case 'toggle':
        if (s.step !== 2 || ![1,2,4].includes(a.bit)) return 409
        return update({mask:s.mask ^ a.bit, tested:false})
      case 'adopt':
        if (!mask(a.mask)) return 400
        if (s.step !== 2) return 409
        return update({mask:a.mask, tested:false})
      case 'test':
        if (s.step !== 2 || a.mask !== s.mask || s.tested) return 409
        return update({tested:true, attempts:s.attempts + 1, firstMask:s.firstMask ?? s.mask})
      case 'visit': {
        const result = resultOf(r)
        if (!result || s.step !== 3 || s.visited) return 409
        return update({visited:true}, {reflectionDraft:`本轮结果：${story.outcomes[result].status}。${story.reflection}`})
      }
      case 'stance':
        if (!s.visited || s.reflection || !['keep','revise'].includes(a.stance)) return 409
        return update({stance:a.stance})
      case 'archive':
        if (!s.visited || !s.stance || s.reflection || !ready(r.reflectionDraft)) return 409
        return update({reflection:r.reflectionDraft.trim()}, {feedbackDraft:r.feedbackDraft || `请结合“${story.actions[0].label}”的记录，说明下一次由谁复核。`})
      default: return 400
    }
  }
  function view(r: CourseRound, role: Role) {
    return role === 'teacher' ? {...r, initialDraft:'', decisionDraft:'', reflectionDraft:''} : {...r,feedbackDraft:''}
  }
  return {newRound: () => fresh(id), valid, apply, view}
}
