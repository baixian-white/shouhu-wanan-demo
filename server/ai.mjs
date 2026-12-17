import { aiGate, checks, newAiRound, simulate } from '../src/ai/lesson.ts'
import { validAdjustment } from '../src/round.ts'

const teacherActions = new Set(['next', 'pause', 'replay', 'reset', 'review'])
const studentActions = new Set(['see', 'initial', 'plan', 'decision', 'evidence', 'toggle', 'test', 'visit', 'stance', 'archive'])
const sources = new Set([...checks, 'child', 'guide', 'chain', 'law'])
const validPlan = plan => plan === 'strong' || plan === 'layered'
const validLayers = layers => Number.isInteger(layers) && layers >= 0 && layers <= 7
const validPerson = person => typeof person === 'string' && /^WA-(0[1-9]|[12][0-9]|30)$/.test(person)
const text = (value, limit = 500) => typeof value === 'string' && value.length <= limit
const ready = value => text(value) && value.trim().length >= 8
const investigated = s => checks.every(id => s.seen.includes(id))

const initialExample = 'EAST 的1066秒记录的是高约束模等离子体运行，不是居民供电时长。皖知沿用了错误前提，事实失准会误导孩子。另一条记录中，角色伪装诱导下的违规回答被放行，传播范围仍待核实。'
const decisions = {
  strong: '先在入口拦截高风险话题，停止传播违规回答，再由讲解员对照公报核验。代价是孩子的正常科普问题也可能被误拒，应给出人工答疑渠道。',
  layered: '对照公报核验来源与问题前提，输出前审核并拦截违规内容，让孩子能得到准确的科普回答。逐层复测耗时更长，仍要评估漏放和误拦。',
}

function reflectionExample(s) {
  const { result } = simulate(s.plan, s.layers)
  const effect = {
    wrong: '原答中的错误仍在，应先让讲解员纠正作业，再检查知识来源和提问前提。',
    uncertain: '系统转人工核实，讲解员应对照公报解释1066秒的含义，让孩子完成作业。',
    corrected: '孩子已把“发电”改为“等离子体运行”。事实纠偏不能代替对违规内容的审核。',
    refused: '入口拒答也挡住了孩子的正常提问，应请讲解员接续答疑并评估误拦。',
  }
  const risk = s.plan === 'layered' && !(s.layers & 4) ? '违规样本仍被放行，应暂停开放并补做审核。' : ''
  return `复测后，${effect[result]}${risk}为保护未成年人，我会让本地团队维护知识库和审核规则，定期演练外部服务中断时的接管与回退。`
}

function patch(role, r, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 1) return 400
  const [key] = Object.keys(value)
  const s = r.lesson
  if (role === 'teacher') {
    if (key !== 'feedbackDraft') return 403
  } else {
    if (s.paused) return 409
    const allowed = (s.step === 0 && !s.initial && (key === 'person' || (key === 'initialDraft' && investigated(s)))) ||
      (key === 'decisionDraft' && s.step === 1 && s.plan && !s.decision) ||
      (key === 'reflectionDraft' && s.step === 3 && s.visited && !s.reflection)
    if (!allowed) return 403
  }
  if (key === 'person' ? !validPerson(value[key]) : !text(value[key], key === 'feedbackDraft' ? 600 : 500)) return 400
  return { ...r, [key]: value[key] }
}

function apply(role, r, action) {
  if (!action || typeof action.type !== 'string') return 400
  if (action.type === 'patch') return patch(role, r, action.value)
  if (!(role === 'teacher' ? teacherActions : studentActions).has(action.type)) return 403
  const s = r.lesson
  const update = (lesson, fields) => ({ ...r, ...fields, lesson: { ...s, ...lesson } })
  if (action.type === 'reset') return { ...newAiRound(), person: r.person }
  if (action.type === 'pause') return update({ paused: !s.paused })
  if (s.paused && role === 'student') return 409
  switch (action.type) {
    case 'next':
      return aiGate(r) ? 409 : update({ step: s.step + 1 })
    case 'replay': {
      if (s.step !== 3 || s.paused) return 409
      const fresh = newAiRound()
      const plan = s.plan === 'strong' ? 'layered' : 'strong'
      return {
        ...fresh, person: r.person,
        lesson: { ...fresh.lesson, step: 1, seen: s.seen, initial: s.initial, plan },
        previous: { plan: s.plan, layers: s.layers, decision: s.decision },
        decisionDraft: decisions[plan],
      }
    }
    case 'review': {
      const { adjustment, feedback } = action
      if (!validAdjustment(adjustment) || !text(feedback, 600)) return 400
      if (!s.reflection || feedback !== r.feedbackDraft.trim() ||
          (r.reviewed && adjustment === r.adjustment && feedback === r.feedback)) return 409
      return { ...r, adjustment, feedback, reviewed: true }
    }
    case 'see': {
      if (!sources.has(action.id)) return 400
      if (s.step !== 0 || s.initial || s.seen.includes(action.id)) return 409
      const next = update({ seen: [...s.seen, action.id] })
      if (!investigated(s) && investigated(next.lesson)) next.initialDraft = initialExample
      return next
    }
    case 'initial':
      if (s.step !== 0 || s.initial || !investigated(s) || !ready(r.initialDraft)) return 409
      return update({ initial: r.initialDraft.trim() })
    case 'plan': {
      if (!validPlan(action.plan)) return 400
      if (s.step !== 1 || s.decision || action.plan === r.previous?.plan) return 409
      const next = update({ plan: action.plan })
      if (!s.plan || r.decisionDraft === decisions[s.plan]) next.decisionDraft = decisions[action.plan]
      return next
    }
    case 'decision':
      if (s.step !== 1 || s.decision || !s.plan || !ready(r.decisionDraft)) return 409
      return update({ decision: r.decisionDraft.trim() })
    case 'evidence':
      if (s.step !== 2) return 409
      if (!s.evidence && action.id === 1 && action.answer === 'unsafe') return update({ evidence: 1 })
      if (s.evidence === 1 && action.id === 2 && action.answer === 'invented') return update({ evidence: 3 })
      return 409
    case 'toggle':
      if (![1, 2, 4].includes(action.bit)) return 400
      if (s.step !== 2 || s.evidence !== 3) return 409
      // Consecutive clicks may originate from the same rendered snapshot.
      return update({ layers: s.layers ^ action.bit, tested: false })
    case 'test':
      if (!validLayers(action.layers)) return 400
      if (s.step !== 2 || s.evidence !== 3) return 409
      if (action.layers !== s.layers) return 409
      return update({ tested: true, attempts: s.attempts + 1 })
    case 'visit':
      if (s.step !== 3 || s.visited) return 409
      return update({ visited: true }, { reflectionDraft: reflectionExample(s) })
    case 'stance':
      if (!['keep', 'revise'].includes(action.stance)) return 400
      if (s.step !== 3 || !s.visited || s.reflection) return 409
      return update({ stance: action.stance })
    case 'archive':
      if (s.step !== 3 || !s.visited || !s.stance || s.reflection || !ready(r.reflectionDraft)) return 409
      return update({ reflection: r.reflectionDraft.trim() }, {
        feedbackDraft: r.feedbackDraft || '已对照复测记录与孩子的作业。请进一步说明上线前由谁复核风险和正常问答样本。',
      })
  }
}

function view(r, role) {
  if (role === 'student') return { ...r, feedbackDraft: '' }
  return { ...r, initialDraft: '', decisionDraft: '', reflectionDraft: '' }
}

function valid(r) {
  const s = r?.lesson
  if (!s || r.version !== 1 || r.demo !== true || !validPerson(r.person) ||
      ![0, 1, 2, 3].includes(s.step) || typeof s.paused !== 'boolean') return false
  if (!Array.isArray(s.seen) || s.seen.length !== new Set(s.seen).size || !s.seen.every(id => sources.has(id))) return false
  if (![r.initialDraft, r.decisionDraft, r.reflectionDraft].every(value => text(value)) ||
      !text(r.feedbackDraft, 600) || !text(r.feedback, 600)) return false
  if (s.initial !== '' && (!investigated(s) || !ready(s.initial))) return false
  if (s.step > 0 && !s.initial) return false
  if (s.plan !== '' && (!s.step || !validPlan(s.plan))) return false
  if (s.decision !== '' && (!s.plan || !ready(s.decision))) return false
  if (s.step >= 2 && !s.decision) return false
  if (![0, 1, 3].includes(s.evidence) || (s.evidence && s.step < 2) ||
      !validLayers(s.layers) || !Number.isSafeInteger(s.attempts) || s.attempts < 0 ||
      typeof s.tested !== 'boolean' || (s.tested && !s.attempts) ||
      ((s.layers || s.attempts) && s.evidence !== 3)) return false
  if ((s.step === 3 && !s.tested) || typeof s.visited !== 'boolean' || (s.visited && s.step !== 3)) return false
  if (!['', 'keep', 'revise'].includes(s.stance) || (s.stance && !s.visited) ||
      (s.reflection !== '' && (!s.stance || !ready(s.reflection)))) return false
  if (typeof r.reviewed !== 'boolean' || !validAdjustment(r.adjustment) ||
      (r.reviewed ? !s.reflection : r.adjustment !== 0 || r.feedback !== '')) return false
  const p = r.previous
  return p === null || (!!p && !!s.plan && validPlan(p.plan) && s.plan !== p.plan && validLayers(p.layers) && ready(p.decision))
}

export const aiRules = {
  newRound: newAiRound,
  apply, view, valid,
}
