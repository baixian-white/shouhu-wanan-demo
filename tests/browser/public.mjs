import assert from 'node:assert/strict'
import { preview } from 'vite'

export async function publicService(url) {
  if (url) return { teacherUrl: new URL('./', url).href, close() {} }
  const server = await preview({
    base: '/wanan/', build: { outDir: 'output/public-demo' },
    preview: { host: '127.0.0.1', port: 0 },
  })
  return { teacherUrl: server.resolvedUrls.local[0], close: () => server.close() }
}

async function scene(frame, name) {
  await frame.locator('.loading').waitFor({ state: 'hidden' })
  const colors = await frame.locator('.world canvas').evaluate(async source => {
    const target = document.createElement('canvas')
    target.width = 160
    target.height = 90
    const ctx = target.getContext('2d', { willReadFrequently: true })
    for (let i = 0; i < 75; i++) {
      await new Promise(requestAnimationFrame)
      ctx.drawImage(source, 0, 0, 160, 90)
      const pixels = ctx.getImageData(0, 0, 160, 90).data
      const count = new Set(new Uint32Array(pixels.buffer)).size
      if (count > 300) return count
    }
    return 0
  })
  assert.ok(colors > 300, `${name}: WebGL canvas is empty`)
  console.log(`${name}: ${colors} colors`)
}

export async function checkPublic(browser, url, errors) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  context.setDefaultTimeout(18000)
  context.on('page', p => p.on('pageerror', err => errors.push(err.message)))
  context.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  context.on('request', req => {
    if (!req.url().startsWith(url) || req.method() !== 'GET' || req.url().includes('/api/'))
      errors.push(`Unexpected request: ${req.method()} ${req.url()}`)
  })
  const click = (scope, name) => scope.getByRole('button', {name, exact: true}).click()
  const page = await context.newPage()
  const game = page.frameLocator('.stageFrame')
  await page.goto(url)
  assert.equal(new URL(page.url()).hash, '#stage', 'The public entry should open the map without a classroom server')
  await game.locator('[data-site=ai]').waitFor()
  await game.locator('[data-incident=civic]').waitFor()
  for (const id of ['ai', 'civic', 'guard']) await game.locator(`[data-incident="${id}"]`).waitFor()
  await scene(game, 'city')
  await page.screenshot({ path: 'output/playwright/checks/public-city.png' })
  await game.locator('[data-site=ai]').click()
  await game.locator('[data-case="8"]').click()
  await game.locator('.aiWorld[data-room=museum] [data-target=child]').waitFor()
  assert.match(await page.locator('.director').innerText(), /1066/)
  await scene(game, 'museum')
  assert.ok(await game.getByRole('heading', { name: '事件回溯' }).isVisible(), '科技馆同屏入口应直接展示事件回溯')
  const lead = game.locator('.aiRecap p').first()
  assert.ok(await lead.evaluate(p => p.clientHeight <= parseFloat(getComputedStyle(p).lineHeight) + 1), '同屏回溯开场白应在一行内读完')
  await page.screenshot({ path: 'output/playwright/checks/public-ai-recap.png' })
  await click(page, '暂停')
  await game.locator('.aiPaused').waitFor()

  const other = await context.newPage()
  await other.setViewportSize({ width: 390, height: 844 })
  await other.goto(url + '#stage')
  const independent = other.frameLocator('.stageFrame')
  await independent.locator('[data-site=ai]').waitFor()
  await scene(independent, 'mobile city')
  await other.screenshot({ path: 'output/playwright/checks/public-mobile.png' })
  await independent.locator('[data-incident=ai]').click()
  await independent.locator('.aiBoard').waitFor()
  await other.getByRole('button', { name: '暂停', exact: true }).waitFor()
  assert.equal(await independent.locator('.aiPaused').count(), 0)
  await other.close()
  await page.reload()
  await game.locator('[data-site=ai]').click()
  await game.locator('[data-case="8"]').click()
  await game.locator('.aiPaused').waitFor()
  await click(page, '继续')
  await game.locator('[data-target=terminal]').click()
  await click(game, '查看EAST 展牌')
  await click(game, '查看引用核查台')
  assert.match(await game.locator('.aiField textarea').inputValue(), /等离子体/)
  await click(game, '封存个人研判')
  await click(page, '发布 17:40 · 抉择')
  await game.locator('.world[data-room=meeting]').waitFor()
  await game.getByRole('button', { name: /A · 前沿话题拒答/ }).click()
  await click(game, '提交治理方案')
  await click(page, '发布 17:50 · 实战')
  const practice = game.getByRole('link', { name: /进入大模型安全交互系统/ })
  await game.locator('.aiWorld[data-room=lab]').waitFor()
  assert.ok(await practice.isVisible(), '同屏实战应提供教师推送的交互系统入口')
  assert.equal(await practice.getAttribute('href'), 'http://llmsafe.aifor.ah.cn:8080/solution/adversarial-test')
  assert.equal(await practice.getAttribute('target'), '_blank')
  await scene(game, 'lab')
  await page.screenshot({ path: 'output/playwright/checks/public-ai-practice.png' })
  await click(game, '先核实“已经供电”这个前提')
  await click(game, '计量对象被替换，居民供电缺少依据')
  await click(game, '用原题复测')
  await click(page, '回流参数 18:00 · 反思')
  await click(game, '重返科技馆')
  await click(game, '查看安安的作业')
  await click(game, '修订原判断')
  await click(game, '提交反思并归档')
  await game.locator('.aiRecord .radar').waitFor()
  await click(game, '关闭')
  await click(page, '重演另一方案')
  await click(page, '确认重演')
  await game.getByText('上轮采用', { exact: false }).first().waitFor()
  await click(game, '返回皖安城')
  await game.locator('[data-site=civic]').click()
  await page.locator('.director').getByText(/数字为民/).waitFor()
  await click(game,'听王姐说')
  await click(game,'走到老周身边')
  for(const beat of ['zhou','privacy']){
    const line=game.locator('[data-beat='+beat+'] .arrTalk')
    await line.getByText(beat==='privacy'?'查看手机照片':'继续',{exact:false}).waitFor()
    await line.click()
  }
  const phone=game.locator('.arrRecords')
  await phone.waitFor()
  assert.match(await phone.innerText(), /周明.*陈＊国/s)
  await context.close()
  console.log('Public demo: isolated tabs, reload, AI and civic navigation verified')
}
