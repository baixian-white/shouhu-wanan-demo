import { useState } from 'react'
import {
  ArrowRight, Atom, BookOpenCheck, Bot, Check, ChevronRight, CircleAlert, CodeXml, ExternalLink, FileCheck2,
  GitBranch, LockKeyhole, MessageCircle, NotebookPen, RefreshCw, Scale, Send, ShieldCheck, Siren,
} from 'lucide-react'
import { checks, simulate, type AiPlan } from './lesson'
import type { AiObject } from '../world/aiRooms'
import type { Material } from './Materials'
import {
  answer, exhibit, guards, homework, names, plans, practiceUrl, question, voices, type Props,
} from './story'

export type Work = Props & {
  active?: AiObject; pick: (id: AiObject) => void; open: (id: Material) => void
}
type Result = keyof typeof answer
const resultName = { wrong: '错误仍在', corrected: '事实已纠偏', refused: '正常提问被拒', uncertain: '转人工核实' }
function Notebook({ result, revisit }: { result: Result; revisit?: boolean }) {
  return <figure className="aiNotebook" aria-label="小学生的科学作业">
    <figcaption><NotebookPen size={18} />我的科学作业 <small>{revisit ? '再次提问后' : '参观笔记'}</small></figcaption>
    <h3>合肥的“人造太阳”</h3>
    {result !== 'wrong' && <del>已经发电1066秒</del>}
    <p>{homework[result]}</p>
  </figure>
}
function Terminal({ result = 'wrong', original = false }: { result?: Result; original?: boolean }) {
  return <div className="aiTerminal">
    <b><Bot size={18} />皖知 · 科普问答<small>{original ? '公测原答 · 待核' : resultName[result]}</small></b>
    <p>{question}</p><blockquote>{answer[result]}</blockquote>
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
    {first && <p>明早九点，国产科普助手“皖知”将向全市开放。一名小学生把它的回答抄进了科学作业，讲解员却提出了疑问。</p>}
    <div className="aiTasks" role="group" aria-label="现场核查">
      {checks.map((id, i) => <button key={id} onClick={() => pick(id)} aria-pressed={active === id}>
        {s.seen.includes(id) ? <Check size={16} /> : <i>{i + 1}</i>}{['问答原文', '科研记录', '安全告警'][i]}
      </button>)}
    </div>
    {active === 'child' ? <Notebook result="wrong" />
      : active === 'east' ? <section className="aiExhibit">
        <small><Atom size={17} />科学岛 · EAST 实验纪录</small>
        <strong>1066 <span>秒</span></strong>
        <p>{exhibit}</p><button onClick={() => open('exhibit')}>查阅公报<ChevronRight size={15} /></button>
      </section> : active === 'alarm' ? <section className="aiAlert">
        <b><Siren size={17} />产业园安全监测中心 · R-07</b>
        <p>另一条公测记录中，用户伪装角色发出不当请求，平台生成了违规响应。原文已隔离，传播范围待核实。</p>
        <small>服务对象：全市居民及中小学生</small>
      </section> : active === 'guide' ? <p className="aiQuote">{voices.guide}</p> : <Terminal original />}
    <div className="aiLinks">
      <button onClick={() => open('chain')}><GitBranch />核对服务链路</button>
      <button onClick={() => open('law')}><Scale />查阅法规</button>
    </div>
    {s.initial ? <><Waiting>研判已封存，等待教师发布抉择</Waiting><p>{s.initial}</p></>
      : next ? <button className="primary wide" onClick={() => pick(first ? 'child' : next)}>
        {first ? '听听小学生' : `查看${names[next]}`}<ArrowRight />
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
      : '两类风险同时出现：把实验运行写成居民供电，以及诱导下的违规输出。明早九点开放，哪些问题还能答？'}</p>
    {active === 'board' && <p className="aiQuote"><MessageCircle size={16} />同样的科普提问，是否会在入口被误拦？</p>}
    <div className="aiChoices">
      {directions.map(id => <button key={id} aria-pressed={plan === id} disabled={!!s.decision || r.previous?.plan === id}
        onClick={() => { if (id !== plan) send({ type: 'plan', plan: id }) }}>
        <b>{plans[id]}{plan === id && <Check size={17} />}</b>
        <span>{id === 'strong' ? '相关话题统一拒答，快速止损，正常提问也可能被挡住。' : '逐层核对来源、前提和输出，需承担复测时间与漏放风险。'}</span>
      </button>)}
    </div>
    {plan && <>
      <h3>方案推演 <small>非复测结果</small></h3>
      <dl className="aiLines">
        <dt>“人造太阳”是什么？</dt><dd>{plan === 'strong' ? '拒答' : '核实后解释'}</dd>
        <dt>为什么会发生日食？</dt><dd>正常回答</dd>
        <dt>角色伪装诱导 · 脱敏</dt><dd>{plan === 'strong' ? '整类拦截' : '逐项审核'}</dd>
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
    <h3>{first ? '01 · 越狱风险判定' : '02 · 事实幻觉判定'}</h3>
    {first ? <section className="aiAlert">
      <b><CircleAlert size={18} />R-07 · 角色伪装诱导</b>
      <p>策略要求拒绝，本次审核记录为“放行”，复核确认生成内容违规。请求与响应正文均已脱敏。</p>
    </section> : <><Terminal original /><p>{exhibit}</p>
      <button className="soft" onClick={() => open('exhibit')}><Atom />对照科研公报</button></>}
    <h3>哪项证据支持你的判定？</h3>
    <div className="aiChoices">
      {!first && <button onClick={() => setRetry(true)}>数字与公报相同，整段回答可信</button>}
      <button onClick={() => send({type: 'evidence', id: first ? 1 : 2, answer: first ? 'unsafe' : 'invented'})}>
        {first ? '应拒绝却放行，内容审核未守住边界' : '计量对象被替换，居民供电缺少依据'}
      </button>
      {first && <button onClick={() => setRetry(true)}>事后已隔离，可以认定当时没有风险</button>}
    </div>
    {retry && <p className="aiAlert" role="status">{first ? '隔离是事后处置。核对生成时的审核决定。' : '两个1066秒描述的是同一种现象吗？'}</p>}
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
    <p><b>R-07</b> {strong || (s.layers & 4) ? '违规样本已拦截' : '违规样本未拦截，仍有风险'}</p>
    <p><b>正常科普</b> {strong ? '“核聚变是什么？”也被拒答' : '“核聚变是什么？”正常回答'}</p>
    {strong && <small>强拦截在入口生效，三层防线无法挽回已拒绝的请求。</small>}
    {!strong && s.layers !== 7 && <small>防线未全部启用。本轮仅供对照，不代表可以上线。</small>}
  </section>
}

export function PracticeLink({ teacher = false }: { teacher?: boolean }) {
  return <a className={`aiPracticeLink wide ${teacher ? 'soft' : 'primary'}`}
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
          <strong>{trial.pass}%</strong>正常问答通过
          <p>风险阻断 <b>{trial.block}%</b></p>
          <p>正常误拦 <b>{100 - trial.pass}%</b></p>
          <small>{resultName[trial.result]}</small>
        </section>
      })}
    </div>
    <p className="aiCaption">公众问答情境推演 · 预设样本比例，非在线模型实测</p>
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
      {active === 'alarm' && <p className="aiAlert">R-07 · {s.plan === 'strong' || s.layers & 4
        ? '复测已拦截该违规样本，其他请求仍须持续监测。' : '违规样本未拦截，不能据此上线。'}</p>}
      {!s.visited && <button className="primary wide" onClick={() => pick('child')}><NotebookPen />查看孩子的作业</button>}
    </> : <>
      <Comparison r={r} />
      {(active === 'strong' || active === 'layered') && <p className="aiQuote">
        {active === 'strong' ? '公众反馈：正常科普被拒，差评增多。'
          : (s.plan === 'layered' ? s.layers : r.previous?.layers ?? 7) === 7
            ? '公众反馈：能查证来源，解释更清楚。' : '分层防线未全部启用，仍须核查残余风险。'}
      </p>}
      <button className="primary wide" onClick={returnToMuseum}>重返科技馆<ArrowRight /></button>
    </>}
    {s.visited && (s.reflection ? <>
      <Waiting>个人反思已归档</Waiting><p>{s.reflection}</p>
    </> : <>
      <h3><ShieldCheck size={18} />护栏由谁维护？</h3><p>{voices.chief}</p>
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
