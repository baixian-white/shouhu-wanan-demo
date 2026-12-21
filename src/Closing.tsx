import {useEffect, useRef, useState} from 'react'
import {Clock3, MessageCircle, NotebookPen} from 'lucide-react'
import {getService, type RecordReply} from './lesson'
import type {Round} from './round'
import {patrol, type PatrolState} from './world/patrol'
import {eveningMessage,shiftReflection} from './lesson/shiftReflection'
import {Talk} from './Talk'
import './arrival.css'
import './field.css'

type Beat='wait'|'wu'|'read'|'readDone'|'message'|'clerk'|'note'|'call'|'run'|'zhou'|'report'|'privacy'|'answer'|'thanks'|'follow'|'handover'
type Choice=[string,string?]
type Question={ask:string;record:string;choices:Choice[];next:Beat;action:string}

function Answer({question,record,advance}:{question:Question;record:(label:string)=>void;advance:(beat:Beat)=>void}){
  const [picked,choose]=useState<number>()
  const feedback=picked===undefined?undefined:question.choices[picked][1]
  return <section className="fieldLine doorstep" aria-label={question.ask}>
    <b>{question.ask}</b>
    <p>{question.record}</p>
    {question.choices.map(([label],i)=><button key={label} aria-pressed={picked===i}
      onClick={()=>{choose(i);record(label)}}>{label}</button>)}
    <div aria-live="polite">
      {feedback&&<p role="status">{feedback}</p>}
      {picked!==undefined&&!feedback&&<button onClick={()=>advance(question.next)}>{question.action}</button>}
    </div>
  </section>
}

export default function Closing({r,blocked,finish,record}:{r:Round;record:RecordReply;blocked:boolean;finish:()=>void}){
  const s=r.lesson
  const [beat,move]=useState<Beat>('wait')
  const [flat,fallback]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null),marker=useRef<HTMLButtonElement>(null)
  const scene=useRef<ReturnType<typeof patrol>|undefined>(undefined)
  const paused=blocked||s.paused
  const independent=s.decision?.plan==='query'&&s.decision.verified
  const waiting=beat==='wait'
  const booked=!!s.hall?.bookedCall
  const helped=!!s.hall?.readNotice
  const config:PatrolState={
    room:'lobby',hall:{...getService(s),walking:true,view:'lobby',time:'18:00'},
    stop:waiting?'wu':undefined,frozen:paused,locked:!waiting,
    closing:waiting?'wait':beat==='run'?'run':
      beat==='clerk'&&!booked?'empty':beat==='message'||beat==='clerk'||beat==='readDone'?'wu':
      beat==='note'||beat==='call'?(booked?'wu':'note'):
      beat==='wu'||beat==='read'?'wu':'zhou',
    arrive:()=>move('wu'),caughtUp:()=>move('zhou')
  }
  const current=useRef(config)
  current.current=config
  const approach=()=>{if(!paused&&waiting)flat?move('wu'):scene.current?.approach()}
  useEffect(()=>{
    try{
      scene.current=patrol(canvas.current!,marker.current!,()=>current.current)
      return ()=>scene.current?.dispose()
    }catch{fallback(true)}
  },[])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)approach()
    }
    if(flat&&beat==='run'&&!paused)move('zhou')
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  const ending=shiftReflection(s)
  const questionRef=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(beat==='handover')questionRef.current?.focus({preventScroll:true})
  },[beat])
  const status=independent?'材料已收，办理进度由医保窗口通知。':'材料已留档，等窗口复核后回电。'
  const afterReading=helped?'哎，放这么大我就能看清了！下回我自己来。':'那明早就不用赶头班车了。'
  const evening=eveningMessage(s)
  const lines:Partial<Record<Beat,[string,string,string,Beat]>>={
    wu:['吴阿姨',helped?(s.hall?.heardStory?'刚才你一走，我又收到一条。你教我怎么把字放大吧，我想自己念一遍。':'你看，又来了一条。这个字还能再放大点儿吗？下回我就能自己看了。'):s.hall?.heardLedger?'刚才跟你说蓝皮本子那会儿，我就在看这条短信。你帮我念念，是让我明天再来吗？':'小同志，耽误你一分钟。刚才看你们忙，我没好意思问。你帮我念念，这短信是叫我明天再来吗？','看看她的短信','read'],
    readDone:['吴阿姨',afterReading,'查看值班手机','message'],
    message:['陈晓雨 · 发给窗口的消息',evening.message,'问问王姐','clerk'],
    clerk:['王姐 · 电话里',evening.clerk,'听吴阿姨说','note'],
    note:['吴阿姨',evening.neighbor,booked?'核对回电安排':'翻过纸条','call'],
    zhou:['老周','我都走到门口了，想起来还有件事。刚才那个人，他知道我看见他的记录了吗？','回应老周','report'],
    report:['我',s.replies?.father?'我们刚跟他当面说过了。您还惦记着他呢。':'这事我们会跟他本人说清楚。您还惦记着他呢。','听老周说完','privacy'],
    privacy:['老周','我也是替自己问。刚才老伴打电话来，问我“那你的记录，别人看见没？”我都不知道怎么回她。','回答老周','answer'],
    thanks:['老周','那我再多问一句。今天我要是没折回来，你们查清了，也会给我打电话吗？','跟老周约好怎么联系','follow'],
  }
  const questions:Partial<Record<Beat,Question>>={
    read:helped?{
      ask:'吴阿姨想自己读通知。你怎么帮她？',
      record:'医保窗口来信　'+status,
      choices:[
        ['以后看不清就来窗口，我给您念。','吴阿姨说：“我来一趟得坐一个多小时的车。你教教我吧。”'],
        ['咱们到旁边去。您拿着手机，我教您把字放大。您自己试试？'],
        ['我给您开个外放，让手机念出来。','吴阿姨把手机收了回去。“这里人多，我不想让别人听见。”'],
      ],action:'陪她试一遍',next:'readDone',
    }:{
      ask:'吴阿姨把手机递给你。你怎么跟她说？',
      record:'医保窗口来信　'+status,
      choices:[
        ['那我再给您发一遍短信。','吴阿姨把手机举到眼前。“收是收到了，就是看不清呀。”'],
        [independent?'我给您念念。材料收到了，有进展窗口会通知您。明早不用特意跑一趟。':'我给您念念。材料都留着呢，窗口核对好就给您打电话。明早不用特意过来。'],
        ['明早您带上材料，早点儿来排队吧。','吴阿姨停了停。“我今天交的那份，你们没收到吗？”'],
      ],action:'念给吴阿姨听',next:'readDone',
    },
    call:booked?{
      ask:'王姐还在电话那头。赵师傅这事，你怎么跟她交接？',
      record:'交班簿　明早八点半回电 · 经办人和回电结果两栏都空着。',
      choices:[
        ['时间我写上了，明早谁有空谁就打吧。','王姐拿起笔。“那经办人这一栏，我写谁？”'],
        ['王姐，明早八点半您给赵师傅打吧。先查查办到哪儿了，打完把结果记在这儿，行吗？'],
        ['我们都约好了，先勾上“已通知”吧。','王姐看了看表。“他刚上班呢，谁跟他说过结果了？”'],
      ],action:'和王姐交接',next:'run',
    }:{
      ask:'赵师傅留下的纸条',
      record:'“我六点进车间，手机得锁在柜子里。麻烦明早八点半再打。要是还得来一趟，我好找人换班。”',
      choices:[
        ['把时间记下来，请王姐查好进度，明早八点半给他打电话。'],
        ['现在打一次，没人接就记成“已通知”。','王姐指着纸条。“他这会儿接得着吗？”'],
        ['给他发条短信说办好了，省得他换班。',independent?'当班记录只确认通道能接他的材料，哪里写了已办结？':'他的申请还在等复核，怎么才能让他少跑一趟？'],
      ],action:'写入明早的交班簿',next:'run',
    },
    follow:{
      ask:'老周在门口停了下来。你怎么安排？',
      record:'老周的记录里还没有回电安排。他愿意留下电话，核查结果由值班岗跟进。',
      choices:[
        ['我把电话写给您，过几天您打过来问问吧。','老周把号码抄在纸上。“那换个人接，我是不是又得从头说一遍？”'],
        ['会的，哪能让您一趟趟来问。我把这事记进交班簿，查清了给您打。您留哪个号码方便？'],
      ],action:'记下回电请求',next:'handover',
    },
    answer:{
      ask:'你准备怎么回答老周？',
      record:'值班记录只核对了老周这一次查询。其他人的查询还在核查。',
      choices:[
        ['机器修好了，您放心，没人看过您的记录。','复测能说明修复后的结果。以前的查询记录都查完了吗？'],
        ['您能看见别人的，那别人肯定也看过您的。','老周看到了别人，能证明别人也看到过他吗？'],
        ['周叔，您刚才查到两个人的记录，我们核对过了。有没有人看到您的记录，我们还在查。'],
      ],action:'当面答复老周',next:'thanks',
    },
  }
  const line=lines[beat],question=questions[beat]
  return <section className="arrival patrol closing" aria-label="交班后的服务大厅" data-beat={beat} inert={paused}>
    <canvas ref={canvas} tabIndex={0} aria-label="政务大厅三维场景"/>
    <div className="arrTime"><Clock3 size={18}/>18:00 <span>政务服务大厅 · 已停止发号</span></div>
    <button ref={marker} hidden={!waiting} className="arrTarget" aria-label="走到吴阿姨身边" onClick={approach}>
      <MessageCircle/><kbd>E</kbd>走到吴阿姨身边
    </button>
    {waiting&&<div className="arrHint shiftHint">窗口的卷帘已经落下。吴阿姨把手机举到眼前，又放下了。<small>点击标记或按 E 走近</small></div>}
    {beat==='run'&&<div className="arrHint">“小同志！等一下！”</div>}
    {line&&<Talk key={beat} name={line[0]} line={line[1]} label={line[2]} next={()=>move(line[3])} paused={paused}/>}
    {question&&(beat==='read'||beat==='call'||beat==='answer'||beat==='follow')&&<Answer key={beat} question={question} record={line=>record(beat,line)} advance={move}/>}
    {beat==='handover'&&<div className="shiftShade">
      <section className="shiftCard" ref={questionRef} tabIndex={-1} role="dialog" aria-labelledby="shiftTitle" aria-describedby="shiftMoment shiftReflection">
        <header id="shiftTitle"><NotebookPen size={22}/>18:00 · 合上交班簿</header>
        <p id="shiftMoment">{ending.moment}</p>
        <blockquote id="shiftReflection">{ending.reflection}</blockquote>
        <button className="primary" onClick={finish}>进入复盘中心</button>
      </section>
    </div>}
  </section>
}
