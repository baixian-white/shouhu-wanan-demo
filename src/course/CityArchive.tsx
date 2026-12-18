import { useState } from 'react'
import { Archive } from '../Classroom'
import { AiAssessment } from '../ai/Assessment'
import type { AiRound } from '../ai/lesson'
import { tiers, tierOf, type CaseId, type CityIncidents } from '../alerts'
import type { PanelProps } from '../round'
import { useStream } from '../useClassroom'
import { CourseArchive } from './CourseCase'
import type { CourseRound } from './rules'
import type { CourseId } from './stories'

function SelectedRecord({ id }: { id: CourseId }) {
  const { snapshot, offline, error } = useStream<CourseRound, never>(`/api/course/${id}`, () => undefined)
  if (offline || error) return <p role="alert">{error || '档案连接中断，正在重连'}</p>
  return snapshot ? <CourseArchive r={snapshot.round}/> : <p role="status">正在读取档案</p>
}

export default function CityArchive({ incidents, civic, ai }: {
  incidents: CityIncidents; civic: PanelProps; ai?: AiRound
}) {
  const [id, select] = useState<CaseId>(() => incidents.find(item => item.status === '已归档')?.id ??
    incidents.find(item => item.status === '处置中')?.id ?? 7)
  return <>
    <select className="archivePicker" aria-label="选择案例档案" value={id}
      onChange={e => select(Number(e.target.value) as CaseId)}>
      {tiers.map((tier, index) => <optgroup key={tier} label={tier}>
        {incidents.filter(item => tierOf(item.id) === index).map(item =>
          <option key={item.id} value={item.id}>案 {item.id} · {item.title} · {item.status}</option>)}
      </optgroup>)}
    </select>
    {id === 7 ? <Archive {...civic}/> : id === 8
      ? ai ? <AiAssessment r={ai}/> : <p role="status">正在同步科技馆档案</p>
      : <SelectedRecord key={id} id={id}/>}
  </>
}
