'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Goo, type Palette } from '@/components/Goo'
import { LiquidText } from '@/components/LiquidText'
import { Shield } from '@/components/Shield'
import { BUSINESS_STATUS, CREDIT_RANGES, FUNDING_GOALS, GOALS, TIMELINES } from '@/lib/stages'
import { submitOnboarding } from './actions'

type Answers = {
  full_name: string
  email: string
  phone: string
  goals: string[]
  credit_range: string
  business_status: string
  business_name: string
  funding_goal: string
  timeline: string
  challenge: string
  consent: boolean
  website: string
}

const EMPTY: Answers = {
  full_name: '', email: '', phone: '', goals: [], credit_range: '', business_status: '', business_name: '',
  funding_goal: '', timeline: '', challenge: '', consent: false, website: '',
}

type StepId = 'intro' | 'name' | 'contact' | 'goals' | 'credit' | 'business' | 'funding' | 'challenge' | 'review' | 'done'
const STEPS: { id: StepId; palette: Palette }[] = [
  { id: 'intro', palette: 'navy' },
  { id: 'name', palette: 'blue' },
  { id: 'contact', palette: 'navy' },
  { id: 'goals', palette: 'money' },
  { id: 'credit', palette: 'blue' },
  { id: 'business', palette: 'navy' },
  { id: 'funding', palette: 'money' },
  { id: 'challenge', palette: 'blue' },
  { id: 'review', palette: 'gold' },
  { id: 'done', palette: 'money' },
]
const QUESTION_STEPS = STEPS.length - 2 // everything between intro and done

const ICONS: Record<string, React.ReactNode> = {
  chart: <path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" />,
  building: <path d="M4 20V6l8-3 8 3v14M9 20v-5h6v5M8 9h1M15 9h1M8 12h1M15 12h1" />,
  cash: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9v.01M18 15v.01" /></>,
  rocket: <path d="M5 15c-1 1-1.5 3.5-1.5 4.5 1 0 3.5-.5 4.5-1.5M9 15l-3-3c1-3 4-7 9-8 0 5-4 8-8 9zM14 10a1 1 0 1 0 0-.01" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7" />,
}

export function Onboarding({ calendlyUrl, missing, referral, initialEmail }: { calendlyUrl: string; missing?: boolean; referral?: string; initialEmail?: string }) {
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [a, setA] = useState<Answers>(() => ({ ...EMPTY, email: initialEmail ?? EMPTY.email }))
  const [err, setErr] = useState<string | null>(null)
  const [demo, setDemo] = useState(false)
  const [pending, start] = useTransition()
  const reduce = useReducedMotion()
  const stepRef = useRef<HTMLDivElement>(null)
  const step = STEPS[i]

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => { setA((p) => ({ ...p, [k]: v })); setErr(null) }
  const go = (n: number) => { setDir(n > i ? 1 : -1); setErr(null); setI(n) }

  // Move focus into each new step for keyboard and screen-reader users.
  useEffect(() => {
    const t = setTimeout(() => {
      const el = stepRef.current?.querySelector<HTMLElement>('input:not([type=hidden]):not([tabindex="-1"]), [role=radio], [role=checkbox], button.btn-book')
      el?.focus({ preventScroll: true })
    }, reduce ? 0 : 650)
    return () => clearTimeout(t)
  }, [i, reduce])

  const check = (): string | null => {
    switch (step.id) {
      case 'name': return a.full_name.trim().length < 2 ? 'Please enter your name.' : null
      case 'contact':
        if (!/^\S+@\S+\.\S+$/.test(a.email.trim())) return 'Please enter a valid email. This is how you will sign in.'
        if (a.phone && !/^[0-9+().\-\s]*$/.test(a.phone)) return 'Phone numbers use digits only.'
        return null
      case 'goals': return a.goals.length ? null : 'Pick at least one goal.'
      case 'credit': return a.credit_range ? null : 'Pick the closest range. "Not sure" is fine.'
      case 'business': return a.business_status ? null : 'Pick the option that fits best.'
      case 'funding': return a.funding_goal && a.timeline ? null : 'Pick a funding amount and a timeline.'
      case 'review': return a.consent ? null : 'Please check the box so we can contact you.'
      default: return null
    }
  }

  const next = () => {
    const problem = check()
    if (problem) return setErr(problem)
    if (step.id === 'review') return submit()
    go(i + 1)
  }

  const submit = () => start(async () => {
    const res = await submitOnboarding(a, referral)
    if (!res.ok) {
      setErr(res.error)
      const back = STEPS.findIndex((s) => fieldStep[res.field ?? ''] === s.id)
      if (back > 0) go(back)
      return
    }
    setDemo(!!res.demo)
    go(STEPS.length - 1)
  })

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement) && step.id !== 'done') {
      e.preventDefault()
      next()
    }
  }

  const firstName = a.full_name.trim().split(/\s+/)[0] || 'friend'
  const progress = Math.min(100, Math.round((Math.max(0, i - 0) / (QUESTION_STEPS + 1)) * 100))

  const variants = {
    enter: (d: number) => reduce ? { opacity: 0 } : { opacity: 0, y: d * 70, scale: 0.96, filter: 'blur(14px)', clipPath: 'inset(100% 0% 0% 0% round 48px)' },
    center: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', clipPath: 'inset(0% 0% 0% 0% round 28px)' },
    exit: (d: number) => reduce ? { opacity: 0 } : { opacity: 0, y: d * -70, scale: 0.96, filter: 'blur(14px)', clipPath: 'inset(0% 0% 100% 0% round 48px)' },
  }

  return (
    <div className="ob dark" onKeyDown={onKey}>
      <Goo palette={step.palette} />
      {!reduce && <Pour key={i} palette={step.palette} />}

      <header className="ob-top">
        <a href="https://fourthquarterconsulting.net" className="brand"><Shield size={34} /><span>Fourth Quarter</span></a>
        {step.id !== 'intro' && step.id !== 'done' && (
          <div className="ob-progress" aria-label={`Step ${i} of ${QUESTION_STEPS}`}>
            <div className="tube money"><span style={{ ['--p' as string]: `${progress}%` }} /></div>
            <span className="small">{i} / {QUESTION_STEPS}</span>
          </div>
        )}
        <Link href="/login" className="ob-login">Already a client? Sign in</Link>
      </header>

      <main className="ob-stage">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section
            key={step.id}
            ref={stepRef}
            className="ob-card"
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0.2 : 0.6, ease: [0.3, 0.9, 0.2, 1] }}
            aria-live="polite"
          >
            {step.id === 'intro' && (
              <div className="ob-intro">
                <motion.div initial={{ y: -40, scale: 0.6, rotate: -8, opacity: 0 }} animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', bounce: 0.55, duration: 1.1 }}>
                  <Shield size={120} />
                </motion.div>
                {missing && <p className="pill gold">We could not find a client file for that email yet. Start here and it takes about two minutes.</p>}
                <h1 className="big h1"><LiquidText text="Your Fourth" /><br /><LiquidText text="Quarter Starts Now." fill="money" /></h1>
                <p className="lead">A few quick questions and your personal game plan is ready: your stage, your next steps, and a learning path built for your goal. About two minutes.</p>
                <button className="btn btn-book pulse" onClick={() => go(1)}>Let&apos;s go <Arrow /></button>
                <p className="small muted-light">We will never ask for your Social Security number or card numbers here.</p>
              </div>
            )}

            {step.id === 'name' && (
              <Q title="First, what should we call you?" eyebrow="Let's meet">
                <input className="input ob-input" autoComplete="name" placeholder="Your full name" value={a.full_name} onChange={(e) => set('full_name', e.target.value)} aria-label="Full name" maxLength={120} />
              </Q>
            )}

            {step.id === 'contact' && (
              <Q title={`Nice to meet you, ${firstName}.`} eyebrow="Stay in touch" sub="Your email is how you sign in. No password to remember.">
                <div className="form-row">
                  <input className="input ob-input" type="email" autoComplete="email" inputMode="email" placeholder="you@email.com" value={a.email} onChange={(e) => set('email', e.target.value)} aria-label="Email" maxLength={200} />
                  <input className="input ob-input" type="tel" autoComplete="tel" placeholder="Phone (optional)" value={a.phone} onChange={(e) => set('phone', e.target.value)} aria-label="Phone, optional" maxLength={40} />
                  <input className="sr" tabIndex={-1} autoComplete="off" aria-hidden="true" value={a.website} onChange={(e) => set('website', e.target.value)} />
                </div>
              </Q>
            )}

            {step.id === 'goals' && (
              <Q title="What are we winning?" eyebrow="Your goals" sub="Pick everything that applies.">
                <div className="opts" role="group" aria-label="Goals">
                  {GOALS.map((g, n) => {
                    const on = a.goals.includes(g.id)
                    return (
                      <Opt key={g.id} n={n} on={on} role="checkbox" fill="money" onClick={() => set('goals', on ? a.goals.filter((x) => x !== g.id) : [...a.goals, g.id])}>
                        <svg viewBox="0 0 24 24" className="opt-ico">{ICONS[g.icon]}</svg>
                        {g.label}
                      </Opt>
                    )
                  })}
                </div>
              </Q>
            )}

            {step.id === 'credit' && (
              <Q title="Where is your credit today?" eyebrow="Your starting line" sub="Your best guess is fine. We will pull the real numbers together later.">
                <Choices options={CREDIT_RANGES} value={a.credit_range} onPick={(v) => set('credit_range', v)} label="Credit range" />
              </Q>
            )}

            {step.id === 'business' && (
              <Q title="Tell us about your business." eyebrow="Your team">
                <Choices options={BUSINESS_STATUS} value={a.business_status} onPick={(v) => set('business_status', v)} label="Business status" />
                {a.business_status.startsWith('Registered') && (
                  <motion.input initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="input ob-input" style={{ marginTop: 16 }} placeholder="Business name (optional)" value={a.business_name} onChange={(e) => set('business_name', e.target.value)} aria-label="Business name, optional" maxLength={160} />
                )}
              </Q>
            )}

            {step.id === 'funding' && (
              <Q title="How much, and how soon?" eyebrow="The score">
                <p className="ob-label">Funding you are aiming for</p>
                <Choices options={FUNDING_GOALS} value={a.funding_goal} onPick={(v) => set('funding_goal', v)} label="Funding goal" fill="money" />
                <p className="ob-label" style={{ marginTop: 22 }}>Your timeline</p>
                <Choices options={TIMELINES} value={a.timeline} onPick={(v) => set('timeline', v)} label="Timeline" />
              </Q>
            )}

            {step.id === 'challenge' && (
              <Q title="What's been the hardest part?" eyebrow="Optional" sub="Anything you want us to know before your strategy call. Please leave out account numbers and your SSN.">
                <textarea className="input ob-input" rows={4} placeholder="For example: two old collections, or the bank keeps saying no." value={a.challenge} onChange={(e) => set('challenge', e.target.value)} aria-label="Your biggest challenge, optional" maxLength={2000} />
              </Q>
            )}

            {step.id === 'review' && (
              <Q title={`Looking good, ${firstName}.`} eyebrow="Final check">
                <dl className="review">
                  <Row k="Name" v={a.full_name} onEdit={() => go(1)} />
                  <Row k="Email" v={a.email} onEdit={() => go(2)} />
                  <Row k="Goals" v={a.goals.map((g) => GOALS.find((x) => x.id === g)?.label).join(', ')} onEdit={() => go(3)} />
                  <Row k="Credit" v={a.credit_range} onEdit={() => go(4)} />
                  <Row k="Business" v={[a.business_status, a.business_name].filter(Boolean).join(' · ')} onEdit={() => go(5)} />
                  <Row k="Funding" v={`${a.funding_goal} · ${a.timeline}`} onEdit={() => go(6)} />
                </dl>
                <label className="consent">
                  <input type="checkbox" checked={a.consent} onChange={(e) => set('consent', e.target.checked)} />
                  <span>Fourth Quarter Consulting may contact me by email{a.phone ? ' and phone' : ''} about my plan. I understand results depend on my own credit history, and no one can legally remove accurate information from a credit report.</span>
                </label>
              </Q>
            )}

            {step.id === 'done' && (
              <div className="ob-intro">
                {!reduce && <MoneyRain />}
                <h1 className="big h1"><LiquidText text="You're In," fill="money" /><br /><LiquidText text={`${firstName}.`} /></h1>
                {demo ? (
                  <p className="lead">This is demo mode, so nothing was saved and no email was sent. Open the sample portal to see what clients see next.</p>
                ) : (
                  <p className="lead">Check <strong style={{ color: '#fff' }}>{a.email}</strong> for your sign-in link. It opens your portal with your stage, your first steps and your first lesson.</p>
                )}
                <div className="cta-row">
                  {calendlyUrl && <a className="btn btn-money" href={calendlyUrl} target="_blank" rel="noopener noreferrer">Book your strategy call</a>}
                  {demo && <Link className="btn btn-book" href="/portal">Open the sample portal <Arrow /></Link>}
                  {!demo && <Link className="btn btn-ghost" href="/login">Didn&apos;t get it? Sign in</Link>}
                </div>
              </div>
            )}

            {err && <motion.p className="error ob-error" role="alert" initial={{ x: -8 }} animate={{ x: [8, -6, 4, 0] }}>{err}</motion.p>}

            {step.id !== 'intro' && step.id !== 'done' && (
              <div className="ob-nav">
                <button className="btn btn-ghost btn-sm" onClick={() => go(i - 1)} disabled={pending}>Back</button>
                {step.id === 'challenge' && !a.challenge && <button className="link" style={{ color: 'var(--sky)' }} onClick={() => go(i + 1)}>Skip</button>}
                <button className="btn btn-book" onClick={next} disabled={pending}>
                  {step.id === 'review' ? (pending ? 'Building your plan…' : 'Build my game plan') : 'Next'} <Arrow />
                </button>
              </div>
            )}
          </motion.section>
        </AnimatePresence>
        {step.id !== 'intro' && step.id !== 'done' && <p className="small ob-hint">Press Enter ↵ to continue</p>}
      </main>
    </div>
  )
}

const fieldStep: Record<string, StepId> = {
  full_name: 'name', email: 'contact', phone: 'contact', goals: 'goals', credit_range: 'credit',
  business_status: 'business', business_name: 'business', funding_goal: 'funding', timeline: 'funding',
  challenge: 'challenge', consent: 'review',
}

function Q({ title, eyebrow, sub, children }: { title: string; eyebrow: string; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="big h2"><LiquidText text={title} /></h2>
      {sub && <p className="lead">{sub}</p>}
      <div style={{ marginTop: 22 }}>{children}</div>
    </div>
  )
}

function Opt({ on, onClick, children, n, role = 'radio', fill = 'liquid' }: { on: boolean; onClick: () => void; children: React.ReactNode; n: number; role?: 'radio' | 'checkbox'; fill?: 'liquid' | 'money' }) {
  return (
    <motion.button
      type="button"
      role={role}
      aria-checked={on}
      className={`opt ${fill}-opt`}
      onClick={onClick}
      initial={{ opacity: 0, y: 24, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileTap={{ scale: 0.95 }}
      transition={{ delay: 0.25 + n * 0.06, type: 'spring', bounce: 0.45 }}
    >
      <span className="opt-fill" aria-hidden="true" />
      <span className="opt-text">{children}</span>
      <span className="opt-tick" aria-hidden="true">✓</span>
    </motion.button>
  )
}

function Choices({ options, value, onPick, label, fill }: { options: readonly string[]; value: string; onPick: (v: string) => void; label: string; fill?: 'liquid' | 'money' }) {
  return (
    <div className="opts" role="radiogroup" aria-label={label}>
      {options.map((o, n) => <Opt key={o} n={n} on={value === o} onClick={() => onPick(o)} fill={fill}>{o}</Opt>)}
    </div>
  )
}

function Row({ k, v, onEdit }: { k: string; v: string; onEdit: () => void }) {
  return (
    <div className="review-row">
      <dt>{k}</dt>
      <dd>{v || '—'}</dd>
      <button type="button" className="link" style={{ color: 'var(--sky)' }} onClick={onEdit} aria-label={`Edit ${k}`}>Edit</button>
    </div>
  )
}

/** A wave of color that pours up through the screen on every step change. */
function Pour({ palette }: { palette: Palette }) {
  const color = { navy: '#2a6fd6', blue: '#63a4ff', money: '#2f9a57', gold: '#f2c14e' }[palette]
  return (
    <motion.svg
      className="pour"
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      aria-hidden="true"
      initial={{ y: '105%' }}
      animate={{ y: '-115%' }}
      transition={{ duration: 1.15, ease: [0.6, 0.05, 0.3, 1] }}
    >
      <path fill={color} opacity=".55" d="M0 120 C240 40 480 40 720 120 S1200 200 1440 120 V780 C1200 860 960 860 720 780 S240 700 0 780Z" />
      <path fill={color} opacity=".35" d="M0 180 C260 100 520 120 760 190 S1200 260 1440 170 V720 C1180 800 940 790 700 720 S260 640 0 730Z" />
    </motion.svg>
  )
}

function MoneyRain() {
  const bills = Array.from({ length: 22 }, (_, n) => n)
  return (
    <div className="rain" aria-hidden="true">
      {bills.map((n) => (
        <span key={n} className={n % 4 === 0 ? 'coin' : 'bill'} style={{ left: `${(n * 37) % 100}%`, animationDelay: `${(n % 8) * 0.25}s`, animationDuration: `${2.6 + (n % 5) * 0.4}s`, ['--r' as string]: `${(n % 2 ? 1 : -1) * (120 + n * 9)}deg` }}>
          {n % 4 === 0 ? '' : '$'}
        </span>
      ))}
    </div>
  )
}

function Arrow() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
}
