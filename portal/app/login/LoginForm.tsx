'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState } from 'react'
import { sendCode, verifyCode, type LoginState } from './actions'

export function LoginForm({ next, error }: { next: string; error?: string }) {
  const [state, send, sending] = useActionState(sendCode, { step: 'email', error } as LoginState)
  const [vstate, verify, verifying] = useActionState(verifyCode, { step: 'code' } as LoginState)
  const onCode = state.step === 'code' && vstate.step !== 'email'
  const email = vstate.email ?? state.email ?? ''

  return (
    <AnimatePresence mode="wait">
      {!onCode ? (
        <motion.form key="email" action={send} className="form-row" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
          <input type="hidden" name="next" value={next} />
          <label className="field" style={{ color: '#d6e0f0' }}>Email
            <input className="input ob-input" type="email" name="email" autoComplete="email" required defaultValue={state.email} placeholder="you@email.com" autoFocus />
          </label>
          {(state.error || vstate.error) && <p className="error" role="alert" style={{ color: '#ffb38f' }}>{state.error ?? vstate.error}</p>}
          <button className="btn btn-book" disabled={sending}>{sending ? 'Sending…' : 'Email me a sign-in code'}</button>
        </motion.form>
      ) : (
        <motion.form key="code" action={verify} className="form-row" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          {state.info && <p style={{ color: '#d6e0f0', margin: 0 }}>{state.info} You can tap the link, or type the code here.</p>}
          <label className="field" style={{ color: '#d6e0f0' }}>6-digit code
            <input className="input ob-input code" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required placeholder="••••••" autoFocus />
          </label>
          {vstate.error && <p className="error" role="alert" style={{ color: '#ffb38f' }}>{vstate.error}</p>}
          <button className="btn btn-book" disabled={verifying}>{verifying ? 'Checking…' : 'Sign in'}</button>
          <button type="button" className="link" style={{ color: 'var(--sky)' }} onClick={() => location.reload()}>Use a different email</button>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
