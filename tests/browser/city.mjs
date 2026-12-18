import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { startClassroom } from '../../server/start.mjs'

const dir = 'output/playwright/checks'
await mkdir(dir, { recursive: true })
const app = await startClassroom({ studentPort: 0, teacherPort: 0, storePath: null })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []
const button = (page, name) => page.getByRole('button', { name, exact: true })

async function checkMap(page, frame, width) {
  await frame.locator('[data-site=civic]').waitFor()
  await frame.locator('.loading').waitFor({ state: 'hidden' })
  assert.equal(await frame.locator('.notice').count(), 2, '两条事件应同时可见')
  await frame.locator('[data-site=ai]').waitFor()
  const overlaps = await frame.locator('.world').evaluate(world => {
    const items = [...world.querySelectorAll('.mapTools,.mapCredit,.notice,.place,.compass,.weather')]
      .filter(el => el.clientWidth && getComputedStyle(el).visibility !== 'hidden')
    return items.flatMap((el, i) => {
      const a = el.getBoundingClientRect()
      return items.slice(i + 1).filter(other => {
        const b = other.getBoundingClientRect()
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
      }).map(other => [el.className,other.className])
    })
  })
  assert.deepEqual(overlaps, [], `地图元素不应重叠 ${width}`)
  for (const id of ['civic','ai']) {
    const label = frame.locator(`[data-site=${id}]`)
    const notice = frame.locator(`[data-incident=${id}]`)
    assert.ok(await notice.isVisible())
    for (const target of [label, notice]) {
      const clear = await target.evaluate(el => {
        const r = el.getBoundingClientRect()
        return el.scrollWidth <= el.clientWidth + 1 && r.left >= 0 && r.right <= innerWidth &&
          r.top >= 0 && r.bottom <= innerHeight &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
      assert.ok(clear, `入口须无遮挡 ${id} ${width}`)
    }
  }
  await page.screenshot({path: `${dir}/city-${width}-alerts.png`})
}

async function run(width, height, stage) {
  const mobile = width <= 740
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1.5,
  })
  page.setDefaultTimeout(13500)
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const game = stage ? page.frameLocator('.stageFrame') : page
  try {
    await page.goto(stage ? `${app.teacherUrl}#ai-stage` : app.studentUrl)
    if (stage) await page.waitForURL('**/#stage')
    await checkMap(page, game, width)
    if (stage) {
      assert.doesNotMatch(await page.locator('.director').innerText(), /最后的三十分钟|确认并发布调查结论/)
      await page.waitForTimeout(4100)
      assert.equal(await game.locator('.notice:visible').count(), 2)
    }
    for (const id of ['ai', 'civic']) {
      const label = game.locator(`[data-site=${id}]`)
      await label.waitFor()
      const r = await label.boundingBox()
      const x = r.x + r.width / 2
      const y = r.y + r.height + (mobile ? 28 : 44)
      if (mobile) await page.touchscreen.tap(x,y)
      else await page.mouse.click(x,y)
      const ai = id === 'ai'
      await game.locator(ai ? '.aiWorld[data-room=museum] [data-target=child]' : '.inside[data-room=lobby] [data-target=citizen]').waitFor()
      if (stage) assert.match(await page.locator('.director').innerText(), ai ? /1066/ : /数字为民/)
      await button(game, ai ? '返回皖安城' : '城市全景').click()
      await game.locator('[data-site=ai]').waitFor()
      await page.waitForTimeout(950)
    }
    await game.locator('[data-incident=ai]').click()
    await game.locator('.aiWorld[data-room=museum] [data-target=child]').waitFor()
    console.log(`city ${width}x${height}: dual alerts, building picks, return, AI notice OK`)
  } catch (error) {
    await page.screenshot({path:`output/playwright/diagnostics/city-${width}.png`})
    throw error
  } finally {
    await page.close()
  }
}
try {
  await run(1366, 812, true)
  await run(390, 844, false)
  await run(320, 676, false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await app.close()
}
