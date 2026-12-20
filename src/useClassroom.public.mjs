import { useEffect, useState } from 'react'
import { aiRules } from '../server/ai.mjs'
import { civicRules } from '../server/civic.mjs'
import { restore } from './round.ts'
import { courseIds, courseRules } from './course/rules.ts'

const role = window.parent === window ? 'teacher' : 'student'
const studentUrl = role === 'teacher' ? new URL('./', location.href).href : undefined
if (studentUrl && !location.hash) history.replaceState(null, '', '#stage')

// Restoring replies uses topic order, while students may answer in any order.
// Compare the same fields and values as the server, preserving array order.
function serializeRound(round) {
  return JSON.stringify(round, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  })
}

const cases = {
  '/api/class': {
    ...civicRules,
    valid(round) {
      const raw = serializeRound(round)
      return serializeRound(restore(raw)) === raw
    },
  },
  '/api/ai': aiRules,
  ...Object.fromEntries(courseIds.map(id => [`/api/course/${id}`,courseRules(id)])),
}

function progress() {
  return Object.fromEntries(courseIds.map(id => {
    const path = `/api/course/${id}`
    const { step, paused, seen, reflection } = read(`shouhu-wanan:demo:${path}`,cases[path]).round.lesson
    return [id,{step,paused,started:!!seen,archived:!!reflection}]
  }))
}

// sessionStorage is shared with same-origin frames but not with other visits.
function read(key, rules) {
  const raw = sessionStorage.getItem(key)
  if (raw) {
    try {
      const state = JSON.parse(raw)
      if (typeof state.epoch === 'string' && Number.isSafeInteger(state.seq) && rules.valid(state.round)) return state
    } catch {
      // A damaged tab cache must not prevent starting a new demonstration.
    }
  }
  return { epoch: 'start', seq: 0, round: rules.newRound() }
}

export function useClassroom() {
  return useStream('/api/class')
}

export function useStream(endpoint, _draft, enabled = true) {
  const key = `shouhu-wanan:demo:${endpoint}`
  const rules = cases[endpoint]
  const [snapshot, setSnapshot] = useState()
  const [error, setError] = useState('')

  function show({ epoch, seq, round }) {
    setSnapshot({ role, studentUrl, epoch, seq, round: rules.view(round, role),
      progress: endpoint === '/api/class' ? progress() : undefined })
  }

  useEffect(() => {
    if (!enabled) return
    function sync(event) {
      if (event && event.key !== key && event.key !== null) return
      try {
        show(read(key, rules))
        setError('')
      } catch {
        setError('请允许此站点使用浏览器会话存储后刷新')
      }
    }
    sync()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, enabled])

  function send(action) {
    if (!enabled || !snapshot) return
    try {
      const current = read(key, rules)
      const { epoch, seq, round } = current
      const before = snapshot.round.lesson
      const stale = epoch !== snapshot.epoch || before.step !== round.lesson.step || before.paused !== round.lesson.paused
      const next = stale ? 409 : rules.apply(role, round, action)
      if (typeof next === 'number') {
        show(current)
        setError('课堂状态已更新，请核对后重新操作')
        return
      }
      rules.prefill?.(round, next)
      if (!rules.valid(next)) {
        setError('本次操作未通过校验，请核对后重新操作')
        return
      }
      const renew = action.type === 'reset' || action.type === 'replay'
      const state = { epoch: renew ? crypto.randomUUID() : epoch, seq: seq + 1, round: next }
      sessionStorage.setItem(key, JSON.stringify(state))
      // The writing frame does not receive its own storage event.
      show(state)
      setError('')
    } catch {
      setError('未能保存演示进度，请检查浏览器会话存储')
    }
  }
  return { snapshot, send, offline: false, error }
}
