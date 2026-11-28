import 'server-only'
import type { createClient } from './supabase/server'

/** Where to send someone right after they sign in: admins land on their dashboard unless they asked for a page. */
export async function landingFor(supabase: Awaited<ReturnType<typeof createClient>>, next: string) {
  if (next !== '/portal') return next
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) return next
  const { data } = await supabase.from('profiles').select('role').eq('id', u.user.id).maybeSingle()
  return data?.role === 'admin' ? '/admin' : next
}
