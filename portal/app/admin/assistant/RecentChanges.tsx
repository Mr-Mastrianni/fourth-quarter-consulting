'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { approveChange, cancelChange, undoAssistantChange } from './actions'

export type Recent = { id: string; created_at: string; admin_name: string | null; summary: string; status: string; undoable: boolean }

/** Everything the assistant changed recently, with Undo, so nothing is lost if the chat is cleared. */
export function RecentChanges({ items }: { items: Recent[] }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)
  if (!items.length) return null
  const run = (fn: (id: string) => Promise<{ ok: boolean; message: string }>, id: string) =>
    start(async () => { const r = await fn(id); setMsg(r.message); router.refresh() })
  return (
    <details className="panel recent" style={{ marginTop: 20 }}>
      <summary><strong>Recent changes</strong> <span className="small muted">({items.length})</span></summary>
      {msg && <p className="small" role="status">{msg}</p>}
      <ul className="plain">
        {items.map((c) => (
          <li key={c.id}>
            <span style={{ display: 'grid', gap: 2 }}>
              <span>{c.summary}</span>
              <span className="small muted">{new Date(c.created_at).toLocaleString()} · {c.admin_name ?? 'Admin'} · {c.status}</span>
            </span>
            <span style={{ display: 'flex', gap: 6 }}>
              {c.status === 'pending' && <><button className="btn btn-money btn-sm" disabled={busy} onClick={() => run(approveChange, c.id)}>Approve</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(cancelChange, c.id)}>Cancel</button></>}
              {c.undoable && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { if (window.confirm(`Undo: ${c.summary}?`)) run(undoAssistantChange, c.id) }}>Undo</button>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
