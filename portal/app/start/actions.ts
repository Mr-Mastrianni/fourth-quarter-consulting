'use server'

import { CALENDLY_URL, isDemo, SITE_URL } from '@/lib/config'
import { IntakeSchema, starterTasks } from '@/lib/intake'
import { createAdminClient } from '@/lib/supabase/admin'
import { createMailerClient } from '@/lib/supabase/mailer'

export type OnboardResult = { ok: true; demo?: boolean } | { ok: false; error: string; field?: string }

const addDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

export async function submitOnboarding(input: unknown, referral?: unknown): Promise<OnboardResult> {
  const parsed = IntakeSchema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: issue?.message ?? 'Please check your answers', field: issue?.path[0]?.toString() }
  }
  const d = parsed.data
  if (d.website) return { ok: true } // bot: pretend it worked
  if (isDemo) return { ok: true, demo: true }

  const admin = createAdminClient()
  const { data: existing } = await admin.from('clients').select('id').eq('email', d.email).maybeSingle()

  if (!existing) {
    const { data: client, error } = await admin
      .from('clients')
      .insert({
        email: d.email,
        full_name: d.full_name,
        phone: d.phone || null,
        goals: d.goals,
        credit_range: d.credit_range,
        business_status: d.business_status,
        business_name: d.business_name || null,
        funding_goal: d.funding_goal,
        timeline: d.timeline,
        challenge: d.challenge || null,
        consent_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (error || !client) return { ok: false, error: 'We could not save your answers. Please try again in a minute.' }
    await linkLeadAndReferral(admin, client.id, d.email, d.full_name, d.phone, d.business_name, referral)

    await admin.from('tasks').insert(
      starterTasks(d, CALENDLY_URL).map((t) => ({
        client_id: client.id,
        title: t.title,
        details: t.details ?? null,
        owner: t.owner,
        stage: t.stage,
        due_date: t.dueInDays ? addDays(t.dueInDays) : null,
        link_url: t.link_url ?? null,
      })),
    )
    await admin.from('activities').insert({
      client_id: client.id,
      kind: 'milestone',
      title: 'Welcome to Fourth Quarter',
      body: 'Onboarding complete. Your first steps are ready in your portal.',
      author_name: 'Portal',
    })
  }

  // Same answer whether or not the email was already on file, so the form never reveals who is a client.
  const supabase = createMailerClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: d.email,
    options: { shouldCreateUser: true, emailRedirectTo: `${SITE_URL}/auth/confirm?next=/portal`, data: { full_name: d.full_name } },
  })
  if (error && error.status !== 429) return { ok: false, error: 'Your answers are saved, but we could not send your sign-in email. Try signing in from the login page.' }
  return { ok: true }
}

/**
 * Connects a new client to the sales pipeline: credits the client who referred them,
 * and marks their lead as Won (or records one). Best effort: onboarding never fails because of it.
 */
async function linkLeadAndReferral(
  admin: ReturnType<typeof createAdminClient>, clientId: string, email: string, name: string, phone: string, business: string, referral: unknown,
) {
  try {
    let referredBy: string | null = null
    if (typeof referral === 'string' && /^[a-z0-9]{4,16}$/.test(referral)) {
      const { data } = await admin.from('clients').select('id').eq('referral_code', referral).neq('id', clientId).maybeSingle()
      referredBy = data?.id ?? null
    }
    const { data: lead } = await admin.from('leads').select('id, source, referred_by').eq('email', email).maybeSingle()
    const source = lead?.source ?? (referredBy ? 'referral' : 'website')
    referredBy ??= lead?.referred_by ?? null
    await admin.from('clients').update({ source, referred_by: referredBy }).eq('id', clientId)
    if (lead) {
      await admin.from('leads').update({ status: 'won', client_id: clientId }).eq('id', lead.id)
      await admin.from('lead_activities').insert({ lead_id: lead.id, kind: 'status', title: 'Finished onboarding: now a client', author_name: 'Portal' })
    } else {
      await admin.from('leads').insert({ full_name: name, email, phone: phone || null, business_name: business || null, source, referred_by: referredBy, status: 'won', client_id: clientId })
    }
    if (referredBy) {
      await admin.from('activities').insert({ client_id: referredBy, kind: 'milestone', title: `${name.split(' ')[0]} joined from your referral`, body: 'Thank you for sending them our way.', author_name: 'Portal' })
    }
  } catch {
    // The command-center tables may not exist yet. The client record is already saved.
  }
}
