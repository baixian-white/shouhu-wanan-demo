import { createServer } from 'node:http'
import { randomUUID, randomInt } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, createReadStream } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { isDeepStrictEqual } from 'node:util'
import { civicRules } from './civic.mjs'
import { newRound, restore, gate } from '../src/round.ts'
import { replyTopics, layers } from '../src/lesson/index.ts'

import { attending, editRoster } from './attendance.mjs'
import { available, compareAnswers, clockChange, elapsed, newTimer } from '../src/liveTools.ts'
import { done, canShare, screenView } from '../src/liveSummary.ts'
import { canShowPairs, validPriority } from '../src/lesson/perspective.ts'
import { teachingGuide } from './teachingGuide.mjs'

const base=fileURLToPath(new URL('../dist/',import.meta.url))
const capacity=30
const seatFor=students=>Array.from({length:capacity},(_,i)=>'WA-'+String(i+1).padStart(2,'0')).find(id=>!students.some(p=>p.round.person===id))
const valid=r=>r.demo===false && isDeepStrictEqual(restore(JSON.stringify(r),true),r)
const fresh=()=>({epoch:randomUUID(),code:String(randomInt(100000,1000000)),step:0,paused:false,revealed:false,seq:0,screen:'entry',timer:newTimer(),roster:[],absent:[],students:[]})
const rooms=['皖安城','大厅开场','政务服务大厅','技术值班室','应急会商室','技术验收室','医院联络席','复盘中心','交班现场','城市全景','万家灯火','成长档案']
const descriptions={initial:'提交初判',diagnosis:'提交研判',decision:'提交处置方案',check:'核对受理状态',issue:'核号受理',relief:'登记线下复核',bulletin:'交付市民答复',revision:'提交反思并归档',review:'教师复核'}
function record(a,r){
  if(a.type==='patch')return a.value.accepted?'接收委托':''
  if(a.type==='listened')return {arrival:'听完大厅交接',li:'听取李工的说明',meeting:'听完应急会商',clinic:'听取家属说明',handover:'完成大厅交班'}[a.value]
  if(a.type==='hall')return {heardShift:'询问赵师傅的夜班时间',bookedCall:'约好明早回电',readNotice:'为吴阿姨读短信',heardLedger:'了解上次停机安排',heardStory:'听吴阿姨讲自己办事的心愿'}[a.value]
  if(a.type==='reply')return replyTopics[a.topic][1]+' · '+a.value
  if(a.type==='scope')return a.value==='limited'?'选用脱敏摘要':'申请完整档案，超出授权'
  if(a.type==='inspect')return '核对'+layers[a.value].title
  if(a.type==='design')return r.lesson.designPassed?'双防线验收通过':'验收待改进'
  return descriptions[a.type]
}
function addLog(p,text){
  return text?[...p.log.slice(-119),{at:Date.now(),text}]:p.log
}
// A release opens a stage. It never invents submissions for late arrivals.
function follow(r,room,needsRead=false){
  if(room.paused)return r
  if(room.revealed && r.lesson.step===0 && r.lesson.diagnosis && !r.lesson.revealed)
    r=civicRules.apply('teacher',r,{type:'reveal'})
  if(!needsRead&&r.lesson.step<room.step&&!gate(r))r=civicRules.apply('teacher',r,{type:'next'})
  return r
}
function fail(status,message){throw Object.assign(new Error(message),{status})}
function json(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
}
async function body(req){
  if(!req.headers['content-type']?.startsWith('application/json'))fail(400,'需要课堂数据')
  let data=''
  req.setEncoding('utf8')
  for await(const part of req){
    data+=part
    if(data.length>16384)fail(413,'内容过长')
  }
  try{return JSON.parse(data)}catch{fail(400,'无法读取提交内容')}
}
export async function startLive({studentPort=5457,teacherPort=5458,host='127.0.0.1',file=null,demoUrl='',assets=base}={}){
  const index=join(assets,'index.html')
  let state=file&&existsSync(file)?JSON.parse(readFileSync(file,'utf8')):fresh()
  state={roster:[],absent:[],timer:newTimer(),...state}
  // Old sessions used the first login as a clock. Start their teaching timer on demand.
  const activeTime=()=>elapsed(state.timer,Date.now())
  const projection=()=>screenView({...state,students:attending(state)},studentUrl)
  if(!state.students.every(s=>valid(s.round)))throw Error('课堂存档校验失败，原文件已保留')
  function persist(next){
    if(file){
      mkdirSync(dirname(file),{recursive:true})
      const tmp=file+'.'+process.pid+'.tmp'
      writeFileSync(tmp,JSON.stringify(next))
      renameSync(tmp,file)
    }
    state=next
  }
  if(file&&!existsSync(file))persist(state)
  const screens=new Set(), streams=new Map(), presence=new Map(), servers=[]
  let studentUrl, teacherUrl, boardTimer
  const cookie='wanan_live_'+studentPort
  const deviceCookie=cookie+'_device'
  const cookieFlags='; HttpOnly; SameSite=Strict; Path=/api/live'
  const person=token=>state.students.find(p=>p.token===token)
  function studentView(p){
    return {role:'student',epoch:state.epoch,seq:state.seq,round:civicRules.view(p.round,'student'),
      live:{perspective:p.perspective,priorityDraft:p.priorityDraft,name:p.name,id:p.id,stage:state.step,needsRead:!!p.needsRead&&p.round.lesson.revealed,help:p.help,hint:p.hint}}
  }
  function board(){
    const {students,...meta}=state
    return {screen:'question',...meta,capacity,studentUrl,demoUrl,students:students.map(p=>{
      const entry=presence.get(p.token)
      return {id:p.id,name:p.name,perspective:p.perspective,needsRead:!!p.needsRead&&p.round.lesson.revealed,failures:p.failures||0,idleFrom:Math.max(p.idleFrom||0,entry?.activity||0),help:p.help,hint:p.hint,log:p.log,
        online:!!entry?.count,scene:entry?.scene||'',round:civicRules.view(p.round,'teacher'),firstRound:p.firstRound?civicRules.view(p.firstRound,'teacher'):undefined}
    })}
  }
  const emit=(res,data)=>res.write('data: '+JSON.stringify(data)+'\n\n')
  function teachers(){
    if(boardTimer)return
    boardTimer=setTimeout(()=>{
      boardTimer=null
      if(screens.size){
        const view=projection()
        for(const res of screens)emit(res,view)
      }
      const snapshot=board()
      for(const [res,token] of streams)if(!token)emit(res,snapshot)
    },90)
  }
  function save(next,changed,notify=true){
    try{persist({...next,seq:state.seq+1})}catch{fail(503,'存档写入失败，请检查磁盘')}
    if(notify)teachers()
    for(const [res,token] of streams)if(token&&!res.writableEnded&&(!changed||token===changed)){
      const p=person(token)
      if(p)emit(res,studentView(p))
      else {res.write('event: ended\ndata: {}\n\n');res.end()}
    }
  }
  function update(p,newData,notify=true){
    save({...state,students:state.students.map(s=>s===p?{...p,...newData}:s)},p.token,notify)
  }
  function manage(a){
    if(a.epoch!==state.epoch||a.step!==state.step)fail(409,'课堂已更新，请查看当前阶段')
    const participants=attending(state)
    if(['roster','unlist','attendance','identity'].includes(a.type)){
      let next
      try{next=editRoster(state,a)}catch(e){fail(400,e.message)}
      if(a.type==='attendance'&&!a.absent){
        const active=attending(next)
        if(active.length>capacity)fail(409,'已有 30 人参与，请先核对名单')
        const others=active.filter(p=>p.id!==a.id)
        next.students=next.students.map(p=>p.id!==a.id?p:{...p,idleFrom:activeTime(),
          round:{...p.round,person:others.some(row=>row.round.person===p.round.person)?seatFor(others):p.round.person}})
      }
      save(next)
      return
    }
    if(a.type==='timer'){
      const timer=state.timer
      if(a.op==='start'||a.op==='stop'){
        if(state.paused&&a.op==='start')fail(409,'请先继续课堂')
        save({...state,timer:clockChange(timer,Date.now(),state.paused,a.op==='start')},'teacher')
      }else if(a.op==='extend'&&[30,60].includes(a.seconds)){
        const limits=timer.limits.slice()
        limits[state.step]+=a.seconds
        save({...state,timer:{...timer,limits}},'teacher')
      }else if(a.op==='set'&&Array.isArray(a.limits)&&a.limits.length===4&&a.limits.every(n=>Number.isInteger(n)&&n>=30&&n<=7200)){
        save({...state,timer:{...timer,limits:a.limits}},'teacher')
      }else fail(400,'请核对每个环节的时长')
      return
    }
    if(a.type==='remind'){
      const text=['请把查到的证据写进研判，再点提交。','请写下选择的理由和对群众的影响，提交处置方案。','请完成技术验收，再把办理结果答复给家属。','请完成交班和个人反思，提交归档。']
      const students=state.students.map(p=>{
        if(!participants.includes(p)||done(p,state.step)||p.hint)return p
        const hint=p.needsRead&&p.round.lesson.revealed?'调查结论已经公布，请读完后带去会商。':text[p.round.lesson.step]
        return {...p,hint,reminder:true,log:addLog(p,'课堂提醒 · '+hint)}
      })
      save({...state,students})
      return
    }
    if(a.type==='compare'){
      if(!available(participants,state.step,state.revealed,a.topic))fail(409,'等参与统计的同学交齐这项回答再展示')
      let comparison
      try{comparison=compareAnswers(participants,[...state.students,...state.roster],a.topic,a.ids)}
      catch(e){fail(400,e.message)}
      if(!isDeepStrictEqual(comparison.lines,a.preview))fail(409,'回答有更新，请再次预览')
      save({...state,screen:'compare',comparison},'teacher')
      return
    }
    if(a.type==='screen'){
      if(a.mode==='pairs'&&!canShowPairs(participants,state.step))fail(409,'等参与同题对照的同学完成归档后再展示')
      if(!['entry','question','results','pairs'].includes(a.mode))fail(400,'请重新选择投屏内容')
      if(a.mode==='results'&&!canShare(participants,state.step))fail(409,'进入践行且所有入场学生都提交首轮方案后，可展示分布')
      save({...state,screen:a.mode,comparison:undefined},'teacher')
      return
    }
    if(a.type==='new'){
      if(file)writeFileSync(file+'.'+state.epoch+'.bak',JSON.stringify(state),{flag:'wx'})
      presence.clear()
      save(fresh())
      return
    }
    if(['release','pause','reveal'].includes(a.type)){
      if(a.paused!==state.paused||a.revealed!==state.revealed)fail(409,'课堂已更新')
      const next={...state}
      if(a.type==='pause'){
        next.paused=!state.paused
        next.timer=clockChange(state.timer,Date.now(),next.paused)
      }
      else{
        if(state.paused||!state.students.length)fail(409,'请先开始课堂')
        next.screen='question'
        next.comparison=undefined
        if(a.type==='reveal'){
          if(state.step!==0||state.revealed||!participants.some(p=>p.round.lesson.diagnosis))fail(409,'等待提交研判')
          next.revealed=true
        }else{
          if(state.step>=3||!participants.some(p=>p.round.lesson.step===state.step&&!gate(p.round)))fail(409,'本阶段还没有人完成')
          next.step++
          next.timer=clockChange(state.timer,Date.now(),false,state.timer.running,true)
        }
      }
      next.students=state.students.map(p=>{
        const needsRead=p.needsRead||a.type==='reveal'&&state.step===0&&p.round.lesson.step===0&&!p.round.lesson.diagnosis
        const round=follow({...p.round,lesson:{...p.round.lesson,paused:next.paused}},next,needsRead)
        return {...p,round,needsRead,idleFrom:a.type==='release'?activeTime():p.idleFrom}
      })
      save(next)
      return
    }
    const p=state.students.find(s=>s.id===a.id)
    if(!p)fail(404,'找不到这名学生')
    if(a.type==='releaseDevice'){
      update(p,{token:randomUUID(),unlocked:true,returnDevice:null})
      presence.delete(p.token)
      return
    }
    if(a.type==='hint'&&typeof a.text==='string'&&a.text.trim()&&a.text.length<=100){
      return update(p,{hint:a.text.trim(),reminder:false,help:false,log:addLog(p,'教师提示 · '+a.text.trim())})
    }
    if(a.type==='review'&&typeof a.feedback==='string'){
      const draft={...p.round,feedbackDraft:a.feedback.trim()}
      const round=civicRules.apply('teacher',draft,{type:'review',adjustment:a.adjustment,feedback:draft.feedbackDraft})
      if(typeof round!=='number'&&valid(round))return update(p,{round,log:addLog(p,'教师复核')})
    }
    fail(400,'请核对复核内容')
  }
  function enter(data,res,old,device){
    const {code,name}=data
    const id=typeof data.id==='string'?data.id.trim().toUpperCase():''
    if(code!==state.code)fail(403,'课堂码有误，请核对老师公布的六位数字')
    if(!/^[A-Z0-9_-]{1,24}$/.test(id)||typeof name!=='string'||!name.trim()||name.length>20)fail(400,'请填写学号和姓名')
    const known=state.students.find(p=>p.id===id)
    if(state.roster.length&&!state.roster.some(row=>row.id===id&&row.name===name.trim()))fail(409,'学号和姓名与名单不符，请联系老师核对')
    const sameDevice=device&&known?.returnDevice===device
    if(known&&known!==old){
      if(state.absent.includes(id))fail(409,'老师已标记缺席，请先联系老师恢复统计')
      if(!known.unlocked&&!sameDevice)fail(409,'该学号已经入场，换机请联系老师')
      if(known.name!==name.trim())fail(409,'请核对学号和姓名')
    }
    if(old&&known!==old)fail(409,'本机已有一位学生在场')
    const active=attending(state)
    if(!known&&!state.absent.includes(id)&&active.length>=capacity)fail(409,'本堂课已满 30 人')
    if(!known&&state.absent.includes(id))fail(409,'老师已标记缺席，请先联系老师恢复统计')
    const r=newRound()
    r.demo=false
    r.person=seatFor(active)
    r.lesson.paused=state.paused
    const p=known?(known===old?known:{
      ...known,token:randomUUID(),unlocked:false,returnDevice:null,log:addLog(known,'重新进入课堂')
    }):{id,name:name.trim(),token:randomUUID(),round:r,help:false,hint:'',log:[{at:Date.now(),text:'进入课堂'}]}
    if(!known){p.idleFrom=activeTime();p.needsRead=state.revealed;p.perspective={}}
    const retract=!known&&['results','compare','pairs'].includes(state.screen)
    save({...state,screen:retract?'question':state.screen,comparison:retract?undefined:state.comparison,students:known?state.students.map(s=>s===known?p:s):[...state.students,p]},p.token)
    res.setHeader('Set-Cookie',cookie+'='+p.token+cookieFlags)
    return json(res,200,{name:p.name})
  }
  function subscribe(res,p){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'})
    const token=p?.token
    streams.set(res,token)
    if(token){
      const entry=presence.get(token)??{count:0,scene:''}
      if(!entry.count)entry.activity=activeTime()
      entry.count++
      presence.set(token,entry)
      teachers()
    }
    res.on('close',()=>{
      streams.delete(res)
      const entry=presence.get(token)
      if(entry){entry.count--;teachers()}
    })
    res.write('retry: 1200\n\n')
    emit(res,p?studentView(p):board())
  }
  async function handle(req,res,teacher){
    const route=req.url.split('?')[0]
    const hostHeader=req.headers.host
    if(!['127.0.0.1','localhost',req.socket.localAddress].some(ip=>hostHeader===ip+':'+req.socket.localPort)||
      req.headers.origin&&req.headers.origin!=='http://'+hostHeader)fail(403,'来源不匹配')
    if(route==='/'||route==='/index.html'){
      if(!existsSync(index))fail(503,'请先构建客户端')
      const html=readFileSync(index,'utf8')
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'})
      return res.end(html.replace('<html ', '<html data-class="'+(teacher?'teacher':'student')+'" '))
    }
    if(/^\/(assets\/[\w.-]+\.(js|css|svg|png|webp|woff2)|wan\.svg)$/.test(route)){
      const path=join(assets,route)
      if(!existsSync(path))fail(404,'资源不存在')
      res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)]})
      return createReadStream(path).pipe(res)
    }
    if(!route.startsWith('/api/live'))fail(404,'没有此页面')
    const post=req.method==='POST'
    const data=post?await body(req):null
    if(teacher){
      if(!post&&route==='/api/live/guide')return json(res,200,teachingGuide)
      if(!post&&route==='/api/live/projection'){
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'})
        screens.add(res)
        res.on('close',()=>screens.delete(res))
        emit(res,projection())
        return
      }
      if(!post&&route==='/api/live/stream')return subscribe(res)
      if(route!=='/api/live')fail(404,'没有此操作')
      if(post)manage(data)
      return json(res,200,board())
    }
    const readCookie=key=>(req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(key+'='))?.slice(key.length+1)
    const token=readCookie(cookie)
    const device=readCookie(deviceCookie)
    const p=person(token)
    if(route==='/api/live/join'&&post)return enter(data,res,p,device)
    if(route==='/api/live/status')return json(res,200,{name:p?.name||''})
    if(!p){
      if(route==='/api/live/stream'){
        res.writeHead(200,{'Content-Type':'text/event-stream'})
        return res.end('event: ended\ndata: {}\n\n')
      }
      fail(401,'请重新进入课堂')
    }
    if(route==='/api/live/logout'&&post){
      if(data.epoch!==state.epoch||data.id!==p.id)fail(409,'登录信息已更新，请刷新页面')
      // Retain re-entry on this computer without keeping a signed-in student.
      const returnDevice=device||randomUUID()
      update(p,{token:randomUUID(),returnDevice,help:false,log:addLog(p,'退出登录')})
      presence.delete(token)
      res.setHeader('Set-Cookie',[cookie+'=; Max-Age=0'+cookieFlags,deviceCookie+'='+returnDevice+cookieFlags])
      return json(res,200,{})
    }
    if(!post&&route==='/api/live/stream')return subscribe(res,p)
    if(route==='/api/live/scene'&&post){
      const entry=presence.get(token)
      if(entry&&rooms.includes(data.scene)&&(entry.scene!==data.scene||data.active===true)){
        entry.scene=data.scene;entry.activity=activeTime();teachers()
      }
      return json(res,200,{})
    }
    if(route!=='/api/live')fail(404,'没有此操作')
    if(!post)return json(res,200,studentView(p))
    const {round}=p
    const {action,epoch,step,paused}=data
    if(epoch!==state.epoch||step!==round.lesson.step||paused!==state.paused)return json(res,409,studentView(p))
    if(action?.type==='priorityBefore'||action?.type==='priorityDraft'){
      const before=action.type==='priorityBefore'
      if(state.paused||!p.perspective||!validPriority(action.value)||(
        before?step!==0||round.accepted||!!round.lesson.listened?.arrival||validPriority(p.perspective.before):
        step!==3||!validPriority(p.perspective.before)||!!round.lesson.revision
      ))return json(res,409,studentView(p))
      if(before)update(p,{perspective:{before:action.value},idleFrom:activeTime(),log:addLog(p,'提交值班前的选择')})
      else update(p,{priorityDraft:action.value,idleFrom:activeTime()},false)
    }else if(action?.type==='readFinding'){
      if(!p.needsRead||state.paused||!round.lesson.revealed||step!==0)return json(res,409,studentView(p))
      update(p,{...(p.reminder?{hint:'',reminder:false}:{}),needsRead:false,round:follow(round,state),idleFrom:activeTime(),log:addLog(p,'阅读调查结论，前往会商')})
    }else if(action?.type==='help'||action?.type==='dismiss'){
      update(p,action.type==='help'?{help:!p.help,log:addLog(p,p.help?'取消求助':'请求帮助')}:{hint:'',reminder:false,log:addLog(p,'已读教师提示')})
    }else if(action?.type==='replay'){
      if(state.paused||step!==3||round.previous||round.lesson.revision)fail(409,'本轮不能再重演')
      const next=civicRules.apply('teacher',round,{type:'replay'})
      next.demo=false
      next.teamDraft.plan=''
      next.reflection=round.reflection
      next.stance=round.stance
      if(round.lesson.hall)next.lesson.hall=round.lesson.hall
      if(!valid(next))fail(409,'请核对上轮提交')
      update(p,{round:next,firstRound:round,priorityDraft:undefined,idleFrom:activeTime(),failures:0,log:addLog(p,'重演另一方案 · '+next.previous.verdict)})
    }else{
      if(action?.type==='example'||action?.type==='patch'&&Object.hasOwn(action.value??{},'person'))fail(403,'不能变更身份或调用演示答案')
      if(p.perspective&&!validPriority(p.perspective.before))return json(res,409,studentView(p))
      const closing=action?.type==='revision'&&p.perspective
      if(closing&&!validPriority(p.priorityDraft))return json(res,409,studentView(p))
      const next=civicRules.apply('student',round,action)
      if(typeof next==='number')return json(res,next,studentView(p))
      if(!valid(next))return json(res,400,studentView(p))
      const failures=action.type==='design'?(next.lesson.designPassed?0:(p.failures||0)+1):p.failures
      const now=activeTime()
      const notify=action.type!=='patch'||!!action.value.accepted||now-(p.broadcastAt??p.idleFrom??0)>15000
      const completed=p.reminder&&done({round:next},step)?{hint:'',reminder:false}:{}
      const choices=closing?{perspective:{before:p.perspective.before,after:p.priorityDraft,why:next.lesson.revision.replace(/^(保留|修订)原判断：/,'')},priorityDraft:undefined}:{}
      update(p,{...choices,...completed,round:follow(next,state,p.needsRead),idleFrom:now,broadcastAt:notify?now:p.broadcastAt??p.idleFrom??0,failures,log:addLog(p,record(action,next))},notify)
    }
    return json(res,200,studentView(person(token)))
  }
  async function listen(port,teacher){
    const server=createServer((req,res)=>handle(req,res,teacher).catch(e=>{
      if(!res.headersSent)json(res,e.status||400,{error:e.status?e.message:'课堂请求未完成'})
      else res.end()
    }))
    servers.push(server)
    server.listen(port,teacher?'127.0.0.1':host)
    await once(server,'listening')
    const ip=teacher?'127.0.0.1':host
    return 'http://'+ip+':'+server.address().port+'/'
  }
  const heartbeat=setInterval(()=>{for(const res of [...streams.keys(),...screens])res.write(': alive\n\n')},12000)
  async function close(){
    clearInterval(heartbeat)
    clearTimeout(boardTimer)
    for(const res of [...streams.keys(),...screens])res.end()
    await Promise.all(servers.map(server=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})))
  }
  try{
    studentUrl=await listen(studentPort,false)
    teacherUrl=await listen(teacherPort,true)
    return {studentUrl,teacherUrl,close}
  }catch(e){await close();throw e}
}
