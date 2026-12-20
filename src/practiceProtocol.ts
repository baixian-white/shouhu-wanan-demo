import type { CaseId } from './alerts.ts'
import type { Design } from './lesson/index.ts'

export type PracticeContext = { caseId: CaseId; person: string; plan: 'A' | 'B' }
export type PracticeSession = PracticeContext & { href: string; origin: string; run: string }
export type CampusSession = Pick<PracticeSession, 'href' | 'origin' | 'run'>
export const civicDesigns: (Design | '')[] = ['', 'parameters', 'authorization', 'both']

export function practiceBase() {
  return import.meta.env.VITE_PRACTICE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5173/' : '/')
}

export function linkedStage(here: URL, referrer: string, base: string): boolean {
  if (here.searchParams.get('source') === 'practice') return true
  try { return new URL(referrer).origin === new URL(base, here.origin).origin }
  catch { return false }
}

function practiceUrl(base: string, path: string, host?: string) {
  let url: URL
  try { url = new URL(base, host) } catch { return null }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
  url.pathname = `${url.pathname.replace(/\/$/, '')}/${path}`
  url.hash = ''
  return url
}

export function createCampusSession(base: string, host?: string): CampusSession | null {
  const url = practiceUrl(base, 'solution/sql-xss/classroom', host)
  if (!url) return null
  const run = crypto.randomUUID()
  url.search = new URLSearchParams({ run }).toString()
  return { href: url.href, origin: url.origin, run }
}

export function readCampusReply(session: CampusSession, frame: Window | null, event: MessageEvent) {
  const { origin, source, data } = event
  if (!frame || source !== frame || origin !== session.origin || data?.run !== session.run) return null
  if (data.type === 'wanan:campus-ready:v1') return 'ready'
  if (data.type === 'wanan:campus-complete:v1') return 'complete'
  return null
}

export function createSession(base: string, { caseId, person, plan }: PracticeContext, host?: string): PracticeSession | null {
  if (!/^WA-(0[1-9]|[12]\d|30)$/.test(person)) return null
  const url = practiceUrl(base, `practice/${caseId}`, host)
  if (!url) return null
  const run = crypto.randomUUID()
  url.search = new URLSearchParams({ source: 'wanan', person, plan, run }).toString()
  return { caseId, person, plan, run, href: url.href, origin: url.origin }
}

export function readReply(session: PracticeSession, frame: Window | null, event: MessageEvent): 'close' | number | null {
  const { origin, source, data } = event
  if (!frame || source !== frame || origin !== session.origin || data?.run !== session.run) return null
  if (data.type === 'wanan:practice-close:v1') return 'close'
  if (data.type !== 'wanan:practice-result:v1' || data.caseId !== session.caseId ||
      data.person !== session.person || data.plan !== session.plan) return null
  const { mask } = data
  return Number.isInteger(mask) && mask >= 0 && mask <= (session.caseId === 7 ? 3 : 7) ? mask : null
}
