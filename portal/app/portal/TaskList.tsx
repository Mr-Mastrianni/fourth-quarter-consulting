'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { DOCS_BUCKET, isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/browser'
import type { Task } from '@/lib/types'

const MAX_BYTES = 15 * 1024 * 1024
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/heic,image/webp'

export function TaskList({ clientId, tasks, calendlyUrl, readOnly = false }: { clientId: string; tasks: Task[]; calendlyUrl: string; readOnly?: boolean }) {
  const [local, setLocal] = useState<Record<string, Task['status']>>({})
  if (!tasks.length) {
    return <p className="empty">🎉 You are all caught up. We will add your next steps here.</p>
  }
  const sorted = [...tasks].sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  return (
    <ul className="tasks">
      <AnimatePresence initial={false}>
        {sorted.map((t, n) => (
          <TaskItem key={t.id} n={n} clientId={clientId} task={{ ...t, status: local[t.id] ?? t.status }} calendlyUrl={calendlyUrl} readOnly={readOnly} onLocal={(s) => setLocal((p) => ({ ...p, [t.id]: s }))} />
        ))}
      </AnimatePresence>
    </ul>
  )
}

function TaskItem({ task, clientId, calendlyUrl, onLocal, n, readOnly }: { task: Task; clientId: string; calendlyUrl: string; onLocal: (s: Task['status']) => void; n: number; readOnly: boolean }) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [open, setOpen] = useState(n === 0)
  const today = new Date().toISOString().slice(0, 10)
  const overdue = task.status === 'open' && !!task.due_date && task.due_date < today
  const submitted = task.status === 'submitted'
  const link = task.link_url || (/strategy call/i.test(task.title) ? calendlyUrl : '')

  async function submit(files: FileList | null) {
    if (readOnly) { setMsg({ ok: false, text: 'Client view is read-only. Nothing was sent.' }); return }
    setBusy(true)
    setMsg(null)
    try {
      if (files?.length) {
        for (const f of Array.from(files)) {
          if (f.size > MAX_BYTES) throw new Error(`${f.name} is over 15 MB.`)
          if (!ACCEPT.split(',').includes(f.type)) throw new Error(`${f.name}: please upload a PDF or a photo.`)
        }
      }
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 700))
      } else {
        const supabase = createClient()
        const { data: user } = await supabase.auth.getUser()
        for (const f of Array.from(files ?? [])) {
          const clean = f.name.replace(/[^\w.\-]+/g, '_').slice(-80)
          const path = `${clientId}/${crypto.randomUUID()}-${clean}`
          const up = await supabase.storage.from(DOCS_BUCKET).upload(path, f, { contentType: f.type, upsert: false })
          if (up.error) throw new Error(`Could not upload ${f.name}. Please try again.`)
          const row = await supabase.from('documents').insert({ client_id: clientId, task_id: task.id, name: f.name.slice(0, 200), path, size_bytes: f.size, uploaded_by: user.user?.id })
          if (row.error) throw new Error('Upload saved, but we could not record it. Please tell your consultant.')
        }
        const res = await supabase.rpc('submit_task', { p_task: task.id })
        if (res.error) throw new Error('Could not mark this step as submitted.')
      }
      onLocal('submitted')
      setMsg({ ok: true, text: files?.length ? `Uploaded ${files.length} file${files.length > 1 ? 's' : ''}. Your consultant will review it.` : 'Sent to your consultant for review.' })
      router.refresh()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' })
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const needsUpload = /upload|send|statement|report|document|letter/i.test(task.title)

  return (
    <motion.li layout className={`task ${overdue ? 'overdue' : ''} ${submitted ? 'submitted' : ''}`}
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ delay: n * 0.05 }}>
      <button type="button" className="task-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`task-dot ${submitted ? 'on' : ''}`} aria-hidden="true">{submitted ? '✓' : ''}</span>
        <span className="task-title">{task.title}</span>
        {submitted ? <span className="pill green">In review</span>
          : overdue ? <span className="pill red">Overdue</span>
          : task.due_date ? <span className="pill">Due {new Date(task.due_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span> : null}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="task-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {task.details && <p className="muted" style={{ whiteSpace: 'pre-line' }}>{task.details}</p>}
            {!submitted && (
              <div className="task-actions">
                {link && <a className="btn btn-ghost btn-sm" href={link} target="_blank" rel="noopener noreferrer">{/strategy call/i.test(task.title) ? 'Pick a time' : 'Open link'} ↗</a>}
                {needsUpload && (
                  <>
                    <input ref={fileRef} type="file" multiple accept={ACCEPT} className="sr" id={`f-${task.id}`} onChange={(e) => submit(e.target.files)} disabled={busy} />
                    <label htmlFor={`f-${task.id}`} className="btn btn-book btn-sm" aria-disabled={busy}>{busy ? 'Uploading…' : 'Upload files'}</label>
                  </>
                )}
                <button className={`btn btn-sm ${needsUpload ? 'btn-ghost' : 'btn-money'}`} disabled={busy} onClick={() => submit(null)}>{busy && !needsUpload ? 'Sending…' : 'I did this'}</button>
              </div>
            )}
            {submitted && !msg && <p className="small muted" style={{ margin: 0 }}>Your consultant is reviewing this. We will let you know if anything else is needed.</p>}
            {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="status" style={{ margin: '10px 0 0' }}>{msg.text}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}
