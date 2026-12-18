import { BatteryFull, Wifi, Signal, UserRound, Check, Circle, FileSearch, IdCard, Smartphone, ClipboardList, Wrench } from 'lucide-react'
import { progressRecords, queryTime } from '../lesson/querySnapshot'
import { inspections, type Inspection } from './inspection'
import { citation, type Action, type Shift } from './shift'
import { records, audit } from './records'

const papers = {
  lobby: [Smartphone, '皖安医保 · 办件进度', ''],
  system: [FileSearch, 'Q17 · 证据对照', '正常回传仅供对照。请从 Q17 原件中选两份，分别证明实际回传内容和代查权限。再点一次可取消。'],
  clinic: [ClipboardList, '窗口核对联', '家属凭条　M04　17:28 已提交'],
  lab: [Wrench, '验收分工单', '可随时查看现场设备说明，核对各项防护的作用。'],
  review: [IdCard, '学校档案室 · 代查委托', '今天 09:00 至 10:00，甲仅委托乙查询学籍。身份已核实，无其他授权。'],
} as const
export function FieldCheck({room,s,send}:{room:Inspection;s:Shift;send:(a:Action)=>void}) {
  const [Icon,title,context] = papers[room]
  const {rows,task} = inspections[room]
  const marks = s.marks[room]
  if (room==='lobby') return <section className="sInspect sPhone" aria-label={title}>
    <header><time>17:30</time><span/><Signal size={16}/><Wifi size={16}/><BatteryFull size={20}/></header>
    <div className="sPhoneIdentity">
      <div><Icon size={21}/>{title}</div>
      <b><UserRound size={21}/>市民甲 <small>M01</small><em>仅本人</em></b>
    </div>
    <fieldset className="sPhoneRecords">
      <legend>查询结果 · {progressRecords.length} 条 <span>{queryTime}　Q17</span></legend>
      {progressRecords.map(({filing,member,name,status},value)=>{
        const selected = marks?.[0]===value
        return <button key={filing} aria-pressed={selected} aria-label={rows[0][1][value]} onClick={()=>send({type:'mark',row:0,value})}>
          <span>{selected ? <Check size={21}/> : <Circle size={18}/>}</span>
          <b>{name} {member}<small>办件编号　{filing}</small></b>
          <em>{status}</em>
        </button>
      })}
    </fieldset>
    <p>对照登录人和「仅本人」，点选需要核查的记录。审核进度与查看权限无关。</p>
  </section>
  return <section className="sInspect" aria-label={title}>
    <header><Icon size={21}/>{title}</header>
    <p>{context}</p>
    {room==='system' && <>
      <div className="sPins">{citation.map((label,index)=>
        <button key={index} aria-pressed={s.evidence.includes(index)}
          disabled={s.evidence.length>=2 && !s.evidence.includes(index)}
          onClick={()=>send({type:'cite',index})}>{label}</button>)}</div>
      {s.evidence.map(i=><p key={i}><b>{citation[i]}</b><br/>{[records.browser[2],records.application[2],records.storage[2],audit][i]}</p>)}
    </>}
    {(room!=='system' || s.evidence.length===2) && <>
    <strong>{task}</strong>
    {rows.map(([label,options],row)=>
      <fieldset key={label} className={rows.length===1?'sLines':''} data-pending={marks?.[row]===undefined}>
        <legend>{label}</legend>
        <div>{options.map((option,value)=>
          <button key={option} aria-pressed={marks?.[row]===value} onClick={()=>send({type:'mark',row,value})}>
            {marks?.[row]===value ? <Check size={18}/> : <Circle size={15}/>} {option}
          </button>)}</div>
      </fieldset>)}
    </>}
  </section>
}
