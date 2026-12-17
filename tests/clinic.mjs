import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { createLesson, getService, reduceLesson } from '../src/lesson/index.ts'
import { rooms } from '../src/lesson/journey.ts'
import { buildClinic } from '../src/world/clinic.ts'

function render(room, lesson, t = 0) {
  room.update(t, Object.freeze({ view: 'clinic', ...getService(lesson) }))
  const visible = []
  room.node.traverseVisible((part) => {
    if (part.name) visible.push(part.name)
  })
  return visible.join('\n')
}

test('Checking the hospital terminal distinguishes submission from receipt on both channels', () => {
  const room = buildClinic(new Group())
  assert.deepEqual(room.targets.map(t => t.id).sort(), [...rooms.clinic.targets].sort())
  for (const [plan, channel] of [['query', '独立受理'], ['all', '应急受理']]) {
    const s = { ...createLesson(), step: 2, decision: { plan, verified: true } }
    const pending = render(room, s)
    assert.match(pending, /M04.*已提交、待核验/)
    assert.match(pending, /family-phone/)
    assert.doesNotMatch(pending, /issued-receipt|relief-file|M04-01|已保留备案顺序|转线下应急复核/)
    const checked = reduceLesson(s, { type: 'check' })
    const review = render(room, checked)
    assert.match(review, /M04.*尚未发号/)
    assert.ok(review.includes(channel))
    assert.doesNotMatch(review, /M04-01|已保留备案顺序|转线下应急复核/)
    const issued = reduceLesson(checked, { type: 'issue' })
    assert.match(render(room, issued), /M04-01.*已保留备案顺序/)
    assert.equal(render(room, s), pending)
  }
})

test('After the deadline the clinic preserves the actual outcome without reopening issuance', () => {
  const room = buildClinic(new Group())
  for (const verified of [true, false]) {
    const checked = { ...createLesson(), step: 2, checked: true, decision: { plan: 'all', verified } }
    const result = reduceLesson(checked, { type: verified ? 'issue' : 'relief' })
    for (const step of [2, 3]) {
      const info = render(room, { ...result, step })
      if (verified) {
        assert.match(info, /M04-01.*已保留备案顺序/)
        assert.match(info, /issued-receipt/)
        assert.doesNotMatch(info, /family-phone|relief-file|转线下应急复核/)
      } else {
        assert.match(info, /M04.*转线下应急复核/)
        assert.match(info, /relief-file/)
        assert.doesNotMatch(info, /issued-receipt|M04-01|已保留备案顺序/)
      }
      if (step === 3) {
        assert.match(info, /18:00.*备案截止/)
        assert.doesNotMatch(info, /可发号|受理开启/)
      }
    }
  }
})
