'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionState } from '@/lib/action-state'
import { requireClient } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { saveIdentity } from '@/lib/disputes/identity'
import { createClient } from '@/lib/supabase/server'

const READ_ONLY: ActionState = { ok: false, message: 'Client view is read-only. Nothing was saved.' }

export async function clientSaveIdentity(_: ActionState, form: FormData): Promise<ActionState> {
  const { client, preview } = await requireClient('/portal/disputes')
  if (preview) return READ_ONLY
  if (isDemo) return { ok: true, message: 'Demo mode: nothing was saved.' }
  const r = await saveIdentity(await createClient(), client.id, form)
  if (r.ok) revalidatePath('/portal/disputes')
  return { ...r, at: Date.now() }
}

export async function answerItem(_: ActionState, form: FormData): Promise<ActionState> {
  const { preview } = await requireClient('/portal/disputes')
  if (preview) return READ_ONLY
  const p = z.object({ item_id: z.string().uuid(), answer: z.enum(['yes', 'no']), note: z.string().trim().max(1000) })
    .safeParse({ item_id: form.get('item_id'), answer: form.get('answer'), note: form.get('note')?.toString() ?? '' })
  if (!p.success) return { ok: false, message: 'Pick an answer.' }
  if (isDemo) return { ok: true, message: 'Demo mode: nothing was saved.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('answer_dispute_item', { p_item: p.data.item_id, p_confirm: p.data.answer === 'yes', p_note: p.data.note })
  if (error) return { ok: false, message: 'Could not save your answer. Please try again.' }
  revalidatePath('/portal/disputes')
  return { ok: true, message: 'Thanks, saved.', at: Date.now() }
}
