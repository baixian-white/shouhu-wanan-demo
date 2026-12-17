import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, parse, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { layers, reduceLesson } from '../src/lesson/index.ts'
import { gate, newRound, restore, validAdjustment, verdict } from '../src/round.ts'
import { fillExample, prefill } from './demo.mjs'
import { aiRules } from './ai.mjs'

const teacherActions = new Set(['next', 'reveal', 'pause', 'reset', 'replay', 'review'])
const studentActions = new Set([
  'initial',
  'scope',
  'inspect',
  'diagnosis',
  'decision',
  'check',
  'issue',
  'relief',
  'bulletin',
  'design',
  'revision',
])

function allowedFields(role, r) {
  if (role === 'teacher') return ['feedbackDraft']
  const s = r.lesson
  if (s.paused) return []
  if (!r.accepted) return ['person', 'accepted']
  if (s.step === 0 && !s.initial) return ['person', 'initialDraft']
  if (s.step === 0 && s.inspected.length === layers.length && !s.diagnosis) return ['diagnosisDraft']
  if (s.step === 1 && !s.decision) return ['teamDraft']
  if (s.step === 2 && (s.receipt || s.relief) && !s.bulletin) return ['bulletinDraft']
  if (s.step === 3 && !s.revision) return ['stance', 'reflection']
  return []
}

function patchRound(role, r, patch) {
  if (!patch || typeof patch !== 'object' || Object.keys(patch).length !== 1) return 400
  const [key] = Object.keys(patch)
  if (!allowedFields(role, r).includes(key)) return 403
  const value = patch[key]
  if (key === 'accepted' && value !== true) return 400
  if (key === 'teamDraft' && r.previous && value?.plan === r.previous.plan) return 409
  const next = { ...r, [key]: value }
  if (typeof value !== typeof r[key] || value === null || Array.isArray(value)) return 400
  if (typeof value === 'object') {
    if (
      Object.keys(value).length !== Object.keys(r[key]).length ||
      Object.keys(r[key]).some((field) => typeof value[field] !== typeof r[key][field])
    )
      return 400
  }
  return next
}

function apply(role, r, action) {
  if (!action || typeof action.type !== 'string') return 400
  if (action.type === 'patch') return patchRound(role, r, action.value)
  if (action.type === 'example') {
    const { field } = action
    if (role !== 'student' || !allowedFields(role, r).includes(field) ||
        !['initialDraft', 'diagnosisDraft', 'teamDraft', 'bulletinDraft', 'reflection'].includes(field)) return 403
    const next = { ...r }
    fillExample(next, field)
    return next
  }
  if (!(role === 'teacher' ? teacherActions : studentActions).has(action.type)) return 403
  const s = r.lesson
  if (role === 'student' && (!r.accepted || s.paused)) return 409
  if (action.type === 'reset') return { ...newRound(), person: r.person }
  if (action.type === 'next' && gate(r)) return 409
  if (action.type === 'review') {
    const { adjustment, feedback } = action
    if (!validAdjustment(adjustment) || typeof feedback !== 'string') return 400
    if (!s.revision || feedback !== r.feedbackDraft.trim() ||
        (r.reviewed && r.adjustment === adjustment && r.feedback === feedback)) return 409
    return { ...r, adjustment, feedback, reviewed: true }
  }
  if (action.type === 'decision' && r.previous && action.value?.plan === r.previous.plan) return 409
  const lesson = reduceLesson(s, action)
  if (lesson === s) return 409
  if (action.type === 'replay') {
    const { plan, verified } = s.decision
    const next = newRound()
    next.teamDraft.plan = plan === 'query' ? 'all' : 'query'
    return {
      ...next,
      lesson,
      accepted: true,
      person: r.person,
      previous: { plan, verified, verdict: verdict(r), cost: s.decision.cost },
    }
  }
  return { ...r, lesson }
}

// Only the listening socket decides the role. The two responses deliberately omit each other's drafts.
function view(r, role) {
  if (role === 'student') return { ...r, feedbackDraft: '' }
  return {
    ...newRound(),
    lesson: r.lesson,
    accepted: r.accepted,
    person: r.person,
    reviewed: r.reviewed,
    adjustment: r.adjustment,
    feedback: r.feedback,
    feedbackDraft: r.feedbackDraft,
    previous: r.previous,
  }
}

const civicRules = {
  newRound, apply, view, prefill,
  valid: round => round?.demo === true && isDeepStrictEqual(restore(JSON.stringify(round)), round),
}

function load(file, rules) {
  const fresh = () => ({ epoch: randomUUID(), seq: 0, round: rules.newRound() })
  if (!file || !existsSync(file)) return fresh()
  const data = JSON.parse(readFileSync(file, 'utf8'))
  // Keep the original file if a caller explicitly points this class at a legacy path.
  if (rules === civicRules && [1, 2].includes(data?.round?.version)) {
    renameSync(file, `${file}.v${data.round.version}-${randomUUID()}.bak`)
    return fresh()
  }
  if (
    typeof data.epoch !== 'string' ||
    !Number.isSafeInteger(data.seq) ||
    !rules.valid(data.round)
  ) {
    throw new Error('课堂存档无法校验，请检查原文件。未覆盖现有记录。')
  }
  return data
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

export function classroom(storePath) {
  const path = storePath && parse(storePath)
  const civic = channel('/api/class', storePath, civicRules)
  const ai = channel('/api/ai', path && join(path.dir, `${path.name}-ai.json`), aiRules)
  return {
    middleware(role, studentUrl) {
      const civicHandler = civic.middleware(role, studentUrl)
      const aiHandler = ai.middleware(role, studentUrl)
      return (req, res, next) => req.url.startsWith('/api/ai')
        ? aiHandler(req, res, next)
        : civicHandler(req, res, next)
    },
    close() {
      civic.close()
      ai.close()
    },
  }
}

function channel(endpoint, storePath, rules) {
  let current = load(storePath, rules)
  const peers = new Map()
  function save(next) {
    if (storePath) {
      mkdirSync(dirname(storePath), { recursive: true })
      const temp = `${storePath}.${process.pid}.tmp`
      writeFileSync(temp, JSON.stringify(next), 'utf8')
      renameSync(temp, storePath)
    }
    current = next
    for (const push of peers.values()) push()
  }
  return {
    middleware(role, studentUrl) {
      const snapshot = () => ({ ...current, role, studentUrl, round: rules.view(current.round, role) })
      return async (req, res, next) => {
        const route = req.url.split('?')[0]
        if (!route.startsWith('/api/')) return next()
        const host = req.headers.host
        if (
          ![`127.0.0.1:${req.socket.localPort}`, `localhost:${req.socket.localPort}`].includes(host) ||
          (req.headers.origin && req.headers.origin !== `http://${host}`)
        )
          return json(res, 403, { error: '来源不匹配' })
        if (route === `${endpoint}/stream` && req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store',
            Connection: 'keep-alive',
          })
          const push = () => res.write(`data: ${JSON.stringify(snapshot())}\n\n`)
          peers.set(res, push)
          res.on('close', () => peers.delete(res))
          res.write('retry: 1500\n\n')
          push()
          return
        }
        if (route !== endpoint) return json(res, 404, { error: '未知课堂接口' })
        if (req.method === 'GET') return json(res, 200, snapshot())
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
          return json(res, 400, { error: '请求格式错误' })
        let action, result
        try {
          let body = ''
          req.setEncoding('utf8')
          for await (const chunk of req) {
            body += chunk
            if (body.length > 16384) return json(res, 413, { error: '内容过长' })
          }
          const request = JSON.parse(body)
          action = request.action
          const { epoch, round } = current
          if (
            epoch !== request.epoch ||
            round.lesson.step !== request.step ||
            round.lesson.paused !== request.paused
          ) {
            return json(res, 409, snapshot())
          }
          result = rules.apply(role, round, action)
          if (typeof result === 'number') return json(res, result, snapshot())
          rules.prefill?.(round, result)
          if (!rules.valid(result)) return json(res, 400, snapshot())
        } catch {
          return json(res, 400, snapshot())
        }
        const renewed = action.type === 'reset' || action.type === 'replay'
        try {
          save({ epoch: renewed ? randomUUID() : current.epoch, seq: current.seq + 1, round: result })
        } catch {
          return json(res, 503, snapshot())
        }
        json(res, 200, snapshot())
      }
    },
    close() {
      for (const res of peers.keys()) res.end()
      peers.clear()
    },
  }
}
