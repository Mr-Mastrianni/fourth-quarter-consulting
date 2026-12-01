import type { Metadata } from 'next'
import Link from 'next/link'
import { LiquidText } from '@/components/LiquidText'
import { requireViewerAndClient } from '@/lib/auth'
import { pathProgress } from '@/lib/curriculum'
import { getClientPaths, listCurricula } from '@/lib/curriculum-data'
import { StartPath } from './Checklist'

export const metadata: Metadata = { title: 'Paths' }

export default async function PathsPage() {
  const { viewer, client } = await requireViewerAndClient('/portal/paths')
  const all = await listCurricula({ publishedOnly: viewer.role !== 'admin' })
  const paths = client ? await getClientPaths(client.id) : { enrollments: [], done: new Set<string>() }
  const mine = all.filter((c) => paths.enrollments.some((e) => e.curriculum_id === c.id))
  const others = all.filter((c) => !mine.includes(c))

  return (
    <>
      <section className="hero dark">
        <div className="wrap">
          <span className="eyebrow">Guided paths</span>
          <h1 className="big h1"><LiquidText text="Step By Step." /> <LiquidText text="Start To Finish." fill="money" /></h1>
          <p className="lead" style={{ maxWidth: '60ch' }}>Each path walks you through every step with a short lesson, a checklist of exactly what to get and do, flashcards and a quiz. Tick things off as you go; your consultant sees your progress.</p>
        </div>
      </section>
      <div className="wrap page">
        {mine.length > 0 && (
          <>
            <h2 className="big h3" style={{ marginBottom: 14 }}>Your paths</h2>
            <div className="grid g2" style={{ marginBottom: 28 }}>
              {mine.map((c) => {
                const p = pathProgress(c, paths.done)
                return (
                  <Link key={c.id} href={`/portal/paths/${c.slug}`} className={`panel module ${p.pct === 100 ? 'done' : ''}`}>
                    <span className={`pill ${p.pct === 100 ? 'green' : 'gold'}`}>{p.pct === 100 ? 'Complete' : `${p.pct}% done`}</span>
                    <h3 className="big h3 money" style={{ margin: '12px 0 6px' }}>{c.title}</h3>
                    <div className="tube light money"><span style={{ ['--p' as string]: `${Math.max(3, p.pct)}%` }} /></div>
                    <p className="small muted" style={{ margin: '10px 0 0' }}>{p.checked} of {p.total} checklist items · {p.stepsDone} of {c.steps.length} steps</p>
                    {p.next && <p style={{ margin: '8px 0 0' }}><strong>Next:</strong> {p.next.item.label}</p>}
                  </Link>
                )
              })}
            </div>
          </>
        )}

        {others.length > 0 && <h2 className="big h3" style={{ marginBottom: 14 }}>{mine.length ? 'More paths' : 'Choose a path'}</h2>}
        <div className="grid g2">
          {others.map((c) => (
            <section key={c.id} className="panel">
              {!c.published && <span className="pill gold">Draft · only admins see this</span>}
              <h3 className="big h3 liquid" style={{ margin: '8px 0 6px' }}><Link href={`/portal/paths/${c.slug}`}>{c.title}</Link></h3>
              {c.tagline && <p className="muted">{c.tagline}</p>}
              <p className="small muted">{c.steps.length} steps · {c.steps.reduce((n, s) => n + s.items.length, 0)} checklist items · about {Math.round(c.steps.reduce((n, s) => n + s.minutes, 0) / 5) * 5} minutes of lessons</p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                {client && c.self_enroll && c.published && <StartPath curriculumId={c.id} />}
                <Link className="btn btn-ghost btn-sm" href={`/portal/paths/${c.slug}`}>See every step</Link>
              </div>
              {client && !c.self_enroll && <p className="small muted" style={{ margin: '10px 0 0' }}>Your consultant adds you to this path.</p>}
            </section>
          ))}
        </div>
        {!all.length && <p className="empty">No paths are available yet. Your consultant will add one for you.</p>}
      </div>
    </>
  )
}
