import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLesson, reduceLesson, restoreLesson } from '../src/lesson/index.ts'
import { shiftReflection } from '../src/lesson/shiftReflection.ts'
import { civicRules } from '../server/civic.mjs'
import { newRound, restore } from '../src/round.ts'

test('大厅里可以先问人再接委托，记录随本轮保存，重演和重置不继承', () => {
  let r=newRound()
  const note=value=>civicRules.apply('student',r,{type:'hall',value})
  assert.equal(note('bookedCall'),409)
  assert.equal(note('heardStory'),409)
  assert.equal(note('unknown'),409)
  assert.equal(civicRules.apply('teacher',r,{type:'hall',value:'heardShift'}),403)
  for (const key of ['readNotice','heardStory','heardLedger','heardShift','bookedCall']) {
    r=note(key)
    assert.equal(r.lesson.hall[key],true)
    assert.equal(note(key),409)
    assert.deepEqual(restore(JSON.stringify(r)),r)
  }
  assert.equal(r.accepted,false)
  const s=r.lesson
  const add=state=>reduceLesson(state,{type:'hall',value:'heardShift'})
  for(const state of [{...createLesson(),paused:true},{...createLesson(),step:1,decision:{}},{...createLesson(),step:3}]){
    assert.equal(add(state),state)
  }
  assert.equal(reduceLesson(s,{type:'reset'}).hall,undefined)
  assert.equal(reduceLesson({...s,step:3},{type:'replay'}).hall,undefined)
  assert.deepEqual(restoreLesson({...s,hall:{bogus:true,bookedCall:true}}),createLesson())
})

test('听完的场景随本轮保存，跨阶段、暂停和重复操作都不能提前标记',()=>{
  const r=newRound()
  const mark=value=>civicRules.apply('student',r,{type:'listened',value})
  for(const key of ['meeting','clinic','li','handover','bogus'])assert.equal(mark(key),409)
  const ready=mark('arrival')
  assert.equal(ready.accepted,false)
  assert.deepEqual(restore(JSON.stringify(ready)),ready)
  assert.equal(civicRules.apply('student',ready,{type:'listened',value:'arrival'}),409)
  const scene={type:'listened',value:'li'}
  for(const state of [createLesson(),{...createLesson(),paused:true,scope:'limited'}]){
    assert.equal(reduceLesson(state,scene),state)
  }
  assert.equal(reduceLesson({...createLesson(),scope:'limited'},scene).listened.li,true)
  assert.equal(reduceLesson(ready.lesson,{type:'reset'}).listened,undefined)
  assert.equal(reduceLesson({...ready.lesson,step:3},{type:'replay'}).listened,undefined)
})

test('根据实际询问、回电交接和发号结果，只呈现对应的反思',()=>{
  const independent={plan:'query',verified:true}
  const manual={plan:'all',verified:true}
  const booked={heardShift:true,bookedCall:true}
  const cases=[
    [undefined,{plan:'all',verified:false},false,/折了回来/,/信任/],
    [undefined,independent,true,/三份材料/,/技术在为谁服务/],
    [undefined,manual,true,/检查前/,/公平/],
    [{heardLedger:true},manual,true,/停机的事/,/这套系统是否合格/],
    [{readNotice:true},manual,true,/替吴阿姨念了短信/,/守住原来的位置/],
    [{heardShift:true},independent,true,/留了一张纸条/,/责任/],
    [booked,independent,true,/下班以后/,/数字时代的公平/],
    [{...booked,readNotice:true},independent,true,/下夜班/,/制度的保障/],
    [{...booked,readNotice:true},manual,true,/符合急件条件/,/正当权益/],
  ]
  const lines=cases.map(([hall,decision,issued,event,theme])=>{
    const {moment,reflection,question}=shiftReflection({hall,decision,receipt:issued?{id:'test'}:null})
    assert.match(moment,event)
    assert.match(reflection,theme)
    assert.match(question,/？$/)
    assert.ok(moment.length<=55 && reflection.length<=65)
    assert.notEqual(question,reflection)
    return reflection
  })
  assert.equal(new Set(lines).size,cases.length)
})
