import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'

export function Talk({name,line,next,label,paused,hidden=false}:{name:string;line:string;next:()=>void;label:string;paused:boolean;hidden?:boolean}){
  const [n,type]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches?line.length:0)
  const done=n>=line.length
  useEffect(()=>{
    if(paused||hidden||done)return
    const id=setInterval(()=>type(k=>Math.min(k+1,line.length)),35)
    return ()=>clearInterval(id)
  },[paused,hidden,done,line])
  const proceed=()=>done?next():type(line.length)
  useEffect(()=>{
    if(paused||hidden)return
    function key(e:KeyboardEvent){
      if(e.code!=='Space'||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
      if(e.target instanceof HTMLElement&&e.target.closest('button:not(.arrTalk),textarea,select,input'))return
      e.preventDefault()
      if(!e.repeat)proceed()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  if(hidden)return null
  return <button className="arrTalk" autoFocus onClick={proceed} aria-label={label}>
    <b>{name}</b><span aria-label={line}>{line.slice(0,n)}<i/></span>
    <small><kbd>空格</kbd>{done?label:'显示全文'}<ArrowRight size={17}/></small>
  </button>
}
