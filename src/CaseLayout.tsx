import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft, BookOpen, BookOpenCheck, Check, ChevronDown, Clock3, Focus, History, Maximize,
  ListFilter, Minus, PanelRightClose, PanelRightOpen, Pause, Plus, Radio, UserRound, X,
} from 'lucide-react'
import { editionName } from './round'

export function EditionBadge() {
  return <b className="editionBadge demo">{editionName}</b>
}

export function PhaseProgress({ labels, step }: { labels: string[]; step: number }) {
  return <div className="progress" aria-label="课堂进度">
    {labels.map((label, i) => <span key={label} className={i < step ? 'done' : i === step ? 'current' : ''}
      aria-current={i === step ? 'step' : undefined}>
      <b>{i < step ? <Check size={12} /> : i + 1}</b>{label}
    </span>)}
  </div>
}

type HeaderProps = {
  chapter: string; title: string; person: string; locked: boolean; paused: boolean
  back: () => void; change: (person: string) => void; archive: () => void; children: ReactNode
}

export function CaseHeader({ chapter, title, person, locked, paused, back, change, archive, children }: HeaderProps) {
  return <header className="aiHeader" inert={paused}>
    <button className="icon" title="返回皖安城" aria-label="返回皖安城" onClick={back}><ArrowLeft size={18} /></button>
    <img src="./wan.svg" alt="" />
    <div className="aiName"><small>守护皖安 · {chapter}</small><h1>{title}</h1></div>
    {children}
    <EditionBadge />
    <label className="aiPerson" title={locked ? '个人判断已封存' : '守护者代号'}>
      <UserRound size={16} /><select value={person} aria-label="守护者代号" disabled={locked || paused}
        onChange={e => change(e.target.value)}>
        {Array.from({length: 30}, (_, i) => <option key={i}>{`WA-${String(i + 1).padStart(2, '0')}`}</option>)}
      </select>{!locked && <ChevronDown size={15} />}
    </label>
    <button className="soft" aria-label="成长档案" title="成长档案" onClick={archive}>
      <BookOpenCheck /><span>成长档案</span>
    </button>
  </header>
}

export function BoardTop({ time, phase, read, children }: {
  time: string; phase: string; read: () => void; children?: ReactNode
}) {
  return <div className="aiBoardTop">
    <strong><Clock3 size={15} />{time} · {phase}</strong>
    {children}
    <button onClick={read} aria-haspopup="dialog"><BookOpen size={16} />随案资料</button>
  </div>
}

export function EventRecap({ open, children }: { open: boolean; children: ReactNode }) {
  return <details className="aiRecap" open={open}>
    <summary><h2><History size={21} aria-hidden="true" />事件回溯<ChevronDown size={17} aria-hidden="true" /></h2></summary>
    {children}
  </details>
}

export function SceneTools({ collapsed, toggle, zoom, reset }: {
  collapsed: boolean; toggle: () => void; zoom: (factor: number) => void; reset: () => void
}) {
  const label = collapsed ? '展开工作台' : '收起工作台'
  return <>
    <div className="aiTools float">
      <button title={label} aria-label={label} onClick={toggle}>
        {collapsed ? <PanelRightOpen /> : <PanelRightClose />}
      </button>
      <button title="放大" aria-label="放大" onClick={() => zoom(0.8)}><Plus /></button>
      <button title="缩小" aria-label="缩小" onClick={() => zoom(1.25)}><Minus /></button>
      <button title="全景" aria-label="全景" onClick={reset}><Focus /></button>
      {document.fullscreenEnabled && <button title="切换全屏" aria-label="切换全屏" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void document.documentElement.requestFullscreen()
      }}><Maximize /></button>}
    </div>
    <small className="aiWatermark"><Radio size={14} />教学模拟数据</small>
  </>
}

export function SceneObjects<Id extends string>({ items, active, select }: {
  items: { id: Id; name: string; marked: boolean; disabled?: boolean }[]
  active?: Id; select: (id: Id) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const key = items.map(item => item.id).join(':')
  useEffect(() => setOpen(false), [key])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  return <div className="objectPicker" ref={box} onKeyDown={e => {
    if (open && e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      box.current?.querySelector('button')?.focus()
    }
  }} onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
  }}>
    <button className="float" title="现场对象" aria-label="现场对象" aria-expanded={open}
      onClick={() => setOpen(!open)}><ListFilter size={18} /></button>
    {open && <div className="float objectList" role="group" aria-label="现场对象">
      {items.map(({ id, name, marked, disabled }) => (
        <button key={id} data-object={id} aria-pressed={id === active}
          onClick={() => { setOpen(false); select(id) }} disabled={disabled}>
          {name}{marked && <Check size={14} />}
        </button>
      ))}
    </div>}
  </div>
}

export function Paused() {
  return <div className="aiPaused" role="status"><Pause size={20} />课堂暂停，等待教师继续</div>
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = box.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={box} className="aiModal" aria-label={title}
    onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}
    onCancel={e => { e.preventDefault(); close() }}>
    <header><strong>{title}</strong><small>教学模拟数据</small>
      <button className="icon" aria-label="关闭" title="关闭" onClick={close}><X size={18} /></button>
    </header>
    <div className="aiModalBody">{children}</div>
  </dialog>
}
