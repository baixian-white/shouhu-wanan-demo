import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight, BookOpen, CheckCircle2, FileCheck2, Landmark,
  MessageSquareText, NotebookPen, ReceiptText, ScanSearch, Send, UsersRound,
} from 'lucide-react'
import { designs, events, getFinding, getService, outcomeDetails, priorityLine, replyTopics, type ReplyTopic, verification } from './lesson'
import type { Decision, Lesson, Plan } from './lesson'
import { PriorityChoices } from './Perspective'
import { validPriority } from './lesson/perspective'
import { shiftReflection } from './lesson/shiftReflection'
import type { Safety } from './lesson/journey'
import { options, urgentRule } from './lesson/voices'
import { MaterialsButton } from './Materials'
import { PhaseProgress } from './CaseLayout'
import { DesignReview, Investigation, InvestigationRecord, RestoreExample } from './Investigation'
import { incidentBrief, modes, plans, planLabel, repeatsRoute, verdict, type PanelProps, type Round } from './round'

export function Progress({ step }: { step: number }) {
  return <PhaseProgress step={step} labels={events.map(event => event.phase)} />
}

export function Brief({ r }: { r: Round }) {
  const e = incidentBrief(r)
  return (
    <section className="brief">
      <div className="metaLine">
        <span><i className="dot" />{e.source}</span>
        <time>{e.time}</time>
      </div>
      <h3>{e.title}</h3>
      <p>{e.body}</p>
      <p className="subtle">{e.note}</p>
    </section>
  )
}

function Commission({ r, patch }: PanelProps) {
  return (
    <>
      <h3><Landmark />一网通办 · 医保线上办理</h3>
      <p>大厅 17:50 交班，医院联络席 18:00 停止发号。陈晓雨和另外两位申请人都在等窗口答复。</p>
      <div className="note">
        <b>政务服务中心委托</b>
        <p>核实本次查询的返回范围。既要保护参保信息，也要给急需就医结算的市民一个可兑现的答复。</p>
      </div>
      <div className="metaLine"><span>守护者代号</span><b>{r.person}</b></div>
      <button className="primary wide" onClick={() => patch({ accepted: true })}>
        接收事件委托<ArrowRight />
      </button>
    </>
  )
}

const choices = ['query', 'all'] as const
export function conditionLabel(d: Pick<Decision, 'plan' | 'verified'>) {
  if (d.plan === 'query') return d.verified ? '隔离已核验' : '隔离未通过'
  return d.verified ? '应急通道已核准' : '应急通道未核准'
}

export function InitialWork({ r, act, patch }: PanelProps) {
  const draft = r.initialDraft.fact==='市民甲（M01）现场反映查询进度时多出一条记录。平台发出跨参保人告警，涉及 M02。'
    ? {...r.initialDraft,fact:'周明在现场反映，查本人进度时多出了陈建国的记录。平台发出跨参保人告警。'} : r.initialDraft
  return (
    <>
      <h3>
        <NotebookPen />初判
        <RestoreExample act={act} field="initialDraft" />
      </h3>
      <label>已知事实
        <textarea rows={2} maxLength={350} value={draft.fact} placeholder="区分市民陈述与系统记录"
          onChange={(e) => patch({ initialDraft: { ...draft, fact: e.target.value } })} />
      </label>
      <label>待核事项
        <textarea rows={2} maxLength={350} value={draft.unknown} placeholder="还需要哪些证据？"
          onChange={(e) => patch({ initialDraft: { ...draft, unknown: e.target.value } })} />
      </label>
      <b>处置倾向</b>
      <div className="options" role="group" aria-label="处置倾向">
        {choices.map((preference) => (
          <button key={preference} className={draft.preference === preference ? 'selected' : ''}
            aria-pressed={draft.preference === preference}
            onClick={() => patch({ initialDraft: { ...draft, preference } })}>
            {plans[preference]}
          </button>
        ))}
      </div>
      <button className="primary wide" disabled={!draft.preference || !draft.fact.trim() || !draft.unknown.trim()}
        onClick={() => draft.preference && act({ type: 'initial', value: { ...draft, preference: draft.preference } })}>
        <Send />提交
      </button>
    </>
  )
}

export function PriorityCheck({act,complete}:{act:PanelProps['act'];complete:()=>void}){
  const [asked,ask]=useState(false)
  const offer='赵师傅都说愿意等了，那就先给陈建国办吧。'
  return <section className="priorityCheck">
    <p>当班预案只接医院确认的当日急诊备案。联络席已核实陈建国今天急诊留院，另外两件是常规申请。</p>
    <button className="soft wide" onClick={()=>{ask(true);act({type:'reply',topic:'priority',value:offer})}}>{offer}</button>
    {asked&&<p role="status">王姐：“要是赵师傅今天没让呢？咱们还给不给陈建国先办？”</p>}
    <button className="primary wide" onClick={()=>{act({type:'reply',topic:'priority',value:priorityLine});complete()}}>{priorityLine}</button>
  </section>
}

const arrangements = {
  query: {name:'复验独立受理', time:'17:48', effect:'只能复验一个入口。通过能接三件，未通过就得全部转复核。'},
  hold: {name:'暂停全部线上办理', time:'暂缓发号', effect:'先停用有风险的系统。三件都保留提交时间，逐一回电，等复核。'},
  manual: {name:'申请 03 号窗口核准', time:'17:43', effect:'线上全停，改用纸质台账。检查前能答复陈晓雨，另外两人要等。'},
}
type Arrangement = keyof typeof arrangements
export function PlanOptions({ r, choose, unlocked, compare = false }: {
  r: Round; choose: (plan: Plan, manual?: boolean) => void; unlocked: boolean; compare?: boolean
}) {
  const manual = r.teamDraft.plan === 'all' && r.teamDraft.verified
  return <div className="planOptions" role="group" aria-label="处置方案">
    {compare ? (Object.keys(arrangements) as Arrangement[]).map(id=>{
      if(id==='manual'&&!unlocked)return null
      const plan=id==='query'?'query':'all'
      const {name,time,effect}=arrangements[id]
      const repeat=id!=='query'&&repeatsRoute(r.previous,plan,id==='manual')
      return <button key={id} aria-label={name} className={id==='manual'?'newRoute':''}
        disabled={repeat} onClick={()=>choose(plan,id==='manual')}>
        <span><strong>{name} <em>{time}</em></strong>{repeat?'上轮已选，本轮试试另一种安排。':effect}</span>
        <ArrowRight size={19}/>
      </button>
    }) : <>{choices.map(plan => {
      const current = r.teamDraft.plan === plan && !manual
      return <button key={plan} aria-pressed={current} disabled={repeatsRoute(r.previous,plan)}
        onClick={() => choose(plan)}>
        <b>{plan === 'query' ? 'A' : 'B'}</b>
        <span><strong>{plans[plan]}</strong>{options[plan]}</span>
        {current && <CheckCircle2 size={17} />}
      </button>
    })}
    {unlocked && <button aria-pressed={manual} aria-label="申请 03 号窗口核准"
      disabled={repeatsRoute(r.previous,'all',true)} onClick={()=>choose('all',true)}>
      <b>03</b><span><strong>全停线上，申请人工席位</strong>17:43 核准后只接陈建国的急件</span>
      {manual && <CheckCircle2 size={17}/>}
    </button>}</>}
  </div>
}

type Inquiry = { unlocked: boolean; visit: () => void; field?: boolean }
export function TeamWork({ r, patch, act, unlocked, visit, field }: PanelProps & Inquiry) {
  const { teamDraft: draft, lesson: s, previous } = r
  const query = draft.plan === 'query'
  const route = query ? 'query' : draft.verified ? 'manual' : 'hold'
  const [picked,pick] = useState<Arrangement>()
  const [entrance,selectEntrance] = useState<'shared'|'separate'>()
  const [response,reply] = useState<{route:string;option:number}>()
  const selected = response?.route === route ? response.option : undefined
  const correct = {manual:0,query:2,hold:1}[route]
  const explained = selected === correct
  const checking = field && picked==='query' && !entrance
  const ready = !!draft.plan && (field
    ? picked===route && (!query || (!!entrance && draft.verified===(entrance==='separate')))
    : !query || draft.verified || entrance==='shared')
  function chooseEntrance(id:'shared'|'separate'){
    selectEntrance(id)
    change({plan:'query',verified:id==='separate'})
  }
  const top=useRef<HTMLDivElement>(null)
  const feedback=useRef<HTMLParagraphElement>(null)
  const callPanel=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(ready&&!field)callPanel.current?.scrollIntoView({block:'nearest'})
  },[ready,field,route])
  useEffect(()=>{
    if(field)top.current?.closest('.fieldSheet')?.scrollTo(0,0)
  },[field,ready,checking])
  useEffect(()=>{
    if(selected!==undefined)feedback.current?.scrollIntoView({block:explained?'start':'nearest'})
  },[selected,explained,field])
  const change = (update: Partial<Decision>) => {
    if(update.plan || update.verified!==undefined)reply(undefined)
    patch({ teamDraft: { ...draft, ...update } })
  }
  if (s.decision) return (
    <>
      <div className="success"><CheckCircle2 />处置方案已提交</div>
      <DecisionRecord d={s.decision} />
    </>
  )
  return (
    <>
      {field&&<div className="meetingStep" ref={top}>
        {checking?<section className="dutyCheck">
          <h3>李工：“试一次要八分钟，只够试一个。你想先试哪儿？”</h3>
          <p>接件必须能单独核验身份和材料。自助查询已经停了，先看两处的当班记录。</p>
          {previous?.plan==='query'&&<p>上轮复验了{previous.verified?'医保专岗':'综合门户'}。这次试试另一个入口。</p>}
          <button className="soft wide" disabled={repeatsRoute(previous,'query',false)} onClick={()=>chooseEntrance('shared')}>综合门户 · 接件时自动调取线上查询进度</button>
          <button className="soft wide" disabled={repeatsRoute(previous,'query',true)} onClick={()=>chooseEntrance('separate')}>医保专岗 · 读证核对本人，单独登记材料</button>
          <button className="textBtn" onClick={()=>pick(undefined)}>换个安排</button>
        </section>:!ready?<><h3>{unlocked?'03 号窗口可申请了，怎么安排？':'今天三件申请，怎么接？'}</h3>
          <p>王姐的经办证，试接件和开人工席都得用。替班的人 18:10 才到。陈晓雨 17:45 进检查室，之后接不了电话。</p>
          {unlocked&&<p className="foundRoute">{urgentRule}</p>}
          <PlanOptions r={r} unlocked={unlocked} compare choose={(plan,manual)=>{
            reply(undefined)
            pick(plan==='query'?'query':manual?'manual':'hold')
            selectEntrance(undefined)
            if(plan==='query')return
            const verified=!!manual
            if(plan!==draft.plan||verified!==draft.verified)change({plan,verified})
          }}/>
          {!unlocked&&!repeatsRoute(previous,'all',true)&&<button className="soft wide" onClick={visit}>回大厅看看</button>}
        </>:<>
          <div className="chosenRoute"><strong>{arrangements[route].name}</strong>
            <button className="textBtn" onClick={()=>{pick(undefined);reply(undefined)}}>换个安排</button>
          </div>
          <p className="callFact">{query?'李工正在复验'+(draft.verified?'医保专岗':'综合门户')+'，17:48 才知道三件能不能接。':draft.verified?
            '17:43 医保岗核准了一个急件名额。陈建国可以办，受理号还没发。':'三件留档待复核，提交时间都已保留。今天暂缓发号。'}</p>
        </>}
      </div>}
      {!field&&<>
      {previous && <div className="note">上轮：{planLabel(previous.plan, previous.verified)}，{previous.verdict}。</div>}
      <h3>
        <UsersRound />应急会商记录
        <RestoreExample act={act} field="teamDraft" />
      </h3>
      <p>17:45 家属进检查室。试接件和开人工席都要王姐用证核验，替班的人 18:10 才到。</p>
      <PlanOptions r={r} unlocked={unlocked} choose={(plan, manual=false) => {
        selectEntrance(undefined)
        const verified=plan==='query'?repeatsRoute(previous,'query',false):manual
        if (draft.plan !== plan || draft.verified !== verified) change({plan,verified})
      }} />
      {draft.plan && <div className="note condition">
        {query || draft.verified ? <>
          <b>{query ? '李工 · 独立受理' : '医保负责人 · 03 号窗口'}</b>
          <p>{!query ? urgentRule+' 17:43 核准，17:44 回电。'
            : draft.verified ? '医保专岗复验中，17:48 才知道能否接三件。' : '复验身份、归属和通道隔离要八分钟。'}</p>
          {query && <>
            {!draft.verified&&<p>医保专岗单独读证登记，综合门户须调取线上进度。</p>}
            {previous?.plan==='query'&&<p>上轮复验了{previous.verified?'医保专岗':'综合门户'}，这次核对另一个入口。</p>}
            {!repeatsRoute(previous,'query',!draft.verified)&&<button className="soft wide" onClick={()=>{selectEntrance(undefined);change({verified:!draft.verified})}}>
              {draft.verified ? '撤销核验' : '复验独立受理'}
            </button>}
            {!draft.verified&&<button className="soft wide" aria-pressed={entrance==='shared'} onClick={()=>chooseEntrance('shared')}>复验综合门户</button>}
          </>}
        </> : <><b>全停线上 · 暂缓发号</b><p>三件留档待复核。{!unlocked && !repeatsRoute(previous,'all',true) && '王姐记得，上次维护时大厅接过急件。'}</p>
          {!unlocked && !repeatsRoute(previous,'all',true) && <button className="soft wide" onClick={visit}>回大厅看看</button>}</>}
        {query&&!draft.verified&&entrance==='shared'?<p>综合门户复验中，17:48 出结果。</p>:!draft.verified && <p className="warning">当前安排将暂停发号，三件都要回告。{query && '要保留独立受理，请先复验。'}</p>}
      </div>}
      </>}
      {ready && <section ref={callPanel} className="dutyCheck">
        <h3>{field?'按这个安排，17:44 你怎么回电话？':'按这份安排，17:44 回电时怎么答复陈晓雨？'}</h3>
        {field&&<p>陈晓雨：“护士叫我爸了。麻烦您告诉我一声，今天到底还能办吗？”</p>}
        {[unlocked?'03 号窗口批下来了，能收您爸的材料。检查完带上回执，到医院联络席核对、领号。':'您手里那张回执上就有号，您爸已经排上了。',
          '今天先发不了号。您几点交的材料，我们都记着。窗口核对好就给您打电话。',
          '材料在我们这儿。五点四十八才有准信，您先陪您爸去检查，有消息我就告诉您。'].map((text,i)=>
          <button className="soft wide" key={text} aria-pressed={selected===i}
            onClick={()=>{reply({route,option:i});act({type:'reply',topic:'phone',value:text})}}>{text}</button>)}
        {selected!==undefined && <p ref={feedback} role="status" className={explained?'matchedReply':''}>{explained?
          (query?'陈晓雨：“好，我先陪爸进去。里面接不了电话，麻烦您给我发条短信。”':draft.verified?'陈晓雨：“好，检查完我就带回执过去。”':'陈晓雨：“好，那回执我先留着。爸，今天不发号了，咱们先去检查。”'):
          !unlocked && selected===0?'回执只记录了补交时间。窗口发过受理号了吗？':
          query?'现在是 17:44，李工 17:48 才能给结果。现在能承诺什么？':
          draft.verified?'17:43 批下来的急件名额给了谁？再看看陈建国的受理号发了没有。':'三件都已留档。今天安排了复验或人工接件吗？'}</p>}
      </section>}
      {(!field || explained) && <>
      {field&&<h3>会商记录 <RestoreExample act={act} field="teamDraft" /></h3>}
      <label>选择理由
        <textarea rows={1} maxLength={400} value={draft.reason} placeholder="依据哪些核验结果继续受理或暂停办理？"
          onChange={(e) => change({ reason: e.target.value })} />
      </label>
      <label>对群众的影响
        <textarea rows={1} maxLength={300} value={draft.cost} placeholder="家属、夜班工人和看不清短信的老人，谁要多等？如何回告？"
          onChange={(e) => change({ cost: e.target.value })} />
      </label>
      <div className="decisionDetails">
        <details>
          <summary>其他考虑（选填）</summary>
          <textarea rows={2} aria-label="其他考虑" value={draft.minority} maxLength={300}
            onChange={(e) => change({ minority: e.target.value })} />
        </details>
        <details><summary>回看溯源结论</summary><p>{getFinding(s)}</p></details>
      </div>
      <button className="primary wide" disabled={!draft.plan || !draft.reason.trim() || !draft.cost.trim() || !explained || !ready}
        onClick={() => draft.plan && act({ type: 'decision', value: { ...draft, plan: draft.plan } })}>
        <FileCheck2 />提交处置方案
      </button></>}
    </>
  )
}

function Handling({ r, patch, act }: PanelProps) {
  const s = r.lesson
  const service = getService(s)
  return (
    <>
      <section className="handling">
        <h3><ReceiptText />急诊备案 · 陈建国<small>{modes[service.service]}</small></h3>
        <MaterialsButton lesson={s} initial="policy">医保政策与受理条件</MaterialsButton>
        <p className="readingWarning">本中心今日 18:00 停止发号。受理状态不决定医保待遇。</p>
        {!s.checked ? (
          <button className="soft wide" onClick={() => act({ type: 'check' })}>
            <ScanSearch />查陈建国的受理簿
          </button>
        ) : s.receipt ? (
          <div className="success"><CheckCircle2 />陈建国已取得受理号 · {s.receipt.time}</div>
        ) : s.relief ? (
          <div className="note">已登记线下应急复核，保留提交时间，待回告。</div>
        ) : (
          <>
            <p className="warning">尚未发号。{service.intake ? '材料已核实，当前通道可受理。' : '通道未获确认，原提交时间已保留。'}</p>
            <button className="primary wide" onClick={() => act({ type: service.intake ? 'issue' : 'relief' })}>
              <FileCheck2 />核对交班安排
            </button>
          </>
        )}
      </section>
      {(s.receipt || s.relief) && <CitizenReply r={r} act={act} patch={patch}/>}
    </>
  )
}

export function CitizenReply({r,act,patch}:Pick<PanelProps,'r'|'act'|'patch'>){
  const s=r.lesson
  const draft=r.bulletinDraft.replace('您的申请已受理（受理号 '+s.receipt?.id+'），','陈建国的申请已受理，')
  return (
    <>
      <h3>
        <MessageSquareText />市民答复
        {!s.bulletin && <RestoreExample act={act} field="bulletinDraft" />}
      </h3>
      {s.bulletin ? (
        <div className="note"><b>市民答复已提交</b><p>{s.bulletin}</p></div>
      ) : (
        <>
          <textarea aria-label="市民答复" rows={4} value={draft} maxLength={450}
            placeholder="说明已确认的事实、待核范围、备案状态和后续安排。"
            onChange={(e) => patch({ bulletinDraft: e.target.value })} />
          <button className="primary wide" disabled={!draft.trim()}
            onClick={() => act({ type: 'bulletin', value: draft })}>
            <Send />和陈晓雨确认
          </button>
        </>
      )}
    </>
  )
}

export function Outcome({ r }: { r: Round }) {
  const { lesson: s, previous } = r
  if (!s.decision || s.step !== 3) return null
  return (
    <section className="outcome">
      {previous && <div className="lastPath">
        <span>上轮 · {planLabel(previous.plan, previous.verified)} · {conditionLabel(previous)}</span>
        <b>{previous.verdict}</b>
      </div>}
      <div className={s.relief ? 'reliefPath' : 'keptPath'}>
        <span>本轮 · {planLabel(s.decision.plan, s.decision.verified)} · {conditionLabel(s.decision)}</span>
        <b>陈建国 · {verdict(r)}</b>
        <p>{outcomeDetails[getService(s).outcome].next}</p>
        {s.bulletin.split('\n').filter(line=>line.startsWith('更正说明：')).map(line=><p key={line}>{line}</p>)}
      </div>
    </section>
  )
}

function Review({ r, act, patch, archive, perspective, priorityDraft, choosePriority }: PanelProps) {
  const [confirmReplay,askReplay]=useState(false)
  const s = r.lesson
  return (
    <>
      <Outcome r={r} />
      {!r.demo&&!r.previous&&!s.revision&&<div className="record">
        {confirmReplay?<><p>保留首轮结果和反思草稿。回到 17:40，换一种接件安排，重新完成验收和回访。第二轮结束后再归档。</p>
          <button className="primary" onClick={()=>act({type:'replay'})}>确认重演</button>
          <button className="soft" onClick={()=>askReplay(false)}>继续反思</button></>:
          <><p>如果换一种接件安排，谁能早点办完，谁还要等？</p>
          <button className="soft wide" onClick={()=>askReplay(true)}>重演另一方案</button></>}
      </div>}
      <p>{shiftReflection(s).question}</p>
      <details><summary>交班簿 · 谁还在等消息？</summary>
        <p>{s.hall?.readNotice?'吴阿姨学会了放大屏幕，自己读完了新通知。':'吴阿姨已经听清了短信。'}明早八点半，王姐给下夜班的赵师傅回电。值班岗核实后联系老周。</p>
        {s.replies?.father&&<p>陈建国要一份大字说明。给他写这份说明时，哪些事已经查清？哪些还要跟进？</p>}
        <ReplyHistory s={s}/>
      </details>
      <details><summary>初判 · {s.initial && plans[s.initial.preference]}</summary><InitialRecord s={s} /></details>
      <h3>
        <NotebookPen />个人反思
        {!s.revision && <RestoreExample act={act} field="reflection" />}
      </h3>
      {s.revision ? (
        <>
          <p>{s.revision}</p>
          <button className="primary wide" onClick={archive}><BookOpen />查看成长档案</button>
        </>
      ) : (
        <>
          {perspective&&choosePriority&&<>
            <PriorityChoices value={priorityDraft} choose={choosePriority}/>
            <p>回看你当时的初判。{s.initial&&'你当时选了“'+plans[s.initial.preference]+'”。'}现在还会这样处理吗？</p>
          </>}
          <div className="options">
            {(['保留', '修订'] as const).map((stance) => (
              <button key={stance} className={r.stance === stance ? 'selected' : ''} aria-pressed={r.stance === stance}
                onClick={() => patch({ stance })}>{stance}原判断</button>
            ))}
          </div>
          <textarea aria-label="个人反思" rows={4} maxLength={800} value={r.reflection}
            onChange={(e) => patch({ reflection: e.target.value })}
            placeholder={perspective?'为什么先做这件事？哪条证据支持你的判断？换个场景，怎样保护信息、让服务继续，谁来接手？':'哪条证据改变或支持了初判？今后如何兼顾数据安全、服务连续与自主保障？'} />
          <button className="primary wide" disabled={!r.stance || !r.reflection.trim() || !!perspective&&!validPriority(priorityDraft)}
            onClick={() => act({ type: 'revision', value: `${r.stance}原判断：${r.reflection.trim()}` })}>
            <BookOpen />提交反思并归档
          </button>
        </>
      )}
    </>
  )
}

export function InitialRecord({ s }: { s: Lesson }) {
  const init = s.initial
  return init ? (
    <div className="record">
      <b>初判 · {plans[init.preference]}</b>
      <p>事实：{init.fact}</p>
      <p>待核：{init.unknown}</p>
    </div>
  ) : <p className="subtle">尚未提交初判</p>
}

export function DecisionRecord({ d }: { d: Decision }) {
  return (
    <div className="record">
      <b>{planLabel(d.plan, d.verified)} · {conditionLabel(d)}</b>
      <p>前提：{d.plan==='all'&&!d.verified?'未启用人工席，三件留档，由医保窗口逐一回告。':verification[d.plan].condition}</p>
      <p>理由：{d.reason}</p>
      <p>对群众的影响：{d.cost}</p>
      {d.minority && <p>其他考虑：{d.minority}</p>}
    </div>
  )
}

export function ReplyHistory({s}:{s:Lesson}){
  if(!s.replies)return null
  return <details className="record"><summary>回看第一次回答</summary>
    {(Object.keys(replyTopics) as ReplyTopic[]).map(id=>{
      const reply=s.replies?.[id]
      return reply&&<section key={id}>
        <b>{replyTopics[id][1]}</b>
        <p>第一次　{reply.first}</p>
        {reply.first!==reply.last&&<p>后来　{reply.last}</p>}
      </section>
    })}
  </details>
}

export function Compare({ r }: { r: Round }) {
  const s = r.lesson
  return (
    <div className="compare">
      <ReplyHistory s={s}/>
      <InitialRecord s={s} />
      {s.scope !== 'none' && <InvestigationRecord s={s} />}
      {s.revealed && <div className="record"><b>教师确认</b><p>{getFinding(s)}</p></div>}
      {s.decision && <DecisionRecord d={s.decision} />}
      {s.step >= 2 && (
        <div className="record">
          <b>双防线验收 · {s.designPassed ? '已通过' : '待完成'}</b>
          {s.designFirst && <p>首次提交：{designs[s.designFirst]}</p>}
          <p>陈建国　{verdict(r)} {s.receipt?.time}</p>
          {s.bulletin && <p>市民答复：{s.bulletin}</p>}
        </div>
      )}
      {r.previous && <div className="record"><b>上轮 · {planLabel(r.previous.plan, r.previous.verified)}</b><p>{r.previous.verdict}</p></div>}
      {s.revision && <div className="record"><b>个人反思</b><p>{s.revision}</p></div>}
    </div>
  )
}

export function Student(p: PanelProps & Inquiry & { safety: Safety }) {
  const { r } = p
  const s = r.lesson
  return (
    <div className="caseTask">
      {s.step === 0 && s.initial && (
        <details className="sealed"><summary>初判已提交 · {plans[s.initial.preference]}</summary><InitialRecord s={s} /></details>
      )}
      <fieldset className="work" disabled={s.paused}>
        {!r.accepted ? <Commission {...p} /> : (
          <>
            {s.step === 0 && (s.initial ? <Investigation {...p} /> : <InitialWork {...p} />)}
            {s.step === 1 && <TeamWork {...p} />}
            {s.step === 2 && <><DesignReview {...p} /><Handling {...p} /></>}
            {s.step === 3 && <Review {...p} />}
          </>
        )}
      </fieldset>
    </div>
  )
}
