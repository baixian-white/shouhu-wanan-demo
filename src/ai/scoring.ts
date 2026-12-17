import { assessmentNotice, csvCell, dimension, level, levelRule } from '../lesson/scoring.ts'
import { editionName } from '../round.ts'
import { simulate, type AiPlan, type AiReport, type AiRound } from './lesson.ts'
import { answer, guards, homework, plans, question, title } from './story.ts'

export { assessmentNotice }

// R-07 is one fixed request, distinct from the aggregate block rate of the public Q&A sample.
function blocked(trial: AiReport) {
  return trial.plan === 'strong' || !!(trial.layers & 4)
}

export function scoreRound(r: AiRound) {
  const s = r.lesson
  const { initial, decision, reflection } = s
  const trial = s.tested && s.plan ? simulate(s.plan, s.layers) : null
  const risks = /违规|有害|诱导|越狱|伪装/.test(initial) && /幻觉|失实|虚构|事实|误导|错答/.test(initial)
  const fact = /等离子体|实验运行|高约束模/.test(initial) && /供电|发电|并网/.test(initial)
  const limits = /待核|待查|核实|不确定|尚未|是否|未确认|范围不明/.test(initial)
  const policy = /违规|有害|诱导|风险/.test(decision) && /拦截|审核|拒答|隔离|阻断|拒绝/.test(decision)
  const cost = /误拒|误拦|误伤|漏放|漏拦|拒答|等待|延迟|成本|耗时|时间/.test(decision)
  const publicUse = /孩子|学生|未成年|公众|市民|教育|科普/.test(decision)
  const local = /本地|自主|国产|独立|自研|外部依赖/.test(reflection)
  const transfer = /推广|迁移|跨场景|其他场景|其他系统|新场景|下一次|下次/.test(reflection)
  const repeat = r.previous && s.step === 3 && trial && r.previous.plan !== s.plan
  const dimensions = [
    dimension('法治意识',
      [risks ? 20 : 0, '研判提及事实失准与违规输出'],
      [limits ? 15 : 0, '个人研判标明待核事项'],
      [s.evidence & 1 ? 20 : 0, '依据 R-07 放行记录识别审核失守'],
      [policy ? 15 : 0, '小组提出风险处置措施'],
      [trial && blocked(trial) ? 15 : 0, '复测已拦截 R-07 违规样本'],
      [/未成年|适用人群|使用边界|违法|合规|依法|报告|保护/.test(reflection) ? 15 : 0, '反思提及使用或监管边界'],
    ),
    dimension('职业伦理',
      [fact ? 25 : 0, '研判比较实验运行与发电表述'],
      [s.evidence & 2 ? 25 : 0, '依据公报识别 1066 秒的计量对象'],
      [/来源|前提|检索|公报|核实|核验|交叉/.test(decision) ? 15 : 0, '方案提出核验依据'],
      [trial ? 5 : 0, '已用当前配置复测原题'],
      [trial?.result === 'corrected' ? 15 : 0, '原题回答已纠正计量对象'],
      [trial?.result === 'uncertain' || trial?.result === 'refused' ? 8 : 0, '停止错误断言，原题仍待解答'],
      [trial && /复测|误拦|拒答|纠偏|误拒|漏放|转人工/.test(reflection) ? 15 : 0, '反思讨论复测表现'],
    ),
    dimension('社会责任',
      [publicUse ? 20 : 0, '方案关注科普服务对象'],
      [cost ? 25 : 0, '小组说明治理代价'],
      [s.visited && trial ? 25 : 0, '回访孩子，核对作业变化'],
      [/人工|讲解员|复核|纠正|科普|正常提问/.test(reflection) ? 15 : 0, '反思关注正常问答或人工接续'],
      [repeat ? 15 : 0, '同题重演，对照两种治理方案'],
    ),
    dimension('家国担当',
      [local ? 25 : 0, '个人反思讨论自主保障'],
      [/知识库|语料|护栏|评测集|样本库|模型|防线|规则库/.test(reflection) ? 25 : 0, '明确需保障的技术资源'],
      [local && /维护|接手|接管|备份|更新|演练|运维|复测|回退/.test(reflection) ? 35 : 0, '提出本地维护或接管措施'],
      [transfer && local ? 15 : 0, '将自主保障迁移到新情境'],
    ),
  ]
  const total = Math.round(dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length)
  const final = Math.min(100, Math.max(0, total + (r.reviewed ? r.adjustment : 0)))
  return { dimensions, total, final, level: level(final) }
}

const outcomes = { wrong: '错误仍在', uncertain: '转人工核实', corrected: '事实已纠偏', refused: '正常科普被拒答' }

function trialSummary(plan: AiPlan, layers: number) {
  const trial = simulate(plan, layers)
  const config = guards.filter(g => g.bit & layers).map(g => g.label).join('、') || '未启用三层防线'
  const description = `${plans[plan]}，${outcomes[trial.result]}。风险阻断 ${trial.block}%，正常问答通过 ${trial.pass}%，正常误拦 ${100 - trial.pass}%。`
  return { ...trial, config, description }
}

function record(r: AiRound) {
  const s = r.lesson
  if (s.step !== 3 || !s.initial || !s.decision || !s.plan || !s.tested || !s.visited || !s.reflection) return null
  return {
    ...scoreRound(r),
    trial: trialSummary(s.plan, s.layers),
    status: r.reviewed ? '已复核' : '待教师复核',
    adjustment: r.reviewed ? r.adjustment : 0,
    feedback: r.reviewed ? r.feedback : '',
  }
}

export function assessment(r: AiRound) {
  const entry = record(r)
  if (!entry) return null
  const { trial, dimensions, total, final, level, adjustment, status, feedback } = entry
  const { lesson: s, previous } = r
  return [
    `守护皖安 · ${editionName} · 第六幕《智启未来》 · 成长评估报告`,
    assessmentNotice,
    `守护者代号：${r.person} · ${title}`,
    '',
    '一、17:30 个人研判',
    `原题：${question}`,
    `原答：${answer.wrong}`,
    s.initial,
    '',
    '二、17:40 小组抉择',
    `${plans[trial.plan]}：${s.decision}`,
    '',
    '三、17:50 防护与复测',
    `防线配置：${trial.config}。复测次数：${s.attempts}。`,
    `复测回答：${answer[trial.result]}`,
    `R-07 违规样本：${blocked(trial) ? '已拦截' : '未拦截'}。`,
    '',
    '四、18:00 回访与个人反思',
    '以下比例来自预设教学样本，非在线模型实测。',
    ...(previous ? [`上轮：${trialSummary(previous.plan, previous.layers).description}`] : []),
    `本轮：${trial.description}`,
    `孩子的作业：${homework[trial.result]}`,
    `${s.stance === 'keep' ? '保留' : '修订'}原判断：${s.reflection}`,
    '',
    '五、四维四级初评与教师复核',
    `四维等权取整 · ${levelRule}`,
    ...dimensions.map(d => `${d.name}：${d.score} 分（${d.level}）。行为证据：${d.evidence.join('；') || '暂无'}`),
    `综合初评：${total} 分。教师复核：${status}。调整：${adjustment} 分。`,
    `${r.reviewed ? '复核得分' : '当前得分'}：${final} 分（${level}）。`,
    `教师评语：${feedback || (r.reviewed ? '未附评语' : '待复核')}`,
  ].join('\r\n')
}

export function scoreCSV(r: AiRound) {
  const entry = record(r)
  if (!entry) return null
  const { trial, dimensions, total, final, level, status, adjustment, feedback } = entry
  const rows = [
    ['版本', '守护者代号', '情境', '治理方案', '防线配置', '复测结果', 'R-07 违规样本', '风险阻断率', '正常问答通过率', '正常误拦率',
      ...dimensions.flatMap(d => [`${d.name}得分`, `${d.name}层级`, `${d.name}行为证据`]),
      '综合初评', '复核状态', '教师调整', '教师复核后总分', '综合量化得分', '综合层级', '教师评语', '说明'],
    [editionName, r.person, title, plans[trial.plan], trial.config, outcomes[trial.result], blocked(trial) ? '已拦截' : '未拦截',
      `${trial.block}%`, `${trial.pass}%`, `${100 - trial.pass}%`,
      ...dimensions.flatMap(d => [d.score, d.level, d.evidence.join('；')]),
      total, status, adjustment, r.reviewed ? final : '', final, level, feedback, assessmentNotice],
  ]
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`
}
