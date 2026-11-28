import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { SITE_URL } from './config'

/** Signing key for unsubscribe links. Derived from a server secret so links cannot be forged. */
function key() {
  const k = process.env.UNSUBSCRIBE_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'dev-only-unsubscribe-key'
  return createHmac('sha256', 'fq-unsubscribe').update(k).digest()
}

const sign = (email: string) => createHmac('sha256', key()).update(email.toLowerCase()).digest('base64url').slice(0, 32)

export function unsubscribeUrl(email: string) {
  const e = Buffer.from(email.toLowerCase()).toString('base64url')
  return `${SITE_URL}/unsubscribe?e=${e}&t=${sign(email)}`
}

/** Returns the email address when the token matches, otherwise null. */
export function verifyUnsubscribe(e: string | null, t: string | null): string | null {
  if (!e || !t) return null
  let email: string
  try { email = Buffer.from(e, 'base64url').toString('utf8').toLowerCase() } catch { return null }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  const want = Buffer.from(sign(email))
  const got = Buffer.from(t)
  return want.length === got.length && timingSafeEqual(want, got) ? email : null
}
