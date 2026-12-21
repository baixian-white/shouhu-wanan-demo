import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, ClipboardList, Clock3, DoorOpen, Map, MessageCircle, ScanSearch, X } from 'lucide-react'
import { patrol, type PatrolState, type Place, type Spot, type Nearby } from './world/patrol'
import { events, getFinding, getService, layers } from './lesson'
import { clinicRequest, handoff, meetingHint, meetingResult, urgentRule } from './lesson/voices'
import { byRoom } from './lesson/materials'
import { Reader } from './Materials'
import { HallTalk } from './HallTalk'
import { Talk } from './Talk'
import { CitizenScreen, opinions, speakers } from './Story'
import { handover, ledger } from './Practice'
import { failedTest, type Safety } from './lesson/journey'
import { InitialWork, InitialRecord, DecisionRecord, TeamWork, PriorityCheck } from './Student'
import { Investigation, InvestigationRecord } from './Investigation'
import type { FamilyMood } from './world/scene'
import { repeatsRoute, type PanelProps } from './round'
import './arrival.css'
import './field.css'

type Sheet='logbook'|'initial'|'scope'|'proof'|'record'|'map'|'phone'|'team'|'reader'|'reserve'|'review'
type Props={p:PanelProps;safety:Safety;blocked:boolean;familyMood?:FamilyMood;timeline:()=>void;recap:()=>void;overview:()=>void}
const station=['browser','application','storage'] as const
const names=['安全工程师','医保负责人','李工 · 技术负责人','王姐 · 医保窗口']
const places={lobby:'政务服务大厅',system:'技术值班室',meeting:'应急会商室',lab:'技术验收室',clinic:'医院联络席'}
const prompt:Record<Spot,string>={
  wu:'和吴阿姨聊聊',zhao:'和赵师傅聊聊',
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
  const [workplace,switchTo]=useState<'lab'|'clinic'>(s.designPassed||(s.checked||s.listened?.clinic)&&!s.bulletin?'clinic':'lab')
  const [heard,listen]=useState(s.checked||!!s.listened?.clinic)
  const [conversation,talk]=useState<'family'|'terminal'>()
  const {value:guard}=safety
  const parameters=guard==='parameters'||guard==='both'
  const authorization=guard==='authorization'||guard==='both'
  const handled=!!s.receipt||s.relief
  const lab=practice&&workplace==='lab'
  const clinic=practice&&!lab
  const labStop=s.designPassed?undefined:!parameters?'parameters':!authorization?'authorization':'test'
  const clinicStop=s.bulletin?undefined:handled?'family':s.checked?'desk':heard?'terminal':'family'
  const failed=guard&&guard!=='both'&&guard===s.designLast?guard:undefined
  const permitted=s.scope==='limited'||s.scope==='narrowed'
  const [technical,enterTech]=useState(permitted)
  const [visit,returnToHall]=useState(false)
  const [li,briefed]=useState(!!s.inspected.length||!!s.listened?.li)
  const [meetingDoor,enterMeeting]=useState(s.step===1&&!!(s.listened?.meeting||p.reserveFound))
  const crossing=s.step===1&&!meetingDoor&&!s.decision&&!r.previous
  const [speaker,speak]=useState<number>()
  const [joined,join]=useState(!!r.previous||p.reserveFound||!!s.listened?.meeting)
  const [sheet,open]=useState<Sheet>()
  const [view,show]=useState<number>()
  const [reserve,check]=useState(0)
  const [visitor,chat]=useState<'wu'|'zhao'>()
  const [nearby,near]=useState<Nearby>()
  const [looking,look]=useState(false)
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
  const canSearch=!s.decision
  const canCheck=visit&&!unlocked&&!repeatsRoute(r.previous,'all',true)
  const meeting=room==='meeting'
  const speaking=speaker!==undefined||!!conversation||!!visitor
  const helped={wu:!!s.hall?.readNotice,zhao:!!s.hall?.bookedCall}
  const fromTerminal=view!==undefined
  const stop:Spot|undefined=speaking||fromTerminal?undefined:lab?labStop:clinic?clinicStop:crossing?'door':
    room==='lobby'?s.step===1?undefined:!s.initial?'staff':permitted?'door':'warrant':
    room==='system'?s.diagnosis?undefined:!li?'li':firstMissing>=0?station[firstMissing]:undefined:
    s.decision||joined?undefined:'table'
  const action=stop==='family'&&handled?'把办理结果告诉陈晓雨':crossing?'进入应急会商室':stop==='staff'&&r.accepted?'记录初判':stop?prompt[stop]:''
  const goal=lab?guard==='both'?'两项已部署，复测老周的查询':guard?'核对两道防线　1 / 2':'核对两道防线　0 / 2':
    clinic?handled?'把结果交到家属手里':s.checked?'带上受理簿去经办岗':heard?'查陈建国的申请进度':'陈建国的备案 · 18:00 停止发号':
    crossing?'带上研判结论，前往会商室':room==='lobby'?s.step===1?(canCheck&&s.hall?.heardLedger?'去最右侧窗口找蓝皮交接簿':helped.wu&&helped.zhao?'核对交接记录，或返回会商室':'了解等候情况，回会商室商量接件安排'):!s.initial?'去窗口记录老周的求助':permitted?'带上老周这次查询的核查授权':'核对委托范围':
    room==='system'?s.diagnosis?'老周的查询 · 等待会商':!li?'找李工调取老周的查询记录':'核对查询记录　'+s.inspected.length+' / 3':
    s.decision?'核对当班安排':'三件申请，今天怎么接？'
  function arrive(id:Spot){
    if(paused||sheet||speaking)return
    if(room==='lobby'&&(id==='wu'||id==='zhao'||id==='reserve')){
      look(false)
      if(id==='reserve'){
        if(canCheck)open('reserve')
        else if(!visit)open('logbook')
      }else chat(id)
      return
    }
    if(id!==stop)return
    if(id==='parameters'||id==='authorization')safety.toggle(id)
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
    else {
      const i=station.findIndex(item=>item===id)
      if(i>=0){act({type:'inspect',value:i});show(i)}
    }
  }
  function backToMeeting(){
    returnToHall(false)
    chat(undefined);near(undefined);look(false)
    open(undefined)
  }
  function comparePlans(){
    returnToHall(false)
    open('team')
  }
  function search(){
    near(undefined);look(false);open(undefined);speak(undefined);join(true);returnToHall(true)
  }
  function next(){
    if(speaker===undefined)return
    if(speaker===-1){
      if(!s.listened?.li)act({type:'listened',value:'li'})
      briefed(true);speak(undefined)
    }
    else if(speaker<3)speak(speaker+1)
    else {
      if(!s.listened?.meeting)act({type:'listened',value:'meeting'})
      join(true);speak(undefined)
    }
  }
  function approach(id=stop){
    if(!id||sheet||paused)return
    look(false)
    if(failure)arrive(id)
    else controls.current?.approach(id)
  }
  const close=()=>{open(undefined);compare(false)}
  const sceneTime=meeting&&s.decision?(s.decision.plan==='query'?'17:48':'17:44'):events[s.step].time
  const config:PatrolState={
    explore:room==='lobby'?{near,helped,window:!visit||canCheck}:undefined,
    room,stop,frozen:paused&&(!replying||s.paused),locked:paused||!!sheet||speaking||fromTerminal, replying,
    close:visitor??conversation??(replying?'family':speaker===-1?'li':view!==undefined?station[view]:sheet==='reserve'||sheet==='logbook'?'reserve':sheet==='initial'?'staff':sheet==='scope'?'warrant':undefined),
    speaker:speaker!==undefined?speakers[speaker]:undefined,
    hall:{...getService(s),walking:true,familyMood,view:room,queue:3,time:sceneTime,confirmed:s.revealed,
      reserveCheck:visit?(sheet==='reserve'||reserve?Math.min(reserve+1,3):0):0,
      parameters,authorization,attempt:s.designLast,passed:s.designPassed,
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
  useEffect(()=>{close();show(undefined);speak(undefined);chat(undefined);near(undefined);look(false);compare(false)},[s.step,!!s.initial,permitted,!!s.diagnosis,!!s.decision])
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
    if(paused||sheet==='reader'||visitor)return
    const key=(e:KeyboardEvent)=>{
      if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
      if(e.key==='Escape'){
        e.stopPropagation()
        if(looking)look(false)
        else if(sheet)close()
        else if(fromTerminal)show(undefined)
        else open('map')
        return
      }
      if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
      if(!sheet&&e.code==='Tab'&&!e.shiftKey&&!(e.target instanceof HTMLButtonElement)){
        e.preventDefault();open('record')
      }
      if(e.repeat||sheet)return
      if(e.code==='KeyE'&&!looking&&!speaking&&!fromTerminal){
        if(failure)approach()
        else controls.current?.interact()
      }
      if(e.code==='KeyM')open('map')
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  })
  const title=sheet==='record'?'值班记录':sheet==='map'?'场景地图':sheet==='initial'?'01 号窗口 · 现场初判':sheet==='scope'?'核查授权书 · 老周的查询':
    sheet==='proof'?'技术值班室 · 研判':sheet==='team'?'应急会商 · 三件申请':sheet==='phone'?'17:29 · 现场快照':sheet==='logbook'?'03 号窗口 · 停机交接簿':sheet==='reserve'?'03 号窗口 · 应急预案':'回传对照'
  const changeWorkplace=()=>{
    close();talk(undefined);switchTo(lab?'clinic':'lab')
  }
  const travel=lab?'前往医院联络席':'返回技术验收室'
  const free=!replying&&!sheet&&!speaking&&!fromTerminal
  return <section className="arrival patrol" aria-label={places[room]} data-room={room} data-replying={replying||undefined} inert={paused}>
    <div className="familyFrame" aria-hidden="true"/>
    <canvas inert={!!sheet} tabIndex={0} ref={canvas} aria-label={places[room]+'三维场景'}/>
    {(['wu','zhao'] as const).map(id=>{
      const name=id==='wu'?'吴阿姨':'赵师傅'
      const label=helped[id]?'再和'+name+'聊聊':'问问'+name+'有什么困难'
      return <button key={id} className="hallBubble" data-visitor={id} data-helped={helped[id]}
        hidden={room!=='lobby'||!free||looking||failure} aria-label={label} title={label}
        onClick={()=>approach(id)}>
        <span aria-hidden="true">{helped[id]?'…':'?'}</span>
      </button>
    })}
    {failure&&<div className="arrFlat">三维画面加载失败 <button onClick={overview}>打开全景工作台</button></div>}
    <div className="fieldHud" hidden={replying||!!visitor} inert={!!sheet}>
      <div className="arrTime"><Clock3 size={17}/>{sceneTime}<span>{places[room]}</span></div>
      <div className="fieldTools">
        <button aria-label="场景地图" onClick={()=>open('map')}><Map/>地图 <kbd>M</kbd></button>
        <button aria-label="值班记录" onClick={()=>open('record')}><ClipboardList/>值班记录</button>
        <button aria-label="随案资料" onClick={()=>open('reader')}><BookOpen/><span>随案资料</span></button>
      </div>
      {free&&(stop||visit)&&<div className="arrTask"><b>值班任务</b>{goal}</div>}
    </div>
    <button ref={marker} className="arrTarget" data-target={stop} hidden={!stop||!free||looking} onClick={()=>approach()} aria-label={action}>
      {stop==='door'?<DoorOpen/>:stop==='li'||stop==='staff'||stop==='table'||stop==='family'||stop==='desk'?<MessageCircle/>:<ScanSearch/>}{(room!=='lobby'||failure)&&<kbd>E</kbd>}{action}
    </button>
    {practice&&free&&stop&&<div className="arrHint shiftHint">
      {lab?failed?failedTest(failed):guard==='both'?'李工：“再试一遍老周刚才的操作，看看这次出来几条。”':
        parameters?'输入只作数据。接下来，谁来核对每条记录归谁？':
        authorization?'归属和代查权限已核对。还得确保输入不会改变查询含义。':
        s.bulletin?'李工：“晓雨那边说清楚了吧？来，咱们看看老周这回能查到谁。”':
        s.checked?'李工：“陈建国的备案王姐在办。咱俩再试一次，看老周的问题解决了没。”':
        '李工：“我来改，你帮我再测一遍。对了，王姐在医院联络席等你，她想跟你核对一下陈建国的申请。”':
        handled?ledger(s):s.checked?handover(s):heard?'陈建国的回执 · 17:28 补交。去终端看看受理号一栏。':'陈建国：“我耳朵不太好，办手续的事，让晓雨陪我一块儿听吧。”王姐核对了父女俩的身份和代办授权。'}
      <small>点击标记或按 E 走近</small>
      {lab&&guard&&guard!=='both'&&!failed&&<button onClick={()=>act({type:'design',value:guard})}>先验这一项</button>}
      <button onClick={changeWorkplace}>{travel}</button>
    </div>}
    {practice&&free&&!stop&&<section className="fieldLine storySpeech">
      <b>{lab?'李工 · 双防线验收通过':'陈晓雨 · 已收到答复'}</b>
      <p>{lab?'老周只能看到自己的记录，陈建国的那条已经拦下了。自助查询仍暂停，等上线审批。':
        s.receipt?'“爸，受理单我放你包里了。医保那边一来消息，我就跟你说。”':
        '“爸，材料没丢。复核单我放你包里了，咱们等窗口的电话。”'}</p>
      {s.bulletin&&s.designPassed&&<p>王姐来电：“快六点了，等候区还有人没走。你回来看看，行吗？”</p>}
      <button onClick={()=>open('record')}>核对交班记录</button>
      <button onClick={changeWorkplace}>{travel} <ArrowRight/></button>
    </section>}
    {conversation==='terminal'&&!s.checked&&!sheet&&<div className="arrHint" role="status">正在核对陈建国的受理簿…</div>}
    {conversation&&(conversation!=='terminal'||s.checked)&&<Talk key={conversation} paused={paused} hidden={!!sheet}
      name={conversation==='family'?'陈晓雨 · 患者家属':'医保终端 · 陈建国的补交回执'}
      line={conversation==='family'?clinicRequest(s.decision):ledger(s)}
      label={conversation==='family'?'去核对受理簿':'带记录去经办岗'}
      next={()=>{
        if(conversation==='family'&&!s.listened?.clinic)act({type:'listened',value:'clinic'})
        listen(true);talk(undefined)
      }}/>}
    {free&&room==='lobby'&&<div className="arrHint hallOptions">
      {looking?<><div>等候区</div>
        <button onClick={()=>approach('wu')}>和吴阿姨聊聊</button>
        <button onClick={()=>approach('zhao')}>和赵师傅聊聊</button>
        {(!visit||canCheck)&&<button onClick={()=>approach('reserve')}>查看 03 号窗口</button>}
        <button onClick={()=>look(false)}>收起</button>
      </>:<>
        {nearby?<button onClick={()=>approach(nearby)}><kbd>E</kbd>{nearby===stop?action:prompt[nearby]}</button>:
          <small>{helped.wu&&helped.zhao?'点气泡再聊聊，点地面行走':'点问号询问，点标记前往'}<span> · WASD 移动，走近按 E</span></small>}
        <button onClick={()=>look(true)}>看看周围</button>
        {visit&&<button onClick={backToMeeting}>返回会商室</button>}
      </>}
    </div>}
    {!practice&&free&&stop&&room!=='lobby'&&<div className="arrHint">
      {stop==='li'?'李工：“你看，三份记录都在这儿。”':stop==='table'?'“人齐了，咱们抓紧说。”':crossing?'“走吧，王姐还等着咱们拿主意呢。”':stop==='door'?'核查范围已确认，李工在值班室等你。':'点击标记或按 E 走近'}
      <small>点击地面移动<span>　·　W A S D 行走</span></small>
    </div>}
    {visitor&&!sheet&&<HallTalk who={visitor} hall={s.hall} paused={paused}
      note={value=>act({type:'hall',value})} leave={()=>chat(undefined)}/>}
    {speaker!==undefined&&<Talk key={speaker} paused={paused} hidden={!!sheet} name={speaker===-1?'李工 · 技术值班室':names[speaker]}
      line={speaker===-1?'先看看是谁登的账号，再查系统发来了什么。最后咱们对一对，第二条是谁的，老周有没有权查。':opinions[speaker]}
      label={speaker===-1?'开始核对':speaker===3?'参与讨论':'下一位'} next={next}/>}
    {view!==undefined&&!sheet&&<section className="fieldLine" aria-label="当班记录">
      <b>老周的查询　{layers[view].title}</b><p>{layers[view].observed}</p>
      <button onClick={()=>show(undefined)}>收好记录，继续调查 <ArrowRight/></button>
    </section>}
    {free&&!stop&&room==='system'&&<section className="fieldLine storySpeech">
      <b>{s.diagnosis?s.revealed?'调查结论已复核':'研判已提交':'李工 · 三份记录已齐'}</b>
      <p>{getFinding(s)??(s.diagnosis?'已交值班负责人复核。':'三份记录都看过了。咱们对一对，老周屏幕上那第二行到底是怎么来的？')}</p>
      <button onClick={()=>open('review')}>对照查询记录</button>
      <button onClick={()=>open('proof')}>{s.diagnosis?'查看研判记录':'核对研判依据'} <ArrowRight/></button>
    </section>}
    {free&&meeting&&!stop&&<section className="fieldLine storySpeech">
      <b>{s.decision?(s.decision.verified?(s.decision.plan==='all'?'03 号窗口已核准 · 一件急件':'独立受理已复验 · 三件可接'):'三件留档 · 等待复核'):'医保负责人 · 离大厅交班还有十分钟'}</b>
      <p>{s.decision?meetingResult(s.decision):
        unlocked?'03 号窗口可以申请了。17:43 能确认一件急件。等到 17:48，有机会三件都接，也可能全得等。':
        hint&&!repeatsRoute(r.previous,'all',true)?meetingHint(s.hall):'晓雨五点四十五就要陪她爸进检查室了。咱们今天能办几件？这通电话怎么回？'}</p>
      {s.decision&&<p>{handoff}</p>}
      {canSearch&&<button onClick={search}>回大厅看看</button>}
      {!s.decision&&<button onClick={()=>speak(0)}>再听一遍</button>}
      <button onClick={()=>open(s.decision?'record':'team')}>{s.decision?'回看会商记录':unlocked?'比较三种安排':'选择接件安排'} <ArrowRight/></button>
    </section>}
    {sheet==='reader'&&!paused&&<Reader lesson={s} initial={byRoom[room]} close={close}/>}
    {sheet&&sheet!=='reader'&&<div className={sheet==='reserve'?'fieldMask reserveMask':'fieldMask'}>
      <div className="fieldSheet aiBoard civicBoard" role="dialog" aria-modal="true" aria-label={title} ref={body}>
        <header><strong>{title}</strong><button className="icon" aria-label="返回现场" onClick={close}><X/></button></header>
        <div className="caseTask">
          {sheet==='logbook'&&<><p>卷帘边挂着一本蓝皮交接簿。上一页写着“查询暂停，当班经办人用纸登记，次日逐一回电”。</p>
            <p>王姐：“上回是这么办的。先查清老周这件事，等会儿开会咱们再问问，今天还能不能这么办。”</p>
            <button className="primary wide" onClick={close}>回到大厅</button></>}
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
              <p>王姐：“上回是用纸登记的。可登记之前，要不要先上系统查进度？这得问问李工。”</p>
              <button className="primary wide" onClick={()=>check(1)}>请李工核对台账</button>
            </>:reserve===1?<><h3>李工 · 台账已核对</h3>
              <p>“我查过了，直接用纸登记就行，不用上系统查进度。至于今天能办几件，还得问医保负责人。”</p>
              <p>陈晓雨又打来电话。“护士在叫我爸了。我还要不要赶回大厅？”</p>
              <button className="soft wide" onClick={()=>clarify(true)}>告诉她，窗口能接她父亲的材料</button>
              {premature&&<p role="status">王姐指了指空着的核准栏。“先别急着答应。医保负责人还没签字呢，咱们先问问他。”</p>}
              <button className="primary wide" onClick={()=>check(2)}>询问医保负责人</button>
            </>:reserve===2?<><h3>还剩一个名额，凭什么优先？</h3>
              <PriorityCheck act={act} complete={()=>check(3)}/>
            </>:<><h3>医保负责人 · 可以申请一个急件名额</h3>
              <p>{urgentRule}</p>
              <p>“开了这个窗口，王姐就得留下来核证、登记。李工那边也得她刷卡才能试。替班的六点十分才到，两头跑来不及。”</p>
              <blockquote>申请获批后，陈建国可以先办。赵师傅和吴阿姨得等窗口回电话。</blockquote>
              <button className="primary wide" onClick={comparePlans}>回会商室，比较三种安排 <ArrowRight/></button>
            </>}
          </section>}
          {sheet==='record'&&<>
            <p>17:28　陈晓雨为父亲补交材料，拿到回执，等待核验。</p>
            <p>17:29　老周查询本人进度，页面多出陈建国的记录。</p>
            <button className="soft wide" onClick={()=>open('phone')}>查看手机快照</button>
            <button className="soft wide" onClick={()=>{close();recap()}}>回看大厅开场</button>
            <p>17:30　自助查询暂停。三件申请等待安排，其中一件急件。</p>
            {s.hall?.readNotice&&<p>吴阿姨听清了提交回执，等窗口的办理通知。</p>}
            {s.hall?.heardStory&&<p>吴阿姨以前在厂里管账，希望自己看懂通知、办好手续。</p>}
            {s.hall?.heardLedger&&<p>吴阿姨记得上次停机时，最右侧窗口用过蓝皮登记本。</p>}
            {s.hall?.heardShift&&<p>赵师傅六点进车间，明早八点半能接电话。{s.hall.bookedCall?'王姐已记下回电时间。':''}</p>}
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
            {meeting&&canSearch&&joined&&<button className="soft wide" onClick={search}>回大厅看看</button>}
            {practice&&<button className="soft wide" onClick={changeWorkplace}>{travel}</button>}
            {!practice&&visit&&<button className="soft wide" onClick={backToMeeting}>返回会商室</button>}
            <button className="soft wide" onClick={overview}>切换全景工作台</button>
          </>}
        </div>
      </div>
    </div>}
  </section>
}
