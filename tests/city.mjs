import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as layout from '../src/world/layout.ts'

test('六处地标的章节、人物及事件和三阶九案对应', () => {
  const chapters = ['第1—2章', '第3—4章', '第5—6章、第9章', '第7—8章、第10章', '第11章', '第12章及综合实践']
  const themes = [
    /预约平台.*隔离副本.*书面授权.*法治红线/, /助学金公示.*小周.*网络暴露面.*明文嗅探.*隐私.*通信秘密/,
    /协议攻击.*拥塞.*边界防护.*就医/, /加固.*恶意代码.*软件漏洞审查.*本地自主运维/,
    /一网通办.*医保线上办理.*越权.*急需就医结算/, /皖知.*人造太阳.*供电.*违规响应.*安安.*科学答案.*小苏/,
  ]
  layout.actOrder.forEach((id, i) => {
    const site = layout.plots.find(site => site.id === id)
    assert.ok(site.term.startsWith(chapters[i]))
    assert.match(site.summary, themes[i])
  })
})

test('Six unique parcels leave room for surrounding streets and river banks', () => {
  const plots = layout.plots
  assert.equal(new Set(plots.map((p) => p.id)).size, 6)
  for (const p of plots) {
    for (const q of plots) {
      if (p !== q) assert.ok(Math.abs(p.x - q.x) >= 29 || Math.abs(p.z - q.z) >= 25)
    }
    for (let x = p.x - 12; x <= p.x + 12; ++x) {
      assert.ok(Math.abs(p.z - layout.river(x)) > 17, `${p.id} at ${x}`)
    }
  }
})

test('A nearby marker cannot hide the active event or overlap it', () => {
  const projected = [
    { id: 'university', x: 240, y: 206, width: 120 },
    { id: 'civic', x: 230, y: 190, width: 145 },
    { id: 'hospital', x: 450, y: 190, width: 120 },
    { id: 'ai', x: 480, y: 190, width: 132 },
    { id: 'ev', x: 50, y: 20, width: 132 },
  ]
  const visible = layout.visibleLabels(projected, 700, 530)
  assert.ok(visible.includes('civic'))
  assert.ok(visible.includes('ai'))
  assert.ok(!visible.includes('hospital'))
  assert.ok(!visible.includes('university'))
  assert.ok(!visible.includes('ev'))
})

test('三阶九案按地点和周次选择，进度互不影响', async () => {
  const { newRound } = await import('../src/round.ts')
  const { newAiRound } = await import('../src/ai/lesson.ts')
  const { cityIncidents } = await import('../src/alerts.ts')
  const civic = newRound(), ai = newAiRound()
  const initial = cityIncidents(civic, ai)
  assert.deepEqual(initial.map(item => item.site), ['security','university','hospital','ev','hospital','ev','civic','ai','ai'])
  assert.deepEqual(initial.map(item => item.id), [1,2,3,4,5,6,7,8,9])
  assert.ok(initial.every(item => item.status === '突发告警'))
  assert.match(initial[6].title, /医保查询异常告警/)
  assert.match(initial[7].title, /1066秒/)
  assert.match(initial[7].summary, /皖知.*安安.*作业/)
  assert.match(initial[8].title + initial[8].summary, /R-07|剧本/)
  civic.lesson.revision = '反思归档'
  ai.lesson.step = 2
  assert.deepEqual(cityIncidents(civic, ai).slice(6).map(item => item.status), ['已归档', '处置中', '突发告警'])
  assert.equal(cityIncidents(civic, ai)[7].action, '继续实战')
  ai.lesson.reflection = '完成反思'
  assert.equal(cityIncidents(civic, ai).filter(item => item.status === '已归档').length, 2)
})
