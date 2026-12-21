import { useState } from 'react'
import { Clock3, ClipboardList, MessagesSquare, Pencil, Check, ArrowRight, X } from 'lucide-react'
import { Modal } from './CaseLayout'
import { events } from './lesson'
import { answer, available, compareAnswers, elapsed, parseList, topics, type Identity } from './liveTools'
import type { Board, Send, Student } from './LiveClass'

type ToolProps={b:Board;send:Send}
function fmt(sec:number){
  const pad=(n:number)=>String(n).padStart(2,'0')
  return pad(Math.floor(sec/60))+':'+pad(sec%60)
}
export function LessonTimer({b,send,now}:ToolProps&{now:number}){
  const [open,toggle]=useState(false)
  const [limits,edit]=useState<number[]>([])
  const t=b.timer,used=elapsed(t,now),total=Math.floor(used/1000)
  const left=t.limits[b.step]-Math.floor((used-t.phaseStart)/1000)
  const command=(op:string,seconds?:number)=>send({type:'timer',op,seconds})
  const run=t.running?'暂停计时':used?'继续计时':'开始计时'
  const readout=left<0?'超时 '+fmt(-left):'剩余 '+fmt(left)
  return <div className="deskClock">
    <button aria-label="课堂计时设置" onClick={()=>{edit(t.limits);toggle(true)}} data-urgent={left<=30&&t.running}>
      <Clock3 size={17}/>{events[b.step].phase} {readout}
    </button>
    <button onClick={()=>command(t.running?'stop':'start')} disabled={b.paused}>{b.paused?'已暂停':run}</button>
    {open&&<Modal title="课堂计时" close={()=>toggle(false)}>
      <div className="clockSetup">
        <h2>{events[b.step].phase}　{readout}</h2>
        <p>已用 {fmt(total)}　{b.paused?'全班暂停，计时同步暂停。':'到时提醒，由你发布下一阶段。'}</p>
        <div className="liveRow">{[30,60].map(n=><button key={n} className="soft" onClick={async()=>{
          if(await command('extend',n))edit(old=>old.map((v,i)=>i===b.step?v+n:v))
        }}>延长{n===30?'30秒':'1分钟'}</button>)}</div>
        <form onSubmit={async e=>{e.preventDefault();if(await send({type:'timer',op:'set',limits}))toggle(false)}}>
          {events.map((event,i)=><label key={event.phase}>{event.phase}{!i?'（含导入）':''}
            <input type="number" required min={0.5} max={120} step={0.5} value={limits[i]/60||''} onChange={e=>edit(limits.map((v,j)=>i===j?Number(e.target.value)*60:v))}/>分钟</label>)}
          <button className="primary wide">保存时长</button>
        </form>
      </div>
    </Modal>}
  </div>
}
async function readFile(file:File){
  if(file.size>5*1024*1024)throw Error('名单文件请控制在 5 MB 内')
  if(/\.xlsx$/i.test(file.name)){
    const {default:read}=await import('read-excel-file')
    return parseList(await read(file))
  }
  const text=await file.text()
  return parseList(text.split(/\r?\n/).map(line=>line.split(/[,\t]/).map(c=>c.trim().replace(/^"|"$/g,''))))
}
export function Roster({b,send}:ToolProps){
  const [open,toggle]=useState(false)
  const [draft,preview]=useState<Identity[]>([])
  const [change,edit]=useState<Identity>()
  const [selected,select]=useState('')
  const [notice,say]=useState('')
  const [loading,read]=useState(false)
  const list=b.roster.length?b.roster:b.students
  const signed=new Map(b.students.map(p=>[p.id,p]))
  const call=async (data:Record<string,unknown>)=>{
    say('')
    try{
      return await send(data,true)
    }catch(e){say(e instanceof Error?e.message:'请检查课堂连接');return false}
  }
  function close(){toggle(false);preview([]);say('');edit(undefined)}
  return <>
    <button onClick={()=>toggle(true)}><ClipboardList size={17}/>名单管理</button>
    {open&&<Modal title="签到与名单管理" close={close}><section className="rollCall">
      <div className="liveRow">
        <b>{b.roster.length?'应到 '+(list.length-b.absent.length)+' 人':'自由签到'}　入场 {b.students.filter(p=>!b.absent.includes(p.id)).length} 人　缺席 {b.absent.length} 人</b>
        <label className="soft importList">{loading?'正在读取':'导入 Excel / CSV'}
          <input type="file" aria-label="导入名单" accept=".xlsx,.csv,.tsv" disabled={loading} onChange={async e=>{
            const file=e.target.files?.[0]
            if(!file)return
            e.target.value=''
            read(true);say('');preview([]);edit(undefined)
            try{preview(await readFile(file))}
            catch(err){say(err instanceof Error?err.message:'文件读取失败，请检查首行列名')}
            finally{read(false)}
          }}/>
        </label>
      </div>
      <p>首行用“学号”和“姓名”，最多 30 人。带前导零的学号请用文本格式。导入后按名单核对入场。</p>
      {notice&&<p role="alert">{notice}</p>}
      {draft.length?<><div className="liveRow"><b>预览 {draft.length} 人</b>
        <button className="soft" onClick={()=>preview([])}>取消导入</button>
        <button className="primary" onClick={async()=>{if(await call({type:'roster',rows:draft}))preview([])}}>确认导入</button>
      </div><div className="rollPreview">{draft.map(p=><p key={p.id}>{p.id}　{p.name}</p>)}</div></>:
      <>
        {b.roster.length>0&&<button className="modeLink" onClick={async()=>{
          if(confirm('改为自由签到？已入场的学生和作答记录都会保留。'))await call({type:'unlist'})
        }}>改为自由签到</button>}
        {!list.length&&<p>还没有学生入场。可以先导入名单，或让学生用课堂码直接签到。</p>}
        <p className="muted">标记缺席后保留作答，移出本次统计与投屏。学生回来后可恢复。</p>
        {list.map(row=>{
          const p=signed.get(row.id),absent=b.absent.includes(row.id)
          const status=absent?'已缺席':!p?'未签到':p.online?'在线':'离线'
          return <div className="rollItem" key={row.id}>
            {change&&selected===row.id?<><input aria-label="修改学号" value={change.id} maxLength={24} onChange={e=>edit({...change,id:e.target.value})}/>
              <input aria-label="修改姓名" value={change.name} maxLength={20} onChange={e=>edit({...change,name:e.target.value})}/>
              <button aria-label="保存修改" onClick={async()=>{if(await call({type:'identity',id:row.id,newId:change.id,name:change.name}))edit(undefined)}}><Check size={17}/>保存</button>
              <button aria-label="取消修改" onClick={()=>edit(undefined)}><X size={17}/></button></>:
            <><span>{row.id}</span><b>{row.name}</b><span>{status}</span>
              <button onClick={()=>{select(row.id);edit({id:row.id,name:row.name})}}><Pencil size={14}/>修改</button>
              <button onClick={async()=>{
                if(!absent&&!confirm('将 '+row.name+' 标为缺席？保留学习记录，暂时移出统计。'))return
                await call({type:'attendance',id:row.id,absent:!absent})
              }}>{absent?'恢复统计':'标记缺席'}</button></>}
          </div>
        })}
      </>}
    </section></Modal>}
  </>
}

export function CompareControl({b,students,send}:ToolProps&{students:Student[]}){
  const [open,toggle]=useState(false)
  const [topic,setTopic]=useState(0)
  const [ids,pick]=useState<string[]>([])
  const [preview,show]=useState<string[]>()
  const [error,warn]=useState('')
  const can=(i:number)=>available(students,b.step,b.revealed,i)
  const latest=topics.findLastIndex((_,i)=>can(i))
  function clear(){show(undefined);warn('');pick([])}
  const valid=can(topic)&&ids.every(id=>students.some(p=>p.id===id))
  return <>
    <button className="compareBtn" disabled={latest<0} title="公布结论且至少两名参与者交齐对应回答后可用"
      onClick={()=>{clear();setTopic(latest);toggle(true)}}><MessagesSquare size={16}/>匿名回答对比</button>
    {open&&<Modal title="匿名回答对比" close={()=>toggle(false)}>
      <div className="comparisonBox">
        <div className="liveRow">
          <select aria-label="对比内容" value={topic} disabled={!!preview} onChange={e=>{clear();setTopic(+e.target.value)}}>
            {topics.map((t,i)=><option key={t} disabled={!can(i)} value={i}>{t}</option>)}
          </select>
          {preview?<button className="soft" onClick={()=>{warn('');show(undefined)}}>重新选择</button>:<b>选取两至三份回答　{ids.length} / 3</b>}
        </div>
        {!valid&&<p role="alert">参与名单已变化，请关闭后重新选择。</p>}
        {error&&<p role="alert">{error}</p>}
        {preview?<><p>请核对投屏文字。若回答中还有能识别个人的信息，请换一份回答。</p>
          <AnswerCards lines={preview}/>
          <button disabled={!valid} className="primary" onClick={async()=>{
            try{if(await send({type:'compare',topic,ids,preview},true))toggle(false)}
            catch(e){warn(e instanceof Error?e.message:'投屏未更新')}
          }}>确认投屏</button></>:<>
          <p>仅可选择已交齐的内容。研判、理由和市民答复取首轮记录。</p>
          <button className="primary" disabled={ids.length<2||!valid}
            onClick={()=>show(compareAnswers(students,[...b.students,...b.roster],topic,ids).lines)}>预览投屏<ArrowRight size={16}/></button>
          {students.map(p=><label key={p.id}>
            <input type="checkbox" checked={ids.includes(p.id)} disabled={ids.length>=3&&!ids.includes(p.id)}
              onChange={()=>pick(ids.includes(p.id)?ids.filter(id=>id!==p.id):[...ids,p.id])}/>
            <span><b>{p.name}　{p.id}</b>{answer(p,topic)}</span>
          </label>)}</>}
      </div>
    </Modal>}
  </>
}
export function AnswerCards({lines}:{lines:string[]}){
  return <div className="answerCards">{lines.map((line,i)=><section key={i}><b>同学{'甲乙丙'[i]}</b><p>{line}</p></section>)}</div>
}
