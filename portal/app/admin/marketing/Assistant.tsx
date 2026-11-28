'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useState } from 'react'
import { generate, type AiState } from './actions'
import { FORMATS, type FormatId } from './formats'

const IDEAS = [
  'Myth vs fact: closing old credit cards',
  'Why utilization under 10% matters before applying for funding',
  'What a business credit profile is and why your EIN alone is not enough',
  'Client spotlight post (leave placeholders for the real result)',
  'End-of-year push: get funding-ready before Q1',
  'Your rights under the Fair Credit Reporting Act, in plain English',
]

export function Assistant({ on }: { on: boolean }) {
  const [format, setFormat] = useState<FormatId>('instagram')
  const [brief, setBrief] = useState('')
  const [state, run, pending] = useActionState<AiState, FormData>(generate, null)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    if (!state?.text) return
    await navigator.clipboard.writeText(state.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="assistant">
      <form action={run} className="form-row">
        <input type="hidden" name="format" value={format} />
        <div className="formats" role="radiogroup" aria-label="What to write">
          {(Object.entries(FORMATS) as [FormatId, (typeof FORMATS)[FormatId]][]).map(([id, f]) => (
            <button key={id} type="button" role="radio" aria-checked={format === id} className={`fmt ${format === id ? 'on' : ''}`} onClick={() => setFormat(id)}>
              <span className="fmt-fill" aria-hidden="true" />
              <span className="fmt-ico" aria-hidden="true">{f.icon}</span>
              <span className="fmt-label">{f.label}</span>
            </button>
          ))}
        </div>
        <label className="field">What should it say?
          <textarea className="input" name="brief" required maxLength={3000} rows={4} value={brief} onChange={(e) => setBrief(e.target.value)}
            placeholder="e.g. Announce our free 15-minute credit check-ins this week. Friendly, a little urgency, book with Calendly." />
        </label>
        <div className="chips" aria-label="Ideas">
          {IDEAS.map((i) => <button key={i} type="button" className="chip" onClick={() => setBrief(i)}>{i}</button>)}
        </div>
        <div className="row3">
          <label className="field" style={{ gridColumn: 'span 2' }}>Who is it for? (optional)<input className="input" name="audience" maxLength={200} placeholder="Truckers in Sacramento, first-time business owners, realtors…" /></label>
          <label className="field">Versions<select className="input" name="variations" defaultValue="2"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-money" disabled={pending || !on}>{pending ? 'Writing…' : '✨ Write it'}</button>
          {!on && <span className="error">Add OPENROUTER_API_KEY in Vercel to switch this on.</span>}
          {pending && <span className="small muted">Usually 10 to 30 seconds.</span>}
        </div>
      </form>

      <AnimatePresence mode="wait">
        {pending ? (
          <motion.div key="wait" className="ai-out thinking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <span className="dots" aria-label="Writing"><i /><i /><i /></span>
          </motion.div>
        ) : state ? (
          <motion.div key={state.at ?? 'err'} className={`ai-out ${state.ok ? '' : 'bad'}`} initial={{ opacity: 0, y: 16, clipPath: 'inset(0 0 100% 0)' }} animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
            {state.ok && (
              <div className="ai-tools">
                <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
              </div>
            )}
            <pre>{state.text}</pre>
            {state.ok && <p className="small muted" style={{ margin: '12px 0 0' }}>Read it before you post. Swap any [PLACEHOLDER] for a real detail, and never post a result a client has not agreed to share.</p>}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
