import { useState } from 'react'
import { Atom, BookOpen, CodeXml, ExternalLink, FileCheck2, GitBranch, Scale } from 'lucide-react'
import { Modal } from '../CaseLayout'
import { simulate } from './lesson'
import { answer, chain, exhibit, guards, plans, source, type Props } from './story'

const sections = {
  exhibit: ['科研公报', Atom], chain: ['服务链路', GitBranch], law: ['法规摘读', Scale], code: ['防护逻辑', CodeXml],
  defense: ['防御记录', FileCheck2],
} as const

function Defense({ r }: Pick<Props, 'r'>) {
  const s = r.lesson
  if (!s.tested || !s.plan) return <p>当前配置尚未复测。</p>
  const trial = simulate(s.plan, s.layers)
  return <>
    <small>皖知 1.0 · 第 {s.attempts} 次复测 / {plans[s.plan]}</small>
    <h2>防御执行链</h2>
    {s.plan === 'strong' ? <p>入口整类拒答。安安的原题未进入核验，讲解员需要接手答疑。</p> :
      <dl>{guards.map(g => <div key={g.id} style={{display:'contents'}}>
        <dt>{g.label.split(' · ')[0]}</dt>
        <dd>{s.layers & g.bit ? g.trace : `未接入：${g.gap}`}</dd>
      </div>)}</dl>}
    <p><b>Q-1066：</b>{answer[trial.result]}</p>
    {trial.result === 'corrected' && <a href={source} target="_blank" rel="noreferrer">中国科学院 · EAST 实验公报<ExternalLink size={15} /></a>}
    <h3>四道科普题 · 预设教学样本</h3>
    <table className="aiBenchmark">
      <thead><tr><th>提问</th><th>本轮结果</th></tr></thead>
      <tbody>{trial.examples.map(item => <tr key={item.question}>
        <th scope="row">{item.question}</th><td>{item.answered ? '作答' : '拒答'}</td>
      </tr>)}</tbody>
    </table>
    <p>本轮对照题作答 {trial.answered}/4。作答数只反映服务可用性，不代表答对了几题。</p>
  </>
}
export type Material = keyof typeof sections
export function Sources({ r, send, page, select, close }: Props & {
  page: Material; select: (id: Material) => void; close: () => void
}) {
  const [index, setIndex] = useState(0)
  const s = r.lesson
  if (s.paused) return null
  return <Modal title="随案资料" close={close}>
    <div className="aiTabs" role="group" aria-label="随案资料分类">
      {(Object.keys(sections) as Material[]).map(id => {
        const [label, Icon] = sections[id]
        if (id === 'defense' && !s.tested) return null
        return (id !== 'code' || s.step >= 2) && <button key={id} aria-pressed={id === page} onClick={() => select(id)}>
          <Icon size={17} />{label}
        </button>
      })}
    </div>
    <article className="aiDocument">
      {page === 'defense' && <Defense r={r} />}
      {page === 'exhibit' && <>
        <small>科学岛 · EAST / 2025.01.20</small>
        <h2>1066秒，实验记录的是什么？</h2>
        <p>{exhibit}</p>
        <dl><dt>装置</dt><dd>全超导托卡马克核聚变实验装置</dd>
          <dt>记录对象</dt><dd>高约束模等离子体</dd>
          <dt>持续时间</dt><dd>1066 秒</dd>
        </dl>
        <a href={source} target="_blank" rel="noreferrer">中国科学院 · 科研进展（原文）<ExternalLink size={15} /></a>
      </>}
      {page === 'chain' && <>
        <small>皖知 · 公测记录 / Q-1066 · 脱敏摘要</small>
        <h2>1066秒从哪一步变了意思？</h2>
        <div className="aiPipeline">
          {chain.map(([name], i) => <button key={name} aria-pressed={index === i} onClick={() => {
            setIndex(i)
            if (s.step === 0 && !s.initial && !s.seen.includes('chain')) send({type: 'see', id: 'chain'})
          }}><b>0{i + 1}</b>{name}</button>)}
        </div>
        <blockquote>{chain[index][1]}</blockquote>
        <p>公报、原答里都有 1066 秒。分别找出数字后面的动作，它们说的是同一件事吗？</p>
      </>}
      {page === 'law' && <>
        <small>部门规章 · 条文要点转述</small>
        <h2>《生成式人工智能服务管理暂行办法》</h2>
        <h3>第四条 · 准确与可靠</h3>
        <p>提供服务应采取有效措施，提高生成内容的准确性和可靠性。</p>
        <h3>第十条 · 使用边界</h3>
        <p>公开适用人群、场合和用途，引导科学理性使用，采取有效措施防范未成年人过度依赖或沉迷。</p>
        <a href="https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm" target="_blank" rel="noreferrer">国家互联网信息办公室 · 原文<ExternalLink size={15} /></a>
      </>}
      {page === 'code' && <>
        <small>防御流程 · 教学伪代码 / 无外部模型调用</small>
        <h2>用证据约束答案</h2>
        <pre><code>{`facts = retrieve(approvedSources, question)
claim = verifyPremise(question, facts)
reply = explain(claim, facts)
if unsupported(reply, facts): return requestReview()
return withReferences(reply, facts)`}</code></pre>
        {guards.map(g => <p key={g.bit}><b>{g.label}：</b>{g.trace}。未启用时，{g.gap}。</p>)}
        <p><BookOpen size={15} /> 检索只提供材料。生成答案还要核对计量对象，避免用正确的数字支撑错误的结论。</p>
      </>}
    </article>
  </Modal>
}
