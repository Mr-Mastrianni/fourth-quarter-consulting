'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { ITEM_KINDS, type CurriculumItem, type ItemKind } from '@/lib/curriculum'
import { enroll, toggleItem } from './actions'

/** A checklist the client can tick. Saves each tick right away and rolls back if the save fails. */
export function Checklist({ items, initialDone, canCheck, groupByKind = true, compact = false }: {
  items: CurriculumItem[]
  initialDone: string[]
  canCheck: boolean
  groupByKind?: boolean
  compact?: boolean
}) {
  const [done, setDone] = useState(() => new Set(initialDone))
  const [msg, setMsg] = useState<string | null>(null)
  const [, start] = useTransition()

  const flip = (id: string) => {
    if (!canCheck) return
    const now = !done.has(id)
    const next = new Set(done)
    if (now) next.add(id); else next.delete(id)
    setDone(next)
    start(async () => {
      const r = await toggleItem(id, now)
      if (!r.ok) {
        setDone((d) => { const back = new Set(d); if (now) back.delete(id); else back.add(id); return back })
        setMsg(r.message ?? 'Could not save.')
      } else setMsg(r.demo ? 'Demo mode: your ticks are not saved.' : null)
    })
  }

  const groups: { kind: ItemKind | 'all'; items: CurriculumItem[] }[] = groupByKind
    ? (Object.keys(ITEM_KINDS) as ItemKind[]).map((k) => ({ kind: k, items: items.filter((i) => i.kind === k) })).filter((g) => g.items.length)
    : [{ kind: 'all', items }]

  return (
    <div className="cl">
      {groups.map((g) => (
        <div key={g.kind} className="cl-group">
          {g.kind !== 'all' && <h3 className="cl-head">{ITEM_KINDS[g.kind].heading}</h3>}
          <ul className="cl-list">
            {g.items.map((it) => {
              const on = done.has(it.id)
              return (
                <li key={it.id} className={`cl-item ${on ? 'on' : ''}`}>
                  <label>
                    <input type="checkbox" checked={on} onChange={() => flip(it.id)} disabled={!canCheck} />
                    <span className="cl-box" aria-hidden="true">{on ? '✓' : ''}</span>
                    <span className="cl-text">
                      <span className="cl-label">{!groupByKind && <span className={`pill kind-${it.kind}`}>{ITEM_KINDS[it.kind].label}</span>} {it.label}</span>
                      {!compact && it.detail && <span className="small muted">{it.detail}</span>}
                    </span>
                  </label>
                  {!compact && it.link_url && <a className="small cl-link" href={it.link_url} target="_blank" rel="noopener noreferrer">Open link ↗</a>}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {msg && <p className="small error" role="status" style={{ margin: '8px 0 0' }}>{msg}</p>}
    </div>
  )
}

export function StartPath({ curriculumId, label = 'Start this path' }: { curriculumId: string; label?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="btn btn-money" disabled={pending} onClick={() => start(async () => {
        const r = await enroll(curriculumId)
        setMsg(r.ok ? (r.message ?? null) : (r.message ?? 'Could not start.'))
        if (r.ok) router.refresh()
      })}>{pending ? 'Starting…' : label}</button>
      {msg && <span className="small" role="status">{msg}</span>}
    </div>
  )
}

export function PrintButton({ label = 'Print checklist' }: { label?: string }) {
  return <button className="btn btn-ghost btn-sm no-print" onClick={() => window.print()}>{label}</button>
}
