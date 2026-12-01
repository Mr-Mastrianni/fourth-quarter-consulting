import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { isDemo } from './config'
import { DEMO_CLIENTS, DEMO_ME } from './demo'
import { createClient } from './supabase/server'
import { PREVIEW_COOKIE, SAMPLE_CLIENT_ID } from './preview'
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

export type ClientContext = { viewer: Viewer; client: Client; preview: boolean }

/** A brand-new client with no history, for admins previewing the portal. Never saved. */
function sampleClient(): Client {
  const now = new Date().toISOString()
  return {
    id: SAMPLE_CLIENT_ID, user_id: null, email: 'sample.client@example.com', full_name: 'Sample Client', phone: null,
    goals: ['business_credit', 'funding'], credit_range: '670 – 739', business_status: 'Registered, under 2 years',
    business_name: 'Sample Ventures Inc.', funding_goal: '$25K – $100K', timeline: 'Within 6 months', challenge: null,
    stage: 0, status: 'active', created_at: now, updated_at: now,
  } as Client
}

/**
 * Who the portal should show. Clients see themselves. Admins without a client record see a
 * read-only preview: the client picked in Client view, or a sample new client.
 */
export const getClientContext = cache(async (next = '/portal'): Promise<ClientContext> => {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`)
  if (isDemo) return { viewer, client: DEMO_CLIENTS.find((c) => c.id === DEMO_ME)!, preview: false }
  const supabase = await createClient()
  const { data } = await supabase.from('clients').select('*').eq('user_id', viewer.userId).maybeSingle()
  if (data) return { viewer, client: data as Client, preview: false }
  if (viewer.role !== 'admin') redirect('/start?missing=1')
  const pick = (await cookies()).get(PREVIEW_COOKIE)?.value
  if (pick && /^[0-9a-f-]{36}$/i.test(pick)) {
    const { data: picked } = await supabase.from('clients').select('*').eq('id', pick).maybeSingle()
    if (picked) return { viewer, client: picked as Client, preview: true }
  }
  return { viewer, client: sampleClient(), preview: true }
})

/** The client the portal page is about (see getClientContext). */
export async function requireClient(next = '/portal'): Promise<ClientContext> {
  return getClientContext(next)
}

/** Same as requireClient; kept for the paths pages. */
export async function requireViewerAndClient(next = '/portal'): Promise<ClientContext> {
  return getClientContext(next)
}
