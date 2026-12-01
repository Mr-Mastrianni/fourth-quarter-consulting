'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { isDemo, SITE_URL } from '@/lib/config'
import { safeNext } from '@/lib/safe-next'
import { landingFor } from '@/lib/landing'
import { createMailerClient } from '@/lib/supabase/mailer'
import { createClient } from '@/lib/supabase/server'

export type LoginState = { step: 'email' | 'code'; email?: string; error?: string; info?: string }

const Email = z.string().trim().toLowerCase().email()

export async function sendCode(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Email.safeParse(form.get('email'))
  if (!parsed.success) return { step: 'email', error: 'Please enter a valid email.' }
  const email = parsed.data
  if (isDemo) return { step: 'code', email, info: 'Demo mode: enter any 6 digits.' }
  const next = safeNext(form.get('next')?.toString())
  const supabase = createMailerClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}` },
  })
  // Same message whether or not the email has an account, so the form never reveals who is a client.
  if (error && error.status === 429) return { step: 'code', email, info: 'We already sent you a code a moment ago. Use the newest email in your inbox (check spam), or wait a few minutes and request a new one.' }
  return { step: 'code', email, info: 'If that email has a portal, we just sent a sign-in link and a 6-digit code to it.' }
}

export async function verifyCode(_: LoginState, form: FormData): Promise<LoginState> {
  const email = Email.safeParse(form.get('email'))
  const token = form.get('token')?.toString().replace(/\D/g, '') ?? ''
  const next = safeNext(form.get('next')?.toString())
  if (!email.success) return { step: 'email', error: 'Please enter your email again.' }
  if (token.length < 6) return { step: 'code', email: email.data, error: 'Enter the code from your email.' }
  if (isDemo) redirect(next)
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token, type: 'email' })
  if (error) return { step: 'code', email: email.data, error: 'That code did not work or has expired. Request a new one.' }
  await supabase.rpc('claim_client')
  redirect(await landingFor(supabase, next))
}

export type PasswordState = { error?: string; email?: string } | null

export async function signInWithPassword(_: PasswordState, form: FormData): Promise<PasswordState> {
  const email = Email.safeParse(form.get('email'))
  const password = form.get('password')?.toString() ?? ''
  const next = safeNext(form.get('next')?.toString())
  if (!email.success) return { error: 'Please enter a valid email.' }
  if (!password) return { email: email.data, error: 'Enter your password.' }
  if (isDemo) redirect(next)
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password })
  if (error) {
    if (error.status === 429) return { email: email.data, error: 'Too many tries. Wait a few minutes, then try again.' }
    return { email: email.data, error: 'That email and password do not match. No password yet? Use "Email me a code" below, or ask your consultant to set one.' }
  }
  await supabase.rpc('claim_client')
  redirect(await landingFor(supabase, next))
}
