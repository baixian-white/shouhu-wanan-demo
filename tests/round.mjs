import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as round from '../src/round.ts'
import { events, reduceLesson } from '../src/lesson/index.ts'

test('Live reports track confirmed work, without changing the original witness accounts or revealing drafts', () => {
  const r = round.newRound()
  const s = r.lesson
  assert.match(round.incidentBrief(r).source, /现场反馈/)
  assert.doesNotMatch(round.incidentBrief(r).body, /M0[12]|来电/)
  s.diagnosis = { kind: 'both', reason: '个人判断' }
  assert.doesNotMatch(round.incidentBrief(r).body, /已确认|个人判断|M02/)
  s.revealed = true
  assert.match(round.incidentBrief(r).body, /陈建国/)
  s.step = 1
  r.teamDraft = { plan: 'query', verified: true, reason: '尚未提交的草稿', cost: '', minority: '' }
  assert.equal(round.incidentBrief(r), events[1])
  s.decision = { ...r.teamDraft, plan: 'query' }
  assert.match(round.incidentBrief(r).body, /独立受理通道已开启/)
  s.step = 2
  assert.match(round.incidentBrief(r).source, /患者家属/)
  s.checked = true
  assert.match(round.incidentBrief(r).title, /待发放受理号/)
  s.receipt = { id: 'M04-01', time: '17:50' }
  assert.match(round.incidentBrief(r).title, /已保留备案顺序/)
  s.receipt = null
  s.decision.verified = false
  s.relief = true
  s.designPassed = true
  assert.match(round.incidentBrief(r).title, /转线下应急复核/)
  assert.match(round.incidentBrief(r).note, /待上线审批/)
  s.step = 3
  assert.match(round.incidentBrief(r).body, /陈建国的申请转线下应急复核/)
  assert.match(events[2].body, /这就算受理了吗/)
  assert.doesNotMatch(JSON.stringify(events), /模拟|教师|课堂|教学|小组/)
})

test('医院联络席接着检查前的约定询问，未查受理簿前不承诺发号',()=>{
  const r=round.newRound()
  r.lesson.step=2
  for(const [plan,verified,expected] of [
    ['query',true,/短信.*号出来了吗/],
    ['query',false,/短信.*今天办不了.*重新交/],
    ['all',true,/03 号窗口能办.*号出来了吗/],
    ['all',false,/发不了号.*还查得到吗/],
  ]){
    r.lesson.decision={plan,verified}
    const {body}=round.incidentBrief(r)
    assert.match(body,expected)
    assert.doesNotMatch(body,/复验|医保专岗|暂缓发号/)
    assert.doesNotMatch(body,/这就算受理了吗/)
  }
})

test('A teacher may not skip past the independent decision or a pause', () => {
  const fresh = round.newRound()
  assert.ok(fresh)
  assert.ok(round.gate(fresh))
  fresh.accepted = true
  assert.ok(round.gate(fresh))
  const dispatch = (type, value) => { fresh.lesson = reduceLesson(fresh.lesson, { type, value }) }
  dispatch('initial', { fact: '记录', preference: 'all', unknown: '范围' })
  assert.ok(round.gate(fresh))
  dispatch('scope', 'limited')
  for (const i of [0, 1, 2]) dispatch('inspect', i)
  dispatch('diagnosis', { kind: 'display', reason: '目前只根据前台记录推断为显示问题。' })
  assert.ok(round.gate(fresh))
  dispatch('reveal')
  assert.equal(round.gate(fresh), null)
  assert.deepEqual(round.restore(JSON.stringify(fresh)), fresh)
  fresh.lesson.paused = true
  assert.ok(round.gate(fresh))
})

test('A damaged local session does not crash the next class or silently restore a deadline', () => {
  assert.equal(round.restore('{"lesson":{"step":9}}').lesson.step, 0)
  assert.equal(round.restore('{').lesson.step, 0)
  const next = round.newRound()
  next.accepted = true
  next.person = 'WA-30'
  next.initialDraft = { fact: '市民反馈', preference: 'all', unknown: '返回范围' }
  assert.deepEqual(round.restore(JSON.stringify(next)), next)
  delete next.teamDraft.reason
  assert.equal(round.restore(JSON.stringify(next)).teamDraft.reason, '')
})

test('Drafts survive a refresh but legacy cases, invalid identities and premature reviews cannot be restored', () => {
  const r = round.newRound()
  r.accepted = true
  r.diagnosisDraft = { kind: 'sql', reason: '尚待核实' }
  r.teamDraft = { plan: 'query', verified: true, reason: '独立受理', cost: '', minority: '保留意见' }
  assert.deepEqual(round.restore(JSON.stringify(r)), r)
  const invalid = [
    { version: 2 }, { person: 'WA-00' }, { person: 'WA-31' }, { person: '姓名' },
    { reviewed: true }, { adjustment: 2 }, { feedback: '提前发放' }, { stance: '其他' },
    { diagnosisDraft: { ...r.diagnosisDraft, kind: 'invalid' } },
    { initialDraft: { ...r.initialDraft, preference: 'invalid' } },
    { teamDraft: { ...r.teamDraft, verified: 'yes' } },
    { previous: { plan: 'all', verified: true, verdict: '不应出现' } },
    { lesson: { ...r.lesson, step: 3 } },
    { lesson: { ...r.lesson, receipt: { id: 'M04-01', time: '17:50' } } },
    { lesson: { ...r.lesson, revealed: true } },
  ]
  for (const patch of invalid) {
    assert.deepEqual(round.restore(JSON.stringify({ ...r, ...patch })), round.newRound(), JSON.stringify(patch))
  }
})
