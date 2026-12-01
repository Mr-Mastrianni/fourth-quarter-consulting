import { NextResponse, type NextRequest } from 'next/server'
import { getViewer } from '@/lib/auth'
import { PREVIEW_COOKIE } from '@/lib/preview'

/** Client view: remembers which client an admin is previewing, then opens the portal as them. */
export async function GET(req: NextRequest) {
  const viewer = await getViewer()
  if (!viewer || viewer.role !== 'admin') return NextResponse.redirect(new URL('/login?next=/admin', req.url))
  const as = req.nextUrl.searchParams.get('as') ?? 'sample'
  const next = req.nextUrl.searchParams.get('next') ?? '/portal'
  const safeNext = next.startsWith('/portal') ? next : '/portal'
  const res = NextResponse.redirect(new URL(safeNext, req.url))
  if (/^[0-9a-f-]{36}$/i.test(as)) res.cookies.set(PREVIEW_COOKIE, as, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 8 })
  else res.cookies.delete(PREVIEW_COOKIE)
  return res
}
