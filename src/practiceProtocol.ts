import type { CaseId } from './alerts.ts'
import type { Design } from './lesson/index.ts'

export type PracticeContext = { caseId: CaseId; person: string; plan: 'A' | 'B' }
export type PracticeSession = PracticeContext & { href: string; origin: string; run: string }
export const civicDesigns: (Design | '')[] = ['', 'parameters', 'authorization', 'both']

export function practiceBase() {
  return import.meta.env.VITE_PRACTICE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5173/' : '/')
}

export function linkedStage(here: URL, referrer: string, base: string): boolean {
  if (here.searchParams.get('source') === 'practice') return true
  try { return new URL(referrer).origin === new URL(base, here.origin).origin }
  catch { return false }
}

export function createSession(base: string, { caseId, person, plan }: PracticeContext, host?: string): PracticeSession | null {
  if (!/^WA-(0[1-9]|[12]\d|30)$/.test(person)) return null
  let url: URL
  try { url = new URL(base, host) } catch { return null }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
  const run = crypto.randomUUID()
  url.pathname = `${url.pathname.replace(/\/$/, '')}/practice/${caseId}`
  url.search = new URLSearchParams({ source: 'wanan', person, plan, run }).toString()
  url.hash = ''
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
