import { ActionForm } from '@/components/ActionForm'
import type { ActionState } from '@/lib/action-state'
import type { Identity } from '@/lib/disputes/types'

/** Legal name, date of birth, addresses and SSN: the details printed at the top of every dispute letter. */
export function IdentityForm({ action, identity, clientId, hasSsn, fallbackName, forAdmin = false }: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>
  identity: Identity | null
  clientId?: string
  hasSsn: boolean
  fallbackName: string
  forAdmin?: boolean
}) {
  const i = identity
  const you = forAdmin ? 'the client' : 'you'
  return (
    <ActionForm action={action} submit="Save details" reset={false}>
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      <label className="field">Full legal name<span className="hint">Exactly as it appears on {forAdmin ? 'their' : 'your'} ID, including middle name and Jr./Sr.</span>
        <input className="input" name="legal_name" required maxLength={160} defaultValue={i?.legal_name ?? fallbackName} autoComplete="name" />
      </label>
      <div className="row2">
        <label className="field">Date of birth<input className="input" type="date" name="dob" defaultValue={i?.dob ?? ''} autoComplete="bday" /></label>
        <label className="field">Social Security number
          <span className="hint">{i?.ssn_last4 ? `Saved, ending in ${i.ssn_last4}. Leave blank to keep it.` : `Encrypted. Only ${forAdmin ? 'admins' : 'your consultant'} can see it.`}</span>
          <input className="input" name="ssn" inputMode="numeric" autoComplete="off" maxLength={11} placeholder={i?.ssn_last4 ? `•••-••-${i.ssn_last4}` : '123-45-6789'} />
        </label>
      </div>
      <label className="field">Street address<input className="input" name="address_line1" required maxLength={200} defaultValue={i?.address_line1 ?? ''} autoComplete="address-line1" /></label>
      <label className="field">Apt, suite, unit (optional)<input className="input" name="address_line2" maxLength={200} defaultValue={i?.address_line2 ?? ''} autoComplete="address-line2" /></label>
      <div className="d-row3">
        <label className="field">City<input className="input" name="city" required maxLength={100} defaultValue={i?.city ?? ''} autoComplete="address-level2" /></label>
        <label className="field">State<input className="input" name="state" required maxLength={2} defaultValue={i?.state ?? ''} placeholder="CA" autoComplete="address-level1" /></label>
        <label className="field">ZIP<input className="input" name="zip" required maxLength={10} defaultValue={i?.zip ?? ''} inputMode="numeric" autoComplete="postal-code" /></label>
      </div>
      <label className="field">Every address {you} lived at in the last 7 years<span className="hint">One per line. This is how we spot addresses that are not {forAdmin ? 'theirs' : 'yours'}.</span>
        <textarea className="input" name="previous_addresses" maxLength={3000} defaultValue={i?.previous_addresses.join('\n') ?? ''} placeholder={'123 Main St, Sacramento, CA 95814\n456 Oak Ave Apt 2, Elk Grove, CA 95624'} />
      </label>
      <label className="field">Other names {you} have used (optional)<span className="hint">Maiden name, nicknames on accounts. One per line.</span>
        <textarea className="input" name="other_names" maxLength={1000} defaultValue={i?.other_names.join('\n') ?? ''} style={{ minHeight: 70 }} />
      </label>
      {hasSsn && forAdmin && <p className="small muted" style={{ margin: 0 }}>🔒 Full SSN is stored encrypted and is only filled in on the printed letter.</p>}
    </ActionForm>
  )
}
