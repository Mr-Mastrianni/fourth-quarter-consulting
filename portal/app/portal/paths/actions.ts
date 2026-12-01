'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getViewer } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'

const id = isDemo ? z.string().min(1) : z.string().uuid()
type Result = { ok: boolean; message?: string; demo?: boolean }

/** Starts a published, self-serve path for the signed-in client. */
export async function enroll(curriculumId: string): Promise<Result> {
  if (!id.safeParse(curriculumId).success) return { ok: false, message: 'Path not found.' }
  if (isDemo) return { ok: true, demo: true, message: 'Demo mode: nothing was saved.' }
  const viewer = await getViewer()
  if (!viewer) return { ok: false, message: 'Please sign in again.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('enroll_in_curriculum', { p_curriculum: curriculumId })
  if (error) return { ok: false, message: 'Could not start this path. Ask your consultant to add it for you.' }
  revalidatePath('/portal/paths', 'layout')
  revalidatePath('/portal')
  return { ok: true }
}

/** Ticks or unticks one checklist item. Row-level security only allows the client's own, enrolled items. */
export async function toggleItem(itemId: string, done: boolean): Promise<Result> {
  if (!id.safeParse(itemId).success) return { ok: false, message: 'Item not found.' }
  if (isDemo) return { ok: true, demo: true }
  const viewer = await getViewer()
  if (!viewer) return { ok: false, message: 'Please sign in again.' }
  const supabase = await createClient()
  const { data: client } = await supabase.from('clients').select('id').eq('user_id', viewer.userId).maybeSingle()
  if (!client) return { ok: false, message: 'Only clients can check off items.' }
  const { error } = done
    ? await supabase.from('curriculum_item_progress').upsert({ client_id: client.id, item_id: itemId, done_by: viewer.userId }, { onConflict: 'client_id,item_id', ignoreDuplicates: true })
    : await supabase.from('curriculum_item_progress').delete().eq('client_id', client.id).eq('item_id', itemId)
  if (error) return { ok: false, message: 'Could not save. Are you on this path?' }
  revalidatePath('/portal/paths', 'layout')
  revalidatePath('/portal')
  return { ok: true }
}
