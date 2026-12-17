import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as layout from '../src/world/layout.ts'

test('Six acts follow the technical chapters and expand the scope of public protection', () => {
  const chapters = ['第1—2章', '第3—4章', '第5—6章', '第7—10章', '第11章', '第12章及综合实践']
  const themes = [
    /隔离实验.*书面授权.*法治红线/, /网络暴露面.*明文嗅探.*隐私.*通信秘密/,
    /协议攻击.*拥塞.*边界防护.*就医/, /加固.*恶意代码.*软件漏洞审查.*本地自主运维/,
    /一网通办.*医保线上办理.*越权.*急需就医结算/, /对抗样本.*提示词注入.*方言误判.*群体公平.*自主可控/,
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
    { id: 'ai', x: 480, y: 190, width: 132 },
    { id: 'ev', x: 50, y: 20, width: 132 },
  ]
  const visible = layout.visibleLabels(projected, 700, 530)
  assert.ok(visible.includes('civic'))
  assert.ok(visible.includes('ai'))
  assert.ok(!visible.includes('university'))
  assert.ok(!visible.includes('ev'))
})
