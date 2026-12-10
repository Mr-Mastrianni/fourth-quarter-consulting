import 'server-only'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/**
 * Field encryption for Social Security numbers: AES-256-GCM with a key that lives only in Vercel
 * (PII_ENCRYPTION_KEY, 32 random bytes as base64). Make one with: openssl rand -base64 32
 * Losing or changing the key makes saved SSNs unreadable, so keep a copy somewhere safe.
 */
function key(): Buffer | null {
  const raw = process.env.PII_ENCRYPTION_KEY?.trim()
  if (!raw) return null
  const k = Buffer.from(raw, 'base64')
  return k.length === 32 ? k : null
}

export const encryptionReady = () => key() !== null

export function encryptSsn(ssn: string): string {
  const k = key()
  if (!k) throw new Error('PII_ENCRYPTION_KEY is missing or not 32 bytes')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', k, iv)
  const body = Buffer.concat([c.update(ssn, 'utf8'), c.final()])
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), body.toString('base64')].join('.')
}

export function decryptSsn(blob: string | null | undefined): string | null {
  const k = key()
  if (!k || !blob) return null
  const [v, iv, tag, body] = blob.split('.')
  if (v !== 'v1' || !iv || !tag || !body) return null
  try {
    const d = createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64'))
    d.setAuthTag(Buffer.from(tag, 'base64'))
    return Buffer.concat([d.update(Buffer.from(body, 'base64')), d.final()]).toString('utf8')
  } catch {
    return null
  }
}

/** 123-45-6789, or null if it is not a plausible SSN (the SSA never issues 000, 666 or 9xx area numbers). */
export function normalizeSsn(input: string): string | null {
  const d = input.replace(/\D/g, '')
  if (d.length !== 9) return null
  const [a, g, s] = [d.slice(0, 3), d.slice(3, 5), d.slice(5)]
  if (a === '000' || a === '666' || a[0] === '9' || g === '00' || s === '0000') return null
  return `${a}-${g}-${s}`
}
