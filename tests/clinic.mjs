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
    assert.match(pending, /受理簿.*已提交、待核验/)
    assert.match(pending, /family-phone/)
    assert.doesNotMatch(pending, /issued-receipt|relief-file|M04-01|已保留备案顺序|转线下应急复核/)
    const checked = reduceLesson(s, { type: 'check' })
    const review = render(room, checked)
    assert.match(review, /受理簿.*尚未发号/)
    assert.ok(review.includes(channel))
    assert.doesNotMatch(review, /M04-01|已保留备案顺序|转线下应急复核/)
    const issued = reduceLesson(checked, { type: 'issue' })
    assert.match(render(room, issued), /已发号.*已保留备案顺序/)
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
        assert.match(info, /已发号.*已保留备案顺序/)
        assert.match(info, /issued-receipt/)
        assert.doesNotMatch(info, /family-phone|relief-file|转线下应急复核/)
      } else {
        assert.match(info, /受理簿.*转线下应急复核/)
        assert.match(info, /relief-file/)
        assert.doesNotMatch(info, /issued-receipt|M04-01|已保留备案顺序/)
      }
      if (step === 3) {
        assert.match(info, /18:00.*发号截止/)
        assert.doesNotMatch(info, /可发号|受理开启/)
      }
    }
  }
})

test('Family close-up keeps the stand out of view and restores it after the conversation', () => {
  const room = buildClinic(new Group())
  const hall = {view:'clinic', walking:true, ...getService(createLesson()), still:true}
  const show = familyMood => room.update(0, {...hall, active:'family', familyMood})
  const stand = room.node.getObjectByName('policy-stand')
  const daughter = room.node.getObjectByName('family').getObjectByName('neck')
  const father = room.node.getObjectByName('wheelchair').getObjectByName('neck')
  show('listen')
  assert.equal(stand.visible,false)
  const start = [daughter.rotation.y, father.rotation.y]
  show('check')
  assert.ok(daughter.rotation.x>0)
  show('relief')
  assert.ok(daughter.rotation.y<start[0] && father.rotation.y>start[1])
  show('father')
  assert.equal(room.node.getObjectByName('family').visible,false)
  assert.ok(father.rotation.x<0)
  show('fatherAnswered')
  assert.ok(father.rotation.x>0)
  room.update(1,hall)
  assert.equal(room.node.getObjectByName('family').visible,true)
  assert.equal(stand.visible,true)
})
