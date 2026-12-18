import { events } from './lesson/story.ts'
import { phases, title } from './ai/story.ts'
import type { Round } from './round.ts'
import type { AiRound } from './ai/lesson.ts'
import { stories, type CourseId } from './course/stories.ts'
import { phases as coursePhases } from './course/rules.ts'
import { plots, type SiteId } from './world/layout.ts'

export type CaseId = CourseId | 7 | 8
export type CourseProgress = Partial<Record<CourseId, {step:number; paused:boolean; started:boolean; archived:boolean}>>
export const tiers = ['第一阶', '第二阶', '第三阶']
export const tierNames = ['先守规矩、护住一线','守住系统、守住良心','服务民生、护住自主']
export const tierOf = (id: CaseId) => Math.floor((id - 1) / 3)
export type Incident = {
  id: CaseId; site: SiteId; building: string; term: string; title: string; full: string
  summary: string; status: string; action: string
}

export function cityIncidents(r: Round, ai?: AiRound, records: CourseProgress = {}): Incident[] {
  function progress(archived: boolean, paused: boolean, started: boolean, phase: string) {
    if (archived) return { status: '已归档', action: '回看处置' }
    if (paused) return { status: '已暂停', action: '查看现场' }
    if (started) return { status: '处置中', action: `继续${phase}` }
    return { status: '突发告警', action: '进入现场' }
  }
  const s = r.lesson
  const a = ai?.lesson
  const list: Incident[] = [
    {
      id: 7, site: 'civic', building: '政务服务中心', term: '第11章 · 第13–17周',
      full: '急诊备案截止前 30 分钟的医保越权风波',
      title: events[0].title, summary: '市民查询参保进度，却看到了另一人的办理记录。',
      ...progress(!!s.revision, s.paused, r.accepted, events[s.step].phase),
    },
    {
      id: 8, site: 'ai', building: '皖安科技馆', term: '第12章 · 第17周',
      full: '“皖知”把 1066 秒实验运行说成了给家庭供电',
      title, summary: '“皖知”的一句错答，写进了安安的科学作业。',
      ...(a ? progress(!!a.reflection, a.paused, !!a.seen.length || !!a.step, phases[a.step].name)
        : { status: '同步中', action: '进入现场' }),
    },
  ]
  for (const story of Object.values(stories)) {
    const state = records[story.id]
    list.push({
      id: story.id, site:story.site, term:story.term, title:story.short, full:story.title, summary:story.summary,
      building:story.id === 9 ? 'AI 安全评测中心' : plots.find(p => p.id === story.site)!.name,
      ...progress(!!state?.archived, !!state?.paused, !!state?.started, coursePhases[state?.step ?? 0]),
    })
  }
  return list.sort((a,b) => a.id - b.id)
}

export type CityIncidents = ReturnType<typeof cityIncidents>
