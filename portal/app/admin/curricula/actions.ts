'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { ActionState } from '@/lib/action-state'
import { requireAdmin } from '@/lib/auth'
import { isDemo, SITE_URL } from '@/lib/config'
import { slugify, textToCards, textToLesson, textToQuiz } from '@/lib/curriculum'
import { STARTER_CURRICULA, type SeedCurriculum } from '@/lib/curricula-seed'
import { sendEmail } from '@/lib/email'
import { createClient } from '@/lib/supabase/server'

type DB = Awaited<ReturnType<typeof createClient>>

const DEMO: ActionState = { ok: true, message: 'Demo mode: looks good, but nothing was saved.' }
const id = isDemo ? z.string().min(1) : z.string().uuid()
const text = (max: number) => z.string().trim().max(max)
const fail = (message: string): ActionState => ({ ok: false, message })
const field = (f: FormData, k: string) => f.get(k)?.toString() ?? ''
const checked = (f: FormData, k: string) => f.get(k) != null
const https = z.union([z.literal(''), z.string().trim().url().startsWith('https://', 'Links must start with https://')])

async function ctx() {
  const viewer = await requireAdmin()
  return { viewer, supabase: await createClient(), author: viewer.name ?? 'Fourth Quarter Team' }
}

function refresh(curriculumId?: string, message = 'Saved.'): ActionState {
  revalidatePath('/admin/curricula')
  if (curriculumId) revalidatePath(`/admin/curricula/${curriculumId}`)
  revalidatePath('/portal/paths', 'layout')
  revalidatePath('/portal')
  return { ok: true, message, at: Date.now() }
}

async function freeSlug(supabase: DB, base: string) {
  const root = slugify(base).slice(0, 52)
  const { data } = await supabase.from('curricula').select('slug').like('slug', `${root}%`)
  const taken = new Set((data ?? []).map((r) => r.slug as string))
  if (!taken.has(root)) return root
  for (let n = 2; n < 1000; n++) if (!taken.has(`${root}-${n}`)) return `${root}-${n}`
  return `${root}-${Date.now()}`
}

/** Writes a whole curriculum (steps and checklist items) and returns its id. */
async function insertCurriculum(supabase: DB, seed: SeedCurriculum, overrides: { slug: string; published: boolean; title?: string }) {
  const { steps, ...meta } = seed
  const { data: c, error } = await supabase.from('curricula')
    .insert({ ...meta, title: overrides.title ?? meta.title, slug: overrides.slug, published: overrides.published })
    .select('id').single()
  if (error || !c) return null
  for (const [position, s] of steps.entries()) {
    const { items, ...step } = s
    const { data: row, error: e2 } = await supabase.from('curriculum_steps').insert({ ...step, curriculum_id: c.id, position }).select('id').single()
    if (e2 || !row) { await supabase.from('curricula').delete().eq('id', c.id); return null }
    if (items.length) {
      const { error: e3 } = await supabase.from('curriculum_items').insert(items.map((it, i) => ({ step_id: row.id, position: i, kind: it.kind, label: it.label, detail: it.detail ?? null, link_url: it.link_url ?? null })))
      if (e3) { await supabase.from('curricula').delete().eq('id', c.id); return null }
    }
  }
  return c.id as string
}

// ---------- Curricula ----------

export async function createCurriculum(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ title: text(160).min(1, 'Give the path a title.') }).safeParse({ title: field(f, 'title') })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Add a title.')
  if (isDemo) return DEMO
  const slug = await freeSlug(supabase, p.data.title)
  const { data, error } = await supabase.from('curricula').insert({ title: p.data.title, slug, published: false }).select('id').single()
  if (error || !data) return fail('Could not create the path.')
  refresh()
  redirect(`/admin/curricula/${data.id}`)
}

export async function installStarter(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const seed = STARTER_CURRICULA.find((s) => s.slug === field(f, 'slug'))
  if (!seed) return fail('That starter path was not found.')
  if (isDemo) return DEMO
  const slug = await freeSlug(supabase, seed.slug)
  const fresh = slug === seed.slug
  // A second copy installs as a hidden draft so it never shows up twice for clients.
  const newId = await insertCurriculum(supabase, seed, { slug, published: fresh && seed.published })
  if (!newId) return fail('Could not install the starter path. Did you run migration 0003_curricula.sql?')
  refresh()
  redirect(`/admin/curricula/${newId}`)
}

export async function updateCurriculum(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({
    id,
    title: text(160).min(1, 'Add a title.'),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,59}$/, 'The web address may use lowercase letters, numbers and dashes (2–60).'),
    tagline: text(300),
    overview: text(8000),
    disclaimer: text(4000),
    sort_order: z.coerce.number().int().min(-1000).max(1000),
  }).safeParse(Object.fromEntries(['id', 'title', 'slug', 'tagline', 'overview', 'disclaimer', 'sort_order'].map((k) => [k, field(f, k)])))
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const d = p.data
  const { error } = await supabase.from('curricula').update({
    title: d.title, slug: d.slug, tagline: d.tagline || null, overview: d.overview || null, disclaimer: d.disclaimer || null,
    sort_order: d.sort_order, published: checked(f, 'published'), self_enroll: checked(f, 'self_enroll'),
  }).eq('id', d.id)
  if (error) return fail(error.code === '23505' ? 'Another path already uses that web address.' : 'Could not save.')
  return refresh(d.id, 'Path saved.')
}

export async function duplicateCurriculum(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'id'))
  if (!p.success) return fail('Path not found.')
  if (isDemo) return DEMO
  const { data } = await supabase.from('curricula').select('*, curriculum_steps(*, curriculum_items(*))').eq('id', p.data).single()
  if (!data) return fail('Path not found.')
  type Row = { position: number }
  const seed: SeedCurriculum = {
    slug: data.slug, title: data.title, tagline: data.tagline, overview: data.overview, disclaimer: data.disclaimer,
    published: false, self_enroll: data.self_enroll, sort_order: data.sort_order,
    steps: (data.curriculum_steps as (Row & Record<string, unknown>)[]).sort((a, b) => a.position - b.position).map((s) => ({
      section: s.section as string | null, title: s.title as string, summary: s.summary as string | null, minutes: s.minutes as number,
      lesson: s.lesson as string[], cards: s.cards as never, quiz: s.quiz as never, caution: s.caution as string | null,
      items: (s.curriculum_items as (Row & Record<string, string | null>)[]).sort((a, b) => a.position - b.position)
        .map((i) => ({ kind: i.kind as 'get' | 'do' | 'learn', label: i.label as string, detail: i.detail ?? undefined, link_url: i.link_url ?? undefined })),
    })),
  }
  const newId = await insertCurriculum(supabase, seed, { slug: await freeSlug(supabase, `${data.slug}-copy`), published: false, title: `${data.title} (copy)` })
  if (!newId) return fail('Could not copy the path.')
  refresh()
  redirect(`/admin/curricula/${newId}`)
}

export async function deleteCurriculum(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'id'))
  if (!p.success) return fail('Path not found.')
  if (field(f, 'confirm').trim().toUpperCase() !== 'DELETE') return fail('Type DELETE to confirm.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('curricula').delete().eq('id', p.data)
  if (error) return fail('Could not delete the path.')
  refresh()
  redirect('/admin/curricula')
}

// ---------- Steps ----------

async function curriculumOfStep(supabase: DB, stepId: string) {
  const { data } = await supabase.from('curriculum_steps').select('curriculum_id').eq('id', stepId).maybeSingle()
  return (data?.curriculum_id as string | undefined) ?? null
}

export async function addStep(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ curriculum_id: id, section: text(120), title: text(200).min(1, 'Add a step title.') })
    .safeParse({ curriculum_id: field(f, 'curriculum_id'), section: field(f, 'section'), title: field(f, 'title') })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const { data: last } = await supabase.from('curriculum_steps').select('position').eq('curriculum_id', p.data.curriculum_id).order('position', { ascending: false }).limit(1).maybeSingle()
  const { error } = await supabase.from('curriculum_steps').insert({ ...p.data, section: p.data.section || null, position: (last?.position ?? -1) + 1 })
  if (error) return fail('Could not add the step.')
  return refresh(p.data.curriculum_id, 'Step added at the end.')
}

export async function updateStep(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({
    step_id: id,
    section: text(120),
    title: text(200).min(1, 'Add a step title.'),
    summary: text(1000),
    minutes: z.coerce.number().int().min(1).max(600),
    lesson: text(20000),
    cards: text(20000),
    quiz: text(30000),
    caution: text(4000),
  }).safeParse(Object.fromEntries(['step_id', 'section', 'title', 'summary', 'minutes', 'lesson', 'cards', 'quiz', 'caution'].map((k) => [k, field(f, k)])))
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  const cards = textToCards(p.data.cards)
  if (cards.error) return fail(cards.error)
  const quiz = textToQuiz(p.data.quiz)
  if (quiz.error) return fail(quiz.error)
  if (isDemo) return DEMO
  const d = p.data
  const curriculumId = await curriculumOfStep(supabase, d.step_id)
  const { error } = await supabase.from('curriculum_steps').update({
    section: d.section || null, title: d.title, summary: d.summary || null, minutes: d.minutes,
    lesson: textToLesson(d.lesson), cards: cards.cards, quiz: quiz.quiz, caution: d.caution || null,
  }).eq('id', d.step_id)
  if (error) return fail('Could not save the step.')
  return refresh(curriculumId ?? undefined, 'Step saved.')
}

/** Moves a row up or down by swapping positions with its neighbor, after renumbering 0..n. */
async function move(supabase: DB, table: 'curriculum_steps' | 'curriculum_items', parentCol: 'curriculum_id' | 'step_id', rowId: string, dir: 'up' | 'down') {
  const { data: row } = await supabase.from(table).select(parentCol).eq('id', rowId).maybeSingle()
  const parent = row?.[parentCol as keyof typeof row] as string | undefined
  if (!parent) return false
  const { data: rows } = await supabase.from(table).select('id, position').eq(parentCol, parent).order('position').order('id')
  const ids = (rows ?? []).map((r) => r.id as string)
  const at = ids.indexOf(rowId), to = dir === 'up' ? at - 1 : at + 1
  if (at === -1 || to < 0 || to >= ids.length) return true
  ;[ids[at], ids[to]] = [ids[to], ids[at]]
  await Promise.all(ids.map((rid, position) => supabase.from(table).update({ position }).eq('id', rid)))
  return true
}

export async function moveStep(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ step_id: id, dir: z.enum(['up', 'down']) }).safeParse({ step_id: field(f, 'step_id'), dir: field(f, 'dir') })
  if (!p.success) return fail('Could not move that step.')
  if (isDemo) return DEMO
  const curriculumId = await curriculumOfStep(supabase, p.data.step_id)
  if (!(await move(supabase, 'curriculum_steps', 'curriculum_id', p.data.step_id, p.data.dir))) return fail('Step not found.')
  return refresh(curriculumId ?? undefined, 'Moved.')
}

export async function deleteStep(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'step_id'))
  if (!p.success) return fail('Step not found.')
  if (isDemo) return DEMO
  const curriculumId = await curriculumOfStep(supabase, p.data)
  const { error } = await supabase.from('curriculum_steps').delete().eq('id', p.data)
  if (error) return fail('Could not delete the step.')
  return refresh(curriculumId ?? undefined, 'Step deleted.')
}

// ---------- Checklist items ----------

const itemFields = (f: FormData) => ({ kind: field(f, 'kind'), label: field(f, 'label'), detail: field(f, 'detail'), link_url: field(f, 'link_url') })
const itemSchema = { kind: z.enum(['get', 'do', 'learn']), label: text(300).min(1, 'Add the checklist item.'), detail: text(2000), link_url: https }

async function curriculumOfItem(supabase: DB, itemId: string) {
  const { data } = await supabase.from('curriculum_items').select('step_id').eq('id', itemId).maybeSingle()
  return data?.step_id ? curriculumOfStep(supabase, data.step_id as string) : null
}

export async function addItem(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ step_id: id, ...itemSchema }).safeParse({ step_id: field(f, 'step_id'), ...itemFields(f) })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const d = p.data
  const { data: last } = await supabase.from('curriculum_items').select('position').eq('step_id', d.step_id).order('position', { ascending: false }).limit(1).maybeSingle()
  const { error } = await supabase.from('curriculum_items').insert({ ...d, detail: d.detail || null, link_url: d.link_url || null, position: (last?.position ?? -1) + 1 })
  if (error) return fail('Could not add the item.')
  return refresh((await curriculumOfStep(supabase, d.step_id)) ?? undefined, 'Item added.')
}

export async function updateItem(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ item_id: id, ...itemSchema }).safeParse({ item_id: field(f, 'item_id'), ...itemFields(f) })
  if (!p.success) return fail(p.error.issues[0]?.message ?? 'Check the fields.')
  if (isDemo) return DEMO
  const { item_id, ...d } = p.data
  const { error } = await supabase.from('curriculum_items').update({ ...d, detail: d.detail || null, link_url: d.link_url || null }).eq('id', item_id)
  if (error) return fail('Could not save the item.')
  return refresh((await curriculumOfItem(supabase, item_id)) ?? undefined, 'Item saved.')
}

export async function moveItem(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ item_id: id, dir: z.enum(['up', 'down']) }).safeParse({ item_id: field(f, 'item_id'), dir: field(f, 'dir') })
  if (!p.success) return fail('Could not move that item.')
  if (isDemo) return DEMO
  if (!(await move(supabase, 'curriculum_items', 'step_id', p.data.item_id, p.data.dir))) return fail('Item not found.')
  return refresh((await curriculumOfItem(supabase, p.data.item_id)) ?? undefined, 'Moved.')
}

export async function deleteItem(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'item_id'))
  if (!p.success) return fail('Item not found.')
  if (isDemo) return DEMO
  const curriculumId = await curriculumOfItem(supabase, p.data)
  const { error } = await supabase.from('curriculum_items').delete().eq('id', p.data)
  if (error) return fail('Could not delete the item.')
  return refresh(curriculumId ?? undefined, 'Item deleted.')
}

// ---------- Assigning paths to clients ----------

export async function assignPath(_: ActionState, f: FormData): Promise<ActionState> {
  const { viewer, supabase, author } = await ctx()
  const p = z.object({ client_id: id, curriculum_id: id, notify: z.string().optional() })
    .safeParse({ client_id: field(f, 'client_id'), curriculum_id: field(f, 'curriculum_id'), notify: f.get('notify')?.toString() })
  if (!p.success) return fail('Pick a path.')
  if (isDemo) return DEMO
  const { client_id, curriculum_id, notify } = p.data
  const { data: c } = await supabase.from('curricula').select('title, slug, published').eq('id', curriculum_id).single()
  if (!c) return fail('Path not found.')
  if (!c.published) return fail('Publish this path first so the client can open it.')
  const { error } = await supabase.from('curriculum_enrollments').insert({ client_id, curriculum_id, enrolled_by: viewer.userId })
  if (error) return fail(error.code === '23505' ? 'Already on this path.' : 'Could not assign the path.')
  await supabase.from('activities').insert({ client_id, kind: 'milestone', title: `Started the path: ${c.title}`, author_id: viewer.userId, author_name: author })
  let extra = ''
  if (notify) {
    const { data: who } = await supabase.from('clients').select('email, full_name').eq('id', client_id).single()
    if (who) {
      const r = await sendEmail({ to: who.email, subject: `Your new path: ${c.title}`, text: `Hi ${who.full_name.split(' ')[0]},\n\nWe added "${c.title}" to your portal. It walks you through every step with a checklist of what to get and do.`, ctaUrl: `${SITE_URL}/portal/paths/${c.slug}` })
      extra = r.sent ? ' Client emailed.' : ` ${r.reason}`
    }
  }
  revalidatePath(`/admin/clients/${client_id}`)
  return refresh(curriculum_id, `Path assigned.${extra}`)
}

export async function unassignPath(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ client_id: id, curriculum_id: id }).safeParse({ client_id: field(f, 'client_id'), curriculum_id: field(f, 'curriculum_id') })
  if (!p.success) return fail('Path not found.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('curriculum_enrollments').delete().eq('client_id', p.data.client_id).eq('curriculum_id', p.data.curriculum_id)
  if (error) return fail('Could not remove the path.')
  revalidatePath(`/admin/clients/${p.data.client_id}`)
  return refresh(p.data.curriculum_id, 'Path removed. Their checked items are kept if you assign it again.')
}

// ---------- Simple view: one-tap publish and delete ----------

export async function setPublished(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = z.object({ id, published: z.enum(['true', 'false']) }).safeParse({ id: field(f, 'id'), published: field(f, 'published') })
  if (!p.success) return fail('Path not found.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('curricula').update({ published: p.data.published === 'true' }).eq('id', p.data.id)
  if (error) return fail('Could not save.')
  return refresh(p.data.id, p.data.published === 'true' ? 'Published. Clients can see it now.' : 'Unpublished. Clients no longer see it.')
}

export async function deletePath(_: ActionState, f: FormData): Promise<ActionState> {
  const { supabase } = await ctx()
  const p = id.safeParse(field(f, 'id'))
  if (!p.success) return fail('Path not found.')
  if (isDemo) return DEMO
  const { error } = await supabase.from('curricula').delete().eq('id', p.data)
  if (error) return fail('Could not delete the path.')
  refresh()
  redirect('/admin/curricula')
}
