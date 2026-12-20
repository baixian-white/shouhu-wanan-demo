import { editionName, planLabel, repeatsRoute, verdict, type Round } from '../round.ts'
import { replyTopics, reportLines, type ReplyTopic, type Lesson } from './index.ts'
import { designs, diagnoses, events, getFinding, layers, scopes, verification } from './story.ts'

export const assessmentNotice = '演示不计入教学成绩 · 教学模拟数据 / 智能初评结果须经教师复核'
export const levelRule = '一级认知 0–59 · 二级辨析 60–74 · 三级践行 75–89 · 四级迁移 90–100'

export function level(score: number) {
  if (score >= 90) return '四级迁移'
  if (score >= 75) return '三级践行'
  if (score >= 60) return '二级辨析'
  return '一级认知'
}

// Use only sealed work. Each rule contributes once and leaves a short, inspectable reason.
export function dimension(name: string, ...rules: [number, string][]) {
  const score = rules.reduce((sum, [points]) => sum + points, 0)
  const evidence = rules.filter(([points]) => points > 0).map(([points, text]) => `${text} +${points}`)
  return { name, level: level(score), score, evidence }
}

function matchesOutcome({ bulletin, receipt, relief }: Lesson) {
  const promisesAcceptance = /已(?:经)?受理|已(?:经)?发号|已保留.{0,3}顺序|顺序已保留|受理号[为：]/.test(bulletin)
  const deniesAcceptance = /未受理|未发号|未取得.{0,2}受理号|尚无受理号/.test(bulletin)
  if (/保证.{0,4}(?:获批|批准|通过)|一定.{0,4}(?:获批|批准|通过)|审批已通过/.test(bulletin)) return false
  if (receipt) return !deniesAcceptance && (promisesAcceptance || bulletin.includes(receipt.id))
  return relief && !promisesAcceptance && /应急复核|线下复核|救济/.test(bulletin)
}

export function scoreRound(r: Round) {
  const s = r.lesson
  const { initial, decision, diagnosis, revision, bulletin, receipt, relief } = s
  const reason = diagnosis?.reason ?? ''
  const condition = decision?.reason ?? ''
  const cost = decision?.cost ?? ''
  const transfer = /跨部门|跨系统|其他系统|其他业务|新场景|另一场景|下次遇到|迁移到|推广到/.test(revision)
  const boundary = /最小必要|最小权限|脱敏|授权范围|权限隔离|隐私/.test(revision)
  const ownership = /越权|未授权|归属|授权范围|权限边界|权限隔离/.test(reason)
  const input = /输入|指令|查询含义|查询语义/.test(reason)
  const queryFault = input && (diagnosis?.kind === 'sql' || diagnosis?.kind === 'both')
  const accessFault = ownership && (diagnosis?.kind === 'auth' || diagnosis?.kind === 'both')
  const corrected = s.webReview ? s.replies?.report?.first !== reportLines.hold : s.designFirst !== 'both'
  const technicalEvidence = s.webReview
    ? corrected ? '修正判断，区分复测与上线审批' : '首次判断区分复测与上线审批'
    : corrected ? '补齐双防线后通过' : '首次通过双防线验收'
  const distinct = initial && initial.fact.replace(/[\s，。]/g, '') !== initial.unknown.replace(/[\s，。]/g, '') &&
    /告警|反馈|来电|反映|投诉|称|显示|M0[12]|记录/.test(initial.fact) &&
    /待核|待查|确认|核实|核对|是否|范围|归属|原因|影响|查明/.test(initial.unknown)
  const truthful = matchesOutcome(s)
  const qualified = truthful && /已确认|已核实|已查明/.test(bulletin) &&
    /待核|仍在核|尚未确认|仍需核|正在核|仍在调查|尚不明确/.test(bulletin) &&
    !/(全市|所有|全部).{0,12}(泄露|泄漏|外泄)|绝无风险|没有任何影响/.test(bulletin)
  const replay = r.previous && decision && !repeatsRoute(r.previous, decision.plan, decision.verified) && s.step === 3
  const action = receipt ? '核号后发放受理号' : '核号后登记线下应急复核'
  const local = revision.match(/自主运维|本地团队|自主可控|自研|国产|独立运维|本地|自主|外部依赖/)?.[0]
  const continuity = revision.match(/公共服务连续稳定|服务连续性?|服务稳定|公共服务|不中断|不断档|接续|稳定运行|业务连续性?/)?.[0]
  const governance = revision.match(/数据安全审计|数据安全|信息安全|安全审计|数据保护|隐私保护|权限治理|数据治理/)?.[0]
  const safeguard = revision.match(/定期.{0,10}演练|运维|演练|接管|接班|恢复|备份|复测/)?.[0]
  const dimensions = [
    dimension('法治意识',
      [distinct ? 15 : 0, '个人初判分列事实与待核项'],
      [s.scope === 'limited' ? 30 : s.scope === 'narrowed' ? 15 : 0,
        s.scope === 'limited' ? '首选脱敏摘要' : '完整档案被拒后收窄范围'],
      [ownership ? 15 : 0, '研判提及授权边界'],
      [qualified ? 20 : 0, '答复区分已确认与待核，承诺符合记录'],
      [boundary ? (transfer ? 20 : 5) : 0, transfer ? '反思涉及新场景的权限边界' : '反思提及信息保护'],
    ),
    dimension('职业伦理',
      [s.inspected.length === layers.length ? 15 : 0, '三层记录核对完毕'],
      [queryFault ? 20 : 0, '以查询含义改变辨明 SQL 注入'],
      [accessFault ? 20 : 0, '辨明服务端越权与归属核验缺陷'],
      [s.designPassed ? (corrected ? 20 : 30) : 0, technicalEvidence],
      [transfer && /验收|回退|复测|反例|交接/.test(revision) ? 15 : 0, '反思涉及跨场景验收或交接'],
    ),
    dimension('社会责任',
      [/等待|等不到|(?<!不用|无需|不必|不需|不再)多等|延误|无法|错过|延长|不便|排队|受阻|中断|不能|耽误/.test(cost) ? 25 : 0, '小组记录群众代价'],
      [(decision?.plan === 'query' ? /隔离|独立|依赖/ : /核准|批准|审批/).test(condition) ? 15 : 0, '小组说明通道核验前提'],
      [s.checked && (receipt || relief) ? 25 : 0, action],
      [truthful ? 20 : 0, receipt ? '答复说明受理状态' : '答复提及复核渠道'],
      [replay ? 15 : 0, '同案双轨重演，对照两轮结果'],
    ),
    dimension('家国担当',
      [continuity ? 25 : 0, `服务保障：「${continuity}」`],
      [governance ? 25 : 0, `安全治理：「${governance}」`],
      [local && safeguard ? 35 : 0, `自主保障：「${safeguard?.includes(local ?? '') ? safeguard : `${local}、${safeguard}`}」`],
      [transfer && local ? 15 : 0, '反思涉及跨场景自主保障'],
    ),
  ]
  const total = Math.round(dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length)
  const adjustment = r.reviewed ? r.adjustment : 0
  const final = Math.min(100, Math.max(0, total + adjustment))
  return { dimensions, total, final, level: level(final) }
}

function review(r: Round) {
  return {
    status: r.reviewed ? '已复核' : '待教师复核',
    adjustment: r.reviewed ? r.adjustment : 0,
    feedback: r.reviewed ? r.feedback : '',
  }
}

export function assessment(r: Round) {
  const s = r.lesson
  const { initial, diagnosis, decision, revision, designFirst, receipt } = s
  if (!revision || !initial || !diagnosis?.kind || !decision || !s.designPassed) return null
  const { dimensions, total, final, level } = scoreRound(r)
  const { status, adjustment, feedback } = review(r)
  return [
    `守护皖安 · ${editionName} · 案7《数字为民》 · 成长评估报告`,
    assessmentNotice,
    `守护者代号：${r.person} · 医保线上办理 · ${events[0].title}`,
    '',
    '一、17:30 个人初判与溯源',
    `已知事实：${initial.fact}`,
    `待核事项：${initial.unknown}`,
    `个人处置倾向：${planLabel(initial.preference)}`,
    `核查范围：${scopes[s.scope]}`,
    `个人定性：${diagnoses[diagnosis.kind]}。定性依据：${diagnosis.reason}`,
    `教师确认：${getFinding(s)}`,
    '',
    '二、17:40 小组共识',
    planLabel(decision.plan, decision.verified),
    `核验前提：${verification[decision.plan].condition}`,
    `核验结果：${decision.verified ? '已满足' : '未满足，暂停发号'}`,
    `选择理由：${decision.reason}`,
    `群众代价：${decision.cost}`,
    `不同意见：${decision.minority || '无'}`,
    '',
    '三、17:50 技术验收与市民答复',
    ...(designFirst ? [`首次提交：${designs[designFirst]}。最终验收：${designs.both}。`] : [
      'Web 实战：校园活动报名复核已完成。',
      `医保验收初判：${s.replies?.report?.first}　交班结论：${s.replies?.report?.last}`,
    ]),
    `M04：${verdict(r)}${receipt ? ` · ${receipt.id} · ${receipt.time}` : ''}`,
    `市民答复：${s.bulletin}`,
    '',
    '四、18:00 个人反思',
    ...(Object.keys(replyTopics) as ReplyTopic[]).flatMap(topic=>{
      const reply=s.replies?.[topic]
      return reply && topic !== 'report' ? [replyTopics[topic][1]+'　第一次：'+reply.first,...(reply.last!==reply.first?['后来：'+reply.last]:[])] : []
    }),
    ...(r.previous ? [`上轮：${planLabel(r.previous.plan, r.previous.verified)}，${r.previous.verdict}`] : []),
    revision,
    '',
    '五、四维四级初评与教师复核',
    `四维等权取整 · ${levelRule}`,
    ...dimensions.map(d => `${d.name}：${d.score} 分（${d.level}）。行为证据：${d.evidence.join('；') || '暂无'}`),
    `综合初评：${total} 分。教师复核：${status}。调整：${adjustment} 分。`,
    `${r.reviewed ? '复核得分' : '当前得分'}：${final} 分（${level}）。`,
    `教师评语：${feedback || (r.reviewed ? '未附评语' : '待复核')}`,
  ].join('\r\n')
}

export function csvCell(value: string | number) {
  if (typeof value === 'number') return String(value)
  // A quoted cell can still be interpreted as a spreadsheet formula.
  const text = /^\s*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${text.replaceAll('"', '""')}"`
}

export function scoreCSV(r: Round) {
  if (!r.lesson.revision || !r.lesson.decision) return null
  const { dimensions, total, final, level } = scoreRound(r)
  const { status, adjustment, feedback } = review(r)
  const rows = [
    ['版本', '守护者代号', '处置方案', 'M04结果',
      ...dimensions.flatMap(d => [`${d.name}得分`, `${d.name}层级`, `${d.name}行为证据`]),
      '综合初评', '复核状态', '教师调整', '教师复核后总分', '综合量化得分', '综合层级', '教师评语', '说明'],
    [editionName, r.person, planLabel(r.lesson.decision.plan, r.lesson.decision.verified), verdict(r),
      ...dimensions.flatMap(d => [d.score, d.level, d.evidence.join('；')]),
      total, status, adjustment, r.reviewed ? final : '', final, level, feedback, assessmentNotice],
  ]
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`
}
