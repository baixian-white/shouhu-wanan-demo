import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpenCheck, Clock3, Megaphone, MonitorPlay, PanelTop, Pause, Play, Presentation, RefreshCw, RotateCcw, X } from 'lucide-react'
import { BoardTop, CaseHeader, EditionBadge, Modal, Paused, PhaseProgress } from '../CaseLayout'
import { ExportButtons, ReviewForm, ScoreProfile } from '../Classroom'
import { tiers, tierOf } from '../alerts'
import { PracticeLink } from '../ai/Steps'
import { assessmentNotice } from '../lesson/scoring'
import { useStream } from '../useClassroom'
import type { CourseObject } from '../world/courseRooms'
import { stories, type CourseId } from './stories'
import { blocker, phases, type CourseAction, type CourseRound } from './rules'
import { report, scoreRound } from './scoring'
import { Scene, indexOf } from './Scene'
import { Comparison, Decision, Investigation, Lab, Materials, Reflection, Trial, type Props, type Reading } from './Steps'
import './course.css'

const chapter = (id:CourseId) => `${tiers[tierOf(id)]} · 案${id}`

function Exports({r}: Pick<Props,'r'>) {
  return <ExportButtons name={`案${r.id}-${r.person}`} archived={!!r.lesson.reflection} content={csv => report(r,csv)}/>
}

export function CourseArchive({r}: Pick<Props,'r'>) {
  const s = r.lesson
  const story = stories[r.id]
  return <article className={`${s.reflection ? 'archiveBody' : 'archivePending'} aiRecord`}>
    <div className="metaLine"><b>案 {r.id} · {story.short} · {r.person}</b><Exports r={r}/></div>
    {s.reflection ? <ScoreProfile r={r} scores={scoreRound(r)}/> : <PhaseProgress step={s.step} labels={phases}/>}
    <div className="archiveNotes">
      <section>
        <h3>过程记录 <small>{s.reflection ? '已归档' : phases[s.step]}</small></h3>
        <Comparison r={r}/>
        <details open={!s.reflection}><summary>四步记录</summary>
          <p>个人初判：{s.initial || '尚未封存'}</p>
          <p>小组抉择：{s.decision || '尚未提交'}</p>
          <p>现场验证：{s.attempts} 次{s.tested && `，${s.plan !== story.goodPlan ? '仅作对照：' : ''}${story.actions.filter((_,i) => s.mask & (1<<i)).map(a=>a.label).join('、') || '未启用措施'}`}</p>
          <p>个人反思：{s.reflection || '尚未归档'}</p>
        </details>
      </section>
      <section><h3>教师复核评语</h3><p>{r.reviewed ? r.feedback || '已确认评分，未附评语。' : '尚未复核'}</p></section>
    </div>
    <p className="fine">{assessmentNotice}</p>
  </article>
}

function back() {
  if (window.top === window || !document.referrer) location.hash = 'city'
  else window.parent.postMessage('wanan:city', new URL(document.referrer).origin)
}

function Student({r, send}: Props) {
  const s = r.lesson
  const story = stories[r.id]
  const [collapsed,setCollapsed] = useState(false)
  const [active,setActive] = useState<CourseObject>()
  const [material,read] = useState<Reading>()
  const [archive,show] = useState(false)
  const board = useRef<HTMLElement>(null)
  const archived = useRef(!!s.reflection)
  useEffect(() => {
    setActive(undefined)
    setCollapsed(false)
    read(undefined)
  }, [s.step])
  useEffect(() => {
    if (s.reflection && !archived.current) show(true)
    archived.current = !!s.reflection
  }, [s.reflection])
  useEffect(() => {
    board.current?.scrollTo(0,0)
  }, [s.step,active,!!s.initial,!!s.decision])
  useEffect(() => {
    if (s.step === 2 && s.tested) board.current?.querySelector('.courseTrial')?.scrollIntoView({block:'nearest'})
  }, [s.step,s.tested])
  function pick(key:CourseObject) {
    if (s.paused) return
    setActive(key)
    setCollapsed(false)
    const index = indexOf(key)
    if (index >= 0) {
      const bit = 1 << index
      if (!s.step && !s.initial && !(s.seen & bit)) send({type:'see',bit})
      if (s.step === 1 && index < 2 && !s.decision) {
        const plan = index === 0 ? 'A' : 'B'
        if (plan !== s.plan && plan !== r.previous?.plan) send({type:'plan',plan})
      }
      if (s.step === 2) send({type:'toggle',bit})
    }
    if (s.step === 3 && key === 'witness' && !s.visited) send({type:'visit'})
  }
  const work = {r,send,active,pick}
  return <main className="aiStudent">
    <CaseHeader chapter={chapter(r.id)} title={story.short} person={r.person} paused={s.paused}
      locked={!!s.initial} change={person => send({type:'patch',value:{person}})} archive={() => show(true)} back={back}>
      <PhaseProgress step={s.step} labels={phases}/>
    </CaseHeader>
    <div className={`aiPlay${collapsed ? ' aiFull' : ''}`} inert={s.paused}>
      <Scene r={r} active={active} pick={pick} collapsed={collapsed} toggle={() => setCollapsed(!collapsed)}
        reset={() => setActive(undefined)} />
      <aside className="aiBoard courseBoard" ref={board} hidden={collapsed} aria-label="行动工作台">
        <BoardTop phase={phases[s.step]} time={story.times[s.step]} read={() => read('source')}/>
        {s.step === 0 && <Investigation {...work} read={read}/>}
        {s.step === 1 && <Decision {...work}/>}
        {s.step === 2 && <Lab {...work}/>}
        {s.step === 3 && <Reflection {...work} archive={() => show(true)}/>}
        <div className="aiFoot">{story.role} · {story.term} · 示例草稿可编辑</div>
      </aside>
    </div>
    {material && !s.paused && <Materials r={r} page={material} close={() => read(undefined)}/>}
    {archive && !s.paused && <Modal title="成长档案" close={() => show(false)}><CourseArchive r={r}/></Modal>}
    {s.paused && <Paused/>}
  </main>
}

function Projection({r,exit}: Pick<Props,'r'> & {exit:()=>void}) {
  const story = stories[r.id]
  const s = r.lesson
  return <main className="aiProjection">
    <header><img src="./wan.svg" alt=""/><b>匿名课堂投屏 · 案{r.id}</b><EditionBadge/>
      <button className="soft" title="退出投屏" aria-label="退出投屏" onClick={exit}><X/><span>退出投屏</span></button>
    </header>
    <section>
      <small>小组质询 · {story.times[s.step]} / {phases[s.step]}</small>
      <h1>{story.short}</h1>
      <div className="aiDebate">
        <article><h2>{s.decision && s.plan ? `${s.plan} · ${story.plans[s.plan].label}` : '小组方案尚未提交'}</h2>
          <p>{s.decision ? s.decision.replace(/WA-\d\d/gi,'同学') : story.question}</p>
          {s.tested && story.actions.map((a,i) => <p key={a.label} className="aiPublicGuard">
            {a.label}<b>{s.plan !== story.goodPlan ? '仅作对照' : s.mask & (1 << i) ? '已选择' : '未选择'}</b>
          </p>)}
        </article>
        {s.tested ? <Trial r={r}/> : <article><h2>现场验证</h2><p>暂无当前配置的验证结果。</p></article>}
      </div>
      <h2 className="aiChallenge">{story.prompt}</h2><small>教学模拟数据 · 预设情境推演</small>
    </section>
  </main>
}

function Teacher({r,send,studentUrl,epoch}: Props & {studentUrl:string;epoch:string}) {
  const story = stories[r.id]
  const s = r.lesson
  const [stage,setStage] = useState(location.hash.endsWith('-stage'))
  const [projected,project] = useState(location.hash.endsWith('-projection'))
  const [confirm,ask] = useState<'reset'|'replay'>()
  const route = `case-${r.id}`
  useEffect(() => {
    const change = () => { setStage(location.hash.endsWith('-stage')); project(location.hash.endsWith('-projection')) }
    const leave = (e:MessageEvent) => {
      if (e.data === 'wanan:city' && e.origin === new URL(studentUrl).origin &&
          e.source === document.querySelector<HTMLIFrameElement>('.stageFrame')?.contentWindow) location.hash = 'stage'
    }
    window.addEventListener('message',leave)
    window.addEventListener('hashchange',change)
    return () => {window.removeEventListener('message',leave); window.removeEventListener('hashchange',change)}
  }, [studentUrl])
  const toggleProjection = (on:boolean) => {
    project(on)
    history.replaceState(null,'',`#${route}${on ? '-projection' : stage ? '-stage' : ''}`)
  }
  const reason = blocker(r)
  const pause = <button className="soft" title={s.paused ? '继续' : '暂停'} aria-label={s.paused ? '继续' : '暂停'}
    onClick={() => send({type:'pause'})}>{s.paused ? <Play/> : <Pause/>}{!stage && (s.paused ? '继续' : '暂停')}</button>
  const reset = <button className={stage ? 'soft' : 'soft wide warning'} aria-label="重开本轮" title="重开本轮"
    onClick={() => ask('reset')}><RotateCcw/>{!stage && '重开本轮'}</button>
  const projection = <button className="soft" aria-label="匿名投屏" title="匿名投屏" onClick={() => toggleProjection(true)}>
    <Presentation/>{!stage && '匿名投屏'}
  </button>
  const next = s.step < 3 ? <button className="primary wide" disabled={!!reason} onClick={() => send({type:'next'})}>
    <Megaphone/>发布 {story.times[s.step+1]} · {phases[s.step+1]}
  </button> : <button className="primary wide" disabled={s.paused} onClick={() => ask('replay')}><RefreshCw/>重演另一方案</button>
  return <>
    <main className="teacherPage aiTeacher" hidden={projected} inert={projected}>
      {stage ? <>
        <div className="director">
          <button className="soft" title="返回教师控制台" aria-label="返回教师控制台" onClick={() => {location.hash=route}}>
            <PanelTop/><span>教师控制台</span>
          </button>
          <strong>案 {r.id} · {story.short}</strong><small>{reason || '本阶段已就绪'}</small>
          {projection}{reset}{pause}{next}
        </div>
        <iframe className="stageFrame" title={`案${r.id}学生现场`} src={`${studentUrl}#${route}`} allow="fullscreen" inert={!!confirm}/>
      </> : <>
        <header className="deskHeader">
          <img src="./wan.svg" alt=""/><div><strong>守护皖安</strong><h1>教师控制台</h1></div><EditionBadge/>
          <button className="soft presentBtn" aria-label="同屏演示" title="同屏演示" onClick={() => {location.hash=`${route}-stage`}}>
            <MonitorPlay/><span>同屏演示</span>
          </button>{projection}
        </header>
        <div className="deskBody">
          <section className="deskControls">
            <div className="metaLine"><h2>{chapter(r.id)} · {story.places[0]}</h2>
              <button className="textBtn" onClick={() => { location.hash='stage' }}><ArrowLeft size={15}/>皖安城</button>
            </div>
            <div className="clockRow"><time>{story.times[s.step]}</time><span>{phases[s.step]}</span>{pause}</div>
            <PhaseProgress step={s.step} labels={phases}/>{next}
            <p role="status" className="deskStatus">{reason || '本阶段已就绪'}</p>
            {r.id === 9 && s.step === 2 && <PracticeLink teacher/>}
            <div className="aiLog">
              <h2>{story.title}</h2><p><Clock3 size={15}/>{story.places[s.step]} · {story.term}</p>
              <h3>个人初判 · {r.person}</h3>
              <p>{s.initial || `现场核查 ${story.evidence.filter((_,i) => s.seen & (1 << i)).length} / 3`}</p>
              {s.plan && s.decision && <><h3>{s.plan} · {story.plans[s.plan].label}</h3><p>{s.decision}</p></>}
              {s.step === 2 && <Trial r={r}/>}
              {s.step === 3 && <><Comparison r={r}/><h3>个人反思</h3><p>{s.reflection || '等待回访与归档'}</p></>}
            </div>
            {reset}
          </section>
          <section className="deskReview">
            <ReviewForm key={epoch} r={r} scores={scoreRound(r)} archived={!!s.reflection}
              patch={value => send({type:'patch',value})} act={send}/>
            <Exports r={r}/>
          </section>
        </div>
      </>}
      {confirm && <Modal title={confirm === 'reset' ? `重开案${r.id}？` : '重演另一方案？'} close={() => ask(undefined)}>
        <p>{confirm === 'reset' ? '仅清空本案的课堂记录和评价。'
          : '保留个人初判、核查证据和上轮结果，改选另一方案。上轮反思及复核将被替换。'}</p>
        <div className="aiLinks">
          <button className="soft" onClick={() => ask(undefined)}>取消</button>
          <button className="primary" onClick={() => { send({type:confirm}); ask(undefined) }}>
            {confirm === 'reset' ? '确认重开' : '确认重演'}
          </button>
        </div>
      </Modal>}
    </main>
    {projected && <Projection r={r} exit={() => toggleProjection(false)}/>}
  </>
}

export default function CourseCase({id}: {id:CourseId}) {
  const {snapshot,send,offline,error} = useStream<CourseRound,CourseAction>(`/api/course/${id}`,
    a => a.type === 'patch' ? a.value : undefined)
  useEffect(() => {document.title = `守护皖安${snapshot?.role === 'teacher' ? ' · 演示版' : ''} | ${stories[id].short}`},[id, snapshot?.role])
  if (!snapshot) return <main className="loading"><img src="./wan.svg" alt=""/>{error || (offline ? '正在重新连接课堂' : '正在进入现场')}</main>
  const props = {r:snapshot.round,send}
  return <>
    <div inert={offline}>
      {snapshot.role === 'teacher'
        ? <Teacher {...props} studentUrl={snapshot.studentUrl!} epoch={snapshot.epoch}/>
        : <Student {...props} key={snapshot.epoch}/>}
    </div>
    {(offline || error) && <div className="storage" role="alert">{offline ? '课堂连接已断开，正在重连' : error}</div>}
  </>
}
