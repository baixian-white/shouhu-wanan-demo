import { useState } from 'react'
import type { FamilyMood } from './world/scene'
import { FamilyDialogue } from './FamilyDialogue'
import { Modal } from './CaseLayout'
import { getService, reportLines, type Lesson, type RecordReply } from './lesson'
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
    title:s.webReview ? '李工 · 医保查询复测报告' : '技术验收台 · 复测老周的查询',
    note:'查询含义保持不变。老周只收到了自己的记录，陈建国的记录已拦截。上线审批还在等签字。',
    ask:'李工问，交班时怎么写查询服务的状态？',
    choices:[
      [reportLines.resume,'看一下审批栏。复测通过后，谁来批准恢复服务？'],
      [reportLines.hold],
      [reportLines.retry,'周先生只查本人，也没有代查授权。再对照一下第二条的归属。'],
    ],
    confirm:'提交验收记录',
  }
  const canIssue = getService(s).intake
  return {
    title:'医院联络席 · 经办岗',
    note:handover(s) + ledger(s),
    ask:'离停止发号还有十分钟。陈建国这件怎么交给经办岗处理？',
    choices:[
      ['把 17:28 的回执号填入受理簿。','17:28 记录的是补交时间。受理号由经办岗受理后另发。'],
      ['保留原提交时间，登记线下应急复核。',canIssue?'会商已确认这条通道能接陈建国的申请，身份和材料也已核实。还要让家属再等一轮吗？':undefined],
      ['按已核准的通道受理，发放受理号。',canIssue?undefined:'交班记录里还有可发号的通道吗？先替家属保留提交记录，安排后续核实。'],
    ],
    confirm:canIssue?'交经办岗发号':'交经办岗登记复核',
  }
}

export function PracticeQuestion({id,s,close,commit,draft,mood,record}:{id:Checkpoint;record:RecordReply;mood:(value:FamilyMood)=>void;s:Lesson;close:()=>void;commit:(value?:string)=>void;draft:string}){
  if(id==='reply')return <FamilyDialogue s={s} record={record} mood={mood} draft={draft} close={close} commit={commit}/>
  return <PracticeCheck id={id} s={s} close={close} commit={commit} record={record}/>
}

function PracticeCheck({id,s,close,commit,record}:{id:'test'|'desk';s:Lesson;close:()=>void;commit:()=>void;record:RecordReply}){
  const q=question(id,s)
  const report=id==='test'&&!!s.webReview
  const [pick,choose]=useState<number|undefined>(()=>report && s.replies?.report
    ? q.choices.findIndex(([label])=>label===s.replies?.report?.last) : undefined)
  const feedback=pick===undefined?undefined:q.choices[pick][1]
  return <Modal title={q.title} close={close}>
    <section className="practiceQuestion">
      {report ? <div className="medicalReport">
        <strong>17:50　医保自助查询 · 脱敏复测记录</strong>
        <dl>
          <dt>查询范围</dt><dd>输入仅作数据，查询条件仍为“仅本人”。</dd>
          <dt>记录归属</dt><dd>周明收到本人记录。陈＊国未授权，该条未返回。</dd>
          <dt>上线审批</dt><dd>负责人尚未签字，当前查询暂停。</dd>
        </dl>
        <small>本次只复测了老周的查询。历史影响范围仍在核查。</small>
      </div> : <>
        <p><strong>{id==='test'?'复测记录与审批栏':'交班记录与受理簿'}</strong></p>
        <p>{q.note}</p>
      </>}
      <h3>{q.ask}</h3>
      {q.choices.map(([label],i)=><button key={label} aria-pressed={pick===i} onClick={()=>{
        choose(i)
        if(report)record('report',label)
      }}>
        <span aria-hidden>{'ABC'[i]}</span>{label}
      </button>)}
      {feedback&&<aside role="status">{feedback}</aside>}
      {pick!==undefined&&!feedback&&<button className="primary" onClick={()=>commit()}>{q.confirm}</button>}
    </section>
  </Modal>
}
