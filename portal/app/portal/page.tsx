import type { Metadata } from 'next'
import Link from 'next/link'
import { LiquidText } from '@/components/LiquidText'
import { Roadmap } from '@/components/Roadmap'
import { fmtDue, Timeline } from '@/components/Timeline'
import { requireClient } from '@/lib/auth'
import { CALENDLY_URL, SITE_URL } from '@/lib/config'
import { pathProgress } from '@/lib/curriculum'
import { getClientPaths, listCurricula } from '@/lib/curriculum-data'
import { getPortalData, isOverdue } from '@/lib/data'
import { MODULES, PASS_SCORE } from '@/lib/learning'
import { LAST_STAGE, STAGES } from '@/lib/stages'
import { TaskList } from './TaskList'

export const metadata: Metadata = { title: 'My plan' }

export default async function PortalHome() {
  const { client, preview } = await requireClient()
  const [{ tasks, activities, documents, learning }, curricula, paths] = await Promise.all([getPortalData(client), listCurricula({ publishedOnly: true }), getClientPaths(client.id)])
  const myPaths = curricula.filter((c) => paths.enrollments.some((e) => e.curriculum_id === c.id))
  const stage = STAGES[client.stage]
  const first = client.full_name.split(' ')[0]
  const mine = tasks.filter((t) => t.owner === 'client' && t.status !== 'done')
  const team = tasks.filter((t) => t.owner === 'team' && t.status !== 'done')
  const doneCount = tasks.filter((t) => t.status === 'done').length
  const overdue = mine.filter(isOverdue).length
  const passed = MODULES.filter((m) => (learning.find((l) => l.module_id === m.id)?.quiz_best ?? 0) >= PASS_SCORE).length
  const journey = Math.round((client.stage / LAST_STAGE) * 100)
  const messages = activities.filter((a) => a.kind === 'reminder').slice(0, 2)
  const suggested = MODULES.find((m) => (learning.find((l) => l.module_id === m.id)?.quiz_best ?? 0) < PASS_SCORE && m.stage <= client.stage) ?? MODULES.find((m) => (learning.find((l) => l.module_id === m.id)?.quiz_best ?? 0) < PASS_SCORE)

  return (
    <>
      <section className="hero dark">
        <div className="wrap">
          <span className="eyebrow">Stage {client.stage + 1} of {STAGES.length}: {stage.name}</span>
          <h1 className="big h1"><LiquidText text={`Let's Go, ${first}.`} /></h1>
          <p className="lead" style={{ maxWidth: '58ch' }}>{stage.goal}</p>
          <div className="hero-stats">
            <Stat n={`${journey}%`} label="of the way to your goal" />
            <Stat n={mine.length} label={mine.length === 1 ? 'step needs you' : 'steps need you'} alert={overdue > 0 ? `${overdue} overdue` : undefined} />
            <Stat n={doneCount} label="steps completed" />
            <Stat n={`${passed}/${MODULES.length}`} label="lessons passed" />
          </div>
          <div className="tube money" style={{ marginTop: 22 }} aria-label={`${journey}% of your journey`}><span style={{ ['--p' as string]: `${Math.max(4, journey)}%` }} /></div>
          <div style={{ marginTop: 28 }}><Roadmap stage={client.stage} /></div>
        </div>
      </section>

      <div className="wrap page">
        {messages.length > 0 && (
          <div className="grid" style={{ marginBottom: 20 }}>
            {messages.map((m) => (
              <div key={m.id} className="note-card">
                <span className="pill gold">From your team</span>
                <strong>{m.title}</strong>
                {m.body && <p style={{ margin: 0 }}>{m.body}</p>}
              </div>
            ))}
          </div>
        )}

        <div className="grid g2">
          <section className="panel">
            <div className="panel-head">
              <h2>Needed from you</h2>
              {overdue > 0 && <span className="pill red">{overdue} overdue</span>}
            </div>
            <TaskList clientId={client.id} tasks={mine} calendlyUrl={CALENDLY_URL} readOnly={preview} />
          </section>

          <div className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <h2>This stage</h2>
              <p className="muted">{stage.goal}</p>
              <ul className="checks">
                {stage.steps.map((s) => <li key={s}>{s}</li>)}
              </ul>
              {STAGES[client.stage + 1] && <p className="small muted" style={{ margin: 0 }}>Up next: <strong>{STAGES[client.stage + 1].name}</strong></p>}
            </section>

            <section className="panel">
              <h2>We&apos;re working on</h2>
              {team.length ? (
                <ul className="plain">
                  {team.map((t) => <li key={t.id}><span>{t.title}</span>{t.due_date && <span className="pill">by {fmtDue(t.due_date)}</span>}</li>)}
                </ul>
              ) : <p className="muted" style={{ margin: 0 }}>Nothing open on our side right now. Your next move is on the left.</p>}
            </section>

            {myPaths.map((c) => {
              const p = pathProgress(c, paths.done)
              return (
                <section key={c.id} className="panel learn-cta">
                  <span className="eyebrow">Your path · {p.pct}% done</span>
                  <h2 style={{ marginBottom: 8 }}>{c.title}</h2>
                  <div className="tube light money" style={{ marginBottom: 12 }}><span style={{ ['--p' as string]: `${Math.max(3, p.pct)}%` }} /></div>
                  {p.next ? <p className="muted" style={{ marginTop: 0 }}>Next: <strong>{p.next.item.label}</strong></p> : <p className="muted" style={{ marginTop: 0 }}>Every checklist item is done. Nice work.</p>}
                  <Link className="btn btn-money btn-sm" href={p.next ? `/portal/paths/${c.slug}/${p.next.step.id}` : `/portal/paths/${c.slug}`}>{p.next ? 'Continue' : 'Review the path'}</Link>
                </section>
              )
            })}
            {!myPaths.length && curricula.length > 0 && (
              <section className="panel">
                <h2>Guided paths</h2>
                <p className="muted">Step-by-step plans with a checklist for everything you need, from beginning to end.</p>
                <Link className="btn btn-ghost btn-sm" href="/portal/paths">See the paths</Link>
              </section>
            )}

            {suggested && (
              <section className="panel learn-cta">
                <span className="eyebrow">Suggested lesson · {suggested.minutes} min</span>
                <h2 style={{ marginBottom: 6 }}>{suggested.title}</h2>
                <p className="muted">{suggested.blurb}</p>
                <Link className="btn btn-money btn-sm" href={`/portal/learn/${suggested.id}`}>Start learning</Link>
              </section>
            )}

            {client.referral_code && (
              <section className="panel">
                <h2>Bring a teammate</h2>
                <p className="small muted">Know someone who wants better credit or funding? Send them your link. You will see a note here when they join.</p>
                <input className="input" readOnly value={`${SITE_URL}/start?ref=${client.referral_code}`} aria-label="Your referral link" />
              </section>
            )}
          </div>
        </div>

        <div className="grid g2" style={{ marginTop: 20 }}>
          <section className="panel">
            <h2>Your history</h2>
            <p className="small muted">Everything we have done together, newest first.</p>
            <Timeline items={activities} />
          </section>
          <section className="panel" style={{ alignSelf: 'start' }}>
            <h2>Your documents</h2>
            {documents.length ? (
              <ul className="plain">
                {documents.map((d) => <li key={d.id}><span>📄 {d.name}</span><span className="small muted">{new Date(d.created_at).toLocaleDateString()}</span></li>)}
              </ul>
            ) : <p className="empty">Files you upload show up here. Only you and your consultant can see them.</p>}
            <p className="small muted" style={{ marginTop: 14, marginBottom: 0 }}>🔒 Files are stored privately and encrypted. Documents for credit disputes (ID, Social Security card, proof of address) go on your <a href="/portal/disputes">Disputes</a> page. Never upload credit card numbers.</p>
          </section>
        </div>
      </div>
    </>
  )
}

function Stat({ n, label, alert }: { n: string | number; label: string; alert?: string }) {
  return (
    <div className="stat">
      <span className="stat-n">{n}</span>
      <span className="small">{label}</span>
      {alert && <span className="pill red" style={{ marginTop: 4 }}>{alert}</span>}
    </div>
  )
}
