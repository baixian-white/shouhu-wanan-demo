import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startClassroom } from '../server/start.mjs'
import { newRound } from '../src/round.ts'

async function open(t, storePath = null) {
  const app = await startClassroom({ storePath, studentPort: 0, teacherPort: 0, production: true })
  t.after(() => app.close())
  const read = async (url) => (await fetch(`${url}api/class`)).json()
  assert.equal((await read(app.teacherUrl)).studentUrl, app.studentUrl)
  assert.equal((await read(app.studentUrl)).studentUrl, undefined)
  const client = (url) => async (type, value, expected = 200) => {
    const { epoch, round } = await read(url)
    if (!type) return round
    const response = await fetch(`${url}api/class`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: new URL(url).origin },
      body: JSON.stringify({ epoch, step: round.lesson.step, paused: round.lesson.paused,
        action: type === 'example' ? { type, field: value } : { type, value } }),
    })
    assert.equal(response.status, expected, `${type} at step ${round.lesson.step}`)
    return (await response.json()).round
  }
  return { student: client(app.studentUrl), teacher: client(app.teacherUrl) }
}

test('Two presentations are independent and neither endpoint can disable demo mode', async (t) => {
  const demo = await open(t)
  const second = await open(t)
  for (const room of [demo, second]) {
    for (const client of [room.student, room.teacher]) {
      assert.equal((await client()).demo, true)
      await client('patch', { demo: false }, 403)
    }
  }
  await demo.student('patch', { accepted: true })
  await demo.student('example', 'diagnosisDraft', 403)
  await demo.teacher('example', 'initialDraft', 403)
  await demo.teacher('pause')
  await demo.student('example', 'initialDraft', 403)
  assert.deepEqual(await second.student(), newRound())
  assert.deepEqual(await second.teacher(), newRound())
  await second.student('patch', { person: 'WA-15' })
  assert.equal((await demo.student()).person, 'WA-01')
  assert.equal((await demo.teacher()).lesson.paused, true)
})

test('A saved demo draft survives restart and incompatible files are never overwritten', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'wanan-demo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'round.json')
  const { student } = await open(t, file)
  const { initialDraft } = await student('patch', { accepted: true })
  assert.ok(initialDraft.fact)
  const edited = { ...initialDraft, fact: '保留本人的描述', unknown: '' }
  await student('patch', { initialDraft: edited })
  const incompatible = join(dir, 'incompatible.json')
  const snapshot = JSON.parse(await readFile(file, 'utf8'))
  snapshot.round.demo = false
  await writeFile(incompatible, JSON.stringify(snapshot))
  await assert.rejects(open(t, incompatible), /未覆盖/)
  assert.deepEqual(JSON.parse(await readFile(incompatible, 'utf8')), snapshot)
  const restored = await open(t, file)
  assert.deepEqual((await restored.student()).initialDraft, edited)
})

test('Each draft opens at its own stage, stays private, and never submits itself', async (t) => {
  const { student, teacher } = await open(t)
  const empty = newRound()
  const accepted = await student('patch', { accepted: true })
  assert.equal(accepted.lesson.initial, null)
  await student('example', 'initialDraft')
  assert.deepEqual((await teacher()).initialDraft, empty.initialDraft)
  assert.match(accepted.initialDraft.fact, /市民甲.*M01.*现场.*告警.*M02/)
  assert.doesNotMatch(accepted.initialDraft.fact, /来电|已确认|SQL/)
  await student('initial', accepted.initialDraft)
  await student('example', 'initialDraft', 403)
  await student('scope', 'limited')
  await student('inspect', 0)
  assert.deepEqual((await student('inspect', 1)).diagnosisDraft, empty.diagnosisDraft)
  const inspected = await student('inspect', 2)
  assert.equal(inspected.lesson.diagnosis, null)
  assert.deepEqual((await teacher()).diagnosisDraft, empty.diagnosisDraft)
  assert.equal(inspected.diagnosisDraft.kind, 'both')
  const diagnosis = { kind: 'display', reason: '我的独立研判。' }
  await student('patch', { diagnosisDraft: diagnosis })
  assert.deepEqual((await student('inspect', 0)).diagnosisDraft, diagnosis)
  await student('diagnosis', diagnosis)
  await teacher('reveal')
  await teacher('next')

  const choice = await student()
  assert.equal(choice.lesson.decision, null)
  assert.deepEqual((await teacher()).teamDraft, empty.teamDraft)
  const { teamDraft } = choice
  assert.equal(teamDraft.plan, 'query')
  assert.ok(teamDraft.reason && teamDraft.cost)
  const edited = { ...teamDraft, reason: '保留小组讨论结果', plan: 'all' }
  const switched = await student('patch', { teamDraft: edited })
  assert.equal(switched.teamDraft.reason, edited.reason)
  assert.notEqual(switched.teamDraft.cost, teamDraft.cost)
  await student('decision', switched.teamDraft)
  await teacher('next')
  await student('design', 'both')
  assert.equal((await student('check')).bulletinDraft, '')
  const recorded = await student('relief')
  assert.equal(recorded.lesson.bulletin, '')
  assert.equal((await teacher()).bulletinDraft, '')
  assert.match(recorded.bulletinDraft, /尚未发号.*线下应急复核.*医保窗口.*回告/)
  assert.doesNotMatch(recorded.bulletinDraft, /M04-01|已受理|已保留备案顺序/)
  await student('bulletin', recorded.bulletinDraft)
  await teacher('next')
  const closing = await student()
  assert.equal(closing.lesson.revision, '')
  assert.equal((await teacher()).reflection, '')
  assert.equal(closing.stance, '保留')
  assert.match(closing.reflection, /未核准.*已登记线下应急复核/)
  assert.doesNotMatch(closing.reflection, /来电|保障急诊结算/)
  await student('revision', `${closing.stance}原判断：${closing.reflection}`)
  const archived = await teacher()
  assert.equal(archived.reviewed, false)
  assert.ok(archived.feedbackDraft)
  assert.equal((await student()).feedbackDraft, '')

  await teacher('replay')
  const replay = await student()
  assert.equal(replay.demo, true)
  assert.equal(replay.teamDraft.plan, 'query')
  assert.ok(replay.teamDraft.reason && replay.teamDraft.cost)
  assert.equal(replay.bulletinDraft, '')
  assert.equal(replay.reflection, '')
  assert.equal((await teacher()).feedbackDraft, '')
  await student('decision', { ...replay.teamDraft, verified: true, reason: '独立通道', cost: '无法查询' })
  await teacher('next')
  await student('check')
  const issued = await student('issue')
  assert.ok(issued.bulletinDraft.includes(issued.lesson.receipt.id))
  assert.match(issued.bulletinDraft, /已保留备案顺序.*不代表审批通过.*医保窗口.*回告/)
  await student('design', 'both')
  await student('bulletin', issued.bulletinDraft)
  await teacher('next')
  const { reflection } = await student()
  assert.match(reflection, /独立受理.*备案顺序.*结算/)
  assert.doesNotMatch(reflection, /来电|保障急诊结算/)
  await teacher('reset')
  assert.deepEqual(await student(), empty)
  assert.deepEqual(await teacher(), empty)
})
