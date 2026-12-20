import { test } from 'node:test'
import assert from 'node:assert/strict'
import { civicRules } from '../server/civic.mjs'
import { gate, restore } from '../src/round.ts'
import { assessment, scoreRound } from '../src/lesson/scoring.ts'
import { createHall } from '../src/world/hall.ts'
import * as protocol from '../src/practiceProtocol.ts'

function apply(r, role, type, value) {
  const next = civicRules.apply(role, r, { type, value, ...(type === 'reply' ? { topic: 'report' } : {}) })
  assert.equal(typeof next, 'object', `Expected ${role} ${type} to be accepted`)
  assert.deepEqual(restore(JSON.stringify(next)), next)
  return next
}
const student = (r, type, value) => apply(r, 'student', type, value)
const teacher = (r, type) => apply(r, 'teacher', type)
const reject = (r, role, type, code = 409, fields = {}) =>
  assert.equal(civicRules.apply(role, r, { type, ...fields }), code, `${role} ${type}`)

function meeting() {
  let r = student(civicRules.newRound(), 'patch', { accepted: true })
  r = student(r, 'initial', { fact: '收到告警', unknown: '是否涉及其他人', preference: 'query' })
  r = student(r, 'scope', 'limited')
  for (const i of [0, 1, 2]) r = student(r, 'inspect', i)
  r = student(r, 'diagnosis', { kind: 'both', reason: '输入改变查询含义，归属未核实。' })
  return teacher(teacher(r, 'reveal'), 'next')
}

const decide = r => student(r, 'decision', {
  plan: 'query', verified: true, reason: '独立核实', cost: '仍需等待', minority: '',
})
const hold = '两项复测通过，查询仍暂停，等上线审批。'
const premature = '两项复测通过，立即恢复自助查询。'

test('第七案：课堂发布、校园返回、教师发报告与现场验收不能相互替代', () => {
  const first = meeting()
  reject(first, 'teacher', 'publishWeb')
  const decision = decide(first)
  reject(decision, 'student', 'publishWeb', 403)
  const assigned = teacher(decision, 'publishWeb')
  assert.equal(assigned.lesson.step, 2)
  assert.equal(assigned.lesson.webReview, 'assigned')
  assert.match(gate(assigned), /校园/)
  reject(assigned, 'teacher', 'releaseReport')
  reject(assigned, 'teacher', 'returnWeb', 403)
  reject(teacher(assigned, 'pause'), 'student', 'returnWeb')
  const returned = student(assigned, 'returnWeb')
  assert.equal(returned.lesson.webReview, 'returned')
  assert.match(gate(returned), /发放/)
  reject(returned, 'student', 'returnWeb')
  reject(returned, 'student', 'releaseReport', 403)
  reject(returned, 'student', 'reply', 409, { topic: 'report', value: hold })
  reject(teacher(returned, 'pause'), 'teacher', 'releaseReport')
  const report = teacher(returned, 'releaseReport')
  assert.equal(report.lesson.webReview, 'released')
  reject(report, 'teacher', 'releaseReport')
  for (const r of [assigned, returned, report]) {
    assert.equal(r.lesson.designPassed, false)
    reject(r, 'teacher', 'next')
    reject(r, 'student', 'check')
    reject(r, 'student', 'design', 409, { value: 'both' })
    reject(r, 'student', 'acceptReport')
  }
  const wrong = student(report, 'reply', premature)
  reject(wrong, 'student', 'acceptReport')
  const correct = student(wrong, 'reply', hold)
  const accepted = student(correct, 'acceptReport')
  assert.equal(accepted.lesson.designPassed, true)
  assert.equal(accepted.lesson.designFirst, '')
  assert.deepEqual(accepted.lesson.replies.report, { first: premature, last: hold })
  assert.match(scoreRound(accepted).dimensions[1].evidence.join(' '), /修正/)
  const firstPass = student(student(report, 'reply', hold), 'acceptReport')
  assert.match(scoreRound(firstPass).dimensions[1].evidence.join(' '), /首次判断/)
  assert.equal(restore(JSON.stringify({ ...correct, lesson: { ...correct.lesson, designPassed: true } })).lesson.step, 0)
  reject(accepted, 'student', 'acceptReport')
  reject(accepted, 'student', 'reply', 409, { topic: 'report', value: premature })
  assert.match(gate(accepted), /陈建国/)
  const issued = student(student(accepted, 'check'), 'issue')
  reject(issued, 'teacher', 'next')
  const answered = student(issued, 'bulletin', '已发号，审核结果待确认。')
  const archived = student(teacher(answered, 'next'), 'revision', '修订原判断：复测不是上线审批。')
  assert.match(assessment(archived), /校园活动报名复核/)
  assert.match(assessment(archived), /查询仍暂停，等上线审批/)
  assert.equal(teacher(archived, 'replay').lesson.webReview, undefined)
  assert.equal(teacher(report, 'reset').lesson.webReview, undefined)
})

test('独立的原版课堂继续使用原有验收流程', () => {
  const standalone = teacher(decide(meeting()), 'next')
  assert.equal(standalone.lesson.webReview, undefined)
  reject(standalone, 'student', 'returnWeb')
  reject(standalone, 'teacher', 'releaseReport')
  reject(standalone, 'student', 'reply', 409, { topic: 'report', value: hold })
  assert.ok(student(standalone, 'design', 'both').lesson.designPassed)
})

test('跨平台只传一次性标识，仅接收本次校园页面的就绪和完成事件', () => {
  const session = protocol.createCampusSession('/edu/?person=WA-01#case', 'https://campus.local/')
  assert.equal(session.href, `https://campus.local/edu/solution/sql-xss/classroom?run=${session.run}`)
  assert.notEqual(protocol.createCampusSession(session.origin).run, session.run)
  assert.equal(protocol.createCampusSession('file:///app'), null)
  const frame = {}
  const data = { type: 'wanan:campus-complete:v1', run: session.run }
  const read = overrides => protocol.readCampusReply(session, frame, {
    source: frame, origin: session.origin, data, ...overrides,
  })
  assert.equal(read({}), 'complete')
  assert.equal(read({ data: { ...data, type: 'wanan:campus-ready:v1' } }), 'ready')
  assert.equal(read({ source: {} }), null)
  assert.equal(read({ origin: 'https://other.local' }), null)
  assert.equal(read({ data: { ...data, run: 'previous' } }), null)
  assert.equal(read({ data: { ...data, type: 'wanan:practice-result:v1' } }), null)
})

test('验收室三维看板显示报告进度，只有交班判断通过后才显示验收通过', () => {
  const hall = createHall()
  const state = { view: 'lab', closed: true, service: 'limited', issued: false, outcome: 'pending', deadline: false, queue: 3 }
  for (const [webReview, sign] of [
    ['assigned', '校园实训'], ['returned', '等待报告'], ['released', '待验收'],
  ]) {
    hall.update(0, { ...state, webReview })
    assert.ok(hall.root.getObjectByName(`医保查询 · ${sign}`))
    assert.equal(hall.root.getObjectByName('参数化查询 · 未部署'), undefined)
    assert.equal(hall.root.getObjectByName('回归测试通过 · 待上线审批'), undefined)
  }
  hall.update(1, { ...state, webReview: 'accepted', parameters: true, authorization: true, passed: true })
  assert.ok(hall.root.getObjectByName('回归测试通过 · 待上线审批'))
})
