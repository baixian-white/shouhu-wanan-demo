import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, ClipboardList, Clock3, DoorOpen, Map, MessageCircle, ScanSearch, X } from 'lucide-react'
import { patrol, type PatrolState, type Place, type Spot } from './world/patrol'
import { events, getFinding, getService, layers } from './lesson'
import { handoff, meetingResult, urgentRule } from './lesson/voices'
import { byRoom } from './lesson/materials'
import { Reader } from './Materials'
import { Talk } from './Talk'
import { CitizenScreen, opinions, speakers } from './Story'
import { handover, ledger } from './Practice'
import { CivicTransfer } from './CivicTransfer'
import { failedTest, type Safety } from './lesson/journey'
import { InitialWork, InitialRecord, DecisionRecord, TeamWork, PriorityCheck } from './Student'
import { Investigation, InvestigationRecord } from './Investigation'
import type { FamilyMood } from './world/scene'
import { repeatsRoute, type PanelProps } from './round'
import './arrival.css'
import './field.css'

type Sheet='initial'|'scope'|'proof'|'record'|'map'|'phone'|'team'|'reader'|'reserve'|'review'
type Props={p:PanelProps;safety:Safety;blocked:boolean;familyMood?:FamilyMood;timeline:()=>void;recap:()=>void;overview:()=>void}
const station=['browser','application','storage'] as const
const names=['安全工程师','医保负责人','李工 · 技术负责人','王姐 · 医保窗口']
const places={lobby:'政务服务大厅',system:'技术值班室',meeting:'应急会商室',lab:'技术验收室',clinic:'医院联络席'}
const prompt:Record<Spot,string>={
  wu:'走到吴阿姨身边',
  staff:'接收事件委托',warrant:'查看核查授权书',li:'询问李工',door:'进入技术值班室',
  browser:'核对登录记录',application:'核对服务回传',storage:'核对归属与授权',
  parameters:'部署参数化查询',authorization:'部署服务端权限隔离',test:'提交技术验收',
  family:'听陈晓雨说',terminal:'查陈建国的受理簿',desk:'找经办岗核对陈建国的申请',
  table:'参加会商',reserve:'查看 03 号窗口',
}


export default function FieldCase({p,safety,blocked,familyMood,timeline,recap,overview}:Props){
  const replying=!!familyMood
  const {r,act,patch}=p, s=r.lesson
  const practice=s.step===2
  const [workplace,switchTo]=useState<'lab'|'clinic'>(s.designPassed||s.checked&&!s.bulletin?'clinic':'lab')
  const [heard,listen]=useState(s.checked)
  const [conversation,talk]=useState<'family'|'terminal'>()
  const {value:guard}=safety
  const parameters=guard==='parameters'||guard==='both'
  const authorization=guard==='authorization'||guard==='both'
  const handled=!!s.receipt||s.relief
  const lab=practice&&workplace==='lab'
  const clinic=practice&&!lab
  const transfer=lab&&!!s.webReview&&!s.designPassed
  const labStop=s.designPassed||transfer?undefined:!parameters?'parameters':!authorization?'authorization':'test'
  const clinicStop=s.bulletin?undefined:handled?'family':s.checked?'desk':heard?'terminal':'family'
  const failed=guard&&guard!=='both'&&guard===s.designLast?guard:undefined
  const permitted=s.scope==='limited'||s.scope==='narrowed'
  const [technical,enterTech]=useState(permitted)
  const [visit,returnToHall]=useState(false)
  const [li,briefed]=useState(!!s.inspected.length)
  const [meetingDoor,enterMeeting]=useState(s.step===1)
  const crossing=s.step===1&&!meetingDoor&&!s.decision&&!r.previous
  const [speaker,speak]=useState<number>()
  const [joined,join]=useState(!!r.previous||p.reserveFound)
  const [sheet,open]=useState<Sheet>()
  const [view,show]=useState<number>()
  const [reserve,check]=useState(0)
  const [wuHeard,heardWu]=useState(false)
  const [askingWu,askWu]=useState(false)
  const [premature,clarify]=useState(false)
  const [normal,compare]=useState(false)
  const [failure,fail]=useState(false)
  const [hint,remind]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null), marker=useRef<HTMLButtonElement>(null)
  const controls=useRef<ReturnType<typeof patrol>|undefined>(undefined)
  const body=useRef<HTMLDivElement>(null)
  const paused=blocked||s.paused
  const room:Place=practice?workplace:crossing?'system':s.step===1?(visit&&!s.decision?'lobby':'meeting'):technical&&permitted?'system':'lobby'
  const firstMissing=station.findIndex((_,i)=>!s.inspected.includes(i))
  const unlocked=p.reserveFound||r.teamDraft.plan==='all'&&r.teamDraft.verified
  const canSearch=!s.decision&&!unlocked&&!repeatsRoute(r.previous,'all',true)
  const meeting=room==='meeting'
  const speaking=speaker!==undefined||!!conversation||askingWu
  const fromTerminal=view!==undefined
  const stop:Spot|undefined=speaking||fromTerminal?undefined:lab?labStop:clinic?clinicStop:crossing?'door':
    room==='lobby'?s.step===1?wuHeard?'reserve':'wu':!s.initial?'staff':permitted?'door':'warrant':
    room==='system'?s.diagnosis?undefined:!li?'li':firstMissing>=0?station[firstMissing]:undefined:
    s.decision||joined?undefined:'table'
  const action=stop==='family'&&handled?'把办理结果告诉陈晓雨':crossing?'进入应急会商室':stop==='staff'&&r.accepted?'记录个人初判':stop?prompt[stop]:''
  const goal=lab?guard==='both'?'两项已部署，复测老周的查询':guard?'核对两道防线　1 / 2':'核对两道防线　0 / 2':
    clinic?handled?'把结果交到家属手里':s.checked?'带上受理簿去经办岗':heard?'查陈建国的申请进度':'陈建国的备案 · 18:00 停止发号':
    crossing?'带上研判结论，前往会商室':room==='lobby'?s.step===1?wuHeard?'查查吴阿姨说的纸质台账':'问问吴阿姨，上回停机时怎么办的':!s.initial?'去窗口记录老周的求助':permitted?'带上老周这次查询的核查授权':'核对委托范围':
    room==='system'?s.diagnosis?'老周的查询 · 等待会商':!li?'找李工调取老周的查询记录':'核对查询记录　'+s.inspected.length+' / 3':
    s.decision?'核对当班安排':'三件申请，今天怎么接？'
  function arrive(id:Spot){
    if(paused||sheet||id!==stop)return
    if(id==='wu')askWu(true)
    else if(id==='parameters'||id==='authorization')safety.toggle(id)
    else if(id==='test'&&guard)act({type:'design',value:guard})
    else if(id==='family'){
      if(handled)act({type:'bulletin',value:r.bulletinDraft})
      else talk('family')
    }else if(id==='terminal'){act({type:'check'});talk('terminal')}
    else if(id==='desk')act({type:getService(s).intake?'issue':'relief'})
    else if(id==='staff'){
      if(!r.accepted)patch({accepted:true})
      open('initial')
    }else if(id==='warrant')open('scope')
    else if(id==='door'){if(crossing)enterMeeting(true);else enterTech(true)}
    else if(id==='li')speak(-1)
    else if(id==='table')speak(0)
    else if(id==='reserve')open('reserve')
    else {
      const i=station.findIndex(item=>item===id)
      if(i>=0){act({type:'inspect',value:i});show(i)}
    }
  }
  function backToMeeting(){
    returnToHall(false)
    askWu(false)
    open(undefined)
  }
  function comparePlans(){
    returnToHall(false)
    open('team')
  }
  function search(){
    open(undefined);speak(undefined);join(true);returnToHall(true)
  }
  function next(){
    if(speaker===undefined)return
    if(speaker===-1){briefed(true);speak(undefined)}
    else if(speaker<3)speak(speaker+1)
    else {join(true);speak(undefined)}
  }
  function approach(){
    if(!stop||sheet||paused)return
    if(failure)arrive(stop)
    else controls.current?.approach()
  }
  const close=()=>{open(undefined);compare(false)}
  const sceneTime=meeting&&s.decision?(s.decision.plan==='query'?'17:48':'17:44'):events[s.step].time
  const config:PatrolState={
    room,stop,frozen:paused&&(!replying||s.paused),locked:paused||!!sheet||speaking||fromTerminal, replying,
    close:askingWu?'wu':conversation??(replying?'family':speaker===-1?'li':view!==undefined?station[view]:sheet==='reserve'?'reserve':sheet==='initial'?'staff':sheet==='scope'?'warrant':undefined),
    speaker:speaker!==undefined?speakers[speaker]:undefined,
    hall:{...getService(s),walking:true,familyMood,view:room,queue:3,time:sceneTime,confirmed:s.revealed,
      reserveCheck:visit?(sheet==='reserve'||reserve?Math.min(reserve+1,3):0):0,
      parameters,authorization,attempt:s.designLast,passed:s.designPassed,webReview:s.webReview,
      active:conversation??(replying?'family':meeting&&speaker!==undefined?speakers[speaker]:view!==undefined?station[view]:undefined),
      inquiry:permitted?{inspected:s.inspected,phase:s.revealed?'confirmed':firstMissing<0?'incident':'boundary'}:undefined,
      plan:s.decision?.plan,verified:s.decision?.verified,decided:!!s.decision,playback:normal?'normal':'incident'},
    arrive,
  }
  const current=useRef(config)
  current.current=config
  useEffect(()=>{
    try{
      controls.current=patrol(canvas.current!,marker.current!,()=>current.current)
      return ()=>controls.current?.dispose()
    }catch(err){console.error(err);fail(true)}
  },[])
  useEffect(()=>{
    if(!meeting||paused||!joined||!canSearch||sheet)return
    const id=setTimeout(()=>remind(true),14000)
    return ()=>clearTimeout(id)
  },[meeting,paused,joined,canSearch,sheet])
  useEffect(()=>{close();show(undefined);speak(undefined);askWu(false);compare(false)},[s.step,!!s.initial,permitted,!!s.diagnosis,!!s.decision])
  useEffect(()=>{
    if(s.bulletin){open(undefined);talk(undefined)}
    if(handled)talk(undefined)
  },[!!s.bulletin,handled])
  useEffect(()=>{if(s.diagnosis)enterTech(true)},[!!s.diagnosis])
  useEffect(()=>{
    body.current?.scrollTo(0,0)
    body.current?.querySelector<HTMLButtonElement>('header button')?.focus({preventScroll:true})
  },[sheet,reserve])
  useEffect(()=>{
    if(paused||sheet==='reader')return
    const key=(e:KeyboardEvent)=>{
      if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
      if(e.key==='Escape'){
        e.stopPropagation()
        if(sheet)close()
        else if(fromTerminal)show(undefined)
        else open('map')
        return
      }
      if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
      if(!sheet&&e.code==='Tab'&&!e.shiftKey&&!(e.target instanceof HTMLButtonElement)){
        e.preventDefault();open('record')
      }
      if(e.repeat||sheet)return
      if(e.code==='KeyE')approach()
      if(e.code==='KeyM')open('map')
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  })
  const title=sheet==='record'?'值班记录':sheet==='map'?'场景地图':sheet==='initial'?'01 号窗口 · 现场初判':sheet==='scope'?'核查授权书 · 老周的查询':
    sheet==='proof'?'技术值班室 · 研判':sheet==='team'?'应急会商 · 三件申请':sheet==='phone'?'17:29 · 现场快照':sheet==='reserve'?'03 号窗口 · 应急预案':'回传对照'
  const changeWorkplace=()=>{
    close();talk(undefined);switchTo(lab?'clinic':'lab')
  }
  const travel=lab?'前往医院联络席':'返回技术验收室'
  const free=!replying&&!sheet&&!speaking&&!fromTerminal
  return <section className="arrival patrol" aria-label={places[room]} data-room={room} data-replying={replying||undefined} inert={paused}>
    <div className="familyFrame" aria-hidden="true"/>
    <canvas inert={!!sheet} tabIndex={0} ref={canvas} aria-label={places[room]+'三维场景'}/>
    {failure&&!(practice&&s.webReview)&&<div className="arrFlat">三维画面加载失败 <button onClick={overview}>打开全景工作台</button></div>}
    <div className="fieldHud" hidden={replying} inert={!!sheet}>
      <div className="arrTime"><Clock3 size={17}/>{sceneTime}<span>{places[room]}</span></div>
      <div className="fieldTools">
        <button aria-label="场景地图" onClick={()=>open('map')}><Map/>地图 <kbd>M</kbd></button>
        <button aria-label="值班记录" onClick={()=>open('record')}><ClipboardList/>值班记录</button>
        <button aria-label="随案资料" onClick={()=>open('reader')}><BookOpen/><span>随案资料</span></button>
      </div>
      {free&&stop&&<div className="arrTask"><b>值班任务</b>{goal}</div>}
    </div>
    <button ref={marker} className="arrTarget" data-target={stop} hidden={!stop||!free} onClick={approach} aria-label={action}>
      {stop==='door'?<DoorOpen/>:stop==='li'||stop==='staff'||stop==='table'||stop==='family'||stop==='desk'?<MessageCircle/>:<ScanSearch/>}<kbd>E</kbd>{action}
    </button>
    {practice&&free&&stop&&<div className="arrHint shiftHint">
      {lab?failed?failedTest(failed):guard==='both'?'李工：“用老周那次查询复测，看看他能收到哪几条。”':
        parameters?'输入只作数据。接下来，谁来核对每条记录归谁？':
        authorization?'归属和代查权限已核对。还得确保输入不会改变查询含义。':
        s.bulletin?'李工：“家属收到答复了。咱们再核对一次，老周能看到谁的记录？”':
        s.checked?'李工：“联络席在跟进陈建国的备案。我们来复测老周这次查询。”':
        '李工：“我来修复，你负责复测。王姐在医院联络席等你核对通道，发号由她办理。”':
        handled?ledger(s):s.checked?handover(s):heard?'陈建国的回执 · 17:28 补交。去终端看看受理号一栏。':'陈建国：“办材料的事，请晓雨陪我听吧。”王姐核对了父女俩的身份和代办授权。'}
      <small>点击标记或按 E 走近</small>
      {lab&&guard&&guard!=='both'&&!failed&&<button onClick={()=>act({type:'design',value:guard})}>先验这一项</button>}
      <button onClick={changeWorkplace}>{travel}</button>
    </div>}
    {transfer&&free&&<CivicTransfer r={r} act={act} paused={paused}/>}
    {practice&&free&&!stop&&!transfer&&<section className="fieldLine storySpeech">
      <b>{lab?'李工 · 双防线验收通过':'陈晓雨 · 已收到答复'}</b>
      <p>{lab?'老周只能看到自己的记录，陈建国的那条已经拦下了。自助查询仍暂停，等上线审批。':
        s.receipt?'“爸，受理单我替你收好啦。咱们等医保窗口的消息。”':
        '“爸，五点二十八分交的材料还在。咱们把复核单收好，等窗口的消息。”'}</p>
      {s.bulletin&&s.designPassed&&<p>王姐来电：“快六点了。回大厅一趟吧，等候区还有人。”</p>}
      <button onClick={()=>open('record')}>核对交班记录</button>
      <button onClick={changeWorkplace}>{travel} <ArrowRight/></button>
    </section>}
    {conversation==='terminal'&&!s.checked&&!sheet&&<div className="arrHint" role="status">正在核对陈建国的受理簿…</div>}
    {conversation&&!sheet&&(conversation!=='terminal'||s.checked)&&<Talk key={conversation} paused={paused}
      name={conversation==='family'?'陈晓雨 · 患者家属':'医保终端 · 陈建国的补交回执'}
      line={conversation==='family'?events[2].body:ledger(s)}
      label={conversation==='family'?'去核对受理簿':'带记录去经办岗'}
      next={()=>{listen(true);talk(undefined)}}/>}
    {!practice&&free&&stop&&<div className="arrHint">
      {visit?wuHeard?'吴阿姨：“上回就在那里办的。”':'吴阿姨把手机凑到眼前，又抬头看了看窗口。':stop==='li'?'李工：“你看，三份记录都在这儿。”':stop==='table'?'“值班的同志到了，咱们开始吧。”':crossing?'“窗口还等着答复，咱们去开会。”':stop==='door'?'核查范围已确认，李工在值班室等你。':'点击标记或按 E 走近'}
      <small>点击地面移动<span>　·　W A S D 行走</span></small>
      {visit&&<button onClick={backToMeeting}>返回会商室</button>}
    </div>}
    {askingWu&&!sheet&&<Talk paused={paused} name="吴阿姨" line="上回电脑也停过。最右边那个窗口，姑娘拿本子给我记下了。你去问问，今天还能不能这么办？"
      label="去看看她指的窗口" next={()=>{heardWu(true);askWu(false)}}/>}
    {speaker!==undefined&&!sheet&&<Talk key={speaker} paused={paused} name={speaker===-1?'李工 · 技术值班室':names[speaker]}
      line={speaker===-1?'照片里有两行。我们先核对谁登录，再看服务发回了什么，最后查查第二条记录归谁。':opinions[speaker]}
      label={speaker===-1?'开始核对':speaker===3?'参与讨论':'下一位'} next={next}/>}
    {view!==undefined&&!sheet&&<section className="fieldLine" aria-label="当班记录">
      <b>老周的查询　{layers[view].title}</b><p>{layers[view].observed}</p>
      <button onClick={()=>show(undefined)}>收好记录，继续调查 <ArrowRight/></button>
    </section>}
    {free&&!stop&&room==='system'&&<section className="fieldLine storySpeech">
      <b>{s.diagnosis?s.revealed?'调查结论已复核':'个人研判已封存':'李工 · 三份记录已齐'}</b>
      <p>{getFinding(s)??(s.diagnosis?'已交值班负责人复核。':'老周确实是本人登录。哪两份记录能说明，他收到了无权查看的内容？')}</p>
      <button onClick={()=>open('review')}>对照查询记录</button>
      <button onClick={()=>open('proof')}>{s.diagnosis?'查看研判记录':'提交风险研判'} <ArrowRight/></button>
    </section>}
    {free&&meeting&&!stop&&<section className="fieldLine storySpeech">
      <b>{s.decision?(s.decision.verified?(s.decision.plan==='all'?'03 号窗口已核准 · 一件急件':'独立受理已复验 · 三件可接'):'三件留档 · 等待复核'):'医保负责人 · 离大厅交班还有十分钟'}</b>
      <p>{s.decision?meetingResult(s.decision):
        unlocked?'03 号窗口可以申请了。17:43 能确认一件急件。等到 17:48，有机会三件都接，也可能全得等。':
        hint?'王姐：“吴阿姨上回也碰到过停机。问问她，那天在哪儿办的？”':'自助查询已停。陈晓雨 17:45 进检查室，今天能接几件？在她进去前，能给什么准信？'}</p>
      {s.decision&&<p>{handoff}</p>}
      {canSearch&&<button onClick={search}>回大厅听听吴阿姨怎么说</button>}
      {!s.decision&&<button onClick={()=>speak(0)}>再听一遍</button>}
      <button onClick={()=>open(s.decision?'record':'team')}>{s.decision?'回看会商记录':unlocked?'比较三种安排':'选择接件安排'} <ArrowRight/></button>
    </section>}
    {sheet==='reader'&&!paused&&<Reader lesson={s} initial={byRoom[room]} close={close}/>}
    {sheet&&sheet!=='reader'&&<div className={sheet==='reserve'?'fieldMask reserveMask':'fieldMask'}>
      <div className="fieldSheet aiBoard civicBoard" role="dialog" aria-modal="true" aria-label={title} ref={body}>
        <header><strong>{title}</strong><button className="icon" aria-label="返回现场" onClick={close}><X/></button></header>
        <div className="caseTask">
          {sheet==='initial'&&<><p>老周的截图能证明什么？还需要查什么？</p>{r.accepted?<InitialWork {...p}/>:<p>正在调取委托…</p>}</>}
          {sheet==='scope'&&<><p>值班岗授权核对老周这次查询的登录、回传、归属和代查关系。</p><Investigation {...p} field/></>}
          {sheet==='proof'&&<Investigation {...p} field/>}
          {sheet==='phone'&&<CitizenScreen close={close}/>}
          {sheet==='review'&&<>
            <div className="options">{['本次查询 · 两人','正常查询 · 仅本人'].map((label,i)=><button key={label} aria-pressed={normal===!!i} className={normal===!!i?'selected':''} onClick={()=>compare(!!i)}>{label}</button>)}</div>
            {layers.map(layer=><article key={layer.title}><b>{layer.title}</b><p>{normal?layer.normal:layer.observed}</p></article>)}
          </>}
          {sheet==='team'&&<TeamWork {...p} field unlocked={unlocked} visit={search}/>}
          {sheet==='reserve'&&<section className="reserveDesk" aria-live="polite">
            {reserve===0?<><h3>王姐翻开了上次的交接簿</h3>
              <blockquote>线上全停时，可申请人工接件。经办人核对身份，逐件登记。</blockquote>
              <p>王姐：“先弄清楚这本台账和出问题的查询机连不连。要是连着，就不能用。”</p>
              <button className="primary wide" onClick={()=>check(1)}>请李工核对台账</button>
            </>:reserve===1?<><h3>李工 · 台账已核对</h3>
              <p>“用的是纸质台账，不连查询机。至于今天还剩几个名额，我可说了不算。”</p>
              <p>陈晓雨又打来电话。现在能答应她吗？</p>
              <button className="soft wide" onClick={()=>clarify(true)}>告诉她，窗口能接她父亲的材料</button>
              {premature&&<p role="status">王姐指了指空着的核准栏。“谁能批？能接几件？咱们得先问清楚。”</p>}
              <button className="primary wide" onClick={()=>check(2)}>询问医保负责人</button>
            </>:reserve===2?<><h3>还剩一个名额，凭什么优先？</h3>
              <PriorityCheck act={act} complete={()=>check(3)}/>
            </>:<><h3>医保负责人 · 可以申请一个急件名额</h3>
              <p>{urgentRule}</p>
              <p>“开人工席，王姐得核证、登记、交接。李工那边试接件也得她用经办证。替班的六点十才到。”</p>
              <blockquote>如果申请这个名额，陈建国可以先办。赵师傅和吴阿姨今天都得等回告。</blockquote>
              <button className="primary wide" onClick={comparePlans}>回会商室，比较三种安排 <ArrowRight/></button>
            </>}
          </section>}
          {sheet==='record'&&<>
            <p>17:28　陈晓雨为父亲补交材料，拿到回执，等待核验。</p>
            <p>17:29　老周查询本人进度，页面多出陈先生的记录。</p>
            <button className="soft wide" onClick={()=>open('phone')}>查看手机快照</button>
            <button className="soft wide" onClick={()=>{close();recap()}}>回看大厅开场</button>
            <p>17:30　自助查询暂停。三件申请等待安排，其中一件急件。</p>
            {unlocked&&<p>17:40　03 号窗口有独立纸质台账。{urgentRule}</p>}
            {s.initial&&<InitialRecord s={s}/>}
            {permitted&&<InvestigationRecord s={s}/>}
            {s.inspected.map(i=><article key={i}><b>{layers[i].title}</b><p>{layers[i].observed}</p></article>)}
            {s.decision&&<><DecisionRecord d={s.decision}/><p>{meetingResult(s.decision)}</p></>}
            {practice&&<>
              <article><b>17:50　医院联络席</b><p>{handover(s)}{ledger(s)}</p></article>
              <article><b>查询服务 · 仍暂停</b><p>{s.designPassed?'复测通过。只返回了老周的记录，待上线审批。':'李工在等验收记录。'}</p></article>
              {s.bulletin&&<article><b>已交付答复</b><p>{s.bulletin}</p></article>}
            </>}
            <button className="soft wide" onClick={()=>{close();timeline()}}>事件时间线</button>
          </>}
          {sheet==='map'&&<>
            <p>当前在{places[room]}</p>
            <button className="primary wide" onClick={close}>继续现场任务</button>
            {s.step===0&&permitted&&<button className="soft wide" onClick={()=>{enterTech(!technical);show(undefined);speak(undefined);close()}}>{technical?'回政务服务大厅':'前往技术值班室'}</button>}
            {meeting&&canSearch&&joined&&<button className="soft wide" onClick={search}>回大厅听听吴阿姨怎么说</button>}
            {practice&&!transfer&&<button className="soft wide" onClick={changeWorkplace}>{travel}</button>}
            {!practice&&visit&&<button className="soft wide" onClick={backToMeeting}>返回会商室</button>}
            {!(practice&&s.webReview)&&<button className="soft wide" onClick={overview}>切换全景工作台</button>}
          </>}
        </div>
      </div>
    </div>}
  </section>
}
