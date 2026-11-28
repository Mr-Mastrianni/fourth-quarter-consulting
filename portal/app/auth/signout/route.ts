import { NextResponse, type NextRequest } from 'next/server'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  if (!isDemo) await (await createClient()).auth.signOut()
  return NextResponse.redirect(new URL('/login', req.url), { status: 303 })
}
