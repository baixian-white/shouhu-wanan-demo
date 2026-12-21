import { layers, priorityConfirmed, reduceLesson } from '../src/lesson/index.ts'
import { gate, newRound, repeatsRoute, validAdjustment, verdict } from '../src/round.ts'
import { fillExample, prefill } from './demo.mjs'

const teacherActions = new Set(['next', 'reveal', 'pause', 'reset', 'replay', 'review'])
const studentActions = new Set([
  'hall',
  'listened',
  'reply',
  'initial',
  'scope',
  'inspect',
  'diagnosis',
  'decision',
  'check',
  'issue',
  'relief',
  'bulletin',
  'design',
  'revision',
])

function allowedFields(role, r) {
  if (role === 'teacher') return ['feedbackDraft']
  const s = r.lesson
  if (s.paused) return []
  if (!r.accepted) return ['person', 'accepted']
  if (s.step === 0 && !s.initial) return ['person', 'initialDraft']
  if (s.step === 0 && s.inspected.length === layers.length && !s.diagnosis) return ['diagnosisDraft']
  if (s.step === 1 && !s.decision) return ['teamDraft']
  if (s.step === 2 && (s.receipt || s.relief) && !s.bulletin) return ['bulletinDraft']
  if (s.step === 3 && !s.revision) return ['stance', 'reflection']
  return []
}

function needsPriorityCheck(r, choice) {
  return choice?.plan==='all' && choice.verified && !priorityConfirmed(r.lesson)
    && !(r.teamDraft.plan==='all' && r.teamDraft.verified)
}

function patchRound(role, r, patch) {
  if (!patch || typeof patch !== 'object' || Object.keys(patch).length !== 1) return 400
  const [key] = Object.keys(patch)
  if (!allowedFields(role, r).includes(key)) return 403
  const value = patch[key]
  if (key === 'accepted' && value !== true) return 400
  if (key === 'teamDraft' && (needsPriorityCheck(r,value) || repeatsRoute(r.previous, value?.plan, value?.verified))) return 409
  const next = { ...r, [key]: value }
  if (typeof value !== typeof r[key] || value === null || Array.isArray(value)) return 400
  if (typeof value === 'object') {
    if (
      Object.keys(value).length !== Object.keys(r[key]).length ||
      Object.keys(r[key]).some((field) => typeof value[field] !== typeof r[key][field])
    )
      return 400
  }
  return next
}

function apply(role, r, action) {
  if (!action || typeof action.type !== 'string') return 400
  if (action.type === 'patch') return patchRound(role, r, action.value)
  if (action.type === 'example') {
    const { field } = action
    if (role !== 'student' || !allowedFields(role, r).includes(field) ||
        !['initialDraft', 'diagnosisDraft', 'teamDraft', 'bulletinDraft', 'reflection'].includes(field)) return 403
    const next = { ...r }
    fillExample(next, field)
    return next
  }
  if (!(role === 'teacher' ? teacherActions : studentActions).has(action.type)) return 403
  const s = r.lesson
  const beforeAcceptance=action.type==='hall'||(action.type==='listened'&&action.value==='arrival')
  if (role === 'student' && ((!r.accepted && !beforeAcceptance) || s.paused)) return 409
  if (action.type === 'reset') return { ...newRound(), person: r.person }
  if (action.type === 'next' && gate(r)) return 409
  if (action.type === 'review') {
    const { adjustment, feedback } = action
    if (!validAdjustment(adjustment) || typeof feedback !== 'string') return 400
    if (!s.revision || feedback !== r.feedbackDraft.trim() ||
        (r.reviewed && r.adjustment === adjustment && r.feedback === feedback)) return 409
    return { ...r, adjustment, feedback, reviewed: true }
  }
  if (action.type === 'decision' && (needsPriorityCheck(r,action.value) || repeatsRoute(r.previous, action.value?.plan, action.value?.verified))) return 409
  const lesson = reduceLesson(s, action)
  if (lesson === s) return 409
  if (action.type === 'replay') {
    const { plan, verified } = s.decision
    const next = newRound()
    next.teamDraft.plan = plan === 'query' ? 'all' : 'query'
    return {
      ...next,
      lesson,
      accepted: true,
      person: r.person,
      previous: { plan, verified, verdict: verdict(r), cost: s.decision.cost },
    }
  }
  return { ...r, lesson }
}

// Keep each role's unsubmitted drafts out of the other view.
function view(r, role) {
  if (role === 'student') return { ...r, feedbackDraft: '' }
  return {
    ...newRound(),
    demo: r.demo,
    lesson: r.lesson,
    accepted: r.accepted,
    person: r.person,
    reviewed: r.reviewed,
    adjustment: r.adjustment,
    feedback: r.feedback,
    feedbackDraft: r.feedbackDraft,
    previous: r.previous,
  }
}

export const civicRules = { newRound, apply, view, prefill }
