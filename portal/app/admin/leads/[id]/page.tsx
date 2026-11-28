import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { LiquidText } from '@/components/LiquidText'
import { fmtDate } from '@/components/Timeline'
import { CALENDLY_URL } from '@/lib/config'
import { getLead, LEAD_ACTIVITY_KINDS, LEAD_SOURCES, LEAD_STATUSES, leadStatusName } from '@/lib/leads'
import { deleteLead, inviteLead, logLeadActivity, moveLeadForm, snoozeFollowUp, updateLead } from '../actions'

export const metadata: Metadata = { title: 'Lead' }

export default async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const d = await getLead(id)
  if (!d) notFound()
  const { lead: l, activities, referrer } = d
  const first = l.full_name.split(' ')[0]
  const hidden = <input type="hidden" name="lead_id" value={l.id} />
  const today = new Date().toISOString().slice(0, 10)
  const due = l.next_follow_up && l.next_follow_up <= today

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href="/admin/leads" className="small" style={{ color: '#b8c8e2' }}>← Pipeline</Link>
          <div className="detail-head">
            <div>
              <h1 className="big h2" style={{ margin: '10px 0 6px' }}><LiquidText text={l.full_name} /></h1>
              <p style={{ margin: 0 }}>
                {l.email && <a href={`mailto:${l.email}`}>{l.email}</a>}
                {l.phone && <> · <a href={`tel:${l.phone}`}>{l.phone}</a></>}
                {l.business_name && <> · {l.business_name}</>}
              </p>
              <p className="small" style={{ margin: '6px 0 0', color: '#9fb2d0' }}>
                {LEAD_SOURCES[l.source]}{referrer && <> from {referrer}</>} · Added {fmtDate(l.created_at)}
                {l.last_contacted_at && <> · Last contact {fmtDate(l.last_contacted_at)}</>}
              </p>
            </div>
            <span className={`pill ${l.status === 'won' ? 'green' : l.status === 'lost' ? 'red' : 'gold'}`}>{leadStatusName(l.status)}</span>
          </div>
          <ol className="stage-track" aria-label="Pipeline stage">
            {LEAD_STATUSES.filter((s) => s.id !== 'lost').map((s, i, arr) => {
              const at = arr.findIndex((x) => x.id === l.status)
              return <li key={s.id} className={l.status === 'lost' ? '' : i < at ? 'done' : i === at ? 'now' : ''}>{s.name}</li>
            })}
          </ol>
        </div>
      </section>

      <div className="wrap page">
        <div className="grid detail-grid">
          <div className="grid" style={{ alignContent: 'start' }}>
            {l.client_id && (
              <section className="panel note-card">
                <strong>{first} is a client now.</strong>
                <Link href={`/admin/clients/${l.client_id}`} className="link">Open their client file →</Link>
              </section>
            )}

            <section className={`panel ${due ? 'review-panel' : ''}`}>
              <div className="panel-head">
                <h2>Next move</h2>
                {l.next_follow_up ? <span className={`pill ${due ? 'red' : ''}`}>Follow up {l.next_follow_up === today ? 'today' : fmtDate(l.next_follow_up)}</span> : <span className="pill">No follow-up set</span>}
              </div>
              <div className="quick-moves">
                {LEAD_STATUSES.filter((s) => s.id !== l.status && s.id !== 'lost').map((s) => (
                  <ActionForm key={s.id} action={moveLeadForm} submit={`→ ${s.name}`} className="inline-form" reset={false}>
                    {hidden}<input type="hidden" name="status" value={s.id} />
                  </ActionForm>
                ))}
              </div>
              <div className="quick-moves">
                {[['1', 'Tomorrow'], ['3', 'In 3 days'], ['7', 'Next week'], ['0', 'Clear']].map(([days, label]) => (
                  <ActionForm key={days} action={snoozeFollowUp} submit={label} className="inline-form ghost" reset={false}>
                    {hidden}<input type="hidden" name="days" value={days} />
                  </ActionForm>
                ))}
              </div>
              {l.status !== 'lost' && (
                <details className="add">
                  <summary className="btn btn-ghost btn-sm">Mark as lost</summary>
                  <ActionForm action={moveLeadForm} submit="Mark lost">
                    {hidden}<input type="hidden" name="status" value="lost" />
                    <label className="field">Why? (helps you see patterns later)<input className="input" name="lost_reason" maxLength={300} placeholder="Price, timing, went elsewhere…" /></label>
                  </ActionForm>
                </details>
              )}
            </section>

            {l.email && !l.client_id && (
              <section className="panel">
                <h2>Invite to onboarding</h2>
                <p className="small muted">Emails {first} a button that opens your onboarding with their email already filled in. When they finish, they show up on the Clients board and this lead moves to Won.</p>
                <ActionForm action={inviteLead} submit="Send invite">
                  {hidden}
                  <label className="field">Personal note (optional)<textarea className="input" name="message" maxLength={3000} placeholder={`It was great talking with you today, ${first}. Here is your next step…`} /></label>
                </ActionForm>
                {CALENDLY_URL && <p className="small muted" style={{ marginBottom: 0 }}>Your Calendly link is added automatically.</p>}
              </section>
            )}

            <section className="panel">
              <h2>Log a touch</h2>
              <ActionForm action={logLeadActivity} submit="Log it">
                {hidden}
                <div className="row3">
                  <label className="field">Type<select className="input" name="kind" defaultValue="call">{Object.entries(LEAD_ACTIVITY_KINDS).filter(([k]) => !['status', 'campaign'].includes(k)).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}</select></label>
                  <label className="field" style={{ gridColumn: 'span 2' }}>What happened<input className="input" name="title" required maxLength={200} placeholder="Talked for 15 min, wants funding for a 2nd truck" /></label>
                </div>
                <label className="field">Details<textarea className="input" name="body" maxLength={8000} /></label>
                <label className="field" style={{ maxWidth: 240 }}>Next follow-up<input className="input" type="date" name="next_follow_up" /></label>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>History</h2>
              {activities.length ? (
                <ol className="timeline">
                  {activities.map((a) => (
                    <li key={a.id} className={`tl tl-${a.kind}`}>
                      <span className="tl-ico" aria-hidden="true">{LEAD_ACTIVITY_KINDS[a.kind]?.icon ?? '•'}</span>
                      <div>
                        <div className="tl-head"><strong>{a.title}</strong><span className="small muted">{fmtDate(a.created_at)}{a.author_name && ` · ${a.author_name}`}</span></div>
                        {a.body && <p className="tl-body small">{a.body}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="empty">Nothing logged yet.</p>}
            </section>
          </div>

          <aside className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <h2>Details</h2>
              <ActionForm action={updateLead} submit="Save" reset={false}>
                {hidden}
                <label className="field">Name<input className="input" name="full_name" defaultValue={l.full_name} required maxLength={120} /></label>
                <label className="field">Email<input className="input" name="email" type="email" defaultValue={l.email ?? ''} maxLength={200} /></label>
                <label className="field">Phone<input className="input" name="phone" defaultValue={l.phone ?? ''} maxLength={40} /></label>
                <label className="field">Business<input className="input" name="business_name" defaultValue={l.business_name ?? ''} maxLength={160} /></label>
                <label className="field">Source<select className="input" name="source" defaultValue={l.source}>{Object.entries(LEAD_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label className="field">Deal value ($)<input className="input" name="value_estimate" type="number" min={0} step={50} defaultValue={l.value_estimate ?? ''} /></label>
                <label className="field">Follow up on<input className="input" name="next_follow_up" type="date" defaultValue={l.next_follow_up ?? ''} /></label>
                <label className="field">Tags<input className="input" name="tags" defaultValue={l.tags.join(', ')} maxLength={300} /></label>
                <label className="field">Notes<textarea className="input" name="notes" defaultValue={l.notes ?? ''} maxLength={4000} /></label>
                <label className="check"><input type="checkbox" name="marketing_consent" defaultChecked={l.marketing_consent} /> Agreed to marketing emails</label>
              </ActionForm>
              {l.lost_reason && <p className="small muted">Lost because: {l.lost_reason}</p>}
            </section>
            <details>
              <summary className="link" style={{ color: 'var(--red)', listStyle: 'none' }}>Delete this lead</summary>
              <form action={deleteLead} style={{ marginTop: 10 }}>
                {hidden}
                <button className="btn btn-ghost btn-sm">Yes, delete {first} and their history</button>
              </form>
            </details>
          </aside>
        </div>
      </div>
    </>
  )
}
