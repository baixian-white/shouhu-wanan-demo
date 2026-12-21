import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eveningMessage } from '../src/lesson/shiftReflection.ts'
import { canShowPairs, discussion, pairedResults } from '../src/lesson/perspective.ts'
import { screenView } from '../src/liveSummary.ts'
import { newRound } from '../src/round.ts'
import { editRoster } from '../server/attendance.mjs'

test('晓雨的消息只提父亲手里的单子，王姐和吴阿姨按交班记录接话',()=>{
  for(const receipt of [null,{id:'M04-01'}]){
    for(const hall of [{},{heardShift:true},{heardShift:true,bookedCall:true}]){
      const {message,clerk,neighbor}=eveningMessage({hall,receipt})
      assert.match(message,/给我让位置的那个叔叔/)
      assert.match(message,receipt?/受理单/:/复核单/)
      assert.doesNotMatch(message,/赵师傅|已经报销/)
      assert.match(clerk,hall.bookedCall?/约好了/:hall.heardShift?/下夜班/:/什么时候走的/)
      if(hall.bookedCall)assert.doesNotMatch(neighbor,/纸条|背面/)
      else assert.match(neighbor,/纸条|背面/)
    }
  }
})
test('只对比配对记录，保留原选择也算完成，投屏没有个人理由或姓名',()=>{
  const people=[{before:0,after:0},{before:1,after:3},{before:0},undefined].map((perspective,i)=>({
    round:newRound(),id:String(i),name:'姓名'+i,perspective:perspective&&{...perspective,why:'个人理由'}
  }))
  const stats=pairedResults(people)
  assert.deepEqual([stats.count,stats.eligible,stats.changed],[2,3,1])
  assert.deepEqual(stats.rows.map(row=>[row.before,row.after]),[[1,1],[1,0],[0,0],[0,1]])
  const room={students:people,step:3,screen:'pairs',roster:[],absent:[]}
  assert.equal(screenView(room,'').pairs,null)
  assert.equal(canShowPairs(people.slice(0,2),2),false)
  assert.equal(canShowPairs(people.slice(0,1),3),false)
  people[2].perspective.after=1
  const view=screenView(room,'')
  assert.equal(view.pairs.count,3)
  assert.doesNotMatch(JSON.stringify(view),/个人理由|姓名|students|perspective/)
  assert.match(discussion(3,3),/改变了选择/)
  assert.match(discussion(0,3),/理由/)
  assert.equal(editRoster(room,{type:'attendance',id:'0',absent:true}).screen,'question')
})
