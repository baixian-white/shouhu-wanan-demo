import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, parse, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { restore } from '../src/round.ts'
import { civicRules as civicActions } from './civic.mjs'
import { aiRules } from './ai.mjs'
import { courseIds, courseRules } from '../src/course/rules.ts'

const civicRules = {
  ...civicActions,
  valid: round => round?.demo === true && isDeepStrictEqual(restore(JSON.stringify(round)), round),
}

function load(file, rules) {
  const fresh = () => ({ epoch: randomUUID(), seq: 0, round: rules.newRound() })
  if (!file || !existsSync(file)) return fresh()
  const data = JSON.parse(readFileSync(file, 'utf8'))
  // Keep the original file if a caller explicitly points this class at a legacy path.
  if ((rules === civicRules && [1, 2].includes(data?.round?.version)) ||
      (rules === aiRules && data?.round?.version === 1)) {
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
  const campusPractice = !!process.env.VITE_PRACTICE_URL
  const path = storePath && parse(storePath)
  const file = name => path && join(path.dir, `${path.name}-${name}.json`)
  const channels = new Map()
  const summary = () => Object.fromEntries(courseIds.map(id => [id, channels.get(`/api/course/${id}`).progress()]))
  const civic = channel('/api/class', storePath, civicRules, () => ({ progress:summary(), campusPractice }))
  channels.set('/api/class', civic)
  channels.set('/api/ai', channel('/api/ai', file('ai'), aiRules))
  for (const id of courseIds) {
    const endpoint = `/api/course/${id}`
    channels.set(endpoint, channel(endpoint, file(`course-${id}`), courseRules(id), undefined, civic.notify))
  }
  return {
    middleware(role, studentUrl) {
      const handlers = new Map(Array.from(channels, ([key, room]) => [key, room.middleware(role, studentUrl)]))
      return (req, res, next) => {
        const endpoint = req.url.split('?')[0].replace(/\/stream$/, '')
        return (handlers.get(endpoint) ?? handlers.get('/api/class'))(req, res, next)
      }
    },
    close() {
      for (const room of channels.values()) room.close()
    },
  }
}

function channel(endpoint, storePath, rules, extra, changed) {
  let current = load(storePath, rules)
  const peers = new Map()
  function notify() {
    for (const push of peers.values()) push()
  }
  function save(next) {
    if (storePath) {
      mkdirSync(dirname(storePath), { recursive: true })
      const temp = `${storePath}.${process.pid}.tmp`
      writeFileSync(temp, JSON.stringify(next), 'utf8')
      renameSync(temp, storePath)
    }
    current = next
    notify()
    changed?.()
  }
  return {
    notify,
    progress() {
      const { step, paused, seen, reflection } = current.round.lesson
      return {step, paused, started: !!seen, archived: !!reflection}
    },
    middleware(role, studentUrl) {
      const snapshot = () => ({ ...current, role, studentUrl, round: rules.view(current.round, role), ...extra?.() })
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
