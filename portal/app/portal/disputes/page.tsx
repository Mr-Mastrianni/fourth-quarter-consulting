import type { Metadata } from 'next'
import { AnswerForm } from '@/components/disputes/AnswerForm'
import { DocUpload } from '@/components/disputes/DocUpload'
import { IdentityForm } from '@/components/disputes/IdentityForm'
import '@/components/disputes/disputes.css'
import { LiquidText } from '@/components/LiquidText'
import { fmtDate } from '@/components/Timeline'
import { requireClient } from '@/lib/auth'
import { getClientDisputes } from '@/lib/disputes/data'
import { reasonOf } from '@/lib/disputes/reasons'
import { BUREAU_INFO, DOC_TYPES, type DisputeItem, type DocType } from '@/lib/disputes/types'
import { answerItem, clientSaveIdentity } from './actions'

export const metadata: Metadata = { title: 'Credit disputes' }

const SLOTS: { type: DocType; help: string; pdfOnly?: boolean }[] = [
  { type: 'id', help: 'Driver’s license, state ID or passport. Clear photo of the front, all four corners showing.' },
  { type: 'ssn_card', help: 'A photo of your Social Security card. The bureaus use it to confirm who you are.' },
  { type: 'proof_of_address', help: 'A utility bill, bank statement or lease from the last 60 days, showing your name and current address.' },
  { type: 'credit_report', help: 'Your 3-bureau report as a PDF (for example from IdentityIQ, SmartCredit or AnnualCreditReport.com).', pdfOnly: true },
]

export default async function DisputesPage() {
  const { client, preview } = await requireClient('/portal/disputes')
  const d = await getClientDisputes(client)
  const toAnswer = d.items.filter((i) => !i.letter_id)
  const open = toAnswer.filter((i) => i.client_status === 'pending')
  const sent = d.items.filter((i) => i.letter_id)

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 30 }}>
        <div className="wrap">
          <span className="eyebrow">Credit restoration</span>
          <h1 className="big h1"><LiquidText text="Your Disputes" /></h1>
          <p className="lead" style={{ maxWidth: '60ch' }}>Four steps: your details, your documents, your credit report, then you confirm each item we found. We only dispute what you tell us is wrong.</p>
        </div>
      </section>

      <div className="wrap page">
        {!d.ready && <div className="panel"><p className="muted" style={{ margin: 0 }}>This section is being set up. Check back soon.</p></div>}

        {d.ready && (
          <div className="grid" style={{ gap: 20 }}>
            {open.length > 0 && (
              <section className="panel review-panel">
                <div className="panel-head"><h2>Please check these items</h2><span className="pill gold">{open.length} to answer</span></div>
                <p className="muted" style={{ marginTop: 0 }}>We found these on your credit report. Tell us honestly whether each one is wrong. We only dispute items you say are wrong. Disputing correct information is against the law, and it does not help your credit.</p>
                <ItemList items={open} />
              </section>
            )}

            <div className="grid g2">
              <section className="panel">
                <h2>1. Your details</h2>
                <p className="small muted" style={{ marginTop: 0 }}>These go at the top of each dispute letter, so the bureaus can find your file.</p>
                <IdentityForm action={clientSaveIdentity} identity={d.identity} hasSsn={!!d.identity?.ssn_last4} fallbackName={client.full_name} />
              </section>

              <section className="panel" style={{ alignSelf: 'start' }}>
                <h2>2. Your documents</h2>
                <p className="small muted" style={{ marginTop: 0 }}>The bureaus ask for proof of who you are and where you live. Copies go in the envelope with each letter.</p>
                <ul className="doc-slots">
                  {SLOTS.map((s) => {
                    const have = d.docs.filter((x) => x.doc_type === s.type)
                    return (
                      <li key={s.type} className={`doc-slot ${have.length ? 'have' : ''}`}>
                        <div style={{ flex: '1 1 220px' }}>
                          <strong>{s.type === 'credit_report' ? '3. ' : ''}{DOC_TYPES[s.type]}</strong>
                          {have.length ? <div className="small muted">✓ Uploaded {fmtDate(have[0].created_at)}{have[0].verified_at ? ' · checked by your team' : ''}</div> : <div className="small muted">{s.help}</div>}
                        </div>
                        <DocUpload clientId={client.id} docType={s.type} label={have.length ? 'Replace' : 'Upload'} readOnly={preview} pdfOnly={s.pdfOnly} />
                      </li>
                    )
                  })}
                </ul>
                <p className="small muted" style={{ marginTop: 14, marginBottom: 0 }}>🔒 Files are stored privately and encrypted. Only you and your consultant can open them.</p>
              </section>
            </div>

            {toAnswer.length > open.length && (
              <section className="panel">
                <h2>4. Items you answered</h2>
                <p className="small muted" style={{ marginTop: 0 }}>You can change an answer until the letter is printed.</p>
                <ItemList items={toAnswer.filter((i) => i.client_status !== 'pending')} />
              </section>
            )}

            {(sent.length > 0 || d.history.length > 0) && (
              <section className="panel">
                <h2>Sent to the bureaus</h2>
                {d.history.length ? (
                  <ul className="plain">{d.history.map((h, n) => <li key={n}><span>{h.title}</span><span className="small muted">{fmtDate(h.created_at)}</span></li>)}</ul>
                ) : <p className="muted">Your letters are being prepared.</p>}
                <p className="small muted" style={{ marginBottom: 0 }}>Each bureau has 30 days from receiving a letter to finish its investigation and must send you the results in writing. Please forward any letters you get from them to your consultant.</p>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  )
}

function ItemList({ items }: { items: DisputeItem[] }) {
  return (
    <ul className="items">
      {items.map((i) => {
        const r = reasonOf(i.reason)
        return (
          <li key={i.id} className={`item ${i.client_status === 'confirmed' ? 'ok' : i.client_status === 'declined' ? 'no' : ''}`}>
            <div className="item-head"><strong>{i.item_label}</strong><span className="pill">{BUREAU_INFO[i.bureau].name}</span></div>
            <dl>
              {i.reported_value && <><dt>Report says</dt><dd>{i.reported_value}</dd></>}
              {i.correct_value && <><dt>We think</dt><dd>{i.correct_value}</dd></>}
            </dl>
            <p style={{ margin: 0, fontWeight: 700 }}>{i.client_question ?? r.ask}</p>
            <AnswerForm action={answerItem} itemId={i.id} yes={r.yes} no={r.no} current={i.client_status} />
          </li>
        )
      })}
    </ul>
  )
}
