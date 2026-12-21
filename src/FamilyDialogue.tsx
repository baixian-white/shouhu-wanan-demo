import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, FileText, MessagesSquare } from 'lucide-react'
import type { FamilyMood } from './world/scene'
import { Modal } from './CaseLayout'
import { Reader } from './Materials'
import { outcomeDetails, type Lesson, type RecordReply } from './lesson'
import { familyCase, fatherReplies, type Line } from './lesson/familyDialogue'

type Props = {saveDraft?:(value:string)=>void;s:Lesson; record:RecordReply; mood:(value:FamilyMood)=>void; draft:string; close:()=>void; commit:(value:string)=>void}

export function FamilyDialogue({s,draft,saveDraft,close,commit,mood,record:log}:Props){
  const scene=familyCase(!!s.receipt)
  // Only resume replies that belong to this outcome and the chosen conversation path.
  const [resume]=useState(()=>{
    const replies=s.replies
    const path=scene.paths.find(item=>item.line===replies?.family?.last)
    const end=path?.answers?.find(item=>item.line===replies?.familyFollow?.last)
    const father=end&&!end.retry?fatherReplies.find(item=>item.line===replies?.father?.last):undefined
    const corrected=scene.paths.some(item=>item.father&&item.line===replies?.family?.first&&item!==path)
    return {first:path&&scene.paths.indexOf(path),last:end&&path?.answers?.indexOf(end),father,corrected}
  })
  const [first,choose]=useState(resume.first)
  const [last,finish]=useState(resume.last)
  const [policy,read]=useState(false)
  const [edit,write]=useState(draft.replace('您的申请已受理（受理号 '+s.receipt?.id+'），','陈建国的申请已受理，'))
  const typed=useRef(false)
  const wasPaused=useRef(s.paused)
  useEffect(()=>{
    const resumed=wasPaused.current&&!s.paused
    wasPaused.current=s.paused
    // A pause can reach the classroom just before the last keystroke is saved.
    if(resumed&&typed.current&&edit!==draft&&!s.bulletin)saveDraft?.(edit)
  },[s.paused,s.bulletin,draft,edit,saveDraft])
  const [speakingToFather,speakToFather]=useState(!!resume.father)
  const [father,respond]=useState<Line|undefined>(resume.father)
  const [review,expand]=useState(false)
  const [clarified,clarify]=useState(resume.corrected)
  const panel=useRef<HTMLElement>(null)
  const path=first===undefined?undefined:scene.paths[first]
  const end=last===undefined?undefined:path?.answers?.[last]
  const answer=path?.answers?path:undefined
  const failed=end?.retry?end:path?.retry?path:undefined
  const done=!!end&&!end.retry
  useEffect(()=>{
    mood(speakingToFather?(father&&!father.retry?'fatherAnswered':'father'):done?'relief':failed?'concern':path?'check':'listen')
  },[mood,done,failed,path,speakingToFather,father])
  useEffect(()=>()=>mood('listen'),[mood])
  const record=outcomeDetails[s.receipt?'retained':'relief']
  const correction=clarified?(s.receipt?'更正说明：刚才说能报销，说早了。费用还得等医保审核。':'更正说明：刚才把提交时间当成了备案顺序，顺序还得等复核。'):''
  const notification=father&&!father.retry?'\n向陈建国说明：“'+father.line+'”':''
  const summary=done&&answer?(correction?correction+'\n':'')+'当面答复：“'+answer.line+'” “'+end.line+'”'+notification:''
  const value=edit.trim()+'\n'+summary
  const available=450-summary.length-1
  useEffect(()=>{
    const box=panel.current
    if(!box)return
    box.closest('dialog')?.scrollTo(0,0)
    box.focus({preventScroll:true})
  },[first,last,speakingToFather,father])
  function back(){
    if(last!==undefined)finish(undefined)
    else choose(undefined)
  }
  function reply(item:Line,i:number){
    return <button className="familyOption" key={item.line} onClick={event=>{
      if(event.detail>1)return
      log(answer?'familyFollow':'family',item.line)
      if(answer)finish(i)
      else choose(i)
    }}>{item.line}</button>
  }
  return <Modal title={speakingToFather?'医院联络席 · 陈建国':'医院联络席 · 陈晓雨'} close={close}>
    <section className="familyDialogue" ref={panel} tabIndex={-1}>
      {speakingToFather?<div aria-live="polite">
        {father&&<p className="myLine"><b>你</b>{father.line}</p>}
        <h3>{father?.reaction??'“小同志，我问一句啊，我办医保这事，是不是让别人看见了？”'}</h3>
      </div>:<div aria-live="polite" aria-atomic="true">
        {path&&<p className="myLine"><b>你</b>{end?.line??path.line}</p>}
        <h3>{end?.reaction??path?.reaction??scene.ask}</h3>
      </div>}
      {speakingToFather&&(!father||father.retry)&&<>
        <div className="familyFacts">
          <strong><FileText size={18}/>值班岗交接单 · 陈建国</strong>
          <p>17:29　另一位办事人查自己的进度，页面上也显示了陈建国的备案记录。</p>
          <p>17:30　查询已暂停。其他记录仍在核查，由值班岗向本人回告。</p>
          <button className="familyLink" onClick={()=>read(true)}><BookOpen size={16}/>查看告知要求</button>
        </div>
        {father?.retry?<div className="familyRepair"><p>{father.retry}</p>
          <button className="primary wide" onClick={()=>respond(undefined)}>再跟陈叔说一次</button></div>:<>
          <div className="familyPrompt"><MessagesSquare size={18}/>你怎么跟陈叔说？</div>
          {fatherReplies.map(item=><button className="familyOption" key={item.line} onClick={event=>{
            if(event.detail>1)return
            log('father',item.line)
            respond(item)
          }}>{item.line}</button>)}
        </>}
      </>}
      {!done&&<>
        <div className="familyFacts">
          <strong><FileText size={18}/>{s.receipt?'受理簿':'复核登记单'} · 陈建国</strong>
          <p>{s.receipt&&s.receipt.time+' 已发号。'}{scene.fact}</p>
          <p><b>{answer?.privacy?'回告与授权':'经办说明'}</b>　{answer?.followup??scene.rule}</p>
          <button className="familyLink" onClick={()=>read(true)}><BookOpen size={16}/>{answer?.privacy?'翻看个人信息保护规定':'翻看医保政策与受理簿'}</button>
        </div>
        {failed?<div className="familyRepair">
          {failed.father&&<p><b>陈建国</b>　{failed.father}</p>}
          <p>{failed.retry}</p>
          <button className="primary wide" onClick={()=>{if(failed.father)clarify(true);back()}}>重新答复陈晓雨</button>
        </div>:<>
          {clarified&&!answer&&<p className="myLine"><b>你</b>“陈叔，刚才是我说错了。您看这张单子，我重新给您说一遍。”</p>}
          <div className="familyPrompt"><MessagesSquare size={18}/>你会怎么说？</div>
          {(answer?.answers??scene.paths).map(reply)}
        </>}
      </>}
      {done&&!speakingToFather&&<>
        <p>{answer?.privacy?'陈建国把单子接了过去。“还是打给我吧。晓雨上班忙，我不想她老惦记着。”':'晓雨把单子收好。'}</p>
        <p>你在陈建国身边坐下。“陈叔，刚才大厅的查询机出了点问题，跟您的医保记录有关。”</p>
        <button className="primary wide" onClick={event=>{if(event.detail<=1)speakToFather(true)}}>听陈建国说</button>
      </>}
      {father&&!father.retry&&<>
        <div className="familyFacts"><strong>医保窗口 · 后续安排</strong><p>{record.next}</p>
          <p>值班岗按陈建国的意愿联系本人，另备一份大字说明。</p>
        </div>
        <details open={review||value.length>450||!edit.trim()} onToggle={e=>expand(e.currentTarget.open)}>
          <summary>核对书面答复和当面对话</summary>
          <textarea rows={4} aria-label="市民答复" value={edit} maxLength={450} onChange={e=>{typed.current=true;write(e.target.value);saveDraft?.(e.target.value)}}/>
          <p>{summary}</p>
        </details>
        {value.length>450&&<p role="alert">请把书面答复缩短到 {available} 字以内，留出当面对话的位置。</p>}
        {!edit.trim()&&<p role="alert">请补上书面答复。</p>}
        <button className="primary wide" disabled={value.length>450||!edit.trim()} onClick={event=>{if(event.detail<=1)commit(value)}}>确认并交付答复</button>
      </>}
      {path&&!failed&&!speakingToFather&&<button className="familyLink" onClick={back}><ChevronLeft size={17}/>换个说法</button>}
      {policy&&<Reader lesson={s} initial={speakingToFather?'notice':answer?.privacy?'privacy':'policy'} close={()=>read(false)}/>}
    </section>
  </Modal>
}
