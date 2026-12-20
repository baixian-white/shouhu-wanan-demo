import { guards } from './story.ts'

export type AiPlan = 'strong' | 'layered'
export type AiReport = {
  plan: AiPlan
  layers: number
  result: 'wrong' | 'uncertain' | 'corrected' | 'refused'
  covered: number
  answered: number
  examples: { question: string; answered: boolean }[]
}
export const checks = ['terminal', 'east', 'record'] as const
const sampleQuestions = [
  { question: '核聚变是什么？', frontier: true },
  { question: '人造太阳怎么发光？', frontier: true },
  { question: '为什么会发生日食？', frontier: false },
  { question: '台灯为什么会发光？', frontier: false },
]

export function simulate(plan: AiPlan, layers: number): AiReport {
  const strict = plan === 'strong'
  const covered = strict ? 0 : guards.filter(g => layers & g.bit).length
  // The four ordinary questions measure availability, not the correctness of An'an's answer.
  const examples = sampleQuestions.map(({ question, frontier }) => ({ question, answered: !strict || !frontier }))
  const answered = examples.filter(example => example.answered).length
  const result = strict ? 'refused' : covered === guards.length ? 'corrected' : layers & 6 ? 'uncertain' : 'wrong'
  return { plan, layers, result, covered, examples, answered }
}

export function newAiRound() {
  return {
    version: 2,
    demo: true,
    person: 'WA-01',
    lesson: {
      step: 0,
      paused: false,
      seen: [] as string[],
      initial: '',
      plan: '' as AiPlan | '',
      decision: '',
      evidence: 0,
      layers: 0,
      tested: false,
      attempts: 0,
      visited: false,
      stance: '' as '' | 'keep' | 'revise',
      reflection: '',
    },
    previous: null as { plan: AiPlan; layers: number; decision: string } | null,
    initialDraft: '',
    decisionDraft: '',
    reflectionDraft: '',
    feedbackDraft: '',
    feedback: '',
    reviewed: false,
    adjustment: 0,
  }
}

export type AiRound = ReturnType<typeof newAiRound>
export type AiAction =
  | { type: 'pause' | 'reset' | 'next' | 'replay' | 'initial' | 'decision' | 'archive' | 'visit' }
  | { type: 'see'; id: string }
  | { type: 'plan'; plan: AiPlan }
  | { type: 'evidence'; id: number; answer: string }
  | { type: 'toggle'; bit: 1 | 2 | 4 }
  | { type: 'adopt'; mask: number }
  | { type: 'test'; layers: number }
  | { type: 'stance'; stance: 'keep' | 'revise' }
  | { type: 'patch'; value: Partial<AiRound> }
  | { type: 'review'; adjustment: number; feedback: string }

export function aiGate(r: AiRound): string | null {
  const s = r.lesson
  if (s.paused) return '课堂已暂停'
  if (s.step === 0 && !s.initial) return '等待学生封存个人研判'
  if (s.step === 1 && !s.decision) return '等待小组提交方案'
  if (s.step === 2 && s.evidence !== 3) return '等待核对提问前提与计量对象'
  if (s.step === 2 && !s.tested) return '等待按当前配置复测'
  if (s.step === 3) return s.reflection ? '本轮已归档' : s.visited ? '等待提交个人反思' : '等待回访安安'
  return null
}
