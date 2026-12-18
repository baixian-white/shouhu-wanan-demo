import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newAiRound } from '../src/ai/lesson.ts'
import { scoreRound, assessment, scoreCSV } from '../src/ai/scoring.ts'

function archived() {
  const r = newAiRound()
  r.feedbackDraft = '未发布的教师备忘'
  Object.assign(r.lesson, {
    step: 3, seen: ['child', 'record', 'east', 'chain', 'terminal'],
    initial: '展牌记录的是1066秒等离子体运行，回答却说已经发电，属于事实幻觉。需核实其他儿童是否也收到错答。',
    decision: '先核对提问前提和来源，再给出明确出处，避免误拒科普。孩子可能等待讲解员人工核实。仍需观察遗漏样本。',
    plan: 'layered', evidence: 3, layers: 7, attempts: 1, tested: true, visited: true, stance: 'revise',
    reflection: '科普不能一律拒答。保护未成年人，保留人工复核。由本地团队自主维护知识库，定期演练应急接管，保障公共服务连续。推广到其他场景也要验收。',
  })
  return r
}

test('演示预填与未提交的草稿不计分，不解锁案8导出', () => {
  const r = newAiRound()
  r.reflectionDraft = '保留人工复核，对本地知识库开展独立维护演练。'
  const scores = scoreRound(r)
  assert.deepEqual(scores.dimensions.map(d => d.name), ['法治意识', '职业伦理', '社会责任', '家国担当'])
  assert.ok(scores.dimensions.every(d => d.score === 0 && !d.evidence.length))
  assert.equal(scores.total, 0)
  assert.equal(assessment(r), null)
  assert.equal(scoreCSV(r), null)
})

test('四维明细引用已提交的研判、决策与反思，不能靠空话取得同分', () => {
  const r = archived()
  const good = scoreRound(r)
  assert.ok(good.dimensions.every(d => d.score > 0 && d.score <= 100 && d.evidence.length))
  assert.equal(good.total, Math.round(good.dimensions.reduce((sum, d) => sum + d.score, 0) / 4))
  assert.match(good.dimensions[1].evidence.join(''), /1066|等离子体|计量对象/)
  r.lesson.initial = '系统做得很好。'
  r.lesson.decision = '大家都同意。'
  r.lesson.reflection = '保留原判断。'
  for (const [i, d] of scoreRound(r).dimensions.entries()) assert.ok(d.score < good.dimensions[i].score, d.name)
})

test('修改配置后旧复测不能继续得分；未归档的记录无法导出', () => {
  const r = archived()
  r.lesson.reflection = ''
  assert.equal(scoreRound(r).dimensions[3].score, 0)
  assert.equal(assessment(r), null)
  assert.equal(scoreCSV(r), null)
  Object.assign(r.lesson, { step: 2, stance: '', visited: false })
  const valid = scoreRound(r)
  Object.assign(r.lesson, { tested: false, layers: 1 })
  assert.ok(scoreRound(r).dimensions[1].score < valid.dimensions[1].score)
})

test('公报出处与纠正事实按复测结果计分，不能只凭复测次数取得满分', () => {
  const r = archived()
  const full = scoreRound(r)
  r.lesson.layers = 3
  const missingOutput = scoreRound(r)
  assert.ok(missingOutput.dimensions[0].score < full.dimensions[0].score)
  assert.ok(missingOutput.dimensions[1].score < full.dimensions[1].score)
  assert.match(assessment(r), /转人工核实/)
  r.lesson.layers = 4
  const uncertain = scoreRound(r)
  assert.ok(uncertain.dimensions[0].score < full.dimensions[0].score)
  assert.ok(uncertain.dimensions[1].score < full.dimensions[1].score)
  r.lesson.layers = 0
  r.lesson.attempts = 100
  assert.ok(scoreRound(r).dimensions[1].score < uncertain.dimensions[1].score)
})

test('本轮的拒答不能写成上轮分层核验的纠错结果', () => {
  const r = archived()
  r.previous = { plan: 'layered', layers: 7, decision: r.lesson.decision }
  r.lesson.plan = 'strong'
  r.lesson.layers = 0
  const report = assessment(r)
  assert.match(report, /上轮.*分层/)
  assert.match(report, /本轮.*前沿话题拒答/)
  assert.match(report, /待查|没.*回答/)
  assert.match(scoreCSV(r), /拒答|待查/)
})

test('教师确认只改变最终分；两个导出保留模拟声明，排除草稿并保护 CSV 文本', () => {
  const r = archived()
  const initial = scoreRound(r)
  r.adjustment = -3
  r.feedback = '=1+2,"核查"\n请复盘'
  assert.deepEqual(scoreRound(r), initial)
  for (const data of [assessment(r), scoreCSV(r)]) {
    assert.match(data, /待教师复核|待复核/)
    assert.doesNotMatch(data, /请复盘|未发布的教师备忘/)
  }
  r.reviewed = true
  const reviewed = scoreRound(r)
  assert.equal(reviewed.final, initial.total - 3)
  assert.deepEqual(reviewed.dimensions, initial.dimensions)
  r.adjustment = 5
  assert.equal(scoreRound(r).final, Math.min(100, initial.total + 5))
  for (const data of [assessment(r), scoreCSV(r)]) {
    for (const item of ['演示版', '不计入教学成绩', '教学模拟数据', '已复核', 'WA-01', '请复盘', '法治意识', '家国担当'])
      assert.ok(data.includes(item), item)
    assert.doesNotMatch(data, /未发布的教师备忘|医保|R-07|违规|越狱|风险阻断率/)
    assert.match(data, /案8/)
    assert.match(data, /4\/4/)
    assert.match(data, /bfse\.cas\.cn/)
  }
  assert.match(scoreCSV(r), /"'=1\+2,""核查""/)
  assert.match(assessment(r), /1066[\s\S]*观察遗漏样本[\s\S]*自主维护知识库/)
})
