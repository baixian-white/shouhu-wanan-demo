import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLesson } from '../src/lesson/index.ts'
import { availableRooms, currentRoom, rooms, switchGuard } from '../src/lesson/journey.ts'
import { Group } from 'three'
import { dispatch } from '../src/world/dispatch.ts'
import { createHall } from '../src/world/hall.ts'
import { placeSpeech } from '../src/world/speech.ts'

test('Speech follows the face, clears nearby controls and changes sides at screen edges', () => {
  const box = { width: 246, height: 102 }
  const bounds = { x: 10, y: 80, width: 900, height: 530 }
  const face = { x: 400, y: 300, radius: 35, top: 240, bottom: 405 }
  const at = (x, obstacles = []) => placeSpeech({ ...face, x }, box, bounds, obstacles, false)
  assert.equal(at(400).side, 'left')
  assert.equal(at(400).x - at(360).x, 40)
  assert.equal(at(20).side, 'right')
  assert.equal(at(895).side, 'left')
  const phone = { x: 15, y: 150, width: 320, height: 420 }
  assert.equal(at(400, [phone]).side, 'right')
  const meeting = placeSpeech(face, box, bounds, [], true)
  assert.equal(meeting.side, 'above')
  assert.equal(meeting.x + meeting.tip, face.x)
  assert.ok(meeting.y + box.height < face.top)
  const mobile = placeSpeech({ ...face, x: 55, y: 330 }, { width: 190, height: 90 },
    { x: 10, y: 270, width: 300, height: 145 }, [], false)
  assert.equal(mobile.side, 'right')
  assert.equal(mobile.y + mobile.tip, 330)
})

test('The scene map follows the released classroom, including refresh and replay', () => {
  const s = createLesson()
  assert.deepEqual(availableRooms(s), ['lobby'])
  assert.equal(currentRoom({ ...s, scope: 'denied' }), 'lobby')
  for (const scope of ['limited', 'narrowed']) {
    assert.equal(currentRoom({ ...s, scope }), 'system')
    assert.deepEqual(availableRooms({ ...s, scope }), ['lobby', 'system'])
  }
  const meeting = { ...s, step: 1, scope: 'limited', revealed: true }
  assert.equal(currentRoom(meeting), 'meeting')
  assert.deepEqual(availableRooms(meeting), ['lobby', 'system', 'meeting'])
  const practice = { ...meeting, step: 2 }
  assert.equal(currentRoom(practice), 'lab')
  assert.equal(currentRoom({ ...practice, designPassed: true }), 'clinic')
  assert.deepEqual(availableRooms(practice), ['lobby', 'system', 'meeting', 'lab', 'clinic'])
  assert.equal(currentRoom({ ...practice, step: 3 }), 'review')
  assert.equal(availableRooms({ ...practice, step: 3 }).length, 6)
})

test('Device toggles are reversible, independent and never count as an acceptance', () => {
  for (const [one, other] of [['parameters', 'authorization'], ['authorization', 'parameters']]) {
    assert.equal(switchGuard('', one), one)
    assert.equal(switchGuard(one, one), '')
    assert.equal(switchGuard(one, other), 'both')
    assert.equal(switchGuard('both', one), other)
  }
})

test('Every room has spatial hit regions for its actions and hides the last room on entry', () => {
  const hall = createHall()
  const state = { closed: false, service: 'normal', issued: false, outcome: 'pending', deadline: false, queue: 2 }
  for (const view of [...Object.keys(rooms), 'meeting', 'lobby']) {
    hall.update(0, { ...state, view })
    assert.deepEqual(hall.root.children.filter(node => node.visible).map(node => node.name), [view])
    const targets = hall.targets(view)
    assert.deepEqual(targets.map(t => t.id).sort(), [...rooms[view].targets].sort())
    for (const { center, size } of targets) {
      assert.ok(center.every(Number.isFinite))
      assert.ok(size.every(x => Number.isFinite(x) && x > 0))
    }
    for (const target of targets) {
      if (['staff', 'citizen', 'business', 'security', 'engineer', 'clerk', 'family'].includes(target.id)) {
        assert.equal(target.face.length, 3)
        assert.ok(target.face.every(Number.isFinite))
      }
    }
  }
})

test('The civic-hospital route reflects a suspended channel and clears at the deadline', () => {
  const city = new Group()
  const update = dispatch(city)
  update(1, 'alert')
  const link = city.getObjectByName('medical-link')
  const ambulance = city.getObjectByName('ambulance')
  const before = ambulance.position.clone()
  const parcel = link.children[0].position.clone()
  update(2, 'online')
  assert.ok(before.distanceTo(ambulance.position) > 0)
  assert.ok(link.visible && link.children[0].visible && parcel.distanceTo(link.children[0].position) > 0)
  update(3, 'offline')
  assert.ok(link.children.every(card => !card.visible))
  update(4, 'hidden')
  assert.equal(link.visible, false)
})
