import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { createLesson, getService } from '../src/lesson/index.ts'
import { rooms } from '../src/lesson/journey.ts'
import { buildSystem } from '../src/world/hallSystem.ts'

function visible(room) {
  const names = []
  room.node.traverseVisible(node => { if (node.name) names.push(node.name) })
  return names.join('\n')
}

test('Neither single guard passes, and editing the failed configuration clears its warning', async () => {
  const { buildLab } = await import('../src/world/lab.ts')
  const lab = buildLab(new Group())
  assert.deepEqual(lab.targets.map(target => target.id).sort(), [...rooms.lab.targets].sort())
  const state = { view: 'lab', ...getService({ ...createLesson(), step: 2 }) }
  for (const [guard, missing] of [['parameters', /归属/], ['authorization', /查询含义/]]) {
    const draft = { ...state, [guard]: true }
    lab.update(0, Object.freeze(draft))
    assert.doesNotMatch(visible(lab), /未通过|验收通过|等待部署/)
    assert.match(visible(lab), guard === 'parameters' ? /待部署服务端权限隔离/ : /待部署参数化查询/)
    lab.update(0, { ...draft, attempt: guard })
    const rejected = visible(lab)
    assert.match(rejected, /未通过/)
    assert.match(rejected.split('\n').find(line => line.includes('未通过')), missing)
    assert.doesNotMatch(rejected, /验收通过|F01-flow/)
    lab.update(0, { ...draft, attempt: guard, parameters: true, authorization: true })
    assert.doesNotMatch(visible(lab), /未通过|验收通过|F01-flow/)
  }
})

test('Only a successful dual check runs the F01 test flow, without issuing a service receipt', async () => {
  const { buildLab } = await import('../src/world/lab.ts')
  const lab = buildLab(new Group())
  const ready = { view: 'lab', ...getService({ ...createLesson(), step: 2 }), parameters: true, authorization: true }
  lab.update(0, ready)
  assert.match(visible(lab), /待验收/)
  const passed = { ...ready, passed: true, attempt: 'both' }
  lab.update(0, passed)
  assert.match(visible(lab), /验收通过/)
  assert.match(visible(lab), /他人记录已拦截/)
  assert.match(visible(lab), /回归测试通过.*待上线审批/)
  assert.doesNotMatch(visible(lab), /已受理|已保留备案顺序|已上线|模拟环境/)
  const own = lab.node.getObjectByName('F01-flow')
  const extra = lab.node.getObjectByName('F02-flow')
  const gateX = lab.targets.find(target => target.id === 'authorization').center[0]
  assert.ok(own.position.x < gateX)
  lab.update(4, passed)
  const stopped = extra.position.x
  lab.update(4.5, passed)
  assert.ok(own.position.x > gateX && extra.position.x < gateX)
  assert.equal(extra.position.x, stopped)
  lab.update(5, { ...ready, parameters: false, authorization: false })
  assert.doesNotMatch(visible(lab), /验收通过|F01-flow|已部署/)
})

test('Only inspected evidence unlocks replay; the incident adds F02 to the return path', () => {
  const system = buildSystem(new Group())
  const path = { query: true, intake: true, emergency: false, label: '线上服务' }
  function play(playback, inspected, phase, time = 0) {
    system.update(time, path, {
      view: 'system', ...getService(createLesson()), playback, inquiry: { inspected, phase },
    }, '尚未发号')
    return visible(system)
  }
  const all = [0, 1, 2]
  assert.doesNotMatch(play('incident', [0], 'boundary'), /F02|return-F01/)
  assert.doesNotMatch(play('incident', [0], 'incident'), /F02|return-F01/)
  assert.doesNotMatch(play('incident', all, 'boundary'), /return-F01|return-F02/)
  const normal = play('normal', all, 'incident')
  assert.match(normal, /return-F01/)
  assert.doesNotMatch(normal, /F02|结论已复核/)
  const incident = play('incident', all, 'incident')
  assert.match(incident, /return-F01/)
  assert.match(incident, /return-F02/)
  assert.doesNotMatch(incident, /结论已复核/)
  const f02 = system.node.getObjectByName('return-F02')
  const x = f02.position.x
  assert.match(play('incident', all, 'confirmed', 0.5), /结论已复核/)
  assert.ok(f02.position.x < x, 'Return travels from storage towards the browser')
  const reference = play('normal', all, 'confirmed')
  assert.match(reference, /正常回传/)
  assert.doesNotMatch(reference, /F02|结论已复核/)
  assert.doesNotMatch(play('incident', [], 'boundary'), /F02|return-F01/)
})
