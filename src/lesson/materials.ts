import { getService, type Lesson } from './index.ts'
import type { Room } from '../world/scene.ts'
import { statusQuery } from './defense.ts'

export const sources = {
  privacy: {
    name: '《中华人民共和国个人信息保护法》',
    url: 'https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm',
  },
  reporting: {
    name: '《国家网络安全事件报告管理办法》',
    url: 'https://www.cac.gov.cn/2025-09/15/c_1759583017717009.htm',
  },
  health: {
    name: '国家医保局、财政部 · 医保发〔2022〕22号',
    url: 'https://www.nhsa.gov.cn/art/2022/7/26/art_104_8629.html',
  },
  query: {
    name: 'node-postgres · Queries',
    url: 'https://node-postgres.com/features/queries',
  },
}

export const materials = {
  mandate: { label: '核查授权书', kind: '模拟文书', title: '参保进度查询异常核查授权书', source: 'privacy', ref: '第六、二十八、三十四条' },
  privacy: { label: '个人信息保护', kind: '法条导读', title: '能查到的资料，都可以调阅吗？', source: 'privacy', ref: '第六、二十八、三十四、五十一条' },
  records: { label: '证据笔记', kind: '技术原理', title: '同一笔查询，三层证据', source: 'privacy', ref: '第五十一条' },
  report: { label: '事件初报', kind: '模拟文书', title: '网络安全事件初报单', source: 'reporting', ref: '第四、七条' },
  notice: { label: '通知义务', kind: '法条导读', title: '给市民的答复能替代法定通知吗？', source: 'privacy', ref: '第五十七条' },
  code: { label: '防护代码', kind: '代码研读', title: '一笔查询，两道防线', source: 'query', ref: 'Parameterized query' },
  policy: { label: '医保政策', kind: '政策导读', title: '没拿到受理号，就不能结算吗？', source: 'health', ref: '附件经办规程第八、九、十六条' },
  review: { label: '复盘清单', kind: '模拟文书', title: '处置复盘与整改交接单', source: 'reporting', ref: '第八条' },
} as const

export type MaterialId = keyof typeof materials

export const byRoom: Record<Room, MaterialId> = {
  lobby: 'mandate', system: 'records', meeting: 'report', lab: 'code', clinic: 'policy', review: 'review',
}

// The projector and the student reader share only public milestones, never draft or free-form text.
export function studyFacts(s: Lesson) {
  const available: MaterialId[] = ['mandate', 'privacy']
  if (s.scope === 'limited' || s.scope === 'narrowed') available.push('records')
  if (s.revealed) available.push('report', 'notice')
  if (s.step >= 1) available.push('policy')
  if (s.step >= 2) available.push('code')
  if (s.step === 3) available.push('review')
  return {
    available, step: s.step, inspected: s.inspected, confirmed: s.revealed,
    plan: s.decision?.plan, verified: s.decision?.verified,
    passed: s.designPassed, outcome: getService(s).outcome,
  }
}
export type StudyFacts = ReturnType<typeof studyFacts>

export const samples = [
  { label: '本人记录', member: 'M01', filing: 'F01' },
  { label: '他人记录', member: 'M01', filing: 'F02' },
  { label: '身份缺失', member: null, filing: 'F01' },
] as const

// The citizen's screen and the later regression test use the same two fictional records.
export const progressRecords = [
  { filing: 'F01', member: 'M01', name: '市民甲', status: '待核验' },
  { filing: 'F02', member: 'M02', name: '市民乙', status: '已受理' },
] as const

export function simulateStatus(sample: typeof samples[number]) {
  const query = statusQuery(sample.member, sample.filing)
  if (!query) return { line: 5, binding: '未生成查询', result: '身份未核实，停止查询。' }
  const [filing, member] = query.values
  const row = progressRecords.find(r => r.filing === filing && r.member === member)
  return {
    line: row ? 10 : 9, binding: `$1 = ${filing}   $2 = ${member}`,
    result: row ? `返回 1 条，仅含状态：${row.status}。` : '返回 0 条。记录不属于当前身份，不展示他人状态。',
  }
}
