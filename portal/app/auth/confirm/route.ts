import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { isDemo } from '@/lib/config'
import { safeNext } from '@/lib/safe-next'
import { landingFor } from '@/lib/landing'
import { createClient } from '@/lib/supabase/server'

/** Landing spot for the sign-in link in the email. */
export async function GET(req: NextRequest) {
  const url = req.nextUrl
  const next = safeNext(url.searchParams.get('next'))
  if (isDemo) return NextResponse.redirect(new URL(next, req.url))

  const supabase = await createClient()
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const code = url.searchParams.get('code')

  // Links from createMailerClient carry the session after a # that the server never sees.
  // Hand over to the login page, where LinkCatcher finishes signing in (the browser keeps the # part).
  if (!tokenHash && !code) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, req.url))

  let ok = false
  if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error

  if (!ok) return NextResponse.redirect(new URL(`/login?error=link&next=${encodeURIComponent(next)}`, req.url))
  await supabase.rpc('claim_client')
  return NextResponse.redirect(new URL(await landingFor(supabase, next), req.url))
}
