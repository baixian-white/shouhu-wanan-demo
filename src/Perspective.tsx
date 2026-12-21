import { useState } from 'react'
import { ArrowRight, Check, Circle } from 'lucide-react'
import { dilemma, priorities, choiceText, validPriority, type Perspective } from './lesson/perspective'
import { Modal } from './CaseLayout'

export function PriorityChoices({value,choose}:{value?:number;choose:(value:number)=>void}){
  return <section className="priorityChoices">
    <strong>{dilemma}</strong>
    {priorities.map((label,i)=><button type="button" key={label} aria-pressed={value===i} onClick={()=>choose(i)}>
      {value===i?<Check size={18}/>:<Circle size={16}/>}{label}
    </button>)}
  </section>
}
export function OpeningQuestion({submit,close,issue}:{submit:(n:number)=>void;close:()=>void;issue?:string}){
  const [value,choose]=useState<number>()
  return <Modal title="皖安城 · 上岗前" close={close}>
    <div className="openingChoice">
      <PriorityChoices value={value} choose={choose}/>
      {issue&&<p role="alert">{issue}</p>}
      <button className="primary wide" disabled={!validPriority(value)} onClick={()=>{if(validPriority(value))submit(value)}}>提交，去大厅接班<ArrowRight size={18}/></button>
    </div>
  </Modal>
}
export function PersonalChoices({pair}:{pair?:Perspective}){
  if(!pair||!validPriority(pair.before))return null
  return <section className="personalChoices">
    <b>上岗前</b><span>{choiceText(pair.before)}</span>
    {validPriority(pair.after)&&<><b>交班后</b><span>{choiceText(pair.after)}</span></>}
  </section>
}
