import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Expand, ExternalLink, RotateCcw } from 'lucide-react'
import { events } from './lesson'
import { AnswerCards } from './TeacherTools'
import { dilemma, discussion, type pairedResults } from './lesson/perspective'
import { topics } from './liveTools'
import { Modal } from './CaseLayout'
import type { ScreenMode, ScreenView } from './liveSummary'

type Segment={title:string;time:string;lines:string[]}
const questions=[
  '老周的照片能证明什么？还要查哪一份记录？',
  '电话那头的晓雨马上要进检查室了。你能给她什么准话？',
  '要是赵师傅没让位，陈建国的急件还该不该优先办？',
  '明天换一位值班员，今天的承诺怎样才能兑现？',
]
export function Bars({groups}:{groups:ReadonlyArray<NonNullable<ScreenView['groups']>[number]>}){
  return <>{groups.map(group=><section key={group.title}>
    <h3>{group.title}</h3>
    {group.entries.map(([label,n])=><div className="liveBar" key={label}><span>{label}</span><b>{n} 人</b>
      <progress aria-label={label} max={Math.max(1,group.total)} value={n}/></div>)}
  </section>)}</>
}

export function PairChart({data}:{data:ReturnType<typeof pairedResults>}){
  return <section className="pairChart">
    <h2>{dilemma}</h2>
    <p>两次都作答 {data.count} 人　·　改变选择 {data.changed} 人　·　保持选择 {data.count-data.changed} 人</p>
    <div className="pairRow"><span>优先事项</span><b>上岗前</b><b>交班后</b></div>
    {data.rows.map(row=><div className="pairRow" key={row.label}>
      <span>{row.label}</span>
      {[row.before,row.after].map((n,i)=><div key={i}><i><em style={{width:100*n/Math.max(1,data.count)+'%'}}/></i>{n} 人</div>)}
    </div>)}
    <blockquote>{discussion(data.changed,data.count)}</blockquote>
  </section>
}

export function Projector({exit}:{exit?:()=>void}){
  const [view,set]=useState<ScreenView>()
  const [offline,disconnect]=useState(false)
  useEffect(()=>{
    const s=new EventSource('/api/live/projection')
    s.onmessage=e=>{set(JSON.parse(e.data));disconnect(false)}
    s.onerror=()=>disconnect(true)
    return ()=>s.close()
  },[])
  return <main className="liveProject">
    {exit&&<button onClick={exit}>退出投屏</button>}
    <div className="liveBrand"><img src="/wan.svg"/>守护皖安</div>
    {!view||offline?<article><h1>{offline?'正在重连课堂':'正在连接课堂'}</h1></article>:
      <article key={view.mode} className={'project-'+view.mode}>
        {view.pairs?<PairChart data={view.pairs}/>:view.comparison?<><small>课堂讨论</small><h1>{topics[view.comparison.topic]}</h1>
          <AnswerCards lines={view.comparison.lines}/>
          <blockquote>{['哪条记录支持了你的判断？','这两种安排分别照顾到了谁？谁还要等？','如果你是晓雨，听完哪句话，你知道下一步去哪儿？','明天换人值班，哪一份交代能让同事接着办？'][view.comparison.topic]}</blockquote>
        </>:view.entry?<><small>在电脑浏览器打开学生入口</small><h1>{view.entry.studentUrl}</h1>
          <p>课堂码</p><strong>{view.entry.code}</strong>
          <p>填写学号和姓名，进入皖安城　·　已有 {view.count} 人入场</p></>:
          <><small>政务服务中心　/　{events[view.step].phase}　·　{view.paused?'课堂暂停':events[view.step].time}</small>
            <h1>{view.groups?'我们的第一轮选择':events[view.step].title}</h1>
            <p>{view.count} 人入场　·　{submittedText(view.submitted,view.step)}</p>
            <div className="liveColumns">{view.groups&&<Bars groups={view.groups}/>}
              <blockquote>{view.groups?questions[view.step]:view.step===2?'老周查自己的进度，这次应该看到谁？我们还要验证什么？':questions[view.step]}</blockquote>
            </div></>}
      </article>}
  </main>
}
function submittedText(count:number,step:number){
  return count+' 人'+['提交研判','提交方案','完成验收与答复','完成归档'][step]
}

export function ProjectionControls({screen,change,waiting,step}:{screen:ScreenMode;change:(mode:ScreenMode)=>void;waiting:number;step:number}){
  return <section className="screenControls">
    <div className="liveRow"><h3>投屏内容</h3><a href="#screen" target="_blank" rel="noreferrer">独立投屏<ExternalLink size={15}/></a></div>
    <div role="group" aria-label="投屏内容">
      {(['entry','question','results'] as const).map((mode,i)=>
        <button key={mode} aria-pressed={screen===mode} disabled={mode==='results'&&(step<2||waiting>0)}
          onClick={()=>change(mode)}>{['入场','提问','分布'][i]}</button>)}
    </div>
    {screen==='pairs'&&<small>正在展示同题前后对比，点“提问”可收起。</small>}
    {screen==='compare'&&<small>正在对比匿名回答，点“提问”可收起。</small>}
    {step>=2&&waiting>0&&<small>还差 {waiting} 份首轮方案，交齐后可展示分布。</small>}
  </section>
}

function ScriptLines({lines}:{lines:string[]}){
  return <div className="scriptLines">{lines.map((line,i)=>{
    const cue=line.startsWith('〔')
    const split=line.indexOf('　')
    const part=split<0?'':line.slice(0,split)
    return <p key={i} className={cue?'guideCue':''}>
      {part&&<b>{part}</b>}{line.slice(split+1)}
    </p>
  })}</div>
}
export function Guide({start,question}:{start:number;question:string}){
  const [segments,load]=useState<Segment[]>([])
  const [manual,go]=useState<number>()
  const index=manual??start
  const [large,expand]=useState(false)
  const [failed,error]=useState(false)
  const [attempt,retry]=useState(0)
  const scroll=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const c=new AbortController()
    fetch('/api/live/guide',{signal:c.signal}).then(r=>{
      if(!r.ok)throw Error()
      return r.json()
    }).then(load).catch(()=>{if(!c.signal.aborted)error(true)})
    return ()=>c.abort()
  },[attempt])
  useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[index])
  const part=segments[index]
  if(!part)return failed?<button onClick={()=>{error(false);retry(n=>n+1)}}>重新加载引导稿</button>:<p>正在打开引导稿</p>
  const liveLine=question&&(index===5||index===6)?['根据全班选择　“'+question+'”']:[]
  const controls=<div className="scriptNav">
    <button aria-label="上一段" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={18}/></button>
    <select aria-label="选择引导段落" value={index} onChange={e=>go(Number(e.target.value))}>
      {segments.map((s,i)=><option key={s.title} value={i}>{s.title}</option>)}
    </select>
    <button aria-label="下一段" disabled={index===segments.length-1} onClick={()=>go(index+1)}><ChevronRight size={18}/></button>
  </div>
  return <section className="guideBox">
    <div className="liveRow"><h3><BookOpen size={18}/>现场话术</h3>
      <button onClick={()=>{go(index);expand(true)}}><Expand size={15}/>完整引导稿</button></div>
    {controls}
    <div className="guideScroll" ref={scroll} tabIndex={0}><ScriptLines lines={[...liveLine,...part.lines.filter(line=>!line.startsWith('〔'))]}/></div>
    <div className="liveRow guideFoot"><small>{part.time}</small>
      {manual!==undefined&&<button onClick={()=>go(undefined)}><RotateCcw size={14}/>回到当前环节</button>}</div>
    {large&&<Modal title="《最后的三十分钟》教师课堂引导稿" close={()=>{expand(false);if(index===start)go(undefined)}}>
      <div className="guideRead">{controls}<div className="readerPage" key={index} tabIndex={0}>
        <h2>{part.title}　<small>{part.time}</small></h2><ScriptLines lines={[...liveLine,...part.lines]}/>
      </div></div>
    </Modal>}
  </section>
}
