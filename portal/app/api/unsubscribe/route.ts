import { NextResponse, type NextRequest } from 'next/server'
import { isDemo, SITE_URL } from '@/lib/config'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyUnsubscribe } from '@/lib/unsubscribe'

/** One-click unsubscribe (RFC 8058) from mail apps, and the button on the /unsubscribe page. */
export async function POST(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const email = verifyUnsubscribe(q.get('e'), q.get('t'))
  const fromPage = (req.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded') && q.get('page') === '1'
  if (!email) return fromPage ? NextResponse.redirect(`${SITE_URL}/unsubscribe?bad=1`, 303) : new NextResponse('Invalid link', { status: 400 })
  if (!isDemo) {
    const admin = createAdminClient()
    await admin.from('email_unsubscribes').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true })
    await admin.from('leads').update({ marketing_consent: false }).eq('email', email)
  }
  return fromPage ? NextResponse.redirect(`${SITE_URL}/unsubscribe?done=1`, 303) : new NextResponse('Unsubscribed', { status: 200 })
}

export function GET(req: NextRequest) {
  return NextResponse.redirect(`${SITE_URL}/unsubscribe?${req.nextUrl.searchParams.toString()}`, 303)
}
