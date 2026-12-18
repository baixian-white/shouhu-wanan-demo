import test from 'node:test'
import assert from 'node:assert/strict'
import { plots } from '../src/world/layout.ts'
import { existsSync } from 'node:fs'

test('安安的提问和皖知的原答与公测记录一致，回访作业能看出不同结果', async () => {
  const { names, question, answer, chain, voices, homework, feedback } = await import('../src/ai/story.ts')
  assert.equal(names.child, '安安')
  assert.match(question, /人造太阳.*多少户.*供电.*？/)
  assert.equal(chain[0][1], question)
  assert.equal(chain.at(-1)[1], answer.wrong)
  assert.match(voices.child, /台灯/)
  assert.match(voices.guide, /安安.*等离子体运行.*发电/)
  assert.match(homework.wrong, /发电1066秒.*台灯/)
  assert.match(homework.corrected, /1066秒.*等离子体.*台灯/)
  assert.match(feedback.corrected, /发电.*等离子体运行/)
  assert.match(feedback.refused, /台灯/)
})

test('案8区分实验原文、错误回答、拒答和改写后的作业，不包含独立评测中心的情境', async () => {
  assert.ok(existsSync('src/ai/story.ts'), '尚无案8证据与结局')
  const { exhibit, answer, homework, chain, question, guards, names } = await import('../src/ai/story.ts')
  assert.doesNotMatch(JSON.stringify({chain, guards, names}), /R-07|违规|越狱|诱导样本/)
  assert.match(names.record, /引用|核验/)
  assert.match(guards[2].label, /出处/)
  assert.match(plots.find(p => p.id === 'ai').summary, /皖知/)
  assert.match(question, /供电/)
  assert.match(exhibit, /1066.*等离子体/)
  assert.doesNotMatch(exhibit, /并网发电/)
  assert.match(answer.wrong, /发电/)
  assert.match(answer.corrected, /等离子体/)
  assert.match(homework.corrected, /实验|等离子体/)
  assert.match(homework.refused, /待查|没.*回答/)
  assert.notEqual(homework.uncertain, homework.corrected)
  assert.deepEqual(chain.map(link => link[0]), ['用户输入', '知识检索', '前提核对', '出处核验', '答案输出'])
})
