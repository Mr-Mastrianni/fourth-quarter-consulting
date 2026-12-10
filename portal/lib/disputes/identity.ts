import 'server-only'
import { z } from 'zod'
import type { createClient } from '@/lib/supabase/server'
import { encryptionReady, encryptSsn, normalizeSsn } from './crypto'

const t = (max: number) => z.string().trim().max(max)
const schema = z.object({
  legal_name: t(160).min(2, 'Enter your full legal name.'),
  other_names: t(1000),
  dob: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter your date of birth.').or(z.literal('')),
  address_line1: t(200).min(3, 'Enter your street address.'),
  address_line2: t(200),
  city: t(100).min(2, 'Enter your city.'),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use the 2-letter state code, like CA.'),
  zip: z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'Enter a 5-digit ZIP code.'),
  previous_addresses: t(3000),
  ssn: t(20),
})

const lines = (s: string) => s.split(/\n|;/).map((x) => x.trim()).filter(Boolean).slice(0, 20)

/** Saves identity details. Encrypts the SSN when one is given; leaving it blank keeps the saved one. */
export async function saveIdentity(supabase: Awaited<ReturnType<typeof createClient>>, clientId: string, f: FormData): Promise<{ ok: boolean; message: string }> {
  const p = schema.safeParse(Object.fromEntries(['legal_name', 'other_names', 'dob', 'address_line1', 'address_line2', 'city', 'state', 'zip', 'previous_addresses', 'ssn'].map((k) => [k, f.get(k)?.toString() ?? ''])))
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? 'Check the form.' }
  const v = p.data
  const row: Record<string, unknown> = {
    client_id: clientId,
    legal_name: v.legal_name,
    other_names: lines(v.other_names).map((x) => x.slice(0, 160)),
    dob: v.dob || null,
    address_line1: v.address_line1,
    address_line2: v.address_line2 || null,
    city: v.city,
    state: v.state,
    zip: v.zip,
    previous_addresses: lines(v.previous_addresses).map((x) => x.slice(0, 300)),
  }
  if (v.ssn) {
    const ssn = normalizeSsn(v.ssn)
    if (!ssn) return { ok: false, message: 'That Social Security number does not look right. Use 9 digits, like 123-45-6789.' }
    if (!encryptionReady()) return { ok: false, message: 'Secure SSN storage is not switched on yet, so the number was not saved. Your other details were not saved either. Please tell your consultant.' }
    row.ssn_ciphertext = encryptSsn(ssn)
    row.ssn_last4 = ssn.slice(-4)
  }
  // Plain insert or update (not upsert): the SSN column is write-only for signed-in users.
  const { data: existing } = await supabase.from('client_identity').select('client_id').eq('client_id', clientId).maybeSingle()
  const { error } = existing
    ? await supabase.from('client_identity').update(row).eq('client_id', clientId)
    : await supabase.from('client_identity').insert(row)
  if (error) return { ok: false, message: 'Could not save your details. Please try again.' }
  return { ok: true, message: v.ssn ? 'Saved. Your SSN is encrypted.' : 'Saved.' }
}
