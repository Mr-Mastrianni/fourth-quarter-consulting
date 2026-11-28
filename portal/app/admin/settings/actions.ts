'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import type { ActionState } from '@/lib/action-state'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'

export async function saveSettings(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin()
  const p = z.object({
    business_name: z.string().trim().min(2, 'Add your business name').max(160),
    mailing_address: z.string().trim().min(10, 'Add a full mailing address (a PO box or registered mailbox is fine)').max(300),
    reply_to: z.union([z.literal(''), z.string().trim().toLowerCase().email('Reply-to must be an email').max(200)]),
  }).safeParse(Object.fromEntries(['business_name', 'mailing_address', 'reply_to'].map((k) => [k, f.get(k)?.toString() ?? ''])))
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? 'Check the fields.' }
  if (isDemo) return { ok: true, message: 'Demo mode: looks good, but nothing was saved.' }
  const supabase = await createClient()
  const { error } = await supabase.from('app_settings').upsert({ id: 1, ...p.data, reply_to: p.data.reply_to || null, updated_at: new Date().toISOString() })
  if (error) return { ok: false, message: 'Could not save. Has the command-center setup been run?' }
  revalidatePath('/admin', 'layout')
  return { ok: true, message: 'Saved.', at: Date.now() }
}
