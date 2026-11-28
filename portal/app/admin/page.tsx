import type { Metadata } from 'next'
import Link from 'next/link'
import { fmtDate } from '@/components/Timeline'
import { listClientSummaries } from '@/lib/data'
import { LEAD_SOURCES, leadStatusName, listLeads, type Lead } from '@/lib/leads'
import { stageName } from '@/lib/stages'
import { Hero, SetupNotice, Stat } from './_components/ui'

export const metadata: Metadata = { title: 'Today' }

const day = 86_400_000
const iso = (offset = 0) => new Date(Date.now() + offset * day).toISOString().slice(0, 10)
const daysSince = (s: string | null) => (s ? Math.floor((Date.now() - new Date(s).getTime()) / day) : 0)

export default async function Today() {
  const [{ ready, leads }, clients] = await Promise.all([listLeads(), listClientSummaries()])
  const open = leads.filter((l) => !['won', 'lost'].includes(l.status))
  const dueNow = open.filter((l) => l.next_follow_up && l.next_follow_up <= iso()).sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!))
  const soon = open.filter((l) => l.next_follow_up && l.next_follow_up > iso() && l.next_follow_up <= iso(7)).sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!))
  const fresh = open.filter((l) => l.status === 'new').sort((a, b) => b.created_at.localeCompare(a.created_at))
  const untouched = fresh.filter((l) => !l.next_follow_up && daysSince(l.created_at) >= 1)
  const active = clients.filter((c) => c.status === 'active')
  const review = active.filter((c) => c.awaitingReview > 0)
  const overdue = active.filter((c) => c.overdue > 0)
  const quiet = active.filter((c) => daysSince(c.lastActivity ?? c.created_at) >= 14)
  const newClients = clients.filter((c) => daysSince(c.created_at) <= 7)
  const hour = new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Los_Angeles' })
  const greet = +hour < 12 ? 'Good morning.' : +hour < 17 ? 'Good afternoon.' : 'Good evening.'
  const nothing = !dueNow.length && !fresh.length && !review.length && !overdue.length && !quiet.length

  return (
    <>
      <Hero eyebrow="Today" title={greet}>
        <div className="hero-stats">
          <Stat n={dueNow.length} label="follow-ups due" tone={dueNow.length ? 'gold' : undefined} href="#follow" />
          <Stat n={fresh.length} label="new leads to contact" tone={fresh.length ? 'green' : undefined} href="#new" />
          <Stat n={review.reduce((n, c) => n + c.awaitingReview, 0)} label="client uploads to review" tone={review.length ? 'gold' : undefined} href="#review" />
          <Stat n={overdue.reduce((n, c) => n + c.overdue, 0)} label="overdue client steps" tone={overdue.length ? 'red' : undefined} href="#overdue" />
          <Stat n={newClients.length} label="new clients this week" />
        </div>
        <div className="quick-links">
          <Link className="btn btn-money btn-sm" href="/admin/leads">+ Add a lead</Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/marketing">✨ Write a post</Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/campaigns">📣 Send an email blast</Link>
        </div>
      </Hero>

      <div className="wrap page">
        {!ready && <div style={{ marginBottom: 20 }}><SetupNotice /></div>}
        {nothing && ready && <div className="panel note-card" style={{ marginBottom: 20 }}><strong>All clear.</strong> Nothing is waiting on you. A good day to add leads or send a campaign.</div>}

        <div className="grid today-grid">
          {ready && (
            <Panel id="follow" title="Follow up now" count={dueNow.length} hot={dueNow.length > 0} empty="No follow-ups due. Nice.">
              {dueNow.map((l) => <LeadRow key={l.id} l={l} note={l.next_follow_up! < iso() ? `Overdue since ${fmtDate(l.next_follow_up!)}` : 'Due today'} hot={l.next_follow_up! < iso()} />)}
            </Panel>
          )}
          {ready && (
            <Panel id="new" title="New leads" count={fresh.length} empty="No new leads. Share your referral links or post on social.">
              {fresh.slice(0, 8).map((l) => <LeadRow key={l.id} l={l} note={`${LEAD_SOURCES[l.source]} · ${daysSince(l.created_at) === 0 ? 'today' : `${daysSince(l.created_at)}d ago`}`} hot={untouched.includes(l)} />)}
              {fresh.length > 8 && <li><Link href="/admin/leads" className="link">See all {fresh.length}</Link></li>}
            </Panel>
          )}
          <Panel id="review" title="Waiting on your review" count={review.length} hot={review.length > 0} empty="No uploads waiting.">
            {review.map((c) => <ClientRow key={c.id} id={c.id} name={c.full_name} note={`${c.awaitingReview} item${c.awaitingReview > 1 ? 's' : ''} submitted · ${stageName(c.stage)}`} />)}
          </Panel>
          <Panel id="overdue" title="Overdue client steps" count={overdue.length} empty="Everyone is on schedule.">
            {overdue.map((c) => <ClientRow key={c.id} id={c.id} name={c.full_name} note={`${c.overdue} overdue · send a reminder`} hot />)}
          </Panel>
          <Panel id="quiet" title="Gone quiet (14+ days)" count={quiet.length} empty="Everyone has heard from you recently.">
            {quiet.map((c) => <ClientRow key={c.id} id={c.id} name={c.full_name} note={`Last touch ${daysSince(c.lastActivity ?? c.created_at)} days ago`} />)}
          </Panel>
          {ready && (
            <Panel id="soon" title="Coming up this week" count={soon.length} empty="No follow-ups scheduled for the next 7 days.">
              {soon.map((l) => <LeadRow key={l.id} l={l} note={`${fmtDate(l.next_follow_up!)} · ${leadStatusName(l.status)}`} />)}
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}

function Panel({ id, title, count, hot, empty, children }: { id: string; title: string; count: number; hot?: boolean; empty: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`panel ${hot ? 'review-panel' : ''}`}>
      <div className="panel-head"><h2>{title}</h2><span className="pill">{count}</span></div>
      {count ? <ul className="arows">{children}</ul> : <p className="empty">{empty}</p>}
    </section>
  )
}

function LeadRow({ l, note, hot }: { l: Lead; note: string; hot?: boolean }) {
  return (
    <li className={hot ? 'hot' : ''}>
      <span><Link href={`/admin/leads/${l.id}`}><strong>{l.full_name}</strong></Link><br /><span className="small muted">{note}</span></span>
      <span className="arow-actions">
        {l.phone && <a className="btn btn-ghost btn-sm" href={`tel:${l.phone}`}>Call</a>}
        {l.email && <a className="btn btn-ghost btn-sm" href={`mailto:${l.email}`}>Email</a>}
      </span>
    </li>
  )
}

function ClientRow({ id, name, note, hot }: { id: string; name: string; note: string; hot?: boolean }) {
  return (
    <li className={hot ? 'hot' : ''}>
      <span><strong>{name}</strong><br /><span className="small muted">{note}</span></span>
      <Link className="btn btn-ghost btn-sm" href={`/admin/clients/${id}`}>Open</Link>
    </li>
  )
}
