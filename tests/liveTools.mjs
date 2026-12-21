import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newRound } from '../src/round.ts'
import { anonymous,compareAnswers,available,attention,promptFor,parseList,newTimer,elapsed,clockChange } from '../src/liveTools.ts'

const person=(n)=>({name:['小林','陈亮','金悦'][n],id:'S'+n,round:newRound(),online:true,idleFrom:0})
test('签到不启动倒计时，讲解暂停及独立停表不耗时，跨阶段保留累计时长',()=>{
  let clock=newTimer()
  assert.equal(elapsed(clock,100000),0)
  clock=clockChange(clock,100000,false,true)
  clock=clockChange(clock,130000,true)
  assert.equal(elapsed(clock,200000),30000)
  clock=clockChange(clock,200000,false)
  clock=clockChange(clock,215000,false,false)
  clock=clockChange(clock,245000,false,false,true)
  assert.equal(elapsed(clock,300000),45000)
  assert.equal(clock.phaseStart,45000)
})
test('签到名单校验、匿名回答与班级追问',()=>{
  const list=parseList([['姓名','学号'],['小林','001'],['陈亮','s1']])
  assert.deepEqual(list,[{name:'小林',id:'001'},{name:'陈亮',id:'S1'}])
  assert.throws(()=>parseList([['学号','姓名'],['s1','林'],['S1','金']]))
  assert.doesNotMatch(anonymous('我是陈亮 S1，电话 13800000000。',list),/陈亮|S1|138/)
  const group=[0,1,2].map(person)
  group[0].round.accepted=true
  assert.equal(promptFor(group,0,false).index,0)
  group[1].round.accepted=true
  assert.equal(promptFor(group,0,false).index,1)
  for(const p of group)p.round.lesson.decision={reason:'我叫'+p.name+'，'+p.id+'，核验后再办'}
  assert.equal(available(group,1,false,1),false)
  assert.equal(available(group,2,true,1),true)
  assert.equal(promptFor(group,2,true).index,5)
  assert.match(promptFor(group,2,true).question,/让位/)
  group[0].round.lesson.hall={heardShift:true}
  assert.match(promptFor(group,2,true).question,/还没有人/)
  group[0].round.lesson.hall.bookedCall=true
  assert.match(promptFor(group,2,true).question,/接班/)
  assert.doesNotMatch(JSON.stringify(compareAnswers(group,group,1,['S0','S1'])),/小林|陈亮|S0|S1/)
  assert.throws(()=>compareAnswers(group,group,1,['S0','S0']))
})
test('需要关注只提示未完成者，离线和主动求助优先',()=>{
  const p=person(0)
  assert.equal(attention(p,0,89999),'')
  assert.match(attention(p,0,90000),/90/)
  p.round.lesson.diagnosis={reason:'核对记录'}
  assert.equal(attention(p,0,99999),'')
  p.failures=2
  assert.match(attention(p,2,99999),/验收/)
  p.online=false
  assert.equal(attention(p,2,99999),'离线')
  p.help=true
  assert.equal(attention(p,2,99999),'请求帮助')
})
