import { useEffect, useRef, useState } from 'react'
import type { Action } from './lesson'
import type { Round } from './round'

type Snapshot = {
  role: 'student' | 'teacher'
  studentUrl?: string
  epoch: string
  seq: number
  round: Round
}
type Command = Action | { type: 'patch'; value: Partial<Round> }
type Pending = {
  action: Command
  epoch: string
  step: number
  paused: boolean
  serverDraft: boolean
}

export function useClassroom() {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState('')
  const latest = useRef<Snapshot | undefined>(undefined)
  const pending = useRef<Pending[]>([])
  const sending = useRef(false)

  function renderCurrent() {
    const state = latest.current
    if (!state) return
    let round = state.round
    // Apply unsent form edits on top of the latest server state, so incoming events cannot rewind typing.
    for (const item of pending.current) {
      if (item.epoch !== state.epoch || item.step !== round.lesson.step) continue
      if (item.action.type === 'patch' && !item.serverDraft) round = { ...round, ...item.action.value }
    }
    setSnapshot({ ...state, round })
  }
  function receive(state: Snapshot) {
    if (!latest.current || state.seq >= latest.current.seq) latest.current = state
    renderCurrent()
  }
  useEffect(() => {
    const stream = new EventSource('/api/class/stream')
    stream.onmessage = (event) => {
      const state: Snapshot = JSON.parse(event.data)
      receive(state)
      setOffline(false)
    }
    stream.onerror = () => setOffline(true)
    return () => stream.close()
  }, [])

  async function flush() {
    if (sending.current) return
    sending.current = true
    try {
      while (pending.current.length) {
        const command = pending.current[0]
        if (command.epoch !== latest.current?.epoch) {
          pending.current.shift()
          continue
        }
        const response = await fetch('/api/class', {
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
      sending.current = false
    }
  }
  function send(action: Command) {
    const state = latest.current
    if (!state || offline) return
    setError('')
    const { step, paused } = state.round.lesson
    // Wait for the whole server-generated draft before exposing the newly selected task or plan.
    const serverDraft = action.type === 'patch' && (
      !!action.value.accepted || (!!action.value.teamDraft && action.value.teamDraft.plan !== state.round.teamDraft.plan)
    )
    const command = { action, epoch: state.epoch, step, paused, serverDraft }
    const updates = pending.current
    const tail = updates.at(-1)
    if (
      updates.length > 1 &&
      action.type === 'patch' &&
      tail?.action.type === 'patch' &&
      Object.keys(tail.action.value)[0] === Object.keys(action.value)[0] &&
      tail.epoch === state.epoch
    ) {
      updates[updates.length - 1] = command
    } else updates.push(command)
    if (action.type === 'patch') renderCurrent()
    void flush()
  }
  return { snapshot, send, offline, error }
}
