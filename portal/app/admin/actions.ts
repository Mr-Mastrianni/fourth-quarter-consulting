'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import type { ActionState } from '@/lib/action-state'
import { isDemo, SITE_URL } from '@/lib/config'
import { sendEmail } from '@/lib/email'
import { ACTIVITY_KINDS, LAST_STAGE, stageName } from '@/lib/stages'
import { createClient } from '@/lib/supabase/server'

const DEMO: ActionState = { ok: true, message: 'Demo mode: looks good, but nothing was saved.' }
const id = isDemo ? z.string().min(1) : z.string().uuid()
const text = (max: number) => z.string().trim().max(max)
const fail = (message: string): ActionState => ({ ok: false, message })
const done = (clientId: string, message: string): ActionState => {
  revalidatePath(`/admin/clients/${clientId}`)
  revalidatePath('/admin', 'layout')
  return { ok: true, message, at: Date.now() }
}
const field = (f: FormData, k: string) => f.get(k)?.toString() ?? ''

async function ctx() {
  const viewer = await requireAdmin()
  return { viewer, supabase: isDemo ? (null as never) : await createClient(), author: viewer.name ?? 'Fourth Quarter Team' }
}

async function clientEmail(supabase: Awaited<ReturnType<typeof createClient>>, clientId: string) {
  const { data } = await supabase.from('clients').select('email, full_name').eq('id', clientId).single()
  return data
}

export async function moveStage(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase, author } = await ctx()
  const p = z.object({ client_id: id, stage: z.coerce.number().int().min(0).max(LAST_STAGE), note: text(2000), notify: z.string().optional() })
    .safeParse({ client_id: field(f, 'client_id'), stage: field(f, 'stage'), note: field(f, 'note'), notify: f.get('notify')?.toString() })
  if (!p.success) return fail('Pick a stage.')
  if (isDemo) return DEMO
  const { client_id, stage, note, notify } = p.data
  const { error } = await supabase.from('clients').update({ stage }).eq('id', client_id)
  if (error) return fail('Could not update the stage.')
  await supabase.from('activities').insert({ client_id, kind: 'stage', title: `Moved to ${stageName(stage)}`, body: note || null, author_id: viewer.userId, author_name: author })
  let extra = ''
  if (notify) {
    const c = await clientEmail(supabase, client_id)
    if (c) {
      const r = await sendEmail({ to: c.email, subject: `You moved up: ${stageName(stage)}`, text: `Hi ${c.full_name.split(' ')[0]},\n\nGreat news: you are now in the ${stageName(stage)} stage.${note ? `\n\n${note}` : ''}\n\nYour next steps are waiting in your portal.`, ctaUrl: `${SITE_URL}/portal` })
      extra = r.sent ? ' Client emailed.' : ` ${r.reason}`
    }
  }
  return done(client_id, `Stage updated.${extra}`)
}

export async function addTask(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase } = await ctx()
  const p = z.object({
    client_id: id,
    title: text(200).min(1, 'Add a title'),
    details: text(4000),
    owner: z.enum(['client', 'team']),
    stage: z.coerce.number().int().min(0).max(LAST_STAGE),
    due_date: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
    link_url: z.union([z.literal(''), z.string().trim().url().startsWith('https://', 'Links must start with https://')]),
  }).safeParse(Object.fromEntries(['client_id', 'title', 'details', 'owner', 'stage', 'due_date', 'link_url'].map((k) => [k, field(f, k)])))
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the task fields.')
  if (isDemo) return DEMO
  const d = p.data
  const { error } = await supabase.from('tasks').insert({ ...d, details: d.details || null, due_date: d.due_date || null, link_url: d.link_url || null, created_by: viewer.userId })
  if (error) return fail('Could not add the task.')
  return done(d.client_id, 'Task added.')
}

export async function setTaskStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase, author } = await ctx()
  const p = z.object({ client_id: id, task_id: id, status: z.enum(['open', 'done', 'delete']) })
    .safeParse({ client_id: field(f, 'client_id'), task_id: field(f, 'task_id'), status: field(f, 'status') })
  if (!p.success) return fail('Something was off with that task.')
  if (isDemo) return DEMO
  const { client_id, task_id, status } = p.data
  if (status === 'delete') {
    await supabase.from('tasks').delete().eq('id', task_id).eq('client_id', client_id)
    return done(client_id, 'Task removed.')
  }
  const { data: t } = await supabase.from('tasks')
    .update({ status, completed_at: status === 'done' ? new Date().toISOString() : null, ...(status === 'open' ? { submitted_at: null } : {}) })
    .eq('id', task_id).eq('client_id', client_id).select('title, owner').single()
  if (t && status === 'done') {
    await supabase.from('activities').insert({ client_id, kind: 'task', title: `Completed: ${t.title}`, author_id: viewer.userId, author_name: author })
  }
  return done(client_id, status === 'done' ? 'Marked done.' : 'Reopened.')
}

export async function logWork(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase, author } = await ctx()
  const kinds = Object.keys(ACTIVITY_KINDS) as [keyof typeof ACTIVITY_KINDS, ...(keyof typeof ACTIVITY_KINDS)[]]
  const p = z.object({ client_id: id, kind: z.enum(kinds), title: text(200).min(1, 'Add a short title'), body: text(8000), visible: z.string().optional() })
    .safeParse({ client_id: field(f, 'client_id'), kind: field(f, 'kind'), title: field(f, 'title'), body: field(f, 'body'), visible: f.get('visible')?.toString() })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const d = p.data
  const { error } = await supabase.from('activities').insert({ client_id: d.client_id, kind: d.kind, title: d.title, body: d.body || null, visible_to_client: !!d.visible, author_id: viewer.userId, author_name: author })
  if (error) return fail('Could not save.')
  await supabase.from('clients').update({ updated_at: new Date().toISOString() }).eq('id', d.client_id)
  return done(d.client_id, 'Logged to their history.')
}

export async function sendReminder(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase, author } = await ctx()
  const p = z.object({ client_id: id, subject: text(200).min(1, 'Add a subject'), message: text(5000).min(1, 'Write a message'), email: z.string().optional() })
    .safeParse({ client_id: field(f, 'client_id'), subject: field(f, 'subject'), message: field(f, 'message'), email: f.get('email')?.toString() })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const d = p.data
  await supabase.from('activities').insert({ client_id: d.client_id, kind: 'reminder', title: d.subject, body: d.message, visible_to_client: true, author_id: viewer.userId, author_name: author })
  if (!d.email) return done(d.client_id, 'Posted to their portal.')
  const c = await clientEmail(supabase, d.client_id)
  if (!c) return done(d.client_id, 'Posted to their portal.')
  const r = await sendEmail({ to: c.email, subject: d.subject, text: `Hi ${c.full_name.split(' ')[0]},\n\n${d.message}`, ctaUrl: `${SITE_URL}/portal` })
  return done(d.client_id, r.sent ? 'Posted to their portal and emailed.' : `Posted to their portal. ${r.reason}`)
}

export async function setClientStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ client_id: id, status: z.enum(['active', 'paused', 'completed']) }).safeParse({ client_id: field(f, 'client_id'), status: field(f, 'status') })
  if (!p.success) return fail('Pick a status.')
  if (isDemo) return DEMO
  await supabase.from('clients').update({ status: p.data.status }).eq('id', p.data.client_id)
  return done(p.data.client_id, 'Status saved.')
}
