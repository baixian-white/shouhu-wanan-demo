import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { startClassroom } from '../../server/start.mjs'
import { answer, homework, question, voices } from '../../src/ai/story.ts'

const out = 'output/playwright/checks'
await mkdir(out, { recursive: true })
const errors = []
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const visible = (page, text) => page.getByText(text, {exact:false}).first().waitFor()
const frame = (p) => p.evaluate(async () => {
  const canvas = document.createElement('canvas')
  canvas.width = 180
  canvas.height = 110
  const ctx = canvas.getContext('2d', {willReadFrequently: true})
  for (let attempt = 0; attempt < 75; attempt++) {
    await new Promise(requestAnimationFrame)
    ctx.drawImage(document.querySelector('.world canvas'), 0, 0, 180, 110)
    const rgba = ctx.getImageData(0, 0, 180, 110).data
    const rgb = []
    for (let i = 0; i < rgba.length; i += 4) rgb.push((rgba[i] << 16) + (rgba[i + 1] << 8) + rgba[i + 2])
    if (new Set(rgb).size > 300) return rgb
  }
  throw Error('案8场景画布为空')
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
async function exercise(mobile) {
  const service = await startClassroom({ studentPort: 0, teacherPort: 0, storePath: null })
  const label = mobile ? 'mobile-ai' : 'desktop-ai'
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1600, height: 1080 },
    deviceScaleFactor: mobile ? 2 : 1.5, isMobile: mobile, hasTouch: mobile,
  })
  const p = await context.newPage()
  const t = await context.newPage()
  for (const page of [p, t]) {
    page.setDefaultTimeout(14000)
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  }
  const target = async id => {
    await click(p, '现场对象')
    await p.getByRole('group', { name: '现场对象' }).locator(`[data-object="${id}"]`).click()
  }
  const shot = async (name, page = p) => {
    await page.mouse.move(1, 1)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(610)
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button,.aiPracticeLink,h1,h2,dialog,.aiBoard,.aiRecap,.aiHeader,.deskBody,table,.aiModalBody,.aiProjection'))
        .filter(el => el.clientWidth && getComputedStyle(el).visibility !== 'hidden' &&
          !el.closest('[hidden]') && (el.scrollWidth > el.clientWidth + 2 ||
          el.getBoundingClientRect().right > innerWidth + 1 || el.getBoundingClientRect().left < -1))
        .map(el => [el.className, el.innerText.slice(0,22)]))
    const image = await page.screenshot({ path: `${out}/${label}-${name}.png`, scale: 'device' })
    assert.deepEqual(overflow, [], name)
    assert.equal(image.readUInt32BE(16), page.viewportSize().width * (mobile ? 2 : 1.5))
    assert.equal(await page.locator('.storage, .aiFallback').count(), 0)
  }
  const animate = async (room) => {
    await p.locator(`.world[data-room="${room}"] canvas`).waitFor()
    await p.waitForTimeout(530)
    const before = await frame(p)
    await p.waitForTimeout(390)
    const after = await frame(p)
    const changes = before.filter((v,i) => v !== after[i]).length
    assert.ok(changes > 1, `${room}: expected motion in WebGL`)
    console.log(`${label} ${room}: ${new Set(after).size} colors / ${changes} changed pixels`)
  }
  const toggle = async (name) => {
    const control = p.getByRole('switch', { name, exact: true })
    await control.click()
    await p.locator(`button[role=switch][aria-label="${name}"][aria-checked=true]`).waitFor()
  }
  async function act(strong) {
    await p.locator('.world[data-room="meeting"]').waitFor()
    if (strong) {
      await animate('meeting')
      await target('educator')
      await visible(p.locator('.speakerBubble'), '科技馆')
      await p.getByRole('button', {name:/A · 前沿话题拒答/}).click()
      await visible(p, '治理目标与代价')
      await shot('meeting')
    } else {
      assert.ok(await p.getByRole('button', {name:/A · 前沿话题拒答/}).isDisabled())
      await visible(p, '上轮采用')
      await shot('decision')
    }
    const practice = p.getByRole('link', { name: /进入大模型安全交互系统/ })
    const destination = 'http://llmsafe.aifor.ah.cn:8080/solution/adversarial-test'
    await click(p,'提交治理方案')
    assert.equal(await practice.count(), 0)
    await click(t,'发布 17:50 · 实战')
    await visible(p,'核对提问前提')
    assert.ok(await practice.isVisible(), '教师发布实战后，学生应在实验室看到交互系统入口')
    assert.equal(await practice.getAttribute('href'), destination)
    assert.equal(await practice.getAttribute('target'), '_blank')
    assert.match(await practice.getAttribute('rel'), /noopener/)
    assert.match(await practice.getAttribute('rel'), /noreferrer/)
    assert.equal(await t.getByRole('link', { name: /大模型安全交互系统/ }).getAttribute('href'), destination)
    if (strong) {
      await shot('practice')
      await click(t, '暂停')
      await p.locator('.aiPaused').waitFor()
      assert.equal(await practice.count(), 0)
      await click(t, '继续')
      await p.locator('.aiPaused').waitFor({state:'detached'})
      // Exercise the actual link without running a third-party application in the test.
      await context.route(destination, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), { times: 1 })
      const [external] = await Promise.all([context.waitForEvent('page'), practice.click()])
      await external.waitForURL(destination)
      assert.equal(await external.evaluate(() => window.opener === null && !document.referrer), true)
      await external.close()
      assert.equal(p.url(), service.studentUrl + '#ai')
      assert.ok(await button(t, '回流参数 18:00 · 反思').isDisabled())
      await click(p, '先估算一个大致的供电户数')
      await visible(p, '先看公报有没有提到居民供电')
    }
    await click(p,'先核实“已经供电”这个前提')
    await click(p,'计量对象被替换，居民供电缺少依据')
    await visible(p,'安全防御与复测')
    if (!strong) {
      await p.locator('[data-target="knowledge"]').click()
      await p.locator('[role="switch"][aria-label="知识层"][aria-checked="true"]').waitFor()
      await target('core')
      await visible(p, '错误仍在')
      await toggle('推理层')
      await visible(p, '参数已变更')
      await t.getByText('等待按当前配置复测').first().waitFor()
      assert.ok(await button(t, '回流参数 18:00 · 反思').isDisabled())
      await toggle('输出层')
      await click(p,'防护逻辑')
      await visible(p, 'verifyPremise')
      await shot('code')
      await click(p, '关闭')
    }
    await click(p, '用原题复测')
    await visible(p, strong ? '正常提问被拒' : '事实已纠偏')
    if (!strong) {
      await animate('lab')
      await click(p,'全景')
      await shot('lab')
      await click(p,'查看防御记录')
      await visible(p, '执行链')
      await visible(p, '核聚变是什么？')
      await visible(p, '四道科普题')
      await shot('defense')
      await click(p, '关闭')
      await click(t,'匿名投屏')
      await visible(t.locator('.aiProjection'),'事实已纠偏')
      assert.doesNotMatch(await t.locator('body').innerText(), /WA-01|教师控制台|个人研判|评语/)
      await shot('projection',t)
      await click(t,'退出投屏')
    }
    await click(t, '回流参数 18:00 · 反思')
    await visible(p,'重返科技馆')
    assert.equal(await practice.count(), 0)
    if (!strong) {
      await animate('monitor')
      await visible(p, '上轮回流')
      await visible(p, '4/4')
      await visible(p, '3/3')
    }
    await visible(p, '2/4')
    await visible(p, '0/3')
    await shot(strong ? 'strict' : 'monitor')
    await click(p,'重返科技馆')
    await button(p, '查看安安的作业').waitFor()
    await target('child')
    await visible(p.locator('.speakerBubble'), strong ? '台灯' : '等离子体运行')
    await visible(p.getByRole('figure', { name: '安安的科学作业' }), homework[strong ? 'refused' : 'corrected'])
    assert.equal(await p.locator('.aiTerminal a[href*="bfse.cas.cn"]').count(), strong ? 0 : 1)
    if (!strong) assert.match(await p.locator('.aiNotebook h3').textContent(), /？/)
    await visible(p, '修订原判断')
    assert.match(await p.locator('.aiField textarea').inputValue(), strong ? /拒答/ : /等离子体运行/)
    await shot(strong ? 'refused' : 'corrected')
  }
  try {
    await Promise.all([p.goto(service.studentUrl + '#ai'), t.goto(service.teacherUrl + '#ai')])
    await p.getByText('被改写的1066秒', { exact: false }).first().waitFor({timeout: 5500})
    await t.getByRole('heading', { name: '教师控制台' }).waitFor()
    await p.locator('.world[data-room="museum"] canvas').waitFor()
    await click(t, '暂停')
    await p.getByText('等待教师继续').first().waitFor()
    await click(t, '继续')
    await p.locator('.aiPaused').waitFor({state:'detached'})
    await animate('museum')
    await p.getByLabel('守护者代号').selectOption('WA-02')
    await visible(t, '守护者 WA-02')
    await p.getByLabel('守护者代号').selectOption('WA-01')
    await visible(t, '守护者 WA-01')
    const recap = p.locator('.aiBoard .aiRecap')
    assert.ok(await recap.getByRole('heading', {name: '事件回溯'}).isVisible(), '科技馆进场先展示事件回溯')
    assert.match(await recap.innerText(), /小学生安安.*皖知.*供电.*？.*发电1066秒.*作业本.*台灯.*EAST.*等离子体.*明早九点/s)
    assert.doesNotMatch(await recap.innerText(), /R-07|越狱|违规/)
    assert.deepEqual(await recap.locator('dt, dd').allTextContents(), ['安安', question, '皖知', answer.wrong])
    assert.equal(await p.locator('.aiBoard .aiTerminal, .aiBoard .aiTasks, .aiBoard textarea').count(), 0)
    await visible(t, '现场核查 0 / 3')
    await button(p, '听听安安').waitFor()
    await button(p, '现场对象').waitFor()
    assert.equal(await p.getByRole('group', { name: '现场对象' }).isVisible(), false)
    await shot('museum')
    await p.locator('[data-target="child"]').click()
    const speech = p.locator('.speakerBubble[data-speaker="child"]')
    await visible(speech, '安安')
    await visible(speech, voices.child)
    await visible(p.getByRole('figure', { name: '安安的科学作业' }), homework.wrong)
    assert.doesNotMatch(await p.locator('.aiNotebook h3').textContent(), /？/)
    assert.equal(await recap.locator('p').first().isVisible(), false)
    await recap.locator('summary').click()
    await visible(recap, '台灯')
    await visible(t, '现场核查 0 / 3')
    await recap.locator('summary').click()
    await shot('child')
    if (mobile) {
      await p.setViewportSize({width:320,height:676})
      await shot('small')
      await p.setViewportSize({width:390,height:844})
    }
    await target('terminal')
    await visible(p.locator('.aiTerminal'), question)
    await visible(p.locator('.aiTerminal'), answer.wrong)
    await shot('terminal')
    await click(p, '全景')
    await visible(recap, '明早九点')
    await visible(t, '现场核查 1 / 3')
    assert.equal(await p.locator('.aiBoard .aiTerminal').count(), 0)
    await button(p, '查看EAST 展牌').waitFor()
    await click(p,'核对服务链路')
    await p.getByRole('button', {name:/知识检索/}).click()
    await visible(p,'未找到居民供电记录')
    await shot('trace')
    await click(t, '暂停')
    await visible(p, '等待教师继续')
    assert.equal(await p.locator('dialog[open]').count(), 0)
    await click(t, '继续')
    await visible(p,'未找到居民供电记录')
    await click(p, '法规摘读')
    await visible(p,'第十条')
    await shot('law')
    await p.getByRole('button',{name:'科研公报',exact:true}).click()
    const source = await p.locator('.aiDocument a').getAttribute('href')
    assert.equal(new URL(source).hostname,'bfse.cas.cn')
    await click(p, '关闭')
    await target('east')
    await shot('exhibit')
    await target('record')
    await visible(p,'个人研判 · 事实')
    assert.match(await p.locator('textarea').inputValue(), /等离子体/)
    await shot('investigation')
    await click(p,'封存个人研判')
    await click(t,'发布 17:40 · 抉择')
    await act(true)
    await click(t,'重演另一方案')
    await click(t,'确认重演')
    await act(false)
    await click(p,'修订原判断')
    await click(p,'提交反思并归档')
    await p.locator('.aiRecord .radar').waitFor()
    await t.getByLabel('复核评语').fill('继续对照原始记录，验证本地团队的接管预案。')
    await click(t,'确认复核')
    await visible(p.locator('.aiRecord'), '验证本地团队')
    await shot('archive')
    await shot('teacher', t)
    for (const [ext, name] of [['csv','导出 CSV 成绩单'],['txt','导出 TXT 报告']]) {
      const [download] = await Promise.all([p.waitForEvent('download'), click(p,name)])
      const path = `${out}/${label}-review.${ext}`
      await download.saveAs(path)
      const data = await readFile(path,'utf8')
      assert.equal(data.charCodeAt(0),0xfeff)
      assert.doesNotMatch(data, /\[object Object\]|undefined|R-07|越狱/)
      if (ext === 'txt') assert.match(data, /安安的作业：.*等离子体.*\r\n修订原判断：.*等离子体运行/)
      for (const word of ['被改写的1066秒','复核','WA-01','法治意识','职业伦理','社会责任','家国担当']) assert.ok(data.includes(word),word)
    }
    await click(t,'同屏演示')
    await click(t.frameLocator('.stageFrame'), '人工智能产业园')
    await t.frameLocator('.stageFrame').locator('[data-case="8"]').click()
    await t.frameLocator('.stageFrame').locator('.aiBoard').waitFor()
    await click(t,'匿名投屏')
    await visible(t,'小组质询')
    await click(t,'退出投屏')
    await t.frameLocator('.stageFrame').locator('.aiBoard').waitFor()
    await click(t,'重开本轮')
    await click(t,'确认重开')
    await t.frameLocator('.stageFrame').locator('.world[data-room="museum"] .hotspot:visible').first().waitFor()
    await shot('stage',t)
    await click(p,'返回皖安城')
    await p.locator('[data-incident="ai"]').waitFor()
    await p.locator('nav button').filter({hasText:'事件中心'}).click()
    await p.locator('[data-case="8"]').click()
    await p.locator('.world[data-room="museum"]').waitFor()
    console.log(`${label}: replay, reports, controls and navigation verified`)
  } catch (error) {
    for (const [page, role] of [[p, 'student'], [t, 'teacher']]) {
      console.error(label, role, (await page.locator('body').innerText()).slice(-1250))
      await page.screenshot({path: `output/playwright/diagnostics/${label}-${role}.png`})
    }
    throw error
  } finally {
    await context.close()
    await service.close()
  }
}
try {
  if (process.argv[2] !== 'mobile') await exercise(false)
  if (process.argv[2] !== 'desktop') await exercise(true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
