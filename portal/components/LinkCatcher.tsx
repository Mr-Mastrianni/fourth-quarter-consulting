'use client'

import { useEffect } from 'react'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/browser'

/**
 * Some sign-in emails land with the session in the address bar (#access_token=…) instead of going through /auth/confirm.
 * This picks it up on any page, saves the session, and finishes signing in.
 */
export function LinkCatcher() {
  useEffect(() => {
    if (isDemo) return
    const hash = new URLSearchParams(location.hash.slice(1))
    const access_token = hash.get('access_token')
    const refresh_token = hash.get('refresh_token')
    if (!access_token || !refresh_token) return
    const next = new URLSearchParams(location.search).get('next') ?? '/portal'
    createClient().auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      location.replace(error ? '/login?error=link' : `/auth/finish?next=${encodeURIComponent(next)}`)
    })
  }, [])
  return null
}
