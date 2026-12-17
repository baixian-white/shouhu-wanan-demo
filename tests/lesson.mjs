import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createLesson, events, getFinding, getService, nextBlocker, reduceLesson, restoreLesson,
} from '../src/lesson/index.ts'

const initial = { fact: '甲反映多了一条参保进度记录', unknown: '服务实际返回范围', preference: 'query' }
const diagnosis = { kind: 'display', reason: '我认为页面上出现第二行可能只是显示异常。' }
const step = (s, type, value) => reduceLesson(s, { type, value })
const next = (s) => step(s, 'next')
const decide = (s, plan, verified) => step(s, 'decision', {
  plan, verified, reason: '先核实受理和查询是否隔离', cost: '市民暂时无法查询进度', minority: '',
})

function evidence() {
  let s = step(step(createLesson(), 'initial', initial), 'scope', 'limited')
  for (const i of [0, 1, 2]) s = step(s, 'inspect', i)
  return s
}

function meeting() {
  return next(step(step(evidence(), 'diagnosis', diagnosis), 'reveal'))
}

function handling(plan = 'query', verified = true) {
  return next(decide(meeting(), plan, verified))
}

function answer(s) {
  return step(s, 'bulletin', '已确认查询越权，影响范围仍在核查。业务岗将回告备案结果。')
}

test('The teacher can release only the four scheduled stages and must first confirm an independent finding', () => {
  const empty = createLesson()
  assert.equal(events[empty.step].time, '17:30')
  assert.equal(next(empty), empty)
  assert.equal(step(empty, 'scope', 'limited'), empty)
  assert.equal(step(empty, 'initial', { ...initial, unknown: ' ' }), empty)
  assert.equal(step(empty, 'initial', { ...initial, preference: 'invalid' }), empty)
  const first = step(empty, 'initial', initial)
  assert.deepEqual(first.initial, initial)
  assert.equal(step(first, 'initial', { ...initial, fact: '覆盖' }), first)
  assert.equal(next(first), first)
  assert.equal(step(first, 'inspect', 1), first)
  const denied = step(first, 'scope', 'full')
  assert.equal(denied.scope, 'denied')
  assert.equal(step(denied, 'inspect', 0), denied)
  const allowed = step(denied, 'scope', 'limited')
  assert.equal(allowed.scope, 'narrowed')
  assert.equal(step(allowed, 'inspect', 3), allowed)
  const partial = step(step(step(allowed, 'inspect', 1), 'inspect', 0), 'inspect', 1)
  assert.deepEqual(partial.inspected, [0, 1])
  assert.equal(step(partial, 'diagnosis', diagnosis), partial)
  const complete = step(partial, 'inspect', 2)
  assert.equal(step(complete, 'reveal'), complete)
  for (const bad of [{ kind: '' }, { kind: 'invalid' }, { reason: ' ' }])
    assert.equal(step(complete, 'diagnosis', { ...diagnosis, ...bad }), complete)
  const submitted = step(complete, 'diagnosis', diagnosis)
  assert.deepEqual(submitted.diagnosis, diagnosis)
  assert.equal(getFinding(submitted), null)
  assert.equal(next(submitted), submitted)
  assert.equal(step(submitted, 'diagnosis', { ...diagnosis, kind: 'sql' }), submitted)
  const paused = step(submitted, 'pause')
  assert.equal(step(paused, 'reveal'), paused)
  const revealed = step(submitted, 'reveal')
  assert.match(getFinding(revealed), /SQL 注入/)
  assert.deepEqual(revealed.diagnosis, diagnosis)
  assert.equal(step(revealed, 'reveal'), revealed)
  assert.equal(events[next(revealed).step].time, '17:40')
  for (const state of [first, denied, partial, submitted, paused, revealed])
    assert.deepEqual(restoreLesson(JSON.stringify(state)), state)
})

test('The group must submit both its grounds and the cost to citizens; a sealed choice cannot be overwritten', () => {
  const investigating = evidence()
  assert.equal(decide(investigating, 'query', true), investigating)
  const s = meeting()
  assert.equal(s.step, 1)
  assert.equal(next(s), s)
  const chosen = decide(s, 'query', true)
  for (const bad of [{ reason: ' ' }, { cost: '' }, { plan: 'invalid' }, { verified: 'yes' }])
    assert.equal(step(s, 'decision', { ...chosen.decision, ...bad }), s)
  assert.equal(decide(chosen, 'all', false), chosen)
  assert.equal(step(chosen, 'check'), chosen)
  assert.equal(getService(chosen).query, false)
  assert.equal(events[next(chosen).step].time, '17:50')
  assert.deepEqual(restoreLesson(chosen), chosen)
})

for (const [plan, channel] of [['query', 'limited'], ['all', 'emergency']]) {
  test(`${plan}: verified ${channel} issues one M04 receipt after checking, never before or twice`, () => {
    const s = handling(plan, true)
    assert.equal(getService(s).service, channel)
    assert.equal(step(s, 'issue'), s)
    assert.equal(answer(s), s)
    const checked = step(s, 'check')
    assert.equal(checked.checked, true)
    assert.equal(step(checked, 'relief'), checked)
    const issued = step(checked, 'issue')
    assert.equal(issued.receipt.time, '17:50')
    assert.equal(step(issued, 'check'), issued)
    assert.equal(step(issued, 'issue'), issued)
    assert.equal(step(issued, 'relief'), issued)
    assert.ok(getService(issued).queue < getService(checked).queue)
    assert.equal(next(issued), issued)
    const replied = answer(issued)
    assert.equal(step(replied, 'bulletin', '覆盖'), replied)
    assert.equal(next(replied), replied)
    const deadline = next(step(replied, 'design', 'both'))
    assert.equal(events[deadline.step].time, '18:00')
    assert.equal(getService(deadline).outcome, 'retained')
    assert.equal(getService(deadline).intake, false)
    assert.equal(step(deadline, 'issue'), deadline)
    assert.equal(next(deadline), deadline)
    for (const item of [s, checked, issued, replied, deadline]) assert.deepEqual(restoreLesson(item), item)
  })

  test(`${plan}: without verification, only an offline review is available and no priority is promised`, () => {
    const s = handling(plan, false)
    assert.equal(getService(s).intake, false)
    assert.equal(step(s, 'relief'), s)
    const checked = step(s, 'check')
    assert.equal(step(checked, 'issue'), checked)
    assert.equal(answer(checked), checked)
    const recorded = step(checked, 'relief')
    assert.equal(recorded.relief, true)
    assert.equal(step(recorded, 'relief'), recorded)
    assert.equal(step(recorded, 'issue'), recorded)
    assert.equal(recorded.receipt, null)
    const deadline = next(answer(step(recorded, 'design', 'both')))
    assert.equal(getService(deadline).outcome, 'relief')
    assert.equal(step(deadline, 'issue'), deadline)
    assert.deepEqual(restoreLesson(deadline), deadline)
  })
}

test('Technical review retains first and latest defenses; both are required before the deadline', () => {
  const early = meeting()
  assert.equal(step(early, 'design', 'both'), early)
  const s = answer(step(step(handling(), 'check'), 'issue'))
  const one = step(s, 'design', 'parameters')
  assert.equal(one.designPassed, false)
  assert.equal(next(one), one)
  const other = step(one, 'design', 'authorization')
  assert.equal(other.designFirst, 'parameters')
  assert.equal(other.designLast, 'authorization')
  assert.ok(nextBlocker(other))
  assert.deepEqual(restoreLesson(other), other)
  const complete = step(other, 'design', 'both')
  assert.equal(complete.designFirst, 'parameters')
  assert.equal(complete.designLast, 'both')
  assert.equal(complete.designPassed, true)
  assert.equal(step(complete, 'design', 'parameters'), complete)
  assert.equal(step(complete, 'revision', '过早反思'), complete)
  assert.equal(nextBlocker(complete), null)
  assert.deepEqual(restoreLesson(complete), complete)
})

test('Pause freezes actions. A replay keeps the original investigation and clears outcome-dependent work.', () => {
  const s = handling()
  const paused = step(s, 'pause')
  for (const type of ['check', 'issue', 'relief', 'next', 'replay']) assert.equal(step(paused, type), paused)
  assert.equal(step(paused, 'design', 'both'), paused)
  assert.deepEqual(restoreLesson(paused), paused)
  const issued = step(step(step(paused, 'pause'), 'check'), 'issue')
  const deadline = next(answer(step(issued, 'design', 'both')))
  assert.equal(step(deadline, 'revision', ' '), deadline)
  assert.equal(step(deadline, 'revision', '保留原判断：  '), deadline)
  assert.equal(step(deadline, 'revision', '没有说明是否修订'), deadline)
  const archived = step(deadline, 'revision', '保留原判断：保障急诊结算服务连续。')
  assert.ok(archived.revision)
  assert.equal(step(archived, 'revision', '改写'), archived)
  const replayed = step(archived, 'replay')
  assert.deepEqual(replayed, meeting())
  assert.deepEqual(restoreLesson(archived), archived)
  assert.deepEqual(restoreLesson(replayed), replayed)
  assert.deepEqual(step(replayed, 'reset'), createLesson())
})

test('Damaged or stale storage cannot reveal a conclusion early, invent a receipt or bypass a gate', () => {
  for (const value of ['broken', null, { ...createLesson(), step: 5 }, { ...createLesson(), step: 2 }])
    assert.deepEqual(restoreLesson(value), createLesson())
  assert.equal(getFinding(restoreLesson({ ...evidence(), revealed: true })), null)
  const forged = { id: '误录', time: '17:10' }
  assert.equal(restoreLesson({ ...step(handling('all', false), 'check'), receipt: forged }).receipt, null)
  const issued = step(step(handling(), 'check'), 'issue')
  assert.deepEqual(restoreLesson({ ...issued, receipt: forged }).receipt, issued.receipt)
})
