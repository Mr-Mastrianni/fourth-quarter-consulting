'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionState } from '@/lib/action-state'
import { requireAdmin } from '@/lib/auth'
import { DOCS_BUCKET, isDemo } from '@/lib/config'
import { extractReport } from '@/lib/disputes/extract'
import { saveIdentity } from '@/lib/disputes/identity'
import { buildLetter, ENCLOSURE_LABEL, letterSsnMode } from '@/lib/disputes/letters'
import { reasonOf, REASONS } from '@/lib/disputes/reasons'
import { findIssues } from '@/lib/disputes/rules'
import { BUREAU_INFO, BUREAUS, DOC_TYPES, IDENTITY_COLUMNS, type Bureau, type DisputeItem, type Identity } from '@/lib/disputes/types'
import { createClient } from '@/lib/supabase/server'

const DEMO: ActionState = { ok: true, message: 'Demo mode: nothing was saved.' }
const uuid = z.string().uuid()
const fail = (message: string): ActionState => ({ ok: false, message })
const f = (form: FormData, k: string) => form.get(k)?.toString().trim() ?? ''

async function ctx() {
  const viewer = await requireAdmin()
  return { viewer, supabase: isDemo ? (null as never) : await createClient(), author: viewer.name ?? 'Fourth Quarter Team' }
}
function done(clientId: string, message: string): ActionState {
  revalidatePath(`/admin/clients/${clientId}/disputes`)
  revalidatePath('/admin/disputes')
  return { ok: true, message, at: Date.now() }
}

// ---------- Identity and documents ----------

export async function adminSaveIdentity(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const clientId = f(form, 'client_id')
  if (!uuid.safeParse(clientId).success) return fail('Missing client.')
  if (isDemo) return DEMO
  const r = await saveIdentity(supabase, clientId, form)
  return r.ok ? done(clientId, r.message) : fail(r.message)
}

export async function setDocType(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer } = await ctx()
  const p = z.object({ client_id: uuid, doc_id: uuid, doc_type: z.enum(Object.keys(DOC_TYPES) as [keyof typeof DOC_TYPES]), verify: z.string().optional() })
    .safeParse({ client_id: f(form, 'client_id'), doc_id: f(form, 'doc_id'), doc_type: f(form, 'doc_type'), verify: form.get('verify')?.toString() })
  if (!p.success) return fail('Pick a document type.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('documents')
    .update({ doc_type: p.data.doc_type, verified_at: p.data.verify ? new Date().toISOString() : null, verified_by: p.data.verify ? viewer.userId : null })
    .eq('id', p.data.doc_id).eq('client_id', p.data.client_id)
  return error ? fail('Could not save. Has 0005_disputes.sql been run?') : done(p.data.client_id, p.data.verify ? 'Saved and marked checked.' : 'Saved.')
}

// ---------- Analyze a credit report ----------

export async function analyzeReport(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer, author } = await ctx()
  const p = z.object({ client_id: uuid, doc_id: uuid }).safeParse({ client_id: f(form, 'client_id'), doc_id: f(form, 'doc_id') })
  if (!p.success) return fail('Pick a report.')
  if (isDemo) return DEMO
  const { client_id, doc_id } = p.data
  const { data: doc } = await supabase.from('documents').select('id, path, name').eq('id', doc_id).eq('client_id', client_id).maybeSingle()
  if (!doc) return fail('Report file not found.')
  if (!/\.pdf$/i.test(doc.path)) return fail('Reports must be PDFs. Ask the client to download the report as a PDF, or use Print → Save as PDF.')

  const { data: report, error: rErr } = await supabase.from('credit_reports')
    .insert({ client_id, document_id: doc_id, status: 'parsing', created_by: viewer.userId }).select('id').single()
  if (rErr || !report) return fail('Could not start. Has 0005_disputes.sql been run in Supabase?')
  await supabase.from('documents').update({ doc_type: 'credit_report' }).eq('id', doc_id)

  const file = await supabase.storage.from(DOCS_BUCKET).download(doc.path)
  if (file.error || !file.data) {
    await supabase.from('credit_reports').update({ status: 'failed', error: 'Could not open the file.' }).eq('id', report.id)
    return done(client_id, 'Could not open the file from storage.')
  }
  const result = await extractReport(new Uint8Array(await file.data.arrayBuffer()))
  if (!result.ok) {
    await supabase.from('credit_reports').update({ status: 'failed', error: result.error }).eq('id', report.id)
    revalidatePath(`/admin/clients/${client_id}/disputes`)
    return fail(result.error)
  }

  const { data: identity } = await supabase.from('client_identity').select(IDENTITY_COLUMNS).eq('client_id', client_id).maybeSingle()
  const findings = findIssues(result.report, (identity as Identity | null) ?? null, result.tokens)
  await supabase.from('credit_reports').update({
    status: 'parsed', parsed: result.report, source: result.report.source ?? null,
    report_date: /^\d{4}-\d{2}-\d{2}$/.test(result.report.report_date ?? '') ? result.report.report_date : null, parsed_at: new Date().toISOString(),
  }).eq('id', report.id)

  let added = 0
  if (findings.length) {
    const rows = findings.map((x) => ({ ...x, client_id, report_id: report.id }))
    const { data: ins } = await supabase.from('dispute_items').upsert(rows, { onConflict: 'client_id,fingerprint', ignoreDuplicates: true }).select('id')
    added = ins?.length ?? 0
  }
  const accounts = result.report.accounts.length, bureaus = Object.keys(result.report.personal).length
  await supabase.from('activities').insert({
    client_id, kind: 'dispute', title: `Credit report analyzed: ${added} new item${added === 1 ? '' : 's'} to review`,
    body: `${result.pages} pages, ${bureaus} bureau${bureaus === 1 ? '' : 's'}, ${accounts} accounts.`, visible_to_client: false, author_id: viewer.userId, author_name: author,
  })
  return done(client_id, `Read ${result.pages} pages: ${accounts} accounts across ${bureaus} bureau${bureaus === 1 ? '' : 's'}. ${added} new item${added === 1 ? '' : 's'} to review${findings.length > added ? ` (${findings.length - added} already on file)` : ''}.${identity ? '' : ' Tip: save the client’s identity details first, then analyze again, so names and addresses can be checked.'}`)
}

// ---------- Review findings ----------

export async function reviewItems(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const ids = form.getAll('item_id').map(String).filter((x) => uuid.safeParse(x).success)
  const status = f(form, 'admin_status')
  const clientId = f(form, 'client_id')
  if (!ids.length || !['approved', 'rejected', 'pending'].includes(status) || !uuid.safeParse(clientId).success) return fail('Nothing selected.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('dispute_items').update({ admin_status: status }).in('id', ids).eq('client_id', clientId).is('letter_id', null)
  if (error) return fail('Could not save.')
  const msg = status === 'approved' ? `Approved ${ids.length}. ${ids.length === 1 ? 'It now waits' : 'They now wait'} for the client to confirm in their portal.` : status === 'rejected' ? `Rejected ${ids.length}.` : 'Moved back to review.'
  return done(clientId, msg)
}

export async function editItem(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ client_id: uuid, item_id: uuid, reported_value: z.string().max(1000), correct_value: z.string().max(1000), explanation: z.string().max(2000) })
    .safeParse({ client_id: f(form, 'client_id'), item_id: f(form, 'item_id'), reported_value: f(form, 'reported_value'), correct_value: f(form, 'correct_value'), explanation: f(form, 'explanation') })
  if (!p.success) return fail('Check the fields.')
  if (isDemo) return DEMO
  const { client_id, item_id, ...v } = p.data
  const { error } = await supabase.from('dispute_items').update({ reported_value: v.reported_value || null, correct_value: v.correct_value || null, explanation: v.explanation || null }).eq('id', item_id).eq('client_id', client_id).is('letter_id', null)
  return error ? fail('Could not save.') : done(client_id, 'Saved.')
}

export async function addManualItem(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({
    client_id: uuid, bureau: z.enum(BUREAUS), reason: z.string().refine((r) => r in REASONS),
    item_label: z.string().trim().min(2).max(300), reported_value: z.string().trim().max(1000), correct_value: z.string().trim().max(1000), explanation: z.string().trim().min(5, 'Say why it is wrong.').max(2000),
  }).safeParse(Object.fromEntries(['client_id', 'bureau', 'reason', 'item_label', 'reported_value', 'correct_value', 'explanation'].map((k) => [k, f(form, k)])))
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const v = p.data
  const r = reasonOf(v.reason)
  const { error } = await supabase.from('dispute_items').insert({
    client_id: v.client_id, bureau: v.bureau, reason: v.reason, category: r.category, item_label: v.item_label, reported_value: v.reported_value || null,
    correct_value: v.correct_value || null, explanation: v.explanation, client_question: r.ask, source: 'manual', admin_status: 'approved',
    fingerprint: `${v.bureau}|manual|${Date.now()}|${v.item_label.toLowerCase()}`.slice(0, 400),
  })
  return error ? fail('Could not add the item.') : done(v.client_id, 'Added and approved. It now waits for the client to confirm.')
}

/** Admin records the client's answer (for clients who answer by phone). Logged in the history. */
export async function recordClientAnswer(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer, author } = await ctx()
  const p = z.object({ client_id: uuid, item_id: uuid, answer: z.enum(['confirmed', 'declined']), how: z.string().trim().min(3, 'Say how the client answered (for example: phone call on 12/10).').max(300) })
    .safeParse({ client_id: f(form, 'client_id'), item_id: f(form, 'item_id'), answer: f(form, 'answer'), how: f(form, 'how') })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the form.')
  if (isDemo) return DEMO
  const { client_id, item_id, answer, how } = p.data
  const { data, error } = await supabase.from('dispute_items').update({ client_status: answer, client_note: `Recorded by ${author}: ${how}`, client_answered_at: new Date().toISOString() })
    .eq('id', item_id).eq('client_id', client_id).eq('admin_status', 'approved').is('letter_id', null).select('item_label').maybeSingle()
  if (error || !data) return fail('Could not save. Approve the item first.')
  await supabase.from('activities').insert({ client_id, kind: 'dispute', title: `${answer === 'confirmed' ? 'Client confirmed as wrong' : 'Client said correct'}: ${data.item_label}`.slice(0, 200), body: how, visible_to_client: false, author_id: viewer.userId, author_name: author })
  return done(client_id, 'Answer recorded.')
}

// ---------- Letters ----------

export async function generateLetters(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer } = await ctx()
  const clientId = f(form, 'client_id')
  if (!uuid.safeParse(clientId).success) return fail('Missing client.')
  if (isDemo) return DEMO
  const [{ data: identity }, { data: items }, { data: docs }, { data: prior }] = await Promise.all([
    supabase.from('client_identity').select(IDENTITY_COLUMNS).eq('client_id', clientId).maybeSingle(),
    supabase.from('dispute_items').select('*').eq('client_id', clientId).eq('admin_status', 'approved').eq('client_status', 'confirmed').is('letter_id', null),
    supabase.from('documents').select('id, doc_type, verified_at, created_at').eq('client_id', clientId).in('doc_type', ['id', 'proof_of_address', 'ssn_card']).order('created_at', { ascending: false }),
    supabase.from('dispute_letters').select('bureau, round').eq('client_id', clientId).neq('status', 'canceled'),
  ])
  if (!identity) return fail('Save the client’s identity details (legal name, address, date of birth) first.')
  const id = identity as Identity
  if (!id.address_line1 || !id.city || !id.state || !id.zip) return fail('The client’s current address is incomplete.')
  const ready = (items ?? []) as DisputeItem[]
  if (!ready.length) return fail('No items are ready. An item needs your approval and the client’s confirmation first.')

  // Newest checked copy of each enclosure (or newest copy if none is checked yet).
  const encl: { id: string; label: string }[] = []
  const includeSsnCard = process.env.LETTER_INCLUDE_SSN_CARD === 'true'
  for (const type of ['id', 'proof_of_address', ...(includeSsnCard ? ['ssn_card'] : [])] as const) {
    const list = (docs ?? []).filter((d) => d.doc_type === type)
    const pick = list.find((d) => d.verified_at) ?? list[0]
    if (pick) encl.push({ id: pick.id, label: ENCLOSURE_LABEL[type] })
  }
  const missing = ['id', 'proof_of_address'].filter((t) => !(docs ?? []).some((d) => d.doc_type === t)).map((t) => DOC_TYPES[t as 'id'])

  const made: string[] = []
  for (const b of BUREAUS) {
    const mine = ready.filter((i) => i.bureau === b)
    if (!mine.length) continue
    const round = Math.max(0, ...(prior ?? []).filter((x) => x.bureau === b).map((x) => x.round)) + 1
    const body = buildLetter({ bureau: b, identity: id, ssnMode: letterSsnMode(), items: mine, enclosures: encl.map((e) => e.label) })
    const { data: letter, error } = await supabase.from('dispute_letters')
      .insert({ client_id: clientId, bureau: b, round: Math.min(round, 20), body, item_ids: mine.map((i) => i.id), enclosure_ids: encl.map((e) => e.id), created_by: viewer.userId })
      .select('id').single()
    if (error || !letter) return fail(`Could not create the ${BUREAU_INFO[b].name} letter.`)
    await supabase.from('dispute_items').update({ letter_id: letter.id }).in('id', mine.map((i) => i.id))
    made.push(`${BUREAU_INFO[b].name} (${mine.length})`)
  }
  return done(clientId, `Drafted ${made.length} letter${made.length === 1 ? '' : 's'}: ${made.join(', ')}. Review and approve each one below.${missing.length ? ` Missing enclosures: ${missing.join(', ')}.` : ''}`)
}

export async function saveLetter(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer } = await ctx()
  const p = z.object({ client_id: uuid, letter_id: uuid, body: z.string().min(50).max(60000), approve: z.string().optional() })
    .safeParse({ client_id: f(form, 'client_id'), letter_id: f(form, 'letter_id'), body: form.get('body')?.toString() ?? '', approve: form.get('approve')?.toString() })
  if (!p.success) return fail('The letter is empty or too long.')
  if (isDemo) return DEMO
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(p.data.body)) return fail('Remove the full Social Security number from the text. Keep {{SSN}} instead: it is filled in only when the letter prints.')
  const patch: Record<string, unknown> = { body: p.data.body }
  if (p.data.approve) Object.assign(patch, { status: 'approved', approved_by: viewer.userId, approved_at: new Date().toISOString() })
  const { error } = await supabase.from('dispute_letters').update(patch).eq('id', p.data.letter_id).eq('client_id', p.data.client_id).in('status', ['draft', 'approved'])
  return error ? fail('Could not save.') : done(p.data.client_id, p.data.approve ? 'Approved. It is ready to print.' : 'Saved.')
}

export async function cancelLetter(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ client_id: uuid, letter_id: uuid }).safeParse({ client_id: f(form, 'client_id'), letter_id: f(form, 'letter_id') })
  if (!p.success) return fail('Missing letter.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('dispute_letters').update({ status: 'canceled' }).eq('id', p.data.letter_id).eq('client_id', p.data.client_id).in('status', ['draft', 'approved', 'printed'])
  if (error) return fail('Could not cancel.')
  await supabase.from('dispute_items').update({ letter_id: null }).eq('letter_id', p.data.letter_id)
  return done(p.data.client_id, 'Letter canceled. Its items are free to go in a new letter.')
}

export async function markMailed(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer, author } = await ctx()
  const p = z.object({ client_id: uuid, letter_id: uuid, mailed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), tracking: z.string().trim().max(60) })
    .safeParse({ client_id: f(form, 'client_id'), letter_id: f(form, 'letter_id'), mailed_on: f(form, 'mailed_on'), tracking: f(form, 'tracking') })
  if (!p.success) return fail('Enter the date it was mailed.')
  if (isDemo) return DEMO
  const { client_id, letter_id, mailed_on, tracking } = p.data
  // 30 days from receipt (15 U.S.C. 1681i(a)(1)(A)). We add 5 days for mail delivery.
  const due = new Date(`${mailed_on}T12:00:00Z`)
  due.setUTCDate(due.getUTCDate() + 35)
  const { data, error } = await supabase.from('dispute_letters')
    .update({ status: 'mailed', mailed_at: `${mailed_on}T12:00:00Z`, tracking_number: tracking || null, response_due: due.toISOString().slice(0, 10) })
    .eq('id', letter_id).eq('client_id', client_id).in('status', ['approved', 'printed']).select('bureau, round, item_ids').maybeSingle()
  if (error || !data) return fail('Approve and print the letter before marking it mailed.')
  const name = BUREAU_INFO[data.bureau as Bureau].name
  await supabase.from('activities').insert({
    client_id, kind: 'dispute', title: `Round ${data.round} dispute letter mailed to ${name}`,
    body: `${(data.item_ids as string[]).length} item${(data.item_ids as string[]).length === 1 ? '' : 's'} disputed. ${name} has 30 days from receiving it to finish its reinvestigation.${tracking ? ` Tracking: ${tracking}.` : ''}`,
    visible_to_client: true, author_id: viewer.userId, author_name: author,
  })
  return done(client_id, `Marked mailed. Answer due by ${due.toISOString().slice(0, 10)}.`)
}

export async function recordOutcome(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, viewer, author } = await ctx()
  const p = z.object({ client_id: uuid, item_id: uuid, outcome: z.enum(['deleted', 'corrected', 'verified', 'no_response']) })
    .safeParse({ client_id: f(form, 'client_id'), item_id: f(form, 'item_id'), outcome: f(form, 'outcome') })
  if (!p.success) return fail('Pick a result.')
  if (isDemo) return DEMO
  const { data, error } = await supabase.from('dispute_items').update({ outcome: p.data.outcome }).eq('id', p.data.item_id).eq('client_id', p.data.client_id).select('letter_id, item_label, bureau').maybeSingle()
  if (error || !data) return fail('Could not save.')
  if (data.letter_id) {
    const { count } = await supabase.from('dispute_items').select('id', { count: 'exact', head: true }).eq('letter_id', data.letter_id).is('outcome', null)
    if (!count) await supabase.from('dispute_letters').update({ status: 'answered', answered_at: new Date().toISOString() }).eq('id', data.letter_id)
  }
  if (p.data.outcome === 'deleted' || p.data.outcome === 'corrected') {
    await supabase.from('activities').insert({ client_id: p.data.client_id, kind: 'milestone', title: `${BUREAU_INFO[data.bureau as Bureau].name} ${p.data.outcome} an item: ${data.item_label}`.slice(0, 200), visible_to_client: true, author_id: viewer.userId, author_name: author })
  }
  return done(p.data.client_id, 'Result saved.')
}
