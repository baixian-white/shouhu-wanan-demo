import {useEffect, useRef, useState} from 'react'
import {ArrowRight, BookOpen, RotateCcw, SkipForward} from 'lucide-react'
import {createFinale} from './world/finale'
import './finale.css'

const shots=[
  {start:0,still:0.6,lines:['下午五点半，窗口的三份申请，','牵着三个家庭。']},
  {start:5,still:4.55,lines:['老周为一个素不相识的人，','停下了脚步。']},
  {start:10,still:11.6,lines:['将来，你写下的一行代码，','也会守护许多你叫不出名字的人。']},
  {start:16,still:21,lines:['眼前的万家灯火，','正是国家安全所要守护的平凡生活。']},
  {start:23,still:25,lines:[]},
]
type Props={booked:boolean;helped:boolean;paused:boolean;back:()=>void;archive:()=>void}

export default function Finale({booked,helped,paused,back,archive}:Props) {
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [index,setIndex]=useState(0)
  const [flat,fallback]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null)
  const veil=useRef<HTMLDivElement>(null)
  const root=useRef<HTMLElement>(null)
  const clock=useRef({time:0,shot:0,dirty:true})
  const frozen=useRef(paused)
  frozen.current=paused
  const last=shots.length-1
  function seek(i:number){
    clock.current={time:shots[i].start,shot:i,dirty:true}
    setIndex(i)
    root.current?.focus({preventScroll:true})
  }
  const next=()=>seek(Math.min(last,clock.current.shot+1))
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(media.matches)
    media.addEventListener('change',change)
    const key=(e:KeyboardEvent)=>{
      if(frozen.current||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
      if(e.code==='Escape'&&clock.current.shot<last){e.preventDefault();seek(last)}
      if(e.code!=='Space'||e.target instanceof HTMLElement&&e.target.closest('button'))return
      e.preventDefault()
      if(clock.current.shot<last)next()
    }
    window.addEventListener('keydown',key)
    root.current?.focus({preventScroll:true})
    return ()=>{
      window.removeEventListener('keydown',key)
      media.removeEventListener('change',change)
    }
  },[])
  useEffect(()=>{
    const element=canvas.current!
    let view:ReturnType<typeof createFinale>|undefined
    let frame=0,previous=0
    function lost(){
      cancelAnimationFrame(frame)
      fallback(true)
    }
    element.addEventListener('webglcontextlost',lost)
    const observer=new ResizeObserver(()=>{
      view?.resize()
      clock.current.dirty=true
    })
    function tick(now:number){
      frame=requestAnimationFrame(tick)
      const c=clock.current
      if(frozen.current||document.hidden){previous=0;return}
      if(!c.dirty&&(reduced||c.shot===last&&now-previous<1000/24))return
      const dt=previous&&!c.dirty?Math.min(.25,(now-previous)/1000):0
      previous=now
      if(!reduced)c.time+=dt
      if(c.shot<last&&c.time>=shots[c.shot+1].start)setIndex(++c.shot)
      const time=reduced?shots[c.shot].still:c.time
      c.dirty=false
      // A brief reflection across the glass doors joins two differently scaled sets.
      if(veil.current)veil.current.style.opacity=String(reduced?0:Math.max(0,1-Math.abs(time-6.5)/.47))
      try {view?.draw(time)}catch{lost()}
    }
    clock.current.dirty=true
    if(!flat){
      try{
        view=createFinale(element,booked,helped)
        observer.observe(element)
        frame=requestAnimationFrame(tick)
      }catch{lost()}
    }
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      element.removeEventListener('webglcontextlost',lost)
      view?.dispose()
    }
  },[booked,helped,reduced,flat])
  const done=index===last
  return <section className="civicFinale" ref={root} aria-label="万家灯火" tabIndex={-1}
    data-shot={index} data-still={reduced||flat} inert={paused}>
    <canvas ref={canvas} hidden={flat} aria-label="从政务服务大厅到皖安城夜景"/>
    <div ref={veil} hidden={flat} className="doorGlow"/>
    {!done?<button className="filmAdvance" onClick={next} aria-label="继续寄语" aria-describedby="filmCaption">
      <span className="filmWords" id="filmCaption" aria-live="polite">
        {shots[index].lines.map(line=><span key={line}>{line}</span>)}
      </span>
      <small><span className="tapHint">轻点继续</span><span className="keyHint">空格继续</span></small>
    </button>:<div className="filmEnd">
      <div className="filmTitle" aria-live="polite">
        <h1>守护皖安</h1>
        <p>网络安全为人民，网络安全靠人民。</p>
      </div>
      <div className="filmChoices">
        <button onClick={back}>返回皖安城<ArrowRight/></button>
        <button onClick={archive}><BookOpen/>查看成长档案</button>
        <button onClick={()=>seek(0)}><RotateCcw/>重温寄语</button>
      </div>
    </div>}
    {!done&&<button className="filmSkip" onClick={()=>seek(last)}>跳过<SkipForward/></button>}
  </section>
}
