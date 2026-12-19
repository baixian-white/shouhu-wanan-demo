import {useEffect, useRef, useState} from 'react'
import {Clock3, MessageCircle} from 'lucide-react'
import {getService, type RecordReply} from './lesson'
import type {Round} from './round'
import {patrol, type PatrolState} from './world/patrol'
import {Talk} from './Talk'
import './arrival.css'
import './field.css'

type Beat='wait'|'wu'|'read'|'note'|'call'|'run'|'zhou'|'privacy'|'answer'|'thanks'|'follow'|'handover'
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
  const config:PatrolState={
    room:'lobby',hall:{...getService(s),walking:true,view:'lobby',time:'18:00'},
    stop:waiting?'wu':undefined,frozen:paused,locked:!waiting,
    closing:waiting?'wait':beat==='run'?'run':beat==='note'||beat==='call'?'note':beat==='wu'||beat==='read'?'wu':'zhou',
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
  const status=independent?'材料已收，办理进度由医保窗口通知。':'材料已留档，等窗口复核后回电。'
  const lines:Partial<Record<Beat,[string,string,string,Beat]>>={
    wu:['吴阿姨',s.decision?.plan==='all'&&s.receipt?'刚才那个窗口开了，姑娘她爸的事有人接了吧？我这条短信，能再帮我念念吗？':'刚才问谁还有事，我没好意思举手。我把字放到最大了，还是看不清。这是叫我明天再来吗？','看看她的短信','read'],
    note:['吴阿姨','我还以为明天又得坐头班车呢。对了，赵师傅赶着去上工，在纸背上写了几行字，托我交给你。','翻过纸条','call'],
    zhou:['老周','我刚才走到门口，又折回来了。有句话，还是得问问你。','听老周说完','privacy'],
    privacy:['老周','我刚给老伴打电话，她问了我一句，我没答上来。今天我能看见人家的，那我的信息，别人也能看到吗？','回答老周','answer'],
    thanks:['老周','我不是催你现在就给个准话。我就想知道，今天要是我没折回来问，查清了，会有人告诉我吗？','接过老周的回电请求','follow'],
  }
  const questions:Partial<Record<Beat,Question>>={
    read:{
      ask:'吴阿姨把手机递给你。你怎么跟她说？',
      record:'医保窗口来信　'+status,
      choices:[
        ['我再把短信转给您一次。','吴阿姨收到了短信。她为什么还坐在这里？'],
        [independent?'我念给您听。材料收到了，等窗口通知进度。':'我念给您听。材料留好了，等窗口复核后给您打电话。'],
        ['您明早再来一趟，带齐材料重新排队。','短信里要求她重新交材料了吗？'],
      ],action:'念给吴阿姨听',next:'note',
    },
    call:{
      ask:independent?'赵师傅的材料已接收，纸条夹在回执背面':'赵师傅留下的纸条',
      record:'“我六点进车间，手机锁柜里。明早八点半下班能接电话。要是得再跑一趟，我好提前跟人换班。”',
      choices:[
        ['把明早八点半写进交班簿，请王姐核对进度后回电。'],
        ['现在拨一次，没人接就记作已通知。','他已经进车间了。什么时候他能接到电话？'],
        ['告诉他已经办好了，省得他换班。',independent?'当班记录只确认通道能接他的材料，哪里写了已办结？':'他的申请还在等复核，怎么才能让他少跑一趟？'],
      ],action:'写入明早的交班簿',next:'run',
    },
    follow:{
      ask:'老周在门口停了下来。你怎么安排？',
      record:'交班簿里只记了查询异常。老周愿意留下电话，核查结果由值班岗跟进。',
      choices:[
        ['给您一个值班电话，过几天您自己打来问。','老周把号码抄在纸上。“我还得从头跟下一班解释一遍吗？”'],
        ['经您同意，我把回电请求交给值班岗。查清后，他们会主动联系您。'],
      ],action:'记下回电请求',next:'handover',
    },
    answer:{
      ask:'你准备怎么回答老周？',
      record:'值班记录只核对了老周这一次查询。其他人的查询还在核查。',
      choices:[
        ['已经修好了，之前也没人看到过您的记录。','复测能说明修复后的结果。以前的查询记录都查完了吗？'],
        ['您能看到别人，别人肯定也看过您的。','老周看到了别人，能证明别人也看到过他吗？'],
        ['我们查到了您这次多收到一条。您的记录有没有被别人看过，还得查清楚再给您回话。'],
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
    {beat==='handover'&&<section className="fieldLine storySpeech">
      <b>交班簿 · 新增两通回电</b>
      <p>明早八点半，王姐给赵师傅回电。核查有了结果，值班岗再联系老周。</p>
      {s.replies?.father&&<p>医院转来的那一页，陈建国的名字旁多了一行字：“请联系本人，给他留一份大字说明。”</p>}
      <p>{independent?'吴阿姨听完短信，总算放心了。陈晓雨陪父亲进检查室时，还不知道材料能不能接。':s.receipt?'陈晓雨在检查前就接到了电话。赵师傅也赶时间，却一直没开口催。':s.decision?.plan==='query'?'综合门户复验没通过。三份材料都在等复核。下次停机，哪个入口能独立接件？':'三份材料都在等复核。陈晓雨等着医保窗口回电，吴阿姨也在等。'}</p>
      <button onClick={finish}>进入复盘中心</button>
    </section>}
  </section>
}
