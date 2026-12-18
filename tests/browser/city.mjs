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
  assert.equal(await frame.locator('.notice').count(), 3, '同阶三条事件应同时可见')
  await frame.locator('[data-site=ai]').waitFor()
  const alerts = frame.locator('.cityAlerts')
  const placement = await alerts.evaluate(el => {
    const panel = el.getBoundingClientRect()
    const map = el.closest('.world').getBoundingClientRect()
    const rows = [...el.querySelectorAll('.notice')].map(row => row.getBoundingClientRect())
    return {
      top: panel.top - map.top, right: map.right - panel.right, width: panel.width,
      stacked: rows.every((row, i) => row.left === rows[0].left && row.width === rows[0].width &&
        (!i || row.top >= rows[i-1].bottom - 1) && row.bottom <= panel.bottom),
    }
  })
  assert.ok(placement.top >= 0 && placement.top <= 30 && placement.right >= 0 && placement.right <= 30 &&
    placement.width <= 340 && placement.stacked, `事件通知须位于地图右上角并纵向排列：${JSON.stringify(placement)}`)
  const overlaps = await frame.locator('.world').evaluate(world => {
    const items = [...world.querySelectorAll('.mapTools,.mapCredit,.cityAlerts,.place,.compass,.weather')]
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
  await button(alerts, '收起事件通知').click()
  assert.equal(await alerts.locator('.notice:visible').count(), 0)
  assert.ok((await alerts.boundingBox()).height <= 50)
  await button(alerts, '展开事件通知').click()
  assert.equal(await alerts.locator('.notice:visible').count(), 3)
  assert.equal(await alerts.locator('.tierPicker [aria-pressed=true]').innerText(), '第三阶')
  await frame.locator('nav button').filter({hasText:'成长档案'}).click()
  const archive = frame.getByRole('dialog',{name:'成长档案'})
  const selector = archive.getByRole('combobox',{name:'选择案例档案'})
  await selector.waitFor({timeout:3000})
  assert.equal(await selector.locator('option').count(), 9)
  for (const [id, heading] of [[1,'加急来电'],[5,'病历屏'],[8,'1066秒'],[9,'案 9'],[7,'医保线上办理']]) {
    await selector.selectOption(String(id))
    await archive.locator('.aiRecord .metaLine').filter({hasText:heading}).waitFor()
    assert.equal(await archive.locator('.aiRecord').count(), 1)
  }
  await button(archive,'关闭').click()
  if (width <= 740) {
    const tabs = frame.getByRole('group',{name:'课程阶梯'}).getByRole('button')
    for (const [tier,sites] of [['0',['security','university','hospital']],['1',['ev','hospital']],['2',['civic','ai']]]) {
      await tabs.nth(Number(tier)).click()
      await page.waitForTimeout(1100)
      for (const site of sites) {
        const mark = frame.locator(`[data-site="${site}"]`)
        assert.ok(await mark.isVisible(), `${width}: 当前阶梯的 ${site} 应可见`)
        assert.ok(await mark.evaluate(el => {
          const b = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(b.x+b.width/2, b.y+b.height/2))
        }), `${site} 应可点击`)
      }
      await page.screenshot({path:`${dir}/city-${width}-tier-${Number(tier)+1}.png`})
    }
  }
}

async function caseLayout(frame, width, id) {
  const header = frame.locator('.aiHeader')
  assert.equal(await header.locator('.progress span').count(), 4, `${id}: 顶栏应有四步进度`)
  assert.equal(await header.locator('[aria-current=step]').count(), 1)
  await button(header, '返回皖安城').waitFor()
  await button(header, '成长档案').waitFor()
  const board = frame.getByRole('complementary', { name: '行动工作台' })
  await board.getByRole('heading', { name: '事件回溯' }).waitFor()
  await button(board, '随案资料').waitFor()
  assert.equal(await frame.locator('.aiStops').count(), 0, '不保留底部对象栏')
  const list = button(frame, '现场对象')
  await list.click()
  await button(frame.getByRole('group', { name: '现场对象' }), id === 'ai' ? '安安' : '市民甲').waitFor()
  await list.click()
  const canvas = frame.locator('.world canvas')
  const rect = async loc => Object.values(await loc.boundingBox()).map(Math.round)
  const layout = await Promise.all([header, canvas, list, board, header.locator('.progress'), frame.locator('.aiTools')].map(rect))
  const [, [x, y, w, h], , [bx, by, bw]] = layout
  if (width <= 800) assert.ok(Math.abs(by - y - h) <= 1 && bw === w, '手机工作台须紧贴场景下方')
  else assert.ok(Math.abs(bx - x - w) <= 1 && by === y, '桌面工作台不得遮挡画布')
  await button(frame, '收起工作台').click()
  await board.waitFor({ state: 'hidden' })
  const expanded = await canvas.boundingBox()
  assert.ok(width <= 800 ? expanded.height > h : expanded.width > w)
  await button(frame, '展开工作台').click()
  await board.waitFor()
  return layout
}

async function checkSites(page, game, width) {
  const tabs = game.getByRole('group',{name:'课程阶梯'}).getByRole('button')
  for (const [tier, site, ids] of [
    [0,'security',[1]], [0,'university',[2]], [0,'hospital',[3,5]], [1,'ev',[4,6]], [2,'ai',[8,9]],
  ]) {
    await tabs.nth(tier).click()
    await game.locator(`[data-site="${site}"][data-current=true]`).click()
    if (ids.length === 1) {
      const scene = game.locator('.world[data-room=site]')
      await scene.locator('[data-target=witness]').waitFor({ state:'attached', timeout:5500 })
      assert.match(await game.locator('.aiHeader').innerText(), new RegExp(`案${ids[0]}`))
      await button(game, '返回皖安城').click()
    } else {
      const rows = game.locator('.drawer [data-case]')
      await rows.first().waitFor()
      assert.deepEqual(await rows.evaluateAll(list => list.map(el => Number(el.dataset.case))),ids)
      await page.waitForTimeout(1000)
      if (site === 'ai') await page.screenshot({path:`${dir}/${width > 740 ? 'desktop' : 'mobile'}-ai.png`})
      await button(game,'返回城市全景').click()
    }
    await tabs.nth(tier).waitFor()
    await page.waitForTimeout(1000)
  }
}

async function checkCompactMaps(page, game) {
  const original = page.viewportSize()
  const tabs = game.getByRole('group', { name: '课程阶梯' }).getByRole('button')
  for (const [width,height] of [[1024,660],[768,1024],[768,640],[600,720],[320,568]]) {
    await page.setViewportSize({width,height})
    for (let tier = 0; tier < 3; tier++) {
      await tabs.nth(tier).click()
      await page.waitForTimeout(width <= 740 ? 600 : 180)
      const obscured = await game.locator('.place[data-current=true]').evaluateAll(labels =>
        labels.filter(el => {
          const box = el.getBoundingClientRect()
          return !el.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2))
        }).map(el => el.dataset.site))
      assert.deepEqual(obscured, [], `${width}×${height} 第${tier+1}阶地标须可点击`)
    }
  }
  await page.setViewportSize(original)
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
    if (stage) await checkCompactMaps(page, game)
    if (stage || width === 390) await checkSites(page, game, width)
    if (stage) {
      assert.doesNotMatch(await page.locator('.director').innerText(), /最后的三十分钟|确认并发布调查结论/)
      await page.waitForTimeout(4100)
      assert.equal(await game.locator('.notice:visible').count(), 3)
    }
    let layout
    for (const id of ['ai', 'civic']) {
      const label = game.locator(`[data-site=${id}]`)
      await label.waitFor()
      const r = await label.boundingBox()
      const x = r.x + r.width / 2
      const y = r.y + r.height + (mobile ? 28 : 44)
      if (mobile) await page.touchscreen.tap(x,y)
      else await page.mouse.click(x,y)
      const ai = id === 'ai'
      if (ai) await game.locator('[data-case="8"]').click()
      await game.locator(ai ? '.aiWorld[data-room=museum] [data-target=child]' : '.inside[data-room=lobby] [data-target=citizen]').waitFor()
      if (stage) assert.match(await page.locator('.director').innerText(), ai ? /1066/ : /数字为民/)
      await page.waitForTimeout(700)
      const current = await caseLayout(game, width, id)
      if (layout) assert.deepEqual(current, layout, `${width}: 切换案例时应保持相同的布局`)
      layout = current
      await page.waitForTimeout(750)
      await page.screenshot({path: `${dir}/case-${width}-${id}.png`})
      await button(game, '成长档案').click()
      const archive = game.getByRole('dialog', { name: '成长档案' })
      await button(archive, '关闭').click()
      await archive.waitFor({ state: 'detached' })
      await game.getByRole('heading', { name: '事件回溯' }).waitFor()
      await button(game, '返回皖安城').click()
      await game.locator('[data-site=ai]').waitFor()
      await page.waitForTimeout(950)
    }
    await game.locator('[data-incident=ai]').click()
    await game.locator('.aiWorld[data-room=museum] [data-target=child]').waitFor()
    console.log(`city ${width}x${height}: tier alerts, building picks, return, AI notice OK`)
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
