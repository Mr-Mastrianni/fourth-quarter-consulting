import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LiquidText } from '@/components/LiquidText'
import { requireViewerAndClient } from '@/lib/auth'
import { stepModule, stepModuleId } from '@/lib/curriculum'
import { getClientPaths, getStep } from '@/lib/curriculum-data'
import { getLearning } from '@/lib/data'
import { Study } from '../../../learn/[id]/Study'
import { Checklist, StartPath } from '../../Checklist'

export async function generateMetadata({ params }: { params: Promise<{ stepId: string }> }): Promise<Metadata> {
  const s = await getStep((await params).stepId)
  return { title: s?.step.title ?? 'Step' }
}

export default async function StepPage({ params }: { params: Promise<{ slug: string; stepId: string }> }) {
  const { slug, stepId } = await params
  const { client } = await requireViewerAndClient(`/portal/paths/${slug}/${stepId}`)
  const found = await getStep(stepId)
  if (!found || found.curriculum.slug !== slug) notFound()
  const { curriculum: c, step: s, index } = found
  const [paths, learning] = await Promise.all([
    client ? getClientPaths(client.id) : Promise.resolve({ enrollments: [], done: new Set<string>() }),
    client ? getLearning() : Promise.resolve([]),
  ])
  const enrolled = paths.enrollments.some((e) => e.curriculum_id === c.id)
  const prev = c.steps[index - 1], next = c.steps[index + 1]
  const mod = stepModule(s, index)
  const progress = learning.find((l) => l.module_id === stepModuleId(s.id)) ?? null
  const got = s.items.filter((i) => paths.done.has(i.id)).length

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href={`/portal/paths/${c.slug}`} className="small" style={{ color: '#b8c8e2' }}>← {c.title}</Link>
          <div style={{ marginTop: 12 }}><span className="eyebrow">{s.section ? `${s.section} · ` : ''}Step {index + 1} of {c.steps.length}</span></div>
          <h1 className="big h1" style={{ marginTop: 6 }}><LiquidText text={s.title} fill={mod.fill} /></h1>
          {s.summary && <p className="lead">{s.summary} About {s.minutes} minutes.</p>}
        </div>
      </section>

      <div className="wrap page">
        {!enrolled && client && c.self_enroll && c.published && (
          <div className="note-card" style={{ marginBottom: 20 }}>
            <strong>Start this path to tick off your checklist and save your progress.</strong>
            <StartPath curriculumId={c.id} />
          </div>
        )}

        <div className="grid g2">
          <section className="panel">
            <h2>The lesson</h2>
            <ol className="lesson">
              {s.lesson.map((para, i) => (
                <li key={i}><span className="lesson-n">{i + 1}</span><p>{para}</p></li>
              ))}
            </ol>
            {!s.lesson.length && <p className="muted">No lesson text for this step yet.</p>}
            {s.caution && <div className="caution"><strong>Watch out</strong><p style={{ margin: 0 }}>{s.caution}</p></div>}
            <p className="small muted" style={{ marginTop: 16, marginBottom: 0 }}>{c.disclaimer ?? 'General education, not legal or financial advice. Your consultant will tailor it to your situation.'}</p>
          </section>

          <section className="panel" style={{ alignSelf: 'start' }}>
            <div className="panel-head">
              <h2>Your checklist</h2>
              {s.items.length > 0 && <span className={`pill ${got === s.items.length ? 'green' : ''}`}>{got}/{s.items.length}</span>}
            </div>
            {s.items.length ? <Checklist items={s.items} initialDone={[...paths.done]} canCheck={enrolled} /> : <p className="empty">Nothing to tick off in this step. Read the lesson and take the quiz.</p>}
          </section>
        </div>

        {(s.cards.length > 0 || s.quiz.length > 0) && (
          <section style={{ marginTop: 24 }}>
            <h2 className="big h3" style={{ marginBottom: 14 }}>Practice</h2>
            <Study mod={mod} initial={progress} practiceOnly nextId={null} nextTitle={null}
              nextHref={next ? `/portal/paths/${c.slug}/${next.id}` : `/portal/paths/${c.slug}`}
              nextLabel={next ? `Next step: ${next.title}` : 'Back to the path'} />
          </section>
        )}

        <nav className="step-nav" aria-label="Steps">
          {prev ? <Link className="btn btn-ghost" href={`/portal/paths/${c.slug}/${prev.id}`}>← {prev.title}</Link> : <span />}
          {next ? <Link className="btn btn-book" href={`/portal/paths/${c.slug}/${next.id}`}>Next: {next.title} →</Link>
            : <Link className="btn btn-money" href={`/portal/paths/${c.slug}`}>Finish: back to the path</Link>}
        </nav>
      </div>
    </>
  )
}
