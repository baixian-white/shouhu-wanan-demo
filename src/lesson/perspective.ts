export const dilemma='如果一座城市的政务系统出了信息安全问题，你会先做什么？'
export const priorities=['先阻止更多信息泄露','尽量让群众能接着办事','查清原因和影响范围','先问问现场的人遇到了什么困难']
export type Perspective={before?:number;after?:number;why?:string}
export function validPriority(n:unknown):n is number{
  return typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<priorities.length
}
type Person={perspective?:Perspective}
export function pairedResults(people:Person[]){
  const entries=people.flatMap(p=>p.perspective?[p.perspective]:[])
  const pairs=entries.filter(p=>validPriority(p.before)&&validPriority(p.after))
  const changed=pairs.filter(p=>p.before!==p.after).length
  return {eligible:entries.length,started:entries.filter(p=>validPriority(p.before)).length,count:pairs.length,changed,
    rows:priorities.map((label,i)=>({label,before:pairs.filter(p=>p.before===i).length,after:pairs.filter(p=>p.after===i).length}))}
}
export function canShowPairs(people:Person[],step:number){
  const {count,eligible}=pairedResults(people)
  return step===3&&count>=2&&count===eligible
}
export function choiceText(n?:number){return validPriority(n)?priorities[n]:''}
export function discussion(changed:number,count:number){
  if(!count)return '等大家交班后，听听他们会先做什么。'
  if(changed===count)return '哪件事让你改变了选择？原来你最担心的事，现在打算交给谁处理？'
  return '两次都选了同一项的同学，经历了今天的事，你的理由有变化吗？'
}
