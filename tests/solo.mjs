import test from 'node:test'
import assert from 'node:assert/strict'
import { familyVoice, reflectionPrompt } from '../src/lesson/voices.ts'
import { inspections } from '../src/solo/inspection.ts'
import { records } from '../src/solo/records.ts'
import { events } from '../src/lesson/story.ts'
import { progressRecords } from '../src/lesson/materials.ts'
import { advance, newShift, missing, replayJournal, canIssue, passed, required, reportText } from '../src/solo/shift.ts'

test('同一笔 Q17 在开场、手机与证据夹中一致，只能根据归属和范围标记异常',()=>{
  const [,rows,answer] = inspections.lobby.rows[0]
  assert.deepEqual(rows,['F01　市民甲 M01　审核中','F02　市民乙 M02　待补材料'])
  assert.equal(progressRecords[answer].member,'M02')
  assert.equal(records.citizen[2],[events[0].body,...rows].join('\n'))
  assert.match(records.citizen[1],/Q17.*17:29.*仅本人/)
  assert.equal(events[0].time,'17:30')
  assert.doesNotMatch(events[0].title,/越权/)
  assert.doesNotMatch(records.browser[2],/Q16/)
  assert.match(records.family[2],/17:28.*M04.*待核验/)
})

const act = type => ({type})
const pick = (field,value) => ({type:'pick',field,value})
const see = room => required[room].map(id=>({type:'look',id}))
const visit = room => ({type:'visit',room})
const request = path => ({type:'request',path})
const plan = path => ({type:'plan',path})
const next = act('next')
const verify = (...values)=>[...values.map((value,row)=>({type:'mark',value,row})),act('verify')]
const initial = [...see('lobby'),...verify(1),pick('scope',0),pick('first',0),next]
const evidence = [...see('system'),act('audit'),{type:'cite',index:1},{type:'cite',index:2},...verify(0,1,1,0),
  pick('fact',1),pick('cause',2),pick('unknown',0)]
const meeting = [...initial,...evidence,next,...see('meeting')]
const work = (path,extra=[],call=0)=>[...meeting,...(path==='hold' ? []:[request(path)]),plan(path),...extra,
  pick('impact', ['query','all','hold'].indexOf(path)),call===null ? pick('duty',1) : pick('call',call),next]
const clinic = i=>[visit('clinic'),...see('clinic'),...verify(1),pick('advice',i),act('handle'),pick('reply',i),act('answer')]
const deploy = [visit('lab'),...verify(1,0),act('fixed')]
const finish = [act('checked'),act('test'),pick('restore',1),act('accept')]
const review = [next,pick('citizen',1),pick('handoff',1),...verify(0,1,1),{type:'note',text:'证据改变了我对回传范围的判断。'},next]
test('交班前的两种回电安排都能成立，重演和旧存档不会替人作选择',()=>{
  const close = (call)=>replayJournal([...work('query',[],call),...clinic(0),...deploy,...finish,...review])
  const a=close(0), b=close(1), old=close(null)
  for(const s of [a,b,old]){
    assert.equal(s.step,'done')
    assert.equal(s.issuedAt,53)
    assert.equal(s.outcome,'retained')
    assert.equal(advance(s,act('replay')).picks.call,undefined)
  }
  assert.match(reportText(a.reports[0],0),/赵师傅接到了电话.*吴阿姨/)
  assert.match(reportText(b.reports[0],0),/吴阿姨.*赵师傅的手机已锁进柜子/)
  assert.doesNotMatch(reportText(old.reports[0],0),/赵师傅|吴阿姨/)
  assert.equal(replayJournal(work('all').filter(a=>a.field!=='call')).step,'meeting')
})
test('通道回音、实际发号和复盘问题分别依据本轮的时间与结果',()=>{
  assert.equal(replayJournal([...meeting,request('query')]).minute,48)
  assert.equal(replayJournal([...meeting,request('all')]).minute,43)
  assert.match(familyVoice('query',true),/检查室/)
  assert.match(familyVoice('all',true),/进去前电话/)
  assert.match(familyVoice('all',false),/没拿到号/)
  assert.match(reflectionPrompt('query',false),/没赶上/)
  assert.match(reflectionPrompt('hold',false),/承诺/)
})
test('打开全部材料和反复提交不能替代标记、证据关联、受理核对、验收分工或迁移',()=>{
  const skip = actions=>actions.filter(a=>!['mark','verify'].includes(a.type))
  assert.equal(replayJournal(skip(initial)).step,'lobby')
  const wrong = replayJournal([...initial,...skip(evidence),...verify(0,1,0,0),next])
  assert.equal(wrong.step,'system')
  assert.deepEqual(wrong.retries,['system'])
  assert.equal(replayJournal([...work('query'),...skip(clinic(0))]).outcome,undefined)
  assert.equal(replayJournal([...work('query'),...skip(deploy),...finish]).accepted,false)
  const ready = [...work('query'),...clinic(0),...deploy,...finish]
  const rushed = replayJournal([...ready,...skip(review),{type:'note',text:'1'},next,next])
  assert.equal(rushed.step,'review')
  assert.equal(replayJournal([...ready,...review.filter(a=>a.type!=='note')]).step,'done')
})
test('旧版存档保留已完成的节点，新增的操作必须按新规则核对',()=>{
  const old = [...work('all'),...clinic(0)].filter(a=>!['mark','verify'].includes(a.type))
  const s = replayJournal([...old,visit('lab'),act('fixed'),act('checked'),pick('target',1),act('test')],old.length)
  assert.ok(s.answered)
  assert.deepEqual(s.tests,[])
  assert.equal(s.minute,53)
})
test('独立探索不预填，不能跳过调查，越权与成因分别举证',()=>{
  assert.deepEqual(newShift().picks,{})
  assert.equal(replayJournal([visit('lab'),next]).step,'lobby')
  const s = replayJournal([...initial,...evidence.filter(a=>a.index!==2),next])
  assert.equal(s.step,'system')
  assert.match(missing(s),/证据链/)
  assert.equal(replayJournal([...initial,...evidence,pick('cause',0),next]).confirmed,false)
  const all = replayJournal([...initial,...evidence.filter(a=>a.type!=='cite' && a.type!=='verify'),
    ...[0,1,2,3].map(index=>({type:'cite',index})),act('verify'),next])
  assert.equal(all.step,'system')
  assert.deepEqual(all.evidence,[0,1])
  assert.equal(replayJournal([...initial,...evidence,next]).step,'meeting')
})
test('只认交班前的凭证，等待第二份时锁定已有安排或暂缓',()=>{
  assert.equal(replayJournal([...meeting,plan('all')]).path,undefined)
  const late=replayJournal([...meeting,request('all'),request('query'),plan('query'),plan('all')])
  assert.equal(late.path,'hold')
  assert.equal(late.minute,50)
  const chosen=replayJournal(work('query',[request('all'),plan('all')]))
  assert.equal(chosen.step,'work')
  assert.equal(chosen.path,'query')
})
for(const path of ['query','all','hold']){
  test('独立结案、复盘与重演 · '+path,()=>{
    const actions=[...work(path),...clinic(path==='hold'?1:0),...deploy,...finish,...review]
    const s = replayJournal(actions)
    assert.equal(s.step,'done')
    assert.equal(s.outcome,path==='hold'?'relief':'retained')
    assert.equal(s.issuedAt,53)
    assert.equal(s.reports.length,1)
    const again=advance(s,act('replay'))
    assert.equal(again.step,'meeting')
    assert.deepEqual(again.receipts,[])
    assert.deepEqual(again.reports,s.reports)
    assert.equal(again.picks.first,0)
    assert.equal(again.picks.impact,undefined)
    assert.equal(advance(again,act('restart')).reports.length,1)
  })
}
test('先复测再办仍赶得上，退回补测后恰好 18:00 只能登记复核',()=>{
  const first=[...work('query'),...deploy]
  const ok=replayJournal([...first,...finish,...clinic(0),...review])
  assert.equal(ok.step,'done')
  assert.equal(ok.issuedAt,57)
  const retry=[...first,act('test'),...finish]
  const late=replayJournal(retry)
  assert.equal(late.minute,57)
  assert.ok(passed(late))
  assert.equal(canIssue(late),false)
  const refused=replayJournal([...retry,...clinic(0)])
  assert.equal(refused.outcome,undefined)
  const final=replayJournal([...retry,...clinic(1),...review])
  assert.equal(final.step,'done')
  assert.equal(final.issuedAt,60)
  assert.equal(final.outcome,'relief')
  const text = reportText(final.reports[0],0)
  for(const word of ['18:00 转线下应急复核','E2 服务回传联','E3 归属与授权','首次复测缺少归属与授权校验','答复家属　未发号','答复市民甲','职业伦理','行动时间线']) assert.ok(text.includes(word),word)
})
test('查看材料、读提示和重复办理不扣时，不允许冒充经办人承诺结果',()=>{
  const start=[...work('all'),...see('clinic'),...verify(1)]
  const pending=replayJournal([...start,pick('advice',2),act('handle'),act('hint')])
  assert.equal(pending.minute,50)
  assert.equal(pending.outcome,undefined)
  const s=replayJournal([...start,...clinic(0),act('handle'),act('answer'),next])
  assert.equal(s.minute,53)
  assert.equal(s.step,'work')
  assert.equal(s.log.filter(l=>l.includes('医保岗 ·')).length,1)
})
