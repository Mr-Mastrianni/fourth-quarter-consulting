import type { Metadata } from 'next'
import { ActionForm } from '@/components/ActionForm'
import { LEAD_SOURCES, LEAD_STATUSES, listLeads } from '@/lib/leads'
import { Hero, SetupNotice, Stat } from '../_components/ui'
import { addLead, importLeads } from './actions'
import { LeadBoard } from './LeadBoard'

export const metadata: Metadata = { title: 'Leads' }

const today = () => new Date().toISOString().slice(0, 10)

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string; source?: string; tag?: string }> }) {
  const { q = '', source = '', tag = '' } = await searchParams
  const { ready, leads: all } = await listLeads()
  const needle = q.trim().toLowerCase()
  const leads = all.filter((l) =>
    (!source || l.source === source) &&
    (!tag || l.tags.includes(tag.toLowerCase())) &&
    (!needle || [l.full_name, l.email ?? '', l.phone ?? '', l.business_name ?? '', l.tags.join(' ')].some((s) => s.toLowerCase().includes(needle))))
  const open = all.filter((l) => !['won', 'lost'].includes(l.status))
  const due = open.filter((l) => l.next_follow_up && l.next_follow_up <= today()).length
  const pipeline = open.reduce((n, l) => n + (l.value_estimate ?? 0), 0)
  const closed = all.filter((l) => ['won', 'lost'].includes(l.status))
  const winRate = closed.length ? Math.round((all.filter((l) => l.status === 'won').length / closed.length) * 100) : null
  const tags = [...new Set(all.flatMap((l) => l.tags))].sort()

  return (
    <>
      <Hero eyebrow="Pipeline" title="Find. Follow up. Win.">
        <div className="hero-stats">
          <Stat n={open.length} label="open leads" />
          <Stat n={due} label="follow-ups due" tone={due ? 'gold' : undefined} />
          <Stat n={`$${pipeline.toLocaleString()}`} label="open pipeline value" tone="green" />
          <Stat n={winRate === null ? '–' : `${winRate}%`} label="win rate" />
        </div>
      </Hero>
      <div className="wrap page">
        {!ready ? <SetupNotice /> : (
          <>
            <div className="toolbar">
              <form className="board-filter" role="search">
                <input className="input" name="q" defaultValue={q} placeholder="Search name, email, phone, business or tag" aria-label="Search leads" />
                <select className="input" name="source" defaultValue={source} aria-label="Source">
                  <option value="">All sources</option>
                  {Object.entries(LEAD_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {tags.length > 0 && (
                  <select className="input" name="tag" defaultValue={tag} aria-label="Tag">
                    <option value="">All tags</option>
                    {tags.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                )}
                <button className="btn btn-book btn-sm">Filter</button>
              </form>
            </div>

            <div className="grid two-up" style={{ marginBottom: 20 }}>
              <details className="panel add-panel">
                <summary><strong>+ Add a lead</strong><span className="small muted">Someone you met, a call, a DM</span></summary>
                <ActionForm action={addLead} submit="Add lead">
                  <div className="row3">
                    <label className="field">Name<input className="input" name="full_name" required maxLength={120} /></label>
                    <label className="field">Email<input className="input" name="email" type="email" maxLength={200} /></label>
                    <label className="field">Phone<input className="input" name="phone" type="tel" maxLength={40} /></label>
                  </div>
                  <div className="row3">
                    <label className="field">Business<input className="input" name="business_name" maxLength={160} /></label>
                    <label className="field">Source<select className="input" name="source" defaultValue="manual">{Object.entries(LEAD_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    <label className="field">Follow up on<input className="input" name="next_follow_up" type="date" /></label>
                  </div>
                  <div className="row3">
                    <label className="field">Deal value ($)<input className="input" name="value_estimate" type="number" min={0} step={50} /></label>
                    <label className="field" style={{ gridColumn: 'span 2' }}>Tags (comma separated)<input className="input" name="tags" maxLength={300} placeholder="chamber-mixer, realtor-partner" /></label>
                  </div>
                  <label className="field">Notes<textarea className="input" name="notes" maxLength={4000} /></label>
                  <label className="check"><input type="checkbox" name="marketing_consent" /> They agreed to get marketing emails from us</label>
                </ActionForm>
              </details>

              <details className="panel add-panel">
                <summary><strong>⇪ Import a CSV</strong><span className="small muted">From a sign-up sheet, event list or old CRM</span></summary>
                <ActionForm action={importLeads} submit="Import">
                  <p className="small muted" style={{ margin: 0 }}>
                    Header row with any of: <code>name</code> (or <code>first name</code>, <code>last name</code>), <code>email</code>, <code>phone</code>, <code>business</code>, <code>tags</code>, <code>notes</code>, <code>consent</code>. Duplicate emails are skipped. Up to 2,000 rows.
                  </p>
                  <input className="input" type="file" name="file" accept=".csv,text/csv" required />
                  <label className="field">Tag everyone in this file<input className="input" name="tags" placeholder="sba-workshop-nov" maxLength={300} /></label>
                  <label className="check"><input type="checkbox" name="consent_all" /> Everyone on this list opted in to marketing email (for example, a sign-up sheet that said so)</label>
                  <p className="small muted" style={{ margin: 0 }}>Only import people who gave you their info. Bought or scraped lists hurt your email reputation and can break spam laws.</p>
                </ActionForm>
              </details>
            </div>

            <p className="small muted" style={{ margin: '0 0 10px' }}>Drag a card to move it, or use the menu on each card. Click a name to open the lead.</p>
            <LeadBoard leads={leads} columns={LEAD_STATUSES} sources={LEAD_SOURCES} />
          </>
        )}
      </div>
    </>
  )
}
