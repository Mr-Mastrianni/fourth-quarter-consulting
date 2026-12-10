import type { Metadata } from 'next'
import Link from 'next/link'
import { Hero, Stat } from '../_components/ui'
import '@/components/disputes/disputes.css'
import { fmtDue } from '@/components/Timeline'
import { getQueue } from '@/lib/disputes/data'
import { BUREAU_INFO } from '@/lib/disputes/types'

export const metadata: Metadata = { title: 'Disputes' }

export default async function DisputesBoard() {
  const q = await getQueue()
  const sum = (k: 'toReview' | 'waitingOnClient' | 'readyForLetters' | 'drafts' | 'mailed') => q.rows.reduce((n, r) => n + r[k], 0)

  return (
    <>
      <Hero eyebrow="Credit restoration" title="Disputes">
        <div className="hero-stats">
          <Stat n={sum('toReview')} label="findings to review" tone={sum('toReview') ? 'gold' : undefined} />
          <Stat n={sum('readyForLetters') + sum('drafts')} label="ready for letters" />
          <Stat n={q.toPrint.length} label="letters to print" tone={q.toPrint.length ? 'green' : undefined} />
          <Stat n={q.overdue.length} label="bureau answers overdue" tone={q.overdue.length ? 'red' : undefined} />
        </div>
      </Hero>

      <div className="wrap page">
        {!q.ready && (
          <div className="panel setup-panel" style={{ marginBottom: 20 }}>
            <h2>One setup step</h2>
            <p>In Supabase, open <strong>SQL Editor</strong>, paste the file <code>disputes-setup.sql</code> from your project files, and press <strong>Run</strong>. It is safe to run twice.</p>
          </div>
        )}

        {q.toPrint.length > 0 && (
          <section className="panel review-panel" style={{ marginBottom: 20 }}>
            <div className="panel-head">
              <h2>Print queue</h2>
              <a className="btn btn-money btn-sm" href={`/admin/disputes/print?ids=${q.toPrint.map((l) => l.id).join(',')}`} target="_blank" rel="noopener">🖨️ Print all {q.toPrint.length}</a>
            </div>
            <ul className="arows">
              {q.toPrint.map((l) => (
                <li key={l.id}>
                  <div><strong>{l.full_name}</strong> · {BUREAU_INFO[l.bureau].name} · round {l.round}</div>
                  <div className="arow-actions">
                    {l.status === 'printed' && <span className="pill">Printed, not mailed</span>}
                    <Link className="btn btn-ghost btn-sm" href={`/admin/clients/${l.client_id}/disputes`}>Open</Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {q.overdue.length > 0 && (
          <section className="panel" style={{ marginBottom: 20 }}>
            <h2>Bureau answers overdue</h2>
            <p className="small muted" style={{ marginTop: 0 }}>More than 30 days (plus mail time) since these were mailed. Check whether the client got results by mail, then record them.</p>
            <ul className="arows">
              {q.overdue.map((l) => (
                <li key={l.id} className="hot">
                  <div><strong>{l.full_name}</strong> · {BUREAU_INFO[l.bureau].name} · due {l.response_due ? fmtDue(l.response_due) : ''}</div>
                  <Link className="btn btn-ghost btn-sm" href={`/admin/clients/${l.client_id}/disputes`}>Open</Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="panel">
          <h2>By client</h2>
          {q.rows.length ? (
            <ul className="arows">
              {q.rows.map((r) => (
                <li key={r.client_id} className={r.overdue ? 'hot' : ''}>
                  <div>
                    <strong>{r.full_name}</strong>
                    <div className="ccard-pills">
                      {r.toReview > 0 && <span className="pill gold">{r.toReview} to review</span>}
                      {r.waitingOnClient > 0 && <span className="pill">{r.waitingOnClient} waiting on client</span>}
                      {r.readyForLetters > 0 && <span className="pill green">{r.readyForLetters} ready for letters</span>}
                      {r.drafts > 0 && <span className="pill gold">{r.drafts} draft letter{r.drafts === 1 ? '' : 's'}</span>}
                      {r.toPrint > 0 && <span className="pill green">{r.toPrint} to print</span>}
                      {r.mailed > 0 && <span className="pill">{r.mailed} at bureaus{r.nextDue ? `, next due ${fmtDue(r.nextDue)}` : ''}</span>}
                      {r.overdue > 0 && <span className="pill red">{r.overdue} overdue</span>}
                    </div>
                  </div>
                  <Link className="btn btn-ghost btn-sm" href={`/admin/clients/${r.client_id}/disputes`}>Open</Link>
                </li>
              ))}
            </ul>
          ) : <p className="empty">No disputes yet. Open a client and choose <strong>Credit disputes</strong> to start.</p>}
        </section>
      </div>
    </>
  )
}
