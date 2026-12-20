import type { Design, Plan, Service } from '../lesson/index.ts'
import type { Round } from '../round.ts'

export type Room = 'lobby' | 'system' | 'meeting' | 'lab' | 'clinic' | 'review'

export type FamilyMood = 'listen'|'concern'|'check'|'relief'|'father'|'fatherAnswered'

export type HallState = Pick<Service, 'closed' | 'service' | 'issued' | 'outcome' | 'deadline' | 'queue'> & {
  independent?: boolean
  walking?: boolean
  talkingToWu?: boolean
  familyMood?: FamilyMood
  still?: boolean
  reserveCheck?: number
  deferred?: boolean
  priorDeferred?: boolean
  view: Room
  active?: TargetId
  decided?: boolean
  inquiry?: { inspected: number[]; phase: 'boundary' | 'incident' | 'confirmed' }
  confirmed?: boolean
  time?: string
  plan?: Plan
  verified?: boolean
  previous?: Round['previous']
  parameters?: boolean
  authorization?: boolean
  passed?: boolean
  webReview?: Round['lesson']['webReview']
  attempt?: Design | ''
  playback?: 'normal' | 'incident'
  replayTime?: number
}

export type TargetId =
  | 'reserve' | 'warrant' | 'file' | 'editor' | 'leaflet'
  | 'citizen' | 'staff' | 'kiosk' | 'clock'
  | 'browser' | 'application' | 'storage'
  | 'security' | 'business' | 'engineer' | 'clerk' | 'query' | 'all' | 'verify'
  | 'parameters' | 'authorization' | 'test'
  | 'family' | 'terminal' | 'desk'
  | 'prior' | 'current' | 'timeline'

export type Target = {
  id: TargetId
  center: [number, number, number]
  size: [number, number, number]
  face?: [number, number, number]
}
