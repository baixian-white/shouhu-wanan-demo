// node --experimental-strip-types tests/browser/practice.mjs [mobile] [all]
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { startClassroom } from '../../server/start.mjs'
import { stories } from '../../src/course/stories.ts'

const root = fileURLToPath(new URL('../../../llmsafety-ui/', import.meta.url))
const out = fileURLToPath(new URL('../../output/playwright/checks/', import.meta.url))
const mobile = process.argv.includes('mobile')
const label = mobile ? 'practice-mobile' : 'practice-desktop'
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const click = (scope, name) => button(scope, name).click()
const shot = (page, name) => page.screenshot({ path: join(out, `${label}-${name}.png`) })

async function checkLayout(page) {
  const overflow = await page.locator('.wa-practice').evaluate(root =>
    [...root.querySelectorAll('h1,h2,h3,button,a,.wa-row,.wa-task,.wa-identity,.wa-actions')].filter(el =>
      el.clientWidth && (el.scrollWidth > el.clientWidth + 2 || el.getBoundingClientRect().right > innerWidth + 1)
    ).map(el => `${el.className}: ${el.textContent.slice(0, 24)}`))
  assert.deepEqual(overflow, [])
}

async function checkNotebook(page) {
  const alias = page.getByLabel('切换本机守护者代号')
  await alias.selectOption('WA-03')
  await page.getByRole('navigation').getByText('实验报告').click()
  await page.getByText('选定第 1 轮 · 原题已纠正').waitFor()
  await checkLayout(page)
  await alias.selectOption('WA-02')
  await page.getByText('暂无情景实战报告').waitFor()
  await page.getByRole('navigation').getByText('实战中心').click()
  await click(page, '第三阶')
  assert.equal(await page.locator('.wa-task').count(), 3)
  await page.getByLabel('搜索任务').fill('医保')
  await page.locator('.wa-task').click()
  await click(page, '运行复测')
  const choose = button(page, '选定此方案')
  for (const toggle of await page.getByRole('switch').all()) await toggle.click()
  assert.ok(await choose.isDisabled(), '配置改变应撤销待提交的旧结果')
  await click(page, '运行复测')
  await choose.click()
  await page.getByText('查看实验报告').click()
  await page.reload()
  await page.getByText('选定第 2 轮 · 双防线技术验收通过').waitFor()
  await checkLayout(page)
  await shot(page, 'report')
  const [file] = await Promise.all([page.waitForEvent('download'), click(page, '导出报告')])
  const report = await readFile(await file.path(), 'utf8')
  assert.match(report, /第 2 轮 · 暂停异常查询 · 参数化查询、服务端权限隔离/)
  assert.doesNotMatch(report, /WA-03|1066/)
  await click(page, '打开 AI 助手小安')
  await page.getByRole('tab', { name: '学习轨迹' }).click()
  await page.getByText('案 07 · 双防线技术验收通过').waitFor()
  await click(page, '收起小安')
  await page.getByRole('navigation').getByText('成长档案').click()
  await page.locator('.record').waitFor()
  await checkLayout(page)
}

async function checkCourseCases(context, service) {
  const page = await context.newPage()
  const student = page.frameLocator('iframe.stageFrame')
  const board = student.locator('.aiBoard')
  const advance = page.locator('.director .primary.wide')
  for (const story of Object.values(stories)) {
    await page.goto(`${service.teacherUrl}#case-${story.id}-stage`)
    await click(board, `听听${story.voices[0].name}`)
    for (const clue of story.evidence) await click(board, `核对${clue.name}`)
    await click(board, '封存个人初判')
    await advance.click()
    await board.locator(`[data-plan="${story.goodPlan}"]`).click()
    await click(board, '提交小组方案')
    await advance.click()
    await click(board, '进入实战平台')
    const frame = student.locator('iframe[title="实战平台"]')
    const lab = frame.contentFrame()
    const labels = story.actions.map(a => a.label)
    await lab.getByRole('switch').first().waitFor()
    assert.deepEqual(await lab.getByRole('switch').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label'))), labels)
    for (const label of labels) await lab.getByRole('switch', { name: label, exact: true }).click()
    await click(lab, '运行复测')
    await click(lab, '选定并带回情景')
    await frame.waitFor({ state: 'detached' })
    await click(board, '采纳防线配置')
    await board.getByRole('switch', { checked: true }).nth(2).waitFor()
    assert.ok(await advance.isDisabled())
    await click(board, '验证当前方案')
    await board.locator('.courseTrial').getByRole('heading', { name: `第 1 次验证 · ${story.outcomes.good.status}`, exact: true }).waitFor()
    await advance.click()
    await button(board, `回访${story.voices[0].name}`).waitFor()
    console.log(`案 ${story.id}: 防线顺序、方案回传、现场验证及反思入口通过`)
  }
  await page.close()
}

async function exercise(context, service, practiceUrl) {
  const home = await context.newPage()
  await home.goto(practiceUrl)
  const school = home.getByRole('img', { name: '安徽大学', exact: true })
  await school.evaluate(image => image.decode())
  await home.getByText('莫让屠龙少年成为恶龙', { exact: true }).waitFor()
  assert.ok(await school.isVisible())
  for (const [role, username, url] of [
    ['教师', 'teacher1', service.teacherUrl],
    ['学生', 'student1', service.studentUrl],
    ['演示', 'yanshi', `${service.teacherUrl}#stage`],
  ]) {
    await click(home, `${role}登录`)
    await home.locator('input[name="username"]').fill(username)
    await home.getByLabel('密码', { exact: true }).fill('123456')
    await click(home, '登录')
    const scene = home.getByRole('link', { name: '进入情景平台', exact: true })
    assert.equal(await scene.getAttribute('href'), url)
    assert.equal(await home.getByRole('link', { name: '思政案例库', includeHidden: true }).count(), 0)
    if (role !== '演示') {
      await click(home, `${role} ${username}，账号菜单`)
      await click(home, '退出登录')
    }
  }
  await home.getByRole('link', { name: '进入实战平台', exact: true }).click()
  await home.waitForURL(practiceUrl + 'practice')
  await home.locator('.wa-task').last().waitFor()
  assert.equal(await home.locator('.wa-task').count(), 9)
  await home.locator('.wa-scene').evaluate(img => img.decode())
  await checkLayout(home)
  await shot(home, 'home')
  const [teacher] = await Promise.all([
    context.waitForEvent('page'),
    home.getByRole('link', { name: '进入情景平台', exact: true }).click(),
  ])
  await teacher.waitForURL(url => url.origin === new URL(service.teacherUrl).origin && url.hash === '#ai-stage')
  const student = teacher.frameLocator('iframe.stageFrame')
  const canvas = student.locator('.world canvas')
  await canvas.waitFor()
  const moving = await canvas.evaluate(async source => {
    const sample = document.createElement('canvas')
    sample.width = 160
    sample.height = 96
    const ctx = sample.getContext('2d', { willReadFrequently: true })
    let first
    for (let i = 0; i < 75; i++) {
      await new Promise(requestAnimationFrame)
      ctx.drawImage(source, 0, 0, 160, 96)
      const pixels = new Uint32Array(ctx.getImageData(0, 0, 160, 96).data.buffer)
      if (new Set(pixels).size < 300) continue
      if (first && pixels.some((p, n) => p !== first[n])) return true
      first = pixels
    }
    return false
  })
  assert.ok(moving, '科技馆三维场景应正确显示并持续更新')
  await student.getByLabel('守护者代号').selectOption('WA-03')
  await click(student, '听听安安')
  for (const name of ['皖知终端', 'EAST 展牌', '引用核查台']) await click(student, `查看${name}`)
  await click(student, '封存个人研判')
  await click(teacher, '发布 17:40 · 抉择')
  await student.getByRole('button', { name: /B · 分层事实核验/ }).click()
  await click(student, '提交治理方案')
  assert.equal(await button(student, '进入实战平台').count(), 0)
  await click(teacher, '发布 17:50 · 实战')
  await click(student, '先核实“已经供电”这个前提')
  await click(student, '计量对象被替换，居民供电缺少依据')
  await button(student, '用原题复测').waitFor()
  await click(student, '进入实战平台')

  const frame = student.locator('iframe[title="实战平台"]')
  const url = new URL(await frame.getAttribute('src'))
  assert.equal(url.origin + url.pathname, practiceUrl + 'practice/8')
  assert.equal(url.searchParams.get('person'), 'WA-03')
  assert.equal(url.searchParams.get('plan'), 'B')
  const lab = frame.contentFrame()
  for (const name of ['权威检索', '前提纠偏', '出处标注']) {
    const control = lab.getByRole('switch', { name, exact: true })
    if (!(await control.isChecked())) await control.click()
    await lab.getByRole('switch', { name, exact: true, checked: true }).waitFor()
  }
  await click(lab, '运行复测')
  const submit = button(lab, '选定并带回情景')
  await submit.scrollIntoViewIfNeeded()
  await shot(teacher, 'lab')
  await submit.click()
  await frame.waitFor({ state: 'detached' })
  await student.getByText('带回方案：权威检索、前提纠偏、出处标注').waitFor()
  const advance = button(teacher, '回流参数 18:00 · 反思')
  assert.ok(await advance.isDisabled(), '仅带回方案不能推进课堂')
  await click(student, '采纳防线配置')
  for (const name of ['知识层', '推理层', '输出层']) {
    await student.getByRole('switch', { name, exact: true, checked: true }).waitFor()
  }
  assert.ok(await advance.isDisabled(), '采纳参数不能替代现场复测')
  await click(student, '用原题复测')
  await student.locator('.aiTrial').getByText(/事实已纠偏/).waitFor()
  await advance.click()

  const result = student.locator('.aiComparison [data-live="true"]')
  await result.getByText('4/4', { exact: true }).waitFor()
  await result.getByText('3/3', { exact: true }).waitFor()
  await shot(teacher, 'reflection')
  await click(student, '重返科技馆')
  await click(student, '查看安安的作业')
  await student.getByRole('figure', { name: '安安的科学作业' }).getByText(/等离子体持续运行/).waitFor()
  await click(student, '修订原判断')
  await click(student, '提交反思并归档')
  await student.locator('.aiRecord .radar').waitFor()
  await teacher.close()
  await checkNotebook(home)
}

await mkdir(out, { recursive: true })
const host = createServer()
let service, practice, browser
try {
  // Bind the lab first so both projects know the other's origin before Vite reads their env.
  host.listen(0, '127.0.0.1')
  await once(host, 'listening')
  const practiceUrl = `http://127.0.0.1:${host.address().port}/`
  process.env.VITE_PRACTICE_URL = practiceUrl
  service = await startClassroom({ studentPort: 0, teacherPort: 0, storePath: null })
  process.env.VITE_SCENE_URL = service.teacherUrl
  process.env.VITE_SCENE_STUDENT_URL = service.studentUrl
  // Resolve the Vue project's icon collections from its own dependency tree.
  process.chdir(root)
  const vite = createRequire(join(root, 'package.json')).resolve('vite')
  const { createServer: createVite } = await import(pathToFileURL(vite))
  practice = await createVite({
    root, cacheDir: 'node_modules/.vite-practice-test', logLevel: 'warn',
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  host.on('request', practice.middlewares)
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
  })
  context.setDefaultTimeout(20000)
  const allowed = new Set([practiceUrl, service.teacherUrl, service.studentUrl].map(url => new URL(url).origin))
  await context.route('**/*', route =>
    allowed.has(new URL(route.request().url()).origin) ? route.continue() : route.abort())
  const errors = []
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)))
  await exercise(context, service, practiceUrl)
  if (process.argv.includes('all')) await checkCourseCases(context, service)
  assert.deepEqual(errors, [])
  console.log(`${label}: 案 8 研判、方案 B、跨端复测、现场采纳、教师回流与反思归档通过`)
} finally {
  await browser?.close()
  host.close()
  host.closeAllConnections()
  await Promise.all([practice?.close(), service?.close()])
}
