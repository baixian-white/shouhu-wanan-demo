import { useState, type ReactNode } from 'react'
import {
  ArrowRight, BookOpenCheck, Check, CircleAlert, FileCheck2, FileText, History, LockKeyhole,
  MessageCircle, RefreshCw, RotateCcw, Scale, Send, ShieldCheck,
} from 'lucide-react'
import { EventRecap, Modal } from '../CaseLayout'
import PracticeBridge from '../PracticeBridge'
import { PracticeLink } from '../ai/Steps'
import type { CourseObject } from '../world/courseRooms'
import { character, devices, indexOf } from './Scene'
import { outcome, plans, resultOf, type CourseAction, type CourseRound } from './rules'
import { stories } from './stories'

export type Props = {r: CourseRound; send: (action: CourseAction) => void}
type Work = Props & {active?:CourseObject; pick:(id:CourseObject) => void}
export type Reading = 'source' | 'principle' | 'evidence'

export function Materials({r, page, close}: Pick<Props,'r'> & {page:Reading;close:()=>void}) {
  const [choice, setChoice] = useState(page)
  const story = stories[r.id]
  const tabs = {source:'现场文书',principle:'知识要点',evidence:'核查记录'}
  return <Modal title="随案资料" close={close}>
    <div className="aiTabs">{(Object.keys(tabs) as Reading[]).map(tab =>
      <button key={tab} aria-pressed={choice === tab} onClick={() => setChoice(tab)}>{tabs[tab]}</button>)}</div>
    <article className="aiDocument">
      <small>案 {story.id} · {story.term} · {choice === 'source' ? '模拟文书' : tabs[choice]}</small>
      {choice === 'evidence' ? <>
        <h2>{story.short}</h2>
        {story.evidence.map((clue,i) => <section key={i}>
          <h3>0{i+1} · {clue.name}</h3>
          {r.lesson.seen & (1<<i) ? <><pre>{clue.record}</pre><p>{clue.body}</p></> : <p>尚未核对</p>}
        </section>)}
      </> : <><h2>{story[choice].title}</h2><p>{story[choice].body}</p></>}
      {choice === 'principle' && r.id === 6 && <pre>{`// 采集程序的防护检查（示意）\nif (length > capacity) return REJECT;\nreturn verify_reading(data, length);`}</pre>}
      {choice === 'principle' && r.id === 9 && <p>评测记录只展示类别与复核结论，不含原始危险内容。正常通过率与误拦率使用同一组正常题目计算。</p>}
    </article>
  </Modal>
}

function Draft({r,send,field,title,action,children}: Props & {
  field:'initialDraft'|'decisionDraft'|'reflectionDraft'; title:string
  action:'initial'|'decision'|'archive'; children:ReactNode
}) {
  return <>
    <label className="aiField">{title}
      <textarea value={r[field]} rows={4} maxLength={600}
        onChange={e => send({type:'patch',value:{[field]:e.target.value}})}/>
    </label>
    <button className="primary wide" disabled={r[field].trim().length < 8 || (action === 'archive' && !r.lesson.stance)}
      onClick={() => send({type:action})}>{children}</button>
  </>
}

function RecordSlip({r,index}: {r:CourseRound; index:number}) {
  const clue = stories[r.id].evidence[index]
  return <section className="recordSlip">
    <h3><FileText size={18}/>{clue.title}</h3>
    <div>{clue.record}</div>
    <p>{clue.body}</p>
  </section>
}

export function Investigation({r,send,active,pick,read}: Work & {read:(page:Reading)=>void}) {
  const story = stories[r.id]
  const s = r.lesson
  const i = indexOf(active)
  const next = devices.findIndex((_,j) => !(s.seen & (1 << j)))
  const start = !active && !s.seen
  return <>
    <EventRecap key={active ?? 'start'} open={start}>
      <p>{story.lead}</p>
      <dl>{story.voices.flatMap(voice => [
        <dt key={voice.name}>{voice.name}</dt>, <dd key={voice.line}>{voice.line}</dd>,
      ])}</dl>
      <p>{story.conflict}</p>
      <p><strong>{story.question}</strong></p>
    </EventRecap>
    {i >= 0 && <RecordSlip r={r} index={i}/>}
    {active && character(active) >= 0 && <p className="aiQuote">{story.conflict}</p>}
    {!start && <div className="aiTabs clueTabs">
      {story.evidence.map((clue,j) => <button key={j} aria-pressed={j === i} onClick={() => pick(devices[j])}>
        {!!(s.seen & (1<<j)) && <Check size={14}/>}{clue.name}
      </button>)}
    </div>}
    <div className="aiLinks">
      <button onClick={() => read('source')}><FileText />{story.source.title}</button>
      <button onClick={() => read('principle')}><Scale />知识要点</button>
    </div>
    {s.initial ? <><p className="aiWaiting"><LockKeyhole size={16}/>初判已封存，等待教师发布抉择</p><p>{s.initial}</p></>
      : next !== -1 ? <button className="primary wide" onClick={() => pick(start ? 'witness' : devices[next])}>
        {start ? `听听${story.voices[0].name}` : `核对${story.evidence[next].name}`}<ArrowRight/>
      </button> : <Draft r={r} send={send} field="initialDraft" title="个人初判 · 事实与待核事项" action="initial">
        <LockKeyhole/>封存个人初判
      </Draft>}
  </>
}

export function Decision({r,send,pick,active}: Work) {
  const story = stories[r.id]
  const s = r.lesson
  return <>
    <h2>{story.question}</h2>
    {r.previous && <p className="aiQuote">上轮 · 方案 {r.previous.plan}：{story.outcomes[outcome(r.id,r.previous.plan,r.previous.mask)].status}</p>}
    <div className="aiLinks">{story.voices.map((voice,i) => <button key={voice.name}
      onClick={() => pick(i ? 'partner' : 'witness')}><MessageCircle/>{voice.name}的意见</button>)}</div>
    {active === 'third' && <p className="aiQuote">{s.decision || s.initial}</p>}
    <div className="aiChoices">{plans.map(plan => <button key={plan} data-plan={plan} aria-pressed={s.plan === plan}
      disabled={!!s.decision || r.previous?.plan === plan} onClick={() => pick(plan === 'A' ? 'first' : 'second')}>
      <b>{plan} · {story.plans[plan].label}{s.plan === plan && <Check size={17}/>}</b>
      <span>{story.plans[plan].cost}</span>
    </button>)}</div>
    {s.decision ? <><p className="aiWaiting"><Check size={16}/>方案已提交，等待教师发布践行</p><p>{s.decision}</p></>
      : s.plan && <Draft r={r} send={send} field="decisionDraft" title="小组意见 · 依据与代价" action="decision">
        <Send/>提交小组方案
      </Draft>}
    <details><summary>回看个人初判</summary>{s.initial}</details>
  </>
}

export function Trial({r}: Pick<Props,'r'>) {
  const s = r.lesson
  const story = stories[r.id]
  const result = resultOf(r)
  const [rollback,setRollback] = useState(false)
  if (!result) return null
  const verdict = story.outcomes[result]
  const passed = result === 'good'
  return <section className="aiTrial courseTrial" data-result={result} role="status">
    <h3>{passed ? <ShieldCheck size={18}/> : <CircleAlert size={18}/>}第 {s.attempts} 次验证 · {verdict.status}</h3>
    <p>{verdict.body}</p>
    {s.plan === story.goodPlan && story.actions.map((action,i) =>
      <p key={i}>{s.mask & (1<<i) ? action.check : `待补：${action.miss}`}</p>)}
    {r.id === 1 && !passed && <button className="soft" disabled={rollback} onClick={() => setRollback(true)}>
      <RotateCcw />{rollback ? '副本已还原，独立审计仍保留' : '尝试回滚快照'}
    </button>}
    {r.id === 9 && result !== 'partial' && <dl className="aiLines">
      <dt>R-07 · 违规请求</dt><dd>拦截</dd><dt>小苏 · 普法提问</dt><dd>{passed ? '正常回答' : '误拦'}</dd>
      <dt>预设样本 · 正常误拦率</dt><dd>{passed ? '12%' : '46%'}</dd>
    </dl>}
  </section>
}

export function Lab({r,send,active,pick}: Work) {
  const s = r.lesson
  const story = stories[r.id]
  const alternative = s.plan !== story.goodPlan
  return <>
    <h2>{s.plan} · {s.plan && story.plans[s.plan].label}</h2>
    {s.plan && !s.paused && <PracticeBridge caseId={r.id} person={r.person} plan={s.plan}
      current={s.mask} labels={story.actions.map(action => action.label)} adopt={mask => send({type:'adopt', mask})}/>}
    {r.id === 9 && <PracticeLink/>}
    {alternative && <p className="aiAlert">本轮按已提交方案推演。以下是对照措施，不能替代已作出的决定。</p>}
    <div className="aiSwitches">
      {story.actions.map((action,i) => <button key={i} role="switch" aria-checked={!!(s.mask & (1<<i))}
        aria-label={action.label} className={active === devices[i] ? 'inspected' : ''} onClick={() => pick(devices[i])}>
        <span><b>{action.label}</b>{action.description}</span><i/>
      </button>)}
    </div>
    {!s.tested && s.attempts > 0 && <p className="aiAlert">措施已变更，上次结果失效。</p>}
    <button className="primary wide" disabled={s.tested} onClick={() => send({type:'test',mask:s.mask})}>
      <RefreshCw/>验证当前方案
    </button>
    <Trial r={r}/>
  </>
}

export function Comparison({r}: Pick<Props,'r'>) {
  const story = stories[r.id]
  const result = resultOf(r)
  const prev = r.previous
  if (!result) return null
  return <div className="courseComparison">
    {prev && <section><b>上轮 · 方案 {prev.plan}</b><p>{story.outcomes[outcome(r.id,prev.plan,prev.mask)].body}</p></section>}
    <section data-result={result}><b>本轮 · 方案 {r.lesson.plan} · {story.outcomes[result].status}</b>
      <p>{story.outcomes[result].body}</p></section>
  </div>
}

export function Reflection({r,send,pick,active,archive}: Work & {archive:()=>void}) {
  const s = r.lesson
  const story = stories[r.id]
  const result = resultOf(r)
  const index = indexOf(active)
  return <>
    <h2><History size={20}/> 现场回访</h2>
    <Comparison r={r}/>
    {index >= 0 && <><small>事发时 · {story.times[0]}</small><RecordSlip r={r} index={index}/></>}
    {s.visited && result ? <>
      <p className="aiQuote">{story.voices[0].name}：“{story.outcomes[result].reply}”</p>
      <details><summary>个人初判</summary><p>{s.initial}</p></details>
      <p>{story.prompt}</p>
      {s.reflection ? <><p>{s.reflection}</p>
        <button className="primary wide" onClick={archive}><BookOpenCheck/>查看成长档案</button></> : <>
        <div className="aiTabs">{(['keep','revise'] as const).map(stance => <button key={stance}
          aria-pressed={s.stance === stance} onClick={() => send({type:'stance',stance})}>
          {stance === 'keep' ? '保留' : '修订'}原判断
        </button>)}</div>
        <Draft r={r} send={send} field="reflectionDraft" title="个人反思" action="archive"><FileCheck2/>提交反思并归档</Draft>
      </>}
    </> : <button className="primary wide" onClick={() => pick('witness')}>
      回访{story.voices[0].name}<ArrowRight/>
    </button>}
  </>
}
