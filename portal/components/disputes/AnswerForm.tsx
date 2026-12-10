'use client'

import { useActionState, useState } from 'react'
import type { ActionState } from '@/lib/action-state'

/** Two buttons: "this is wrong" (goes in a letter) or "this is correct" (never disputed). */
export function AnswerForm({ action, itemId, yes, no, current }: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>
  itemId: string
  yes: string
  no: string
  current: 'pending' | 'confirmed' | 'declined'
}) {
  const [state, run, pending] = useActionState(action, null)
  const [note, setNote] = useState(false)
  return (
    <form action={run} className="form-row" style={{ gap: 8 }}>
      <input type="hidden" name="item_id" value={itemId} />
      {note && <textarea className="input" name="note" maxLength={1000} placeholder="Anything we should know? For example: I moved out in 2019, or I paid this in full in March." style={{ minHeight: 70 }} />}
      <div className="item-actions">
        <button className={`btn btn-sm ${current === 'confirmed' ? 'btn-money' : 'btn-book'}`} name="answer" value="yes" disabled={pending}>{current === 'confirmed' ? '✓ ' : ''}{yes}</button>
        <button className={`btn btn-sm ${current === 'declined' ? 'btn-money' : 'btn-ghost'}`} name="answer" value="no" disabled={pending}>{current === 'declined' ? '✓ ' : ''}{no}</button>
        {!note && <button type="button" className="link small" onClick={() => setNote(true)}>Add a note</button>}
        {state && <span className={state.ok ? 'ok-msg' : 'error'} role="status">{state.message}</span>}
      </div>
    </form>
  )
}
