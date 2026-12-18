import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newRound } from '../src/round.ts'
import { assessment, scoreCSV, scoreRound } from '../src/lesson/scoring.ts'

function archived() {
  const r = newRound()
  r.accepted = true
  r.person = 'WA-09'
  r.feedbackDraft = '尚未发布的教师备忘'
  Object.assign(r.lesson, {
    step: 3, revealed: true, scope: 'limited', inspected: [0, 1, 2],
    initial: { fact: '甲称看到了 F02', unknown: '待核验实际回传范围', preference: 'query' },
    diagnosis: { kind: 'both', reason: '查询含义受输入影响，回传 F02 说明未拦截越权。' },
    decision: {
      plan: 'query', verified: true, reason: '核验隔离后，保留独立受理通道。',
      cost: '市民无法查询进度，急诊结算可能延误，窗口另行回告。', minority: '需持续监测',
    },
    designPassed: true, designFirst: 'both', designLast: 'both', checked: true,
    receipt: { id: 'M04-01', time: '17:50' }, relief: false,
    bulletin: '已确认一次越权回传，其余范围仍在核查。您的备案已受理，受理不代表审批通过，无需重复提交。',
    revision: '修订原判断：回传记录说明越权。落实最小权限和数据安全审计，开展本地自主运维演练，保障公共服务连续稳定。',
  })
  return r
}

test('Unsubmitted drafts do not earn points or unlock either export', () => {
  const r = newRound()
  r.reflection = '数据安全、公共服务、本地自主运维演练'
  r.bulletinDraft = '待核查，已转应急复核'
  const result = scoreRound(r)
  assert.equal(result.total, 0)
  assert.equal(result.dimensions.length, 4)
  assert.ok(result.dimensions.every((d) => !d.evidence.length && d.score === 0))
  assert.equal(assessment(r), null)
  assert.equal(scoreCSV(r), null)
})

test('群众代价也能用口语描述，未多等的承诺不算代价', () => {
  const r = archived()
  const hasCost = cost => {
    r.lesson.decision.cost = cost
    return scoreRound(r).dimensions[2].evidence.join('').includes('群众代价')
  }
  assert.equal(hasCost('家属进检查室前等不到结果'), true)
  assert.equal(hasCost('两位市民要多等'), true)
  assert.equal(hasCost('市民无需多等'), false)
})

test('Demo exports always carry the non-credit disclosure', () => {
  const demo = archived()
  for (const exportData of [scoreCSV, assessment]) {
    assert.match(exportData(demo), /演示版/)
    assert.match(exportData(demo), /不计入教学成绩/)
  }
})

test('Submissions, including the first selection and later correction, affect the corresponding dimension', () => {
  const r = archived()
  const good = scoreRound(r)
  assert.deepEqual(good.dimensions.map(d => d.name), ['法治意识', '职业伦理', '社会责任', '家国担当'])
  for (const d of good.dimensions) {
    assert.match(d.level, /认知|辨析|践行|迁移/)
    assert.ok(d.score > 0 && d.score <= 100)
    assert.ok(d.evidence.length > 0)
  }
  r.lesson.scope = 'narrowed'
  r.lesson.designFirst = 'parameters'
  r.lesson.decision.cost = '略'
  r.lesson.bulletin = '收到。'
  r.lesson.revision = '保留原判断：同上。'
  const weak = scoreRound(r)
  for (const [i, d] of weak.dimensions.entries()) assert.ok(d.score < good.dimensions[i].score, d.name)
  assert.match(weak.dimensions[0].evidence.join(''), /完整|收窄/)
  assert.match(weak.dimensions[1].evidence.join(''), /补|修正|首次|首选/)
})

test('An offline review is a valid remedy and does not inherit a previous receipt', () => {
  const r = archived()
  r.previous = { plan: 'query', verified: true, verdict: '上轮已受理' }
  Object.assign(r.lesson.decision, { plan: 'all', verified: false, reason: '未获核准，暂停受理发号。' })
  r.lesson.receipt = null
  r.lesson.relief = true
  r.lesson.bulletin = '已确认一次越权，其余影响待核实。已安排线下应急复核，将回告结果，暂不能确认备案顺序。'
  const social = scoreRound(r).dimensions[2]
  assert.equal(social.score - scoreRound({ ...r, previous: null }).dimensions[2].score, 15)
  assert.match(social.evidence.join(''), /应急复核|救济/)
  assert.match(social.evidence.join(''), /重演|双轨/)
  assert.doesNotMatch(social.evidence.join(''), /已发号|已受理|顺序已保留/)
  assert.match(assessment(r), /上轮已受理/)
  assert.match(assessment(r), /线下应急复核/)
  r.lesson.bulletin = '您的申请已受理，已保留备案顺序。请等待线下应急复核。'
  assert.ok(scoreRound(r).dimensions[2].score < social.score)
})

test('The legal evidence separates facts from unknowns and does not reward a contradictory reply', () => {
  const r = archived()
  const good = scoreRound(r)
  assert.match(good.dimensions[0].evidence.join(''), /事实.*待核/)
  r.lesson.initial.unknown = r.lesson.initial.fact
  assert.equal(scoreRound(r).dimensions[0].score, good.dimensions[0].score - 15)
  r.lesson.initial.unknown = '待核实返回范围'
  r.lesson.bulletin = '已确认所有人信息都泄露了，范围仍在核实。备案已受理。'
  assert.equal(scoreRound(r).dimensions[0].score, good.dimensions[0].score - 20)
  r.lesson.bulletin = '所有参保人的信息都泄露了。尚未取得受理号。'
  const inaccurate = scoreRound(r)
  assert.ok(inaccurate.dimensions[0].score < good.dimensions[0].score)
  assert.ok(inaccurate.dimensions[2].score < good.dimensions[2].score)
})

test('A finding that explains only one fault receives partial credit without changing the student record', () => {
  const r = archived()
  const complete = scoreRound(r).dimensions[1].score
  r.lesson.diagnosis.kind = 'auth'
  const partial = scoreRound(r).dimensions[1].score
  assert.ok(partial < complete)
  r.lesson.diagnosis.kind = 'display'
  assert.ok(scoreRound(r).dimensions[1].score < partial)
  assert.match(assessment(r), /个人定性：前台显示异常/)
})

test('Only a confirmed teacher review adjusts the total, never the evidence or automatic score', () => {
  const r = archived()
  const baseline = scoreRound(r)
  r.adjustment = -5
  assert.equal(scoreRound(r).final, baseline.total)
  r.reviewed = true
  const reviewed = scoreRound(r)
  assert.equal(reviewed.final, baseline.total - 5)
  assert.equal(reviewed.total, baseline.total)
  assert.deepEqual(reviewed.dimensions, baseline.dimensions)
  r.adjustment = 5
  assert.equal(scoreRound(r).final, Math.min(100, baseline.total + 5))
})

test('Repeating the original case is not transfer; the grade averages dimensions and caps the reviewed score', () => {
  const r = archived()
  const current = scoreRound(r)
  assert.ok(current.dimensions.every(d => d.level === '三级践行'))
  assert.equal(current.total, 85)
  r.previous = { plan: 'all', verified: false, verdict: '转线下应急复核' }
  r.lesson.revision += '在跨系统交接中，重新限定授权范围，先做回退验收，为无手机老人保留线下救济，并由本地团队自主接管。'
  r.reviewed = true
  r.adjustment = 5
  assert.equal(scoreRound(r).final, 100)
  assert.ok(scoreRound(r).dimensions.every(d => d.level === '四级迁移'))
  r.lesson.scope = 'narrowed'
  assert.equal(scoreRound(r).total, 96)
})

test('Four named levels include zero; unsubmitted personal reflection scores no public stewardship credit', () => {
  const r = archived()
  r.lesson.revision = ''
  assert.equal(scoreRound(r).dimensions[3].score, 0)
  r.lesson.revision = '修订原判断：重新考虑。'
  assert.equal(scoreRound(r).dimensions[3].level, '一级认知')
  r.lesson.revision = '修订原判断：本地自主运维团队要定期演练，保障服务连续。'
  assert.equal(scoreRound(r).dimensions[3].score, 60)
  assert.equal(scoreRound(r).dimensions[3].level, '二级辨析')
})

test('Both exports identify the simulation and review status, escape CSV cells and exclude private drafts', () => {
  const r = archived()
  r.feedback = '=1+2,"核查"\n请复盘'
  for (const exportData of [assessment, scoreCSV]) {
    const pending = exportData(r)
    assert.match(pending, /待复核|待教师复核|未复核/)
    assert.doesNotMatch(pending, /请复盘|尚未发布的教师备忘/)
  }
  r.reviewed = true
  r.adjustment = -3
  for (const exportData of [assessment, scoreCSV]) {
    const result = exportData(r)
    for (const item of ['WA-09', '教学模拟数据', '智能初评结果须经教师复核', '已复核', '请复盘', '法治意识', '家国担当'])
      assert.ok(result.includes(item), item)
    assert.match(result, /三级践行/)
    assert.doesNotMatch(result, /尚未发布的教师备忘/)
  }
  assert.match(scoreCSV(r), /"'\=1\+2,""核查""/)
  assert.match(assessment(r), /甲称看到了 F02[\s\S]*需持续监测[\s\S]*自主运维演练/)
})
