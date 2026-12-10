import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { LiquidText } from '@/components/LiquidText'
import { Roadmap } from '@/components/Roadmap'
import { fmtDate, fmtDue, Timeline } from '@/components/Timeline'
import { pathProgress } from '@/lib/curriculum'
import { getClientPaths, listCurricula } from '@/lib/curriculum-data'
import { getClientDetail, isOverdue } from '@/lib/data'
import { MODULES, PASS_SCORE } from '@/lib/learning'
import { ACTIVITY_KINDS, GOALS, STAGES } from '@/lib/stages'
import type { Task } from '@/lib/types'
import { addTask, logWork, moveStage, sendReminder, setClientStatus, setTaskStatus } from '../../actions'
import { assignPath, unassignPath } from '../../curricula/actions'

export const metadata: Metadata = { title: 'Client' }

export default async function ClientDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const d = await getClientDetail(id)
  if (!d) notFound()
  const { client: c, tasks, activities, documents, learning } = d
  const [curricula, paths] = await Promise.all([listCurricula(), getClientPaths(c.id)])
  const enrolled = curricula.filter((x) => paths.enrollments.some((e) => e.curriculum_id === x.id))
  const assignable = curricula.filter((x) => x.published && !enrolled.includes(x))
  const first = c.full_name.split(' ')[0]
  const open = tasks.filter((t) => t.status !== 'done')
  const review = open.filter((t) => t.status === 'submitted')
  const doneTasks = tasks.filter((t) => t.status === 'done')
  const hidden = <input type="hidden" name="client_id" value={c.id} />

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href="/admin/clients" className="small" style={{ color: '#b8c8e2' }}>← All clients</Link>
          <div className="detail-head">
            <div>
              <h1 className="big h2" style={{ margin: '10px 0 6px' }}><LiquidText text={c.full_name} /></h1>
              <p style={{ margin: 0 }}>
                <a href={`mailto:${c.email}`}>{c.email}</a>{c.phone && <> · <a href={`tel:${c.phone}`}>{c.phone}</a></>}
                {c.business_name && <> · {c.business_name}</>}
              </p>
              <p className="small" style={{ margin: '6px 0 0', color: '#9fb2d0' }}>Client since {fmtDate(c.created_at)} · {c.user_id ? 'Portal active' : 'Has not signed in yet'} · <a href={`/admin/preview?as=${c.id}`} style={{ color: '#9fd0ff' }}>👀 See their portal</a> · <Link href={`/admin/clients/${c.id}/disputes`} style={{ color: '#9fd0ff' }}>✉️ Credit disputes</Link></p>
            </div>
            <span className={`pill ${c.status === 'active' ? 'green' : 'gold'}`}>{c.status}</span>
          </div>
          <div style={{ marginTop: 22 }}><Roadmap stage={c.stage} /></div>
        </div>
      </section>

      <div className="wrap page">
        <div className="grid detail-grid">
          <div className="grid" style={{ alignContent: 'start' }}>
            {review.length > 0 && (
              <section className="panel review-panel">
                <h2>Waiting on your review</h2>
                <TaskRows tasks={review} clientId={c.id} />
              </section>
            )}

            <section className="panel">
              <div className="panel-head"><h2>Open steps</h2><span className="pill">{open.length - review.length}</span></div>
              <TaskRows tasks={open.filter((t) => t.status === 'open')} clientId={c.id} />
              <details className="add">
                <summary className="btn btn-ghost btn-sm">+ Add a step</summary>
                <ActionForm action={addTask} submit="Add step">
                  {hidden}
                  <label className="field">Title<input className="input" name="title" required maxLength={200} placeholder="Upload last 3 months of bank statements" /></label>
                  <label className="field">Details for the client<textarea className="input" name="details" maxLength={4000} /></label>
                  <div className="row3">
                    <label className="field">Who<select className="input" name="owner" defaultValue="client"><option value="client">Client does it</option><option value="team">We do it</option></select></label>
                    <label className="field">Stage<select className="input" name="stage" defaultValue={c.stage}>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.id + 1}. {s.name}</option>)}</select></label>
                    <label className="field">Due<input className="input" type="date" name="due_date" /></label>
                  </div>
                  <label className="field">Link (optional)<input className="input" name="link_url" type="url" placeholder="https://…" /></label>
                </ActionForm>
              </details>
            </section>

            <section className="panel">
              <h2>Send a reminder or guidance</h2>
              <p className="small muted">Shows on {first}&apos;s portal as a note from the team. Tick email to also send it to their inbox.</p>
              <ActionForm action={sendReminder} submit="Send">
                {hidden}
                <label className="field">Subject<input className="input" name="subject" required maxLength={200} defaultValue={open.some(isOverdue) ? 'Quick reminder: a step is past due' : ''} /></label>
                <label className="field">Message<textarea className="input" name="message" required maxLength={5000} placeholder={`Hi ${first}, …`} /></label>
                <label className="check"><input type="checkbox" name="email" defaultChecked /> Also email {c.email}</label>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>Log work done</h2>
              <p className="small muted">Calls, disputes, applications, notes. This builds the record of everything you did for {first}.</p>
              <ActionForm action={logWork} submit="Add to history">
                {hidden}
                <div className="row3">
                  <label className="field">Type<select className="input" name="kind" defaultValue="note">{Object.entries(ACTIVITY_KINDS).filter(([k]) => k !== 'stage' && k !== 'task').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="field" style={{ gridColumn: 'span 2' }}>Title<input className="input" name="title" required maxLength={200} placeholder="Round 2 disputes sent to Equifax" /></label>
                </div>
                <label className="field">Details<textarea className="input" name="body" maxLength={8000} /></label>
                <label className="check"><input type="checkbox" name="visible" defaultChecked /> {first} can see this</label>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>History</h2>
              <Timeline items={activities} showPrivate />
            </section>
          </div>

          <aside className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <h2>Stage</h2>
              <ActionForm action={moveStage} submit="Move stage" reset={false}>
                {hidden}
                <select className="input" name="stage" defaultValue={c.stage} aria-label="Stage">{STAGES.map((s) => <option key={s.id} value={s.id}>{s.id + 1}. {s.name}</option>)}</select>
                <textarea className="input" name="note" placeholder="Note for the history (optional)" maxLength={2000} style={{ minHeight: 70 }} />
                <label className="check"><input type="checkbox" name="notify" /> Email {first} about it</label>
              </ActionForm>
              <hr />
              <ActionForm action={setClientStatus} submit="Save status" reset={false}>
                {hidden}
                <select className="input" name="status" defaultValue={c.status} aria-label="Client status"><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>Paths</h2>
              {enrolled.length ? (
                <ul className="plain">
                  {enrolled.map((x) => {
                    const pr = pathProgress(x, paths.done)
                    return (
                      <li key={x.id} style={{ display: 'grid', gap: 6 }}>
                        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                          <Link href={`/admin/curricula/${x.id}`}><strong>{x.title}</strong></Link>
                          <span className={`pill ${pr.pct === 100 ? 'green' : ''}`}>{pr.checked}/{pr.total}</span>
                        </span>
                        <div className="tube light money"><span style={{ ['--p' as string]: `${Math.max(3, pr.pct)}%` }} /></div>
                        {pr.next && <span className="small muted">Next: {pr.next.item.label} <em>({pr.next.step.title})</em></span>}
                        <ActionForm action={unassignPath} submit="Remove path" className="inline" confirm={`Remove ${x.title} from ${first}'s portal?`}>
                          {hidden}<input type="hidden" name="curriculum_id" value={x.id} />
                        </ActionForm>
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="muted" style={{ margin: '0 0 12px' }}>Not on a path yet.</p>}
              {assignable.length > 0 && (
                <ActionForm action={assignPath} submit="Assign path">
                  {hidden}
                  <select className="input" name="curriculum_id" aria-label="Path">{assignable.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
                  <label className="check"><input type="checkbox" name="notify" defaultChecked /> Email {first} about it</label>
                </ActionForm>
              )}
            </section>

            <section className="panel">
              <h2>Intake</h2>
              <dl className="facts">
                <dt>Goals</dt><dd>{c.goals.map((g) => GOALS.find((x) => x.id === g)?.label ?? g).join(', ') || '—'}</dd>
                <dt>Credit (self-reported)</dt><dd>{c.credit_range ?? '—'}</dd>
                <dt>Business</dt><dd>{c.business_status ?? '—'}</dd>
                <dt>Funding goal</dt><dd>{c.funding_goal ?? '—'}</dd>
                <dt>Timeline</dt><dd>{c.timeline ?? '—'}</dd>
                {c.challenge && <><dt>Biggest challenge</dt><dd>{c.challenge}</dd></>}
              </dl>
            </section>

            <section className="panel">
              <h2>Documents</h2>
              {documents.length ? (
                <ul className="plain">
                  {documents.map((doc) => (
                    <li key={doc.id}>
                      {doc.url ? <a href={doc.url} target="_blank" rel="noopener noreferrer">📄 {doc.name}</a> : <span>📄 {doc.name}</span>}
                      <span className="small muted">{fmtDate(doc.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty">No uploads yet.</p>}
              <p className="small muted" style={{ margin: '10px 0 0' }}>Links open a private copy and expire after 5 minutes.</p>
            </section>

            <section className="panel">
              <h2>Learning</h2>
              <ul className="plain">
                {MODULES.map((m) => {
                  const p = learning.find((l) => l.module_id === m.id)
                  return (
                    <li key={m.id}>
                      <span>{m.title}</span>
                      {p?.quiz_best != null ? <span className={`pill ${p.quiz_best >= PASS_SCORE ? 'green' : 'gold'}`}>{p.quiz_best}%</span>
                        : p ? <span className="pill">{p.known_cards.length}/{m.cards.length} cards</span>
                        : <span className="small muted">Not started</span>}
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="panel">
              <h2>Completed</h2>
              {doneTasks.length ? (
                <ul className="plain">{doneTasks.map((t) => <li key={t.id}><span>✓ {t.title}</span><span className="small muted">{t.completed_at ? fmtDate(t.completed_at) : ''}</span></li>)}</ul>
              ) : <p className="muted" style={{ margin: 0 }}>Nothing completed yet.</p>}
            </section>
          </aside>
        </div>
      </div>
    </>
  )
}

function TaskRows({ tasks, clientId }: { tasks: Task[]; clientId: string }) {
  if (!tasks.length) return <p className="empty">Nothing open.</p>
  return (
    <ul className="arows">
      {tasks.map((t) => (
        <li key={t.id} className={isOverdue(t) ? 'hot' : ''}>
          <div>
            <strong>{t.title}</strong>
            <div className="ccard-pills">
              <span className="pill">{t.owner === 'client' ? 'Client' : 'Team'}</span>
              {t.due_date && <span className={`pill ${isOverdue(t) ? 'red' : ''}`}>Due {fmtDue(t.due_date)}</span>}
              {t.status === 'submitted' && <span className="pill gold">Submitted</span>}
            </div>
          </div>
          <div className="arow-actions">
            <ActionForm action={setTaskStatus} submit={t.status === 'submitted' ? 'Approve' : 'Done'} className="inline">
              <input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="task_id" value={t.id} /><input type="hidden" name="status" value="done" />
            </ActionForm>
            {t.status === 'submitted' && (
              <ActionForm action={setTaskStatus} submit="Send back" className="inline">
                <input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="task_id" value={t.id} /><input type="hidden" name="status" value="open" />
              </ActionForm>
            )}
            <ActionForm action={setTaskStatus} submit="Remove" className="inline" confirm="Remove this step?">
              <input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="task_id" value={t.id} /><input type="hidden" name="status" value="delete" />
            </ActionForm>
          </div>
        </li>
      ))}
    </ul>
  )
}
