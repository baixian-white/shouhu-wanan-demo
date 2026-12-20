import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ClipboardCheck, Clock3, RefreshCcw } from 'lucide-react'
import { Modal, Paused } from './CaseLayout'
import { createCampusSession, practiceBase, readCampusReply, type CampusSession } from './practiceProtocol'
import type { PanelProps } from './round'
import './practiceBridge.css'

type Props = Pick<PanelProps, 'r' | 'act'> & { paused: boolean }

export function CivicTransfer({ r, act, paused }: Props) {
  const [session, setSession] = useState<CampusSession | null>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = r.lesson.webReview

  function launch() {
    setStatus('loading')
    setSession(createCampusSession(practiceBase(), location.href))
  }
  useEffect(() => {
    if (!session || status !== 'loading') return
    const timeout = window.setTimeout(() => setStatus('failed'), 12000)
    return () => window.clearTimeout(timeout)
  }, [session, status])
  useEffect(() => {
    if (!session || stage !== 'assigned') return
    const receive = (event: MessageEvent) => {
      const reply = readCampusReply(session, frame.current?.contentWindow ?? null, event)
      if (reply === 'ready') setStatus('ready')
      if (reply === 'complete' && status === 'ready' && !paused) {
        window.removeEventListener('message', receive)
        setSession(undefined)
        act({ type: 'returnWeb' })
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [session, stage, status, paused, act])

  if (stage === 'returned') return <section className="arrBrief civicTransfer" role="status">
    <div>
      <b>校园活动报名复核已完成 · 已回到技术验收室</b>
      <p>李工：“校园那边的记录能说明医保也修好了吗？老周这次查询的复测报告还没发下来。”</p>
    </div>
    <span><Clock3 size={18}/>等教师发放报告</span>
  </section>
  if (stage === 'released') return <section className="arrBrief civicTransfer">
    <div>
      <b>李工 · 医保查询复测报告已送达</b>
      <p>“窗口催着问，老周现在能自己查进度了吗？你看完复测记录和审批栏，给我一句交班结论。”</p>
    </div>
    <button onClick={() => act({ type: 'acceptReport' })} aria-haspopup="dialog">
      查看医保复测报告 <ClipboardCheck size={18}/>
    </button>
  </section>
  return <>
    <section className="arrBrief civicTransfer">
      <div>
        <b>李工 · Web 防护实训任务单</b>
        <p>“我来复测医保系统。你先用校园报名的模拟记录练一下：怎么证明本人能查、别人看不到、查询范围没变？”</p>
        {session === null && <p role="alert">实战平台地址无效，请联系教师。</p>}
      </div>
      <button onClick={launch} aria-haspopup="dialog">
        进入 Web 安全实战平台 <ArrowRight size={18}/>
        <small aria-hidden="true">校园活动报名复核</small>
      </button>
    </section>
    {session && <Modal title="Web 安全实战平台" close={() => setSession(undefined)}>
      <iframe key={session.run} ref={frame} className="practiceFrame" title="Web 安全实战平台"
        src={session.href} referrerPolicy="origin" inert={paused || status !== 'ready'} />
      {paused ? <Paused /> : status !== 'ready' && <div className="campusStatus" role="status">
        {status === 'loading' ? '正在连接校园实训环境…' : <>
          未能连接实战平台，课堂仍在 17:50。
          <button className="primary" onClick={launch}><RefreshCcw size={17}/>重新连接</button>
        </>}
      </div>}
    </Modal>}
  </>
}
