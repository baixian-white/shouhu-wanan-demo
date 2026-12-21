import { useState } from 'react'
import type { FamilyMood } from './world/scene'
import { FamilyDialogue } from './FamilyDialogue'
import { Modal } from './CaseLayout'
import { getService, type Lesson, type RecordReply } from './lesson'
import './practice.css'

export type Checkpoint = 'test' | 'desk' | 'reply'

export function handover(s: Lesson) {
  const { service } = getService(s)
  if (service === 'limited') return '17:48 独立受理通道复验通过，三件都能接。'
  if (service === 'emergency') return '17:43 医保岗核准应急窗口，只接陈建国的急件，另两件等回电。'
  if (s.decision?.plan === 'query') return '17:48 综合门户复验未通过，接件依赖已暂停的查询。三份材料都转复核。'
  return '三件申请都留在复核清单上。今天没有获准发号的通道。'
}

export function ledger(s: Lesson) {
  if (s.receipt) return '陈建国已取得受理号，备案顺序已保留。医保窗口将回告审核进度。'
  if (s.relief) return '已登记线下应急复核，保留 17:28 的提交记录。医保窗口核实后回电。'
  if (!s.checked) return '陈晓雨拿的是补交回执，受理簿还没核对。'
  return '受理号一栏是空的。' + (getService(s).intake ? '经办岗已核实身份和材料。' : '材料已留档，等经办岗复核。')
}

type Choice = [string, string?]
type Question = { title:string; note:string; ask:string; choices:Choice[]; confirm:string }
function question(id: Exclude<Checkpoint,'reply'>, s: Lesson): Question {
  if (id === 'test') return {
    title:'技术验收台 · 复测老周的查询',
    note:'查询含义保持不变。老周只收到了自己的记录，陈建国的记录已拦截。上线审批还在等签字。',
    ask:'李工把交班簿递给你。“自助查询这一栏，你看怎么写？”',
    choices:[
      ['两项复测通过，立即恢复自助查询。','看一下审批栏。复测通过后，谁来批准恢复服务？'],
      ['两项复测通过，查询仍暂停，等上线审批。'],
      ['缺少陈建国的记录，退回重测。','周先生只查本人，也没有代查授权。再对照一下第二条的归属。'],
    ],
    confirm:'提交验收记录',
  }
  const canIssue = getService(s).intake
  return {
    title:'医院联络席 · 经办岗',
    note:handover(s) + ledger(s),
    ask:'还有十分钟就停发了。陈建国这件，你建议王姐怎么办？',
    choices:[
      ['把 17:28 的回执号填入受理簿。','17:28 记录的是补交时间。受理号由经办岗受理后另发。'],
      ['保留原提交时间，登记线下应急复核。',canIssue?'会商已确认这条通道能接陈建国的申请，身份和材料也已核实。还要让家属再等一轮吗？':undefined],
      ['按已核准的通道受理，发放受理号。',canIssue?undefined:'交班记录里还有可发号的通道吗？先替家属保留提交记录，安排后续核实。'],
    ],
    confirm:canIssue?'交经办岗发号':'交经办岗登记复核',
  }
}

export function PracticeQuestion({id,s,close,commit,draft,mood,record,saveDraft}:{saveDraft?:(value:string)=>void;id:Checkpoint;record:RecordReply;mood:(value:FamilyMood)=>void;s:Lesson;close:()=>void;commit:(value?:string)=>void;draft:string}){
  if(id==='reply')return <FamilyDialogue saveDraft={saveDraft} s={s} record={record} mood={mood} draft={draft} close={close} commit={commit}/>
  return <PracticeCheck id={id} s={s} close={close} commit={commit}/>
}

function PracticeCheck({id,s,close,commit}:{id:'test'|'desk';s:Lesson;close:()=>void;commit:()=>void}){
  const [pick,choose]=useState<number>()
  const q=question(id,s)
  const feedback=pick===undefined?undefined:q.choices[pick][1]
  return <Modal title={q.title} close={close}>
    <section className="practiceQuestion">
      <p><strong>{id==='test'?'复测记录与审批栏':'交班记录与受理簿'}</strong></p>
      <p>{q.note}</p>
      <h3>{q.ask}</h3>
      {q.choices.map(([label],i)=><button key={label} aria-pressed={pick===i} onClick={()=>choose(i)}>
        <span aria-hidden>{'ABC'[i]}</span>{label}
      </button>)}
      {feedback&&<aside role="status">{feedback}</aside>}
      {pick!==undefined&&!feedback&&<button className="primary" onClick={()=>commit()}>{q.confirm}</button>}
    </section>
  </Modal>
}
