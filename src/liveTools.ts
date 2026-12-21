import { done } from './liveSummary.ts'
import type { Round } from './round.ts'

export type Identity={id:string;name:string}
export type TimerState={running:boolean;since:number;elapsed:number;phaseStart:number;limits:number[]}
export const newTimer=():TimerState=>({running:false,since:0,elapsed:0,phaseStart:0,limits:[300,240,300,240]})
export function elapsed(t:TimerState,now:number){
  return t.elapsed+(t.since?Math.max(0,now-t.since):0)
}
export function clockChange(t:TimerState,now:number,paused:boolean,running=t.running,advance=false){
  const ms=elapsed(t,now)
  return {...t,running,since:running&&!paused?now:0,elapsed:ms,phaseStart:advance?ms:t.phaseStart}
}
export function identity(id:unknown,name:unknown):Identity{
  const key=typeof id==='string'?id.trim().toUpperCase():''
  const value=typeof name==='string'?name.trim():''
  if(!/^[A-Z0-9_-]{1,24}$/.test(key)||!value||value.length>20||/[\r\n\t]/.test(value))throw Error('请核对学号和姓名，学号可用字母、数字、横线或下划线')
  return {id:key,name:value}
}
export function rosterList(input:Identity[]){
  if(!Array.isArray(input)||!input.length||input.length>30)throw Error('名单应有 1 至 30 人')
  const keys=new Set<string>()
  return input.map(row=>{
    const student=identity(row?.id,row?.name)
    if(keys.has(student.id))throw Error('学号重复，'+student.id)
    keys.add(student.id)
    return student
  })
}
export function parseList(rows:unknown[][]){
  const data=rows.filter(row=>row.some(c=>String(c??'').trim()))
  const header=data.shift()?.map(c=>String(c).trim())??[]
  const id=header.indexOf('学号'),name=header.indexOf('姓名')
  if(id<0||name<0)throw Error('首行需要“学号”和“姓名”两列')
  return rosterList(data.map((row,i)=>{
    if(typeof row[id]==='number'&&(!Number.isSafeInteger(row[id])||String(row[id]).length>15))throw Error('第 '+(i+2)+' 行请用文本格式填写学号')
    try{return identity(String(row[id]??''),row[name])}catch{throw Error('请核对第 '+(i+2)+' 行的学号和姓名')}
  }))
}
type Learner=Identity&{round:Round;firstRound?:Round}
export const topics=['研判依据','选择理由','市民答复','个人反思']
export function answer(p:Learner,index:number){
  const s=(p.firstRound??p.round).lesson
  return [s.diagnosis?.reason,s.decision?.reason,s.bulletin,p.round.lesson.revision][index]||''
}
export function available(students:Learner[],step:number,revealed:boolean,index:number){
  if(!Number.isInteger(index)||index<0||index>step||!revealed||students.length<2)return false
  return students.every(p=>!!answer(p,index))
}
export function anonymous(text:string,list:Identity[]){
  const tags=[...new Set(list.flatMap(p=>[p.name,p.id]))].sort((a,b)=>b.length-a.length)
  for(const tag of tags){
    if(!tag)continue
    if(/^[A-Z0-9_-]+$/i.test(tag))text=text.replace(new RegExp('(?<![a-z0-9_-])'+tag+'(?![a-z0-9_-])','ig'),'…')
    else text=text.replaceAll(tag,'…')
  }
  return text.replace(/[\w.+-]+@[\w.-]+/g,'…').replace(/\d[\d -]{5,}\d/g,'…')
}
export type Comparison={topic:number;lines:string[]}
export function compareAnswers(students:Learner[],all:Identity[],topic:number,ids:string[]):Comparison{
  if(!Array.isArray(ids)||![2,3].includes(ids.length)||new Set(ids).size!==ids.length)throw Error('请选择两至三位同学')
  return {topic,lines:ids.map(id=>{
    const p=students.find(item=>item.id===id)
    if(!p||!answer(p,topic))throw Error('名单已更新，请重新选择')
    return anonymous(answer(p,topic),all)
  })}
}

export function promptFor(students:Learner[],step:number,revealed:boolean){
  const first=students.map(p=>(p.firstRound??p.round).lesson)
  const majority=(n:number)=>n>students.length/2
  const index=step===0?revealed?2:majority(students.filter(p=>p.round.accepted).length)?1:0:
    step===1?majority(first.filter(s=>s.decision).length)?4:3:
    step===2?majority(first.filter(s=>s.designPassed).length)?6:5:
    majority(students.filter(p=>p.round.lesson.replies?.follow||p.round.lesson.revision).length)?8:7
  let question=''
  if(step===2&&first.length&&first.every(s=>s.decision)){
    const asked=first.filter(s=>s.hall?.heardShift).length,booked=first.filter(s=>s.hall?.bookedCall).length
    question=!asked?'刚才大家都在替晓雨想办法。谁还记得，给她让位的那位师傅叫什么？他后来去哪儿了？':
      booked<asked?'有 '+asked+' 位同学问了赵师傅的班次，'+(booked?'有 '+booked+' 位跟他约好了回电。':'还没有人跟他约好回电。')+'要是现在就换班，明早谁会记得给他打电话？':
      '问过赵师傅的 '+asked+' 位同学都跟他约好了回电。明天换一班人，接班的同事从哪儿知道几点打？'
  }
  return {index,question}
}

export function attention(p:Learner&{online:boolean;help:boolean;idleFrom:number;failures:number;needsRead:boolean},step:number,elapsedMs:number){
  if(p.help)return '请求帮助'
  if(!p.online)return '离线'
  if(p.needsRead)return '待阅读结论'
  if(done(p,step))return ''
  if(!p.round.lesson.designPassed&&p.failures>=2)return '连续两次验收未通过'
  if(elapsedMs-p.idleFrom>=90000)return '超过 90 秒未操作'
  return ''
}
