import { NextResponse, type NextRequest } from 'next/server'
import { landingFor } from '@/lib/landing'
import { safeNext } from '@/lib/safe-next'
import { createClient } from '@/lib/supabase/server'

/** After the browser stored a session from a sign-in link, link the client file and send them to the right page. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'))
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.redirect(new URL(`/login?error=link&next=${encodeURIComponent(next)}`, req.url))
  await supabase.rpc('claim_client')
  return NextResponse.redirect(new URL(await landingFor(supabase, next), req.url))
}
