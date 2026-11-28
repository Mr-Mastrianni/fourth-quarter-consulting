'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import type { ActionState } from '@/lib/action-state'
import { CALENDLY_URL, isDemo, SITE_URL } from '@/lib/config'
import { sendEmail } from '@/lib/email'
import { getSettings, LEAD_ACTIVITY_KINDS, LEAD_SOURCE_IDS, LEAD_STATUS_IDS, leadStatusName, type LeadActivityKind } from '@/lib/leads'
import { createClient } from '@/lib/supabase/server'

const DEMO: ActionState = { ok: true, message: 'Demo mode: looks good, but nothing was saved.' }
const id = isDemo ? z.string().min(1) : z.string().uuid()
const text = (max: number) => z.string().trim().max(max)
const date = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)])
const email = z.union([z.literal(''), z.string().trim().toLowerCase().email('That email does not look right').max(200)])
const phone = text(40).regex(/^[0-9+().\-\s]*$/, 'Phone: digits only')
const fail = (message: string): ActionState => ({ ok: false, message })
const field = (f: FormData, k: string) => f.get(k)?.toString() ?? ''
const tagList = (s: string) => [...new Set(s.split(',').map((t) => t.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '')).filter(Boolean))].slice(0, 12)

function done(message: string, leadId?: string): ActionState {
  revalidatePath('/admin', 'layout')
  if (leadId) revalidatePath(`/admin/leads/${leadId}`)
  return { ok: true, message, at: Date.now() }
}

async function ctx() {
  const viewer = await requireAdmin()
  return { viewer, supabase: isDemo ? (null as never) : await createClient(), author: viewer.name ?? 'Fourth Quarter Team' }
}

async function log(supabase: Awaited<ReturnType<typeof createClient>>, lead_id: string, kind: LeadActivityKind, title: string, author: string, body?: string | null) {
  await supabase.from('lead_activities').insert({ lead_id, kind, title, body: body || null, author_name: author })
}

const LeadFields = z.object({
  full_name: text(120).min(1, 'Add a name'),
  email,
  phone,
  business_name: text(160),
  source: z.enum(LEAD_SOURCE_IDS),
  status: z.enum(LEAD_STATUS_IDS).default('new'),
  value_estimate: z.union([z.literal(''), z.coerce.number().min(0).max(10_000_000)]),
  next_follow_up: date,
  tags: text(300),
  notes: text(4000),
  marketing_consent: z.string().optional(),
})

const leadRow = (d: z.infer<typeof LeadFields>) => ({
  full_name: d.full_name,
  email: d.email || null,
  phone: d.phone || null,
  business_name: d.business_name || null,
  source: d.source,
  status: d.status,
  value_estimate: d.value_estimate === '' ? null : d.value_estimate,
  next_follow_up: d.next_follow_up || null,
  tags: tagList(d.tags),
  notes: d.notes || null,
  marketing_consent: !!d.marketing_consent,
})

const read = (f: FormData) => LeadFields.safeParse({
  ...Object.fromEntries(['full_name', 'email', 'phone', 'business_name', 'source', 'value_estimate', 'next_follow_up', 'tags', 'notes'].map((k) => [k, field(f, k)])),
  status: field(f, 'status') || undefined,
  marketing_consent: f.get('marketing_consent')?.toString(),
})

export async function addLead(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase, author } = await ctx()
  const p = read(f)
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (!p.data.email && !p.data.phone) return fail('Add an email or a phone number so you can reach them.')
  if (isDemo) return DEMO
  const { data, error } = await supabase.from('leads').insert(leadRow(p.data)).select('id').single()
  if (error?.code === '23505') return fail('A lead with that email is already on the board.')
  if (error || !data) return fail('Could not add the lead.')
  await log(supabase, data.id, 'note', 'Lead added', author, p.data.notes)
  return done(`${p.data.full_name} added to New.`)
}

export async function updateLead(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const leadId = id.safeParse(field(f, 'lead_id'))
  const p = read(f)
  if (!leadId.success || !p.success) return fail(p.error?.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const { status: _s, ...row } = leadRow(p.data)
  const { error } = await supabase.from('leads').update(row).eq('id', leadId.data)
  if (error?.code === '23505') return fail('Another lead already uses that email.')
  if (error) return fail('Could not save.')
  return done('Saved.', leadId.data)
}

/** Called by drag and drop on the pipeline board, and by the status buttons on a lead. */
export async function moveLead(leadId: string, status: string, lostReason?: string): Promise<ActionState> {
  const { supabase, author } = await ctx()
  const p = z.object({ leadId: id, status: z.enum(LEAD_STATUS_IDS), lostReason: text(300).optional() }).safeParse({ leadId, status, lostReason })
  if (!p.success) return fail('That move did not work.')
  if (isDemo) return DEMO
  const patch: Record<string, unknown> = { status: p.data.status }
  if (p.data.status === 'contacted') patch.last_contacted_at = new Date().toISOString()
  if (p.data.status === 'lost') patch.lost_reason = p.data.lostReason || null
  const { error } = await supabase.from('leads').update(patch).eq('id', p.data.leadId)
  if (error) return fail('Could not move the lead.')
  await log(supabase, p.data.leadId, 'status', `Moved to ${leadStatusName(p.data.status)}`, author, p.data.lostReason)
  return done(`Moved to ${leadStatusName(p.data.status)}.`, p.data.leadId)
}

export async function moveLeadForm(_: ActionState, f: FormData): Promise<ActionState> {
  return moveLead(field(f, 'lead_id'), field(f, 'status'), field(f, 'lost_reason'))
}

export async function logLeadActivity(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase, author } = await ctx()
  const kinds = Object.keys(LEAD_ACTIVITY_KINDS) as [LeadActivityKind, ...LeadActivityKind[]]
  const p = z.object({ lead_id: id, kind: z.enum(kinds), title: text(200).min(1, 'Add a short title'), body: text(8000), next_follow_up: date })
    .safeParse(Object.fromEntries(['lead_id', 'kind', 'title', 'body', 'next_follow_up'].map((k) => [k, field(f, k)])))
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const d = p.data
  await log(supabase, d.lead_id, d.kind, d.title, author, d.body)
  const touch = ['call', 'email', 'text', 'meeting'].includes(d.kind)
  await supabase.from('leads').update({
    ...(touch ? { last_contacted_at: new Date().toISOString() } : {}),
    ...(d.next_follow_up ? { next_follow_up: d.next_follow_up } : {}),
  }).eq('id', d.lead_id)
  return done(d.next_follow_up ? 'Logged, and the follow-up date is set.' : 'Logged.', d.lead_id)
}

export async function snoozeFollowUp(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ lead_id: id, days: z.coerce.number().int().min(0).max(90) }).safeParse({ lead_id: field(f, 'lead_id'), days: field(f, 'days') })
  if (!p.success) return fail('Pick a date.')
  if (isDemo) return DEMO
  const next = p.data.days === 0 ? null : new Date(Date.now() + p.data.days * 86_400_000).toISOString().slice(0, 10)
  await supabase.from('leads').update({ next_follow_up: next }).eq('id', p.data.lead_id)
  return done(next ? `Follow-up moved to ${next}.` : 'Follow-up cleared.', p.data.lead_id)
}

/** Emails a lead their personal link to the onboarding flow, and moves them to Contacted. */
export async function inviteLead(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase, author } = await ctx()
  const p = z.object({ lead_id: id, message: text(3000) }).safeParse({ lead_id: field(f, 'lead_id'), message: field(f, 'message') })
  if (!p.success) return fail('Something was off.')
  if (isDemo) return DEMO
  const { data: l } = await supabase.from('leads').select('full_name, email, status').eq('id', p.data.lead_id).single()
  if (!l?.email) return fail('This lead has no email address yet.')
  const settings = await getSettings()
  const first = l.full_name.split(' ')[0]
  const body = p.data.message || `It was great connecting with you. Your next step is a quick two-minute onboarding so we can build your game plan.${CALENDLY_URL ? `\n\nPrefer to talk first? Book a free strategy call: ${CALENDLY_URL}` : ''}`
  const r = await sendEmail({
    to: l.email,
    subject: `${first}, your Fourth Quarter game plan starts here`,
    text: `Hi ${first},\n\n${body}`,
    ctaUrl: `${SITE_URL}/start?email=${encodeURIComponent(l.email)}`,
    ctaLabel: 'Start my onboarding',
    replyTo: settings.reply_to ?? undefined,
  })
  if (!r.sent) return fail(r.reason ?? 'Could not send.')
  await log(supabase, p.data.lead_id, 'email', 'Sent onboarding invite', author, body)
  await supabase.from('leads').update({ last_contacted_at: new Date().toISOString(), ...(l.status === 'new' ? { status: 'contacted' } : {}) }).eq('id', p.data.lead_id)
  return done('Invite sent. They land on onboarding with their email filled in.', p.data.lead_id)
}

export async function deleteLead(f: FormData) {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'lead_id'))
  if (p.success && !isDemo) await supabase.from('leads').delete().eq('id', p.data)
  revalidatePath('/admin', 'layout')
  redirect('/admin/leads')
}

// ---------- CSV import ----------
function parseCsv(src: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((x) => x.trim()))
}

const HEADER: Record<string, string> = {
  name: 'full_name', 'full name': 'full_name', full_name: 'full_name', 'first name': 'first', first_name: 'first', 'last name': 'last', last_name: 'last',
  email: 'email', 'email address': 'email', phone: 'phone', 'phone number': 'phone', mobile: 'phone',
  business: 'business_name', company: 'business_name', business_name: 'business_name', 'business name': 'business_name',
  tags: 'tags', notes: 'notes', note: 'notes', consent: 'consent', 'marketing consent': 'consent', opted_in: 'consent', 'opted in': 'consent',
}

export async function importLeads(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const file = f.get('file')
  if (!(file instanceof File) || file.size === 0) return fail('Choose a .csv file.')
  if (file.size > 2_000_000) return fail('That file is over 2 MB. Split it into smaller files.')
  const consentAll = f.get('consent_all') === 'on'
  const extraTags = tagList(field(f, 'tags'))
  const rows = parseCsv(await file.text())
  if (rows.length < 2) return fail('The file needs a header row and at least one lead.')
  const cols = rows[0].map((h) => HEADER[h.trim().toLowerCase()] ?? '')
  if (!cols.includes('email') && !cols.includes('phone')) return fail('Add an "email" or "phone" column to the header row.')
  const yes = (v: string) => /^(y|yes|true|1|opted in)$/i.test(v.trim())
  const seen = new Set<string>()
  const leads = rows.slice(1, 2001).flatMap((r) => {
    const o: Record<string, string> = {}
    cols.forEach((c, i) => { if (c) o[c] = (r[i] ?? '').trim() })
    const name = (o.full_name || [o.first, o.last].filter(Boolean).join(' ')).slice(0, 120)
    const em = (o.email ?? '').toLowerCase()
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) && em.length <= 200
    if (!name || (!emailOk && !o.phone)) return []
    if (emailOk) { if (seen.has(em)) return []; seen.add(em) }
    return [{
      full_name: name,
      email: emailOk ? em : null,
      phone: o.phone?.replace(/[^0-9+().\-\s]/g, '').slice(0, 40) || null,
      business_name: o.business_name?.slice(0, 160) || null,
      notes: o.notes?.slice(0, 4000) || null,
      tags: [...new Set([...tagList(o.tags ?? ''), ...extraTags])],
      source: 'import' as const,
      marketing_consent: consentAll || yes(o.consent ?? ''),
    }]
  })
  if (!leads.length) return fail('No usable rows. Each lead needs a name and an email or phone.')
  if (isDemo) return { ok: true, message: `Demo mode: found ${leads.length} leads, nothing saved.` }
  const { data, error } = await supabase.from('leads').upsert(leads.filter((l) => l.email), { onConflict: 'email', ignoreDuplicates: true }).select('id')
  const phoneOnly = leads.filter((l) => !l.email)
  const p2 = phoneOnly.length ? await supabase.from('leads').insert(phoneOnly).select('id') : { data: [], error: null }
  if (error || p2.error) return fail('Some rows could not be saved. Check the file and try again.')
  const added = (data?.length ?? 0) + (p2.data?.length ?? 0)
  const skipped = rows.length - 1 - added
  return done(`Imported ${added} lead${added === 1 ? '' : 's'}${skipped > 0 ? `, skipped ${skipped} (duplicates or missing info)` : ''}.`)
}
