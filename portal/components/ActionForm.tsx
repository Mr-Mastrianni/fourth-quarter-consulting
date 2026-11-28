'use client'

import { useActionState, useEffect, useRef } from 'react'
import type { ActionState } from '@/lib/action-state'

/** A form bound to a server action that shows the result inline and clears itself on success. */
export function ActionForm({ action, children, className = 'form-row', submit, reset = true, confirm }: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>
  children: React.ReactNode
  className?: string
  submit: string
  reset?: boolean
  confirm?: string
}) {
  const [state, run, pending] = useActionState(action, null)
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => { if (state?.ok && reset) ref.current?.reset() }, [state, reset])
  return (
    <form ref={ref} action={run} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault() }}>
      {children}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-book btn-sm" disabled={pending}>{pending ? 'Saving…' : submit}</button>
        {state && <span className={state.ok ? 'ok-msg' : 'error'} role="status">{state.message}</span>}
      </div>
    </form>
  )
}
