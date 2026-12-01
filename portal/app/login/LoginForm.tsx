'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useState } from 'react'
import { sendCode, signInWithPassword, verifyCode, type LoginState, type PasswordState } from './actions'

const anim = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -20 } }
const label = { color: '#d6e0f0' }
const err = { color: '#ffb38f' }

export function LoginForm({ next, error }: { next: string; error?: string }) {
  const [mode, setMode] = useState<'password' | 'code'>(error ? 'code' : 'password')
  const [pstate, signIn, signing] = useActionState<PasswordState, FormData>(signInWithPassword, null)
  const [state, send, sending] = useActionState(sendCode, { step: 'email', error } as LoginState)
  const [vstate, verify, verifying] = useActionState(verifyCode, { step: 'code' } as LoginState)
  const onCode = state.step === 'code' && vstate.step !== 'email'
  const email = vstate.email ?? state.email ?? ''
  const swap = (
    <button type="button" className="link" style={{ color: 'var(--sky)' }} onClick={() => setMode(mode === 'password' ? 'code' : 'password')}>
      {mode === 'password' ? 'No password? Email me a code instead' : 'Sign in with a password instead'}
    </button>
  )

  return (
    <AnimatePresence mode="wait">
      {mode === 'password' ? (
        <motion.form key="pw" action={signIn} className="form-row" {...anim}>
          <input type="hidden" name="next" value={next} />
          <label className="field" style={label}>Email
            <input className="input ob-input" type="email" name="email" autoComplete="email" required defaultValue={pstate?.email} placeholder="you@email.com" autoFocus />
          </label>
          <label className="field" style={label}>Password
            <input className="input ob-input" type="password" name="password" autoComplete="current-password" required placeholder="••••••••" />
          </label>
          {pstate?.error && <p className="error" role="alert" style={err}>{pstate.error}</p>}
          <button className="btn btn-book" disabled={signing}>{signing ? 'Signing in…' : 'Sign in'}</button>
          {swap}
        </motion.form>
      ) : !onCode ? (
        <motion.form key="email" action={send} className="form-row" {...anim}>
          <input type="hidden" name="next" value={next} />
          <label className="field" style={label}>Email
            <input className="input ob-input" type="email" name="email" autoComplete="email" required defaultValue={state.email} placeholder="you@email.com" autoFocus />
          </label>
          {(state.error || vstate.error) && <p className="error" role="alert" style={err}>{state.error ?? vstate.error}</p>}
          <button className="btn btn-book" disabled={sending}>{sending ? 'Sending…' : 'Email me a sign-in code'}</button>
          {swap}
        </motion.form>
      ) : (
        <motion.form key="code" action={verify} className="form-row" {...anim}>
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          {state.info && <p style={{ color: '#d6e0f0', margin: 0 }}>{state.info} You can tap the link, or type the code here.</p>}
          <label className="field" style={label}>6-digit code
            <input className="input ob-input code" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required placeholder="••••••" autoFocus />
          </label>
          {vstate.error && <p className="error" role="alert" style={err}>{vstate.error}</p>}
          <button className="btn btn-book" disabled={verifying}>{verifying ? 'Checking…' : 'Sign in'}</button>
          <button type="button" className="link" style={{ color: 'var(--sky)' }} onClick={() => location.reload()}>Use a different email</button>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
