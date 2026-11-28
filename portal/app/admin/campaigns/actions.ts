'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { writeCopy } from '@/lib/ai'
import { requireAdmin } from '@/lib/auth'
import type { ActionState } from '@/lib/action-state'
import { isDemo } from '@/lib/config'
import { DEMO_CLIENTS } from '@/lib/demo'
import { sendBatch, sendEmail, type EmailOpts } from '@/lib/email'
import { DEMO_LEADS, getSettings, LEAD_STATUS_IDS, type Audience } from '@/lib/leads'
import { LAST_STAGE } from '@/lib/stages'
import { createClient } from '@/lib/supabase/server'
import { unsubscribeUrl } from '@/lib/unsubscribe'

const MAX_PER_SEND = 1000

const AudienceSchema = z.object({
  group: z.enum(['leads', 'clients']),
  statuses: z.array(z.enum(LEAD_STATUS_IDS)).optional(),
  stages: z.array(z.coerce.number().int().min(0).max(LAST_STAGE)).optional(),
  tag: z.string().trim().toLowerCase().max(60).optional(),
})

type Person = { email: string; name: string }

async function recipients(a: Audience): Promise<Person[]> {
  if (isDemo) {
    const src = a.group === 'leads'
      ? DEMO_LEADS.filter((l) => l.marketing_consent && l.email && (!a.statuses?.length || a.statuses.includes(l.status)) && (!a.tag || l.tags.includes(a.tag)))
        .map((l) => ({ email: l.email!, name: l.full_name }))
      : DEMO_CLIENTS.filter((c) => c.status === 'active' && (!a.stages?.length || a.stages.includes(c.stage))).map((c) => ({ email: c.email, name: c.full_name }))
    return src
  }
  const supabase = await createClient()
  let people: Person[] = []
  if (a.group === 'leads') {
    let q = supabase.from('leads').select('email, full_name').eq('marketing_consent', true).not('email', 'is', null)
    if (a.statuses?.length) q = q.in('status', a.statuses)
    if (a.tag) q = q.contains('tags', [a.tag])
    const { data } = await q.limit(5000)
    people = (data ?? []).map((r) => ({ email: r.email as string, name: r.full_name as string }))
  } else {
    let q = supabase.from('clients').select('email, full_name').eq('status', 'active')
    if (a.stages?.length) q = q.in('stage', a.stages)
    const { data } = await q.limit(5000)
    people = (data ?? []).map((r) => ({ email: r.email as string, name: r.full_name as string }))
  }
  const { data: unsubs } = await supabase.from('email_unsubscribes').select('email').in('email', people.map((p) => p.email.toLowerCase()))
  const blocked = new Set((unsubs ?? []).map((u) => u.email))
  const seen = new Set<string>()
  return people.filter((p) => {
    const e = p.email.toLowerCase()
    if (blocked.has(e) || seen.has(e)) return false
    seen.add(e)
    return true
  })
}

function readAudience(f: FormData) {
  return AudienceSchema.safeParse({
    group: f.get('group')?.toString(),
    statuses: f.getAll('statuses').map(String),
    stages: f.getAll('stages').map(String),
    tag: f.get('tag')?.toString() || undefined,
  })
}

export async function countAudience(f: FormData): Promise<number> {
  await requireAdmin()
  const a = readAudience(f)
  return a.success ? (await recipients(a.data)).length : 0
}

const personalize = (s: string, name: string) => s.replace(/\{first_name\}/g, name.split(' ')[0] || 'there')

const Body = z.object({
  name: z.string().trim().min(1, 'Name the campaign').max(120),
  subject: z.string().trim().min(1, 'Add a subject line').max(200),
  body: z.string().trim().min(20, 'Write the email (at least a couple of sentences)').max(20000),
  cta_url: z.union([z.literal(''), z.string().trim().url().startsWith('https://', 'Button links must start with https://')]),
  cta_label: z.string().trim().max(40),
})
const readBody = (f: FormData) => Body.safeParse(Object.fromEntries(['name', 'subject', 'body', 'cta_url', 'cta_label'].map((k) => [k, f.get(k)?.toString() ?? ''])))

async function message(b: z.infer<typeof Body>, p: Person): Promise<EmailOpts> {
  const s = await getSettings()
  return {
    to: p.email,
    subject: personalize(b.subject, p.name),
    text: personalize(b.body, p.name),
    ctaUrl: b.cta_url || undefined,
    ctaLabel: b.cta_label || 'Learn more',
    replyTo: s.reply_to ?? undefined,
    footer: { business: s.business_name, address: s.mailing_address ?? '', unsubscribeUrl: unsubscribeUrl(p.email) },
  }
}

export async function sendTest(_: ActionState, f: FormData): Promise<ActionState> {
  const viewer = await requireAdmin()
  const b = readBody(f)
  if (!b.success) return { ok: false, message: b.error.issues[0]?.message ?? 'Check the email.' }
  if (isDemo) return { ok: true, message: 'Demo mode: a test would go to your inbox.' }
  const r = await sendEmail(await message({ ...b.data, subject: `[TEST] ${b.data.subject}` }, { email: viewer.email, name: viewer.name ?? 'Tone' }))
  return r.sent ? { ok: true, message: `Test sent to ${viewer.email}.`, at: Date.now() } : { ok: false, message: r.reason ?? 'Could not send.' }
}

export async function sendCampaign(_: ActionState, f: FormData): Promise<ActionState> {
  const viewer = await requireAdmin()
  const b = readBody(f)
  const a = readAudience(f)
  if (!b.success) return { ok: false, message: b.error.issues[0]?.message ?? 'Check the email.' }
  if (!a.success) return { ok: false, message: 'Pick who gets it.' }
  const s = await getSettings()
  if (!s.mailing_address) return { ok: false, message: 'Add your mailing address in Settings first. The law requires it in every marketing email.' }
  const people = await recipients(a.data)
  if (!people.length) return { ok: false, message: 'Nobody matches that audience (only people who agreed to marketing email are included).' }
  if (people.length > MAX_PER_SEND) return { ok: false, message: `That is ${people.length} people. Send to ${MAX_PER_SEND} or fewer at a time (narrow by status, stage or tag).` }
  if (isDemo) return { ok: true, message: `Demo mode: this would go to ${people.length} people.` }

  const supabase = await createClient()
  const { data: camp, error } = await supabase.from('campaigns').insert({
    name: b.data.name, subject: b.data.subject, body: b.data.body, audience: a.data, status: 'sending', created_by: viewer.userId,
  }).select('id').single()
  if (error || !camp) return { ok: false, message: 'Could not save the campaign.' }

  const list = await Promise.all(people.map((p) => message(b.data, p)))
  const r = await sendBatch(list)
  await supabase.from('campaigns').update({ status: 'sent', sent_count: r.sent, failed_count: r.failed, sent_at: new Date().toISOString() }).eq('id', camp.id)

  if (a.data.group === 'leads' && r.sent) {
    const { data: rows } = await supabase.from('leads').select('id').in('email', people.map((p) => p.email))
    if (rows?.length) {
      await supabase.from('lead_activities').insert(rows.map((l) => ({ lead_id: l.id, kind: 'campaign', title: `Campaign: ${b.data.subject}`, author_name: viewer.name ?? 'Fourth Quarter Team' })))
    }
  }
  revalidatePath('/admin', 'layout')
  if (!r.sent) return { ok: false, message: r.reason ?? 'Nothing was sent.' }
  return { ok: true, message: `Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}${r.failed ? `. ${r.failed} failed: ${r.reason}` : '.'}`, at: Date.now() }
}

/** Drafts a campaign with Claude. Returns a subject and a body the admin can edit before sending. */
export async function draftCampaign(brief: string): Promise<{ ok: true; subject: string; body: string } | { ok: false; error: string }> {
  await requireAdmin()
  const goal = brief.trim().slice(0, 1500)
  if (goal.length < 5) return { ok: false, error: 'Tell the assistant what the email is about.' }
  const r = await writeCopy(`Write one marketing email for our list. Topic and goal: ${goal}

Format exactly like this:
Subject: <subject line, under 60 characters>

<email body: greet with "Hi {first_name}," then 120 to 220 words in short paragraphs, end with a clear call to action and sign off as "Tone, Fourth Quarter Consulting">`)
  if (!r.ok) return r
  const m = r.text.match(/^\s*Subject:\s*(.+)\n+([\s\S]+)$/i)
  return m ? { ok: true, subject: m[1].trim().slice(0, 200), body: m[2].trim() } : { ok: true, subject: '', body: r.text }
}

