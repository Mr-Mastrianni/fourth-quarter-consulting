import type { Metadata } from 'next'
import Link from 'next/link'
import { LiquidText } from '@/components/LiquidText'
import { listClientSummaries, type ClientSummary } from '@/lib/data'
import { STAGES } from '@/lib/stages'

export const metadata: Metadata = { title: "Clients" }

const daysAgo = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null)

export default async function ClientsBoard({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const { q = '', show = 'active' } = await searchParams
  const all = await listClientSummaries()
  const needle = q.trim().toLowerCase()
  const clients = all.filter((c) =>
    (show === 'all' || c.status === show) &&
    (!needle || [c.full_name, c.email, c.business_name ?? ''].some((s) => s.toLowerCase().includes(needle))),
  )
  const active = all.filter((c) => c.status === 'active')
  const overdue = active.reduce((n, c) => n + c.overdue, 0)
  const review = active.reduce((n, c) => n + c.awaitingReview, 0)
  const quiet = active.filter((c) => (daysAgo(c.lastActivity ?? c.created_at) ?? 0) >= 14).length
  const newThisWeek = all.filter((c) => (daysAgo(c.created_at) ?? 99) <= 7).length

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 30 }}>
        <div className="wrap">
          <span className="eyebrow">Admin</span>
          <h1 className="big h1"><LiquidText text="The Game Board." /></h1>
          <div className="hero-stats">
            <Stat n={active.length} label="active clients" />
            <Stat n={review} label="waiting on your review" tone={review ? 'gold' : undefined} />
            <Stat n={overdue} label="overdue steps" tone={overdue ? 'red' : undefined} />
            <Stat n={quiet} label="quiet for 14+ days" tone={quiet ? 'gold' : undefined} />
            <Stat n={newThisWeek} label="new this week" />
          </div>
        </div>
      </section>
      <div className="wrap page">
        <form className="board-filter" role="search">
          <input className="input" name="q" defaultValue={q} placeholder="Search name, email or business" aria-label="Search clients" />
          <select className="input" name="show" defaultValue={show} aria-label="Status">
            <option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="all">All</option>
          </select>
          <button className="btn btn-book btn-sm">Filter</button>
        </form>

        <div className="board" aria-label="Clients by stage">
          {STAGES.map((s) => {
            const col = clients.filter((c) => c.stage === s.id)
            return (
              <section key={s.id} className="col">
                <header className="col-head">
                  <span className="col-n">{s.id + 1}</span>
                  <strong>{s.name}</strong>
                  <span className="pill">{col.length}</span>
                </header>
                <div className="col-body">
                  {col.length ? col.map((c) => <ClientCard key={c.id} c={c} />) : <p className="col-empty">No one here</p>}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </>
  )
}

function ClientCard({ c }: { c: ClientSummary }) {
  const quiet = daysAgo(c.lastActivity ?? c.created_at) ?? 0
  return (
    <Link href={`/admin/clients/${c.id}`} className={`ccard ${c.overdue ? 'hot' : ''}`}>
      <strong>{c.full_name}</strong>
      {c.business_name && <span className="small muted">{c.business_name}</span>}
      <span className="ccard-pills">
        {c.awaitingReview > 0 && <span className="pill gold">{c.awaitingReview} to review</span>}
        {c.overdue > 0 && <span className="pill red">{c.overdue} overdue</span>}
        {c.openClientTasks > 0 && <span className="pill">{c.openClientTasks} open</span>}
        {quiet >= 14 && <span className="pill red">Quiet {quiet}d</span>}
      </span>
      <span className="small muted">Last touch {quiet === 0 ? 'today' : `${quiet}d ago`}</span>
    </Link>
  )
}

function Stat({ n, label, tone }: { n: number; label: string; tone?: 'red' | 'gold' }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-n">{n}</span>
      <span className="small">{label}</span>
    </div>
  )
}
