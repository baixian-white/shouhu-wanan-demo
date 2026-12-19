import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { createLesson, getService } from '../src/lesson/index.ts'
import { rooms } from '../src/lesson/journey.ts'
import { buildMeeting } from '../src/world/meeting.ts'
import { buildReview } from '../src/world/review.ts'

function render(room, state, t = 0) {
  room.update(t, Object.freeze(state))
  const labels = []
  room.node.traverseVisible((part) => {
    if (part.name) labels.push(part.name)
  })
  return labels.join('\n')
}

test('All four speakers and both routes are selectable, but only the verified preview moves', () => {
  const room = buildMeeting(new Group())
  assert.deepEqual(room.targets.map((t) => t.id).sort(), [...rooms.meeting.targets].sort())
  const preview = { view: 'meeting', ...getService({ ...createLesson(), step: 1 }) }
  assert.doesNotMatch(render(room, preview), /已核验|已核准|-flow|已提交/)
  for (const [plan, channel, other] of [['query', '独立受理', 'all'], ['all', '应急受理', 'query']]) {
    const blocked = render(room, { ...preview, plan, verified: false })
    assert.match(blocked, /暂停发号/)
    assert.doesNotMatch(blocked, /-flow|已提交/)
    const state = { ...preview, plan, verified: true, service: plan === 'query' ? 'limited' : 'emergency' }
    const open = render(room, state)
    assert.match(open, /方案推演/)
    assert.match(open, new RegExp(`${plan}-flow`))
    assert.match(open, new RegExp(`${channel}开启`))
    assert.doesNotMatch(open, new RegExp(`${other}-flow|已提交|已保留备案顺序`))
    const flow = room.node.getObjectByName(`${plan}-flow`)
    const start = flow.position.clone()
    render(room, state, 0.4)
    assert.ok(start.distanceTo(flow.position) > 0)
    assert.doesNotMatch(render(room, { ...state, verified: false, service: 'offline' }), /-flow/)
    const closed = render(room, { ...state, decided: true, closed: true, deadline: true, service: 'offline' })
    assert.match(closed, /研判记录.*当日发号截止/)
    assert.doesNotMatch(closed, /开启|-flow/)
  }
})

test('Review displays actual round outcomes even when the deadline has shut all services', () => {
  const room = buildReview(new Group())
  assert.deepEqual(room.targets.map((t) => t.id).sort(), [...rooms.review.targets].sort())
  const state = {
    view: 'review', closed: true, deadline: true, service: 'offline', queue: 2,
    plan: 'query', verified: true, issued: true, outcome: 'retained',
  }
  const first = render(room, state)
  assert.match(first, /暂无对照/)
  assert.match(first, /本轮.*A.*已保留备案顺序/)
  assert.doesNotMatch(first, /上轮.*[AB]|应急复核/)
  for (const time of ['17:30', '17:40', '17:50', '18:00']) assert.ok(first.includes(time))
  const alternate = {
    ...state, plan: 'all', verified: false, issued: false, outcome: 'relief',
    previous: { plan: 'query', verified: true, verdict: '已保留备案顺序' },
  }
  const manual = render(room, {...state, plan:'all'})
  assert.match(manual, /本轮.*03 号窗口.*已保留备案顺序/)
  assert.doesNotMatch(manual, /本轮.*方案 B/)
  const comparison = render(room, alternate)
  assert.match(comparison, /上轮.*A.*已保留备案顺序/)
  assert.match(comparison, /本轮.*B.*转线下应急复核/)
  const reversed = render(room, {
    ...state, previous: { plan: 'all', verified: false, verdict: '转线下应急复核' },
  })
  assert.match(reversed, /上轮.*B.*转线下应急复核/)
  assert.match(reversed, /本轮.*A.*已保留备案顺序/)
  assert.equal(render(room, state), first)
})

test('Synchronized replay reveals decisions before their consequences and resets on stop', () => {
  const room = buildReview(new Group())
  const state = {
    view: 'review', closed: true, deadline: true, service: 'offline', queue: 7,
    previous: { plan: 'query', verified: true, verdict: '已保留备案顺序' },
    plan: 'all', verified: false, issued: false, outcome: 'relief',
  }
  const end = render(room, state)
  const frame = replayTime => render(room, { ...state, replayTime })
  assert.doesNotMatch(frame(0), /方案 [AB]|receipt|relief|备案顺序|应急复核/)
  const choices = frame(2)
  assert.match(choices, /上轮.*A.*暂停异常查询/)
  assert.match(choices, /本轮.*B.*暂停全部线上办理/)
  assert.match(choices, /隔离核验/)
  assert.match(choices, /应急通道核准/)
  assert.doesNotMatch(choices, /receipt|relief/)
  assert.match(frame(4), /prior-transfer/)
  assert.match(frame(4), /暂停发号/)
  assert.doesNotMatch(frame(4), /receipt|relief|current-transfer/)
  assert.match(frame(6), /prior-receipt/)
  assert.match(frame(6), /current-relief/)
  assert.match(frame(6), /本轮.*B.*转线下应急复核/)
  frame(1)
  assert.equal(render(room, state), end)
})
