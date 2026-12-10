import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { DocUpload } from '@/components/disputes/DocUpload'
import { IdentityForm } from '@/components/disputes/IdentityForm'
import '@/components/disputes/disputes.css'
import { LiquidText } from '@/components/LiquidText'
import { fmtDate, fmtDue } from '@/components/Timeline'
import { encryptionReady } from '@/lib/disputes/crypto'
import { getWorkspace } from '@/lib/disputes/data'
import { letterSsnMode } from '@/lib/disputes/letters'
import { REASONS, reasonOf } from '@/lib/disputes/reasons'
import { BUREAU_INFO, BUREAUS, DOC_TYPES, type DisputeItem, type DisputeLetter } from '@/lib/disputes/types'
import { getClientDetail } from '@/lib/data'
import {
  addManualItem, adminSaveIdentity, analyzeReport, cancelLetter, editItem, generateLetters, markMailed,
  recordClientAnswer, recordOutcome, reviewItems, saveLetter, setDocType,
} from '../../../disputes/actions'

export const metadata: Metadata = { title: 'Credit disputes' }
// Reading a long credit report with the AI can take a few minutes.
export const maxDuration = 300

const SOURCE = { rule: 'Rule', ai: 'AI suggestion', manual: 'Added by team' } as const
const LETTER_STATUS: Record<DisputeLetter['status'], { label: string; tone: string }> = {
  draft: { label: 'Draft: needs your review', tone: 'gold' }, approved: { label: 'Approved: ready to print', tone: 'green' },
  printed: { label: 'Printed: mark mailed', tone: 'green' }, mailed: { label: 'Mailed: waiting on the bureau', tone: '' },
  answered: { label: 'Answered', tone: 'green' }, canceled: { label: 'Canceled', tone: '' },
}

export default async function ClientDisputes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const detail = await getClientDetail(id)
  if (!detail) notFound()
  const c = detail.client
  const w = await getWorkspace(id)
  const hidden = <input type="hidden" name="client_id" value={c.id} />
  const first = c.full_name.split(' ')[0]

  const live = w.items.filter((i) => !i.outcome)
  const toReview = live.filter((i) => i.admin_status === 'pending')
  const waiting = live.filter((i) => i.admin_status === 'approved' && i.client_status === 'pending' && !i.letter_id)
  const ready = live.filter((i) => i.admin_status === 'approved' && i.client_status === 'confirmed' && !i.letter_id)
  const closed = w.items.filter((i) => i.admin_status === 'rejected' || (i.client_status === 'declined' && !i.letter_id))
  const letters = w.letters.filter((l) => l.status !== 'canceled')
  const toPrint = letters.filter((l) => l.status === 'approved' || l.status === 'printed')
  const reportDocs = w.docs.filter((d) => d.doc_type === 'credit_report' || (d.doc_type === 'other' && /\.pdf$/i.test(d.path)))

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href={`/admin/clients/${c.id}`} className="small" style={{ color: '#b8c8e2' }}>← {c.full_name}</Link>
          <h1 className="big h2" style={{ margin: '10px 0 6px' }}><LiquidText text="Credit disputes" /></h1>
          <p style={{ margin: 0, color: '#d6e0f0' }}>Upload → analyze → you approve → {first} confirms → letters → you approve → print and mail.</p>
          <div className="pipeline">
            <div><b>{toReview.length}</b>to review</div>
            <div><b>{waiting.length}</b>waiting on {first}</div>
            <div><b>{ready.length}</b>ready for letters</div>
            <div><b>{letters.filter((l) => l.status === 'draft').length + toPrint.length}</b>letters to finish</div>
            <div><b>{letters.filter((l) => l.status === 'mailed').length}</b>at the bureaus</div>
          </div>
        </div>
      </section>

      <div className="wrap page">
        {!w.ready && (
          <div className="panel setup-panel" style={{ marginBottom: 20 }}>
            <h2>One setup step</h2>
            <p>In Supabase, open <strong>SQL Editor</strong>, paste the file <code>disputes-setup.sql</code> from your project files, and press <strong>Run</strong>.</p>
          </div>
        )}
        {w.ready && !encryptionReady() && letterSsnMode() === 'full' && (
          <div className="panel setup-panel" style={{ marginBottom: 20 }}>
            <h2>Turn on secure SSN storage</h2>
            <p>Add <code>PII_ENCRYPTION_KEY</code> in Vercel (see the setup notes). Until then, clients cannot save an SSN and letters print only the last 4 digits, if known.</p>
          </div>
        )}

        <div className="grid detail-grid">
          <div className="grid" style={{ alignContent: 'start' }}>
            {toPrint.length > 0 && (
              <section className="panel review-panel">
                <div className="panel-head"><h2>Ready to print</h2><a className="btn btn-money btn-sm" href={`/admin/disputes/print?ids=${toPrint.map((l) => l.id).join(',')}`} target="_blank" rel="noopener">🖨️ Print all {toPrint.length}</a></div>
                <p className="small muted" style={{ marginTop: 0 }}>Opens one PDF: each letter, then copies of the ID and proof of address. Have {first} sign each letter, then mail it (certified mail with return receipt is best) and mark it mailed below.</p>
              </section>
            )}

            <section className="panel">
              <div className="panel-head"><h2>Findings to review</h2><span className="pill">{toReview.length}</span></div>
              {toReview.length ? (
                <>
                  <p className="small muted" style={{ marginTop: 0 }}>Approve only items that look truly inaccurate or incomplete. Approved items go to {first}&apos;s portal to confirm. Dashed cards are AI suggestions: check them against the report.</p>
                  {BUREAUS.map((b) => {
                    const mine = toReview.filter((i) => i.bureau === b)
                    if (!mine.length) return null
                    return (
                      <div key={b}>
                        <div className="bureau-head">
                          <h3>{BUREAU_INFO[b].name}</h3>
                          <ActionForm action={reviewItems} submit={`Approve all ${mine.filter((i) => i.source === 'rule' && !reasonOf(i.reason).caution).length} rule findings`} className="inline" reset={false}>
                            {hidden}<input type="hidden" name="admin_status" value="approved" />
                            {mine.filter((i) => i.source === 'rule' && !reasonOf(i.reason).caution).map((i) => <input key={i.id} type="hidden" name="item_id" value={i.id} />)}
                          </ActionForm>
                        </div>
                        <ul className="items">{mine.map((i) => <ItemCard key={i.id} item={i} clientId={c.id} mode="review" />)}</ul>
                      </div>
                    )
                  })}
                </>
              ) : <p className="empty">{w.reports.length ? 'Nothing waiting. Analyze a new report or add an item by hand.' : 'Upload and analyze a credit report to find items.'}</p>}
            </section>

            {waiting.length > 0 && (
              <section className="panel">
                <div className="panel-head"><h2>Waiting on {first}</h2><span className="pill gold">{waiting.length}</span></div>
                <p className="small muted" style={{ marginTop: 0 }}>{first} answers these on their Disputes page. If they answer by phone, record it here.</p>
                <ul className="items">{waiting.map((i) => <ItemCard key={i.id} item={i} clientId={c.id} mode="waiting" />)}</ul>
              </section>
            )}

            <section className="panel">
              <div className="panel-head"><h2>Letters</h2>{ready.length > 0 && <span className="pill green">{ready.length} confirmed item{ready.length === 1 ? '' : 's'} ready</span>}</div>
              {ready.length > 0 && (
                <ActionForm action={generateLetters} submit={`Draft letters for ${ready.length} item${ready.length === 1 ? '' : 's'}`} reset={false}>
                  {hidden}
                  <p className="small muted" style={{ margin: 0 }}>One letter per bureau: {BUREAUS.filter((b) => ready.some((i) => i.bureau === b)).map((b) => `${BUREAU_INFO[b].name} (${ready.filter((i) => i.bureau === b).length})`).join(', ')}.</p>
                </ActionForm>
              )}
              {letters.length ? <div className="grid" style={{ marginTop: 14 }}>{letters.map((l) => <LetterCard key={l.id} letter={l} items={w.items.filter((i) => i.letter_id === l.id)} clientId={c.id} />)}</div>
                : !ready.length && <p className="empty">Letters appear here once {first} confirms items you approved.</p>}
            </section>

            {closed.length > 0 && (
              <section className="panel">
                <details>
                  <summary><strong>Not disputing ({closed.length})</strong> <span className="small muted">rejected by you, or {first} said it is correct</span></summary>
                  <ul className="items" style={{ marginTop: 12 }}>{closed.map((i) => <ItemCard key={i.id} item={i} clientId={c.id} mode="closed" />)}</ul>
                </details>
              </section>
            )}
          </div>

          <aside className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <h2>Credit report</h2>
              <DocUpload clientId={c.id} docType="credit_report" label="Upload report PDF" pdfOnly />
              {reportDocs.length > 0 && (
                <ul className="doc-slots" style={{ marginTop: 14 }}>
                  {reportDocs.map((d) => {
                    const runs = w.reports.filter((r) => r.document_id === d.id)
                    const last = runs[0]
                    return (
                      <li key={d.id} className="doc-slot">
                        <div style={{ flex: '1 1 160px' }}>
                          {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer"><strong>📄 {d.name}</strong></a> : <strong>📄 {d.name}</strong>}
                          <div className="small muted">Uploaded {fmtDate(d.created_at)}{last ? ` · ${last.status === 'parsed' ? `analyzed ${fmtDate(last.parsed_at ?? last.created_at)}${last.source ? ` (${last.source})` : ''}` : last.status === 'failed' ? 'last try failed' : 'analyzing…'}` : ''}</div>
                          {last?.status === 'failed' && last.error && <div className="error small">{last.error}</div>}
                        </div>
                        <ActionForm action={analyzeReport} submit={last ? 'Analyze again' : 'Analyze'} className="inline" reset={false}>
                          {hidden}<input type="hidden" name="doc_id" value={d.id} />
                        </ActionForm>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="small muted" style={{ margin: '12px 0 0' }}>Analyzing takes 1 to 3 minutes. SSNs are removed before the report goes to the AI. Re-analyzing never duplicates items.</p>
            </section>

            <section className="panel">
              <h2>Identity</h2>
              <IdentityForm action={adminSaveIdentity} identity={w.identity} clientId={c.id} hasSsn={w.hasSsn} fallbackName={c.full_name} forAdmin />
            </section>

            <section className="panel">
              <h2>Documents</h2>
              <ul className="doc-slots">
                {(['id', 'ssn_card', 'proof_of_address'] as const).map((t) => {
                  const have = w.docs.filter((d) => d.doc_type === t)
                  return (
                    <li key={t} className={`doc-slot ${have.length ? 'have' : ''}`}>
                      <div style={{ flex: '1 1 160px' }}>
                        <strong>{DOC_TYPES[t]}</strong>
                        {have.length ? have.slice(0, 2).map((d) => <div key={d.id} className="small">{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer">{d.name}</a> : d.name}{d.verified_at ? ' ✓ checked' : ''}</div>) : <div className="small muted">Missing</div>}
                      </div>
                      <DocUpload clientId={c.id} docType={t} label={have.length ? 'Replace' : 'Upload'} />
                    </li>
                  )
                })}
              </ul>
              {w.docs.length > 0 && (
                <details style={{ marginTop: 12 }}>
                  <summary className="small"><strong>Label or check files ({w.docs.length})</strong></summary>
                  <ul className="plain" style={{ marginTop: 10 }}>
                    {w.docs.map((d) => (
                      <li key={d.id} style={{ display: 'grid', gap: 6 }}>
                        <span className="small">{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer">{d.name}</a> : d.name}</span>
                        <ActionForm action={setDocType} submit="Save" className="inline" reset={false}>
                          {hidden}<input type="hidden" name="doc_id" value={d.id} />
                          <select className="input" name="doc_type" defaultValue={d.doc_type} aria-label="Document type">{Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                          <label className="check"><input type="checkbox" name="verify" defaultChecked={!!d.verified_at} /> Checked: clear, current and matches the client</label>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <p className="small muted" style={{ margin: '10px 0 0' }}>Links expire after 5 minutes. The newest checked ID and proof of address are enclosed with each letter. HEIC photos can’t be added to the PDF automatically.</p>
            </section>

            <section className="panel">
              <h2>Add an item by hand</h2>
              <ActionForm action={addManualItem} submit="Add item">
                {hidden}
                <div className="row2">
                  <label className="field">Bureau<select className="input" name="bureau">{BUREAUS.map((b) => <option key={b} value={b}>{BUREAU_INFO[b].name}</option>)}</select></label>
                  <label className="field">Type<select className="input" name="reason" defaultValue="manual">{Object.entries(REASONS).filter(([k]) => k !== 'ai_flag').map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}</select></label>
                </div>
                <label className="field">Item<input className="input" name="item_label" required maxLength={300} placeholder="CAPITAL ONE #5178****" /></label>
                <label className="field">What the report says<input className="input" name="reported_value" maxLength={1000} /></label>
                <label className="field">What is correct (optional)<input className="input" name="correct_value" maxLength={1000} /></label>
                <label className="field">Why it is wrong<span className="hint">Facts only, in the client’s voice for &quot;Added by your team&quot; items. This goes in the letter.</span><textarea className="input" name="explanation" required maxLength={2000} /></label>
              </ActionForm>
            </section>
          </aside>
        </div>
      </div>
    </>
  )
}

function ItemCard({ item: i, clientId, mode }: { item: DisputeItem; clientId: string; mode: 'review' | 'waiting' | 'closed' }) {
  const r = reasonOf(i.reason)
  const hid = <><input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="item_id" value={i.id} /></>
  return (
    <li className={`item ${i.source === 'ai' ? 'ai' : ''}`}>
      <div className="item-head">
        <strong>{i.item_label}</strong>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="pill">{BUREAU_INFO[i.bureau].name}</span>
          <span className={`pill ${i.source === 'ai' ? 'gold' : ''}`}>{SOURCE[i.source]}</span>
          <span className="pill">{i.source === 'ai' ? 'Review carefully' : r.label}</span>
          {mode === 'closed' && <span className="pill red">{i.admin_status === 'rejected' ? 'Rejected' : 'Client: correct'}</span>}
        </span>
      </div>
      <dl>
        {i.reported_value && <><dt>Reported</dt><dd>{i.reported_value}</dd></>}
        {i.correct_value && <><dt>Correct</dt><dd>{i.correct_value}</dd></>}
        {i.explanation && <><dt>Why</dt><dd>{i.explanation}</dd></>}
        {i.client_note && <><dt>Client note</dt><dd>{i.client_note}</dd></>}
      </dl>
      {r.caution && mode === 'review' && <div className="caution">{r.caution}</div>}
      <div className="item-actions">
        {mode !== 'waiting' && i.admin_status !== 'approved' && (
          <ActionForm action={reviewItems} submit="Approve" className="inline" reset={false}>{hid}<input type="hidden" name="admin_status" value="approved" /></ActionForm>
        )}
        {mode === 'review' && <ActionForm action={reviewItems} submit="Reject" className="inline" reset={false}>{hid}<input type="hidden" name="admin_status" value="rejected" /></ActionForm>}
        {mode === 'waiting' && <ActionForm action={reviewItems} submit="Withdraw" className="inline" reset={false}>{hid}<input type="hidden" name="admin_status" value="pending" /></ActionForm>}
      </div>
      {mode !== 'closed' && (
        <details>
          <summary className="small"><strong>{mode === 'waiting' ? 'Record the client’s answer, or edit' : 'Edit wording'}</strong></summary>
          {mode === 'waiting' && (
            <ActionForm action={recordClientAnswer} submit="Record answer" reset={false}>
              {hid}
              <div className="row2">
                <label className="field">Client says<select className="input" name="answer"><option value="confirmed">{r.yes} (dispute it)</option><option value="declined">{r.no} (don’t dispute)</option></select></label>
                <label className="field">How they told you<input className="input" name="how" required maxLength={300} placeholder="Phone call, 12/10" /></label>
              </div>
            </ActionForm>
          )}
          <ActionForm action={editItem} submit="Save wording" reset={false}>
            {hid}
            <label className="field">Reported<input className="input" name="reported_value" defaultValue={i.reported_value ?? ''} maxLength={1000} /></label>
            <label className="field">Correct<input className="input" name="correct_value" defaultValue={i.correct_value ?? ''} maxLength={1000} /></label>
            <label className="field">Why<textarea className="input" name="explanation" defaultValue={i.explanation ?? ''} maxLength={2000} /></label>
          </ActionForm>
        </details>
      )}
    </li>
  )
}

function LetterCard({ letter: l, items, clientId }: { letter: DisputeLetter; items: DisputeItem[]; clientId: string }) {
  const s = LETTER_STATUS[l.status]
  const hid = <><input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="letter_id" value={l.id} /></>
  const today = new Date().toISOString().slice(0, 10)
  const late = l.status === 'mailed' && !!l.response_due && l.response_due < today
  return (
    <div className="item">
      <div className="item-head">
        <strong>{BUREAU_INFO[l.bureau].name} · round {l.round} · {items.length} item{items.length === 1 ? '' : 's'}</strong>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className={`pill ${late ? 'red' : s.tone}`}>{late ? 'Answer overdue' : s.label}</span>
          {l.response_due && l.status === 'mailed' && <span className="pill">Due {fmtDue(l.response_due)}</span>}
        </span>
      </div>

      {l.status === 'draft' && (
        <ActionForm action={saveLetter} submit="Save changes" reset={false}>
          {hid}
          <textarea className="input letter-text" name="body" defaultValue={l.body} maxLength={60000} aria-label="Letter text" />
          <p className="small muted" style={{ margin: 0 }}>{'{{SSN}}'} is replaced with the full number only in the printed PDF. Lines starting with # print as headings.</p>
          <label className="check"><input type="checkbox" name="approve" /> I reviewed this letter. Every item is accurate to the best of our knowledge and confirmed by the client. Approve it for printing.</label>
        </ActionForm>
      )}

      {(l.status === 'approved' || l.status === 'printed') && (
        <>
          <div className="item-actions">
            <a className="btn btn-money btn-sm" href={`/admin/disputes/print?ids=${l.id}`} target="_blank" rel="noopener">🖨️ {l.status === 'printed' ? 'Print again' : 'Print'}</a>
            <span className="small muted">{l.printed_at ? `Printed ${fmtDate(l.printed_at)}` : `Approved ${l.approved_at ? fmtDate(l.approved_at) : ''}`}</span>
          </div>
          <ActionForm action={markMailed} submit="Mark mailed" reset={false}>
            {hid}
            <div className="row2">
              <label className="field">Mailed on<input className="input" type="date" name="mailed_on" defaultValue={today} required /></label>
              <label className="field">Certified mail tracking # (optional)<input className="input" name="tracking" maxLength={60} /></label>
            </div>
          </ActionForm>
        </>
      )}

      {(l.status === 'mailed' || l.status === 'answered') && (
        <>
          <p className="small muted" style={{ margin: 0 }}>Mailed {l.mailed_at ? fmtDate(l.mailed_at) : ''}{l.tracking_number ? ` · tracking ${l.tracking_number}` : ''}. When the bureau answers, record what happened to each item.</p>
          <ul className="plain">
            {items.map((i) => (
              <li key={i.id} style={{ display: 'grid', gap: 6 }}>
                <span className="small"><strong>{i.item_label}</strong>{i.outcome && <span className={`pill ${i.outcome === 'deleted' || i.outcome === 'corrected' ? 'green' : ''}`} style={{ marginLeft: 8 }}>{i.outcome.replace('_', ' ')}</span>}</span>
                <ActionForm action={recordOutcome} submit="Save result" className="inline" reset={false}>
                  <input type="hidden" name="client_id" value={clientId} /><input type="hidden" name="item_id" value={i.id} />
                  <select className="input" name="outcome" defaultValue={i.outcome ?? 'deleted'} aria-label="Result">
                    <option value="deleted">Deleted</option><option value="corrected">Corrected</option><option value="verified">Verified (stays)</option><option value="no_response">No answer in 30 days</option>
                  </select>
                </ActionForm>
              </li>
            ))}
          </ul>
        </>
      )}

      {l.status !== 'draft' && l.status !== 'mailed' && l.status !== 'answered' && (
        <details><summary className="small"><strong>Read the letter</strong></summary><pre className="letter-text" style={{ minHeight: 0 }}>{l.body}</pre></details>
      )}
      {['draft', 'approved', 'printed'].includes(l.status) && (
        <ActionForm action={cancelLetter} submit="Cancel letter" className="inline" confirm="Cancel this letter? Its items go back to the ready list." reset={false}>{hid}</ActionForm>
      )}
    </div>
  )
}
