import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/config'

/**
 * Sends sign-in emails with links that work in any browser or email app.
 * (The default PKCE links only work in the same browser that asked for them, which trips people up on phones.)
 * The session arrives in the link and is picked up by LinkCatcher.
 */
export function createMailerClient() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
}
