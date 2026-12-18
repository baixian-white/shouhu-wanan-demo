import { useEffect, useState } from 'react'
import {
  ArrowLeft, Clock3, Megaphone, MonitorPlay, PanelTop, Pause, Play, Presentation, RefreshCw, RotateCcw, X,
} from 'lucide-react'
import { EditionBadge, Modal, PhaseProgress } from '../CaseLayout'
import { AiReview } from './Assessment'
import { aiGate, checks } from './lesson'
import { Comparison, PracticeLink, Trial } from './Steps'
import { chapter, guards, phases, plans, title, type Props } from './story'

export function Progress({ step }: { step:number }) {
  return <PhaseProgress labels={phases.map(phase => phase.name)} step={step} />
}

function Projection({ r, exit }: Pick<Props, 'r'> & { exit: () => void }) {
  const s = r.lesson
  return <main className="aiProjection">
    <header><img src="./wan.svg" alt="" /><b>匿名课堂投屏 · 案8</b><EditionBadge />
      <button className="soft" aria-label="退出投屏" title="退出投屏" onClick={exit}><X /><span>退出投屏</span></button>
    </header>
    <section>
      <small>小组质询 · {phases[s.step].time} / {phases[s.step].name}</small>
      <h1>{title}</h1>
      <div className="aiDebate">
        <article>
          <h2>{s.decision && s.plan ? plans[s.plan] : '小组方案尚未提交'}</h2>
          <p>{s.decision ? s.decision.replace(/WA-\d{2}/gi, '守护者') : '如何在保障未成年人安全的同时，保留正常科普问答？'}</p>
          {s.tested && guards.map(g => <p key={g.id} className="aiPublicGuard">
            {g.label}<b>{s.plan === 'strong' ? '未进入核验' : s.layers & g.bit ? '已启用' : '未启用'}</b>
          </p>)}
        </article>
        {s.tested ? <Trial r={r} /> : <article><h2>技术验证</h2><p>尚无当前配置的复测结果。</p></article>}
      </div>
      <h2 className="aiChallenge">如果皖知不再答错，却连“核聚变是什么”都不回答，科技馆该通过验收吗？</h2>
      <small>教学模拟数据 · 固定样本仿真</small>
    </section>
  </main>
}

export function Teacher({ r, send, studentUrl, epoch }: Props & { studentUrl: string; epoch: string }) {
  const s = r.lesson
  const [stage, setStage] = useState(location.hash === '#ai-stage')
  const [projection, setProjection] = useState(location.hash === '#ai-projection')
  const [confirm, ask] = useState<'replay' | 'reset'>()
  const phase = phases[s.step]
  const next = phases[s.step + 1]
  const blocker = aiGate(r)
  useEffect(() => {
    if (!stage) return
    const back = (e: MessageEvent) => {
      if (e.origin === new URL(studentUrl).origin && e.source === document.querySelector<HTMLIFrameElement>('.stageFrame')?.contentWindow &&
          e.data === 'wanan:city') location.hash = 'stage'
    }
    window.addEventListener('message', back)
    return () => window.removeEventListener('message', back)
  }, [stage, studentUrl])
  useEffect(() => {
    function route() {
      setStage(location.hash === '#ai-stage')
      setProjection(location.hash === '#ai-projection')
    }
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  useEffect(() => { ask(undefined) }, [epoch])
  function project(on: boolean) {
    setProjection(on)
    history.replaceState(null, '', on ? '#ai-projection' : stage ? '#ai-stage' : '#ai')
  }
  const advance = next ? <button className="primary wide" disabled={s.paused || !!blocker}
    title={s.step === 1 ? '发布实战并推送大模型安全交互系统' : undefined} onClick={() => send({type: 'next'})}>
    <Megaphone />{s.step === 2 ? '回流参数' : '发布'} {next.time} · {next.name}
  </button> : <button className="primary wide" disabled={s.paused} onClick={() => ask('replay')}><RefreshCw />重演另一方案</button>
  const pause = <button className="soft" aria-label={s.paused ? '继续' : '暂停'} title={s.paused ? '继续' : '暂停'} onClick={() => send({type: 'pause'})}>
    {s.paused ? <Play /> : <Pause />}{!stage && (s.paused ? '继续' : '暂停')}
  </button>
  const projectBtn = <button className="soft" aria-label="匿名投屏" title="匿名投屏" onClick={() => project(true)}>
    <Presentation />{!stage && '匿名投屏'}
  </button>
  const reset = <button className={stage ? 'soft' : 'soft wide warning'} aria-label="重开本轮" title="重开本轮"
    onClick={() => ask('reset')}><RotateCcw />{!stage && '重开本轮'}</button>
  return <>
    <main className="teacherPage aiTeacher" hidden={projection} inert={projection}>
      {stage ? <>
        <div className="director">
          <button className="soft" aria-label="返回教师控制台" title="返回教师控制台" onClick={() => {location.hash = 'ai'}}>
            <PanelTop /><span>教师控制台</span>
          </button>
          <strong>{title}</strong><small>{blocker || (s.reflection ? '个人反思已归档' : '本阶段已就绪')}</small>
          {projectBtn}{reset}{pause}{advance}
        </div>
        <iframe className="stageFrame" title="案8学生现场" src={`${studentUrl}#ai`} allow="fullscreen" inert={!!confirm} />
      </> : <>
        <header className="deskHeader">
          <img src="./wan.svg" alt="" />
          <div><strong>守护皖安</strong><h1>教师控制台</h1></div><EditionBadge />
          <button className="soft presentBtn" onClick={() => {location.hash = 'stage'}} aria-label="同屏演示" title="同屏演示">
            <MonitorPlay /><span>同屏演示</span>
          </button>{projectBtn}
        </header>
        <div className="deskBody">
          <section className="deskControls">
            <div className="metaLine"><h2>{chapter} · 皖安科技馆</h2>
              <button className="textBtn" onClick={() => { location.hash = 'stage' }}><ArrowLeft size={15} />皖安城</button>
            </div>
            <div className="clockRow"><time>{phase.time}</time><span>{phase.name}</span>{pause}</div>
            <Progress step={s.step} />{advance}
            <p className="deskStatus" role="status">{s.paused ? '已暂停' : s.reflection ? '个人反思已归档' : blocker || '本阶段已就绪'}</p>
            {s.step === 2 && <PracticeLink teacher />}
            <div className="aiLog">
              <h2>{title}</h2>
              <p><Clock3 size={15} />{phase.place} · {phase.task}</p>
              <h3>个人研判 · {r.person}</h3>
              <p>{s.initial || `现场核查 ${checks.filter(k => s.seen.includes(k)).length} / ${checks.length}，等待独立提交。`}</p>
              {s.decision && s.plan && <><h3>{plans[s.plan]}</h3><p>{s.decision}</p></>}
              {s.step >= 2 && <><h3>复测记录 · {s.attempts} 次</h3>
                <p>{s.plan === 'strong' ? '入口拒答，未进入核验' : guards.filter(g => s.layers & g.bit).map(g => g.label).join('、') || '未启用分层核验'}</p>
                {s.tested ? <Trial r={r} /> : <p>尚无当前配置的有效复测。</p>}
              </>}
              {s.step === 3 && <><Comparison r={r} /><h3>个人反思</h3><p>{s.reflection || '等待学生回访与归档'}</p></>}
            </div>
            {reset}
          </section>
          <section className="deskReview"><AiReview key={epoch} r={r} send={send} /></section>
        </div>
      </>}
      {confirm && <Modal title={confirm === 'reset' ? '重开案8？' : '重演另一方案？'} close={() => ask(undefined)}>
        <p>{confirm === 'reset' ? '仅清空案8的演示记录与评价，回到17:30的科技馆。'
          : '保留现场证据、个人研判和本轮配置结果，回到17:40改选另一方案。本轮反思及复核会被替换。'}</p>
        <div className="aiLinks">
          <button className="soft" onClick={() => ask(undefined)}>取消</button>
          <button className="primary" onClick={() => { send({type:confirm}); ask(undefined) }}>
            {confirm === 'reset' ? '确认重开' : '确认重演'}
          </button>
        </div>
      </Modal>}
    </main>
    {projection && <Projection r={r} exit={() => project(false)} />}
  </>
}
