import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aiRules } from '../server/ai.mjs'
import { courseRules } from '../src/course/rules.ts'
import { createSession, readReply, civicDesigns, linkedStage } from '../src/practiceProtocol.ts'

const frame = {}
const origin = 'http://127.0.0.1:5173'
const context = { caseId: 8, person: 'WA-03', plan: 'B', initial: '不应离开课堂', score: 100 }
const result = { type: 'wanan:practice-result:v1', caseId: 8, person: 'WA-03', plan: 'B', mask: 7 }

test('从实战端返回科技馆时保留案 8，同屏旧书签仍进入城市全景', () => {
  const stage = new URL('http://127.0.0.1:5338/#ai-stage')
  assert.equal(linkedStage(stage, '', origin), false)
  assert.equal(linkedStage(stage, origin + '/', origin), true)
  assert.equal(linkedStage(stage, origin + '1/', origin), false)
  stage.search = '?source=practice'
  assert.equal(linkedStage(stage, '', origin), true)
})

test('同屏实战只传本案、代号、抉择和唯一轮次，保留部署子路径', () => {
  const session = createSession(`${origin}/school?other=x#old`, context)
  const url = new URL(session.href)
  assert.equal(url.origin + url.pathname, origin + '/school/practice/8')
  assert.equal(url.hash, '')
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    source: 'wanan', person: 'WA-03', plan: 'B', run: session.run,
  })
  assert.match(session.run, /^[\da-f-]{36}$/)
  assert.notEqual(createSession(origin, context).run, session.run)
  assert.equal(createSession(origin, { ...context, person: '不可外发的真实学号' }), null)
  assert.equal(createSession('data:text/plain,other', context), null)
})

test('同源的其他窗口、错误代号、跨案、过期轮次和无效防线不能带回课堂', () => {
  const session = createSession(origin, context)
  const data = { ...result, run: session.run }
  const event = { origin, source: frame, data }
  assert.equal(readReply(session, frame, event), 7)
  assert.equal(readReply(session, frame, { ...event, source: {} }), null)
  assert.equal(readReply(session, frame, { ...event, origin: origin + '1' }), null)
  assert.equal(readReply(session, null, { ...event, source: null }), null)
  for (const mismatch of [
    { run: 'expired' }, { person: 'WA-01' }, { caseId: 9 }, { plan: 'A' }, { type: 'other' },
    { mask: '1' }, { mask: -1 }, { mask: 8 }, { mask: 2.5 },
  ]) assert.equal(readReply(session, frame, { ...event, data: { ...data, ...mismatch } }), null)
  const close = { type: 'wanan:practice-close:v1', run: session.run }
  assert.equal(readReply(session, frame, { ...event, data: close }), 'close')
  assert.equal(readReply(session, frame, { ...event, data: { ...close, run: 'expired' } }), null)
})

test('医保案例仅接收双防线组合，0 是有效的未配置对照组', () => {
  const session = createSession(origin, { ...context, caseId: 7 })
  const accept = mask => readReply(session, frame, {
    origin, source: frame, data: { ...result, caseId: 7, run: session.run, mask },
  })
  assert.equal(accept(4), null)
  assert.equal(accept(7), null)
  assert.deepEqual([0, 1, 2, 3].map(mask => civicDesigns[accept(mask)]), ['', 'parameters', 'authorization', 'both'])
})

test('七个通用案例：采纳只替换本轮配置，必须再次现场验证', () => {
  for (const id of [1, 2, 3, 4, 5, 6, 9]) {
    const rules = courseRules(id)
    const adopt = { type: 'adopt', mask: 6 }
    let r = rules.newRound()
    assert.equal(rules.apply('student', r, adopt), 409)
    for (const bit of [1, 2, 4]) r = rules.apply('student', r, { type: 'see', bit })
    r = rules.apply('student', r, { type: 'initial' })
    r = rules.apply('teacher', r, { type: 'next' })
    r = rules.apply('student', r, { type: 'plan', plan: 'B' })
    r = rules.apply('student', r, { type: 'decision' })
    r = rules.apply('teacher', r, { type: 'next' })
    r = rules.apply('student', r, { type: 'test', mask: 0 })
    assert.ok(rules.valid(r))
    assert.equal(rules.apply('teacher', r, adopt), 403)
    assert.equal(rules.apply('student', rules.apply('teacher', r, { type: 'pause' }), adopt), 409)
    assert.equal(rules.apply('student', r, { ...adopt, mask: 8 }), 400)
    const changed = rules.apply('student', r, adopt)
    assert.deepEqual(changed, { ...r, lesson: { ...r.lesson, mask: 6, tested: false } })
    assert.equal(rules.apply('teacher', changed, { type: 'next' }), 409)
  }
})

test('案 8：证据核对前拒绝采纳，核对后仍须原题复测', () => {
  let r = aiRules.newRound()
  for (const id of ['terminal', 'east', 'record']) r = aiRules.apply('student', r, { type: 'see', id })
  r = aiRules.apply('student', r, { type: 'initial' })
  r = aiRules.apply('teacher', r, { type: 'next' })
  r = aiRules.apply('student', r, { type: 'plan', plan: 'layered' })
  r = aiRules.apply('student', r, { type: 'decision' })
  r = aiRules.apply('teacher', r, { type: 'next' })
  const adopt = { type: 'adopt', mask: 7 }
  assert.ok(aiRules.valid(r))
  assert.equal(aiRules.apply('student', r, adopt), 409)
  r = aiRules.apply('student', r, { type: 'evidence', id: 1, answer: 'premise' })
  assert.equal(aiRules.apply('student', r, adopt), 409)
  r = aiRules.apply('student', r, { type: 'evidence', id: 2, answer: 'invented' })
  r = aiRules.apply('student', r, { type: 'test', layers: 0 })
  assert.equal(aiRules.apply('teacher', r, adopt), 403)
  assert.equal(aiRules.apply('student', aiRules.apply('teacher', r, { type: 'pause' }), adopt), 409)
  assert.equal(aiRules.apply('student', r, { ...adopt, mask: -1 }), 400)
  const changed = aiRules.apply('student', r, adopt)
  assert.deepEqual(changed, { ...r, lesson: { ...r.lesson, layers: 7, tested: false } })
  assert.equal(aiRules.apply('teacher', changed, { type: 'next' }), 409)
})
