import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LiquidText } from '@/components/LiquidText'
import { requireViewerAndClient } from '@/lib/auth'
import { pathProgress, sections, stepModuleId } from '@/lib/curriculum'
import { getClientPaths, getCurriculum } from '@/lib/curriculum-data'
import { getLearning } from '@/lib/data'
import { PASS_SCORE } from '@/lib/learning'
import { Checklist, PrintButton, StartPath } from '../Checklist'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await getCurriculum({ slug: (await params).slug })
  return { title: c?.title ?? 'Path' }
}

export default async function PathPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { client } = await requireViewerAndClient(`/portal/paths/${slug}`)
  const c = await getCurriculum({ slug })
  if (!c) notFound()
  const [paths, learning] = await Promise.all([
    client ? getClientPaths(client.id) : Promise.resolve({ enrollments: [], done: new Set<string>() }),
    client ? getLearning() : Promise.resolve([]),
  ])
  const enrolled = paths.enrollments.some((e) => e.curriculum_id === c.id)
  const p = pathProgress(c, paths.done)
  const doneIds = [...paths.done]
  const quizPassed = (stepId: string) => (learning.find((l) => l.module_id === stepModuleId(stepId))?.quiz_best ?? 0) >= PASS_SCORE

  return (
    <>
      <section className="hero dark">
        <div className="wrap">
          <Link href="/portal/paths" className="small no-print" style={{ color: '#b8c8e2' }}>← All paths</Link>
          <h1 className="big h1" style={{ marginTop: 10 }}><LiquidText text={c.title} /></h1>
          {c.tagline && <p className="lead" style={{ maxWidth: '62ch' }}>{c.tagline}</p>}
          {enrolled ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18 }}>
                <div className="tube money" style={{ flex: 1, maxWidth: 520 }}><span style={{ ['--p' as string]: `${Math.max(3, p.pct)}%` }} /></div>
                <strong>{p.checked} of {p.total} done</strong>
              </div>
              {p.next && (
                <p style={{ marginTop: 16 }}>
                  <strong>Your next move:</strong> {p.next.item.label}{' '}
                  <Link className="btn btn-money btn-sm no-print" style={{ marginLeft: 8 }} href={`/portal/paths/${c.slug}/${p.next.step.id}`}>Go to step {c.steps.indexOf(p.next.step) + 1} →</Link>
                </p>
              )}
            </>
          ) : client && c.self_enroll && c.published ? (
            <div className="no-print" style={{ marginTop: 18 }}><StartPath curriculumId={c.id} /></div>
          ) : (
            <p className="small" style={{ marginTop: 14, color: '#b8c8e2' }}>{client ? 'Ask your consultant to add you to this path.' : 'Admin preview: checklists are read-only here.'}</p>
          )}
        </div>
      </section>

      <div className="wrap page">
        <div className="grid g2">
          <section className="panel">
            <h2>About this path</h2>
            {(c.overview ?? '').split(/\n\s*\n/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
            {c.disclaimer && <div className="caution"><strong>Read this first</strong><p style={{ margin: 0 }}>{c.disclaimer}</p></div>}
          </section>

          <section className="panel">
            <h2>The steps</h2>
            {sections(c.steps).map((g) => (
              <div key={g.section} style={{ marginBottom: 14 }}>
                <h3 className="ed-section-title">{g.section}</h3>
                <ol className="steps-list">
                  {g.steps.map((s) => {
                    const n = c.steps.indexOf(s)
                    const total = s.items.length
                    const got = s.items.filter((i) => paths.done.has(i.id)).length
                    const complete = total > 0 && got === total
                    return (
                      <li key={s.id} className={complete ? 'complete' : ''}>
                        <Link href={`/portal/paths/${c.slug}/${s.id}`}>
                          <span className="col-n">{complete ? '✓' : n + 1}</span>
                          <span style={{ display: 'grid', gap: 2 }}>
                            <strong>{s.title}</strong>
                            <span className="small muted">{s.minutes} min{total ? ` · ${got}/${total} done` : ''}{quizPassed(s.id) ? ' · quiz passed' : ''}</span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>

        <section className="panel master" style={{ marginTop: 20 }}>
          <div className="panel-head">
            <h2>Master checklist</h2>
            <PrintButton />
          </div>
          <p className="small muted">Everything this path asks you to get, do and learn, from beginning to end.</p>
          {c.steps.map((s, n) => (
            <div key={s.id} className="master-step">
              <h3><Link href={`/portal/paths/${c.slug}/${s.id}`}>{n + 1}. {s.title}</Link></h3>
              {s.items.length ? <Checklist items={s.items} initialDone={doneIds} canCheck={enrolled} groupByKind={false} compact /> : <p className="small muted">No checklist for this step.</p>}
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
