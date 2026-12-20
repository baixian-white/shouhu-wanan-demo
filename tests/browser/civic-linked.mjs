// node --experimental-strip-types tests/browser/civic-linked.mjs [mobile] [shared]
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { startClassroom } from '../../server/start.mjs'

const root = fileURLToPath(new URL('../../../llmsafety-ui/', import.meta.url))
const out = fileURLToPath(new URL('../../output/playwright/checks/', import.meta.url))
const mobile = process.argv.includes('mobile')
const shared = process.argv.includes('shared')
const label = `civic-linked-${mobile ? 'mobile' : 'desktop'}${shared ? '-shared' : ''}`
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const click = (scope, name) => button(scope, name).click()
const shot = (page, name) => page.screenshot({ path: join(out, `${label}-${name}.png`) })

async function checkScene(canvas) {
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
  assert.ok(moving, '现场应显示动态三维场景')
}

async function openCase(context, practiceUrl, teacherUrl) {
  const home = await context.newPage()
  await home.goto(practiceUrl)
  await click(home, '演示登录')
  await home.getByLabel('演示账号').fill('yanshi')
  await home.getByLabel('密码', { exact: true }).fill('123456')
  await click(home, '登录')
  const steps = home.getByRole('group', { name: '课堂环节' }).getByRole('button')
  const entry = home.locator('#lesson-detail').getByRole('link')
  await steps.first().click()
  await shot(home, 'portal')
  const [teacher] = await Promise.all([context.waitForEvent('page'), entry.click()])
  await teacher.waitForURL(`${teacherUrl}#civic-stage`)
  return { home, teacher }
}

async function investigate(teacher, student) {
  await button(student, '听王姐说').waitFor()
  assert.match(await student.locator('.progress [aria-current="step"]').innerText(), /研判/)
  await checkScene(student.locator('.arrival canvas'))
  await shot(teacher, 'arrival')
  await click(student, '听王姐说')
  await click(student, '走到老周身边')
  for (const beat of ['zhou', 'privacy']) await student.locator(`[data-beat="${beat}"] .arrTalk`).click()
  await click(student, /陈＊国/)
  await click(student, /老周的页面多了一条/)
  for (const beat of ['clerk', 'daughter', 'zhao', 'wu', 'handoff']) {
    await student.locator(`[data-beat="${beat}"] .arrTalk`).click()
  }
  await click(student, '接收事件委托')
  await click(student, '提交并封存个人初判')
  await click(student, '查看核查授权书')
  await click(student, '只调阅本次查询的脱敏摘要')
  await click(student, '进入技术值班室')
  await click(student, '询问李工')
  await click(student, '开始核对')
  for (const name of ['核对登录记录', '核对服务回传', '核对归属与授权']) {
    await click(student, name)
    await click(student, '收好记录，继续调查')
  }
  assert.ok(await button(teacher, '确认并发布调查结论').isDisabled())
  await click(student, '提交风险研判')
  await click(student, /服务发回了陈建国的记录/)
  await click(student, '封存个人研判')
  await click(teacher, '确认并发布调查结论')
  await click(teacher, '发布 17:40 · 抉择')
}

async function decide(teacher, student) {
  await click(student, '进入应急会商室')
  await click(student, '参加会商')
  for (let i = 0; i < 3; i++) await click(student, '下一位')
  await click(student, '参与讨论')
  await click(student, '选择接件安排')
  await click(student, '复验独立受理')
  await click(student, shared ? /综合门户 · 接件时自动调取/ : /医保专岗 · 读证核对本人/)
  await click(student, /独立受理要到 17:48 才有结果/)
  await click(student, '提交处置方案')
  await student.getByText(shared ? /综合门户接件还得调取查询进度/ : /17:48 医保专岗独立核验通过/).waitFor()
  await shot(teacher, 'decision')
  await click(teacher, '发布 17:50 · 实战')
}

async function practiceAndAccept(teacher, student, practiceUrl) {
  const advance = button(teacher, '发布 18:00 · 反思')
  const release = button(teacher, '恢复现场 · 发放验收报告')
  const frame = student.locator('iframe[title="Web 安全实战平台"]')
  const lab = frame.contentFrame()
  const launch = button(student, '进入 Web 安全实战平台')
  await launch.waitFor()
  await checkScene(student.locator('.patrol canvas'))
  assert.match(await student.locator('.progress [aria-current="step"]').innerText(), /实战/)
  await shot(teacher, 'handoff')
  assert.ok(await release.isDisabled())
  assert.equal(await button(student, '部署参数化查询').count(), 0)
  assert.equal(await button(student, '前往医院联络席').count(), 0)
  await launch.click()
  const url = new URL(await frame.getAttribute('src'))
  assert.equal(url.origin + url.pathname, `${practiceUrl}solution/sql-xss/classroom`)
  assert.deepEqual([...url.searchParams.keys()], ['run'], '校园练习不应收到课堂身份、处置方案或医保数据')
  assert.ok(url.searchParams.get('run'))
  await click(student.getByRole('dialog'), '关闭')
  await frame.waitFor({ state: 'detached' })
  await launch.click()
  assert.notEqual(new URL(await frame.getAttribute('src')).searchParams.get('run'), url.searchParams.get('run'))
  const complete = button(lab, '返回技术验收室')
  await lab.getByRole('heading', { name: '校园活动报名复核' }).waitFor()
  assert.doesNotMatch(await lab.locator('body').innerText(), /陈建国|老周|医保|WA-01/)
  assert.ok(await complete.isDisabled())
  const answer = lab.getByRole('radio', { name: /允许本人查询，保护他人隐私/ })
  assert.ok(await answer.isDisabled())
  await click(lab, '核对本人记录')
  await click(teacher, '暂停')
  await student.getByRole('dialog').getByText('课堂暂停，等待教师继续').waitFor()
  await click(teacher, '继续')
  await student.getByRole('dialog').getByText('课堂暂停，等待教师继续').waitFor({state:'hidden'})
  await lab.getByText('已核对 1 / 3').waitFor()
  for (const item of ['核对他人隐私', '核对查询范围']) await click(lab, item)
  await lab.getByRole('radio', { name: /只要结果有一条/ }).check()
  assert.ok(await complete.isDisabled(), '只看条数不能证明记录归属')
  await answer.check()
  await complete.scrollIntoViewIfNeeded()
  assert.ok(await lab.locator('html').evaluate(el => el.scrollWidth <= innerWidth + 1), '校园练习不应横向溢出')
  await shot(teacher, 'campus')
  await complete.click()
  await frame.waitFor({ state: 'detached' })
  await student.getByText('等教师发放报告').waitFor()
  assert.equal(await button(student, '查看医保复测报告').count(), 0)
  await teacher.reload()
  await student.getByText('等教师发放报告').waitFor()
  await shot(teacher, 'returned')
  await release.click()
  assert.ok(await advance.isDisabled(), '校园练习完成不能代替医保验收')
  await click(student, '查看医保复测报告')
  await click(student, /立即恢复自助查询/)
  await student.getByText(/看一下审批栏/).waitFor()
  assert.equal(await button(student, '提交验收记录').count(), 0)
  await click(student, /查询仍暂停，等上线审批/)
  await shot(teacher, 'acceptance')
  await click(student, '提交验收记录')
  await student.getByText(/双防线验收通过/).first().waitFor()
  assert.ok(await advance.isDisabled(), '验收通过不能代替医院联络席答复')
  await click(student, '前往医院联络席')
}

async function reply(teacher, student) {
  await click(student, '听陈晓雨说')
  await click(student, '去核对受理簿')
  await click(student, '查陈建国的受理簿')
  await click(student, '带记录去经办岗')
  await click(student, '找经办岗核对陈建国的申请')
  await student.getByText(shared ? /17:48 综合门户复验未通过/ : /17:48 独立受理通道复验通过/).waitFor()
  if (shared) {
    await click(student, /按已核准的通道受理/)
    assert.equal(await button(student, '交经办岗发号').count(), 0)
    await click(student, /保留原提交时间，登记线下应急复核/)
    await click(student, '交经办岗登记复核')
  } else {
    await click(student, /按已核准的通道受理/)
    await click(student, '交经办岗发号')
  }
  await click(student, '把办理结果告诉陈晓雨')
  await click(student, shared ? /五点二十八分的提交记录还在/ : /这个号保住了备案顺序/)
  await click(student, shared ? /咱们先问问陈叔愿意怎么接收消息/ : /材料不用再交/)
  await click(student, '听陈建国说')
  await click(student, /值班岗的联系方式/)
  await shot(teacher, 'family')
  await click(student, '确认并交付答复')
  await click(teacher, '发布 18:00 · 反思')
}

async function review(teacher, student) {
  await click(student, '走到吴阿姨身边')
  await click(student, '看看她的短信')
  await click(student, shared ? /我念给您听。材料留好了/ : /我念给您听。材料收到了/)
  await click(student, '念给吴阿姨听')
  await click(student, '翻过纸条')
  await click(student, /把明早八点半写进交班簿/)
  await click(student, '写入明早的交班簿')
  await click(student, '听老周说完')
  await click(student, '回答老周')
  await click(student, /我们查到了您这次多收到一条/)
  await click(student, '当面答复老周')
  await click(student, '接过老周的回电请求')
  await click(student, /经您同意，我把回电请求交给值班岗/)
  await click(student, '记下回电请求')
  await student.getByText(/新增两通回电/).waitFor()
  await shot(teacher, 'followup')
  await click(student, '进入复盘中心')
  await click(student, '个人反思')
  await student.locator('.outcome').getByText(shared ? /转线下应急复核/ : /已保留备案顺序/).first().waitFor()
  await click(student, '提交反思并归档')
  await student.getByRole('dialog', { name: '成长档案' }).waitFor()
  await click(teacher, '返回教师控制台')
  await click(teacher, '确认复核')
  await teacher.getByText(/已复核 ·/).first().waitFor()
  await shot(teacher, 'review')
}

await mkdir(out, { recursive: true })
const host = createServer()
let service, practice, browser, context
try {
  // Bind three isolated origins with an in-memory lesson, never the active class.
  host.listen(0, '127.0.0.1')
  await once(host, 'listening')
  const practiceUrl = `http://127.0.0.1:${host.address().port}/`
  process.env.VITE_PRACTICE_URL = practiceUrl
  service = await startClassroom({ studentPort: 0, teacherPort: 0, storePath: null })
  process.env.VITE_SCENE_URL = service.teacherUrl
  process.env.VITE_SCENE_STUDENT_URL = service.studentUrl
  process.chdir(root)
  const vite = createRequire(join(root, 'package.json')).resolve('vite')
  const { createServer: createVite } = await import(pathToFileURL(vite))
  practice = await createVite({
    root, cacheDir: 'node_modules/.vite-civic-test', logLevel: 'warn',
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  host.on('request', practice.middlewares)
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true })
  context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  context.setDefaultTimeout(16000)
  const allowed = new Set([practiceUrl, service.teacherUrl, service.studentUrl].map(url => new URL(url).origin))
  await context.route('**/*', route =>
    allowed.has(new URL(route.request().url()).origin) ? route.continue() : route.abort())
  const errors = []
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)))
  const { teacher, home } = await openCase(context, practiceUrl, service.teacherUrl)
  const student = teacher.frameLocator('iframe.stageFrame')
  await investigate(teacher, student)
  await decide(teacher, student)
  await practiceAndAccept(teacher, student, practiceUrl)
  await reply(teacher, student)
  await review(teacher, student)
  await home.getByRole('group', { name: '课堂环节' }).getByRole('button').nth(2).click()
  const entry = home.locator('#lesson-detail').getByRole('link')
  assert.equal(await entry.getAttribute('href'), `${service.teacherUrl}#civic-stage`,
    '第三步应回到同一课堂，不另开医保模拟任务')
  assert.deepEqual(errors, [])
  console.log(`${label}: 案 7 研判、${shared ? '综合门户' : '医保专岗'}、校园练习、医保验收、家属答复、交班和复核通过`)
} catch (error) {
  for (const page of context?.pages() ?? []) {
    for (const frame of page.frames()) console.error((await frame.locator('body').innerText()).slice(-700))
    await shot(page, page.url().startsWith(service.teacherUrl) ? 'failure-teacher' : 'failure-portal')
  }
  throw error
} finally {
  await browser?.close()
  host.close()
  host.closeAllConnections()
  await Promise.all([practice?.close(), service?.close()])
}
