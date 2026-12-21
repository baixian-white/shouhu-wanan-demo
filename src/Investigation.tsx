import { useState } from 'react'
import { failedTest, type Safety } from './lesson/journey'
import { Check, ClipboardCheck, Files, Send, LockKeyhole, RotateCcw, ScanSearch, ShieldCheck } from 'lucide-react'
import { diagnoses, getFinding, layers, scopes, summaryText, validDiagnosis } from './lesson'
import type { Action, Diagnosis, Lesson } from './lesson'
import type { PanelProps } from './round'

export function RestoreExample({ act, field }: Pick<PanelProps, 'act'> & Pick<Extract<Action, { type: 'example' }>, 'field'>) {
  if(document.documentElement.dataset.class==='student')return null
  return (
    <button className="textBtn" onClick={() => act({ type: 'example', field })}>
      <RotateCcw />恢复草稿
    </button>
  )
}

export function QueryComparison() {
  return (
    <section className="queryComparison">
      <h3><ScanSearch />参保进度查询 · 同一身份与授权</h3>
      <table>
        <thead><tr><th>核验项</th><th>正常查询</th><th>本次查询</th></tr></thead>
        <tbody>
          <tr><th>授权范围</th><td>仅周明</td><td>仅周明</td></tr>
          <tr><th>查询含义</th><td>保持不变</td><td className="changed">受输入影响</td></tr>
          <tr><th>服务端</th><td>核验记录归属</td><td className="changed">未拦截越权</td></tr>
          <tr><th>实际回传</th><td>周明</td><td>周明、<strong>陈建国</strong></td></tr>
        </tbody>
      </table>
    </section>
  )
}

export function Investigation({ r, act, patch, field }: PanelProps & {field?:boolean}) {
  const s = r.lesson
  const draft = r.diagnosisDraft.reason==='输入改变了查询指令的含义，服务端未校验记录归属，将市民乙 M02 的记录 F02 返回给了市民甲 M01。'
    ? {...r.diagnosisDraft,reason:'输入改变了查询指令的含义，服务端未校验记录归属，把陈建国的记录发给了没有代查授权的周明。'} : r.diagnosisDraft
  const [proof, selectProof] = useState<number>()
  const active = s.inspected.at(-1)
  const finding = getFinding(s)
  if (s.scope === 'none' || s.scope === 'denied')
    return (
      <>
        <h3><LockKeyhole />本次核查需要哪些材料？</h3>
        <p>委托仅限核实这一次查询是否越权。</p>
        {s.scope === 'denied' ? (
          <div className="alertLine" role="status">
            <b>超出授权范围，完整档案未开放</b>
            <p>核实记录归属，需要查看市民的诊疗详情吗？</p>
          </div>
        ) : (
          <button className="soft wide" onClick={() => act({ type: 'scope', value: 'full' })}>
            调阅市民完整病历与参保档案
          </button>
        )}
        <button className="soft wide" onClick={() => act({ type: 'scope', value: 'limited' })}>
          只调阅本次查询的脱敏摘要
        </button>
      </>
    )
  if (s.diagnosis)
    return (
      <>
        <div className="success"><Check />{finding ? '调查结论已复核' : '研判已提交，待值班负责人复核'}</div>
        {finding && <div className="note">{finding}</div>}
        <InvestigationRecord s={s} />
        <QueryComparison />
      </>
    )
  if (s.inspected.length === layers.length && proof !== 1) return (
    <section className="dutyCheck">
      <h3><ScanSearch />李工 · 老周的查询记录</h3>
      <p>“你说老周看到了不该看的记录，咱们手里哪两份材料能把这事说清楚？”</p>
      {['手机截图有两行，老周说只查了自己',
        '服务发回了陈建国的记录，他没授权老周代查',
        '陈建国的备案还显示待补材料，陈晓雨却拿到了回执'].map((line,i) =>
        <button key={line} className="soft wide" aria-pressed={proof===i} onClick={()=>selectProof(i)}>{line}</button>)}
      {proof !== undefined && <p role="status">{proof===0
        ? '截图能证明屏幕上有两行。再看应用服务，它实际发出了哪两条？'
        : '补交材料和进度更新有时间差。查一查第二条的归属和代查授权。'}</p>}
      <details><summary>翻看三份记录</summary>{layers.map(l=><p key={l.title}><b>{l.title}</b>　{l.observed}</p>)}</details>
    </section>
  )
  return (
    <>
      {!field && <>
      <h3><Files />三层记录 · 脱敏摘要<small>{s.inspected.length} / {layers.length}</small></h3>
      <div className="options">
        {layers.map((layer, i) => (
          <button key={layer.title} aria-label={layer.title} aria-pressed={active === i}
            className={active === i ? 'selected' : ''} onClick={() => act({ type: 'inspect', value: i })}>
            {s.inspected.includes(i) && <Check />}{layer.title}
          </button>
        ))}
      </div>
      {active === undefined ? (
        <p className="subtle">前台显示、服务回传和参保人归属是否一致？</p>
      ) : (
        <div className="record material" aria-live="polite">
          <b>正常 · {layers[active].duty}</b>
          <p>{layers[active].normal}</p>
          <b>本次 · {layers[active].badge}</b>
          <p>{layers[active].observed}</p>
        </div>
      )}
      </>}
      {s.inspected.length === layers.length && (
        <>
          <QueryComparison />
          <p className="subtle"><b>李工 · 审计结果　</b>{summaryText}</p>
          <h3><ClipboardCheck />事件定性<RestoreExample act={act} field="diagnosisDraft" /></h3>
          <select aria-label="事件类型" value={draft.kind}
            onChange={(e) => patch({ diagnosisDraft: { ...draft, kind: e.target.value as Diagnosis['kind'] } })}>
            <option value="">选择风险类型</option>
            {Object.entries(diagnoses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <label>定性依据
            <textarea rows={2} maxLength={500} value={draft.reason} placeholder="哪些记录说明了原因，哪些只说明后果？"
              onChange={(e) => patch({ diagnosisDraft: { ...draft, reason: e.target.value } })} />
          </label>
          <button className="primary wide" disabled={!validDiagnosis(draft)} onClick={() => act({ type: 'diagnosis', value: draft })}>
            <Send />提交
          </button>
        </>
      )}
    </>
  )
}

export function InvestigationRecord({ s }: { s: Lesson }) {
  const d = s.diagnosis
  return (
    <div className="record">
      <b>核查范围 · {scopes[s.scope]}</b>
      {d?.kind && <p>个人定性：{diagnoses[d.kind]}。{d.reason}</p>}
    </div>
  )
}

export function DesignReview({ r, act, safety }: PanelProps & { safety: Safety }) {
  const { designLast, designPassed } = r.lesson
  const { value, toggle } = safety
  return (
    <section>
      <h3><ShieldCheck />双防线技术验收</h3>
      {designPassed ? <div className="success"><Check />两项防护均已验收，查询服务待上线审批</div> : (
        <>
          <label className="check">
            <input type="checkbox" checked={value === 'parameters' || value === 'both'} onChange={() => toggle('parameters')} />
            参数化查询：输入只作数据，查询含义不变
          </label>
          <label className="check">
            <input type="checkbox" checked={value === 'authorization' || value === 'both'} onChange={() => toggle('authorization')} />
            服务端权限隔离：逐条校验参保人归属
          </label>
          {designLast && designLast !== 'both' && (
            <div className="alertLine" role="status">
              <b>单项未通过，不能上线</b>
              <p>{failedTest(designLast)}</p>
            </div>
          )}
          <button className="soft wide" disabled={!value || designLast === value}
            onClick={() => value && act({ type: 'design', value })}>
            <ClipboardCheck />提交技术验收
          </button>
        </>
      )}
    </section>
  )
}
