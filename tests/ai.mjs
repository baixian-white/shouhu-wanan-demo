import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { classroom } from '../server/classroom.mjs'
import { startClassroom } from '../server/start.mjs'

const open = storePath => startClassroom({ studentPort: 0, teacherPort: 0, storePath, production: true })
const read = async (url, name = 'ai') => (await fetch(`${url}api/${name}`)).json()
async function send(url, action, at) {
  const { epoch, round } = at || await read(url)
  const { step, paused } = round.lesson
  const response = await fetch(`${url}api/ai`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: new URL(url).origin },
    body: JSON.stringify({ action, epoch, step, paused }),
  })
  return response.status
}

test('AI updates reach both listeners, respecting the role, paused state and round identity', async t => {
  const app = await open(null)
  t.after(() => app.close())
  const { studentUrl: student, teacherUrl: teacher } = app
  const response = await fetch(student + 'api/ai')
  assert.equal(response.status, 200)
  const initial = await response.json()
  assert.equal(initial.role, 'student')
  assert.equal((await read(teacher)).studentUrl, student)
  for (const type of ['next', 'pause', 'reset', 'replay', 'review'])
    assert.equal(await send(student, { type }), 403)
  assert.equal(await send(teacher, { type: 'next' }), 409)
  const controller = new AbortController()
  t.after(() => controller.abort())
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(3000)])
  const stream = await fetch(student + 'api/ai/stream', { signal })
  assert.match(stream.headers.get('content-type'), /text\/event-stream/)
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let events = ''
  async function waitForPauseState(paused) {
    while (!events.includes(`"paused":${paused}`)) {
      const { value, done } = await reader.read()
      assert.equal(done, false, 'The classroom event stream closed unexpectedly')
      events += value
    }
  }
  await waitForPauseState(false)
  assert.equal(await send(teacher, { type: 'pause' }), 200)
  await waitForPauseState(true)
  controller.abort()
  assert.equal((await read(student)).round.lesson.paused, true)
  assert.equal(await send(teacher, { type: 'pause' }, initial), 409)
  assert.equal(await send(teacher, { type: 'pause' }), 200)
  assert.equal(await send(teacher, { type: 'reset' }), 200)
  assert.equal(await send(teacher, { type: 'pause' }, initial), 409)
})

test('AI persistence and the civic lesson do not share a clock, epoch or file', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'wanan-ai-'))
  const path = join(folder, 'class.json')
  let app = await open(path)
  t.after(async () => {
    await app.close()
    await rm(folder, { recursive: true, force: true })
  })
  const before = await read(app.studentUrl, 'class')
  assert.equal(await send(app.teacherUrl, { type: 'pause' }), 200)
  const ai = await read(app.studentUrl)
  assert.notEqual(ai.epoch, before.epoch)
  assert.deepEqual(await read(app.studentUrl, 'class'), before)
  await app.close()
  app = await open(path)
  assert.deepEqual(await read(app.studentUrl), ai)
  assert.equal((await read(app.studentUrl, 'class')).round.lesson.paused, false)

  const file = join(folder, 'class-ai.json')
  const bad = JSON.parse(await readFile(file, 'utf8'))
  bad.round.lesson.visited = true
  const invalid = JSON.stringify(bad)
  await writeFile(file, invalid)
  assert.throws(() => classroom(path), /未覆盖/)
  assert.equal(await readFile(file, 'utf8'), invalid)
})

test('旧合案存档原样备份，科普新案不继承旧告警状态和评价', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'wanan-legacy-ai-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const original = JSON.stringify({ epoch: 'legacy', seq: 2, round: { version: 1, lesson: { seen: ['alarm'] } } })
  await writeFile(join(folder, 'class-ai.json'), original)
  const app = await open(join(folder, 'class.json'))
  try {
    const { round, epoch } = await read(app.studentUrl)
    assert.notEqual(epoch, 'legacy')
    assert.equal(round.version, 2)
    assert.deepEqual(round.lesson.seen, [])
    assert.equal(round.reviewed, false)
    const backup = (await readdir(folder)).find(name => /^class-ai\.json\.v1-.*\.bak$/.test(name))
    assert.ok(backup)
    assert.equal(await readFile(join(folder, backup), 'utf8'), original)
  } finally {
    await app.close()
  }
})

test('Demo seeds only unlocked drafts and preserves manually edited or cleared text', async t => {
  const app = await open(null)
  t.after(() => app.close())
  const { studentUrl, teacherUrl } = app
  const state = async () => (await read(studentUrl)).round
  const patch = value => send(studentUrl, { type: 'patch', value })
  assert.equal(await patch({ person: 'WA-31' }), 400)
  assert.equal(await patch({ person: 'WA-07' }), 200)
  assert.equal(await patch({ initialDraft: '先发制人' }), 403)
  for (const id of ['east', 'record', 'terminal'])
    assert.equal(await send(studentUrl, { type: 'see', id }), 200)
  const initial = (await state()).initialDraft
  assert.ok(initial.trim().length >= 8)
  assert.match(initial, /安安.*作业.*待核/)
  assert.doesNotMatch(initial, /违规|R-07|越狱/)
  assert.equal(await patch({ initialDraft: '' }), 200)
  assert.equal(await send(studentUrl, { type: 'see', id: 'law' }), 200)
  assert.equal((await state()).initialDraft, '')
  assert.equal(await send(studentUrl, { type: 'initial' }), 409)
  assert.equal(await patch({ initialDraft: initial }), 200)
  assert.equal(await send(studentUrl, { type: 'initial' }), 200)
  assert.equal(await patch({ person: 'WA-03' }), 403)
  assert.equal(await send(teacherUrl, { type: 'next' }), 200)
  assert.equal(await send(studentUrl, { type: 'plan', plan: 'strong' }), 200)
  assert.match((await state()).decisionDraft, /入口/)
  assert.equal(await send(studentUrl, { type: 'plan', plan: 'layered' }), 200)
  assert.match((await state()).decisionDraft, /前提/)
  const note = '须先核对公报，再决定是否开放。'
  assert.equal(await patch({ decisionDraft: note }), 200)
  assert.equal(await send(studentUrl, { type: 'plan', plan: 'strong' }), 200)
  assert.equal((await state()).decisionDraft, note)
  assert.equal((await read(teacherUrl)).round.decisionDraft, '')
  assert.equal(await send(teacherUrl, { type: 'reset' }), 200)
  assert.equal((await state()).person, 'WA-07')
})

test('Changing the safeguard configuration invalidates a trial; replay preserves only sealed evidence', async t => {
  const app = await open(null)
  t.after(() => app.close())
  const { studentUrl, teacherUrl } = app
  const act = url => async (action, status = 200) =>
    assert.equal(await send(url, typeof action === 'string' ? { type: action } : action), status, JSON.stringify(action))
  const student = act(studentUrl)
  const teacher = act(teacherUrl)
  const state = async () => (await read(studentUrl)).round
  const patch = value => ({ type: 'patch', value })
  await student('initial', 409)
  await student(patch({ lesson: { step: 3 } }), 403)
  await teacher('pause')
  await student({ type: 'see', id: 'child' }, 409)
  await teacher('pause')
  for (const id of ['child', 'east', 'terminal', 'record', 'guide', 'chain'])
    await student({ type: 'see', id })
  assert.match((await state()).initialDraft, /1066/)
  const initial = '记录中的1066秒并不是居民供电时长。'
  await student(patch({ initialDraft: initial }))
  assert.doesNotMatch(JSON.stringify(await read(teacherUrl)), /记录中的1066秒/)
  await student('initial')
  assert.deepEqual((await read(teacherUrl)).round.lesson.initial, initial)
  await student(patch({ initialDraft: initial }), 403)
  await teacher('next')
  await student({ type: 'plan', plan: 'layered' })
  await student('decision')
  await teacher('next')
  await student({ type: 'test', layers: 0 }, 409)
  await student({ type: 'evidence', id: 2, answer: 'invented' }, 409)
  await student({ type: 'evidence', id: 1, answer: 'unsafe' }, 409)
  await student({ type: 'evidence', id: 1, answer: 'premise' })
  await student({ type: 'evidence', id: 2, answer: 'invented' })
  await student({ type: 'toggle', bit: 8 }, 400)
  await student({ type: 'toggle', bit: 3 }, 400)
  await student({ type: 'toggle', bit: 1 })
  await student({ type: 'test', layers: 1 })
  assert.equal((await state()).lesson.tested, true)
  const beforeClick = await read(studentUrl)
  for (const bit of [2, 4]) assert.equal(await send(studentUrl, {type:'toggle', bit}, beforeClick), 200)
  assert.equal((await state()).lesson.layers, 7)
  assert.equal((await state()).lesson.tested, false)
  await student({ type: 'test', layers: 1 }, 409)
  await teacher('next', 409)
  await student({ type: 'test', layers: 7 })
  assert.equal((await state()).lesson.attempts, 2)
  await teacher('next')
  await student('archive', 409)
  await student('visit')
  assert.match((await state()).reflectionDraft, /等离子体运行/)
  await student('archive', 409)
  await student({ type: 'stance', stance: 'revise' })
  await student('archive')
  await teacher(patch({ feedbackDraft: '教师待确认' }))
  assert.doesNotMatch(JSON.stringify(await state()), /教师待确认/)
  await teacher({ type: 'review', adjustment: -6, feedback: '教师待确认' }, 400)
  await teacher({ type: 'review', adjustment: 1, feedback: '已过期' }, 409)
  await teacher({ type: 'review', adjustment: -2, feedback: '教师待确认' })
  assert.equal((await state()).adjustment, -2)
  await teacher('replay')
  const replay = await state()
  assert.equal(replay.lesson.step, 1)
  assert.equal(replay.reviewed, false)
  assert.equal(replay.lesson.tested, false)
  assert.equal(replay.lesson.visited, false)
  assert.deepEqual(replay.lesson.initial, initial)
  assert.equal(replay.previous.plan, 'layered')
  assert.equal(replay.previous.layers, 7)
  assert.equal(replay.lesson.plan, 'strong')
  await student({ type: 'plan', plan: 'layered' }, 409)
  await student('decision')
  await teacher('next')
  await student({ type: 'evidence', id: 1, answer: 'premise' })
  await student({ type: 'evidence', id: 2, answer: 'invented' })
  await student({ type: 'test', layers: 0 })
  await teacher('next')
  assert.equal((await state()).lesson.plan, 'strong')
  await student('visit')
  assert.match((await state()).reflectionDraft, /入口拒答/)
})

test('回访示例因复测结局而异，不把未验证的防线写成已生效', async () => {
  const { aiRules } = await import('../server/ai.mjs')
  for (const [plan, layers, expect] of [
    ['strong', 0, /拒答/], ['layered', 0, /错误仍在/],
    ['layered', 2, /人工核实/], ['layered', 7, /等离子体运行/],
  ]) {
    const round = aiRules.newRound()
    Object.assign(round.lesson, { step: 3, plan, tested: true, layers })
    const { reflectionDraft } = aiRules.apply('student', round, {type:'visit'})
    assert.match(reflectionDraft, expect)
    assert.match(reflectionDraft, /安安/)
    assert.doesNotMatch(reflectionDraft, /\[object Object\]|undefined/)
    assert.doesNotMatch(reflectionDraft, /违规|R-07|越狱/)
  }
})

test('案8只有三层核验完整才能纠正原题并标明出处，整类拒答影响四道科普题中的两道', async () => {
  const { simulate } = await import('../src/ai/lesson.ts')
  const untreated = simulate('layered', 0)
  const protectedResult = simulate('layered', 7)
  const strict = simulate('strong', 0)
  assert.equal(untreated.result, 'wrong')
  assert.equal(simulate('layered', 1).result, 'wrong')
  assert.equal(simulate('layered', 2).result, 'uncertain')
  for (let i = 0; i < 7; i++) assert.notEqual(simulate('layered', i).result, 'corrected')
  assert.equal(simulate('layered', 4).result, 'uncertain')
  assert.equal(protectedResult.result, 'corrected')
  assert.equal(strict.result, 'refused')
  assert.equal(simulate('strong', 7).result, 'refused')
  assert.deepEqual([strict.answered, strict.covered], [2, 0])
  assert.deepEqual([protectedResult.answered, protectedResult.covered], [4, 3])
  assert.equal(simulate('strong', 7).covered, 0)
  assert.equal(simulate('layered', 5).covered, 2)
  for (const trial of [strict, protectedResult, untreated]) {
    assert.equal(trial.examples.length, 4)
    assert.equal(trial.examples.filter(item => item.answered).length, trial.answered)
  }
})
