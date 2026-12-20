import { useState } from 'react'
import {
  ArrowRight, BadgeCheck, BookOpenCheck, Check, CircleCheck, ClipboardList, Clock3, FileSpreadsheet,
  FileText, History, Megaphone, MessageSquareQuote, MonitorPlay, Pause, Play, Presentation,
  RefreshCcw, RotateCcw, Scale, ShieldCheck, UsersRound, X,
} from 'lucide-react'
import { editionName, gate, modes, planLabel, verdict, type PanelProps, type Round } from './round'
import { events, getFinding, getService, layers, summaryText, verification } from './lesson'
import { assessment, assessmentNotice, levelRule, scoreCSV, scoreRound } from './lesson/scoring'
import { Brief, Compare, conditionLabel } from './Student'
import { EditionBadge, PhaseProgress } from './CaseLayout'
import { QueryComparison } from './Investigation'
import { MaterialsButton } from './Materials'
import { currentRoom } from './lesson/journey'
import { byRoom } from './lesson/materials'
import './teacher.css'

type Scores = ReturnType<typeof scoreRound>
const signed = (v: number) => v > 0 ? `+${v}` : `${v}`

export function Timeline({ r, phases }: PanelProps) {
  const s = r.lesson
  return (
    <section>
      <h3><History />事件记录</h3>
      <div className="timeline">
        {events.slice(0, s.step + 1).map((e, i) => (
          <details key={i} open={i === s.step}>
            <summary><time>{e.time}</time>{phases[i]} · {e.title}</summary>
            <b>{e.source}</b>
            <p>{e.body}</p>
            <p className="subtle">{e.note}</p>
            {i === 0 && layers.map((layer, index) => s.inspected.includes(index) && (
              <p key={layer.title}><b>{layer.title}：</b>{layer.observed}</p>
            ))}
            {i === 0 && s.inspected.length === layers.length && <p><b>核查摘要：</b>{summaryText}</p>}
            {i === 0 && s.revealed && <div className="note">{getFinding(s)}</div>}
            {i === 1 && s.decision && <p>{planLabel(s.decision.plan, s.decision.verified)} · {conditionLabel(s.decision)}</p>}
            {i === 2 && s.webReview && <p>校园活动报名复核：{s.webReview === 'assigned' ? '待完成' : '已完成'}。
              医保复测报告：{s.designPassed ? s.replies?.report?.last : s.webReview === 'released' ? '待验收。' : '待发放。'}</p>}
            {i === 2 && s.bulletin && <p>市民答复：{s.bulletin}</p>}
            {i === 3 && <p>陈建国的备案 · {verdict(r)}</p>}
          </details>
        ))}
      </div>
    </section>
  )
}

export function Exports({ r }: { r: Round }) {
  return <ExportButtons name={r.person} archived={!!r.lesson.revision}
    content={csv => csv ? scoreCSV(r) : assessment(r)} />
}

export function ExportButtons({ name, archived, content }: {
  name: string; archived: boolean; content: (csv: boolean) => string | null
}) {
  function download(format: 'csv' | 'txt') {
    const csv = format === 'csv'
    const data = content(csv)
    if (!data) return
    const anchor = document.createElement('a')
    const text = data.startsWith('\uFEFF') ? data : `\uFEFF${data}`
    const url = URL.createObjectURL(new Blob([text], { type: `text/${csv ? 'csv' : 'plain'};charset=utf-8` }))
    anchor.href = url
    anchor.download = `守护皖安-${editionName}-${name}-${csv ? '量化成绩单' : '成长评估报告'}.${format}`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  return (
    <div className="exports">
      <button className="primary" disabled={!archived} onClick={() => download('csv')}>
        <FileSpreadsheet />导出 CSV 成绩单
      </button>
      <button className="soft" disabled={!archived} onClick={() => download('txt')}>
        <FileText />导出 TXT 报告
      </button>
    </div>
  )
}

function ScoreTable({ scores, ongoing = false }: { scores: Scores; ongoing?: boolean }) {
  return (
    <table className="scoreTable" aria-label="四维四级评分明细">
      <thead><tr><th>维度</th><th>层级</th><th>得分</th><th>行为证据 · 自动提取</th></tr></thead>
      <tbody>
        {scores.dimensions.map(({ name, level, score, evidence }) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td><span className="level" data-level={level}>{ongoing && !evidence.length ? '待评' : level}</span></td>
            <td><strong>{score}</strong></td>
            <td>{evidence.length ? evidence.map((item) => <span key={item}>{item}</span>) : '暂无得分证据'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Radar({ dimensions }: Scores) {
  const axes = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  const point = (i: number, score: number) => [180 + axes[i][0] * score, 145 + axes[i][1] * score]
  const points = dimensions.map((d, i) => point(i, d.score))
  return (
    <svg className="radar" viewBox="0 0 360 296" role="img"
      aria-label={`四维成长雷达图：${dimensions.map(d => `${d.name} ${d.score} 分`).join('，')}`}>
      {[100, 75, 50, 25].map((n) => (
        <polygon key={n} points={axes.map((_, i) => point(i, n)).join(' ')}
          stroke="#bed6d1" fill={n % 50 ? '#f7fbfa' : '#eef7f4'} />
      ))}
      <path d="M80 145H280M180 45V245" stroke="#aaccc4" strokeDasharray="3 4" />
      <polygon points={points.join(' ')} stroke="var(--green)" fill="#14a8853d" strokeWidth={2.5} />
      {dimensions.map(({ name, score }, i) => {
        const [x, y] = point(i, i % 2 ? 138 : 127)
        return (
          <g key={name} textAnchor="middle" fontSize="14" fontWeight="600">
            <circle cx={points[i][0]} cy={points[i][1]} r="4.5" stroke="white" fill="var(--green)" />
            <text x={x} y={y - 4} fill="var(--ink)">{name}</text>
            <text x={x} y={y + 13} fill="var(--green)">{score}</text>
          </g>
        )
      })}
    </svg>
  )
}

function TeacherReview({ r, patch, act }: PanelProps) {
  return (
    <section className="deskReview" aria-label="智能量化初评与复核">
      <ReviewForm r={r} scores={scoreRound(r)} archived={!!r.lesson.revision} patch={patch} act={act} />
      <Exports r={r} />
    </section>
  )
}

export function ReviewForm({ r, scores, archived, patch, act }: {
  r: Pick<Round, 'person' | 'adjustment' | 'feedbackDraft' | 'reviewed' | 'feedback'>
  scores: Scores
  archived: boolean
  patch: (draft: { feedbackDraft: string }) => void
  act: (review: { type: 'review'; adjustment: number; feedback: string }) => void
}) {
  const [adjustment, setAdjustment] = useState(r.adjustment)
  const feedback = r.feedbackDraft.trim()
  const final = Math.min(100, Math.max(0, scores.total + adjustment))
  return (
    <>
      <h2><Scale />智能量化初评与复核<small>守护者 {r.person}</small></h2>
      <div className="scoreBand">
        <div>
          <span>综合初评</span>
          <b data-testid="auto-score">{scores.total}</b><small>/ 100</small>
        </div>
        <div className="miniBars">
          {scores.dimensions.map(d => (
            <div key={d.name}>
              <span>{d.name}</span><strong>{d.score}</strong>
              <progress max={100} value={d.score} aria-label={d.name} />
            </div>
          ))}
        </div>
      </div>
      <ScoreTable scores={scores} ongoing={!archived} />
      <p className="subtle scoringRule">四维等权取整 · {levelRule}</p>
      <div className="reviewForm">
        <h2><BadgeCheck />教师复核
          <small aria-live="polite">{r.reviewed ? `已复核 · ${scores.final} 分` : archived ? '待复核' : '等待个人反思归档'}</small>
        </h2>
        <div className="adjust">
          <label htmlFor="adjustment">总分调整</label>
          <input id="adjustment" type="range" min={-5} max={5} step={1} disabled={!archived}
            value={adjustment} onChange={(e) => setAdjustment(Number(e.target.value))} />
          <output htmlFor="adjustment">{signed(adjustment)} 分</output>
          <span>复核后 <strong>{archived ? final : '待定'}</strong></span>
        </div>
        <textarea rows={2} aria-label="复核评语" maxLength={600}
          placeholder="复核评语（选填）" value={r.feedbackDraft}
          onChange={(e) => patch({ feedbackDraft: e.target.value })} />
        <div className="deskSend">
          <span className="subtle">{assessmentNotice}</span>
          <button className="primary"
            disabled={!archived || (r.reviewed && r.adjustment === adjustment && r.feedback === feedback)}
            onClick={() => act({ type: 'review', adjustment, feedback })}>
            <Check />{r.reviewed ? '更新复核' : '确认复核'}
          </button>
        </div>
      </div>
    </>
  )
}

export function TeacherAction({ r, act, advance, replay, phases }: PanelProps) {
  const s = r.lesson
  const next = events[s.step + 1]
  return s.step === 0 && !s.revealed ? (
    <button className="primary wide" disabled={s.paused || !s.diagnosis} onClick={() => act({ type: 'reveal' })}>
      <Megaphone />确认并发布调查结论
    </button>
  ) : s.step === 2 && (s.webReview === 'assigned' || s.webReview === 'returned') ? (
    <button className="primary wide" disabled={s.paused || s.webReview !== 'returned'} onClick={() => act({ type: 'releaseReport' })}>
      <FileText />恢复现场 · 发放验收报告
    </button>
  ) : next ? (
    <button className="primary wide" disabled={!!gate(r)} onClick={advance}>
      <Megaphone />发布 {next.time} · {phases[s.step + 1]}
    </button>
  ) : (
    <button className="primary wide" disabled={s.paused} onClick={replay}>
      <RefreshCcw />重演另一方案
    </button>
  )
}

export function Teacher(p: PanelProps & { present?: () => void }) {
  const { r, act, project, reset } = p
  const s = r.lesson
  const blocker = gate(r)
  return (
    <>
      <header className="deskHeader">
        <img src="./wan.svg" alt="" />
        <div><strong>守护皖安</strong><h1>教师控制台</h1></div>
        <EditionBadge />
        {p.present && <button className="soft presentBtn" onClick={p.present} title="同屏演示" aria-label="同屏演示">
          <MonitorPlay /><span>同屏演示</span>
        </button>}
        <button className="soft" onClick={project}><Presentation />匿名投屏</button>
      </header>
      <div className="deskBody">
        <section className="deskControls" aria-label="课堂控制">
          <div className="metaLine"><h2>第三阶 · 案7 · 数字为民</h2>
            <button className="textBtn" onClick={() => { location.hash = 'stage' }}>皖安城<ArrowRight size={15} /></button>
          </div>
          <div className="clockRow">
            <time>{events[s.step].time}</time>
            <span>{s.paused ? '已暂停' : p.phases[s.step]}</span>
            <button className="soft" onClick={() => act({ type: 'pause' })}>
              {s.paused ? <Play /> : <Pause />}{s.paused ? '继续' : '暂停'}
            </button>
            <button className="soft restartCase" onClick={reset}><RotateCcw />重新开始</button>
          </div>
          <PhaseProgress step={s.step} labels={p.phases} />
          <TeacherAction {...p} />
          <p className="deskStatus" aria-live="polite">{s.revision ? '本轮已归档' : blocker || '本阶段已就绪'}</p>
          <Brief r={r} />
          <MaterialsButton key={s.step} lesson={s} initial={byRoom[currentRoom(s)]}>随案资料</MaterialsButton>
          {s.step === 3 && (
            <div className="deskPaths">
              {r.previous && <p>上轮 · {planLabel(r.previous.plan, r.previous.verified)}<b>{r.previous.verdict}</b></p>}
              {s.decision && <p>本轮 · {planLabel(s.decision.plan, s.decision.verified)}<b>{verdict(r)}</b></p>}
            </div>
          )}
          {s.step === 3 ? (
            <>
              <h2><ClipboardList />个人反思<small>{r.person}</small></h2>
              <p className="reflection">{s.revision || '等待提交反思'}</p>
              <details><summary>查看完整课堂记录</summary><Compare r={r} /></details>
            </>
          ) : (
            <>
              <h2><ClipboardList />课堂记录<small>{r.person}</small></h2>
              <Compare r={r} />
            </>
          )}
        </section>
        <TeacherReview key={`${r.accepted}-${!!r.previous}-${s.step}`} {...p} />
      </div>
    </>
  )
}

export function ScoreProfile({ r, scores }: { r: Pick<Round, 'reviewed' | 'adjustment'>; scores: Scores }) {
  return (
    <div className="profileGrid">
      <section className="profileScore">
        <h3><BadgeCheck />综合量化得分<small>{r.reviewed ? '教师已复核' : '待教师复核'}</small></h3>
        <div className="total">
          <strong data-testid="final-score">{scores.final}</strong><span>/ 100</span><b>{scores.level}</b>
        </div>
        <p className="subtle">平台初评 {scores.total} 分{r.reviewed && ` · 教师调整 ${signed(r.adjustment)} 分`}</p>
        <Radar {...scores} />
      </section>
      <section>
        <h3><Scale />四维四级评分明细<small>四维等权取整</small></h3>
        <ScoreTable scores={scores} />
        <p className="subtle scoringRule">{levelRule}</p>
      </section>
    </div>
  )
}

export function Archive({ r, student, phases }: PanelProps) {
  const s = r.lesson
  if (!s.revision) return (
    <section className="archivePending aiRecord">
      <div className="metaLine"><b>医保线上办理 · {r.person}</b><span>{r.accepted ? '进行中' : '待接收'}</span></div>
      <PhaseProgress step={s.step} labels={phases} />
      <Compare r={r} />
      <button className="primary wide" onClick={student}>进入医保案<ArrowRight /></button>
      <Exports r={r} />
      <p className="fine">{assessmentNotice}</p>
    </section>
  )
  return (
    <article className="archiveBody aiRecord">
      <div className="metaLine"><b>医保告警：最后的三十分钟 · {r.person}</b><Exports r={r} /></div>
      <ScoreProfile r={r} scores={scoreRound(r)} />
      <div className="archiveNotes">
        <section>
          <h3><BookOpenCheck />过程记录<small>已归档 · 18:00</small></h3>
          {r.previous && <p>上轮：{planLabel(r.previous.plan, r.previous.verified)}，{r.previous.verdict}。</p>}
          {s.decision && <p>本轮：{planLabel(s.decision.plan, s.decision.verified)}，陈建国 {verdict(r)}。</p>}
          <details><summary>展开四步记录</summary><Compare r={r} /></details>
          <MaterialsButton lesson={s} initial="review">回看随案资料</MaterialsButton>
        </section>
        <section>
          <h3><MessageSquareQuote />教师复核评语</h3>
          <p>{r.reviewed ? r.feedback || '已确认评分，未附评语。' : '尚未复核'}</p>
        </section>
      </div>
      <p className="fine">{assessmentNotice}</p>
    </article>
  )
}

export function Projection({ r, exit, phases }: PanelProps & { exit: () => void }) {
  const s = r.lesson
  const d = s.decision
  const finding = getFinding(s)
  // Only group-facing submissions belong on the projector. Keep personal records and drafts off screen.
  const anonymous = (text: string) => text.replaceAll(r.person, '本组')
    .replace(/\bWA-\d+\b|\d{7,}|[\w.+-]+@[\w.-]+/gi, '〔已隐去〕')
  return (
    <main className="projection">
      <header>
        <img src="./wan.svg" alt="" /><strong>守护皖安</strong>
        <EditionBadge />
        <span>案7 · 数字为民</span>
        <MaterialsButton key={s.step} lesson={s} initial={byRoom[currentRoom(s)]}>随案资料</MaterialsButton>
        <button className="soft" onClick={exit}><X />退出投屏</button>
      </header>
      <article>
        <div className="metaLine">
          <span><MonitorPlay size={21} />匿名课堂投屏 · 教学模拟数据</span>
          <b>{s.paused ? '课堂已暂停' : `${events[s.step].time} / 18:00`}</b>
        </div>
        <PhaseProgress step={s.step} labels={phases} />
        {d ? (
          <>
            <section className="projectLead">
              <h1>小组质询 · 医保线上办理</h1>
              <p>{planLabel(d.plan, d.verified)}<b>{conditionLabel(d)}</b></p>
            </section>
            <div className="projectGrid">
              <section>
                <h2><UsersRound />方案与代价</h2>
                <p>{anonymous(d.reason)}</p>
                <p>{anonymous(d.cost)}</p>
                <small>核验前提</small><p>{verification[d.plan].condition}</p>
              </section>
              <section>
                <h2><ShieldCheck />技术验收</h2>
                {s.webReview && <p>校园 Web 练习 · {s.webReview === 'assigned' ? '待完成' : '已完成'}</p>}
                <p>{s.designPassed ? '双防线验收通过，待上线审批' : '尚未通过，不得上线'}</p>
                {(['parameters', 'authorization'] as const).map((key, i) => (
                  <div className="defense" key={key}>
                    {s.designPassed || s.designLast === key ? <CircleCheck /> : <Clock3 />}
                    {i === 0 ? '参数化查询' : '服务端权限隔离'}
                  </div>
                ))}
              </section>
              <section>
                <h2><MessageSquareQuote />市民答复</h2>
                <p>{s.step >= 2 ? `陈建国 · ${verdict(r)}` : modes[getService(s).service]}</p>
                <p>{s.bulletin ? anonymous(s.bulletin) : '等待提交答复'}</p>
              </section>
            </div>
            <div className="challenge"><Scale />{s.bulletin
              ? s.receipt?'如果家属要据此筹钱，受理簿能证明什么？还有什么得等医保审核？'
                :'如果陈建国听不清电话，怎样让他听懂进度，又能自己决定谁来代听？'
              : d.verified?'如果核验条件不再成立，如何保障急诊市民的办理权益？'
                :'没有有效受理号，哪些承诺仍能兑现？'}</div>
          </>
        ) : (
          <>
            <Brief r={r} />
            {s.step === 0 && s.inspected.length === layers.length && <QueryComparison />}
            {finding && <div className="note">{finding}</div>}
            <div className="projectGrid">
              <section>个人初判<b>{s.initial ? '已封存' : '待提交'}</b></section>
              <section>脱敏核查<b>{s.inspected.length} / {layers.length} 份材料</b></section>
              <section>事件定性<b>{finding ? '教师已确认' : s.diagnosis ? '待教师确认' : '待研判'}</b></section>
            </div>
          </>
        )}
      </article>
    </main>
  )
}
