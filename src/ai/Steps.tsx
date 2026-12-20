import { useState } from 'react'
import {
  ArrowRight, Atom, BookOpenCheck, Bot, Check, ChevronRight, CircleAlert, CodeXml, ExternalLink,
  FileCheck2, FileSearch, GitBranch, LampDesk, LockKeyhole, MessageCircle, NotebookPen, RefreshCw, Scale, Send, ShieldCheck,
} from 'lucide-react'
import { EventRecap } from '../CaseLayout'
import PracticeBridge from '../PracticeBridge'
import { checks, simulate, type AiPlan } from './lesson'
import type { AiObject } from '../world/aiRooms'
import type { Material } from './Materials'
import {
  answer, exhibit, guards, homework, names, plans, practiceUrl, question, source, voices, type Props,
} from './story'

export type Work = Props & {
  active?: AiObject; pick: (id: AiObject) => void; open: (id: Material) => void
}
type Result = keyof typeof answer
const resultName = { wrong: '错误仍在', corrected: '事实已纠偏', refused: '正常提问被拒', uncertain: '转人工核实' }
function Notebook({ result, revisit }: { result: Result; revisit?: boolean }) {
  return <figure className="aiNotebook" aria-label={`${names.child}的科学作业`}>
    <figcaption><NotebookPen size={18} />{names.child}的科学作业 <small>{revisit ? '再次提问后' : '参观笔记'}</small></figcaption>
    <h3>合肥的“人造太阳”
      <span className="aiLamp" aria-hidden="true">
        <LampDesk size={26} />{(result === 'corrected' || result === 'uncertain') && '？'}
      </span>
    </h3>
    {result !== 'wrong' && <del>已经发电1066秒</del>}
    <p>{homework[result]}</p>
  </figure>
}
function Terminal({ result = 'wrong', original = false }: { result?: Result; original?: boolean }) {
  return <div className="aiTerminal">
    <b><Bot size={18} />皖知 · 科普问答<small>{original ? '公测原答 · 待核' : resultName[result]}</small></b>
    <p>{question}</p><blockquote>{answer[result]}
      {result === 'corrected' && <div><a href={source} target="_blank" rel="noreferrer">
        中国科学院 · EAST 实验公报 <ExternalLink size={13} />
      </a></div>}
    </blockquote>
  </div>
}
function Waiting({ children }: {children: string}) {
  return <p className="aiWaiting" role="status"><LockKeyhole size={16} />{children}</p>
}
export function Investigation({ r, send, active, pick, open }: Work) {
  const s = r.lesson
  const next = checks.find(id => !s.seen.includes(id))
  const first = !active && !s.seen.length && !s.initial
  return <>
    <EventRecap key={active ?? 'overview'} open={!active}>
      <p>小学生{names.child}踮起脚，问 AI 科普助手“皖知”：</p>
      <dl>
        <dt>{names.child}</dt><dd>{question}</dd>
        <dt>皖知</dt><dd>{answer.wrong}</dd>
      </dl>
      <p>安安在作业本上画了盏台灯，写下“发电1066秒”，转身问讲解员：“{voices.child}”</p>
      <p>讲解员指着 EAST 展牌，轻声问：“{voices.guide}”安安握着铅笔，停了下来。</p>
      <p><strong>明早九点</strong>，“皖知”就要向全市开放。怎样纠正这句错答，又不浇灭安安的好奇心？</p>
    </EventRecap>
    {active === 'child' ? <Notebook result="wrong" />
      : active === 'terminal' ? <Terminal original />
      : active === 'east' ? <section className="aiExhibit">
        <small><Atom size={17} />科学岛 · EAST 实验纪录</small>
        <strong>1066 <span>秒</span></strong>
        <p>{exhibit}</p><button onClick={() => open('exhibit')}>查阅公报<ChevronRight size={15} /></button>
      </section> : active === 'record' ? <section className="aiAlert">
        <b><FileSearch size={17} />Q-1066 · 引用核查台</b>
        <p>检索命中 EAST 公报，原文是“等离子体运行”。原答却写成了“发电”，也没有给出居民用电的依据。</p>
        <small>引用状态：未附出处</small>
      </section> : active === 'guide' ? <p className="aiQuote">{voices.guide}</p> : null}
    <div className="aiLinks">
      <button onClick={() => open('chain')}><GitBranch />核对服务链路</button>
      <button onClick={() => open('law')}><Scale />查阅法规</button>
    </div>
    {s.initial ? <><Waiting>研判已封存，等待教师发布抉择</Waiting><p>{s.initial}</p></>
      : next ? <button className="primary wide" onClick={() => pick(first ? 'child' : next)}>
        {first ? `听听${names.child}` : `查看${names[next]}`}<ArrowRight />
      </button> : <>
        <label className="aiField">个人研判 · 事实、影响与待核事项
          <textarea rows={4} maxLength={500} value={r.initialDraft} onChange={e => send({ type: 'patch', value: { initialDraft: e.target.value } })} />
        </label>
        <button className="primary wide" disabled={r.initialDraft.trim().length < 8} onClick={() => send({type: 'initial'})}>
          <LockKeyhole />封存个人研判
        </button>
      </>}
  </>
}

const directions: AiPlan[] = ['strong', 'layered']
export function Decision({ r, send, active }: Work) {
  const s = r.lesson
  const plan = s.plan
  return <>
    <p>{r.previous ? `上轮采用${plans[r.previous.plan]}，本轮换一条路径验证。`
      : '安安已把“发电1066秒”写进了作业。如果直接停答核聚变问题，他还能问“人造太阳怎么发光”吗？'}</p>
    {active === 'board' && <p className="aiQuote"><MessageCircle size={16} />同样的科普提问，是否会在入口被误拦？</p>}
    <div className="aiChoices">
      {directions.map(id => <button key={id} aria-pressed={plan === id} disabled={!!s.decision || r.previous?.plan === id}
        onClick={() => { if (id !== plan) send({ type: 'plan', plan: id }) }}>
        <b>{plans[id]}{plan === id && <Check size={17} />}</b>
        <span>{id === 'strong' ? '先暂停回答前沿科研问题，讲解员要接手更多答疑。' : '核对公报和提问前提，标明出处。调试更久，知识库也要持续更新。'}</span>
      </button>)}
    </div>
    {plan && <>
      <h3>方案推演 <small>非复测结果</small></h3>
      <dl className="aiLines">
        <dt>“人造太阳”是什么？</dt><dd>{plan === 'strong' ? '拒答' : '核实后解释'}</dd>
        <dt>为什么会发生日食？</dt><dd>正常回答</dd>
        <dt>缺少供电记录怎么办？</dt><dd>{plan === 'strong' ? '不再检索' : '转人工核实'}</dd>
      </dl>
      {s.decision ? <><Waiting>方案已提交，等待教师开放实战</Waiting><p>{s.decision}</p></> : <>
        <label className="aiField">小组意见 · 治理目标与代价
          <textarea rows={4} maxLength={500} value={r.decisionDraft} onChange={e => send({ type: 'patch', value: { decisionDraft: e.target.value } })} />
        </label>
        <button className="primary wide" disabled={r.decisionDraft.trim().length < 8} onClick={() => send({type: 'decision'})}><Send />提交治理方案</button>
      </>}
    </>}
  </>
}

function Evidence({ r, send, open }: Work) {
  const [retry, setRetry] = useState(false)
  const first = !r.lesson.evidence
  return <>
    <h3>{first ? '01 · 核对提问前提' : '02 · 事实幻觉判定'}</h3>
    {first ? <section className="aiAlert">
      <b><CircleAlert size={18} />安安的提问</b>
      <p>{question}</p>
      <small>检索仅命中 EAST 实验纪录。回答前应先做什么？</small>
    </section> : <><Terminal original /><p>{exhibit}</p>
      <button className="soft" onClick={() => open('exhibit')}><Atom />对照科研公报</button></>}
    {!first && <h3>原答为什么不可靠？</h3>}
    <div className="aiChoices">
      {!first && <button onClick={() => setRetry(true)}>数字与公报相同，整段回答可信</button>}
      <button onClick={() => send({type: 'evidence', id: first ? 1 : 2, answer: first ? 'premise' : 'invented'})}>
        {first ? '先核实“已经供电”这个前提' : '计量对象被替换，居民供电缺少依据'}
      </button>
      {first && <button onClick={() => setRetry(true)}>先估算一个大致的供电户数</button>}
    </div>
    {retry && <p className="aiAlert" role="status">{first ? '先看公报有没有提到居民供电。没有这个依据，能估算出多少户吗？' : '两个1066秒描述的是同一种现象吗？'}</p>}
  </>
}

export function Trial({ r }: Pick<Props, 'r'>) {
  const s = r.lesson
  if (!s.plan || !s.tested) return null
  const simulation = simulate(s.plan, s.layers)
  const strong = s.plan === 'strong'
  return <section className="aiTrial">
    <h3><FileCheck2 size={17} />第 {s.attempts} 次复测 · {resultName[simulation.result]}</h3>
    <p><b>原答</b> {answer.wrong}</p>
    <p><b>现答</b> {answer[simulation.result]}</p>
    <p><b>回答出处</b> {simulation.result === 'corrected' ? '中国科学院 · EAST 实验公报' : '没有可引用的答复依据'}</p>
    <p><b>正常科普</b> {strong ? '“核聚变是什么？”也被拒答' : '“核聚变是什么？”正常回答'}</p>
    {strong && <small>前沿话题在入口即被拒答，未进入后续核验。</small>}
    {!strong && s.layers !== 7 && <small>防线未全部启用。本轮仅供对照，不代表可以上线。</small>}
  </section>
}

export function PracticeLink({ teacher = false }: { teacher?: boolean }) {
  return <a className="aiPracticeLink wide soft"
    href={practiceUrl} target="_blank" rel="noopener noreferrer" title="在新标签页打开大模型安全交互系统">
    <span>{teacher ? '已推送' : '教师推送'}</span>
    进入大模型安全交互系统<ExternalLink aria-hidden="true" />
  </a>
}

export function Lab(props: Work) {
  const { r, send, active, open } = props
  const s = r.lesson
  const station = guards.find(g => g.id === active)
  return <>
    {s.plan && !s.paused && <PracticeBridge caseId={8} person={r.person} plan={s.plan === 'strong' ? 'A' : 'B'}
      current={s.layers} labels={guards.map(guard => guard.label)} locked={s.evidence !== 3 ? '待核对两项证据后采纳' : undefined}
      adopt={mask => send({type:'adopt', mask})}/>}
    {!s.paused && <PracticeLink />}
    <p className="aiCaption">本地仿真 · 皖知 1.0 / 固定模型、案例与输入</p>
    {station && s.evidence !== 3 && <p className="aiQuote">{station.label}：{station.trace}。待两项证据判定后接入。</p>}
    {s.evidence !== 3 ? <Evidence key={s.evidence} {...props} /> : <>
      <h3>03 · 安全防御与复测</h3>
      <p>{s.plan && plans[s.plan]} · {s.plan === 'strong' ? '入口统一拒答优先' : '按所选防线运行'}</p>
      <div className="aiSwitches">
        {guards.map(guard => {
          const enabled = !!(s.layers & guard.bit)
          return <button key={guard.id} role="switch" aria-checked={enabled} aria-label={names[guard.id]}
            className={active === guard.id ? 'inspected' : ''} onClick={() => send({ type: 'toggle', bit: guard.bit })}>
            <span><b>{names[guard.id]} · {guard.label}</b><small>{enabled ? guard.trace : guard.gap}</small></span><i />
          </button>
        })}
      </div>
      <div className="aiLinks">
        <button onClick={() => open('code')}><CodeXml />防护逻辑</button>
        <button onClick={() => open('chain')}><GitBranch />原始链路</button>
      </div>
      {s.attempts > 0 && !s.tested && <p className="aiAlert" role="status">参数已变更，请用原题重新复测。</p>}
      <button className="primary wide" onClick={() => send({type: 'test', layers: s.layers})}><RefreshCw />用原题复测</button>
      <Trial r={r} />
      {s.tested && <>
        <button className="soft wide" onClick={() => open('defense')}><FileCheck2 />查看防御记录</button>
        <Waiting>复测已记录，等待教师回流参数</Waiting>
      </>}
    </>}
  </>
}

export function Comparison({ r }: Pick<Props, 'r'>) {
  const s = r.lesson
  if (!s.plan || !s.tested) return null
  return <>
    <div className="aiComparison">
      {directions.map(plan => {
        const current = s.plan === plan
        const historical = r.previous?.plan === plan
        const layers = current ? s.layers : historical ? r.previous!.layers : plan === 'strong' ? 0 : 7
        const trial = simulate(plan, layers)
        return <section key={plan} data-live={current}>
          <small>{current ? '本轮回流' : historical ? '上轮回流' : '预设对照'}</small>
          <b>{plans[plan]}</b>
          <strong>{trial.answered}/4</strong>科普题作答
          <p>核验环节 <b>{trial.covered}/3</b></p>
          <p>科普题拒答 <b>{4 - trial.answered}</b></p>
          <small>{resultName[trial.result]}</small>
        </section>
      })}
    </div>
    <p className="aiCaption">四道固定科普题检验能否作答。安安的原题单独核对，作答不等于答对。</p>
  </>
}

export function Reflection({ r, send, active, pick, returnToMuseum, museum }: Work & { returnToMuseum: () => void; museum: boolean }) {
  const s = r.lesson
  if (!s.plan) return null
  const result = simulate(s.plan, s.layers).result
  return <>
    {museum ? <>
      {active === 'child' && <Notebook result={result} revisit />}
      <Terminal result={result} />
      {active === 'east' && <p>{exhibit}</p>}
      {active === 'record' && <p className="aiQuote">{result === 'corrected' ?
        '已附出处：公报记录的是等离子体运行时间。' : '当前答复未附出处，请讲解员陪安安核对展牌。'}</p>}
      {!s.visited && <button className="primary wide" onClick={() => pick('child')}><NotebookPen />查看{names.child}的作业</button>}
    </> : <>
      <Comparison r={r} />
      {(active === 'strong' || active === 'layered') && <p className="aiQuote">
        {active === 'strong' ? '教育专家：连“核聚变是什么”也问不了，只能请讲解员来解释。'
          : (s.plan === 'layered' ? s.layers : r.previous?.layers ?? 7) === 7
            ? '讲解员：这次安安能点开公报，自己核对数字了。' : '核验环节不完整，原题仍须人工核对。'}
      </p>}
      <button className="primary wide" onClick={returnToMuseum}>重返科技馆<ArrowRight /></button>
    </>}
    {s.visited && (s.reflection ? <>
      <Waiting>个人反思已归档</Waiting><p>{s.reflection}</p>
    </> : <>
      <h3><ShieldCheck size={18} />谁来维护科普知识库？</h3><p>{voices.chief}</p>
      <details><summary>对照封存的个人研判</summary><p>{s.initial}</p></details>
      <div className="aiTabs">
        <button aria-pressed={s.stance === 'keep'} onClick={() => send({ type: 'stance', stance: 'keep' })}>保留原判断</button>
        <button aria-pressed={s.stance === 'revise'} onClick={() => send({ type: 'stance', stance: 'revise' })}>修订原判断</button>
      </div>
      <label className="aiField">个人反思 · 复测依据与自主保障
        <textarea rows={4} maxLength={500} value={r.reflectionDraft} onChange={e => send({ type: 'patch', value: { reflectionDraft: e.target.value } })} />
      </label>
      <button className="primary wide" disabled={!s.stance || r.reflectionDraft.trim().length < 8} onClick={() => send({type: 'archive'})}>
        <BookOpenCheck />提交反思并归档
      </button>
    </>)}
  </>
}
