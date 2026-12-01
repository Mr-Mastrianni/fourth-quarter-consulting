import type { Metadata } from 'next'
import Link from 'next/link'
import { ActionForm } from '@/components/ActionForm'
import { LiquidText } from '@/components/LiquidText'
import { allItems } from '@/lib/curriculum'
import { enrollmentCounts, listCurricula } from '@/lib/curriculum-data'
import { STARTER_CURRICULA } from '@/lib/curricula-seed'
import { installStarter } from './actions'

export const metadata: Metadata = { title: 'Curricula' }

export default async function CurriculaAdmin() {
  const [list, counts] = await Promise.all([listCurricula(), enrollmentCounts()])
  const missing = STARTER_CURRICULA.filter((s) => !list.some((c) => c.slug === s.slug))

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 30 }}>
        <div className="wrap">
          <span className="eyebrow">Admin</span>
          <h1 className="big h1"><LiquidText text="Curricula." /></h1>
          <p className="lead" style={{ maxWidth: '60ch' }}>Guided paths clients walk from start to finish. Tap a path to read it. To change anything, ask the assistant.</p>
        </div>
      </section>
      <div className="wrap page">
        {missing.length > 0 && (
          <section className="panel note-card" style={{ marginBottom: 20 }}>
            <strong>Starter path ready to install</strong>
            {missing.map((s) => (
              <div key={s.slug} style={{ display: 'grid', gap: 8 }}>
                <span>{s.title} · {s.steps.length} steps · {s.steps.reduce((n, x) => n + x.items.length, 0)} checklist items</span>
                <ActionForm action={installStarter} submit="Install starter path" reset={false}>
                  <input type="hidden" name="slug" value={s.slug} />
                </ActionForm>
              </div>
            ))}
          </section>
        )}

        <div className="grid g3">
          {list.map((c) => (
            <Link key={c.id} href={`/admin/curricula/${c.id}`} className="panel module">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {c.published ? <span className="pill green">Published</span> : <span className="pill gold">Draft</span>}
                {c.published && !c.self_enroll && <span className="pill">Assign only</span>}
                <span className="pill">{counts[c.id] ?? 0} enrolled</span>
              </div>
              <h2 className="big h3 liquid" style={{ margin: '14px 0 6px' }}>{c.title}</h2>
              {c.tagline && <p className="muted" style={{ margin: 0 }}>{c.tagline}</p>}
              <p className="small muted" style={{ margin: '10px 0 0' }}>{c.steps.length} steps · {allItems(c).length} checklist items · /{c.slug}</p>
            </Link>
          ))}
          {!list.length && <p className="empty">No paths yet. Install the starter path above or create your own.</p>}
        </div>

        <section className="panel" style={{ marginTop: 20, maxWidth: 640 }}>
          <h2>New path</h2>
          <p className="small muted">Describe it and the assistant writes the steps, lessons, checklists, flashcards and quizzes. It starts as a draft so you can look it over first.</p>
          <Link className="btn btn-money" href={`/admin/assistant?q=${encodeURIComponent('Create a new path about ')}`}>🤖 Create a path with the assistant</Link>
        </section>
      </div>
    </>
  )
}
