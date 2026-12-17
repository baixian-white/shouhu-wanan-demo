import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Ray, Vector3 } from 'three'
import { objects, rooms, voices } from '../src/ai/story.ts'
import { buildAiRoom } from '../src/world/aiRooms.ts'

const idle = Object.freeze({ plan: '', layers: 0, tested: false, result: '', pass: 0, block: 0 })
const trial = Object.freeze({ plan: 'layered', layers: 7, tested: true, result: 'corrected', pass: 8, block: 6 })

function signs(node) {
  const names = []
  node.traverseVisible(child => { if (child.material?.isMeshBasicMaterial && child.name) names.push(child.name) })
  return names.join('\n')
}

test('Every lesson object can be picked from the entrance and speakers have face anchors', () => {
  const eye = new Vector3(0.22, 0.68, 1).setLength(34).add(new Vector3(0, 2.45, 0))
  for (const kind of rooms) {
    const room = buildAiRoom(kind)
    if (kind === 'museum') assert.ok(room.targets.some(t => t.id === 'child' && t.face))
    assert.deepEqual(room.targets.map(t => t.id).sort(), [...objects[kind]].sort())
    const boxes = room.targets.map(t => new Box3().setFromCenterAndSize(
      new Vector3(...t.center), new Vector3(...t.size),
    ))
    for (const [i, target] of room.targets.entries()) {
      if (target.id in voices) assert.ok(boxes[i].containsPoint(new Vector3(...target.face)), target.id)
      const direction = new Vector3(...target.center).sub(eye).normalize()
      const ray = new Ray(eye, direction)
      const hits = boxes.map(box => ray.intersectBox(box, new Vector3())?.distanceTo(eye) ?? Infinity)
      assert.equal(hits.indexOf(Math.min(...hits)), i, `Another object masks ${target.id}`)
    }
  }
})

test('The same museum distinguishes the exhibit from each outcome at the terminal', () => {
  const room = buildAiRoom('museum')
  for (const [result, status] of [['corrected', /纠正/], ['refused', /拒答/], ['uncertain', /待核/], ['wrong', /错误/]]) {
    room.update(0, { ...trial, result })
    assert.match(signs(room.node), /1066.*等离子体|等离子体.*1066/)
    assert.match(signs(room.node), status)
  }
  room.update(1, idle)
  assert.doesNotMatch(signs(room.node), /纠正|拒答|待核|错误/)
})

test('A new plan highlights only its own route in the meeting', () => {
  const room = buildAiRoom('meeting')
  for (const plan of ['strong', 'layered', '']) {
    room.update(2, { ...idle, plan })
    for (const id of ['strong', 'layered']) {
      assert.equal(room.node.getObjectByName(`${id}-selected`).visible, id === plan)
    }
  }
})

test('Lab connections follow the three switches independently and untested edits clear the report', () => {
  const room = buildAiRoom('lab')
  room.update(0, trial)
  assert.match(signs(room.node), /纠正/)
  for (const [layers, enabled] of [[1, 'knowledge'], [2, 'reason'], [4, 'output'], [0, '']]) {
    room.update(1, { ...trial, layers, tested: false })
    for (const id of ['knowledge', 'reason', 'output']) {
      assert.equal(room.node.getObjectByName(`${id}-link`).visible, id === enabled)
    }
    assert.doesNotMatch(signs(room.node), /纠正/)
  }
})

test('Only the tested plan displays the actual block and pass totals in the monitoring hall', () => {
  const room = buildAiRoom('monitor')
  for (const plan of ['strong', 'layered']) {
    room.update(1, { ...trial, plan })
    const selected = room.node.getObjectByName(plan)
    assert.match(signs(selected), /拦截.*6/)
    assert.match(signs(selected), /放行.*8/)
    assert.doesNotMatch(signs(room.node.getObjectByName(plan === 'strong' ? 'layered' : 'strong')), /拦截.*6|放行.*8/)
  }
  room.update(2, idle)
  assert.doesNotMatch(signs(room.node), /拦截.*6|放行.*8/)
})

test('监测厅重演后两块大屏分别显示上轮和本轮的实战回流参数', () => {
  const room = buildAiRoom('monitor')
  room.update(1, {...trial, pass: 88, block: 93, previous: { plan: 'strong', pass: 54, block: 94 }})
  const prior = signs(room.node.getObjectByName('strong'))
  const current = signs(room.node.getObjectByName('layered'))
  assert.match(prior, /上轮.*94%.*54%/s)
  assert.match(current, /本轮.*93%.*88%/s)
})
