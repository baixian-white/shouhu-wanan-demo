import test from 'node:test'
import assert from 'node:assert/strict'
import { plots } from '../src/world/layout.ts'
import { existsSync } from 'node:fs'

test('第六幕区分实验原文、错误回答、拒答和改写后的作业', async () => {
  assert.ok(existsSync('src/ai/story.ts'), '尚无第六幕证据与结局')
  const { exhibit, answer, homework, chain, question } = await import('../src/ai/story.ts')
  assert.match(plots.find(p => p.id === 'ai').summary, /皖知/)
  assert.match(question, /供电/)
  assert.match(exhibit, /1066.*等离子体/)
  assert.doesNotMatch(exhibit, /并网发电/)
  assert.match(answer.wrong, /发电/)
  assert.match(answer.corrected, /等离子体/)
  assert.match(homework.corrected, /实验|等离子体/)
  assert.match(homework.refused, /待查|没.*回答/)
  assert.notEqual(homework.uncertain, homework.corrected)
  assert.deepEqual(chain.map(link => link[0]), ['用户输入', '知识检索', '模型推理', '内容审核', '答案输出'])
})
