'use client'

import { useActionState, useEffect } from 'react'
import { makeSignInLink, type LinkState } from './actions'

export function SignInLink({ email }: { email?: string }) {
  const [state, run, pending] = useActionState<LinkState, FormData>(makeSignInLink, null)
  useEffect(() => { if (state?.link) navigator.clipboard.writeText(state.link).catch(() => {}) }, [state])
  return (
    <form action={run} className="form-row">
      {email ? <input type="hidden" name="email" value={email} /> : (
        <label className="field">Their email<input className="input" name="email" type="email" required maxLength={200} /></label>
      )}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-sm" disabled={pending}>{pending ? 'Making link…' : 'Get a sign-in link'}</button>
        {state && <span className={state.ok ? 'ok-msg' : 'error'} role="status">{state.message}</span>}
      </div>
      {state?.link && <input className="input" readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} aria-label="Sign-in link" />}
    </form>
  )
}
