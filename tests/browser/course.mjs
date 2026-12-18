import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { startClassroom } from '../../server/start.mjs'
import { stories } from '../../src/course/stories.ts'
import { publicService } from './public.mjs'

const out = 'output/playwright/checks'
const diagnostics = 'output/playwright/diagnostics'
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const click = (scope, name) => button(scope, name).click()
const text = (scope, phrase) => scope.getByText(phrase, { exact: false }).first().waitFor()
const mode = process.argv[2]
const hosted = mode === 'public'
await Promise.all([out, diagnostics].map(dir => mkdir(dir, { recursive: true })))

async function checkScene(game, mobile, name) {
  const canvas = game.locator('.world canvas')
  const colors = await canvas.evaluate(async source => {
    const sample = document.createElement('canvas')
    sample.width = 180
    sample.height = 110
    const ctx = sample.getContext('2d', { willReadFrequently: true })
    for (let i = 0; i < 75; ++i) {
      await new Promise(requestAnimationFrame)
      ctx.drawImage(source, 0, 0, sample.width, sample.height)
      const pixels = ctx.getImageData(0, 0, sample.width, sample.height)
      const count = new Set(new Uint32Array(pixels.data.buffer)).size
      if (count > 300) return count
    }
    return 0
  })
  assert.ok(colors > 300, `${name} 的三维画布为空`)
  assert.equal(await game.locator('.aiStops, .aiFallback, .storage').count(), 0, name)
  const view = await canvas.boundingBox()
  const board = await game.locator('.aiBoard').boundingBox()
  const gap = mobile ? board.y - view.y - view.height : board.x - view.x - view.width
  assert.ok(Math.abs(gap) <= 1, `${name} 现场与工作台应紧贴且无遮挡`)
  assert.equal(await game.locator('.aiHeader .progress span').count(), 4)
  assert.equal(await game.locator('.aiHeader [aria-current=step]').count(), 1)
  assert.equal(await game.locator('.world .hotspot').count(), 5)
  assert.ok(await game.locator('.world .hotspot:visible').count() > 0, `${name} 缺少可点击的三维对象`)
}

async function checkLayout(scope, label) {
  const errors = await scope.locator('body').evaluate(body => {
    const selectors = 'h1,h2,h3,button,dialog,.aiBoard,.aiHeader,.aiRecap,.courseTrial,.speakerBubble,.director,.objectList'
    return [...body.querySelectorAll(selectors)].filter(el => {
      const box = el.getBoundingClientRect()
      if (!box.width || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden') return false
      // The tail is drawn outside the bubble. Measure overflow on its text, not on the arrow.
      const content = el.querySelector(':scope > .storySpeech') ?? el
      return box.x < -1 || box.right > innerWidth + 1 || content.scrollWidth > content.clientWidth + 2
    }).map(el => [el.className, el.textContent.slice(0, 24)])
  })
  assert.deepEqual(errors, [], `${label} 不能溢出屏幕`)
}

async function exercise(browser, mobile) {
  const app = hosted ? await publicService() :
    await startClassroom({ studentPort: 0, teacherPort: 0, storePath: null })
  const prefix = hosted ? 'public' : mobile ? 'mobile' : 'desktop'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const context = await browser.newContext({
    viewport, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1.5,
  })
  const errors = []
  const page = await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1' && !(hosted && url.pathname.startsWith('/api/'))) return route.continue()
    errors.push(`非预期请求 ${url.origin}${url.pathname}`)
    return route.abort()
  })
  const game = page.frameLocator('.stageFrame')
  const board = game.locator('.aiBoard')
  const publish = page.locator('.director .primary.wide')
  let label = `${prefix}-course`
  async function shot(name, scene = false) {
    const tag = `${label}-${name}`
    if (scene) await board.evaluate(el => { el.scrollTop = 0 })
    await page.mouse.move(1, 1)
    await page.waitForTimeout(540)
    if (scene) await checkScene(game, mobile, tag)
    await checkLayout(page, tag)
    if (await page.locator('.stageFrame').isVisible()) await checkLayout(game, tag)
    const png = await page.screenshot({ path: `${out}/${tag}.png`, scale: 'device' })
    assert.equal(png.readUInt32BE(16), viewport.width * (mobile ? 2 : 1.5))
  }
  async function pick(id) {
    const target = game.locator(`[data-target="${id}"]`)
    if (await target.isVisible()) {
      if (mobile) await target.tap()
      else await target.click()
    } else {
      await click(game, '现场对象')
      await game.locator(`[data-object="${id}"]`).click()
    }
  }
  async function room(kind) {
    await game.locator(`.world[data-room="${kind}"] .hotspot:visible`).first().waitFor()
    await game.locator('.loading').waitFor({ state: 'hidden' })
  }
  async function materials(story, checked) {
    await click(board, '随案资料')
    const reader = game.getByRole('dialog', { name: '随案资料' })
    if (!checked) {
      await text(reader, story.source.title)
      await click(reader, '知识要点')
      await text(reader, story.principle.title)
    }
    await click(reader, '核查记录')
    const records = reader.locator('pre')
    assert.deepEqual(await records.allTextContents(), checked ? story.evidence.map(e => e.record) : [])
    assert.equal(await reader.getByText('尚未核对', { exact: true }).count(), checked ? 0 : 3)
    await click(reader, '关闭')
    await reader.waitFor({ state: 'detached' })
  }
  async function download(scope, csv) {
    const [file] = await Promise.all([
      page.waitForEvent('download'), click(scope, csv ? '导出 CSV 成绩单' : '导出 TXT 报告'),
    ])
    assert.match(file.suggestedFilename(), csv ? /案9-WA-01-量化成绩单\.csv$/ : /案9-WA-01-成长评估报告\.txt$/)
    const data = await readFile(await file.path(), 'utf8')
    assert.equal(data[0], '\uFEFF', '导出文件使用 UTF-8 BOM')
    return data
  }
  async function review(story) {
    const feedback = '小苏的两次提问均须单独核对，请补充误拦申诉的处理时限。'
    await click(page, '返回教师控制台')
    const desk = page.locator('.deskReview')
    await text(desk, '待复核')
    const total = Number(await desk.getByTestId('auto-score').innerText())
    const scores = await desk.locator('.scoreTable tbody strong').allTextContents()
    assert.equal(scores.length, 4)
    assert.equal(total, Math.round(scores.reduce((sum, value) => sum + Number(value), 0) / 4))
    await desk.getByLabel('总分调整').press('ArrowLeft')
    await desk.getByLabel('复核评语').fill(feedback)
    await click(desk, '确认复核')
    await text(desk, `已复核 · ${total - 1} 分`)
    if (!mobile) await shot('teacher')
    const csv = await download(desk, true)
    assert.ok(csv.includes(`,${total},"已复核",-1,${total - 1},${total - 1},`))
    await click(page, '同屏演示')
    await room('return')
    await click(game, '成长档案')
    const archive = game.getByRole('dialog', { name: '成长档案' })
    await text(archive, feedback)
    assert.equal(Number(await archive.getByTestId('final-score').innerText()), total - 1)
    assert.equal(await download(archive, true), csv, '同屏学生档案与教师成绩单应一致')
    const txt = await download(archive, false)
    assert.ok(txt.includes(`当前得分：${total - 1} 分`))
    assert.ok(txt.includes(`上轮：${story.goodPlan} · ${story.outcomes.good.status}`))
    for (const value of [story.title, 'WA-01', story.outcomes.bad.status, '已复核', feedback,
      '法治意识', '职业伦理', '社会责任', '家国担当', '智能初评结果须经教师复核']) {
      assert.ok(csv.includes(value) && txt.includes(value), `两种报告应包含：${value}`)
    }
    await click(archive, '关闭')
  }
  async function track(story, replay = false) {
    const choice = story.goodPlan
    const result = replay ? story.outcomes.bad : story.outcomes.good
    await room('meeting')
    const selected = board.locator(`[data-plan="${choice}"]`)
    if (replay) {
      await text(board, '上轮')
      assert.ok(await selected.isDisabled(), '双轨重演不可再次选用上轮方案')
    } else {
      await selected.click()
    }
    await button(board, '提交小组方案').waitFor()
    await shot(replay ? 'replay' : 'meeting', true)
    await click(board, '提交小组方案')
    await publish.click()
    await room('lab')
    if (!replay) {
      const switches = board.getByRole('switch')
      assert.equal(await switches.count(), 3)
      for (const control of await switches.all()) {
        if (await control.getAttribute('aria-checked') === 'false') await control.click()
      }
      await board.locator('[role=switch][aria-checked=true]').nth(2).waitFor()
    }
    await click(board, '验证当前方案')
    await text(board.locator('.courseTrial'), result.status)
    await shot(replay ? 'retest' : 'lab', true)
    if (story.id === 9 && !replay) {
      await click(page, '匿名投屏')
      await button(page, '退出投屏').waitFor()
      assert.doesNotMatch(await page.locator('body').innerText(), /WA-\d{2}|教师控制台/)
      await shot('projection')
      await click(page, '退出投屏')
      await room('lab')
    }
    await publish.click()
    await room('return')
    await text(board, result.status)
    await shot(replay ? 'dual' : 'return', true)
    await click(board, `回访${story.voices[0].name}`)
    await click(board, replay ? '修订原判断' : '保留原判断')
    await click(board, '提交反思并归档')
    const archive = game.getByRole('dialog', { name: '成长档案' })
    await archive.locator('.radar').waitFor()
    await text(archive, '待教师复核')
    assert.equal(await archive.locator('.scoreTable tbody tr').count(), 4)
    assert.ok(await button(archive, '导出 CSV 成绩单').isEnabled())
    if (story.id === 9 || story.id === 1) await shot(replay ? 'archive-replay' : 'archive')
    await click(archive, '关闭')
    await archive.waitFor({ state: 'detached' })
  }
  try {
    await page.goto(`${app.teacherUrl}#stage`)
    const picker = game.getByRole('group', { name: '课程阶梯' })
    const seen = []
    for (let i = 0; i < 3; ++i) {
      await picker.getByRole('button').nth(i).click()
      await game.locator('.notice:visible').nth(2).waitFor()
      const alerts = game.locator('.notice')
      assert.equal(await alerts.count(), 3)
      const ids = (await alerts.allTextContents()).map(value => Number(value.match(/案\s*(\d)/)?.[1]))
      seen.push(...ids)
      await shot(`tier-${i + 1}`)
    }
    assert.deepEqual(seen, [1,2,3,4,5,6,7,8,9])
    for (const story of Object.values(stories)) {
      label = `${prefix}-case-${story.id}`
      await game.locator('nav button').filter({ hasText: '事件中心' }).click()
      await game.locator('[data-case="9"]').waitFor()
      const list = game.locator('[data-case]')
      assert.deepEqual(await list.evaluateAll(nodes => nodes.map(n => Number(n.dataset.case))), seen)
      const row = game.locator(`[data-case="${story.id}"]`)
      assert.ok((await row.innerText()).includes(story.title))
      await row.click()
      await room('site')
      await board.getByRole('heading', { name: '事件回溯' }).waitFor()
      assert.ok((await board.locator('.aiRecap').innerText()).includes(story.voices[0].name))
      assert.ok(await publish.isDisabled(), '未封存初判时不能抢跑')
      await shot('site', true)
      await pick('witness')
      await text(game.locator('.speakerBubble'), story.voices[0].name)
      await shot('witness')
      await materials(story, false)
      if (!mobile || story.id === 9) {
        for (const id of ['first', 'second', 'third']) {
          await pick(id)
          await game.locator(`[data-target="${id}"].marked`).waitFor({ state:'attached' })
        }
        await materials(story, true)
        await click(board, '封存个人初判')
        await publish.click()
        await track(story)
        if (story.id === 9) {
          await click(page, '重演另一方案')
          await click(page, '确认重演')
          await track(story, true)
          await review(story)
        }
      }
      await click(game, '返回皖安城')
      await picker.waitFor()
      console.log(`${label}: ${mobile && story.id !== 9 ? '入口与人物对白' : '四步演练及归档'}完成`)
    }
    await game.locator('nav button').filter({ hasText: '事件中心' }).click()
    for (const id of seen) {
      const archived = id === 9 || (!mobile && id <= 6)
      await text(game.locator(`[data-case="${id}"]`), archived ? '已归档' : '突发告警')
    }
    console.log(`${prefix}: 教师复核、CSV/TXT 导出与九案独立状态一致`)
    assert.deepEqual(errors, [])
  } catch (error) {
    await page.screenshot({path:`${diagnostics}/${label}.png`})
    console.error(label, errors)
    throw error
  } finally {
    await context.close()
    await app.close()
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  if (mode !== 'mobile') await exercise(browser, false)
  if (mode !== 'desktop' && !hosted) await exercise(browser, true)
} finally {
  await browser.close()
}
