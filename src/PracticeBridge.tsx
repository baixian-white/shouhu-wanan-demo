import { useEffect, useRef, useState } from 'react'
import { Check, MonitorCheck } from 'lucide-react'
import { Modal } from './CaseLayout'
import { createSession, practiceBase, readReply, type PracticeContext, type PracticeSession } from './practiceProtocol'
import './practiceBridge.css'

type Props = PracticeContext & {
  labels: string[]
  current: number
  locked?: string
  adopt: (mask: number) => void
}

function PracticeBridge({ labels, current, locked, adopt, ...context }: Props) {
  const [session, setSession] = useState<PracticeSession | null>()
  const [proposal, setProposal] = useState<number>()
  const iframe = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    if (!session) return
    let closing: number | undefined
    function receive(event: MessageEvent) {
      const frame = iframe.current?.contentWindow
      if (!session || !frame || closing !== undefined) return
      const reply = readReply(session, frame, event)
      if (reply === null) return
      if (reply === 'close') return setSession(undefined)
      frame.postMessage({ type: 'wanan:practice-ack:v1', run: session.run }, session.origin)
      setProposal(reply)
      // Leave the frame mounted until its queued acknowledgement can be delivered.
      closing = window.setTimeout(() => setSession(undefined), 80)
    }
    window.addEventListener('message', receive)
    return () => {
      window.removeEventListener('message', receive)
      window.clearTimeout(closing)
    }
  }, [session])

  return <div className="practiceBridge">
    <button className="primary practiceLaunch" aria-haspopup="dialog"
      onClick={() => setSession(createSession(practiceBase(), context, location.origin))}>
      <MonitorCheck/>进入实战平台
    </button>
    {session === null && <span role="alert">实战平台地址或守护者代号无效</span>}
    {session && <Modal title={`攻防实战 · 案 ${context.caseId} · 方案 ${context.plan}`} close={() => setSession(undefined)}>
      <iframe ref={iframe} className="practiceFrame" title="实战平台" src={session.href} referrerPolicy="origin"/>
    </Modal>}
    {proposal !== undefined && <div className="practiceProposal" role="status">
      <span>带回方案：{labels.filter((_, i) => proposal & (1 << i)).join('、') || '未开启防线'}</span>
      {locked ? <span>{locked}</span> : proposal === current ? <span><Check size={15}/>与现场配置一致</span> :
        <button className="soft" onClick={() => adopt(proposal)}><Check/>采纳防线配置</button>}
    </div>}
  </div>
}

export default PracticeBridge
