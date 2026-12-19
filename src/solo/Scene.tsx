import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, PanelRightOpen, Scan, MessageCircle, Check, Crosshair, MapPin, Minus, Plus } from 'lucide-react'
import { rooms } from '../lesson/journey'
import type { SceneControls, SceneState } from '../world/engine'
import type { TargetId } from '../world/scene'
import { clock, passed, phase, received, required, type Shift } from './shift'
import { records, verdicts } from './records'

const dialogue:Partial<Record<TargetId,string>> = {
  citizen:'这就是我刚才查到的。您帮我看看？',
  staff:'家属说，17:45 以后就接不了电话了。',
  security:'先听三方意见，再决定哪条通道能开。',
  business:'上次维护时，大厅还接过急件。',
  engineer:'三件都想办，得等八分钟核验。',
  clerk:'赵师傅快上工了，吴阿姨看不清短信。',
  family:'我能跟爸说，已经排上号了吗？',
  desk:'能先说办好了，晚点补号吗？',
  editor:'验收过了，也得等审批才能上线。',
}
export function SoloScene({ s, active, look, cue, intro, phone, wide, expand, center }: {s:Shift;center:()=>void;wide:boolean;expand:(value:boolean)=>void; phone:boolean; cue?:TargetId; intro:boolean; active?:TargetId; look:(id:TargetId)=>void}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<SceneControls | null>(null)
  const onPick = useRef(look)
  onPick.current = look
  const [status,setStatus] = useState('loading')
  const [markers,showMarkers] = useState(true)
  useEffect(()=>{showMarkers(true)},[s.room])
  const locked = phase(s) >= 2
  const point = active && rooms[s.room].targets.includes(active) ? active : undefined
  const speaker = phone ? 'citizen' : !wide && point && dialogue[point] && point!=='citizen'
    && !(point==='staff' && locked) ? point : undefined
  const canExpand = !intro && !phone
  const replay = s.room==='system' && s.audited && rooms.system.targets.every(id=>s.seen.includes(id))
  const [normal,compare] = useState(false)
  useEffect(()=>compare(false),[s.room])
  const prior = s.reports.at(s.step === 'done' ? -2 : -1)
  const priorPlan = prior?.path
  const config: SceneState = {
    lobbyShot:intro ? 'arrival' : phone ? 'phone' : s.step==='lobby' && !wide && active==='staff' ? 'counter' : undefined,
    focusTarget:!wide && s.room!=='lobby' && !replay ? point : undefined,
    standaloneHall:true, tier:2, selected:'civic', night:false, labels:false, free:false, tray:false, live:true, interactive:true,
    hall:{
      independent:true, view:s.room, active:point,
      playback:replay && normal ? 'normal' : 'incident', time:clock(s.minute), closed:locked, deadline:s.minute === 60,
      outcome:s.outcome || (s.seen.includes('terminal') ? 'review' : 'pending'),
      issued:received(s), queue:!locked || !received(s) ? 3 : s.path === 'all' ? 2 : 0,
      service:!locked || s.minute === 60 || s.path === 'hold' ? 'offline' : s.path === 'query' ? 'limited' : 'emergency',
      verified:!!s.path && s.path !== 'hold', plan:s.path === 'hold' ? undefined : s.path, deferred:s.path === 'hold',
      decided:locked, priorDeferred:priorPlan === 'hold', confirmed:s.confirmed, parameters:s.fixed, authorization:s.checked, passed:passed(s),
      attempt:s.tests.at(-1) === 1 ? 'parameters' : s.tests.at(-1) === 2 ? 'authorization' : '',
      previous:prior && priorPlan && priorPlan !== 'hold' ? {plan:priorPlan, verified:true, verdict:verdicts[prior.outcome]} : null,
      inquiry:{ inspected:s.seen.filter(id=>rooms.system.targets.includes(id)).map(id=>rooms.system.targets.indexOf(id)),
        phase:s.confirmed ? 'confirmed' : replay ? 'incident' : 'boundary' },
    }
  }
  const current = useRef(config)
  current.current = config
  useEffect(()=>{
    let gone = false
    const fail = () => { if (!gone) setStatus('failed') }
    import('../world/engine').then(({mountWorld})=>{
      if (gone) return
      scene.current = mountWorld(host.current!, current.current, false, ()=>{}, id=>onPick.current(id),
        ()=>setStatus('ready'),fail)
    }).catch(fail)
    return ()=>{ gone=true; scene.current?.dispose(); scene.current=null }
  },[])
  useEffect(()=>{scene.current?.set(config)})
  const labelStyle = (id:TargetId)=>{
    const optional = required[s.room].length>0 && !required[s.room].includes(id)
    const quiet = !wide && id!==cue && (s.seen.includes(id) || optional)
    return ['hotspot',id===speaker && 'sSpeaking',quiet && 'sQuiet',id===cue && 'sCue',
      point===id ? 'focused' : s.seen.includes(id) && 'marked'].filter(Boolean).join(' ')
  }
  return <section className="soloView" aria-label="现场">
    <div className={'world soloWorld'+(intro?' sArrival':phone?' sReadingPhone':!markers?' sNoMarkers':'')} data-room={s.room} ref={host}>
      <canvas aria-label={rooms[s.room].title}/><div className="veil"/>
      {status === 'ready' || <div className="soloFallback">{status === 'loading' ? '正在进入现场…' : '三维画面暂不可用，可通过调查面板查看全部材料。'}</div>}
      {speaker && <div key={s.room} className={s.room==='meeting'?'sVoice sFloor':'sVoice speakerBubble'}
        data-speaker={s.room==='meeting'?undefined:speaker} aria-hidden="true">
        <b>{phone ? '市民甲' : records[speaker][0]}</b>
        <p>{speaker==='family' && s.outcome ? '那我现在办好了吗？' : dialogue[speaker]}</p>
      </div>}
      {rooms[s.room].targets.map((id,i)=>id==='reserve' && s.step!=='meeting' ? null :
        <button key={id} className={labelStyle(id)}
          data-target={id} aria-label={'现场 · '+records[id][0]} title={records[id][0]} onClick={()=>look(id)}>
          {intro && id==='citizen' ? <MessageCircle size={19}/> : s.seen.includes(id) ? <Check size={16}/> : i+1}<span>{intro && id==='citizen'?'市民甲在求助':records[id][0]}</span>
        </button>)}
    </div>
    <div className="soloPlace"><MapPin size={18}/>{rooms[s.room].title}</div>
    {canExpand && (status==='ready' || wide) && <div className="sViewModes">
      <button aria-label={markers?'隐藏标记':'显示标记'} title={markers?'隐藏标记':'显示标记'} onClick={()=>showMarkers(!markers)}>
        {markers ? <Eye size={18}/> : <EyeOff size={18}/>}
      </button>
      <button onClick={()=>expand(!wide)} aria-expanded={wide}>
        {wide ? <PanelRightOpen size={17}/> : <Scan size={17}/>}{wide?'返回任务':'全景'}
      </button>
    </div>}
    {replay && status==='ready' && <div className="sReplay" aria-label="回传对照">
      <button aria-pressed={normal} onClick={()=>compare(true)}>正常回传</button>
      <button aria-pressed={!normal} onClick={()=>compare(false)}>Q17 回传</button>
    </div>}
    {status === 'ready' && <div className="soloZoom">
      <button aria-label="放大" onClick={()=>scene.current?.zoom(.8)}><Plus size={18}/></button>
      <button aria-label="缩小" onClick={()=>scene.current?.zoom(1.25)}><Minus size={18}/></button>
      <button aria-label="居中" onClick={()=>{center();scene.current?.reset()}}><Crosshair size={18}/></button>
    </div>}
  </section>
}
