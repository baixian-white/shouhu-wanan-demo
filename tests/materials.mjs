import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLesson, reduceLesson } from '../src/lesson/index.ts'
import { availableRooms } from '../src/lesson/journey.ts'
import { byRoom, materials, samples, simulateStatus, sources, studyFacts } from '../src/lesson/materials.ts'

test('Reading follows authorized evidence, teacher confirmation, stage publication and replay', () => {
  const start = createLesson()
  assert.deepEqual(studyFacts(start).available, ['mandate', 'privacy'])
  assert.deepEqual(studyFacts({ ...start, scope: 'denied' }).available, ['mandate', 'privacy'])
  const evidence = { ...start, scope: 'narrowed', inspected: [1] }
  assert.deepEqual(studyFacts(evidence).available, ['mandate', 'privacy', 'records'])
  const confirmed = { ...evidence, inspected: [0, 1, 2], revealed: true }
  assert.ok(studyFacts(confirmed).available.includes('report'))
  assert.ok(!studyFacts(confirmed).available.includes('code'))
  for (const step of [0, 1, 2, 3]) {
    const s = { ...confirmed, step }
    const { available } = studyFacts(s)
    for (const room of availableRooms(s)) assert.ok(available.includes(byRoom[room]), room)
    assert.equal(available.includes('code'), step >= 2)
    assert.equal(available.includes('review'), step === 3)
    assert.equal(available.includes('policy'), step >= 1)
    if (step === 3) {
      assert.deepEqual(available.toSorted(), Object.keys(materials).toSorted())
      assert.ok(!studyFacts(reduceLesson(s, { type: 'replay' })).available.includes('code'))
    }
  }
})

test('Teaching materials expose public milestones only, without personal responses', () => {
  const lesson = Object.freeze({
    ...createLesson(), step: 3, scope: 'limited', revealed: true, initial: { fact: 'PRIVATE' },
    diagnosis: { reason: 'PRIVATE' }, decision: { plan: 'query', verified: true, minority: 'PRIVATE' },
    bulletin: 'PRIVATE', revision: 'PRIVATE', receipt: { id: 'M04-01', time: '17:50' },
  })
  const facts = studyFacts(lesson)
  assert.doesNotMatch(JSON.stringify(facts), /PRIVATE/)
  assert.equal(facts.outcome, 'retained')
  for (const entry of Object.values(materials)) {
    assert.ok(['www.cac.gov.cn', 'www.nhsa.gov.cn', 'node-postgres.com'].includes(new URL(sources[entry.source].url).host))
  }
})

test('Teaching traces distinguish data, authorization and missing identity without leaking the other status', () => {
  const [own, other, absent] = samples.map(simulateStatus)
  assert.match(own.result, /仅含状态：审核中/)
  assert.match(other.result, /0 条/)
  assert.doesNotMatch(other.result, /审核中/)
  assert.equal(absent.binding, '未生成查询')
})
