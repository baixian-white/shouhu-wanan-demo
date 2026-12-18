import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, BookOpenCheck, ChevronDown, Clock3, Pause, UserRound } from 'lucide-react'
import { useStream } from '../useClassroom'
import { EditionBadge } from '../Classroom'
import type { AiObject } from '../world/aiRooms'
import type { AiAction, AiRound } from './lesson'
import { AiAssessment } from './Assessment'
import { Modal, Sources, type Material } from './Materials'
import { Scene } from './Scene'
import { Decision, Investigation, Lab, Reflection } from './Steps'
import { Progress, Teacher } from './Teacher'
import { guards, phases, rooms, title, type Props } from './story'
import './case.css'

function Student({ r, send }: Props) {
  const s = r.lesson
  const stage = phases[s.step]
  const [active, setActive] = useState<AiObject>()
  const [museum, setMuseum] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [material, setMaterial] = useState<Material>()
  const [archive, setArchive] = useState(false)
  const scroll = useRef<HTMLElement>(null)
  const wasArchived = useRef(!!s.reflection)
  const room = museum && s.step === 3 ? 'museum' : rooms[s.step]
  useEffect(() => {
    setActive(undefined)
    setCollapsed(false)
    setMaterial(undefined)
    setMuseum(false)
  }, [s.step])
  useEffect(() => {
    if (s.reflection && !wasArchived.current) setArchive(true)
    wasArchived.current = !!s.reflection
  }, [s.reflection])
  useEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [s.step, active, s.evidence, museum, !!s.initial, !!s.decision])
  useEffect(() => {
    if (s.tested && s.step === 2) scroll.current?.querySelector('.aiTrial')?.scrollIntoView({block: 'nearest'})
  }, [s.tested, s.attempts])
  function pick(id: AiObject) {
    if (s.paused) return
    setActive(id)
    setCollapsed(false)
    if (s.step === 0 && !s.initial && !s.seen.includes(id) &&
        (id === 'child' || id === 'terminal' || id === 'east' || id === 'alarm' || id === 'guide')) send({ type: 'see', id })
    if (s.step === 2 && s.evidence === 3) {
      const station = guards.find(g => g.id === id)
      if (station) send({ type: 'toggle', bit: station.bit })
      if (id === 'core') send({ type: 'test', layers: s.layers })
    }
    if (s.step === 3 && museum && id === 'child' && !s.visited) send({type: 'visit'})
  }
  function open(id: Material) {
    setMaterial(id)
    if (s.step === 0 && !s.initial && id === 'law' && !s.seen.includes(id)) send({type: 'see', id})
  }
  const props = { r, send, active, pick, open }
  return <main className="aiStudent">
    <header className="aiHeader" inert={s.paused}>
      <button className="icon" title="返回皖安城" aria-label="返回皖安城" onClick={() => {
        if (window.top === window || !document.referrer) location.hash = 'city'
        else window.parent.postMessage('wanan:city', new URL(document.referrer).origin)
      }}><ArrowLeft size={18} /></button>
      <img src="./wan.svg" alt="" />
      <div className="aiName"><small>守护皖安 · 第六幕 · 智启未来</small><h1>{title}</h1></div>
      <Progress step={s.step} />
      <EditionBadge />
      <label className="aiPerson" title={s.initial ? '个人研判已封存' : '守护者代号'}>
        <UserRound size={16} /><select value={r.person} aria-label="守护者代号" disabled={!!s.initial || s.paused}
          onChange={e => send({ type: 'patch', value: {person: e.target.value} })}>
          {Array.from({length:30}, (_, i) => <option key={i}>{`WA-${String(i + 1).padStart(2, '0')}`}</option>)}
        </select>{!s.initial && <ChevronDown size={15} />}
      </label>
      <button className="soft" aria-label="成长档案" title="成长档案" onClick={() => setArchive(true)}>
        <BookOpenCheck /><span>成长档案</span>
      </button>
    </header>
    <div className={`aiPlay${collapsed ? ' aiFull' : ''}`} inert={s.paused}>
      <Scene room={room} active={active} r={r} select={pick} collapsed={collapsed}
        toggle={() => setCollapsed(!collapsed)} reset={() => setActive(undefined)} />
      <aside className="aiBoard" hidden={collapsed} aria-label="行动工作台" ref={scroll}>
        <div className="aiBoardTop"><strong><Clock3 size={15} />{stage.time} · {stage.name}</strong>
          {s.step === 3 && museum && <button onClick={() => { setMuseum(false); setActive(undefined) }}>返回监测厅</button>}
          <button onClick={() => open(s.step >= 2 ? 'code' : 'exhibit')}><BookOpen size={16} />随案资料</button>
        </div>
        <h2>{stage.task}</h2>
        <fieldset disabled={s.paused}>
          {s.step === 0 && <Investigation {...props} />}
          {s.step === 1 && <Decision {...props} />}
          {s.step === 2 && <Lab {...props} />}
          {s.step === 3 && <Reflection {...props} museum={museum} returnToMuseum={() => {
            setMuseum(true)
            setActive(undefined)
          }} />}
        </fieldset>
        {s.reflection && <button className="primary wide" onClick={() => setArchive(true)}><BookOpenCheck />查看成长档案</button>}
        <div className="aiFoot">大模型安全治理工程师 · 示例草稿可编辑</div>
      </aside>
    </div>
    {material && <Sources {...props} page={material} select={open} close={() => setMaterial(undefined)} />}
    {archive && !s.paused && <Modal title="成长档案" close={() => setArchive(false)}><AiAssessment r={r} /></Modal>}
    {s.paused && <div className="aiPaused" role="status"><Pause size={20} />课堂暂停，等待教师继续</div>}
  </main>
}

export default function AiCase() {
  const { snapshot, send, offline, error } = useStream<AiRound, AiAction>('/api/ai',
    action => action.type === 'patch' ? action.value : undefined)
  useEffect(() => {
    document.title = `守护皖安 · 演示版 | ${title}`
  }, [])
  if (!snapshot) return <main className="loading"><img src="./wan.svg" alt="" />{error || (offline ? '第六幕连接已中断，正在重连' : '正在连接第六幕')}</main>
  const props = { r: snapshot.round, send }
  return <>
    <div inert={offline}>
      {snapshot.role === 'teacher'
        ? <Teacher {...props} studentUrl={snapshot.studentUrl!} epoch={snapshot.epoch} />
        : <Student key={snapshot.epoch} {...props} />}
    </div>
    {(offline || error) && <div className="storage" role="alert">{offline ? '课堂连接已断开，正在重连' : error}</div>}
  </>
}
