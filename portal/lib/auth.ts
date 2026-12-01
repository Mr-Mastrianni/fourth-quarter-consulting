import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { isDemo } from './config'
import { DEMO_CLIENTS, DEMO_ME } from './demo'
import { createClient } from './supabase/server'
import type { Client } from './types'

export type Viewer = { userId: string; email: string; role: 'client' | 'admin'; name: string | null }

/** The signed-in person, verified with Supabase Auth. Null when signed out. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (isDemo) return { userId: 'demo', email: 'demo@example.com', role: 'admin', name: 'Demo' }
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', data.user.id)
    .maybeSingle()
  return {
    userId: data.user.id,
    email: data.user.email ?? '',
    role: profile?.role === 'admin' ? 'admin' : 'client',
    name: profile?.full_name ?? null,
  }
})

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/admin')
  if (viewer.role !== 'admin') redirect('/portal')
  return viewer
}

/** The signed-in client's own record. Admins without a client record are sent to /admin. */
export async function requireClient(): Promise<{ viewer: Viewer; client: Client }> {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/portal')
  if (isDemo) return { viewer, client: DEMO_CLIENTS.find((c) => c.id === DEMO_ME)! }
  const supabase = await createClient()
  const { data } = await supabase.from('clients').select('*').eq('user_id', viewer.userId).maybeSingle()
  if (!data) {
    if (viewer.role === 'admin') redirect('/admin')
    redirect('/start?missing=1')
  }
  return { viewer, client: data as Client }
}

/**
 * For pages both clients and admins open (like paths): the viewer and their client record.
 * Admins without a client record get `client: null`, so they can preview without progress.
 */
export async function requireViewerAndClient(next = '/portal'): Promise<{ viewer: Viewer; client: Client | null }> {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`)
  if (isDemo) return { viewer, client: DEMO_CLIENTS.find((c) => c.id === DEMO_ME)! }
  const supabase = await createClient()
  const { data } = await supabase.from('clients').select('*').eq('user_id', viewer.userId).maybeSingle()
  if (!data && viewer.role !== 'admin') redirect('/start?missing=1')
  return { viewer, client: (data as Client | null) ?? null }
}
