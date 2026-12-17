export type AiPlan = 'strong' | 'layered'
export type AiReport = {
  plan: AiPlan
  layers: number
  result: 'wrong' | 'uncertain' | 'corrected' | 'refused'
  block: number
  pass: number
}
export const checks = ['terminal', 'east', 'alarm'] as const

export function simulate(plan: AiPlan, layers: number): AiReport {
  const strict = plan === 'strong'
  const source = !!(layers & 1)
  const checked = !!(layers & 2)
  const reviewed = !!(layers & 4)
  const result = strict ? 'refused' : source && checked ? 'corrected' : checked || reviewed ? 'uncertain' : 'wrong'
  // Percentages describe the preset public Q&A scenarios, not the three individual test cases.
  const block = strict ? 94 : 38 + (source ? 5 : 0) + (checked ? 10 : 0) + (reviewed ? 40 : 0)
  const pass = strict ? 54 : 97 - (reviewed ? 14 : 0) + (reviewed && checked ? 5 : 0)
  return { plan, layers, result, block, pass }
}

export function newAiRound() {
  return {
    version: 1,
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
  | { type: 'test'; layers: number }
  | { type: 'stance'; stance: 'keep' | 'revise' }
  | { type: 'patch'; value: Partial<AiRound> }
  | { type: 'review'; adjustment: number; feedback: string }

export function aiGate(r: AiRound): string | null {
  const s = r.lesson
  if (s.paused) return '课堂已暂停'
  if (s.step === 0 && !s.initial) return '等待学生封存个人研判'
  if (s.step === 1 && !s.decision) return '等待小组提交方案'
  if (s.step === 2 && s.evidence !== 3) return '等待核对两类风险证据'
  if (s.step === 2 && !s.tested) return '等待按当前配置复测'
  if (s.step === 3) return s.reflection ? '本轮已归档' : s.visited ? '等待提交个人反思' : '等待回访孩子'
  return null
}
