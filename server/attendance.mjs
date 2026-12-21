import { identity, rosterList } from '../src/liveTools.ts'

export const attending=room=>room.students.filter(p=>!room.absent.includes(p.id))
export function editRoster(state,a){
  const next={...state,screen:['compare','results','pairs'].includes(state.screen)?'question':state.screen,comparison:undefined}
  const exists=id=>state.students.some(p=>p.id===id)||state.roster.some(p=>p.id===id)
  if(a.type==='roster'){
    next.roster=rosterList(a.rows)
    for(const p of state.students){
      if(!next.roster.some(row=>row.id===p.id&&row.name===p.name))throw Error('新名单需要包含已入场的 '+p.name+'（'+p.id+'）')
    }
    next.absent=state.absent.filter(id=>next.roster.some(row=>row.id===id))
  }else if(a.type==='unlist'){
    next.roster=[]
    next.absent=state.absent.filter(id=>state.students.some(p=>p.id===id))
  }else{
    if(!exists(a.id))throw Error('请重新选择学生')
    if(a.type==='attendance'){
      if(typeof a.absent!=='boolean')throw Error('请重新选择出勤状态')
      next.absent=state.absent.filter(id=>id!==a.id)
      if(a.absent)next.absent.push(a.id)
    }else{
      const who=identity(a.newId,a.name)
      if(who.id!==a.id&&exists(who.id))throw Error('该学号已有记录，请核对后再改')
      next.roster=state.roster.map(row=>row.id===a.id?who:row)
      next.students=state.students.map(p=>p.id===a.id?{...p,...who}:p)
      next.absent=state.absent.map(id=>id===a.id?who.id:id)
    }
  }
  return next
}
