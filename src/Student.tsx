import {
  ArrowRight, BookOpen, Check, CheckCircle2, Clock3, FileCheck2, Landmark,
  LockKeyhole, MessageSquareText, NotebookPen, ReceiptText, ScanSearch, Send, UsersRound,
} from 'lucide-react'
import { designs, events, getFinding, getService, outcomeDetails, verification } from './lesson'
import type { Decision, Lesson, Plan } from './lesson'
import type { Safety } from './lesson/journey'
import { options } from './lesson/voices'
import { MaterialsButton } from './Materials'
import { DesignReview, Investigation, InvestigationRecord, RestoreExample } from './Investigation'
import { incidentBrief, modes, plans, planLabel, verdict, type PanelProps, type Round } from './round'

export function Progress({ step }: { step: number }) {
  return (
    <div className="progress" aria-label="课堂进度">
      {events.map(({ phase }, i) => (
        <span key={phase} className={i < step ? 'done' : i === step ? 'current' : ''}
          aria-current={i === step ? 'step' : undefined}>
          <b>{i < step ? <Check size={12} /> : i + 1}</b>{phase}
        </span>
      ))}
    </div>
  )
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
      <p>政务大厅今天 18:00 停止发号。医院急诊区还有家属在等异地就医备案，参保进度查询却出现了跨参保人告警。</p>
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
  if (d.plan === 'query') return d.verified ? '隔离已核验' : '隔离未核验'
  return d.verified ? '应急通道已核准' : '应急通道未核准'
}

function InitialWork({ r, act, patch }: PanelProps) {
  const draft = r.initialDraft
  return (
    <>
      <h3>
        <NotebookPen />个人初判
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
      <b>个人处置倾向</b>
      <div className="options" role="group" aria-label="个人处置倾向">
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
        <LockKeyhole />提交并封存个人初判
      </button>
    </>
  )
}

function TeamWork({ r, patch, act }: PanelProps) {
  const { teamDraft: draft, lesson: s, previous } = r
  const query = draft.plan === 'query'
  const change = (update: Partial<Decision>) => patch({ teamDraft: { ...draft, ...update } })
  if (s.decision) return (
    <>
      <div className="success"><CheckCircle2 />处置方案已提交</div>
      <DecisionRecord d={s.decision} />
    </>
  )
  return (
    <>
      {previous && <div className="note">上轮：{planLabel(previous.plan)}，{previous.verdict}。</div>}
      <h3>
        <UsersRound />应急会商记录
        <RestoreExample act={act} field="teamDraft" />
      </h3>
      <div className="planOptions" role="group" aria-label="团队方案">
        {choices.map((plan) => (
          <button key={plan} aria-pressed={draft.plan === plan} disabled={previous?.plan === plan}
            onClick={() => draft.plan !== plan && change({ plan, verified: false })}>
            <b>{plan === 'query' ? 'A' : 'B'}</b>
            <span><strong>{plans[plan]}</strong>
              {options[plan]}
            </span>
            {draft.plan === plan && <CheckCircle2 />}
          </button>
        ))}
      </div>
      {draft.plan && <div className="note condition">
        <b>核验前提</b>
        <p>{verification[draft.plan].condition}</p>
        <label className="check">
          <input type="checkbox" checked={draft.verified} onChange={(e) => change({ verified: e.target.checked })} />
          {query ? '已完成隔离核验，保留独立受理' : '已取得通道核准，启用应急受理'}
        </label>
        {!draft.verified && <p className="warning">条件未满足，暂停受理发号。</p>}
      </div>}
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
          <summary>不同意见（选填）</summary>
          <textarea rows={2} aria-label="不同意见" value={draft.minority} maxLength={300}
            onChange={(e) => change({ minority: e.target.value })} />
        </details>
        <details><summary>回看溯源结论</summary><p>{getFinding(s)}</p></details>
      </div>
      <button className="primary wide" disabled={!draft.plan || !draft.reason.trim() || !draft.cost.trim()}
        onClick={() => draft.plan && act({ type: 'decision', value: { ...draft, plan: draft.plan } })}>
        <FileCheck2 />提交处置方案
      </button>
    </>
  )
}

function Handling({ r, patch, act }: PanelProps) {
  const s = r.lesson
  const service = getService(s)
  return (
    <>
      <section className="handling">
        <h3><ReceiptText />急诊备案 · M04<small>{modes[service.service]}</small></h3>
        <MaterialsButton lesson={s} initial="policy">医保政策与受理条件</MaterialsButton>
        <p className="readingWarning">本中心今日 18:00 停止发号。受理状态不决定医保待遇。</p>
        {!s.checked ? (
          <button className="soft wide" onClick={() => act({ type: 'check' })}>
            <ScanSearch />核对 M04 受理状态
          </button>
        ) : s.receipt ? (
          <div className="success"><CheckCircle2 />已发号 {s.receipt.id} · {s.receipt.time}</div>
        ) : s.relief ? (
          <div className="note">已登记线下应急复核，保留提交时间，待回告。</div>
        ) : (
          <>
            <p className="warning">尚未发号。{service.intake ? '材料已核实，当前通道可受理。' : '通道未获确认，不得倒签或承诺保留顺序。'}</p>
            <button className="primary wide" onClick={() => act({ type: service.intake ? 'issue' : 'relief' })}>
              <FileCheck2 />{service.intake ? '据实发放受理号' : '登记线下应急复核'}
            </button>
          </>
        )}
      </section>
      {(s.receipt || s.relief) && (
        <>
          <h3>
            <MessageSquareText />市民答复
            {!s.bulletin && <RestoreExample act={act} field="bulletinDraft" />}
          </h3>
          {s.bulletin ? (
            <div className="note"><b>市民答复已提交</b><p>{s.bulletin}</p></div>
          ) : (
            <>
              <textarea aria-label="市民答复" rows={4} value={r.bulletinDraft} maxLength={450}
                placeholder="说明已确认的事实、待核范围、备案状态和后续安排。"
                onChange={(e) => patch({ bulletinDraft: e.target.value })} />
              <button className="primary wide" disabled={!r.bulletinDraft.trim()}
                onClick={() => act({ type: 'bulletin', value: r.bulletinDraft })}>
                <Send />提交市民答复
              </button>
            </>
          )}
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
        <span>上轮 · {planLabel(previous.plan)} · {conditionLabel(previous)}</span>
        <b>{previous.verdict}</b>
      </div>}
      <div className={s.relief ? 'reliefPath' : 'keptPath'}>
        <span>本轮 · {planLabel(s.decision.plan)} · {conditionLabel(s.decision)}</span>
        <b>M04 · {verdict(r)}</b>
        <p>{outcomeDetails[getService(s).outcome].next}</p>
      </div>
    </section>
  )
}

function Review({ r, act, patch, archive }: PanelProps) {
  const s = r.lesson
  return (
    <>
      <Outcome r={r} />
      <details><summary>个人初判 · {s.initial && plans[s.initial.preference]}</summary><InitialRecord s={s} /></details>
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
          <div className="options">
            {(['保留', '修订'] as const).map((stance) => (
              <button key={stance} className={r.stance === stance ? 'selected' : ''} aria-pressed={r.stance === stance}
                onClick={() => patch({ stance })}>{stance}原判断</button>
            ))}
          </div>
          <textarea aria-label="个人反思" rows={4} maxLength={800} value={r.reflection}
            onChange={(e) => patch({ reflection: e.target.value })}
            placeholder="哪条证据改变或支持了初判？今后如何兼顾数据安全、服务连续与自主保障？" />
          <button className="primary wide" disabled={!r.stance || !r.reflection.trim()}
            onClick={() => act({ type: 'revision', value: `${r.stance}原判断：${r.reflection.trim()}` })}>
            <BookOpen />提交反思并归档
          </button>
        </>
      )}
    </>
  )
}

function InitialRecord({ s }: { s: Lesson }) {
  const init = s.initial
  return init ? (
    <div className="record">
      <b>个人初判 · {plans[init.preference]}</b>
      <p>事实：{init.fact}</p>
      <p>待核：{init.unknown}</p>
    </div>
  ) : <p className="subtle">尚未提交个人初判</p>
}

function DecisionRecord({ d }: { d: Decision }) {
  return (
    <div className="record">
      <b>{planLabel(d.plan)} · {conditionLabel(d)}</b>
      <p>前提：{verification[d.plan].condition}</p>
      <p>理由：{d.reason}</p>
      <p>对群众的影响：{d.cost}</p>
      {d.minority && <p>不同意见：{d.minority}</p>}
    </div>
  )
}

export function Compare({ r }: { r: Round }) {
  const s = r.lesson
  return (
    <div className="compare">
      <InitialRecord s={s} />
      {s.scope !== 'none' && <InvestigationRecord s={s} />}
      {s.revealed && <div className="record"><b>教师确认</b><p>{getFinding(s)}</p></div>}
      {s.decision && <DecisionRecord d={s.decision} />}
      {s.step >= 2 && (
        <div className="record">
          <b>双防线验收 · {s.designPassed ? '已通过' : '待完成'}</b>
          {s.designFirst && <p>首次提交：{designs[s.designFirst]}</p>}
          <p>M04：{verdict(r)} {s.receipt && `${s.receipt.id} · ${s.receipt.time}`}</p>
          {s.bulletin && <p>市民答复：{s.bulletin}</p>}
        </div>
      )}
      {r.previous && <div className="record"><b>上轮 · {planLabel(r.previous.plan)}</b><p>{r.previous.verdict}</p></div>}
      {s.revision && <div className="record"><b>个人反思</b><p>{s.revision}</p></div>}
    </div>
  )
}

export function Student(p: PanelProps & { safety: Safety }) {
  const { r } = p
  const s = r.lesson
  return (
    <>
      <Progress step={s.step} />
      {s.paused && <div className="alertLine"><Clock3 size={15} /> 课堂已暂停 · 等待教师继续</div>}
      {s.step === 0 && s.initial ? (
        <details className="sealed"><summary>个人初判已封存 · {plans[s.initial.preference]}</summary><InitialRecord s={s} /></details>
      ) : <Brief r={r} />}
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
    </>
  )
}
