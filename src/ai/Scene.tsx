import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Atom, BookOpen, Bot, BrainCircuit, Check, Clock3, Focus, Maximize, MessageCircle,
  Minus, PanelRightClose, PanelRightOpen, Plus, Radio, ShieldCheck, Siren, SquareActivity,
} from 'lucide-react'
import type { AiObject, AiRoom } from '../world/aiRooms'
import { simulate, type AiRound } from './lesson'
import { type mountScene } from './renderer'
import { feedback, guards, names, objects, phases, voices } from './story'

const icons = {
  east: Atom, terminal: Bot, alarm: Siren, knowledge: BookOpen, reason: BrainCircuit, output: ShieldCheck,
  core: Bot, strong: SquareActivity, layered: SquareActivity, board: SquareActivity,
}
type SceneProps = {
  room: AiRoom; r: AiRound; active?: AiObject; select: (id: AiObject) => void
  collapsed: boolean; toggle: () => void; reset: () => void
}
export function Scene({ room, active, r, select, collapsed, toggle, reset }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  const api = useRef<ReturnType<typeof mountScene> | null>(null)
  const latest = useRef(select)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const s = r.lesson
  const trial = s.plan && s.tested ? simulate(s.plan, s.layers) : null
  const previous = r.previous && simulate(r.previous.plan, r.previous.layers)
  const voice = active && active in voices ? voices[active as keyof typeof voices] : ''
  const line = active === 'child' && trial ? feedback[trial.result] : active === 'guide' && trial
    ? '把“运行”换成“发电”，数字没变，意思可全变了。' : voice
  const marked = (id: AiObject) => {
    if (room === 'lab') return id === 'core' ? s.tested : !!(s.layers & (guards.find(g => g.id === id)?.bit ?? 0))
    if (room === 'monitor') return id === s.plan
    if (room === 'meeting') return id === 'board' && !!s.decision
    return s.step === 0 ? s.seen.includes(id) : id === 'child' && s.visited
  }
  useLayoutEffect(() => { latest.current = select })
  useEffect(() => {
    let mounted = true
    const fail = () => { if (mounted) setState('failed') }
    import('./renderer').then(({ mountScene }) => {
      if (!mounted) return
      api.current = mountScene(ref.current!, id => latest.current(id), fail)
      setState('ready')
    }).catch(fail)
    return () => { mounted = false; api.current?.dispose() }
  }, [])
  useLayoutEffect(() => {
    api.current?.set(room, {
      plan: s.plan, layers: s.layers, tested: s.tested, result: trial?.result ?? '',
      pass: trial?.pass ?? 0, block: trial?.block ?? 0, previous: previous ?? undefined,
    }, active, s.paused)
  }, [room, active, state, s.plan, s.layers, s.tested, s.paused, previous?.plan, previous?.layers])
  const phase = phases[s.step]
  return <div className="aiViewport">
    <div ref={ref} className="world aiWorld" data-room={room}>
      <canvas aria-label={room === 'museum' ? '皖安科技馆与 EAST 装置模型' : phase.place} />
      <div className="aiRoomTitle"><time><Clock3 size={15} />{phase.time}</time>
        {room === 'museum' ? '皖安科技馆' : phase.place}
      </div>
      {objects[room].map(id => {
        const Icon = marked(id) ? Check : icons[id as keyof typeof icons] ?? MessageCircle
        const tip = room === 'lab' && s.evidence === 3 ? id === 'core' ? '用原题复测'
          : `${marked(id) ? '断开' : '接入'}${names[id]}` : names[id]
        return <button key={id} data-target={id} aria-label={names[id]} title={tip}
          className={`hotspot${marked(id) ? ' marked' : ''}${active === id ? ' focused' : ''}`}
          aria-pressed={active === id} disabled={s.paused} onClick={() => select(id)}>
          <Icon size={16} /><span>{names[id]}</span>
        </button>
      })}
      {line && state === 'ready' && active && <div className="guide">
        <div key={active} className="speakerBubble" data-speaker={active}>
          <div className="storySpeech"><b>{names[active]}</b><p>{line}</p></div>
        </div>
      </div>}
      <div className="aiTools float">
        <button title={collapsed ? '展开工作台' : '收起工作台'} aria-label={collapsed ? '展开工作台' : '收起工作台'} onClick={toggle}>
          {collapsed ? <PanelRightOpen /> : <PanelRightClose />}
        </button>
        <button title="放大" aria-label="放大" onClick={() => api.current?.zoom(0.8)}><Plus /></button>
        <button title="缩小" aria-label="缩小" onClick={() => api.current?.zoom(1.25)}><Minus /></button>
        <button title="全景" aria-label="全景" onClick={() => { reset(); api.current?.reset() }}><Focus /></button>
        {document.fullscreenEnabled && <button title="切换全屏" aria-label="切换全屏" onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen()
          else void document.documentElement.requestFullscreen()
        }}><Maximize /></button>}
      </div>
      {state === 'loading' && <div className="loading"><img src="./wan.svg" alt="" />正在进入现场<i /></div>}
      {state === 'failed' && <div className="aiFallback">三维显示不可用，下方可直接访问现场对象。{line && <p>{line}</p>}</div>}
      <small className="aiWatermark"><Radio size={14} />教学模拟数据</small>
    </div>
    <div className="aiStops" role="group" aria-label="现场对象">
      {objects[room].map(id => <button key={id} aria-pressed={id === active} onClick={() => select(id)} disabled={s.paused}>
        {marked(id) && <Check size={14} />}{names[id]}
      </button>)}
    </div>
  </div>
}
