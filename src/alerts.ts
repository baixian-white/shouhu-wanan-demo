import { events } from './lesson/story.ts'
import { phases, title } from './ai/story.ts'
import type { Round } from './round.ts'
import type { AiRound } from './ai/lesson.ts'

export function cityIncidents(r: Round, ai?: AiRound) {
  function progress(archived: boolean, paused: boolean, started: boolean, phase: string) {
    if (archived) return { status: '已归档', action: '回看处置' }
    if (paused) return { status: '已暂停', action: '查看现场' }
    if (started) return { status: '处置中', action: `继续${phase}` }
    return { status: '突发告警', action: '进入现场' }
  }
  const s = r.lesson
  const a = ai?.lesson
  return [
    {
      site: 'civic', building: '政务服务中心', chapter: '第五幕 · 数字为民',
      title: events[0].title, summary: '市民查询参保进度，却看到了另一人的办理记录。',
      ...progress(!!s.revision, s.paused, r.accepted, events[s.step].phase),
    },
    {
      site: 'ai', building: '人工智能产业园', chapter: '第六幕 · 智启未来',
      title, summary: '科普助手把实验时长说成了居民供电时长。',
      ...(a ? progress(!!a.reflection, a.paused, !!a.seen.length || !!a.step, phases[a.step].name)
        : { status: '同步中', action: '进入现场' }),
    },
  ] as const
}

export type CityIncidents = ReturnType<typeof cityIncidents>
