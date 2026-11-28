import type { Metadata } from 'next'
import { isDemo } from '@/lib/config'
import { listClientSummaries } from '@/lib/data'
import { DEMO_LEARNING } from '@/lib/demo'
import { LEAD_SOURCES, LEAD_STATUSES, listLeads } from '@/lib/leads'
import { MODULES, PASS_SCORE } from '@/lib/learning'
import { STAGES } from '@/lib/stages'
import { createClient } from '@/lib/supabase/server'
import type { LearningProgress } from '@/lib/types'
import { Hero, Stat } from '../_components/ui'

export const metadata: Metadata = { title: 'Insights' }

type Row = { label: string; value: number; note?: string }
const day = 86_400_000

async function allLearning(): Promise<LearningProgress[]> {
  if (isDemo) return Object.values(DEMO_LEARNING).flat()
  const supabase = await createClient()
  const { data } = await supabase.from('learning_progress').select('*')
  return (data ?? []) as LearningProgress[]
}

export default async function InsightsPage() {
  const [{ leads }, clients, learning] = await Promise.all([listLeads(), listClientSummaries(), allLearning()])
  const now = Date.now()
  const last30 = leads.filter((l) => now - new Date(l.created_at).getTime() <= 30 * day)
  const won = leads.filter((l) => l.status === 'won')
  const closed = leads.filter((l) => ['won', 'lost'].includes(l.status))
  const winRate = closed.length ? Math.round((won.length / closed.length) * 100) : null
  const wonValue = won.reduce((n, l) => n + (l.value_estimate ?? 0), 0)
  const active = clients.filter((c) => c.status === 'active')

  // Funnel: how many leads reached each step (a Won lead also passed Contacted, Booked and Proposal).
  const order = ['new', 'contacted', 'booked', 'proposal', 'won']
  const funnel: Row[] = order.map((s, i) => ({
    label: LEAD_STATUSES.find((x) => x.id === s)!.name,
    value: leads.filter((l) => l.status !== 'lost' ? order.indexOf(l.status) >= i : i === 0).length,
  }))
  const sources: Row[] = Object.entries(LEAD_SOURCES)
    .map(([k, v]) => {
      const mine = leads.filter((l) => l.source === k)
      return { label: v, value: mine.length, note: `${mine.filter((l) => l.status === 'won').length} won` }
    })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
  const stages: Row[] = STAGES.map((s) => ({ label: `${s.id + 1}. ${s.name}`, value: active.filter((c) => c.stage === s.id).length }))
  const lessons: Row[] = MODULES.map((m) => {
    const rows = learning.filter((l) => l.module_id === m.id)
    return { label: m.title, value: rows.filter((l) => (l.quiz_best ?? 0) >= PASS_SCORE).length, note: `${rows.length} started` }
  })
  const weeks: Row[] = Array.from({ length: 8 }, (_, i) => {
    const end = now - (7 - i) * 7 * day
    const start = end - 7 * day
    const n = leads.filter((l) => { const t = new Date(l.created_at).getTime(); return t > start && t <= end }).length
    return { label: new Date(end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), value: n }
  })
  const lost = leads.filter((l) => l.status === 'lost' && l.lost_reason)
  const reasons = Object.entries(lost.reduce<Record<string, number>>((m, l) => { const k = l.lost_reason!.trim(); m[k] = (m[k] ?? 0) + 1; return m }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6)

  return (
    <>
      <Hero eyebrow="Insights" title="Read the scoreboard.">
        <div className="hero-stats">
          <Stat n={last30.length} label="new leads, last 30 days" />
          <Stat n={winRate === null ? '–' : `${winRate}%`} label="win rate (won ÷ closed)" tone="green" />
          <Stat n={`$${wonValue.toLocaleString()}`} label="won deal value" tone="green" />
          <Stat n={active.length} label="active clients" />
        </div>
      </Hero>
      <div className="wrap page grid g2">
        <Chart title="Lead funnel" sub="Leads that reached each step" rows={funnel} />
        <Columns title="New leads per week" sub="Last 8 weeks, week ending" rows={weeks} />
        <Chart title="Where leads come from" sub="Leads by source" rows={sources} empty="No leads yet." />
        <Chart title="Clients by stage" sub="Active clients only" rows={stages} />
        <Chart title="Lessons passed" sub={`Clients scoring ${PASS_SCORE}%+ on each quiz`} rows={lessons} />
        <section className="panel">
          <h2>Why leads said no</h2>
          {reasons.length ? (
            <ul className="plain">{reasons.map(([r, n]) => <li key={r}><span>{r}</span><span className="pill">{n}</span></li>)}</ul>
          ) : <p className="empty">Add a reason when you mark a lead lost, and the patterns show up here.</p>}
        </section>
      </div>
    </>
  )
}

function Chart({ title, sub, rows, empty }: { title: string; sub: string; rows: Row[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <section className="panel">
      <h2 style={{ marginBottom: 2 }}>{title}</h2>
      <p className="small muted" style={{ marginTop: 0 }}>{sub}</p>
      {rows.length ? (
        <>
          <ul className="hbars" aria-hidden="true">
            {rows.map((r) => (
              <li key={r.label} className="hbar" data-tip={`${r.label}: ${r.value}${r.note ? ` · ${r.note}` : ''}`}>
                <span className="hbar-label">{r.label}</span>
                <span className="hbar-track"><span className="hbar-fill" style={{ width: `${(r.value / max) * 100}%` }} /></span>
                <span className="hbar-value">{r.value}{r.note && <span className="muted"> · {r.note}</span>}</span>
              </li>
            ))}
          </ul>
          <Table rows={rows} title={title} />
        </>
      ) : <p className="empty">{empty ?? 'No data yet.'}</p>}
    </section>
  )
}

function Columns({ title, sub, rows }: { title: string; sub: string; rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <section className="panel">
      <h2 style={{ marginBottom: 2 }}>{title}</h2>
      <p className="small muted" style={{ marginTop: 0 }}>{sub}</p>
      <div className="vbars" aria-hidden="true">
        {rows.map((r, i) => (
          <div key={r.label} className="vbar" data-tip={`Week ending ${r.label}: ${r.value} lead${r.value === 1 ? '' : 's'}`}>
            <span className="vbar-value">{i === rows.length - 1 || r.value === max ? r.value : ''}</span>
            <span className="vbar-col"><span className="vbar-fill" style={{ height: `${(r.value / max) * 100}%` }} /></span>
            <span className="vbar-label">{r.label}</span>
          </div>
        ))}
      </div>
      <Table rows={rows} title={title} />
    </section>
  )
}

function Table({ rows, title }: { rows: Row[]; title: string }) {
  return (
    <details className="as-table">
      <summary className="small">Show as table</summary>
      <table>
        <caption className="sr-only">{title}</caption>
        <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.value}</td>{r.note && <td>{r.note}</td>}</tr>)}</tbody>
      </table>
    </details>
  )
}
