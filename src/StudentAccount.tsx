import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { Modal } from './CaseLayout'

type Props={
  name:string
  id:string
  phase:string
  logout:()=>Promise<void>
}

export function StudentAccount({name,id,phase,logout}:Props){
  const [open,toggle]=useState(false)
  const [dialog,show]=useState<'info'|'logout'>()
  const [busy,setBusy]=useState(false)
  const [error,warn]=useState('')
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!open)return
    const outside=(e:Event)=>{
      if(!root.current?.contains(e.target as Node))toggle(false)
    }
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape')return
      e.stopPropagation()
      toggle(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    window.addEventListener('keydown',escape,true)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
      window.removeEventListener('keydown',escape,true)
    }
  },[open])
  function choose(next?:'info'|'logout'){
    toggle(false)
    warn('')
    show(next)
    trigger.current?.focus()
  }
  async function leave(){
    setBusy(true)
    warn('')
    try{await logout()}
    catch{
      warn('退出未完成，请检查网络后重试。')
      setBusy(false)
    }
  }
  return <div ref={root} className="studentAccount">
    <button ref={trigger} className="accountName" aria-expanded={open} onClick={()=>toggle(!open)}>
      <UserRound size={17}/><span>{name}</span><ChevronDown size={15}/>
    </button>
    {open&&<div className="accountList">
      <button onClick={()=>choose('info')}><UserRound size={17}/>个人信息</button>
      <button onClick={()=>choose('logout')}><LogOut size={17}/>退出登录</button>
    </div>}
    {dialog&&<Modal title={dialog==='info'?'个人信息':'退出登录'} close={busy?undefined:()=>choose()}>
      {dialog==='info'?<dl>
        <dt>姓名</dt><dd>{name}</dd>
        <dt>学号</dt><dd>{id}</dd>
        <dt>学习进度</dt><dd>{phase}</dd>
      </dl>:<>
        <p>退出 {name} 的账号？</p>
        <p>已保存的进度会保留。下次用原学号和姓名进入这堂课，就能接着完成。</p>
        {error&&<p role="alert">{error}</p>}
        <div className="accountActions">
          <button className="soft" disabled={busy} onClick={()=>choose()}>取消</button>
          <button className="primary" disabled={busy} onClick={leave}>{busy?'正在退出…':'确认退出'}</button>
        </div>
      </>}
    </Modal>}
  </div>
}
