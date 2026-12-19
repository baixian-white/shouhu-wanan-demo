import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen, BookOpenCheck, Check, ChevronRight, ClipboardList, CodeXml, ExternalLink, FileCheck2,
  FileText, FolderOpen, HeartPulse, Lightbulb, Scale, ShieldCheck, X,
} from 'lucide-react'
import { events, layers, type Lesson } from './lesson'
import { materials, samples, simulateStatus, sources, studyFacts, type MaterialId, type StudyFacts } from './lesson/materials'
import source from './lesson/defense.ts?raw'
import './materials.css'

const icons = {
  mandate: FileCheck2, privacy: Scale, records: ClipboardList, report: FileText,
  notice: ShieldCheck, code: CodeXml, policy: HeartPulse, review: BookOpenCheck,
}

const questions: Record<MaterialId, [string, string, string, number, string]> = {
  mandate: ['本次委托能支持哪项操作？', '查看整份病历', '核实脱敏记录归属', 1,
    '对照老周的登录信息和两条记录的归属，再查代办授权。'],
  privacy: ['编号能与身份重新对应时，是否仍需保护？', '仍需保护', '不需要', 0,
    '替换姓名不一定等于匿名化。能识别自然人的信息仍须受保护。'],
  records: ['一张页面截图，足以断定问题发生在哪一层吗？', '足够', '还要核对回传记录', 1,
    '页面只能证明显示情况。还要把同一笔请求的服务回传和记录归属对上。'],
  report: ['触发报告义务后，原因仍未查清怎么办？', '按规定先报再补', '等到全部查清', 0,
    '不能把推测写成结论，也不能因尚未查清原因而耽误报告。'],
  notice: ['回复备案进度，能否替代向受影响个人履行通知义务？', '可以替代', '不能替代', 1,
    '备案申请人不一定是越权事件中的受影响人。通知对象、内容和渠道应另行核实。'],
  code: ['使用参数绑定后，还需要核对记录归属吗？', '需要', '不需要', 0,
    '参数绑定固定查询结构；服务端还要从可信身份出发，逐条限定可访问的数据。'],
  policy: ['只凭申请人未取得受理号，能否断言其不能结算？', '能', '不能', 1,
    '受理状态不是医保待遇认定依据。需另行确认就诊情形、联网定点条件和参保地规定。'],
  review: ['修复通过，能否认定所有受影响人员都已得到通知？', '仍要核对通知记录', '可以认定', 0,
    '技术验收只证明所测防线有效。通知、回告和后续整改各自需要可核验的记录。'],
}

function Checkpoint({ id }: { id: MaterialId }) {
  const [answer, choose] = useState<number>()
  const [question, a, b, correct, why] = questions[id]
  return <section className="checkpoint">
    <b><Lightbulb size={16} />值班核对</b>
    <p>{question}</p>
    <div role="group" aria-label="值班核对">
      {[a, b].map((choice, i) => <button key={choice} aria-pressed={answer === i} onClick={() => choose(i)}>
        {answer === i && (i === correct ? <Check size={15} /> : <X size={15} />)}{choice}
      </button>)}
    </div>
    {answer !== undefined && <p role="status" className={answer === correct ? 'rightAnswer' : 'retryAnswer'}>
      {answer === correct ? '核对通过。' : '请再核对。'}{why}
    </p>}
    {id === 'review' && <p>换成高校成绩查询，谁能看哪条记录？统一身份服务不可用时，备用流程如何核对身份和授权？</p>}
  </section>
}

function CodeReader() {
  const [sample, select] = useState(0)
  const trace = simulateStatus(samples[sample])
  return <>
    <p>服务端从已核验身份取得 <code>verifiedMember</code>，不采用表单自报的参保人编号。查询只返回办理状态。</p>
    <div className="codeStudy">
      <div className="sourceTitle"><CodeXml size={17} />defense.ts <small>TypeScript · PostgreSQL</small></div>
      <pre aria-label="查询防护源码"><code>{source.trimEnd().split(/\r?\n/).map((line, i) => (
        <span key={i} className={trace.line === i + 1 ? 'executing' : ''}>
          <i aria-hidden="true">{i + 1}</i><span>{line.split(/(\$\d|SELECT|FROM|WHERE|AND|return|export|function|if|null)\b/g)
            .map((part, j) => j % 2 ? <em key={j}>{part}</em> : part)}</span>{'\n'}
        </span>
      ))}</code></pre>
    </div>
    <div className="codeChoices" role="group" aria-label="回归测试用例">
      {samples.map((item, i) => <button key={item.label} aria-pressed={i === sample} onClick={() => select(i)}>{item.label}</button>)}
    </div>
    <div className="trace" aria-live="polite">
      <code>{trace.binding}</code><strong>{trace.result}</strong>
    </div>
    <p className="readingNote">周明查本人时，只能收到自己的参保进度。参数单独绑定，归属条件与业务编号同时匹配才返回状态。</p>
  </>
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="readingRow"><b>{label}</b><div>{children}</div></div>
}

function disposition({ plan, verified, step }: StudyFacts) {
  if (!plan) return '处置方案待会商确认，受理通道状态待核。'
  const action = plan === 'query'
    ? `方案 A：已暂停异常查询。${verified ? '已核验隔离，保留独立受理通道' : '隔离复验未通过，暂停发号'}`
    : verified ? '03 号窗口：已暂停全部线上办理。医保岗核准人工席位，只接陈建国的急件'
      : '方案 B：已暂停全部线上办理。应急通道未获核准，暂停发号'
  return step === 3 ? `${action}。18:00 已停止当日发号。` : `${action}。`
}

function Reading({ id, facts }: { id: MaterialId; facts: StudyFacts }) {
  const { outcome, inspected } = facts
  switch (id) {
    case 'mandate': return <>
      <div className="docHeading">皖安市政务服务中心 <span>当班核查委托</span></div>
      <Row label="受托岗位">数字安全保障中心当班安全工程师</Row>
      <Row label="核查事项">核实 17:30 周明反馈的这一次查询，判断返回的参保进度是否超出授权范围。</Row>
      <Row label="允许范围">仅可查阅本次查询的脱敏摘要，核对页面显示内容、服务端返回的记录、记录归属及代查授权情况。</Row>
      <Row label="禁止事项">不得调阅完整病历或参保档案，不得扩查其他市民，不得复制外传或修改业务记录。</Row>
      <Row label="期限与交接">本次核查结束即停止调阅。记录依据与未决事项，交值班负责人复核。需要扩大范围时另行审批。</Row>
    </>
    case 'privacy': return <>
      <p>核查目标是确认记录有没有越界。先问每个字段能证明什么，再决定要不要调取。</p>
      <Row label="第六条">目的要明确，处理方式要尽可能减少对个人的影响，收集范围只到完成目的所必要的程度。</Row>
      <Row label="第二十八条">医疗健康信息属于敏感个人信息。处理须有特定目的、充分的必要性，并采取严格保护措施。</Row>
      <Row label="第三十四条">国家机关履行法定职责时，也受法定权限、程序和必要范围约束。</Row>
      <Row label="第五十一条">合理设置操作权限，分类管理信息，采取相应技术措施，制定应急预案并组织实施。</Row>
      <p className="readingNote">核对记录归属和代查关系就够了，诊疗详情与这次核查无关。</p>
    </>
    case 'records': return <>
      <p>一份材料只回答一个问题：页面显示了什么，服务实际发回什么，谁有权看这些记录？</p>
      {layers.map((layer, i) => <Row key={layer.title} label={layer.title}>
        <strong>{layer.duty}</strong>
        <p>{inspected.includes(i) ? layer.observed : '尚未核对，本层不作结论。'}</p>
      </Row>)}
      {facts.confirmed && <Row label="复核结论">SQL 注入改变了查询含义，服务端未校验记录归属，把陈建国的记录越权发给了周明。其他查询是否受影响仍待核实。</Row>}
      <p className="readingNote">关联同一笔请求的时间与标识。核查笔记只记录脱敏证据，不推断其他人的受影响情况。</p>
    </>
    case 'report': return <>
      <div className="docHeading">内部研判稿 · 未报送 <span>医保查询异常</span></div>
      <Row label="单位与系统">皖安市政务服务中心 · 一网通办医保参保进度查询</Row>
      <Row label="发现与影响">17:30 收到市民现场反馈。已确认一次查询返回非本人记录，涉及人数、持续时间、影响范围和事件级别待核。</Row>
      <Row label="原因和线索">同一次请求的三层脱敏记录显示，输入改变了查询含义，服务端未校验记录归属。</Row>
      <Row label="处置进展">{disposition(facts)}</Row>
      <Row label="后续与支援">请安全岗保全相关记录，限定访问范围，跟进影响评估和补报；请医保业务部门跟进备案受理和回告。</Row>
    </>
    case 'notice': return <>
      <p>向申请人解释备案进度属于服务答复。事件报告、个人信息保护通知各有对象，须分别核实。</p>
      <Row label="何时启动">个人信息发生或可能发生泄露、篡改、丢失时，处理者应立即补救，并依法通知履行保护职责的部门和个人。</Row>
      <Row label="说清什么">交代信息种类、原因和潜在危害，说明已采取的补救办法、个人可采取的措施及处理者联系方式。</Row>
      <Row label="例外边界">已采取措施能有效避免危害的，可以不通知个人；有关部门认为可能造成危害时，仍可要求通知个人。</Row>
      <Row label="本案答复">只对办理人说明其本人的办理状态。告知谁负责后续回告、如何联系，避免在公共公告里披露其他人的信息。</Row>
    </>
    case 'code': return <CodeReader />
    case 'policy': return <>
      <p>要先区分“急诊就医”和政策所指的“异地急诊抢救”。家属在急诊区等候，不能单凭这一点认定适用哪项政策。</p>
      <Row label="国家政策">跨省异地就医经办规程第八条第五项明确，异地急诊抢救人员视同已备案。不能以本案没有受理号为由直接否定结算资格。</Row>
      <Row label="办理渠道">可通过参保地经办窗口、指定线上渠道等申请。符合规定且在出院结算前完成备案的，跨省联网定点医疗机构应提供跨省直接结算服务。</Row>
      <Row label="本中心安排">大厅 17:50 交班，医院联络席 18:00 停止发号。受理号用于保留备案顺序，待遇由参保地经办机构审核。</Row>
      <Row label="受理簿">{facts.step < 2 ? '窗口核对原提交时间、材料和当班通道后发号。'
        : outcome === 'retained' ? '陈建国的申请已保留备案顺序，等待参保地经办机构审核。'
        : outcome === 'relief' ? '陈建国的申请已转线下应急复核，医保窗口负责回告。'
        : outcome === 'pending' ? '陈建国的申请显示“已提交、待核验”。须先核对受理簿，不能据此认定已受理。'
        : '陈建国的申请尚未取得受理号，等待经办岗处理。'}</Row>
      <p className="readingNote">具体待遇和结算条件请向就医机构和参保地经办机构核实。</p>
    </>
    case 'review': return <>
      <div className="docHeading">数字安全保障中心 · 值班交接 <span>当日交班</span></div>
      <Row label="已核事实">已确认一次越权回传，影响范围仍在核查。{facts.passed ? '两项防护均已通过回归测试，查询服务待上线审批。' : '技术验收尚未通过，查询服务仍暂停。'}</Row>
      <Row label="处置记录">{disposition(facts)}</Row>
      <Row label="备案跟进">{outcome === 'retained' ? '陈建国的申请已保留备案顺序，由医保窗口回告后续审核进度。' : '陈建国的申请转入线下应急复核，由医保窗口核实提交时间并回告。'}</Row>
      <Row label="安全岗交接">核对影响范围和通知记录，跟进事件报告及后续补报。</Row>
      <Row label="运维岗交接">保存验收记录，跟进上线审批，安排本地恢复演练。恢复后持续监测跨参保人告警。</Row>
    </>
  }
}

const documentNotes = {
  mandate: '只查周明这次查询的脱敏摘要。要查其他请求，先报值班负责人审批。',
  report: '先按分级指南研判。较大以上事件的报告对象和时限取决于运营者及设施类型，还需核对行业要求。规定时间内原因等尚不明确时，可先报第七条前两项并及时补报。业务受理截止时间不是事件报告时限。',
  review: '依报告管理办法第八条，相关事件处置结束后应在 30 日内形成处置总结报告并按原渠道上报。值班交接不能替代总结报告。',
}

type ReaderProps = { lesson: Lesson; initial: MaterialId; close: () => void }

export function Reader({ lesson, initial, close }: ReaderProps) {
  const facts = studyFacts(lesson)
  const [choice, choose] = useState(initial)
  const id = facts.available.includes(choice) ? choice : 'mandate'
  const doc = materials[id]
  const link = sources[doc.source]
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => { content.current?.scrollTo(0, 0) }, [id])
  return createPortal(<dialog ref={dialog} className="reader" aria-label="随案资料"
    onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="readerBody">
      <div className="readerTop">
        <FolderOpen size={20} /><strong>随案资料</strong>
        <small>政务服务中心 · {events[lesson.step].time}</small>
        <button className="icon" aria-label="关闭资料" title="关闭资料" onClick={close} autoFocus><X size={19} /></button>
      </div>
      <div className="readerShelf" role="group" aria-label="已开放资料">
        {facts.available.map(key => {
          const Icon = icons[key]
          return <button key={key} aria-pressed={id === key} onClick={() => choose(key)}>
            <Icon size={16} />{materials[key].label}
          </button>
        })}
      </div>
      <div className="readerPage" ref={content}>
        {doc.kind !== '模拟文书' && <div className="paperType">{doc.kind}</div>}
        <article className="caseContent">
          <h2>{doc.title}</h2>
          <Reading key={id} id={id} facts={facts} />
        </article>
        {(id === 'mandate' || id === 'report' || id === 'review') && <footer className="documentNote">
          <b className="paperType">{id === 'mandate' ? '核查范围' : id === 'report' ? '报送要求' : '交接后续'}</b>
          <p className="readingNote">{documentNotes[id]}</p>
        </footer>}
        <a className="readingSource" href={link.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} />{link.name} · {doc.ref}
        </a>
        <Checkpoint key={`check-${id}`} id={id} />
      </div>
    </div>
  </dialog>, document.body)
}

export function MaterialsButton({ lesson, initial, className = '', children }: {
  lesson: Lesson; initial: MaterialId; className?: string; children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const label = children ?? materials[initial].label
  return <>
    <button type="button" className={`openReading ${className}`} title={`随案资料 · ${materials[initial].label}`}
      aria-label={typeof label === 'string' ? label : materials[initial].label}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <BookOpen size={16} /><span>{label}</span><ChevronRight size={14} />
    </button>
    {open && <Reader lesson={lesson} initial={initial} close={() => setOpen(false)} />}
  </>
}
