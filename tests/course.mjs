import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startClassroom } from '../server/start.mjs'
import { existsSync } from 'node:fs'

test('七案独立通道、师生权限、暂停及跨案隔离', async t => {
  const app = await startClassroom({studentPort:0, teacherPort:0, storePath:null, production:true})
  t.after(() => app.close())
  async function read(id, teacher = false) {
    const response = await fetch(`${teacher ? app.teacherUrl : app.studentUrl}api/course/${id}`)
    assert.equal(response.status, 200, `缺少案 ${id} 的课堂通道`)
    return response.json()
  }
  const send = async (action, teacher = false, id = 1) => {
    const { epoch, round: {lesson: {step, paused}} } = await read(id)
    return (await fetch(`${teacher ? app.teacherUrl : app.studentUrl}api/course/${id}`, {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({epoch,step,paused,action}),
    })).status
  }
  for (const id of [1,2,3,4,5,6,9]) assert.equal((await read(id)).round.id, id)
  assert.equal(await send({type:'next'}), 403)
  assert.equal(await send({type:'next'},true), 409)
  assert.equal(await send({type:'patch',value:{lesson:{step:3}}}),403)
  assert.equal(await send({type:'pause'},true),200)
  assert.equal(await send({type:'see',bit:1}),409)
  assert.equal((await read(2)).round.lesson.paused,false)
  assert.equal(await send({type:'pause'},true),200)
  assert.equal(await send({type:'see',bit:1}),200)
  assert.equal((await read(1,true)).round.lesson.seen,1)
  assert.equal((await read(2,true)).round.lesson.seen,0)
})

test('逐案封存、配置失效、双轨结局、复核及成绩单按案隔离', async () => {
  const path = new URL('../src/course/rules.ts', import.meta.url)
  assert.ok(existsSync(path), '尚未实现七案判定')
  const { courseRules, resultOf } = await import(path.href)
  const { stories } = await import('../src/course/stories.ts')
  const { scoreRound, report } = await import('../src/course/scoring.ts')
  for (const story of Object.values(stories)) {
    const rules = courseRules(story.id)
    let r = rules.newRound()
    const go = (type, extra = {}, teacher = false) => {
      const next = rules.apply(teacher ? 'teacher' : 'student', r, {type, ...extra})
      assert.equal(typeof next, 'object', `${story.id} ${type}: ${next}`)
      assert.ok(rules.valid(next), `${story.id} ${type} 状态无效`)
      r = next
    }
    assert.equal(scoreRound(r).total,0)
    assert.equal(report(r,true),null)
    assert.equal(rules.apply('student',r,{type:'initial'}),409)
    for (const bit of [2,1,4]) go('see',{bit})
    assert.equal(rules.view(r,'teacher').initialDraft,'')
    go('initial')
    assert.equal(rules.apply('student',r,{type:'patch',value:{initialDraft:'改写已封存初判'}}),403)
    go('next',{},true)
    go('plan',{plan:story.goodPlan})
    go('decision')
    go('next',{},true)
    go('toggle',{bit:1})
    go('test',{mask:1})
    assert.equal(resultOf(r),story.id === 1 ? 'bad' : 'partial')
    go('toggle',{bit:2})
    assert.equal(resultOf(r),'')
    assert.equal(rules.apply('teacher',r,{type:'next'}),409)
    assert.equal(rules.apply('student',r,{type:'test',mask:1}),409)
    go('toggle',{bit:4})
    go('test',{mask:7})
    assert.equal(resultOf(r),'good')
    go('next',{},true)
    go('visit')
    go('stance',{stance:'keep'})
    go('archive')
    assert.equal(rules.view(r,'student').feedbackDraft,'')
    assert.equal(rules.apply('teacher',r,{type:'review',feedback:'',adjustment:8}),400)
    go('review',{feedback:'已核对',adjustment:-3},true)
    const score = scoreRound(r)
    assert.ok(score.dimensions.every(d => d.score > 0 && d.score <= 100 && d.evidence.length))
    assert.equal(score.final,score.total-3)
    assert.equal(report(r,true).charCodeAt(0),0xfeff)
    assert.match(report(r,false),/教师复核.*已复核/)
    assert.equal(rules.valid({...r,lesson:{...r.lesson,mask:99}}),false)
    const first = r.lesson.initial
    go('replay',{},true)
    assert.equal(r.lesson.initial,first)
    assert.equal(r.lesson.step,1)
    assert.equal(r.reviewed,false)
    assert.equal(rules.apply('student',r,{type:'plan',plan:story.goodPlan}),409)
    go('decision')
    go('next',{},true)
    for (const bit of [1,2,4]) go('toggle',{bit})
    go('test',{mask:7})
    assert.equal(resultOf(r),'bad')
    assert.equal(scoreRound(r).dimensions[1].score,10,'错误方案下的对照措施不计为实际验收')
    go('next',{},true)
    go('visit')
    go('stance',{stance:'revise'})
    go('archive')
    assert.match(report(r,false),/上轮/)
    assert.equal(rules.valid({...r,previous:{...r.previous,plan:r.lesson.plan}}),false)
    go('reset',{},true)
    assert.deepEqual(r,rules.newRound())
  }
})
