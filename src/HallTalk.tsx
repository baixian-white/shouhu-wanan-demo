import { useState } from 'react'
import type { HallEvent, Lesson } from './lesson'
import { Talk } from './Talk'

type Props={
  who:'wu'|'zhao'
  hall:Lesson['hall']
  note:(key:HallEvent)=>void
  paused:boolean
  leave:()=>void
}

export function HallTalk({who,hall:saved,note,paused,leave}:Props){
  const [recent,remember]=useState<Lesson['hall']>()
  const hall={...saved,...recent}
  function mark(key:HallEvent){
    if(hall[key])return
    remember(previous=>({...previous,[key]:true}))
    note(key)
  }
  const [line,say]=useState<'accounts'|'independent'|'consent'|'notice'|'ledger'|'shift'|'booked'>()
  const wu=who==='wu'
  const name=wu?'吴阿姨':'赵师傅'
  const lines={
    accounts:'我闺女在外地，老说“妈，等我回来给你办”。我以前在厂里管了二十多年账，几百号人的工资都是我算的。',
    independent:'我就想自己把这事办了。总不能我来一趟窗口，她就得请一天假吧？',
    consent:'那就麻烦你了。咱俩往旁边站站，这上头有我的名字。',
    notice:'哦，材料收到了，让我留着回执，等通知。我还当明早又得赶头班车呢。',
    ledger:'有啊。上回电脑也用不了，最右边那个窗口的姑娘拿了个蓝皮本子，把我的事记下了。第二天一早，她就给我打了电话。',
    shift:'我六点上夜班，进车间就得把手机锁柜子里。明早八点半才出来。要是还得来一趟，我得赶紧找人换班。',
    booked:'行，八点半我准接。刚才就怕一进车间你们来电话，没敢走。那我等班车去了。',
  }
  const lastTopic=line==='booked'||(line==='independent'&&hall.heardLedger)||(line==='ledger'&&hall.heardStory)
  const wuReply=!hall.readNotice
    ? hall.heardLedger?'对了，你帮我瞅瞅，这上头写的是明天吗？这几个字我怎么看都看不清。':'没事，你先忙。我把手机拿远点儿，兴许就看清了。'
    : hall.heardStory?'回执我收好了。下回再来短信，我想自己试试。':hall.heardLedger?'上回那姑娘也跟你一样，特意停下来帮我。':'唉，以前自己来办事，哪用得着找人念啊。'
  if(line)return <Talk key={line} name={name} line={lines[line]} paused={paused}
    label={line==='accounts'?'听她说完':lastTopic?'回到大厅':line==='consent'?'轻声念给她听':'继续交谈'}
    next={()=>{
      if(line==='consent'){mark('readNotice');say('notice');return}
      if(line==='accounts'){say('independent');return}
      if(line==='independent')mark('heardStory')
      if(lastTopic)leave()
      else say(undefined)
    }}/>
  return <section className="fieldLine hallTalk" aria-label={'和'+name+'交谈'}>
    <b>{name}</b>
    {wu?<><p>{wuReply}</p>
      {!hall?.readNotice&&<button onClick={()=>say('consent')}>阿姨，要不我帮您念念？</button>}
      {hall.readNotice&&!hall.heardStory&&<button onClick={()=>say('accounts')}>您平时都是一个人来吗？</button>}
      {!hall.heardLedger&&<button onClick={()=>{mark('heardLedger');say('ledger')}}>您以前来办事，也碰上过电脑用不了吗？</button>}
    </>:<><p>{hall?.bookedCall?'班车还没到。明早我一下班就开机，等王姐的电话。':hall?.heardShift?'你看，能不能等我下了班再打？':'刚才那姑娘急着去医院，我让她先办了。没事，你们忙，我再等等。'}</p>
      {!hall?.heardShift&&<button onClick={()=>{mark('heardShift');say('shift')}}>师傅，您看好几回表了，赶时间吧？</button>}
      {hall?.heardShift&&!hall.bookedCall&&<button onClick={()=>{mark('bookedCall');say('booked')}}>那我跟王姐说，明早八点半给您打，行吗？</button>}
    </>}
    <button onClick={leave}>{wu?hall.heardStory&&hall.heardLedger?'好，您收好回执。':'我先去窗口忙了。':hall?.bookedCall?'好，您安心等车。':'我先去窗口问问情况。'}</button>
  </section>
}
