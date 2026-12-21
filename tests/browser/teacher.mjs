import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { startLive } from '../../server/live.mjs'

const server=await startLive({studentPort:0,teacherPort:0,demoUrl:'http://127.0.0.1:5460/#civic-stage'})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true})
const desk=await browser.newPage({viewport:{width:1366,height:768}})
desk.setDefaultTimeout(5500)
const btn=name=>desk.getByRole('button',{name,exact:true})
const teacher=server.teacherUrl+'api/live'
const student=server.studentUrl+'api/live'
const read=async(url,data,cookie)=>{
  const res=await fetch(url,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)})
  const record=await res.json()
  assert.equal(res.status,200,JSON.stringify(data))
  return record
}
const picture=(page,name)=>page.screenshot({path:'output/playwright/checks/board-'+name+'.png'})
const names=['周晨','林悦','王曦','赵子航','李嘉','徐翔','周星','韩月','程楠','陈明宇']
async function join(i,code){
  const res=await fetch(student+'/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:names[i%10]+(i>=10?i:''),id:'S'+i,code})})
  assert.equal(res.status,200)
  const cookie=res.headers.get('set-cookie').split(';')[0]
  const controller=new AbortController()
  const stream=await fetch(student+'/stream',{headers:{cookie},signal:controller.signal})
  await stream.body.getReader().read()
  await read(student+'/scene',{scene:'皖安城'},cookie)
  return {controller,submit:async action=>{
    const {epoch,round:{lesson:{step,paused}}}=await read(student,undefined,cookie)
    return read(student,{epoch,step,paused,action},cookie)
  }}
}
const release=async name=>{await btn(name).click();await btn('确认发布').click()}
const choice={type:'decision',value:{plan:'query',verified:true,reason:'医保专岗单独核验',cost:'仍需等候',minority:''}}
const people=[]
try{
  await desk.goto(server.teacherUrl)
  const code=await desk.locator('.liveCode b').innerText()
  await desk.locator('.guideScroll').getByText(/今天下午五点半/).waitFor()
  await picture(desk,'entry')
  await btn('开始计时').click()
  await btn('暂停计时').click()
  await btn('课堂计时设置').click()
  await btn('延长30秒').click()
  await desk.getByRole('dialog').getByText(/05:3|05:2/).waitFor()
  await picture(desk,'timer')
  await btn('保存时长').click()
  await btn('继续计时').click()
  await btn('暂停课堂').click()
  await btn('已暂停').waitFor()
  await btn('继续课堂').click()
  await btn('暂停计时').waitFor()
  await btn('名单管理').click()
  await desk.getByLabel('导入名单').setInputFiles({name:'名单.csv',mimeType:'text/csv',buffer:Buffer.from('学号,姓名\nS0,周晨\nS1,林悦')})
  if(process.env.TEST_ROSTER){
    await desk.getByText('预览 2 人').waitFor()
    await btn('取消导入').click()
    await desk.getByLabel('导入名单').setInputFiles(process.env.TEST_ROSTER)
  }
  await btn('确认导入').click()
  await desk.getByText('未签到').first().waitFor()
  await picture(desk,'roster')
  await btn('关闭').click()
  await btn('完整引导稿').click()
  await desk.getByRole('dialog').getByLabel('选择引导段落').selectOption({label:'城市全景与寄语'})
  await desk.getByRole('dialog').getByText(/国家安全为了人民/).waitFor()
  await picture(desk,'guide')
  await btn('关闭').click()
  await btn('回到当前环节').click()
  const event=desk.waitForEvent('popup')
  await desk.getByText('独立投屏',{exact:true}).click()
  const screen=await event
  screen.setDefaultTimeout(5500)
  await screen.getByText(code,{exact:true}).waitFor()
  await btn('提问').click()
  await screen.getByText(/老周的照片/).waitFor()
  assert.ok(await btn('分布').isDisabled())
  for(let i=0;i<2;i++)people.push(await join(i,code))
  for(const p of people){
    for(const action of [
      {type:'priorityBefore',value:0},
    {type:'patch',value:{accepted:true}},
      {type:'initial',value:{fact:'查询出现两条记录',unknown:'需要核对授权',preference:'query'}},
      {type:'scope',value:'limited'},
      ...[0,1,2].map(value=>({type:'inspect',value})),
      {type:'diagnosis',value:{kind:'both',reason:p===people[0]?'周晨 S0 看到应用服务发回了两条记录。':'查询含义改变，服务端未核对授权范围。'}}
    ])await p.submit(action)
  }
  await release('公布调查结论')
  await btn('匿名回答对比').click()
  const dialog=desk.getByRole('dialog')
  for(const box of await dialog.getByRole('checkbox').all())await box.check()
  await btn('预览投屏').click()
  await dialog.getByText('同学甲').waitFor()
  assert.equal(await screen.getByText('同学甲').count(),0)
  await btn('确认投屏').click()
  await screen.getByText('同学乙').waitFor()
  assert.doesNotMatch(await screen.locator('body').innerText(),/周晨|林悦|S0|S1/)
  await picture(screen,'compare')
  await release('发布17:40 · 抉择')
  await people[0].submit(choice)
  await btn('发布17:50 · 践行').click()
  await btn('提醒未提交学生').click()
  await btn('已提醒').waitFor()
  await btn('确认发布').click()
  await btn('1 人还在前面阶段').click()
  assert.equal(await desk.locator('.liveCard').count(),1)
  assert.ok(await btn('分布').isDisabled())
  await btn('名单管理').click()
  desk.once('dialog',d=>d.accept())
  await desk.locator('.rollItem').filter({hasText:'林悦'}).getByText('标记缺席').click()
  await btn('恢复统计').waitFor()
  await btn('关闭').click()
  await btn('分布').click()
  await screen.getByText('首轮处置选择').waitFor()
  await btn('名单管理').click()
  await btn('恢复统计').click()
  await screen.getByText('首轮处置选择').waitFor({state:'hidden'})
  desk.once('dialog',d=>d.accept())
  await btn('改为自由签到').click()
  await dialog.getByText(/自由签到/).waitFor()
  await btn('关闭').click()
  await people[1].submit(choice)
  await desk.locator('.guideScroll').getByText(/给她让位的那位师傅/).waitFor()
  await btn('分布').click()
  await screen.getByText('首轮处置选择').waitFor()
  await screen.reload()
  await screen.getByText('首轮处置选择').waitFor()
  assert.doesNotMatch(await screen.locator('body').innerText(),/周晨|林悦|S0|S1|现场话术|复核评语/)
  await picture(screen,'results')
  for(const p of people){
    for(const action of [{type:'design',value:'both'},{type:'check'},{type:'issue'},{type:'bulletin',value:'已核实发号，其他记录还要核对'}])await p.submit(action)
  }
  await release('发布18:00 · 反思')
  await people[0].submit({type:'priorityDraft',value:0})
  await people[1].submit({type:'priorityDraft',value:3})
  for(const p of people)await p.submit({type:'revision',value:'保留原判断：在其他系统也要遵守最小权限，本地运维定期复测，做好安全审计，确保服务连续。'})
  await desk.getByText('已归档',{exact:true}).first().waitFor()
  await desk.getByRole('button',{name:/同题前后对比/}).click()
  await btn('投屏展示前后对比').click()
  await screen.getByText(/改变选择 1 人/).waitFor()
  assert.doesNotMatch(await screen.locator('body').innerText(),/林悦|周晨|本地运维|S0|S1/)
  await picture(screen,'pairs')
  await btn('提问').click()
  await btn('量化评价').click()
  await desk.getByLabel('复核筛选').selectOption('待复核')
  await btn('开始复核').click()
  await desk.getByLabel('复核评语').fill('请补充回电时间。')
  await btn('保存并复核下一位').click()
  await desk.getByRole('dialog',{name:/林悦/}).waitFor()
  assert.equal(await desk.getByLabel('复核评语').inputValue(),'')
  await btn('确认复核').click()
  await desk.getByText('已完成复核').waitFor()
  await btn('关闭').click()
  assert.equal(await desk.locator('.liveScores tbody tr').count(),0)
  const board=await read(teacher)
  assert.deepEqual(board.students.map(p=>p.round.feedback),['请补充回电时间。',''])
  await btn('学生进度').click()
  await btn('分布').click()
  await screen.getByText('首轮处置选择').waitFor()
  people.push(...await Promise.all(Array.from({length:28},(_,i)=>join(i+2,code))))
  await desk.locator('.liveCard').nth(29).waitFor()
  await desk.getByText('28 人还在前面阶段').waitFor()
  await screen.getByText('首轮处置选择').waitFor({state:'hidden'})
  await picture(desk,'full')
  assert.equal(await desk.locator('.liveCard').count(),30)
  assert.ok(await btn('分布').isDisabled())
  for(const width of [1366,1280,1024,390]){
    await desk.setViewportSize({width,height:width===1280?720:768})
    const sizes=await desk.locator('.liveDesk').evaluate(e=>[e.clientWidth,e.scrollWidth,e.querySelector('.liveCards').getBoundingClientRect().bottom])
    console.log(width,sizes)
    assert.equal(sizes[0],sizes[1])
    if(width>=1280)assert.ok(sizes[2]<=desk.viewportSize().height)
  }
  const late=await browser.newPage()
  late.setDefaultTimeout(10000)
  await desk.setViewportSize({width:1366,height:768})
  await desk.locator('.liveCard').filter({hasText:'王曦'}).first().click()
  desk.once('dialog',d=>d.accept())
  const who=await desk.getByRole('dialog').getAttribute('aria-label')
  const id=who.match(/S\d+/)[0]
  const name=who.split('　')[0]
  await btn('允许换机').click()
  await desk.getByText('已允许换机登录').waitFor()
  await btn('关闭').click()
  const api=late.context().request
  assert.ok((await api.post(student+'/join',{data:{id,name,code}})).ok())
  for(const action of [
    {type:'priorityBefore',value:0},
    {type:'patch',value:{accepted:true}},
    {type:'initial',value:{fact:'查询出现两条记录',unknown:'需要核对授权',preference:'query'}},
    {type:'scope',value:'limited'},...[0,1,2].map(value=>({type:'inspect',value})),
    {type:'diagnosis',value:{kind:'both',reason:'查询含义改变，服务端未核对授权范围'}}
  ])assert.ok((await api.post(student,{data:{action,epoch:board.epoch,step:0,paused:false}})).ok())
  await late.goto(server.studentUrl+'#civic')
  const readBtn=late.getByRole('button',{name:'读完结论，带去会商'})
  await readBtn.waitFor()
  await late.reload()
  await readBtn.waitFor()
  await picture(late,'late')
  await readBtn.click()
  await late.getByRole('button',{name:'进入应急会商室'}).waitFor()
  await late.close()
  console.log('教师引导、独立投屏、分布、进度追踪与连续复核通过')
}finally{
  for(const p of people)p.controller.abort()
  await browser.close()
  await server.close()
}
