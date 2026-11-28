'use server'

import { z } from 'zod'
import { writeCopy } from '@/lib/ai'
import { requireAdmin } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { FORMATS } from './formats'

export type AiState = { ok: boolean; text: string; at?: number } | null

const Input = z.object({
  format: z.enum(Object.keys(FORMATS) as [keyof typeof FORMATS, ...(keyof typeof FORMATS)[]]),
  brief: z.string().trim().min(5, 'Tell the assistant what you want').max(3000),
  audience: z.string().trim().max(200),
  variations: z.coerce.number().int().min(1).max(5),
})

export async function generate(_: AiState, f: FormData): Promise<AiState> {
  await requireAdmin()
  const p = Input.safeParse(Object.fromEntries(['format', 'brief', 'audience', 'variations'].map((k) => [k, f.get(k)?.toString() ?? ''])))
  if (!p.success) return { ok: false, text: p.error.issues[0]?.message ?? 'Check the brief.' }
  const d = p.data
  if (isDemo && !process.env.OPENROUTER_API_KEY) {
    return { ok: true, text: `Demo mode: here is where your ${FORMATS[d.format].label.toLowerCase()} would appear.\n\nAdd OPENROUTER_API_KEY to turn the assistant on.`, at: Date.now() }
  }
  const fmt = FORMATS[d.format]
  const r = await writeCopy(`Format: ${fmt.label}. ${fmt.instructions}
${d.variations > 1 ? `Give ${d.variations} distinct options, labeled Option 1, Option 2, and so on.` : 'Give one finished version.'}
${d.audience ? `Audience: ${d.audience}.` : ''}

What the owner wants:
${d.brief}`)
  return r.ok ? { ok: true, text: r.text, at: Date.now() } : { ok: false, text: r.error }
}
