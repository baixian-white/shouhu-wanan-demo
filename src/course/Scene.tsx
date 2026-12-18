import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ClipboardList, Clock3, FileSearch, MessageCircle, SlidersHorizontal } from 'lucide-react'
import { SceneObjects, SceneTools } from '../CaseLayout'
import type { mountScene } from '../ai/renderer'
import type { CourseObject, CourseRoom, CourseVisual } from '../world/courseRooms'
import { resultOf, type CourseRound } from './rules'
import { stories } from './stories'

export const locations: CourseRoom[] = ['site','meeting','lab','return']
export const devices = ['first', 'second', 'third'] as const
const targets: CourseObject[] = ['witness','partner',...devices]
export const indexOf = (id?: CourseObject) => devices.findIndex(key => key === id)
export const character = (id?: CourseObject) => id === 'witness' ? 0 : id === 'partner' ? 1 : -1
type Props = {
  r: CourseRound; active?: CourseObject; pick: (id: CourseObject) => void
  collapsed: boolean; toggle: () => void; reset: () => void
}
export function Scene({r, active, pick, collapsed, toggle, reset}: Props) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<ReturnType<typeof mountScene<CourseRoom, CourseObject, CourseVisual>> | null>(null)
  const handler = useRef(pick)
  const [state, setState] = useState<'loading'|'ready'|'failed'>('loading')
  const s = r.lesson
  const story = stories[r.id]
  const room = locations[s.step]
  const result = resultOf(r)
  const status = result && story.outcomes[result].status
  const voice = story.voices.find((_,i) => i === character(active))
  const line = voice && (s.step === 3 && result
    ? active === 'witness' ? story.outcomes[result].reply : story.outcomes[result].body
    : s.step === 0 ? voice.line : voice.opinion)
  useLayoutEffect(() => { handler.current = pick })
  useEffect(() => {
    let mounted = true
    const fail = () => { if (mounted) setState('failed') }
    Promise.all([import('../ai/renderer'),import('../world/courseRooms')]).then(([{mountScene},{buildCourseRoom}]) => {
      if (!mounted) return
      api.current = mountScene<CourseRoom,CourseObject,CourseVisual>(host.current!,
        key => handler.current(key), fail, kind => buildCourseRoom(r.id,kind))
      setState('ready')
    }).catch(fail)
    return () => { mounted = false; api.current?.dispose() }
  }, [r.id])
  useLayoutEffect(() => {
    api.current?.set(room,{plan:s.plan,mask:s.mask,tested:s.tested,result,status},active,s.paused)
  }, [room,active,state,s.plan,s.mask,s.tested,s.paused,result,status])
  const items = targets.map(id => {
    const i = indexOf(id)
    const name = i < 0 ? story.voices[id === 'witness' ? 0 : 1].name
      : room === 'meeting' ? ['方案 A','方案 B','会商记录'][i]
      : room === 'lab' ? story.actions[i].label : story.evidence[i].name
    const marked = i < 0 ? id === 'witness' && s.visited
      : room === 'meeting' ? (i === 2 ? !!s.decision : s.plan === (i === 0 ? 'A' : 'B'))
      : room === 'lab' ? !!(s.mask & (1 << i)) : !!(s.seen & (1 << i))
    return {id,name,marked,disabled:s.paused}
  })
  return <div className="aiViewport">
    <div className="world aiWorld" ref={host} data-room={room}>
      <canvas aria-label={story.places[s.step]} />
      <div className="aiRoomTitle"><time><Clock3 size={15}/>{story.times[s.step]}</time>{story.places[s.step]}</div>
      {items.map(({id,name,marked,disabled}) => {
        const Icon = marked ? Check : character(id) >= 0 ? MessageCircle : room === 'lab' ? SlidersHorizontal
          : room === 'meeting' ? ClipboardList : FileSearch
        return <button key={id} className={`hotspot${active === id ? ' focused' : ''}${marked ? ' marked' : ''}`}
          aria-label={name} title={name} aria-pressed={id === active} data-target={id} disabled={disabled} onClick={() => pick(id)}>
          <Icon size={16}/><span>{name}</span>
        </button>
      })}
      {voice && line && state === 'ready' && <div className="guide">
        <div key={active} className="speakerBubble" data-speaker={active}>
          <div className="storySpeech" aria-live="polite"><b>{voice.name}</b><p>{line}</p></div>
        </div>
      </div>}
      <SceneTools collapsed={collapsed} toggle={toggle} zoom={f => api.current?.zoom(f)}
        reset={() => { reset(); api.current?.reset() }} />
      <SceneObjects items={items} active={active} select={pick} />
      {state === 'loading' && <div className="loading"><img src="./wan.svg" alt="" />正在进入现场<i /></div>}
      {state === 'failed' && <div className="aiFallback">三维显示暂不可用。{line && <p>{line}</p>}</div>}
    </div>
  </div>
}
