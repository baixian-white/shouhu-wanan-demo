import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Smartphone, MapPin, ArrowLeft, ArrowRight, Check, ChevronRight, Clock3, FileText, FolderOpen, Lightbulb, Map, RotateCcw, X } from 'lucide-react'
import { familyVoice, reflectionPrompt } from '../lesson/voices'
import { rooms } from '../lesson/journey'
import type { Room, TargetId } from '../world/scene'
import { advice, advance, calls, callbackResult, available, canIssue, canUse, citation, citizenReplies, clock, duration, home,
  inspectNow, decision, grade, growth, reportText, testSummary, impacts, inTask, missing, newShift, passed, phase, phases, question, received, replayJournal, replies,
  response, resultText, signOff, required, readAll, type Action, type Field, type Path, type Shift } from './shift'
import { audit, channels, guide, opening, records, verdicts } from './records'
import Arrival from '../Arrival'
import { SoloScene } from './Scene'
import { FieldCheck } from './FieldCheck'
import { hasInspection, inspections } from './inspection'
import './solo.css'
import './lobby.css'

const storageKey = 'wanan.civic.independent.v1'
const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
    const actions:Action[] = Array.isArray(saved) ? saved : saved.actions
    const legacyCount:number = Array.isArray(saved) ? saved.length : saved.legacyCount
    const s = replayJournal(actions,legacyCount)
    if (!rooms[s.room] || !Array.isArray(actions)) throw Error()
    return { actions,legacyCount,s,warning:'' }
  } catch {
    return { actions:[] as Action[],legacyCount:0,s:newShift(),warning:'个人存档无法读取，本次先在内存中进行。' }
  }
}
type Sheet = '证据夹' | '场景地图' | '值班记录' | '重新调查' | '行动确认' | '分级提示' | '上轮沙盘' | '本轮沙盘'
const title = {
  lobby:'哪条记录需要核查？',system:'记录从哪一步多出来？',meeting:'还能保留哪条受理通道？',
  clinic:'家属手里的凭条算受理吗？',lab:'两项防护都有效吗？',review:'还有谁在等回音？',
}
const prompts = {
  lobby:'异常查询已临时冻结。找窗口王姐核对补交回执。',
  system:'核对同一笔查询 Q17。M01、M02 是身份编号，F01、F02 是办件编号。',
  meeting:'Q17 已确认越权，查询继续暂停。家属 17:45 要陪父亲做检查。你能在那之前给他们准信吗？',
  clinic:'大厅已交班，医院联络席继续值守。M04 是陈晓雨的补交回执号，办理安排取决于刚才的会商。',
  lab:'查询还没恢复。技术组在测试环境复查，医院按会商决定办理。',
  review:'本中心已停止当日发号。核对回单，回应市民甲，给接班同事留下可执行的安排。',
}
function Doc({id}:{id:TargetId}) {
  if (id==='warrant') return <article className="sWarrant">
    <header><FileText size={20}/>核查授权书<span>Q17</span></header>
    <p><b>授权范围</b>　仅限本笔查询。可核对脱敏页面、服务回传、归属、代查关系及本次审计摘要。</p>
    <p><b>禁止事项</b>　不得查阅完整档案、扩查其他请求或修改业务记录。</p>
    <footer>皖安市数字安全保障中心 · 值班岗</footer>
  </article>
  return <article className="sDoc"><b>{records[id][1]}</b><p>{records[id][2]}</p></article>
}
function Receipt({s}:{s:Shift}) {
  return <article className="sDoc">
    <b>{clock(s.issuedAt)} · 医保经办岗　{received(s) ? 'M04-01 受理回单' : 'M04 复核登记'}</b>
    <p>{received(s) ? '备案顺序已保留，无须重复提交。受理不代表审批或结算通过。'
      : '未发号，原提交时间 17:28 已保留。医保窗口次日上午回告复核进度，不承诺备案顺序。'}</p>
  </article>
}
function Walkthrough({s}:{s:Pick<Shift,'log'>}) {
  return <ol className="sLog">{s.log.map((line,i)=><li key={i}><time>{line.slice(0,5)}</time>{line.slice(6)}</li>)}</ol>
}
function Summary({s}:{s:Shift}) {
  const previous = s.reports.at(-2)
  const report = s.reports.at(-1)!
  return <>
    <article className="sDoc"><b>本轮 · {decision(report)}</b>
      <p>{testSummary(report.tests)}。查询仍待上线审批。</p>
      <p>{callbackResult(report.call)}</p>
      {previous && <p>上轮 · {decision(previous)}{testSummary(previous.tests)}。{callbackResult(previous.call)}</p>}
    </article>
    <h3>专业研判</h3>
    <p>初判 · {opening[s.picks.first!]}</p>
    <p>所选依据 · {report.evidence.map(i=>citation[i]).join('、')}</p>
    <p>甲选择了「仅本人」，服务却向甲返回了乙的 F02。审计显示，SQL 注入改变了查询含义，服务端也没有核验记录归属。仅凭 Q17，无法判断甲的记录是否被他人看到。</p>
    <details><summary>回看给两位当事人的答复</summary><p>家属 · {report.familyReply}</p><p>市民甲 · {report.citizenReply}</p></details>
    <p>机密性 · 限制访问他人记录<br/>完整性 · 受理簿据实登记，不倒签<br/>可用性 · 评估安全可用的备用渠道</p>
    <h3>成长记录</h3>
    {growth.map(([name,room,detail])=>
        <div className="sGrade" key={name}><strong>{name}</strong><span>{grade(report,room)}</span><p>{detail}</p></div>)}
    {s.note && <><h3>我的复盘</h3><p>{s.note}</p></>}
    <details><summary>本轮行动记录</summary><Walkthrough s={s}/></details>
  </>
}

export default function SoloCase() {
  const [{s,actions,legacyCount,warning},update] = useState(load)
  const [active,focus] = useState<TargetId>()
  const [sheet,open] = useState<Sheet>()
  const [pending,confirm] = useState<{action:Action; text:string}>()
  const [feedback,tell] = useState('')
  const [hint,level] = useState(0)
  const [scale,zoom] = useState(0)
  const [wide,expand] = useState(false)
  const [overview,resetView] = useState(false)
  useEffect(()=>{
    if (!wide) return
    function leave(e:KeyboardEvent) { if (e.key==='Escape' && !modal.current?.open) expand(false) }
    window.addEventListener('keydown',leave)
    return ()=>window.removeEventListener('keydown',leave)
  },[wide])
  const page = useRef<HTMLDivElement>(null)
  const modal = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const step = phase(s)
  const working = inTask(s)
  const done = s.step === 'done'
  const prior = s.reports.at(done ? -2 : -1)
  const route = rooms[s.room]
  const read = required[s.room].filter(id=>s.seen.includes(id))
  const chosen = s.picks
  const fee = duration(s)
  const intro = s.step==='lobby' && !s.seen.includes('citizen')
  const inspection = inspectNow(s)
  const phone = inspection==='lobby'
  const unread = working && required[s.room].find(id=>!s.seen.includes(id))
  const cue = inspection || !unread ? undefined : unread
  const lobbyTitle = !s.seen.includes('staff') ? '谁在等补交材料的回音？' :
    !s.seen.includes('warrant') ? '本次核查有哪些权限？' : '你对异常的初步判断是？'
  const verified = working && hasInspection(s.room) && s.verified.includes(s.room) ? s.room : undefined
  function locate(selector:string) {
    const el = page.current?.querySelector<HTMLElement>(selector)
    if (!el || !page.current) return
    page.current.scrollTop += el.getBoundingClientRect().top-page.current.getBoundingClientRect().top-12
  }
  useEffect(()=>{ document.title='守护皖安 · 案 7 | 独立探索' },[])
  useEffect(()=>{
    if (sheet) {
      modal.current?.showModal()
      modal.current?.scrollTo(0,0)
    }
    else modal.current?.close()
  },[sheet])
  useEffect(()=>{
    page.current?.scrollTo(0,0)
    focus(undefined)
    level(0)
  },[s.room,s.step])
  function send(action:Action) {
    const after = advance(s,action)
    if (wide) expand(false)
    if (action.type==='restart') {
      focus(undefined)
      resetView(false)
      confirm(undefined)
      level(0)
      page.current?.scrollTo(0,0)
    }
    if (['audit','plan','request','test','handle','answer','verify','fixed','checked'].includes(action.type)) focus(undefined)
    const message = ['test','handle','answer','accept','next'].includes(action.type) ? missing(s,action.type) : ''
    if (action.type==='verify' && inspection) {
      const ok = after.verified.includes(inspection)
      const reviewSources = inspection==='system' && (!s.evidence.includes(1) || !s.evidence.includes(2))
      tell(ok ? '' : reviewSources ? '一份材料要证明服务实际发回了什么，另一份要能核对谁有权查看。请重新比对。' : inspections[inspection].retry)
      const target = phone ? (ok ? '.sSources' : '.sPhoneRecords') : (ok ? '.sChecked' : '.sInspect')
      requestAnimationFrame(()=>locate(target))
    } else tell(message)
    open(undefined)
    if (after === s) return
    let history = actions
    if (action.type === 'note' && actions.length>legacyCount && actions.at(-1)?.type === 'note') history = actions.slice(0,-1)
    history = [...history,action]
    let issue = warning
    try {
      if (!issue) localStorage.setItem(storageKey,JSON.stringify({actions:history,legacyCount}))
    } catch { issue='无法保存进度，请在离开前导出值班记录。' }
    update({s:after, actions:history,legacyCount,warning:issue})
    if (action.type==='verify' && phone && after.verified.includes('lobby')) focus('citizen')
    if (action.type === 'audit') requestAnimationFrame(()=>locate('.sInspect'))
    if (action.type==='pick' && inspectNow(after)==='review' && !inspection) requestAnimationFrame(()=>locate('.sInspect'))
    if (message) requestAnimationFrame(()=>locate('.sBlock'))
    if (action.type==='test' && !message) requestAnimationFrame(()=>locate('.sBlock .sDoc'))
    if (action.type==='handle' && !message) requestAnimationFrame(()=>locate('.sBlock .sDoc:last-of-type'))
    if (action.type==='request') requestAnimationFrame(()=>locate('.sOrders'))
    if (!message && ['plan','accept','answer','next'].includes(action.type))
      requestAnimationFrame(()=>{ if (page.current) page.current.scrollTop = after.room === s.room && action.type !== 'next' ? page.current.scrollHeight : 0 })
  }
  function look(id:TargetId) {
    if (phone) return
    if (s.room === 'review') {
      expand(false)
      open(id==='prior' ? '上轮沙盘' : id==='current' ? '本轮沙盘' : '值班记录')
      return
    }
    send({type:'look',id})
    resetView(false)
    focus(id)
    requestAnimationFrame(()=>{
      card.current?.scrollIntoView({block:'nearest'})
    })
  }
  function ask(action:Action,text:string) {
    confirm({action,text})
    open('行动确认')
  }
  function visit(room:Room) { send({type:'visit',room}) }
  function choices(field:Field|'citizen',label:string,options:readonly string[]) {
    return <fieldset className="sChoices" data-choice={field}><legend>{label}</legend>
      {options.map((option,i)=><button key={option} aria-pressed={chosen[field] === i}
        onClick={()=>send({type:'pick',field,value:i})}><i/>{option}</button>)}
    </fieldset>
  }
  function quiz(key:keyof typeof question) {return choices(key,question[key][0],question[key][1])}
  function action(label:string,click:()=>void,secondary=false) {
    return <button className={secondary ? 'sSecond':'sGo'} onClick={click}>{label}<ArrowRight size={17}/></button>
  }
  function section(node:ReactNode) {return <div className="sBlock">{node}</div>}
  function evidence() {
    if (!s.audited) return <p>核对三层记录后，可调阅同笔审计摘要。打开证据夹随时复查原件。</p>
    return <>
      <article className="sDoc"><b>E4 · 当班审计员签发</b><p>{audit}</p></article>
      {quiz('fact')}{quiz('cause')}{quiz('unknown')}
    </>
  }
  const found = s.seen.includes('reserve') || s.receipts.includes('all')
  function meeting() {
    return <>
      <details><summary>查看刚才的技术研判</summary><p>审计确认 SQL 注入改变了查询含义，服务端同时缺少逐条授权校验。影响范围仍待核实。</p></details>
      <h3 className="sOrders">先核验哪条通道？</h3>
      <p>17:50 大厅交班。凭证一到，王姐就给家属回电。</p>
      {(['query','all'] as const).map((id,i)=>{
        if (i && !found) return <button key={id} className="sOrder" onClick={()=>visit('lobby')}>回大厅找上次维护的预案</button>
        const cost = i ? 3 : 8
        const late = s.minute+cost > 50
        const title = i ? 'B · 申请人工应急席位' : 'A · 申请隔离复验'
        const eligible = s.seen.includes(i ? 'business':'engineer') && (!late || readAll(s,'meeting'))
        return s.receipts.includes(id)
          ? <article key={id} className="sDoc">{s.receipts[0] === id ? <>
            <b>{id==='query' ? '17:48 · 家属已进检查室，电话未接通' : '17:43 · 家属接听了电话'}</b>
            <p>{id==='query' ? '王姐发去短信，告诉家属检查后会再联系。' : '“爸，应急席位批下来了。先安心做检查，出来再核对材料。”'}</p>
            {response(id)}</> : '备选 · '+channels[id]+'回执预计 17:51 到达，不能用于本班。'}</article>
          : <button className="sOrder" key={id} disabled={!eligible} onClick={()=>ask({type:'request',path:id},
            title+'，耗时 '+cost+' 分钟。'+(late ? '17:51 才能完成，会错过交班。本班将锁定为「'+channels[s.path ?? 'hold']+'」，无法再改签。' : clock(s.minute+cost)+' 可收到回执，收到后仍需你确认安排。'))}>
            <strong>{title}<small>{i ? '仅急件，另外两件延期' : '通过后三件都可办'}</small></strong>
            <span>{!eligible ? late ? '先看完三方意见' : '先问'+(i ? '医保':'技术')+'负责人' : late ? '17:51 · 超时' : clock(s.minute+cost)+' 出结果'}</span></button>
      })}
      <h3>{s.receipts.length>1 ? '17:50 已锁定 · '+channels[s.path!] : '本班采用哪种安排？'}</h3>
      <div className="sCitations">{(Object.keys(channels) as Path[]).filter(id=>id!=='all'||found).map(id=>
        <button key={id} disabled={!canUse(s,id)} aria-pressed={s.path===id} onClick={()=>send({type:'plan',path:id})}>{id==='hold'?'暂缓发号':'采用'+channels[id]}</button>)}</div>
      {s.path ? <>{choices('impact','谁会受到影响？',Object.values(impacts))}
        <div className="sCall">
          <p>两件普通申请都保留提交时间。王姐 17:58 才能腾出手，交接前只来得及打一通电话。另一人先收短信，明早补拨。</p>
          {choices('call','18:00 前，先打给谁？',calls)}
        </div></> : <p>放行需要有效凭证。也可以暂缓发号并安排复核。</p>}
    </>
  }
  function clinic() {
    return <>
      <article className="sDoc"><b>当班安排 · {channels[s.path!]}</b>
        <p>{s.path === 'hold' ? '暂缓发号，保留原提交记录，交医保窗口复核。' : response(s.path!)}</p></article>
      {!s.outcome ? <>
        <p>18:00 停止发号。现在办理预计 {clock(s.minute+3)} 完成。{s.minute+3 >=60 && '届时已截止，只能登记复核。'}</p>
        {choices('advice','向医保经办岗提出建议',advice)}
      </> : <><Receipt s={s}/>
        {s.answered ? <p>家属　“明白了，我不用重新排队，等医保窗口回电。”</p> :
          choices('reply','家属追问「那我现在办好了吗？」',replies)}</>}
    </>
  }
  function lab() {
    const last = s.tests.at(-1)
    return <>
      {last && <article className="sDoc"><b>第 {s.tests.length} 次复测 · {passed(s) ? '通过' : '需修正'}</b>
        <p>本人记录可查　✓<br/>未授权记录拦截　{last & 2 ? '✓' : '未通过'}<br/>身份缺失时停止　{last & 2 ? '✓' : '未通过'}<br/>查询含义保持不变　{last & 1 ? '✓' : '未通过'}</p></article>}
      {!passed(s) ? <>
        <p>可同时配置两项措施，送验前请核对预计用时。</p>
        <h3>选择要部署的防护措施</h3>
        <div className="sCitations">
          <button aria-pressed={s.fixed} aria-label="部署参数化查询" onClick={()=>send({type:'fixed'})}>参数化查询</button>
          <button aria-pressed={s.checked} aria-label="部署服务端归属校验" onClick={()=>send({type:'checked'})}>服务端归属校验</button>
        </div>
        {s.path!=='hold' && s.minute+fee+3 >= 60 && !s.outcome && <p className="sWarn">若先复测，M04 将来不及在 18:00 前办完。可先切换医院。</p>}
      </> : s.accepted ? <p>已提交验收报告。查询仍暂停，等待上线审批。</p> : quiz('restore')}
    </>
  }
  function review() {
    return <>
      <Receipt s={s}/>
      <div className="sCalls">
        <b>患者家属</b><p>{familyVoice(s.path!,received(s))}</p>
        <b>窗口王姐</b><p>{s.path==='query'?'两件普通申请都能继续办。':'两件普通申请都延期了。'}{callbackResult(chosen.call)}</p>
      </div>
      {choices('citizen','市民甲问「我的记录也被别人看了吗？」',citizenReplies)}
      {chosen.citizen===1 && <p className="sDoc">市民甲　“那就请你们查清了给我打个电话吧。说实话，我现在有点不敢再点开那个页面了。”</p>}
      {quiz('handoff')}
      {inspection==='review' && <FieldCheck room="review" s={s} send={send}/>}
      {verified==='review' && <div className="sChecked" role="status"><Check size={18}/>{inspections.review.result}</div>}
      <h3>我的初判 · {opening[chosen.first!]}</h3>
      <p>{reflectionPrompt(s.path!,received(s))}</p>
      <small>选一件你最想补做的事，写给下一班（选填）</small>
      <textarea value={s.note} rows={3} maxLength={500} aria-label="个人反思" placeholder={chosen.call===0 ? '也可以写下明早给吴阿姨回电的第一句话。' : chosen.call===1 ? '也可以写下赵师傅下班后能收到的答复。' : '哪条证据改变了你的判断？'} onChange={e=>send({type:'note',text:e.target.value})}/>
    </>
  }

  function next() {
    const proceed = (type:'next'|'answer'|'test'|'accept'|'handle',message?:string) => {
      if (message && !missing(s,type)) ask({type},message)
      else send({type})
    }
    if (!working) return action('回到当前任务',()=>visit(home(s)))
    if (done) return action('从会商重演另一方案',()=>send({type:'replay'}))
    if (phone && s.marks.lobby?.[0]===undefined)
      return <button className="sSecond sLocate" onClick={()=>locate('.sPhoneRecords')}><Smartphone size={18}/>点选一条需要核查的记录</button>
    if (inspection) {
      if (inspection==='system' && s.evidence.length!==2)
        return action('对照两份原件　'+s.evidence.length+' / 2',()=>locate('.sPins'),true)
      const rows = inspections[inspection].rows
      const count = rows.filter((_,i)=>s.marks[inspection]?.[i]!==undefined).length
      if (count<rows.length) return <button className="sSecond sLocate" onClick={()=>locate(count ? '.sInspect [data-pending=true]' : '.sInspect')}>
        <MapPin size={18}/>{rows.length===1 ? '请在上方标记一栏' : '继续核对　'+count+' / '+rows.length}</button>
      return action(inspection==='lobby' ? '核对标记 · '+(s.marks.lobby?.[0]===0?'F01':'F02') : '核对我的判断',()=>send({type:'verify'}))
    }
    if (unread) return <button className="sSecond sLocate" onClick={()=> {
      locate('.sSources')
      page.current?.querySelector<HTMLButtonElement>('.sSuggested')?.focus({preventScroll:true})
    }}><MapPin size={18}/>在现场找到「{records[unread][0]}」</button>
    if (s.step === 'system' && !s.audited) return action('调取审计摘要，对照 Q17 原件',()=>send({type:'audit'}))
    const fields:Partial<Record<Room,(Field|'citizen')[]>> = {
      lobby:['scope','first'],system:['fact','cause','unknown'],meeting:chosen.duty===1 ? ['impact'] : ['impact','call'],
      clinic:s.answered ? [] : [s.outcome ? 'reply' : 'advice'],
      lab:passed(s) && !s.accepted ? ['restore'] : [],review:['citizen','handoff'],
    }
    const pendingField = fields[s.room]?.find(field=>chosen[field]===undefined)
    if (s.step==='meeting' && !s.path) return action('查看当班凭证和受理方案',()=>locate('.sBlock'),true)
    if (pendingField) {
      const labels:Partial<Record<Field|'citizen',string>> = {
        scope:'核对授权范围',first:'记下初步判断',fact:'判断这次发生了什么',cause:'对照审计摘要分析原因',
        unknown:'指出仍待查明的问题',impact:'预判对三份申请的影响',call:'安排第一通回电',
        advice:'核对通道，提出办理建议',reply:'对照回单答复家属',restore:'确定查询恢复条件',
        citizen:'回应市民甲的疑问',handoff:'安排下一班的工作',
      }
      return action(labels[pendingField] || '继续研判',()=>locate('[data-choice="'+pendingField+'"]'),true)
    }
    if (s.step === 'lobby') return action('记录初判，前往监测中心',()=>proceed('next'))
    if (s.step === 'system') return action('提交研判，前往会商',()=>proceed('next'))
    if (s.step === 'meeting') return action('确认安排，进入 17:50',()=>proceed('next',
      '本班采用'+(s.path && channels[s.path])+'。'+(chosen.call===undefined ? '' : calls[chosen.call]+'。')+'交班后不能改签。医院办理与实验室复测依次计时，阅读和切换不计时。'))
    if (s.step === 'review') return action(verified ? '完成交接，查看成长记录' : '核对答复与交接安排',()=>proceed('next'))
    if (signOff(s)) return action('前往 18:00 事件复盘',()=>proceed('next'))
    if (s.room === 'clinic') {
      if (!s.outcome) return action('提交办理建议 · 3 分钟',()=>proceed('handle','预计 '+clock(s.minute+3)+' 办完。'+(canIssue(s) ? '经办岗可据实发号。' : '经办岗将登记复核，不补发受理号。')))
      if (!s.answered) return action('请窗口答复家属',()=>proceed('answer'))
      return action('前往实验室完成验收',()=>visit('lab'))
    }
    if (!passed(s)) return action(s.minute + fee > 60 ? '交接后补测' : '委托复测 · '+fee+' 分钟',()=>proceed('test',
      (s.minute+fee>60 ? '本次记入交接补测。' : '预计 '+clock(s.minute+fee)+' 完成。')+
      (s.path!=='hold' && !s.outcome && s.minute+fee+3>=60 ? '先复测将导致 M04 错过当日发号，须转复核。' : '复测不会自动开放线上查询。')))
    if (!s.accepted) return action('提交验收记录',()=>proceed('accept'))
    return action('返回医院跟进 M04',()=>visit('clinic'))
  }
  function exportLog() {
    const content = s.reports.map(reportText).join('\n\n')
    const url = URL.createObjectURL(new Blob(['守护皖安 · 个人模拟记录\n'+content+(done ? '' : '\n本轮进行中\n'+s.log.join('\n'))],{type:'text/plain;charset=utf-8'}))
    const anchor = document.createElement('a')
    anchor.href=url
    anchor.download='数字为民-个人值班记录.txt'
    anchor.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const sources = s.room === 'review' ? [] : route.targets.filter(id=>(id!=='reserve'||s.step==='meeting') && !(s.room === 'lobby' && step>1 && id==='citizen'))
  function sourceButton(id:TargetId) {
    const needed = working && required[s.room].includes(id) && !s.seen.includes(id)
    return <button key={id} className={id===cue?'sSuggested':''} aria-pressed={active===id} onClick={()=>look(id)}>
      <i aria-hidden="true">{s.seen.includes(id)? <Check size={14}/> : route.targets.indexOf(id)+1}</i>
      {records[id][0]}{needed && <em>必看</em>}
    </button>
  }
  return <main className={'solo scale'+scale}>
    <header className="sHead">
      <button className="sBack" aria-label="皖安城" onClick={()=>{location.hash='city'}}><ArrowLeft size={19}/><span>皖安城</span></button>
      <div><strong>最后的三十分钟</strong><small>案 7 · 数字为民　/　独立探索</small></div>
      <ol>{phases.map((p,i)=><li key={p} className={step>=i ? 'lit':''} aria-current={step===i?'step':undefined}>
        <i>{step>i || done ? <Check size={16}/> : i+1}</i>{p}</li>)}</ol>
      <time><Clock3 size={19}/>{clock(s.minute)}</time>
      <button className="sRestart" onClick={()=>open('重新调查')}><RotateCcw size={17}/>重新开始</button>
    </header>
    {intro ? <Arrival key={actions.length} solo paused={!!sheet} finish={attempts=>{
      const history:Action[]=[...actions,{type:'look',id:'citizen'}]
      for(const value of attempts) history.push({type:'mark',row:0,value},{type:'verify'})
      let issue=warning
      try {
        if (!issue) localStorage.setItem(storageKey,JSON.stringify({actions:history,legacyCount}))
      } catch { issue='无法保存进度，请在离开前导出值班记录。' }
      update({s:replayJournal(history,legacyCount),actions:history,legacyCount,warning:issue})
      focus('citizen')
    }}/> : <div className={'sLayout'+(phone?' sHandset':wide?' sWide':'')}>
      <div className="sLeft">
        <SoloScene s={s} wide={wide} expand={expand} center={()=>resetView(true)} active={overview ? undefined : active} look={look} intro={intro} cue={cue} phone={phone}/>
        <div className="sTools">
          <button onClick={()=>open('场景地图')}><Map/>场景地图</button>
          <button onClick={()=>open('证据夹')}><FolderOpen/>证据夹</button>
          <button onClick={()=>open('值班记录')}><FileText/>值班记录</button>
          <button aria-label="切换字号" title="切换字号" onClick={()=>zoom((scale+1)%3)}>Aa</button>
        </div>
      </div>
      <aside className="sDesk" aria-label="独立调查" hidden={wide}>
        <div className="sTitle">
          <div><small>{working ? done ? '独立探索 · 已归档' : '当前任务 · '+phases[step] : '回访 · '+route.title}</small>
            <h1>{working && done ? '本轮成长记录' : verified==='lobby' ? lobbyTitle : inspection==='review' ? '换个场景，还能代查吗？' : title[s.room]}</h1></div>
          {working && !done && <button onClick={()=>{send({type:'hint'}); open('分级提示')}}><Lightbulb size={17}/>提示</button>}
        </div>
        {s.step === 'work' && <div className="sTrack">
          <button aria-pressed={s.room==='clinic'} onClick={()=>visit('clinic')}>{s.answered ? '✓ ' : ''}医院办理</button>
          <button aria-pressed={s.room==='lab'} onClick={()=>visit('lab')}>{s.accepted ? '✓ ' : ''}技术复测</button>
        </div>}
        <div className="sPage" ref={page}>
          {s.step==='meeting' && s.room==='lobby' && <div className="sIntro">
            {found ? <button className="sOrder" onClick={()=>visit('meeting')}>回会商室申请核准</button> : '吴阿姨指着右边：“上次就在那里办的。” 查看 03 号窗口。'}
          </div>}
          {warning && <div className="sWarn">{warning}</div>}
          {working && !phone && !done && <p className="sIntro">{s.room==='lobby' && s.seen.includes('staff') ? readAll(s,'lobby') ? '先记录 Q17 的异常，再会商 M04 的受理安排。' : 'F02 是原办件，M04 是补交回执号。查看核查授权书，确认你能查到哪一步。' : prompts[s.room]}</p>}
          {s.step==='work' && working && <div className="sTime">
            {s.minute===60 ? '发号已截止 · 补做与交接' : '距发号截止 '+(60-s.minute)+' 分钟'}
            <br/>M04 {resultText(s)}　/　{passed(s) ? '复测通过，待审批' : '技术待验收'}
          </div>}
          {!phone && sources.length>0 && <>
            <div className="sLabel"><b>{working ? s.room==='meeting' ? '听取三方意见' : '现场调查' : '回看现场'}</b>
              <small>{required[s.room].length ? '关键材料 '+read.length+' / '+required[s.room].length : '可点击场景或下方名称'}</small></div>
            {s.room==='meeting' ? <>
              <div className="sSources sParticipants">{required.meeting.map(sourceButton)}</div>
              <details className="sExtras">
                <summary>值班规则、方案与归档图</summary>
                <div className="sSources">{sources.filter(id=>!required.meeting.includes(id)).map(sourceButton)}</div>
              </details>
            </> : <div className="sSources">{sources.map(sourceButton)}</div>}
            <div ref={card} aria-live="polite">{active && sources.includes(active) && !(working && verified==='lobby' && active==='citizen') && <Doc id={active}/>}
              {working && verified==='lobby' && active==='citizen' && <article className="sDoc"><b>市民甲</b><p>“你们查清楚以后，能告诉我结果吗？”</p><details><summary>回看手机记录</summary><p>{records.citizen[1]}<br/>{records.citizen[2]}</p></details></article>}</div>
          </>}
          {inspection && inspection!=='review' && <FieldCheck room={inspection} s={s} send={send}/>}
          {verified && verified!=='review' && !done && <div className="sChecked" role="status"><Check size={18}/>{inspections[verified].result}</div>}
          {(inspection && inspection!=='review') || unread ? null : !working ? <p>当前任务在{rooms[home(s)].title}，回访不会改变已经提交的决定。</p>
            : done ? <Summary s={s}/>
            : s.room==='lobby' ? section(<>
              {quiz('scope')}{choices('first','记录初判 · 之后可以修订',opening)}</>)
            : s.room==='system' ? section(evidence())
            : s.room==='meeting' ? section(meeting())
            : s.room==='clinic' ? section(clinic())
            : s.room==='lab' ? section(lab())
            : section(review())}
          {done && working && action('导出个人记录',exportLog,true)}
        </div>
        <div className="sFoot">
          {feedback && <div className="sWarn" role="alert">{feedback}</div>}
          {next()}
        </div>
      </aside>
    </div>}
    <dialog ref={modal} className="sDialog" aria-label={sheet} onCancel={()=>open(undefined)}>
      <div className="sLabel"><h2>{sheet==='重新调查' ? '重新开始案 7？' : sheet}</h2><button aria-label="关闭" onClick={()=>open(undefined)}><X/></button></div>
      {sheet==='分级提示' && <>
        <p>{guide[s.room][hint]}</p>
        {hint<2 ? action('再给一点提示',()=>level(hint+1),true) : action('回到现场',()=>open(undefined))}
      </>}
      {sheet==='场景地图' && <>
        <p>先查清异常，再决定通道。医院和实验室可自由切换，完成两项后交接。</p>
        {(Object.keys(rooms) as Room[]).map(id=><button className="sOrder" key={id} disabled={!available(s).includes(id)} onClick={()=>visit(id)}>
          <b>{phases[rooms[id].step]} · {rooms[id].title}</b>
          <span>{s.room===id ? '当前' : available(s).includes(id)?'前往':'待开放'}<ChevronRight size={15}/></span></button>)}
      </>}
      {sheet==='证据夹' && <>
        <p>监测中心的记录排在前面，方便对照。点击现场物件或名称即可收集。</p>
        {s.seen.filter(id=>!rooms.review.targets.includes(id)).sort((a,b)=>Number(!rooms.system.targets.includes(a))-Number(!rooms.system.targets.includes(b))).map(id=><Doc key={id} id={id}/>)}
        {s.audited && <article className="sDoc">{audit}</article>}
        {s.receipts[0] && <article className="sDoc">{response(s.receipts[0])}</article>}
        {s.outcome && <Receipt s={s}/>}
      </>}
      {sheet==='上轮沙盘' && (prior ? <>
        <p>{decision(prior)}{testSummary(prior.tests)}。</p>
        <p>{familyVoice(prior.path,prior.outcome==='retained')}</p><p>{callbackResult(prior.call)}</p>
        {prior.note && <p>上轮反思 · {prior.note}</p>}
        <Walkthrough s={prior}/>
      </> : <p>这是首次调查。完成交接后可从会商重演，再来对照两轮的受理结果和处置时间。</p>)}
      {sheet==='本轮沙盘' && <>
        <h3>{channels[s.path!]}</h3>
        <Receipt s={s}/>
        <p>{s.path==='query' ? '另外两件申请可继续办理。' : '另外两件申请延期，由窗口逐件回告。'}</p>
        <p>{familyVoice(s.path!,received(s))}</p><p>{callbackResult(chosen.call)}</p>
        <p>{testSummary(s.tests)}。查询仍冻结，等待上线审批。</p>
        {action('回看本轮时间线',()=>open('值班记录'),true)}
      </>}
      {sheet==='值班记录' && <>
        <p>值班记录保存在当前浏览器。</p>
        <Walkthrough s={s}/>
        {prior && <details><summary>上轮 · {channels[prior.path]} · {verdicts[prior.outcome]}</summary><Walkthrough s={prior}/></details>}
        {action('导出个人记录', exportLog,true)}
        <button className="sReset" onClick={()=>open('重新调查')}><RotateCcw size={16}/>重新开始</button>
      </>}
      {sheet==='重新调查' && <>
        <p>回到 17:30 的政务大厅，从市民出示手机开始。未归档的个人进度会清空，已归档的记录和班级进度保留。</p>
        <div className="sRestartActions">
          <button className="sSecond" onClick={()=>open(undefined)}>取消</button>
          {action('确认重新开始',()=>send({type:'restart'}))}
        </div>
      </>}
      {sheet==='行动确认' && pending && <>
        <p>{pending.text}</p>
        {action('确认执行',()=>send(pending.action))}
        {action('再想一想',()=>open(undefined),true)}
      </>}
    </dialog>
  </main>
}
