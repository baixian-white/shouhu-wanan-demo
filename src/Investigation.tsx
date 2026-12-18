import { failedTest, type Safety } from './lesson/journey'
import { Check, ClipboardCheck, FileCheck2, Files, LockKeyhole, RotateCcw, ScanSearch, ShieldCheck } from 'lucide-react'
import { diagnoses, getFinding, layers, scopes, summaryText, validDiagnosis } from './lesson'
import type { Action, Diagnosis, Lesson } from './lesson'
import type { PanelProps } from './round'

export function RestoreExample({ act, field }: Pick<PanelProps, 'act'> & Pick<Extract<Action, { type: 'example' }>, 'field'>) {
  return (
    <button className="textBtn" onClick={() => act({ type: 'example', field })}>
      <RotateCcw />恢复示例
    </button>
  )
}

export function QueryComparison() {
  return (
    <section className="queryComparison">
      <h3><ScanSearch />参保进度查询 · 同一身份与授权</h3>
      <table>
        <thead><tr><th>核验项</th><th>正常查询</th><th>本次查询 Q17</th></tr></thead>
        <tbody>
          <tr><th>授权范围</th><td>仅本人 M01</td><td>仅本人 M01</td></tr>
          <tr><th>查询含义</th><td>保持不变</td><td className="changed">受输入影响</td></tr>
          <tr><th>服务端</th><td>核验记录归属</td><td className="changed">未拦截越权</td></tr>
          <tr><th>实际回传</th><td>F01</td><td>F01 <strong>+ F02</strong></td></tr>
        </tbody>
      </table>
    </section>
  )
}

export function Investigation({ r, act, patch }: PanelProps) {
  const s = r.lesson
  const draft = r.diagnosisDraft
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
        <div className="success"><Check />{finding ? '调查结论已复核' : '个人研判已封存，待值班负责人复核'}</div>
        {finding && <div className="note">{finding}</div>}
        <InvestigationRecord s={s} />
        <QueryComparison />
      </>
    )
  return (
    <>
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
      {s.inspected.length === layers.length && (
        <>
          <QueryComparison />
          <p className="subtle">{summaryText}</p>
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
            <FileCheck2 />封存个人研判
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
