'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import type { ActionState } from '@/lib/action-state'
import { isDemo, SITE_URL } from '@/lib/config'
import { createAdminClient } from '@/lib/supabase/admin'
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

const AdminEmail = z.string().trim().toLowerCase().email('Enter a valid email').max(200)

/**
 * Gives someone admin access. If they have never signed in, they are invited by email first.
 * Uses the server key because no one can change roles through the normal database rules.
 */
export async function addAdmin(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin()
  const p = AdminEmail.safeParse(f.get('email')?.toString() ?? '')
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? 'Enter a valid email.' }
  if (isDemo) return { ok: true, message: 'Demo mode: nothing was saved.' }
  const email = p.data
  const admin = createAdminClient()
  let userId: string | null = null
  const { data: prof } = await admin.from('profiles').select('id').eq('email', email).maybeSingle()
  userId = prof?.id ?? null
  if (!userId) {
    for (let page = 1; page <= 10 && !userId; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
      userId = data?.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null
      if (!data || data.users.length < 1000) break
    }
  }
  let invited = false
  if (!userId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${SITE_URL}/auth/confirm?next=/admin` })
    if (error || !data.user) return { ok: false, message: 'Could not invite that email. Try adding them in Supabase → Authentication first.' }
    userId = data.user.id
    invited = true
  }
  const { error } = await admin.from('profiles').upsert({ id: userId, email, role: 'admin' }, { onConflict: 'id' })
  if (error) return { ok: false, message: 'Could not save the admin role.' }
  revalidatePath('/admin/settings')
  return { ok: true, message: invited ? `${email} is an admin and was emailed an invite.` : `${email} is now an admin. They can sign in at /login.`, at: Date.now() }
}

export async function removeAdmin(_: ActionState, f: FormData): Promise<ActionState> {
  const viewer = await requireAdmin()
  const id = z.string().uuid().safeParse(f.get('id')?.toString() ?? '')
  if (!id.success) return { ok: false, message: 'Something was off.' }
  if (id.data === viewer.userId) return { ok: false, message: 'You cannot remove your own admin access.' }
  if (isDemo) return { ok: true, message: 'Demo mode: nothing was saved.' }
  const { error } = await createAdminClient().from('profiles').update({ role: 'client' }).eq('id', id.data)
  if (error) return { ok: false, message: 'Could not update.' }
  revalidatePath('/admin/settings')
  return { ok: true, message: 'Admin access removed.', at: Date.now() }
}

export async function listAdmins(): Promise<{ id: string; email: string; full_name: string | null }[]> {
  await requireAdmin()
  if (isDemo) return [{ id: 'demo', email: 'demo@example.com', full_name: 'Demo' }]
  const supabase = await createClient()
  const { data } = await supabase.from('profiles').select('id, email, full_name').eq('role', 'admin').order('email')
  return data ?? []
}

export type LinkState = { ok: boolean; message: string; link?: string } | null

/**
 * Creates a one-time sign-in link for an existing account without sending any email,
 * so it is not affected by email rate limits. Share it privately (text or in person): anyone holding it can sign in once.
 */
export async function makeSignInLink(_: LinkState, f: FormData): Promise<LinkState> {
  await requireAdmin()
  const p = AdminEmail.safeParse(f.get('email')?.toString() ?? '')
  if (!p.success) return { ok: false, message: 'Enter a valid email.' }
  if (isDemo) return { ok: true, message: 'Demo mode: a real link would appear here.', link: `${SITE_URL}/auth/confirm?demo=1` }
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: p.data })
  const hash = data?.properties?.hashed_token
  if (error || !hash) return { ok: false, message: 'No account with that email yet. Add them first (Team admins above, or they finish onboarding).' }
  const { data: prof } = await admin.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
  const next = prof?.role === 'admin' ? '/admin' : '/portal'
  return {
    ok: true,
    message: 'Copied. Send it privately; it works once and expires in about an hour.',
    link: `${SITE_URL}/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=magiclink&next=${next}`,
  }
}
