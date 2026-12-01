import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

/** Keeps the Supabase session fresh and sends signed-out visitors on private pages to /login. */
export async function proxy(request: NextRequest) {
  if (!URL_ || !KEY) return NextResponse.next() // demo mode

  // A sign-in link that landed on the wrong page (for example the home page) still finishes signing in.
  const code = request.nextUrl.searchParams.get('code')
  const tokenHash = request.nextUrl.searchParams.get('token_hash')
  if ((code || tokenHash) && !request.nextUrl.pathname.startsWith('/auth/')) {
    const to = request.nextUrl.clone()
    to.pathname = '/auth/confirm'
    if (!to.searchParams.get('next')) to.searchParams.set('next', '/portal')
    return NextResponse.redirect(to)
  }

  let response = NextResponse.next({ request })
  const supabase = createServerClient(URL_, KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  const path = request.nextUrl.pathname
  if (!data?.claims && (path.startsWith('/portal') || path.startsWith('/admin'))) {
    const to = request.nextUrl.clone()
    to.pathname = '/login'
    to.search = `?next=${encodeURIComponent(path)}`
    return NextResponse.redirect(to)
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
