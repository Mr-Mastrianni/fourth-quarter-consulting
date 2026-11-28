import { ACTIVITY_KINDS } from '@/lib/stages'
import type { Activity } from '@/lib/types'

const ICON: Record<string, string> = { note: '✎', call: '☎', dispute: '✉', application: '▤', document: '⎙', stage: '▲', reminder: '⏰', task: '✓', milestone: '★' }

export function Timeline({ items, showPrivate = false }: { items: Activity[]; showPrivate?: boolean }) {
  if (!items.length) return <p className="empty">Nothing here yet.</p>
  return (
    <ol className="timeline">
      {items.map((a) => (
        <li key={a.id} className={`tl tl-${a.kind}`}>
          <span className="tl-ico" aria-hidden="true">{ICON[a.kind] ?? '•'}</span>
          <div>
            <div className="tl-head">
              <strong>{a.title}</strong>
              <span className="pill">{ACTIVITY_KINDS[a.kind] ?? a.kind}</span>
              {showPrivate && !a.visible_to_client && <span className="pill gold">Team only</span>}
            </div>
            {a.body && <p className="tl-body">{a.body}</p>}
            <p className="small muted" style={{ margin: 0 }}>{fmtDate(a.created_at)}{a.author_name ? ` · ${a.author_name}` : ''}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
export function fmtDue(date: string | null) {
  if (!date) return null
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
