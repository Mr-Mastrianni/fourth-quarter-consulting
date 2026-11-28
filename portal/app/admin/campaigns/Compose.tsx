'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import type { ActionState } from '@/lib/action-state'
import { countAudience, draftCampaign, sendCampaign, sendTest } from './actions'

type Opt = { id: string | number; name: string }

export function Compose({ statuses, stages, tags, aiOn, calendly }: { statuses: Opt[]; stages: Opt[]; tags: string[]; aiOn: boolean; calendly: string }) {
  const form = useRef<HTMLFormElement>(null)
  const [group, setGroup] = useState<'leads' | 'clients'>('leads')
  const [count, setCount] = useState<number | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [brief, setBrief] = useState('')
  const [aiErr, setAiErr] = useState<string | null>(null)
  const [drafting, startDraft] = useTransition()
  const [sent, send, sending] = useActionState<ActionState, FormData>(sendCampaign, null)
  const [test, sendT, testing] = useActionState<ActionState, FormData>(sendTest, null)

  const recount = () => {
    if (!form.current) return
    const f = new FormData(form.current)
    countAudience(f).then(setCount).catch(() => setCount(null))
  }
  useEffect(recount, [group])

  const draft = () => startDraft(async () => {
    setAiErr(null)
    const r = await draftCampaign(brief)
    if (!r.ok) return setAiErr(r.error)
    if (r.subject) setSubject(r.subject)
    setBody(r.body)
  })

  return (
    <form ref={form} className="form-row" onChange={(e) => { if ((e.target as HTMLElement).closest('.aud')) recount() }}
      onSubmit={(e) => { if ((e.nativeEvent as SubmitEvent).submitter?.dataset.test) return; if (!window.confirm(`Send this to ${count ?? 'the selected'} people now? This cannot be undone.`)) e.preventDefault() }}
      action={send}>
      <div className="aud">
        <fieldset className="seg">
          <legend className="field">Who gets it</legend>
          <label className={group === 'leads' ? 'on' : ''}><input type="radio" name="group" value="leads" checked={group === 'leads'} onChange={() => setGroup('leads')} /> Leads who opted in</label>
          <label className={group === 'clients' ? 'on' : ''}><input type="radio" name="group" value="clients" checked={group === 'clients'} onChange={() => setGroup('clients')} /> Active clients</label>
        </fieldset>
        {group === 'leads' ? (
          <div className="chips" role="group" aria-label="Lead status">
            {statuses.map((s) => <label key={s.id} className="chip"><input type="checkbox" name="statuses" value={s.id} defaultChecked={['new', 'contacted'].includes(String(s.id))} /> {s.name}</label>)}
            {tags.length > 0 && (
              <select className="input" name="tag" defaultValue="" aria-label="Only this tag" style={{ width: 'auto' }}>
                <option value="">Any tag</option>
                {tags.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
          </div>
        ) : (
          <div className="chips" role="group" aria-label="Client stage">
            {stages.map((s) => <label key={s.id} className="chip"><input type="checkbox" name="stages" value={s.id} /> {s.name}</label>)}
            <span className="small muted">None ticked means every stage.</span>
          </div>
        )}
        <p className="aud-count">{count === null ? 'Counting…' : <><strong>{count}</strong> {count === 1 ? 'person' : 'people'} will get this. Unsubscribed people are always left out.</>}</p>
      </div>

      {aiOn && (
        <div className="ai-box">
          <label className="field">✨ Draft it with AI
            <input className="input" value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={1500} placeholder="e.g. Holiday tip: pay cards down before the statement date. Invite them to book a free call." />
          </label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-money btn-sm" onClick={draft} disabled={drafting}>{drafting ? 'Writing…' : 'Write it for me'}</button>
            {aiErr && <span className="error">{aiErr}</span>}
            {drafting && <span className="small muted">Takes about 10 to 20 seconds.</span>}
          </div>
        </div>
      )}

      <label className="field">Campaign name (only you see this)<input className="input" name="name" required maxLength={120} placeholder="December credit tips" /></label>
      <label className="field">Subject line<input className="input" name="subject" required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
      <label className="field">Email<textarea className="input" name="body" required rows={12} maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={'Hi {first_name},\n\n…'} /></label>
      <p className="small muted" style={{ margin: 0 }}>Type <code>{'{first_name}'}</code> to use each person&apos;s first name. Your address and an unsubscribe link are added at the bottom automatically.</p>
      <div className="row3">
        <label className="field" style={{ gridColumn: 'span 2' }}>Button link (optional)<input className="input" name="cta_url" type="url" defaultValue={calendly} placeholder="https://…" /></label>
        <label className="field">Button text<input className="input" name="cta_label" maxLength={40} defaultValue="Book a free call" /></label>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-book btn-sm" disabled={sending || !count}>{sending ? 'Sending…' : `Send to ${count ?? 0}`}</button>
        <button className="btn btn-ghost btn-sm" formAction={sendT} disabled={testing} data-test="1">
          {testing ? 'Sending…' : 'Send me a test'}
        </button>
        {sent && <span className={sent.ok ? 'ok-msg' : 'error'} role="status">{sent.message}</span>}
        {test && <span className={test.ok ? 'ok-msg' : 'error'} role="status">{test.message}</span>}
      </div>
    </form>
  )
}
