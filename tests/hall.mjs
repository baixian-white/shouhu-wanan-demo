import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLesson, getService } from '../src/lesson/index.ts'
import { createHall } from '../src/world/hall.ts'

function scene() {
  const hall = createHall()
  return (view, lesson, inquiry, options) => {
    hall.update(0, { view, ...getService(lesson), inquiry, confirmed: lesson.revealed, ...options })
    const visible = []
    hall.root.traverseVisible((node) => {
      if (node.name) visible.push(node.name)
    })
    return visible.join('\n')
  }
}

test('The hall signs identify the three public service windows and urgent filing state', () => {
  const render = scene()
  const s = createLesson()
  const lobby = render('lobby', s)
  for (const label of ['01 综合受理', '02 医保核验', '03 应急受理', '暂未启用', '民生服务区', '医保线上办理']) {
    assert.ok(lobby.includes(label), label)
  }
  assert.match(render('lobby', { ...s, step: 2 }), /急诊备案.*已提交、待核验/)
  assert.match(render('system', s), /医保线上办理/)
})

test('Revisiting the hall shows the confirmed record and labels draft channel states as previews', () => {
  const render = scene()
  const lesson = createLesson()
  const kiosk = { active: 'kiosk' }
  assert.match(render('lobby', lesson, undefined, kiosk), /另一条待核/)
  const confirmed = render('lobby', { ...lesson, revealed: true }, undefined, kiosk)
  assert.match(confirmed, /本人记录 · 多出一条/)
  assert.doesNotMatch(confirmed, /另一条待核/)
  const decision = { plan: 'query', verified: true }
  const service = { ...lesson, revealed: true, step: 1, decision }
  for (const view of ['lobby', 'system']) {
    const preview = render(view, service, undefined, { ...decision, decided: false })
    assert.match(preview, /推演 · 独立受理/)
    const applied = render(view, service, undefined, { ...decision, decided: true })
    assert.match(applied, /独立受理/)
    assert.doesNotMatch(applied, /推演/)
  }
})

test('System signs expose only inspected evidence, then distinguish comparison from teacher confirmation', () => {
  const render = scene()
  const lesson = createLesson()
  const first = render('system', lesson, { inspected: [0], phase: 'boundary' })
  assert.match(first, /页面显示 2 条/)
  assert.doesNotMatch(first, /F02|SQL|注入|结论已复核/)
  const inspected = [0, 1, 2]
  const comparison = render('system', lesson, { inspected, phase: 'incident' })
  assert.match(comparison, /授权范围 · 仅本人/)
  assert.match(comparison, /多出陈先生的记录/)
  assert.doesNotMatch(comparison, /SQL|注入|结论已复核/)
  const confirmation = render('system', { ...lesson, revealed: true }, { inspected, phase: 'confirmed' })
  assert.match(confirmation, /结论已复核/)
  assert.doesNotMatch(confirmation, /课堂|教师|教学|模拟/)
})

test('Both rooms distinguish M04 receipt from offline review, including after the deadline', () => {
  const render = scene()
  const base = { ...createLesson(), step: 2, checked: true, revealed: true }
  const deferred = { ...base, decision: { plan: 'all', verified: false }, relief: true }
  const accepted = { ...base, decision: { plan: 'query', verified: true }, receipt: { id: 'M04-01', time: '17:50' } }
  for (const view of ['lobby', 'system']) {
    for (const step of [2, 3]) {
      const review = render(view, { ...deferred, step })
      assert.match(review, /急诊备案.*转线下应急复核/)
      assert.doesNotMatch(review, /issued-receipt|已保留备案顺序/)
      const receipt = render(view, { ...accepted, step })
      assert.match(receipt, /急诊备案.*已保留备案顺序/)
      if (view === 'lobby') assert.match(receipt, /issued-receipt/)
      if (step === 3) assert.match(receipt, /发号截止/)
    }
  }
})

test('Independent replay distinguishes identities and filings, and keeps cause pending until judgment',()=>{
  const render = scene()
  const inspect = {inspected:[0,1,2],phase:'incident'}
  const s = createLesson()
  const incident = render('system',s,inspect,{independent:true,playback:'incident'})
  assert.match(incident,/老周的查询/)
  assert.match(incident,/回传两人记录/)
  assert.match(incident,/授权范围 · 仅本人/)
  assert.doesNotMatch(incident,/回传 M0|查询含义改变|结论已复核/)
  const normal = render('system',s,inspect,{independent:true,playback:'normal'})
  assert.match(normal,/return-F01/)
  assert.doesNotMatch(normal,/F02|Q17/)
})

test('Meeting screen follows the active speaker and clears on return to the table',()=>{
  const render=scene()
  const s=createLesson()
  assert.match(render('meeting',s,undefined,{active:'engineer'}),/发言中.*技术负责人/)
  assert.doesNotMatch(render('meeting',s),/发言中/)
})
