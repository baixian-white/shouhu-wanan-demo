import { assessmentNotice, csvCell, dimension, level, levelRule } from '../lesson/scoring.ts'
import { editionName } from '../round.ts'
import { outcome, resultOf, type CourseRound } from './rules.ts'
import { stories } from './stories.ts'

export function scoreRound(r: CourseRound) {
  const s = r.lesson
  const story = stories[r.id]
  const {initial, decision, reflection} = s
  const keywords = story.keywords.filter(word => reflection.includes(word))
  const safe = !!decision && s.plan === story.goodPlan
  const verified = resultOf(r) === 'good'
  const dimensions = [
    dimension('法治意识',
      [initial && s.seen === 7 ? 25 : 0, '核对三份证据后封存初判'],
      [/待核|待查|是否|核对|核实|确认|尚未|不能|未见|不等于/.test(initial) ? 25 : 0, '初判区分事实与待核边界'],
      [safe ? 30 : 0, `提交符合本案边界的方案 ${story.goodPlan}`],
      [verified ? 20 : 0, '核验方案执行条件']),
    dimension('职业伦理',
      [decision ? 10 : 0, '留存团队决策依据'],
      ...story.actions.map((action, i): [number,string] =>
        [safe && s.tested && (s.mask & (1 << i)) ? 20 : 0, `验证：${action.label}`]),
      [safe && s.firstMask === 7 ? 15 : 0, '首次验证覆盖三项措施'],
      [verified ? 15 : 0, '处置与验证结果一致']),
    dimension('社会责任',
      [/等|代价|时间|延|误|风险|损|停|顾|慢|成本|安排|接续|人工|耗|压力/.test(decision) ? 20 : 0, '团队说明处置代价或接续安排'],
      [s.visited ? 30 : 0, `回访${story.voices[0].name}`],
      [verified ? 25 : 0, '核验服务保障措施'],
      [reflection && s.stance ? 10 : 0, '结合回访反思原判断'],
      [r.previous && s.step === 3 ? 15 : 0, '同案双轨对照']),
    dimension('家国担当',
      [Math.min(2, keywords.length) * 20, `反思提及${keywords.slice(0, 2).join('、')}`],
      [/本地|自主|国产|自研|接管|接手/.test(reflection) ? 25 : 0, '明确自主保障责任'],
      [/维护|复核|演练|交接|定期|更新|长期|巡检|复检/.test(reflection) ? 20 : 0, '提出长效机制'],
      [/下一次|下次|迁移|同样|推广|其他|换成|跨部门|别的/.test(reflection) ? 15 : 0, '考虑跨情境迁移']),
  ]
  const total = Math.round(dimensions.reduce((sum, d) => sum + d.score, 0) / 4)
  const final = Math.max(0, Math.min(100, total + (r.reviewed ? r.adjustment : 0)))
  return {total, dimensions, final, level:level(final)}
}

export function report(r: CourseRound, csv: boolean) {
  const {lesson:s, previous} = r
  const result = resultOf(r)
  if (!s.reflection || !s.plan || !result) return null
  const story = stories[r.id]
  const scores = scoreRound(r)
  const review = r.reviewed ? '已复核' : '待教师复核'
  const plan = `${s.plan} · ${story.plans[s.plan].label}`
  const status = story.outcomes[result].status
  const selected = story.actions.filter((_, i) => s.mask & (1 << i)).map(a => a.label).join('、') || '未启用'
  const config = s.plan === story.goodPlan ? selected : `仅作对照：${selected}`
  const feedback = r.reviewed ? r.feedback : ''
  if (csv) {
    const rows = [
      ['版本','案号','情境','守护者代号','小组方案','措施','结局',
        ...scores.dimensions.flatMap(d => [`${d.name}得分`,`${d.name}层级`,`${d.name}行为证据`]),
        '综合初评','复核状态','教师调整','教师复核后总分','综合量化得分','综合层级','教师评语','说明'],
      [editionName,r.id,story.title,r.person,plan,config,status,
        ...scores.dimensions.flatMap(d => [d.score,d.level,d.evidence.join('；')]),
        scores.total,review,r.adjustment,r.reviewed ? scores.final : '',scores.final,scores.level,feedback,assessmentNotice],
    ]
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')
  }
  return [
    `守护皖安 · ${editionName} · 案${r.id}《${story.title}》`, assessmentNotice, `守护者代号：${r.person}`,
    `${story.times[0]} 个人初判：${s.initial}`, `${story.times[1]} 小组抉择：${plan}。${s.decision}`,
    `${story.times[2]} 验证：${config}，共 ${s.attempts} 次。`,
    ...(previous ? [`上轮：${previous.plan} · ${story.outcomes[outcome(r.id,previous.plan,previous.mask)].status}`] : []),
    `${story.times[3]} 回访：${status}。${story.outcomes[result].reply}`,
    `${s.stance === 'keep' ? '保留' : '修订'}原判断：${s.reflection}`, `四维等权取整 · ${levelRule}`,
    ...scores.dimensions.map(d => `${d.name}：${d.score} 分（${d.level}） ${d.evidence.join('；')}`),
    `综合初评：${scores.total} 分。教师复核：${review}。调整：${r.adjustment} 分。`,
    `当前得分：${scores.final} 分（${scores.level}）。教师评语：${feedback || '暂未填写'}`,
  ].join('\r\n')
}
