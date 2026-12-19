import type { Design, Lesson } from './index.ts'
import type { Room, TargetId } from '../world/scene.ts'

export const rooms: Record<Room, { title: string; step: number; targets: TargetId[] }> = {
  lobby: { title: '政务服务大厅', step: 0, targets: ['citizen', 'staff', 'kiosk', 'clock', 'warrant', 'reserve'] },
  system: { title: '网络安全监测中心', step: 0, targets: ['browser', 'application', 'storage'] },
  meeting: { title: '应急研判会议室', step: 1, targets: ['security', 'business', 'engineer', 'clerk', 'query', 'all', 'verify', 'file'] },
  lab: { title: '应急开发实验室', step: 2, targets: ['parameters', 'authorization', 'test', 'editor'] },
  clinic: { title: '医院急诊服务区', step: 2, targets: ['family', 'terminal', 'desk', 'leaflet'] },
  review: { title: '事件复盘中心', step: 3, targets: ['prior', 'current', 'timeline'] },
}

export function availableRooms(s: Lesson) {
  return (Object.keys(rooms) as Room[]).filter(id =>
    rooms[id].step <= s.step && (id !== 'system' || s.scope === 'limited' || s.scope === 'narrowed'))
}

export function currentRoom(s: Lesson): Room {
  if (s.step === 3) return 'review'
  if (s.step === 2) return s.designPassed ? 'clinic' : 'lab'
  if (s.step === 1) return 'meeting'
  return s.scope === 'limited' || s.scope === 'narrowed' ? 'system' : 'lobby'
}

export type Guard = Exclude<Design, 'both'>
export type Safety = {
  value: Design | ''
  toggle: (id: Guard) => void
}
export function switchGuard(value: Safety['value'], id: Guard): Safety['value'] {
  if (value === 'both') return id === 'parameters' ? 'authorization' : 'parameters'
  if (value === id) return ''
  return value ? 'both' : id
}
export function failedTest(value: Guard) {
  return value === 'parameters'
    ? '即使查询含义固定，谁来阻止老周看到陈建国的参保进度？'
    : '即使限定了记录归属，如何确保输入不会改变查询含义？'
}
