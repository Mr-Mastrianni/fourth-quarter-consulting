'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { PASS_SCORE, type Module } from '@/lib/learning'
import type { LearningProgress } from '@/lib/types'
import { saveProgress } from '../actions'

type Tab = 'lesson' | 'cards' | 'quiz'

export function Study({ mod, initial, nextId, nextTitle, practiceOnly = false, nextHref, nextLabel }: {
  mod: Module
  initial: LearningProgress | null
  nextId: string | null
  nextTitle: string | null
  /** Hide the lesson tab, for pages that show the lesson themselves (path steps). */
  practiceOnly?: boolean
  /** Where "next" goes after passing, when it is not another learning-center module. */
  nextHref?: string
  nextLabel?: string
}) {
  const hasCards = mod.cards.length > 0, hasQuiz = mod.quiz.length > 0
  const [tab, setTab] = useState<Tab>(() => {
    if (practiceOnly) return hasCards && !(initial?.known_cards.length && hasQuiz) ? 'cards' : 'quiz'
    return initial?.known_cards.length && hasQuiz ? 'quiz' : 'lesson'
  })
  const [known, setKnown] = useState<number[]>(initial?.known_cards ?? [])
  const [best, setBest] = useState<number | null>(initial?.quiz_best ?? null)
  const tabs = [
    { id: 'lesson', label: 'Lesson', sub: `${mod.lesson.length} key ideas` },
    { id: 'cards', label: 'Flashcards', sub: `${known.length}/${mod.cards.length} known` },
    { id: 'quiz', label: 'Quiz', sub: best !== null ? `Best ${best}%` : `${mod.quiz.length} questions` },
  ].filter((t) => (t.id === 'lesson' ? !practiceOnly : t.id === 'cards' ? hasCards : hasQuiz)) as { id: Tab; label: string; sub: string }[]
  return (
    <div className="study">
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)}>
            {tab === t.id && <motion.span layoutId="tab-blob" className="tab-blob" transition={{ type: 'spring', bounce: 0.35, duration: 0.6 }} />}
            <span className="tab-label">{t.label}</span>
            <span className="tab-sub">{t.sub}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -24, filter: 'blur(8px)' }} transition={{ duration: 0.35 }}>
          {tab === 'lesson' && <Lesson mod={mod} onDone={() => setTab(hasCards ? 'cards' : 'quiz')} />}
          {tab === 'cards' && hasCards && <Cards mod={mod} known={known} setKnown={setKnown} onDone={hasQuiz ? () => setTab('quiz') : null} />}
          {tab === 'quiz' && hasQuiz && <Quiz mod={mod} best={best} setBest={setBest} nextId={nextId} nextTitle={nextTitle} nextHref={nextHref} nextLabel={nextLabel} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Lesson({ mod, onDone }: { mod: Module; onDone: () => void }) {
  return (
    <section className="panel">
      <ol className="lesson">
        {mod.lesson.map((p, i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.12 }}>
            <span className="lesson-n">{i + 1}</span>
            <p>{p}</p>
          </motion.li>
        ))}
      </ol>
      <button className="btn btn-book" onClick={onDone}>Practice with flashcards →</button>
      <p className="small muted" style={{ marginTop: 16, marginBottom: 0 }}>General education, not legal or financial advice. Your consultant will tailor it to your situation.</p>
    </section>
  )
}

function Cards({ mod, known, setKnown, onDone }: { mod: Module; known: number[]; setKnown: (k: number[]) => void; onDone: (() => void) | null }) {
  const [i, setI] = useState(() => { const first = mod.cards.findIndex((_, n) => !known.includes(n)); return first === -1 ? 0 : first })
  const [flipped, setFlipped] = useState(false)
  const [dir, setDir] = useState(1)
  const [, start] = useTransition()
  const reduce = useReducedMotion()
  const card = mod.cards[i]
  const allKnown = known.length === mod.cards.length

  const advance = (gotIt: boolean) => {
    const nextKnown = gotIt ? [...new Set([...known, i])] : known.filter((n) => n !== i)
    setKnown(nextKnown)
    start(() => { void saveProgress({ moduleId: mod.id, knownCards: nextKnown }) })
    const order = mod.cards.map((_, n) => (i + 1 + n) % mod.cards.length)
    const nextI = order.find((n) => !nextKnown.includes(n)) ?? (i + 1) % mod.cards.length
    setDir(gotIt ? 1 : -1)
    setFlipped(false)
    setTimeout(() => setI(nextI), reduce ? 0 : 120)
  }

  return (
    <section className="panel cards-panel">
      <div className="cards-meta">
        <div className="tube light money" style={{ flex: 1 }}><span style={{ ['--p' as string]: `${(known.length / mod.cards.length) * 100}%` }} /></div>
        <strong className="small">{known.length}/{mod.cards.length} known</strong>
      </div>
      <div className="card-stage">
        <AnimatePresence mode="popLayout" custom={dir}>
          <motion.button
            key={i}
            type="button"
            className="flash"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? `Answer: ${card.back}. Press to see the question.` : `Question: ${card.front}. Press to flip.`}
            initial={{ opacity: 0, x: dir * 120, rotate: dir * 6 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: dir * -160, rotate: dir * -8 }}
            transition={{ type: 'spring', bounce: 0.3, duration: 0.55 }}
          >
            <motion.span className="flash-inner" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: reduce ? 0 : 0.6, ease: [0.3, 1.2, 0.4, 1] }}>
              <span className="face front">
                <span className="eyebrow">Card {i + 1} of {mod.cards.length}</span>
                <span className="big h3 liquid">{card.front}</span>
                <span className="small muted">Tap to flip</span>
              </span>
              <span className="face back">
                <span className="eyebrow">Answer</span>
                <span className="flash-answer">{card.back}</span>
              </span>
            </motion.span>
          </motion.button>
        </AnimatePresence>
      </div>
      <div className="card-actions">
        <button className="btn btn-ghost" onClick={() => advance(false)}>Still learning</button>
        <button className="btn btn-money" onClick={() => advance(true)}>Got it ✓</button>
      </div>
      {allKnown && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="note-card" style={{ marginTop: 18 }}>
          <strong>{onDone ? 'You know every card. Time for the quiz.' : 'You know every card.'}</strong>
          {onDone && <button className="btn btn-book btn-sm" style={{ justifySelf: 'start' }} onClick={onDone}>Take the quiz →</button>}
        </motion.div>
      )}
    </section>
  )
}

function Quiz({ mod, best, setBest, nextId, nextTitle, nextHref, nextLabel }: { mod: Module; best: number | null; setBest: (n: number) => void; nextId: string | null; nextTitle: string | null; nextHref?: string; nextLabel?: string }) {
  const [answers, setAnswers] = useState<number[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [saving, start] = useTransition()
  const [score, setScore] = useState<number | null>(null)
  const i = answers.length
  const q = mod.quiz[i]
  const finished = i >= mod.quiz.length

  const pick = (n: number) => { if (picked === null) setPicked(n) }
  const next = () => {
    const all = [...answers, picked!]
    setAnswers(all)
    setPicked(null)
    if (all.length === mod.quiz.length) {
      const local = Math.round((all.filter((a, k) => a === mod.quiz[k].answer).length / mod.quiz.length) * 100)
      setScore(local)
      setBest(Math.max(best ?? 0, local))
      start(() => { void saveProgress({ moduleId: mod.id, answers: all }) })
    }
  }
  const retry = () => { setAnswers([]); setPicked(null); setScore(null) }

  if (finished && score !== null) {
    const pass = score >= PASS_SCORE
    return (
      <section className="panel quiz-done">
        {pass && <Bills />}
        <ScoreBlob score={score} pass={pass} />
        <h2 className={`big h2 ${pass ? 'money' : 'liquid'}`}>{pass ? 'Lesson Passed!' : 'Almost There.'}</h2>
        <p className="lead">{pass ? 'Nice work. This now counts toward your progress.' : `You need ${PASS_SCORE}% to pass. Review the cards and try again.`}</p>
        <div className="cta-row" style={{ justifyContent: 'center', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" onClick={retry}>Try again</button>
          {pass && nextHref && <Link className="btn btn-book" href={nextHref}>{nextLabel ?? 'Next'} →</Link>}
          {pass && !nextHref && nextId && <Link className="btn btn-book" href={`/portal/learn/${nextId}`}>Next: {nextTitle} →</Link>}
          {!nextHref && <Link className="btn btn-ghost" href="/portal">Back to my plan</Link>}
        </div>
        {saving && <p className="small muted">Saving…</p>}
      </section>
    )
  }

  const correct = picked !== null && picked === q.answer
  return (
    <section className="panel">
      <div className="cards-meta">
        <div className="quiz-dots" aria-label={`Question ${i + 1} of ${mod.quiz.length}`}>
          {mod.quiz.map((qq, k) => <span key={k} className={k < i ? (answers[k] === qq.answer ? 'right' : 'wrong') : k === i ? 'now' : ''} />)}
        </div>
        {best !== null && <span className="pill">Best {best}%</span>}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
          <h2 className="quiz-q">{q.q}</h2>
          <div className="quiz-opts" role="radiogroup" aria-label="Answers">
            {q.options.map((o, n) => {
              const state = picked === null ? '' : n === q.answer ? 'right' : n === picked ? 'wrong' : 'dim'
              return (
                <motion.button key={n} role="radio" aria-checked={picked === n} className={`qopt ${state}`} onClick={() => pick(n)} disabled={picked !== null}
                  initial={{ opacity: 0, y: 12 }} animate={state === 'wrong' ? { x: [0, -10, 8, -5, 0], opacity: 1, y: 0 } : { opacity: 1, y: 0 }} transition={{ delay: picked === null ? n * 0.05 : 0 }}>
                  <span className="qopt-fill" aria-hidden="true" />
                  <span className="qopt-letter">{String.fromCharCode(65 + n)}</span>
                  <span style={{ position: 'relative' }}>{o}</span>
                </motion.button>
              )
            })}
          </div>
          {picked !== null && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`explain ${correct ? 'right' : 'wrong'}`} role="status">
              <strong>{correct ? 'Correct!' : 'Not quite.'}</strong> {q.why}
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
        <button className="btn btn-book" disabled={picked === null} onClick={next}>{i === mod.quiz.length - 1 ? 'See my score' : 'Next question'} →</button>
      </div>
    </section>
  )
}

/** Score shown as a liquid that fills a circle up to the score. */
function ScoreBlob({ score, pass }: { score: number; pass: boolean }) {
  return (
    <div className="blob" aria-label={`Score ${score}%`}>
      <motion.div className={`blob-fill ${pass ? 'pass' : ''}`} initial={{ y: '100%' }} animate={{ y: `${100 - score}%` }} transition={{ duration: 1.6, ease: [0.3, 1.1, 0.4, 1] }} />
      <span className="blob-n">{score}%</span>
    </div>
  )
}

function Bills() {
  return (
    <div className="bills" aria-hidden="true">
      {Array.from({ length: 16 }, (_, n) => (
        <span key={n} style={{ left: `${(n * 41) % 100}%`, animationDelay: `${(n % 6) * 0.2}s`, ['--r' as string]: `${(n % 2 ? 1 : -1) * (90 + n * 12)}deg` }}>$</span>
      ))}
    </div>
  )
}
