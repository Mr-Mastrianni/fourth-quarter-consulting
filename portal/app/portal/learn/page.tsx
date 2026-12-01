import type { Metadata } from 'next'
import Link from 'next/link'
import { LiquidText } from '@/components/LiquidText'
import { requireClient } from '@/lib/auth'
import { getLearning } from '@/lib/data'
import { MODULES, PASS_SCORE } from '@/lib/learning'
import { stageName } from '@/lib/stages'

export const metadata: Metadata = { title: 'Learn' }

export default async function LearnPage() {
  const { client } = await requireClient()
  const progress = await getLearning(client)
  const passed = MODULES.filter((m) => (progress.find((p) => p.module_id === m.id)?.quiz_best ?? 0) >= PASS_SCORE).length
  const pct = Math.round((passed / MODULES.length) * 100)

  return (
    <>
      <section className="hero dark">
        <div className="wrap">
          <span className="eyebrow">Learning center</span>
          <h1 className="big h1"><LiquidText text="Get Sharper." /> <LiquidText text="Get Funded." fill="money" /></h1>
          <p className="lead">Short lessons, flashcards and quizzes. Pass a quiz with {PASS_SCORE}% or better to complete a lesson.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18 }}>
            <div className="tube money" style={{ flex: 1, maxWidth: 520 }}><span style={{ ['--p' as string]: `${Math.max(4, pct)}%` }} /></div>
            <strong>{passed} of {MODULES.length} passed</strong>
          </div>
        </div>
      </section>
      <div className="wrap page">
        <div className="grid g3">
          {MODULES.map((m) => {
            const p = progress.find((x) => x.module_id === m.id)
            const best = p?.quiz_best ?? null
            const cardsPct = Math.round(((p?.known_cards.length ?? 0) / m.cards.length) * 100)
            const done = (best ?? 0) >= PASS_SCORE
            const forNow = m.stage <= client.stage && !done
            return (
              <Link key={m.id} href={`/portal/learn/${m.id}`} className={`panel module ${done ? 'done' : ''}`}>
                <div className="module-top">
                  <Ring pct={done ? 100 : Math.max(cardsPct / 2, best ?? 0)} done={done} />
                  <div style={{ display: 'grid', gap: 4, justifyItems: 'start' }}>
                    {done ? <span className="pill green">Passed · {best}%</span> : forNow ? <span className="pill gold">Recommended now</span> : <span className="pill">For {stageName(m.stage)}</span>}
                    <span className="small muted">{m.minutes} min · {m.cards.length} cards · {m.quiz.length} questions</span>
                  </div>
                </div>
                <h2 className={`big h3 ${m.fill}`} style={{ margin: '14px 0 6px' }}>{m.title}</h2>
                <p className="muted" style={{ margin: 0 }}>{m.blurb}</p>
                {p && !done && best !== null && <p className="small muted" style={{ margin: '8px 0 0' }}>Best quiz score {best}% · {p.quiz_attempts} attempt{p.quiz_attempts === 1 ? '' : 's'}</p>}
              </Link>
            )
          })}
        </div>
      </div>
    </>
  )
}

function Ring({ pct, done }: { pct: number; done: boolean }) {
  const r = 24, c = 2 * Math.PI * r
  return (
    <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r={r} fill="none" stroke="#e1e8f3" strokeWidth="7" />
      <circle cx="30" cy="30" r={r} fill="none" stroke={done ? '#1f7a43' : '#3f7fd9'} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 30 30)" />
      <text x="30" y="35" textAnchor="middle" fontSize="14" fontWeight="800" fill="#0b2350">{done ? '✓' : `${Math.round(pct)}%`}</text>
    </svg>
  )
}
