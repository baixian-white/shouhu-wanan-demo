import { pairedResults, canShowPairs, type Perspective } from './lesson/perspective.ts'
import type { Comparison } from './liveTools.ts'
import { priorityConfirmed, type Lesson } from './lesson/index.ts'

type Participant={perspective?:Perspective;round:{lesson:Lesson};firstRound?:{lesson:Lesson}}
export type ScreenMode='entry'|'question'|'results'|'compare'|'pairs'

export function done(p:Participant,step:number){
  const s=p.round.lesson
  return !![s.diagnosis,s.decision,s.designPassed&&s.bulletin,s.revision][step]
}
export function firstChoiceCount(students:Participant[]){
  return students.filter(p=>(p.firstRound??p.round).lesson.decision).length
}
export function canShare(students:Participant[],step:number){
  return step>=2&&students.length>0&&firstChoiceCount(students)===students.length
}
export function observations(students:Participant[]){
  const lessons=students.map(p=>(p.firstRound??p.round).lesson)
  const choices=lessons.flatMap(s=>s.decision?[s.decision]:[])
  return [
    {title:'等候区里，谁被看见了？',total:lessons.length,entries:[
      ['帮吴阿姨读懂短信',lessons.filter(s=>s.hall?.readNotice).length],
      ['询问赵师傅的班次',lessons.filter(s=>s.hall?.heardShift).length],
      ['提前约好回电',lessons.filter(s=>s.hall?.bookedCall).length],
      ['核准应急受理条件',lessons.filter(priorityConfirmed).length],
    ]},
    {title:'首轮处置选择',total:choices.length,entries:[
      ['复验独立受理',choices.filter(d=>d.plan==='query').length],
      ['暂缓线上办理',choices.filter(d=>d.plan==='all'&&!d.verified).length],
      ['人工应急受理',choices.filter(d=>d.plan==='all'&&d.verified).length],
    ]},
  ] as const
}

// Only the entry screen needs the join code. Never send the roster to the projector.
export function screenView(room:{step:number;paused:boolean;students:Participant[];code:string;screen?:ScreenMode;comparison?:Comparison},studentUrl:string){
  const {step,paused,students,screen='question'}=room
  const mode=(screen==='results'&&!canShare(students,step))||(screen==='pairs'&&!canShowPairs(students,step))?'question':screen
  return {step,paused,mode,count:students.length,submitted:students.filter(p=>done(p,step)).length,
    pairs:mode==='pairs'?pairedResults(students):null,
    comparison:mode==='compare'?room.comparison:null,
    entry:mode==='entry'?{code:room.code,studentUrl}:null,
    groups:mode==='results'?observations(students):null}
}
export type ScreenView=ReturnType<typeof screenView>
