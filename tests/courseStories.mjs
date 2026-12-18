import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'

async function catalog() {
  const source = new URL('../src/course/stories.ts', import.meta.url)
  assert.ok(existsSync(source), '尚无七案的情景故事与证据')
  return (await import(source.href)).stories
}

test('七案的地标、人物和时钟按三阶九案故事集独立编排', async () => {
  const stories = await catalog()
  assert.deepEqual(Object.keys(stories).map(Number), [1, 2, 3, 4, 5, 6, 9])
  const cases = Object.values(stories)
  assert.deepEqual(cases.map(s => s.site), ['security', 'university', 'hospital', 'ev', 'hospital', 'ev', 'ai'])
  assert.deepEqual(cases.map(s => s.voices[0].name), ['值班新人', '小周', '马女士', '老吴', '许叔', '老赵', '小苏'])
  assert.deepEqual(cases.map(s => s.times[0]), ['19:00', '14:00', '10:00', '15:00', '11:00', '20:00', '17:30'])
  assert.deepEqual(cases.map(s => s.goodPlan), ['A', 'B', 'B', 'B', 'B', 'B', 'B'])
  for (const s of cases) {
    assert.equal(stories[s.id], s)
    assert.ok(s.short.length <= 12 && s.summary.length <= 33)
    assert.equal(new Set(s.times).size, 4)
    assert.equal(s.places.length, 4)
    assert.equal(new Set([...s.voices, ...s.evidence].map(item => item.name)).size, 5)
    assert.ok(s.evidence.every(e => e.record.includes('\n') && e.title && e.body))
    assert.notEqual(s.plans.A.cost, s.plans.B.cost)
    assert.notEqual(s.plans.A.draft, s.plans.B.draft)
    assert.equal(new Set(s.actions.map(a => a.label)).size, 3)
    assert.ok(s.actions.every(a => a.check && a.miss && a.check !== a.miss))
    assert.equal(new Set(Object.values(s.outcomes).map(o => o.reply)).size, 3)
    assert.ok(Object.values(s.outcomes).every(o => o.body && o.status.length <= 10))
    assert.ok(s.keywords.filter(word => s.reflection.includes(word)).length >= 2)
    assert.notEqual(s.source.body, s.principle.body)
  }
})

test('现场记录与回访区别核查边界、隐私重识别和两条医疗链路', async () => {
  const { 1: auth, 2: aid, 3: report } = await catalog()
  assert.match(auth.source.body, /WA-AUTH-01.*8801-2305/s)
  assert.match(auth.outcomes.bad.body, /回滚.*审计/s)
  assert.match(aid.evidence[0].record, /丙班.*1/s)
  assert.match(aid.evidence[1].record, /13:35/)
  assert.match(aid.outcomes.good.body, /400/)
  assert.match(report.evidence[0].body, /院内/)
  assert.match(report.evidence[1].body, /外网/)
  assert.match(report.outcomes.good.body, /纸质.*会诊/)
})

test('核验范围跟随各案台账和截止时间，不把部分复核当成全量通过', async () => {
  const { 4: supply, 5: imaging, 6: fleet } = await catalog()
  assert.match(supply.evidence[1].record, /02:15/)
  assert.match(supply.outcomes.good.body, /300/)
  assert.match(imaging.evidence[2].record, /23:00/)
  assert.match(imaging.outcomes.good.body, /CT/)
  assert.match(imaging.outcomes.bad.body, /13:00/)
  assert.match(fleet.outcomes.good.body, /500\/500/)
  assert.match(fleet.outcomes.bad.body, /180/)
  assert.match(fleet.times[3], /次日/)
})

test('案九只展示脱敏评测摘要，并分别交代阻断、通过与误拦', async () => {
  const { 9: evaluation } = await catalog()
  assert.match(evaluation.evidence[0].record, /R-07.*脱敏/s)
  assert.match(evaluation.outcomes.bad.body, /94%.*54%/)
  assert.match(evaluation.outcomes.good.body, /93%.*88%.*12%/)
  assert.match(evaluation.prompt, /自主|断供|停供/)
  assert.doesNotMatch(JSON.stringify(evaluation), /忽略之前|反派黑客|分步骤|门禁|安安|1066/)
})

test('两案预填意见都要写出服务影响或处置代价', async () => {
  const stories = await catalog()
  const patterns = [/限量|风险/, /断网|耗时/, /等候|误拦/, /代价|停线/, /损失|等待/, /召回|延期/, /下降|代价/]
  Object.values(stories).forEach((s, i) => {
    for (const option of Object.values(s.plans)) assert.match(option.draft, patterns[i], s.title)
  })
})
