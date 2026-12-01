'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import type { ChangeCard } from '@/lib/agent/tools'
import { approveChange, askAssistant, cancelChange, undoAssistantChange } from './actions'

type Msg = { role: 'user' | 'assistant'; content: string; changes?: ChangeCard[]; error?: boolean }
const STORE = 'fq-assistant-chat-v1'

const STARTERS = [
  'What paths do we have, and what is in each one?',
  'Add a step to the funding path about opening a business savings account',
  'Rewrite the lesson in step 3 so it is simpler',
  'Unpublish the funding path for now',
  'Put my newest client on the funding path',
  'Change the main headline on the website',
]

function load(): Msg[] {
  try { const raw = window.localStorage.getItem(STORE); return raw ? (JSON.parse(raw) as Msg[]).slice(-60) : [] } catch { return [] }
}
function save(m: Msg[]) {
  try { window.localStorage.setItem(STORE, JSON.stringify(m.slice(-60))) } catch { /* storage off: chat just won't persist */ }
}

/** What the model sees for earlier turns: the text plus the ids of changes it made, so "undo that" works. */
function toHistory(msgs: Msg[]) {
  return msgs.filter((m) => !m.error).map((m) => ({
    role: m.role,
    content: m.changes?.length ? `${m.content}\n\n[Changes: ${m.changes.map((c) => `${c.id || 'no-id'} ${c.status}: ${c.summary}`).join('; ')}]` : m.content,
  }))
}

export function Chat({ ready, initial }: { ready: boolean; initial?: string }) {
  const router = useRouter()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState(initial ?? '')
  const [pending, start] = useTransition()
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { setMsgs(load()) }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, pending])

  const update = (next: Msg[]) => { setMsgs(next); save(next) }

  const send = (raw?: string) => {
    const content = (raw ?? text).trim()
    if (!content || pending) return
    const next: Msg[] = [...msgs, { role: 'user', content }]
    update(next)
    setText('')
    start(async () => {
      const r = await askAssistant(toHistory(next))
      const reply: Msg = r.ok ? { role: 'assistant', content: r.reply, changes: r.changes } : { role: 'assistant', content: r.error, changes: r.changes, error: true }
      update([...next, reply])
      if (r.changes.some((c) => c.status === 'applied')) router.refresh()
    })
  }

  const setCard = (id: string, patch: Partial<ChangeCard>) =>
    update(msgs.map((m) => (m.changes?.some((c) => c.id === id) ? { ...m, changes: m.changes.map((c) => (c.id === id ? { ...c, ...patch } : c)) } : m)))

  const clear = () => { if (window.confirm('Clear this conversation? Changes already made stay made.')) update([]) }

  return (
    <div className="chat">
      <div className="chat-log" aria-live="polite">
        {msgs.length === 0 && (
          <div className="chat-hello">
            <p><strong>Tell me what to change.</strong> I can edit paths and lessons, update client plans, change settings, and edit the public website. Most changes happen right away with an Undo button. Deletes and website changes wait for you to tap Approve.</p>
            <div className="chips">
              {STARTERS.map((s) => <button key={s} type="button" className="chip" onClick={() => { setText(s); box.current?.focus() }}>{s}</button>)}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {msgs.map((m, i) => (
            <motion.div key={i} className={`bubble ${m.role} ${m.error ? 'err' : ''}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="bubble-text">{m.content}</div>
              {m.changes?.map((c) => <Card key={c.id || c.summary} c={c} onChange={(p) => { setCard(c.id, p); router.refresh() }} />)}
            </motion.div>
          ))}
        </AnimatePresence>
        {pending && <div className="bubble assistant typing" aria-label="Working"><span /><span /><span /></div>}
        <div ref={end} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
        <textarea ref={box} className="input" rows={2} value={text} disabled={!ready} maxLength={8000}
          placeholder={ready ? 'e.g. Add a quiz question to step 2 about EINs' : 'The assistant needs OPENROUTER_API_KEY in Vercel.'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); send() } }} />
        <div className="composer-row">
          {msgs.length > 0 && <button type="button" className="link small" onClick={clear}>New chat</button>}
          <button className="btn btn-money" disabled={!ready || pending || !text.trim()}>{pending ? 'Working…' : 'Send'}</button>
        </div>
      </form>
    </div>
  )
}

function Card({ c, onChange }: { c: ChangeCard; onChange: (p: Partial<ChangeCard>) => void }) {
  const [busy, start] = useTransition()
  const [note, setNote] = useState<string | null>(null)
  const act = (fn: (id: string) => Promise<{ ok: boolean; message: string; change?: ChangeCard }>, onOk: Partial<ChangeCard>) =>
    start(async () => {
      const r = await fn(c.id)
      setNote(r.message)
      if (r.ok) onChange(r.change ? { ...r.change } : onOk)
      else if (fn === approveChange) onChange({ status: 'failed' })
    })
  const label = { applied: 'Done', pending: 'Needs your OK', undone: 'Undone', canceled: 'Canceled', failed: 'Failed' }[c.status]
  return (
    <div className={`change ${c.status}`}>
      <div className="change-top">
        <span className={`pill ${c.status === 'applied' ? 'green' : c.status === 'pending' ? 'gold' : c.status === 'failed' ? 'red' : ''}`}>{label}</span>
        <span className="change-sum">{c.summary}</span>
      </div>
      {c.status === 'pending' && c.id && (
        <div className="change-actions">
          <button className="btn btn-money btn-sm" disabled={busy} onClick={() => act(approveChange, { status: 'applied', undoable: true })}>{busy ? 'Working…' : 'Approve'}</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(cancelChange, { status: 'canceled' })}>Cancel</button>
        </div>
      )}
      {c.status === 'applied' && c.undoable && c.id && (
        <div className="change-actions">
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { if (window.confirm(`Undo: ${c.summary}?`)) act(undoAssistantChange, { status: 'undone', undoable: false }) }}>{busy ? 'Undoing…' : 'Undo'}</button>
        </div>
      )}
      {note && <p className="small muted" style={{ margin: '6px 0 0' }}>{note}</p>}
    </div>
  )
}
