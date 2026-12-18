import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Ray, Vector3 } from 'three'
import { buildCourseRoom } from '../src/world/courseRooms.ts'

const idle = Object.freeze({ plan: '', mask: 0, tested: false, result: '', status: '等待核查' })
const equipment = {
  1: /WA-AUTH-01/, 2: /阳光公示/, 3: /远程会诊/, 4: /300 块/, 5: /23:00/,
  6: /500 台/, 9: /R-07/,
}
const ids = Object.keys(equipment).map(Number)
const devices = ['first', 'second', 'third']

function signs(room) {
  const labels = []
  room.node.traverseVisible(child => {
    if (child.material?.isMeshBasicMaterial && child.name) labels.push(child.name)
  })
  return labels.join('\n')
}

test('新案例的四个房间各有两名发言人和三台可直接点选的设备', () => {
  for (const id of ids) {
    for (const kind of ['site', 'meeting', 'lab', 'return']) {
      const room = buildCourseRoom(id, kind)
      assert.equal(room.node.name, kind)
      assert.deepEqual(new Set(room.targets.map(t => t.id)), new Set(['witness', 'partner', ...devices]))
      const boxes = room.targets.map(t => new Box3().setFromCenterAndSize(
        new Vector3(...t.center), new Vector3(...t.size),
      ))
      for (const [i, target] of room.targets.entries()) {
        if (!devices.includes(target.id)) {
          assert.ok(target.face && boxes[i].containsPoint(new Vector3(...target.face)), target.id)
        }
        for (const distance of [34, 45, 90]) {
          const eye = new Vector3(0.22, 0.68, 1).setLength(distance).add(new Vector3(0, 2.45, 0))
          const ray = new Ray(eye, new Vector3(...target.center).sub(eye).normalize())
          const hits = boxes.map(b => ray.intersectBox(b, new Vector3())?.distanceTo(eye) ?? Infinity)
          assert.equal(hits.indexOf(Math.min(...hits)), i, `${id} ${kind} ${target.id} 的视线被挡住`)
        }
      }
      room.update(0, idle)
      const yaw = room.node.getObjectByName('witness').rotation.y
      room.update(0.75, idle)
      assert.notEqual(room.node.getObjectByName('witness').rotation.y, yaw)
    }
  }
})

test('现场呈现本案设备，回访按实际验收结果更新且不能保留过期结论', () => {
  for (const id of ids) {
    const site = buildCourseRoom(id, 'site')
    site.update(0, idle)
    assert.match(signs(site), equipment[id])
    const room = buildCourseRoom(id, 'return')
    const readings = new Set()
    for (const result of ['good', 'partial', 'bad']) {
      room.update(1, { plan: 'A', tested: true, mask: result === 'partial' ? 3 : 7, result, status: '本轮反馈' })
      const text = signs(room)
      assert.match(text, /本轮反馈/)
      readings.add(text)
    }
    assert.equal(readings.size, 3, `案例 ${id} 的现场须能区分三种结果`)
    room.update(2, idle)
    assert.doesNotMatch(signs(room), /本轮反馈/)
  }
})

test('局部验收只改变已完成的工位，不能提前亮起整批通过或整案恢复', () => {
  const partial = { ...idle, tested: true, plan: 'B', status: '还需核查', result: 'partial' }
  const clinic = buildCourseRoom(3, 'return')
  clinic.update(1, { ...partial, mask: 2 })
  assert.match(signs(clinic), /远程会诊 · 正常/)
  assert.match(signs(clinic), /待回传/)
  assert.match(signs(clinic), /还需核查/)
  assert.equal(clinic.node.getObjectByName('unknown-adapter').visible, true)
  clinic.update(2, { ...partial, mask: 1 })
  assert.match(signs(clinic), /纸单签收/)
  assert.doesNotMatch(signs(clinic), /远程会诊 · 正常/)
  const imaging = buildCourseRoom(5, 'return')
  for (const mask of [1, 2, 3, 4, 5, 6]) {
    imaging.update(1, { ...partial, mask })
    assert.equal(imaging.node.getObjectByName('images').visible, mask === 5)
    assert.equal(signs(imaging).includes('冷备已恢复'), mask === 5)
  }
  const fleet = buildCourseRoom(6, 'lab')
  fleet.update(1, { ...partial, mask: 4 })
  assert.doesNotMatch(signs(fleet), /500 \/ 500|复检通过/)
  const evaluation = buildCourseRoom(9, 'return')
  evaluation.update(1, { ...partial, mask: 3 })
  assert.doesNotMatch(signs(evaluation), /93%|88%|94%|54%/)
  assert.match(signs(evaluation), /转人工/)
})

test('会商桌轮换方案时只有一侧高亮，实作台和三条独立回路同步变化', () => {
  for (const id of ids) {
    const meeting = buildCourseRoom(id, 'meeting')
    const lab = buildCourseRoom(id, 'lab')
    for (const plan of ['A', 'B', '']) {
      meeting.update(1, { ...idle, plan })
      for (const option of ['A', 'B']) {
        assert.equal(meeting.node.getObjectByName(`${option}-selected`).visible, option === plan)
      }
    }
    for (const mask of [7, 1, 2, 4, 3, 5, 6, 0]) {
      lab.update(2, { ...idle, mask })
      devices.forEach((name, i) => {
        assert.equal(lab.node.getObjectByName(`${name}-link`).visible, !!(mask & (1 << i)))
      })
    }
  }
})
