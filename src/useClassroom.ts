import { useEffect, useRef, useState } from 'react'
import type { Perspective } from './lesson/perspective'
import type { Action } from './lesson'
import type { Round } from './round'
import type { CourseProgress } from './alerts'

type Snapshot<R> = {
  role: 'student' | 'teacher'
  studentUrl?: string
  epoch: string
  seq: number
  round: R
  progress?: CourseProgress
  live?: { perspective?:Perspective;priorityDraft?:number; id:string; name:string; stage:number; needsRead:boolean; help:boolean; hint:string }
}
type Command = Action | {type:'priorityBefore'|'priorityDraft';value:number} | {type:'help'|'dismiss'|'readFinding'} | { type: 'patch'; value: Partial<Round> }
type Pending<R, A> = {
  action: A
  epoch: string
  step: number
  paused: boolean
  draft?: Partial<R>
}

export function useClassroom() {
  const live=document.documentElement.dataset.class==='student'
  return useStream<Round, Command>(live?'/api/live':'/api/class', (action, round) => {
    if (action.type !== 'patch') return
    const { accepted, teamDraft } = action.value
    if (!accepted && (!teamDraft || teamDraft.plan === round.teamDraft.plan)) return action.value
  })
}

export function useStream<R extends { lesson: { step: number; paused: boolean } }, A>(
  endpoint: string, draft: (action: A, round: R) => Partial<R> | undefined,
  enabled = true,
) {
  const [snapshot, setSnapshot] = useState<Snapshot<R>>()
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState('')
  const latest = useRef<Snapshot<R> | undefined>(undefined)
  const pending = useRef<Pending<R, A>[]>([])
  const sending = useRef<Promise<void> | undefined>(undefined)

  function renderCurrent() {
    const state = latest.current
    if (!state) return
    let round = state.round
    // Apply unsent form edits on top of the latest server state, so incoming events cannot rewind typing.
    for (const item of pending.current) {
      if (item.epoch !== state.epoch || item.step !== round.lesson.step) continue
      if (item.draft) round = { ...round, ...item.draft }
    }
    setSnapshot({ ...state, round })
  }
  function receive(state: Snapshot<R>) {
    if (!latest.current || state.seq >= latest.current.seq) latest.current = state
    renderCurrent()
  }
  useEffect(() => {
    if (!enabled) return
    const stream = new EventSource(`${endpoint}/stream`)
    if(endpoint==='/api/live')stream.addEventListener('ended',()=>{
      stream.close()
      history.replaceState(null,'',location.pathname)
      location.reload()
    })
    stream.onmessage = (event) => {
      const state: Snapshot<R> = JSON.parse(event.data)
      receive(state)
      setOffline(false)
    }
    stream.onerror = () => setOffline(true)
    return () => stream.close()
  }, [endpoint, enabled])

  async function flush() {
    try {
      while (pending.current.length) {
        const command = pending.current[0]
        if (command.epoch !== latest.current?.epoch) {
          pending.current.shift()
          continue
        }
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: command.action, epoch: command.epoch, step: command.step, paused: command.paused }),
          signal: AbortSignal.timeout(8000),
          keepalive: true,
        })
        const data = await response.json()
        pending.current.shift()
        if (!response.ok)
          setError(
            response.status === 503 ? '课堂记录保存失败，请检查本机存储' : '课堂状态已更新，请核对后重新操作',
          )
        if (data.round) receive(data)
        else renderCurrent()
      }
    } catch {
      pending.current = []
      renderCurrent()
      setError('提交未确认，请检查连接并刷新核对')
    } finally {
      sending.current = undefined
    }
  }
  function send(action: A) {
    const state = latest.current
    if (!state || offline) return
    setError('')
    const { step, paused } = state.round.lesson
    const command = { action, epoch: state.epoch, step, paused, draft: draft(action, state.round) }
    const updates = pending.current
    const tail = updates.at(-1)
    if (
      updates.length > 1 &&
      command.draft && tail?.draft &&
      Object.keys(tail.draft)[0] === Object.keys(command.draft)[0] &&
      tail.epoch === state.epoch && tail.step === step
    ) {
      updates[updates.length - 1] = command
    } else updates.push(command)
    if (command.draft) renderCurrent()
    if (!sending.current) sending.current = flush()
  }
  return { snapshot, send, offline, error, waitForSave: () => sending.current }
}
