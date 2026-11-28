'use client'

import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import Link from 'next/link'
import { useOptimistic, useState, useTransition } from 'react'
import type { Lead, LeadStatus } from '@/lib/leads'
import { moveLead } from './actions'

type Col = { id: LeadStatus; name: string; hint: string }

const today = () => new Date().toISOString().slice(0, 10)
const money = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `$${n}`)

export function LeadBoard({ leads, columns, sources }: { leads: Lead[]; columns: readonly Col[]; sources: Record<string, string> }) {
  const [list, setOptimistic] = useOptimistic(leads, (cur: Lead[], m: { id: string; status: LeadStatus }) =>
    cur.map((l) => (l.id === m.id ? { ...l, status: m.status } : l)))
  const [, start] = useTransition()
  const [over, setOver] = useState<LeadStatus | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null)

  const move = (id: string, status: LeadStatus) => {
    const l = list.find((x) => x.id === id)
    if (!l || l.status === status) return
    start(async () => {
      setOptimistic({ id, status })
      const r = await moveLead(id, status)
      if (r) setFlash(r)
      setTimeout(() => setFlash(null), 2600)
    })
  }

  return (
    <LayoutGroup>
      <div className="board lead-board" aria-label="Lead pipeline">
        {columns.map((col) => {
          const items = list.filter((l) => l.status === col.id)
          const total = items.reduce((n, l) => n + (l.value_estimate ?? 0), 0)
          return (
            <section
              key={col.id}
              className={`col col-${col.id} ${over === col.id ? 'drop' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(col.id) }}
              onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, col.id) }}
            >
              <header className="col-head">
                <strong>{col.name}</strong>
                {total > 0 && <span className="small muted">{money(total)}</span>}
                <span className="pill">{items.length}</span>
              </header>
              <div className="col-body">
                <AnimatePresence initial={false}>
                  {items.map((l) => {
                    const due = l.next_follow_up && l.next_follow_up <= today() && !['won', 'lost'].includes(l.status)
                    return (
                      <motion.div
                        key={l.id}
                        layout
                        layoutId={l.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: drag === l.id ? 0.45 : 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                        className={`ccard lcard ${due ? 'hot' : ''}`}
                        draggable
                        onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; setDrag(l.id) }}
                        onDragEndCapture={() => setDrag(null)}
                      >
                        <Link href={`/admin/leads/${l.id}`} className="lcard-link" draggable={false}>
                          <strong>{l.full_name}</strong>
                          {l.business_name && <span className="small muted">{l.business_name}</span>}
                        </Link>
                        <span className="ccard-pills">
                          <span className="pill">{sources[l.source] ?? l.source}</span>
                          {l.value_estimate ? <span className="pill green">{money(l.value_estimate)}</span> : null}
                          {due && <span className="pill red">Follow up {l.next_follow_up! < today() ? 'overdue' : 'today'}</span>}
                          {!l.marketing_consent && <span className="pill" title="Has not agreed to marketing email">No email list</span>}
                        </span>
                        <label className="sr-only" htmlFor={`mv-${l.id}`}>Move {l.full_name}</label>
                        <select id={`mv-${l.id}`} className="lcard-move" value={l.status} onChange={(e) => move(l.id, e.target.value as LeadStatus)}>
                          {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
                {!items.length && <p className="col-empty">{col.hint}</p>}
              </div>
            </section>
          )
        })}
      </div>
      <AnimatePresence>
        {flash && (
          <motion.div className={`toast ${flash.ok ? '' : 'bad'}`} role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
            {flash.message}
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  )
}
