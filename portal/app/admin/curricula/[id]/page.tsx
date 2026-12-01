import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { LiquidText } from '@/components/LiquidText'
import { ITEM_KINDS, sections } from '@/lib/curriculum'
import { getCurriculum } from '@/lib/curriculum-data'
import { deletePath, setPublished } from '../actions'

export const metadata: Metadata = { title: 'Path' }

const ask = (q: string) => `/admin/assistant?q=${encodeURIComponent(q)}`

export default async function CurriculumView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const c = await getCurriculum({ id })
  if (!c) notFound()
  const items = c.steps.reduce((n, s) => n + s.items.length, 0)

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 26 }}>
        <div className="wrap">
          <Link href="/admin/curricula" className="small" style={{ color: '#b8c8e2' }}>← All paths</Link>
          <h1 className="big h2" style={{ margin: '10px 0 6px' }}><LiquidText text={c.title} /></h1>
          {c.tagline && <p className="lead" style={{ margin: '0 0 8px' }}>{c.tagline}</p>}
          <p className="small" style={{ margin: 0, color: '#c9d7ee' }}>
            <span className={`pill ${c.published ? 'green' : 'gold'}`}>{c.published ? 'Published' : 'Draft: hidden from clients'}</span>{' '}
            {c.steps.length} steps · {items} checklist items{c.self_enroll ? ' · clients can start it themselves' : ' · you assign it'}
          </p>
          <div className="path-actions">
            <Link className="btn btn-money btn-sm" href={ask(`In the path "${c.title}", `)}>🤖 Change with the assistant</Link>
            <a className="btn btn-ghost btn-sm on-dark" href={`/admin/preview?as=sample&next=${encodeURIComponent(`/portal/paths/${c.slug}`)}`}>👀 See it as a client</a>
            <ActionForm action={setPublished} submit={c.published ? 'Unpublish' : 'Publish'} className="inline" reset={false}>
              <input type="hidden" name="id" value={c.id} /><input type="hidden" name="published" value={String(!c.published)} />
            </ActionForm>
          </div>
        </div>
      </section>

      <div className="wrap page" style={{ maxWidth: 860 }}>
        {c.overview && (
          <section className="panel" style={{ marginBottom: 16 }}>
            <h2>Overview</h2>
            {c.overview.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
          </section>
        )}

        {sections(c.steps).map((g) => (
          <section key={g.section} style={{ marginBottom: 18 }}>
            <h3 className="ed-section-title">{g.section}</h3>
            {g.steps.map((s) => {
              const n = c.steps.indexOf(s) + 1
              return (
                <details key={s.id} className="ed-step">
                  <summary>
                    <span className="col-n">{n}</span>
                    <span className="ed-step-title"><strong>{s.title}</strong><span className="small muted">{s.items.length} checklist · {s.cards.length} cards · {s.quiz.length} quiz · {s.minutes} min</span></span>
                  </summary>
                  <div className="ed-step-body">
                    {s.summary && <p className="muted">{s.summary}</p>}
                    <ol className="outline-lesson">{s.lesson.map((p, i) => <li key={i}>{p}</li>)}</ol>
                    {s.caution && <div className="caution"><strong>Watch out</strong><p style={{ margin: 0 }}>{s.caution}</p></div>}
                    {s.items.length > 0 && (
                      <>
                        <h4 className="ed-h">Checklist</h4>
                        <ul className="outline-items">
                          {s.items.map((it) => <li key={it.id}><span className={`pill kind-${it.kind}`}>{ITEM_KINDS[it.kind].label}</span> {it.label}{it.detail && <span className="small muted"> — {it.detail}</span>}</li>)}
                        </ul>
                      </>
                    )}
                    {s.quiz.length > 0 && (
                      <details className="outline-more"><summary className="small">Flashcards and quiz</summary>
                        <ul className="small">{s.cards.map((cd, i) => <li key={i}><strong>{cd.front}</strong>: {cd.back}</li>)}</ul>
                        <ol className="small">{s.quiz.map((q, i) => <li key={i}>{q.q} <em>({q.options[q.answer]})</em></li>)}</ol>
                      </details>
                    )}
                    <div className="path-actions">
                      <Link className="btn btn-ghost btn-sm" href={ask(`In "${c.title}", step ${n} ("${s.title}"): `)}>🤖 Change this step</Link>
                      <a className="btn btn-ghost btn-sm" href={`/admin/preview?as=sample&next=${encodeURIComponent(`/portal/paths/${c.slug}/${s.id}`)}`}>👀 See as client</a>
                    </div>
                  </div>
                </details>
              )
            })}
          </section>
        ))}
        {!c.steps.length && <p className="empty">No steps yet. <Link href={ask(`Write the steps for the path "${c.title}". It should cover `)}>Ask the assistant to write them.</Link></p>}

        <section className="panel" style={{ marginTop: 24 }}>
          <h2>Delete this path</h2>
          <p className="small muted">Removes it and every client&apos;s progress on it. To just hide it, tap Unpublish above instead.</p>
          <ActionForm action={deletePath} submit="Delete path" reset={false} confirm={`Delete "${c.title}" and all client progress on it? This cannot be undone.`}>
            <input type="hidden" name="id" value={c.id} />
          </ActionForm>
        </section>
      </div>
    </>
  )
}
