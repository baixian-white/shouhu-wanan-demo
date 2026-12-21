import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, BookOpenCheck, Check, ChevronRight, ClipboardList, Copy, Download, HelpCircle, MonitorPlay, Pause, Play, Presentation, RefreshCw, Search, Send, UsersRound } from 'lucide-react'
import { choiceText, pairedResults, canShowPairs, type Perspective } from './lesson/perspective'
import { PersonalChoices } from './Perspective'
import { events } from './lesson'
import { done, firstChoiceCount, observations, type ScreenMode } from './liveSummary'
import { Bars, Guide, Projector, ProjectionControls, PairChart } from './LiveTeaching'
import { assessment, csvCell, scoreRound } from './lesson/scoring'
import { type Round } from './round'
import { Modal } from './CaseLayout'
import { Compare } from './Student'
import { Exports, ScoreProfile } from './Classroom'
import { LessonTimer, Roster, CompareControl } from './TeacherTools'
import { elapsed, attention, promptFor, type TimerState, type Identity } from './liveTools'
import './live.css'

export type Student={perspective?:Perspective;idleFrom:number;failures:number;needsRead:boolean;id:string;name:string;round:Round;firstRound?:Round;online:boolean;scene:string;help:boolean;hint:string;log:{at:number;text:string}[]}
export type Board={roster:Identity[];absent:string[];timer:TimerState;screen:ScreenMode;epoch:string;seq:number;code:string;capacity:number;step:number;revealed:boolean;paused:boolean;students:Student[];studentUrl:string;demoUrl:string}
export type Send=(data:Record<string,unknown>,throwError?:boolean)=>Promise<boolean>
const endpoint='/api/live'
const fmt=(t:number)=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false})
const places:Record<string,string>={street:'皖安城',lobby:'政务服务大厅',system:'技术值班室',meeting:'应急会商室',lab:'技术验收室',clinic:'医院联络席',review:'复盘中心'}
function reportRoom(active=false){
  const root=document.querySelector<HTMLElement>('.patrol,.world')
  const scene=document.querySelector('.aiModal[aria-label="成长档案"]')?'成长档案':
    document.querySelector('.civicFinale')?'万家灯火':document.querySelector('.closing')?'交班现场':
    root?places[root.dataset.room??'']:document.querySelector('.arrival')?'大厅开场':''
  if(scene)void request('/scene',{scene,active}).catch(()=>{})
}
async function request(path:string,data?:object){
  const response=await fetch(endpoint+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'操作未完成')
  return result
}
function Join({children}:{children:ReactNode}){
  const [name,enter]=useState<string>()
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    document.title='守护皖安 · 进入皖安城'
    request('/status').then(d=>enter(d.name)).catch(()=>{enter('');warn('课堂连接中断，请检查网络')})
  },[])
  useEffect(()=>{
    if(!name)return
    let timer=0
    const observer=new MutationObserver(()=>{clearTimeout(timer);timer=window.setTimeout(reportRoom,160)})
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-room']})
    let active=false
    const note=()=>{active=true}
    window.addEventListener('pointerdown',note)
    window.addEventListener('keydown',note)
    const repeat=setInterval(()=>{reportRoom(active);active=false},9000)
    return ()=>{
      observer.disconnect();clearTimeout(timer);clearInterval(repeat)
      window.removeEventListener('pointerdown',note)
      window.removeEventListener('keydown',note)
    }
  },[name])
  async function join(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setBusy(true)
    try{
      const data=await request('/join',Object.fromEntries(new FormData(e.currentTarget)))
      history.replaceState(null,'','#city')
      enter(data.name)
    }catch(err){warn(err instanceof Error?err.message:'请检查连接')}
    finally{setBusy(false)}
  }
  if(name)return children
  return <main className="liveJoin">
    <form onSubmit={join}>
      <div className="liveBrand"><img src="/wan.svg"/>守护皖安</div>
      <h1>皖安城</h1>
      <label>课堂码<input name="code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6} placeholder="老师公布的六位数字" autoComplete="off"/></label>
      <label>学号<input name="id" autoComplete="off" maxLength={24} required/></label>
      <label>姓名<input name="name" autoComplete="off" maxLength={20} required/></label>
      {error&&<p role="alert">{error}</p>}
      <button className="primary wide" disabled={busy||name===undefined}>进入皖安城<ArrowRight size={19}/></button>
    </form>
  </main>
}

function progress(p:Student){
  if(p.perspective&&p.perspective.before===undefined&&p.scene!=='皖安城')return '上岗前选择'
  if(p.needsRead)return '待阅读结论'
  const status=activity(p)
  return p.round.previous&&p.round.lesson.step<3?'重演 · '+status:status
}
function activity(p:Student){
  const {round:r}=p,s=r.lesson
  if(p.scene==='皖安城'&&!r.accepted)return '等待进入现场'
  if(!r.accepted)return s.listened?.arrival||s.hall?'观察等候区':'大厅开场'
  if(s.step===0)return !s.initial?'现场初判':s.scope==='none'||s.scope==='denied'?'核对授权':s.inspected.length<3?'核查记录 '+s.inspected.length+'/3':!s.diagnosis?'风险研判':s.revealed?'已公布结论':'已提交研判'
  if(s.step===1)return s.decision?'已提交方案':p.scene==='政务服务大厅'?'回访大厅':
    !r.previous&&!s.listened?.meeting?'听取会商意见':s.replies?.phone?'填写选择理由':'选择处置方案'
  if(s.step===2)return !s.designPassed?s.designLast?'验收待改进':'技术验收':
    !s.checked?'核对受理簿':!s.receipt&&!s.relief?'办理交接':s.bulletin?'已交付答复':
    s.replies?.father?'填写市民答复':s.replies?.familyFollow?'答复陈建国':'答复陈晓雨'
  return s.revision?r.reviewed?'已复核':'已归档':s.listened?.handover?'个人反思':s.replies?.follow?'核对交班簿':
    s.replies?.call?'答复老周':s.replies?.read?'安排回电':'大厅交班'
}
function download(b:Board,report=false){
  const rows=b.students.map(p=>{
    const r=p.round
    const scores=scoreRound(r)
    const archived=!!r.lesson.revision
    return [p.id,p.name,r.person,events[r.lesson.step].phase,progress(p),
      ...scores.dimensions.map(d=>archived?d.score:''),archived?scores.total:'',
      r.reviewed?scores.final:'',r.reviewed?scores.level:'',r.reviewed?r.feedback:'',choiceText(p.perspective?.before),choiceText(p.perspective?.after)]
  })
  const csv=[['学号','姓名','代号','阶段','进度','法治意识','职业伦理','社会责任','家国担当','综合初评','复核成绩','综合层级','教师评语','上岗前优先事项','交班后优先事项'],...rows]
  const content=report?b.students.map(p=>p.name+' · '+p.id+'\n'+(p.perspective?.after!==undefined?'上岗前　'+choiceText(p.perspective.before)+'\n交班后　'+choiceText(p.perspective.after)+'\n':'')+(assessment(p.round)??progress(p))+'\n'+p.log.map(l=>fmt(l.at)+'  '+l.text).join('\n')).join('\n\n──────────────\n\n'):
    csv.map(row=>row.map(csvCell).join(',')).join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:report?'text/plain':'text/csv'}))
  a.download='政务服务中心-'+b.code+(report?'-成长档案.txt':'-课堂成绩.csv')
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function Detail({p,send,close,nextReview}:{p:Student;send:Send;close:()=>void;nextReview?:()=>void}){
  const r=p.round
  const [msg,setMsg]=useState('')
  const [feedback,edit]=useState(r.feedback)
  const [adjustment,adjust]=useState(r.adjustment)
  const [alert,say]=useState('')
  const scores=scoreRound(r)
  const [saving,busy]=useState(false)
  const changed=!r.reviewed||adjustment!==r.adjustment||feedback.trim()!==r.feedback
  async function review(advance=false){
    busy(true)
    const ok=await send({type:'review',id:p.id,feedback,adjustment})
    busy(false)
    if(ok&&advance)nextReview?.()
    else say(ok?'已完成复核':'复核未保存，请检查课堂连接和评语后重试')
  }
  return <Modal title={p.name+'　'+p.id+'　·　'+progress(p)} close={()=>{
    if(saving)return
    if((adjustment!==r.adjustment||feedback.trim()!==r.feedback)&&!confirm('评语或分数还没保存，放弃本次修改？'))return
    close()
  }}>
    <div className="liveDetail">
      <div className="liveRow"><b>{p.online?p.scene||'在线':'离线'}　{p.help?'正在求助':''}</b>
        <button className="soft" onClick={async()=>{
          if(confirm('允许 '+p.name+' 在另一台电脑用原学号和姓名重新进入？原设备将退出。')&&await send({type:'releaseDevice',id:p.id}))say('已允许换机登录')
        }}>允许换机</button>
      </div>
      <ol className="liveTrack">{events.map((e,i)=><li key={e.phase} data-current={i===r.lesson.step}>
        <b>{e.phase}</b><span>{done(p,i)?'已提交':i===r.lesson.step?progress(p):'未开始'}</span>
      </li>)}</ol>
      <form className="liveRow" onSubmit={async e=>{e.preventDefault();if(await send({type:'hint',id:p.id,text:msg})){setMsg('');say('提示已送达课堂账号')}}}>
        <input placeholder="给这位同学一句提示" aria-label="教师提示" value={msg} maxLength={100} onChange={e=>setMsg(e.target.value)}/>
        <button className="primary" disabled={!msg.trim()}><Send size={16}/>发送提示</button>
      </form>
      {alert&&<p role="status">{alert}</p>}
      {p.hint&&<p className="hintPending">等学生查看提示　{p.hint}</p>}
      <PersonalChoices pair={p.perspective}/>
      {r.lesson.revision&&<>
        <ScoreProfile r={r} scores={scores}/>
        <section className="liveMark">
          <h3>教师复核</h3>
          <p>{r.lesson.revision}</p>
          <label>调整分数 <input type="range" min={-5} max={5} value={adjustment} onChange={e=>adjust(+e.target.value)}/> {adjustment>0?'+':''}{adjustment}　复核后 {Math.max(0,Math.min(100,scores.total+adjustment))} 分</label>
          <textarea aria-label="复核评语" placeholder="写下具体反馈" maxLength={600} value={feedback} onChange={e=>edit(e.target.value)}/>
          <div className="liveRow markActions"><Exports r={r} student={p}/>
            <button className="primary" disabled={saving||!changed} onClick={()=>review()}>{r.reviewed?'更新复核':'确认复核'}</button>
            {nextReview&&<button className="soft" disabled={saving} onClick={()=>changed?review(true):nextReview()}>{changed?'保存并复核下一位':'下一位待复核'}</button>}
          </div>
        </section>
      </>}
      <div className="liveColumns"><section><h3>已提交的内容</h3><Compare r={r}/>
        {p.firstRound&&<details className="record"><summary>首轮处置与答复</summary><Compare r={p.firstRound}/></details>}</section>
        <section><h3>现场记录</h3>{p.log.slice().reverse().map((item,i)=><p className="liveEvent" key={i}><time>{fmt(item.at)}</time>{item.text}</p>)}</section>
      </div>
    </div>
  </Modal>
}
function Desk({b,send}:{b:Board;send:Send}){
  const [student,select]=useState('')
  const [now,tick]=useState(Date.now)
  const [reminded,remind]=useState(false)
  useEffect(()=>{const id=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(id)},[])
  const [filter,show]=useState('全部')
  const [keyword,search]=useState('')
  const [dialog,prompt]=useState(location.hash==='#projection'?'project':'')
  function projection(on:boolean){
    history.replaceState(null,'',on?'#projection':location.pathname)
    prompt(on?'project':'')
  }
  const [tab,choose]=useState(0)
  const [reviewFilter,filterMark]=useState('全部')
  function switchTab(i:number){choose(i);show('全部');filterMark('全部');search('')}
  const [copied,copy]=useState(false)
  const {step}=b
  const students=b.students.filter(p=>!b.absent.includes(p.id))
  const expected=b.roster.length?b.roster.length-b.absent.length:b.capacity
  const ms=elapsed(b.timer,now)
  const issue=(p:Student)=>attention(p,step,ms)
  const flagged=students.filter(p=>issue(p))
  const outstanding=students.filter(p=>!done(p,step))
  const offline=outstanding.filter(p=>!p.online).length
  const local=b.studentUrl.startsWith("http://127.0.0.1:")
  const selected=students.find(p=>p.id===student)
  const online=students.filter(p=>p.online).length
  const helped=students.filter(p=>p.help).length
  const submitted=students.filter(p=>done(p,step)).length
  const stage=events[step],next=events[step+1]
  const reveal=step===0&&!b.revealed
  const action=reveal?'公布调查结论':next?'发布'+next.time+' · '+next.phase:'查看量化评价'
  const waiting=students.length-firstChoiceCount(students)
  const marks=(p:Student)=>p.round.reviewed?'已复核':p.round.lesson.revision?'待复核':'未归档'
  const unchecked=students.filter(p=>marks(p)==='待复核')
  const behind=(p:Student)=>p.round.lesson.step<step&&!p.round.previous
  const visible=students.filter(p=>(p.name+p.id).toLowerCase().includes(keyword.trim().toLowerCase())&&(
    tab?reviewFilter==='全部'||reviewFilter===marks(p):
    filter==='全部'||(filter==='需要关注'?!!issue(p):filter==='求助'?p.help:filter==='离线'?!p.online:filter==='已提交'?done(p,step):
    filter==='仍在之前阶段'?behind(p):filter==='重演中'?p.round.previous&&!p.round.lesson.revision:!done(p,step))))
  const queue=visible.filter(p=>marks(p)==='待复核')
  const nextReview=queue.find(p=>p.id!==student)
  const pairs=pairedResults(students)
  const guide=promptFor(students,step,b.revealed)
  async function release(){
    if(await send({type:reveal?'reveal':'release'})){prompt('');switchTab(0)}
  }
  if(dialog==='project')return <Projector exit={()=>projection(false)}/>
  return <main className="liveDesk">
    <header><div className="liveBrand"><img src="/wan.svg"/>守护皖安</div><span>教师控制台</span>
      <LessonTimer b={b} send={send} now={now}/>
      <Roster b={b} send={send}/>
      {b.demoUrl&&<a href={b.demoUrl} target="_blank" rel="noreferrer"><MonitorPlay size={18}/>同屏演示</a>}
      <button onClick={()=>projection(true)}><Presentation size={18}/>匿名投屏</button>
      <button onClick={()=>prompt('new')}><RefreshCw size={16}/>新课堂</button>
    </header>
    <div className="liveWrap">
      <div className="liveHero">
        <div><small>政务服务中心　/　数字为民</small><h1>医保告警 · 最后的三十分钟</h1></div>
        <button className="liveAddress" onClick={async()=>{try{await navigator.clipboard.writeText(b.studentUrl);copy(true);setTimeout(()=>copy(false),1800)}catch{prompt('join')}}}>
          <small>{copied?'已复制':local?'学生入口 · 仅本机':'学生入口 · 局域网'}</small><span>{b.studentUrl}<Copy size={15}/></span>
        </button>
        <button className="liveCode" onClick={()=>prompt('join')}><small>课堂码</small><b>{b.code}</b></button>
      </div>
      <section className="liveControl">
        <div className="liveSteps">{events.map((e,i)=><div key={e.time} data-now={i===step} data-past={i<step}>
          <i>{i<step?<Check size={15}/>:i+1}</i><div><b>{e.phase}</b><small>{e.time}</small></div>
        </div>)}</div>
        <button className="soft" onClick={()=>send({type:'pause'})}>{b.paused?<Play size={17}/>:<Pause size={17}/>}{b.paused?'继续课堂':'暂停课堂'}</button>
        <button className="primary" disabled={!!next&&(b.paused||!submitted)}
          onClick={()=>{if(!next)switchTab(1);else{remind(false);prompt('release')}}}>{action}<ArrowRight size={17}/></button>
      </section>
      <div className="liveMain">
        <section className="liveRoster">
          <div className="liveStats">
            {['已入场','在线','本阶段已提交','求助'].map((label,i)=><div key={label}><small>{label}</small><b>{[students.length,online,submitted,helped][i]}</b>{i===0&&<span> / {expected}</span>}</div>)}
          </div>
          <div className="liveRow liveTabs">
            {['学生进度','量化评价'].map((label,i)=><button key={label} aria-pressed={tab===i} onClick={()=>switchTab(i)}>{label}</button>)}
            <label><Search size={16}/><input aria-label="搜索学生" placeholder="姓名或学号" value={keyword} onChange={e=>search(e.target.value)}/></label>
            {tab?<select aria-label="复核筛选" value={reviewFilter} onChange={e=>filterMark(e.target.value)}>
              {['全部','待复核','已复核','未归档'].map(f=><option key={f}>{f}</option>)}
            </select>:<select aria-label="进度筛选" value={filter} onChange={e=>show(e.target.value)}>
              {['全部','需要关注','未提交','已提交','仍在之前阶段','重演中','求助','离线'].map(f=><option key={f}>{f}</option>)}
            </select>}
          </div>
          {!!tab&&students.length>0&&<div className="liveRow markSummary">
            <span>归档 {unchecked.length+students.filter(p=>p.round.reviewed).length} 份　待复核 {unchecked.length} 份</span>
            {queue.length>0&&<button onClick={()=>select(queue[0].id)}>开始复核<ChevronRight size={16}/></button>}
          </div>}
          {!students.length?<div className="liveEmpty"><UsersRound size={36}/><h2>等待学生进入课堂</h2>
            <p>{local?'在本机打开学生入口，输入课堂码、学号和姓名即可试课。':'让学生在电脑上打开学生入口，输入课堂码、学号和姓名。'}</p>
            <button className="soft" onClick={()=>prompt('join')}>展示入场信息<ChevronRight size={16}/></button></div>:
            !visible.length?<div className="liveEmpty">没有符合条件的学生</div>:
            !tab?<div className="liveCards">{visible.map(p=>{
              const ready=done(p,step)
              return <button key={p.id} title={p.name+' · '+p.id+' · '+p.scene+' · '+progress(p)} className="liveCard" onClick={()=>select(p.id)} data-state={p.help?'help':!p.online?'offline':ready?'done':issue(p)?'attention':'working'}>
                <b><i/>{p.name}{p.help?<HelpCircle size={16}/>:ready&&<Check size={16}/>}</b>
                <span>{issue(p)&&!p.needsRead?issue(p):behind(p)?'仍在'+events[p.round.lesson.step].phase:p.scene||events[p.round.lesson.step].phase}</span>
                <small>{progress(p)}</small>
              </button>
            })}</div>:<div className="liveScores"><table>
              <thead><tr>{['姓名','法治意识','职业伦理','社会责任','家国担当','初评','复核'].map(h=><th key={h}>{h}</th>)}</tr></thead>
              <tbody>{visible.map(p=>{
                const r=p.round,s=scoreRound(r)
                return <tr key={p.id} onClick={()=>select(p.id)}><td><button title={p.id}>{p.name}</button><small>{p.id}</small></td>
                  {s.dimensions.map(d=><td key={d.name}>{r.lesson.revision?d.score:'—'}</td>)}
                  <td>{r.lesson.revision?s.total:'—'}</td><td>{r.reviewed?s.final:r.lesson.revision?'待复核':'未归档'}</td>
                </tr>})}</tbody></table></div>}
        </section>
        <aside className="liveAside">
          <section className="liveSummary"><h2><ClipboardList size={20}/>课堂观察</h2>
            <div className="liveStatus"><b>{b.paused?'课堂暂停':!students.length?'等待入场':stage.phase+'进行中'}</b>
              <p>{b.paused?'学生的操作已暂停。':!students.length?'打开独立投屏，展示学生入口和课堂码。':!submitted?['等待学生提交研判。','等待学生提交处置方案。','完成双防线验收和市民答复后可进入反思。','等待学生完成反思归档。'][step]:
                !next?'已归档 '+submitted+' 份，已复核 '+students.filter(p=>p.round.reviewed).length+' 份。':reveal?'先公布调查结论，再发布抉择。':'已提交的同学可以先走，其他同学补交后自动跟进。'}</p>
            </div>
            {step===3&&outstanding.some(p=>!p.hint)&&<button className="liveRequest" onClick={()=>send({type:'remind'})}>提醒未提交学生<ChevronRight size={16}/></button>}
            {!!flagged.length&&<button className="liveRequest" onClick={()=>{switchTab(0);show('需要关注')}}>
              {flagged.length} 人需要关注<ChevronRight size={16}/></button>}
            {students.some(behind)&&<button className="liveRequest" onClick={()=>{switchTab(0);show('仍在之前阶段')}}>
              {students.filter(behind).length} 人还在前面阶段<ChevronRight size={16}/></button>}
            {students.filter(p=>p.help).map(p=><button className="liveRequest" key={p.id} onClick={()=>select(p.id)}>{p.name} 请求帮助<ChevronRight size={16}/></button>)}
          </section>
          <ProjectionControls screen={b.screen} step={step} waiting={waiting} change={mode=>void send({type:'screen',mode})}/>
          {step===3&&pairs.eligible>0&&<button className="compareBtn" onClick={()=>prompt('pairs')}>同题前后对比　{pairs.count} / {pairs.eligible}</button>}
          <CompareControl b={b} students={students} send={send}/>
          <Guide start={guide.index} question={guide.question} key={step+'-'+b.revealed}/>
          <Bars groups={observations(students).slice(0,step?2:1)}/>
          <div className="liveRow liveDownloads" data-marking={!!tab}>
            <button disabled={!students.length} onClick={()=>download({...b,students})}><Download size={17}/>导出成绩</button>
            <button disabled={!students.length} onClick={()=>download({...b,students},true)}><BookOpenCheck size={17}/>成长档案</button>
          </div>
        </aside>
      </div>
    </div>
    {selected&&<Detail key={selected.id} p={selected} send={send} nextReview={nextReview?()=>select(nextReview.id):undefined} close={()=>select('')}/>}
    {dialog==='pairs'?<Modal title="同题前后对比" close={()=>prompt('')}>
      <div className="pairPreview">
        <PairChart data={pairs}/>
        {canShowPairs(students,step)?
          <button className="primary" onClick={async()=>{if(await send({type:'screen',mode:'pairs'}))prompt('')}}>投屏展示前后对比</button>:
          <p>{pairs.eligible<2?'至少两人完成两次选择后可以投屏。':'还有 '+(pairs.eligible-pairs.count)+' 人未完成两次选择，交齐后可以投屏。'}</p>}
      </div>
    </Modal>:dialog&&<Modal title={dialog==='join'?'学生入场':dialog==='new'?'开始新课堂？':action} close={()=>prompt('')}>
      <div className="liveConfirm">
        {dialog==='join'?<><h2>{b.studentUrl}</h2><p>{local?'本机试课 · 在这台电脑打开学生入口，输入课堂码':'在电脑浏览器打开以上地址，输入课堂码'}</p><strong>{b.code}</strong></>:
        dialog==='new'?<><p>当前 {b.students.length} 人的记录会存入备份。所有学生退出，生成新的课堂码。</p>
          <button className="primary" onClick={()=>send({type:'new'})}>保存并开始新课堂</button></>:
        <><h2>{submitted} 人已提交，{outstanding.length-offline} 人正在进行</h2>
          <p>未提交且离线 {offline} 人　{b.roster.length?'未签到':'空余名额'} {expected-students.length} 人　缺席 {b.absent.length} 人</p>
          {!!outstanding.length&&<p className="missingNames">{outstanding.map(p=>p.name+(p.online?'':'（离线）')).join('、')}</p>}
          <p>{step===0?'还没交研判的同学，提交后先阅读调查结论，再去会商。':'已提交的同学进入下一阶段，其他同学补交后跟进。'}</p>
          <div className="liveRow releaseChoices">
            <button className="soft" onClick={()=>prompt('')}>继续等待</button>
            {!!outstanding.length&&<button className="soft" disabled={reminded||outstanding.every(p=>!!p.hint)} onClick={async()=>{
              if(await send({type:'remind'}))remind(true)
            }}>{reminded?'已提醒':'提醒未提交学生'}</button>}
            <button className="primary" disabled={b.paused||!submitted} onClick={release}>确认发布</button>
          </div></>}
      </div>
    </Modal>}
  </main>
}
function TeacherLive(){
  const [b,set]=useState<Board>()
  const [error,warn]=useState('')
  const [offline,disconnect]=useState(false)
  function receive(next:Board){set(prev=>!prev||next.seq>=prev.seq?next:prev)}
  useEffect(()=>{
    document.title='守护皖安 · 教师课堂'
    const s=new EventSource(endpoint+'/stream')
    s.onmessage=e=>{receive(JSON.parse(e.data));disconnect(false)}
    s.onerror=()=>disconnect(true)
    return ()=>s.close()
  },[])
  const send:Send=async (data,throwError)=>{
    if(!b||offline){if(throwError)throw Error('正在重连课堂，请稍后再试');return false}
    warn('')
    try{
      receive(await request('',{epoch:b.epoch,step:b.step,paused:b.paused,revealed:b.revealed,...data}))
      return true
    }catch(e){if(throwError)throw e;warn(e instanceof Error?e.message:'请检查网络连接');return false}
  }
  return <>{b?<Desk b={b} key={b.epoch} send={send}/>:<main className="loading">正在连接课堂</main>}
    {(offline||error)&&<button className="storage" role="alert" onClick={()=>warn('')}>{offline?'课堂连接中断，正在重连':error}</button>}</>
}
export default function LiveClass({children}:{children:ReactNode}){
  if(document.documentElement.dataset.class!=='teacher')return <Join>{children}</Join>
  return location.hash==='#screen'?<Projector/>:<TeacherLive/>
}
