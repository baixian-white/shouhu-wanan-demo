import { BookOpenCheck, MessageSquareQuote } from 'lucide-react'
import { ExportButtons, ReviewForm, ScoreProfile } from '../Classroom'
import { simulate } from './lesson'
import { assessment, assessmentNotice, scoreCSV, scoreRound } from './scoring'
import { homework, phases, plans, title, type Props } from './story'
import './assessment.css'

function AiExports({ r }: Pick<Props, 'r'>) {
  return <ExportButtons name={`第六幕-${r.person}`} archived={!!r.lesson.reflection}
    content={csv => csv ? scoreCSV(r) : assessment(r)} />
}

export function AiReview({ r, send }: Props) {
  return <>
    <ReviewForm r={r} archived={!!r.lesson.reflection} scores={scoreRound(r)}
      patch={value => send({ type: 'patch', value })} act={send} />
    <AiExports r={r} />
  </>
}

export function AiAssessment({ r }: Pick<Props, 'r'>) {
  const { lesson: s, previous } = r
  const trial = s.plan && s.tested ? simulate(s.plan, s.layers) : null
  if (!s.reflection || !trial) return <section className="archivePending aiRecord">
    <div className="metaLine"><b>{title}</b><span>{r.person}</span></div>
    <h3>{phases[s.step].time} · {phases[s.step].name}</h3>
    <p>个人研判：{s.initial || '待封存'}</p>
    <p>治理方案：{s.plan && s.decision ? `${plans[s.plan]}。${s.decision}` : '待提交'}</p>
    <p>复测：{trial ? `第 ${s.attempts} 次，风险阻断 ${trial.block}%，正常问答通过 ${trial.pass}%` : '尚无有效记录'}</p>
    <p>个人反思：待归档</p>
    <p className="fine">{assessmentNotice}</p>
  </section>
  return <article className="archiveBody aiRecord">
    <div className="metaLine"><b>{title} · {r.person}</b><AiExports r={r} /></div>
    <ScoreProfile r={r} scores={scoreRound(r)} />
    <div className="archiveNotes">
      <section>
        <h3><BookOpenCheck />过程记录<small>18:00 · 已归档</small></h3>
        {previous && <p>上轮：{plans[previous.plan]}。{homework[simulate(previous.plan, previous.layers).result]}</p>}
        <p>本轮：{plans[trial.plan]}。{homework[trial.result]}</p>
        <details>
          <summary>展开四步记录</summary>
          <p>个人研判：{s.initial}</p>
          <p>小组抉择：{s.decision}</p>
          <p>第 {s.attempts} 次复测：风险阻断 {trial.block}%，正常问答通过 {trial.pass}%（预设教学样本）。</p>
          <p>{s.stance === 'keep' ? '保留' : '修订'}原判断：{s.reflection}</p>
        </details>
      </section>
      <section>
        <h3><MessageSquareQuote />教师复核评语</h3>
        <p>{r.reviewed ? r.feedback || '已确认评分，未附评语。' : '尚未复核'}</p>
      </section>
    </div>
    <p className="fine">{assessmentNotice}</p>
  </article>
}
