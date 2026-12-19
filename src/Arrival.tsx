import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Clock3, FileText, MessageCircle, Monitor, ShieldCheck } from 'lucide-react'
import { arrival, type Beat } from './world/arrival'
import { progressRecords, queryTime } from './lesson/querySnapshot'
import './arrival.css'

const briefing = {
  intro:['旁白','你是今天值班的安全工程师。离停止发号还有半小时，医保系统发来一条查询异常提醒。窗口的王姐正朝你招手。','听王姐说'],
  call:['王姐 · 医保窗口','自助查询已经暂停了。穿橙色外套的老周拍下了刚才的页面。你先去问问他，屏幕上出了什么事。','走到老周身边'],
} as const

const soloHandoff=['王姐 · 医保窗口','值班室已经停了自助查询。你把这笔记下来，找李工查查，第二行到底是从哪儿来的。','handoff'] as const
const script = {
  zhou:['周明 · 老周','我刚在这台机器上查医保，选了“仅本人”。怎么还多出一条？','privacy'],
  privacy:['老周','我怕说不清，用手机拍了下来。别人查的时候，也能看到我的吗？','terminal'],
  clerk:['王姐 · 医保窗口','我跟周先生说了，照片先别转发。第二条是陈建国的，他女儿刚补过材料，进度还没更新。','daughter'],
  daughter:['陈晓雨 · 正在通话','爸，材料交了。你别为了省钱把检查推了，我这就回来陪你。……还没拿到号，我再问问。','handoff'],
  zhao:['赵师傅 · 拎着工包','那姑娘赶着去医院，先紧着她吧。我六点进车间，手机得锁柜里。要是赶不上……我明早下了班再跑一趟。','wu'],
  wu:['吴阿姨','小伙子，这字怎么放大呀？……哦，你先忙。我坐这儿再看看。','handoff'],
  handoff:['王姐 · 医保窗口','先到窗口把老周的情况记下来，再找李工核对，第二条记录是怎么到他页面上的。','handoff'],
} as const
type Props={ paused:boolean; finish:(attempts:number[])=>void; solo?:boolean }

export default function Arrival({paused,finish,solo}:Props){
  const [beat,setBeat]=useState<Beat>(solo?'call':'intro')
  const [typed,show]=useState(0)
  const [reduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [attempts,record]=useState<number[]>([])
  const [feedback,explain]=useState('')
  const [fallback,flat]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null), marker=useRef<HTMLButtonElement>(null)
  const scene=useRef<ReturnType<typeof arrival>|undefined>(undefined)
  const state=useRef({beat,paused,arrived:()=>{}})
  const cue=!solo&&(beat==='intro'||beat==='call')?briefing[beat]:null
  const line=solo&&beat==='handoff'?soloHandoff:
    beat==='intro'||beat==='call'||beat==='terminal'||beat==='records'||beat==='evidence'?null:script[beat]
  const shown=reduced&&line?line[1].length:typed
  const move=(next:Beat)=>{show(0);setBeat(next)}
  state.current={beat,paused,arrived:()=>move(beat==='call'?'zhou':'records')}
  useEffect(()=>{
    try {
      scene.current=arrival(canvas.current!,marker.current!,()=>state.current,!!solo)
      return ()=>scene.current?.dispose()
    } catch {flat(true)}
  },[])
  useEffect(()=>{
    if(!line||paused)return
    if(reduced)return
    const tick=setInterval(()=>show(n=>{
      if(n>=line[1].length) clearInterval(tick)
      return Math.min(n+1,line[1].length)
    }),46)
    return ()=>clearInterval(tick)
  },[line,paused,reduced])
  function proceed(){
    if(beat==='intro')move('call')
    else approach()
  }
  function approach(){
    if(fallback)state.current.arrived()
    else scene.current?.approach()
  }
  function next(){
    if(!line||paused)return
    if(shown<line[1].length)show(line[1].length)
    else if(beat==='privacy'&&!solo)move('records')
    else if(beat==='handoff')finish(attempts)
    else move(beat==='daughter'&&!solo?'zhao':line[2])
  }
  useEffect(()=>{
    function press(e:KeyboardEvent){
      if(paused||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return
      if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select'))return
      if(e.code==='KeyE'&&(beat==='call'||beat==='terminal')){
        if(!e.repeat)approach()
      }
      if(e.code==='Space'&&(line||cue)){
        if(e.target instanceof HTMLButtonElement&&!e.target.closest('.arrival'))return
        e.preventDefault()
        if(!e.repeat){if(cue)proceed();else next()}
      }
    }
    window.addEventListener('keydown',press)
    return ()=>window.removeEventListener('keydown',press)
  })
  const onCall=beat==='call'
  const free=onCall||beat==='terminal'
  const action=onCall?'询问老周':'查看查询机'
  return <section className="arrival" data-beat={beat} aria-label="政务服务大厅" inert={paused}>
    <canvas ref={canvas} aria-label="政务大厅三维场景"/>
    {fallback&&<div className="arrFlat">{onCall?'老周在自助查询机旁招手':'医保服务窗口'}</div>}
    <div className="arrTime">{!solo&&<><Clock3 size={18}/>17:30</>} <span>政务服务大厅</span></div>
    {free&&!cue&&<div className="arrTask"><b>值班任务</b>{onCall?'回应查询机旁的求助':'核对老周的查询结果'}</div>}
    <button ref={marker} className="arrTarget" hidden={!free} aria-label={action} onClick={approach}>
      {onCall?<MessageCircle size={20}/>:<Monitor size={20}/>}{cue?'老周':<><kbd>E</kbd>{action}</>}
    </button>
    {cue&&<div className="arrBrief">
      <div aria-live="polite" aria-atomic="true"><b>{cue[0]}</b><p>{cue[1]}</p></div>
      <button key={beat} onClick={proceed} aria-label={cue[2]}>
        {cue[2]}<ArrowRight size={20}/><small><kbd>空格</kbd> 继续</small>
      </button>
    </div>}
    {free&&!cue&&<div className="arrHint">{onCall?'“小同志，麻烦你过来看一下！”':'“就是这台，页面还开着。”'}
      <small>点击标记或按 E 走近<span>　·　W A S D 移动</span></small></div>}
    {line&&<button className="arrTalk" onClick={next} aria-label={beat==='handoff'?'继续调查':'继续对话'}>
      <b>{line[0]}</b>
      <span aria-live="polite" aria-label={line[1]}>{line[1].slice(0,shown)}<i/></span>
      <small><kbd>空格</kbd>{shown<line[1].length?'显示全文':beat==='handoff'?(solo?'继续调查':'去窗口接班'):beat==='privacy'&&!solo?'查看手机照片':'继续'}<ArrowRight size={17}/></small>
    </button>}
    {beat==='records'&&<section className="arrRecords" aria-label="医保查询记录">
      <header><ShieldCheck/>{solo?'皖安政务 · 医保进度查询':'老周的手机照片 · 医保进度查询'}</header>
      <div><small>{queryTime}　参保进度</small>
        <h2>哪条记录不属于老周？</h2>
        <p>登录人　周明　｜　仅本人</p>
        {progressRecords.map((r,index)=><button key={r.filing} onClick={()=>{
          if(!attempts.includes(index))record([...attempts,index])
          if(r.member!=='M01')move(solo?'clerk':'evidence')
        }}><FileText size={20}/><span>{index?'陈＊国':'周明'}<small>{index?'异地就医备案':'医保业务'}</small></span><em>{r.status}</em></button>)}
        <p role="status">{attempts.length?'周明查的是自己。再看看另一条。':'对照登录人的姓名，选出多出来的那条。'}</p>
      </div>
    </section>}
    {beat==='evidence'&&<section key="evidence" className="arrRecords arrEvidence" aria-label="照片研判">
      <header><FileText/>老周的手机照片</header>
      <div>
        <small>{queryTime}　周明选择了“仅本人”</small>
        <p>页面上有周明和陈＊国两人的记录。</p>
        <h2>这张照片能证明什么？</h2>
        <button onClick={()=>explain('照片是老周拍的。陈先生的屏幕上显示过什么，这里看得到吗？')}>陈先生也看过老周的医保信息。</button>
        <button onClick={()=>move('clerk')}>老周的页面多了一条。还要核对系统返回了什么。</button>
        <button onClick={()=>explain('照片只记录了老周这一次查询。还有谁受到了影响？')}>只有老周遇到了这个问题。</button>
        <p role="status">{feedback}</p>
      </div>
    </section>}
  </section>
}
