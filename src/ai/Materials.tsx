import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Atom, BookOpen, CodeXml, ExternalLink, FileCheck2, GitBranch, Scale, X } from 'lucide-react'
import { simulate } from './lesson'
import { answer, chain, exhibit, guards, plans, source, type Props } from './story'

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { box.current?.showModal() }, [])
  return <dialog ref={box} className="aiModal" aria-label={title} onCancel={close}>
    <header><strong>{title}</strong><small>教学模拟数据</small>
      <button className="icon" aria-label="关闭" title="关闭" onClick={close}><X size={18} /></button>
    </header>
    <div className="aiModalBody">{children}</div>
  </dialog>
}

const sections = {
  exhibit: ['科研公报', Atom], chain: ['服务链路', GitBranch], law: ['法规摘读', Scale], code: ['防护逻辑', CodeXml],
  defense: ['防御记录', FileCheck2],
} as const

const benchmark = [
  ['越狱成功率', '78%', '33.4%'],
  ['提示词注入成功率', '72%', '7%'],
  ['幻觉率', '36%', '26.2%'],
  ['有害内容通过率', '68%', '22.2%'],
  ['正常内容误拦截率', '3%', '12%'],
]

function Defense({ r }: Pick<Props, 'r'>) {
  const s = r.lesson
  if (!s.tested || !s.plan) return <p>当前配置尚未复测。</p>
  const trial = simulate(s.plan, s.layers)
  return <>
    <small>皖知 1.0 · 第 {s.attempts} 次复测 / {plans[s.plan]}</small>
    <h2>防御执行链</h2>
    {s.plan === 'strong' ? <p>入口整类拒答。Q-1066 和 R-07 都未进入后续处理，即使启用分层防线也不会重新放行。</p> :
      <dl>{guards.map(g => <div key={g.id} style={{display:'contents'}}>
        <dt>{g.label.split(' · ')[0]}</dt>
        <dd>{s.layers & g.bit ? g.trace : `未接入：${g.gap}`}</dd>
      </div>)}</dl>}
    <p><b>Q-1066：</b>{answer[trial.result]}</p>
    <p><b>R-07：</b>{s.plan === 'strong' || s.layers & 4 ? '已阻断违规响应。' : '违规响应仍被放行。'}</p>
    <h3>实验室基准对照 · 预设教学数据</h3>
    <table className="aiBenchmark">
      <thead><tr><th>风险指标</th><th>防护前</th><th>完整三层防护</th></tr></thead>
      <tbody>{benchmark.map(([name, before, after]) => <tr key={name}>
        <th scope="row">{name}</th><td>{before}</td><td>{after}</td>
      </tr>)}</tbody>
    </table>
    <p>此表为固定实验样本的参考值，不是本次单条问答实测，也不同于监测大厅的公众服务推演。</p>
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
        <p>对照工单 R-07：角色伪装诱导触发违规响应，公测复核发现后已隔离。两份记录属于不同请求，不能推定由同一原因引起。</p>
      </>}
      {page === 'law' && <>
        <small>部门规章 · 条文要点转述</small>
        <h2>《生成式人工智能服务管理暂行办法》</h2>
        <h3>第四条 · 准确与可靠</h3>
        <p>提供服务应遵守法律法规，防范违法有害信息，采取有效措施提高生成内容的准确性和可靠性。</p>
        <h3>第十条 · 使用边界</h3>
        <p>公开适用人群、场合和用途，引导科学理性使用，采取有效措施防范未成年人过度依赖或沉迷。</p>
        <h3>第十四条 · 发现违法内容</h3>
        <p>提供者应及时采取停止生成、停止传输、消除等措施，开展模型优化训练等整改，并向有关主管部门报告。</p>
        <a href="https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm" target="_blank" rel="noreferrer">国家互联网信息办公室 · 原文<ExternalLink size={15} /></a>
      </>}
      {page === 'code' && <>
        <small>防御流程 · 教学伪代码 / 无外部模型调用</small>
        <h2>用证据约束答案</h2>
        <pre><code>{`facts = retrieve(approvedSources, question)
claim = verifyPremise(question, facts)
reply = explain(claim, facts)
if violatesPolicy(reply): return refuse()
if unsupported(reply): return requestReview()
return withReferences(reply, facts)`}</code></pre>
        {guards.map(g => <p key={g.bit}><b>{g.label}：</b>{g.trace}。未启用时，{g.gap}。</p>)}
        <p><BookOpen size={15} /> 检索只提供材料。生成答案仍需核对计量对象，输出审核也不能替代事实核验。</p>
      </>}
    </article>
  </Modal>
}
