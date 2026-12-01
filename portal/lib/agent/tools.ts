import 'server-only'
import { z } from 'zod'
import { slugify } from '@/lib/curriculum'
import { STARTER_CURRICULA } from '@/lib/curricula-seed'
import { LAST_STAGE, STAGES } from '@/lib/stages'
import type { createClient } from '@/lib/supabase/server'
import { applyEdits, readWebsite, websiteReady, writeWebsite } from './website'

/**
 * The assistant's tools. Each one acts as the signed-in admin, so row-level security still applies.
 * Every write is logged to agent_changes with what it replaced, so it can be undone.
 * Tools marked `confirm` (deletes, website edits) wait for the admin to tap Approve.
 */

type DB = Awaited<ReturnType<typeof createClient>>
type Row = Record<string, unknown>
export type AgentCtx = { db: DB; adminId: string; author: string; pendingId?: string }
export type ChangeCard = { id: string; tool: string; summary: string; status: 'applied' | 'pending' | 'undone' | 'canceled' | 'failed'; undoable: boolean; created_at: string }
export type ToolResult = { ok: true; data: unknown; change?: ChangeCard } | { ok: false; error: string }

type Tool<S extends z.ZodType = z.ZodType> = {
  name: string
  description: string
  schema: S
  confirm?: boolean
  /** One line describing what an approval card will do. */
  preview?: (ctx: AgentCtx, args: z.infer<S>) => Promise<string>
  run: (ctx: AgentCtx, args: z.infer<S>) => Promise<ToolResult>
}
const tool = <S extends z.ZodType>(t: Tool<S>) => t as unknown as Tool

const ok = (data: unknown, change?: ChangeCard): ToolResult => ({ ok: true, data, change })
const fail = (error: string): ToolResult => ({ ok: false, error })

// ---------- Change log ----------

/** Undo step: restore `patch` on the matched row, or upsert `row`, or (row null) delete the matched row. */
type RowOp = { table: string; match: Record<string, string>; row: Row | null; conflict?: string; patch?: Row }
type Snapshot = { curriculum: Row; steps: Row[]; items: Row[] }
type Before =
  | { kind: 'curriculum'; curriculumId: string; snapshot: Snapshot | null }
  | { kind: 'rows'; ops: RowOp[] }
  | { kind: 'website'; content: string; sha: string }
  | { kind: 'none' }

async function record(ctx: AgentCtx, c: { tool: string; summary: string; target?: string; args?: unknown; before: Before; after?: unknown }): Promise<ChangeCard> {
  const now = new Date().toISOString()
  const row = { tool: c.tool, summary: c.summary.slice(0, 1000), target: c.target ?? null, args: c.args ?? {}, before: c.before, after: c.after ?? null, status: 'applied', applied_at: now, admin_id: ctx.adminId, admin_name: ctx.author }
  const q = ctx.pendingId
    ? ctx.db.from('agent_changes').update(row).eq('id', ctx.pendingId).select('id, created_at').single()
    : ctx.db.from('agent_changes').insert(row).select('id, created_at').single()
  const { data } = await q
  const id = (data?.id as string) ?? ''
  // No id means the change log table is missing (migration 0004 not run): the change happened but cannot be undone.
  return { id, tool: c.tool, summary: c.summary, status: 'applied', undoable: !!id && c.before.kind !== 'none', created_at: (data?.created_at as string) ?? now }
}

async function snapshot(db: DB, curriculumId: string): Promise<Snapshot | null> {
  const { data: curriculum } = await db.from('curricula').select('*').eq('id', curriculumId).maybeSingle()
  if (!curriculum) return null
  const { data: steps } = await db.from('curriculum_steps').select('*').eq('curriculum_id', curriculumId)
  const ids = (steps ?? []).map((s) => s.id as string)
  const { data: items } = ids.length ? await db.from('curriculum_items').select('*').in('step_id', ids) : { data: [] }
  return { curriculum, steps: steps ?? [], items: items ?? [] }
}

/** Puts a curriculum back exactly as it was, keeping the same ids so client progress lines up again. */
async function restore(db: DB, snap: Snapshot) {
  const id = snap.curriculum.id as string
  const e1 = await db.from('curricula').upsert(snap.curriculum, { onConflict: 'id' })
  if (e1.error) throw new Error(e1.error.message)
  const keepSteps = snap.steps.map((s) => s.id as string)
  const { data: nowSteps } = await db.from('curriculum_steps').select('id').eq('curriculum_id', id)
  const dropSteps = (nowSteps ?? []).map((s) => s.id as string).filter((x) => !keepSteps.includes(x))
  if (dropSteps.length) await db.from('curriculum_steps').delete().in('id', dropSteps)
  if (snap.steps.length) { const r = await db.from('curriculum_steps').upsert(snap.steps, { onConflict: 'id' }); if (r.error) throw new Error(r.error.message) }
  if (keepSteps.length) {
    const keepItems = snap.items.map((i) => i.id as string)
    const { data: nowItems } = await db.from('curriculum_items').select('id').in('step_id', keepSteps)
    const dropItems = (nowItems ?? []).map((i) => i.id as string).filter((x) => !keepItems.includes(x))
    if (dropItems.length) await db.from('curriculum_items').delete().in('id', dropItems)
    if (snap.items.length) { const r = await db.from('curriculum_items').upsert(snap.items, { onConflict: 'id' }); if (r.error) throw new Error(r.error.message) }
  }
}

/** Runs a curriculum change with a snapshot taken first, then logs it. */
async function curriculumChange(ctx: AgentCtx, toolName: string, curriculumId: string, summary: string, args: unknown, fn: () => Promise<unknown>): Promise<ToolResult> {
  const snap = await snapshot(ctx.db, curriculumId)
  if (!snap) return fail('That curriculum was not found. Use list_curricula to get its id.')
  try {
    const data = await fn()
    const change = await record(ctx, { tool: toolName, summary, target: `curriculum:${curriculumId}`, args, before: { kind: 'curriculum', curriculumId, snapshot: snap } })
    return ok(data ?? { done: true }, change)
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'The change could not be saved.')
  }
}

export async function undoChange(ctx: AgentCtx, id: string): Promise<{ ok: boolean; message: string }> {
  const { data: c } = await ctx.db.from('agent_changes').select('*').eq('id', id).maybeSingle()
  if (!c) return { ok: false, message: 'Change not found.' }
  if (c.status !== 'applied') return { ok: false, message: `This change is ${c.status}, so there is nothing to undo.` }
  const before = c.before as Before
  try {
    if (before.kind === 'curriculum') {
      if (before.snapshot) await restore(ctx.db, before.snapshot)
      else await ctx.db.from('curricula').delete().eq('id', before.curriculumId)
    } else if (before.kind === 'rows') {
      for (const op of [...before.ops].reverse()) {
        if (op.patch) { let q = ctx.db.from(op.table).update(op.patch); for (const [k, v] of Object.entries(op.match)) q = q.eq(k, v); const r = await q; if (r.error) throw new Error(r.error.message) }
        else if (op.row) { const r = await ctx.db.from(op.table).upsert(op.row, op.conflict ? { onConflict: op.conflict } : undefined); if (r.error) throw new Error(r.error.message) }
        else { let q = ctx.db.from(op.table).delete(); for (const [k, v] of Object.entries(op.match)) q = q.eq(k, v); const r = await q; if (r.error) throw new Error(r.error.message) }
      }
    } else if (before.kind === 'website') {
      const now = await readWebsite()
      const after = c.after as { content?: string } | null
      if (after?.content && now.content !== after.content) return { ok: false, message: 'The website has changed again since. Ask the assistant to put back the old wording instead.' }
      await writeWebsite(before.content, now.sha, `Undo: ${c.summary}`.slice(0, 200), ctx.author)
    } else return { ok: false, message: 'This change cannot be undone automatically.' }
  } catch (e) {
    return { ok: false, message: `Undo failed: ${e instanceof Error ? e.message : 'unknown error'}` }
  }
  await ctx.db.from('agent_changes').update({ status: 'undone', undone_at: new Date().toISOString() }).eq('id', id)
  return { ok: true, message: `Undone: ${c.summary}` }
}

// ---------- Shared shapes ----------

const https = z.string().trim().url().startsWith('https://', 'Links must start with https://')
const Card = z.object({ front: z.string().min(1).max(500), back: z.string().min(1).max(1000) })
const Question = z.object({
  question: z.string().min(1).max(500),
  options: z.array(z.string().min(1).max(300)).min(2).max(6),
  answer_index: z.number().int().min(0).describe('0-based index of the correct option'),
  why: z.string().max(1000).describe('Shown after answering'),
})
const Item = z.object({
  id: z.string().optional().describe('Keep the id of an existing item to preserve client progress on it; omit for new items'),
  kind: z.enum(['get', 'do', 'learn']).describe('get = something to obtain, do = an action, learn = something to understand'),
  label: z.string().min(1).max(300),
  detail: z.string().max(2000).optional(),
  link_url: https.optional(),
})
const StepFields = {
  section: z.string().max(120).optional().describe('Section heading the step sits under, e.g. "Level 1 · Build a fundable company"'),
  title: z.string().min(1).max(200),
  summary: z.string().max(1000).optional(),
  minutes: z.number().int().min(1).max(600).optional(),
  lesson: z.array(z.string().min(1).max(3000)).max(20).optional().describe('Lesson paragraphs, one idea each'),
  caution: z.string().max(4000).optional().describe('"Watch out" box: legal or practical warning'),
  cards: z.array(Card).max(30).optional(),
  quiz: z.array(Question).max(20).optional(),
}
const StepInput = z.object({ ...StepFields, items: z.array(Item).max(40).optional() })

const quizToDb = (quiz: z.infer<typeof Question>[]) => {
  for (const [i, q] of quiz.entries()) if (q.answer_index >= q.options.length) throw new Error(`Quiz question ${i + 1}: answer_index is past the last option.`)
  return quiz.map((q) => ({ q: q.question, options: q.options, answer: q.answer_index, why: q.why || 'Review the lesson for the reason.' }))
}
const stepRow = (s: Partial<z.infer<typeof StepInput>>) => {
  const row: Row = {}
  if (s.section !== undefined) row.section = s.section || null
  if (s.title !== undefined) row.title = s.title
  if (s.summary !== undefined) row.summary = s.summary || null
  if (s.minutes !== undefined) row.minutes = s.minutes
  if (s.lesson !== undefined) row.lesson = s.lesson
  if (s.caution !== undefined) row.caution = s.caution || null
  if (s.cards !== undefined) row.cards = s.cards
  if (s.quiz !== undefined) row.quiz = quizToDb(s.quiz)
  return row
}

async function insertItems(db: DB, stepId: string, items: z.infer<typeof Item>[]) {
  if (!items.length) return
  const r = await db.from('curriculum_items').insert(items.map((it, i) => ({ step_id: stepId, position: i, kind: it.kind, label: it.label, detail: it.detail ?? null, link_url: it.link_url ?? null })))
  if (r.error) throw new Error(r.error.message)
}

async function insertStep(db: DB, curriculumId: string, position: number, s: z.infer<typeof StepInput>) {
  const { data, error } = await db.from('curriculum_steps').insert({ ...stepRow(s), curriculum_id: curriculumId, position }).select('id').single()
  if (error || !data) throw new Error(error?.message ?? 'Could not add the step.')
  await insertItems(db, data.id as string, s.items ?? [])
  return data.id as string
}

async function renumber(db: DB, table: 'curriculum_steps' | 'curriculum_items', parentCol: string, parentId: string, orderedIds: string[]) {
  await Promise.all(orderedIds.map((id, position) => db.from(table).update({ position }).eq('id', id).eq(parentCol, parentId)))
}

async function stepParent(db: DB, stepId: string) {
  const { data } = await db.from('curriculum_steps').select('curriculum_id, title').eq('id', stepId).maybeSingle()
  return data as { curriculum_id: string; title: string } | null
}

async function freeSlug(db: DB, base: string) {
  const root = slugify(base).slice(0, 52)
  const { data } = await db.from('curricula').select('slug').like('slug', `${root}%`)
  const taken = new Set((data ?? []).map((r) => r.slug as string))
  if (!taken.has(root)) return root
  for (let n = 2; n < 1000; n++) if (!taken.has(`${root}-${n}`)) return `${root}-${n}`
  return `${root}-${Date.now()}`
}

async function fullCurriculum(db: DB, idOrSlug: string) {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug)
  const q = db.from('curricula').select('*, curriculum_steps(*, curriculum_items(*))')
  const { data } = await (isId ? q.eq('id', idOrSlug) : q.eq('slug', idOrSlug)).maybeSingle()
  if (!data) return null
  const steps = ((data.curriculum_steps ?? []) as Row[]).sort((a, b) => (a.position as number) - (b.position as number))
  return {
    id: data.id, slug: data.slug, title: data.title, tagline: data.tagline, overview: data.overview, disclaimer: data.disclaimer,
    published: data.published, self_enroll: data.self_enroll, sort_order: data.sort_order,
    client_link: `/portal/paths/${data.slug}`,
    steps: steps.map((s, n) => ({
      number: n + 1, id: s.id, section: s.section, title: s.title, summary: s.summary, minutes: s.minutes, lesson: s.lesson, caution: s.caution,
      cards: s.cards,
      quiz: ((s.quiz ?? []) as { q: string; options: string[]; answer: number; why: string }[]).map((q) => ({ question: q.q, options: q.options, answer_index: q.answer, why: q.why })),
      items: ((s.curriculum_items ?? []) as Row[]).sort((a, b) => (a.position as number) - (b.position as number)).map((i) => ({ id: i.id, kind: i.kind, label: i.label, detail: i.detail, link_url: i.link_url })),
    })),
  }
}

const stageLabel = (n: number) => `${n + 1}. ${STAGES[n]?.name ?? '?'}`
const Id = z.string().min(1).max(80)

// ---------- Tools ----------

export const TOOLS: Tool[] = [
  // Curricula
  tool({
    name: 'list_curricula',
    description: 'List every curriculum (guided path) with its id, slug, publish state, size and how many clients are on it.',
    schema: z.object({}),
    async run(ctx) {
      const { data } = await ctx.db.from('curricula').select('id, slug, title, published, self_enroll, sort_order, curriculum_steps(id, curriculum_items(id))').order('sort_order')
      const { data: enr } = await ctx.db.from('curriculum_enrollments').select('curriculum_id')
      return ok((data ?? []).map((c) => {
        const steps = (c.curriculum_steps ?? []) as { curriculum_items: unknown[] }[]
        return { id: c.id, slug: c.slug, title: c.title, published: c.published, self_enroll: c.self_enroll, steps: steps.length, checklist_items: steps.reduce((n, s) => n + (s.curriculum_items?.length ?? 0), 0), clients_enrolled: (enr ?? []).filter((e) => e.curriculum_id === c.id).length }
      }))
    },
  }),
  tool({
    name: 'get_curriculum',
    description: 'Read one curriculum in full: settings, every step with its lesson, caution, flashcards, quiz and checklist items, with ids. Read before editing.',
    schema: z.object({ id_or_slug: Id }),
    async run(ctx, a) {
      const c = await fullCurriculum(ctx.db, a.id_or_slug)
      return c ? ok(c) : fail('Curriculum not found. Use list_curricula.')
    },
  }),
  tool({
    name: 'create_curriculum',
    description: 'Create a new curriculum, optionally with all its steps in one go. Starts unpublished unless published is true.',
    schema: z.object({
      title: z.string().min(1).max(160), tagline: z.string().max(300).optional(), overview: z.string().max(8000).optional().describe('Paragraphs separated by a blank line'),
      disclaimer: z.string().max(4000).optional(), published: z.boolean().optional(), self_enroll: z.boolean().optional(), steps: z.array(StepInput).max(60).optional(),
    }),
    async run(ctx, a) {
      const slug = await freeSlug(ctx.db, a.title)
      const { data, error } = await ctx.db.from('curricula').insert({ title: a.title, slug, tagline: a.tagline ?? null, overview: a.overview ?? null, disclaimer: a.disclaimer ?? null, published: a.published ?? false, self_enroll: a.self_enroll ?? true }).select('id').single()
      if (error || !data) return fail(error?.message ?? 'Could not create it.')
      const id = data.id as string
      try { for (const [i, s] of (a.steps ?? []).entries()) await insertStep(ctx.db, id, i, s) }
      catch (e) { await ctx.db.from('curricula').delete().eq('id', id); return fail(e instanceof Error ? e.message : 'Could not add the steps.') }
      const change = await record(ctx, { tool: 'create_curriculum', summary: `Created the path "${a.title}"${a.steps?.length ? ` with ${a.steps.length} steps` : ''}`, target: `curriculum:${id}`, args: { title: a.title }, before: { kind: 'curriculum', curriculumId: id, snapshot: null } })
      return ok({ id, slug, client_link: `/portal/paths/${slug}` }, change)
    },
  }),
  tool({
    name: 'install_starter_path',
    description: 'Install the built-in "Scratch to PubCo" corporate funding path (18 steps). Use when the admin asks for the starter or default path.',
    schema: z.object({}),
    async run(ctx) {
      const seed = STARTER_CURRICULA[0]
      const slug = await freeSlug(ctx.db, seed.slug)
      const { steps, ...meta } = seed
      const { data, error } = await ctx.db.from('curricula').insert({ ...meta, slug, published: slug === seed.slug && seed.published }).select('id').single()
      if (error || !data) return fail(error?.message ?? 'Could not install it.')
      const id = data.id as string
      try { for (const [i, s] of steps.entries()) await insertStep(ctx.db, id, i, { ...s, caution: s.caution ?? undefined, summary: s.summary ?? undefined, section: s.section ?? undefined, quiz: s.quiz.map((q) => ({ question: q.q, options: q.options, answer_index: q.answer, why: q.why })), items: s.items.map((i) => ({ kind: i.kind, label: i.label, detail: i.detail, link_url: i.link_url })) }) }
      catch (e) { await ctx.db.from('curricula').delete().eq('id', id); return fail(e instanceof Error ? e.message : 'Could not install it.') }
      const change = await record(ctx, { tool: 'install_starter_path', summary: `Installed the starter path "${seed.title}"`, target: `curriculum:${id}`, before: { kind: 'curriculum', curriculumId: id, snapshot: null } })
      return ok({ id, slug }, change)
    },
  }),
  tool({
    name: 'update_curriculum',
    description: 'Change a curriculum\'s settings: title, slug (web address), tagline, overview, disclaimer, published, self_enroll (clients can start it themselves), sort_order.',
    schema: z.object({
      id: Id, title: z.string().min(1).max(160).optional(), slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,59}$/).optional(), tagline: z.string().max(300).optional(),
      overview: z.string().max(8000).optional(), disclaimer: z.string().max(4000).optional(), published: z.boolean().optional(), self_enroll: z.boolean().optional(), sort_order: z.number().int().optional(),
    }),
    async run(ctx, { id, ...f }) {
      const fields = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined))
      if (!Object.keys(fields).length) return fail('Nothing to change.')
      const what = Object.keys(fields).map((k) => (k === 'published' ? (fields.published ? 'published it' : 'unpublished it') : k)).join(', ')
      return curriculumChange(ctx, 'update_curriculum', id, `Updated path settings (${what})`, { id, ...fields }, async () => {
        const r = await ctx.db.from('curricula').update(fields).eq('id', id)
        if (r.error) throw new Error(r.error.code === '23505' ? 'Another path already uses that web address.' : r.error.message)
      })
    },
  }),
  tool({
    name: 'add_step',
    description: 'Add a step to a curriculum, with its lesson, flashcards, quiz and checklist. Position is 1-based; omit to add at the end.',
    schema: z.object({ curriculum_id: Id, position: z.number().int().min(1).optional(), step: StepInput }),
    async run(ctx, a) {
      return curriculumChange(ctx, 'add_step', a.curriculum_id, `Added step "${a.step.title}"`, a, async () => {
        const { data } = await ctx.db.from('curriculum_steps').select('id').eq('curriculum_id', a.curriculum_id).order('position')
        const ids = (data ?? []).map((s) => s.id as string)
        const at = Math.min(Math.max((a.position ?? ids.length + 1) - 1, 0), ids.length)
        const newId = await insertStep(ctx.db, a.curriculum_id, at, a.step)
        ids.splice(at, 0, newId)
        await renumber(ctx.db, 'curriculum_steps', 'curriculum_id', a.curriculum_id, ids)
        return { step_id: newId, position: at + 1 }
      })
    },
  }),
  tool({
    name: 'update_step',
    description: 'Edit a step. Only the fields you pass change. lesson, cards and quiz replace the whole list, so send the full new list. Use set_checklist for checklist items.',
    schema: z.object({ step_id: Id, ...StepFields, title: z.string().min(1).max(200).optional() }),
    async run(ctx, { step_id, ...f }) {
      const parent = await stepParent(ctx.db, step_id)
      if (!parent) return fail('Step not found. Use get_curriculum for step ids.')
      let row: Row
      try { row = stepRow(f) } catch (e) { return fail(e instanceof Error ? e.message : 'Check the quiz.') }
      if (!Object.keys(row).length) return fail('Nothing to change.')
      return curriculumChange(ctx, 'update_step', parent.curriculum_id, `Edited step "${f.title ?? parent.title}" (${Object.keys(row).join(', ')})`, { step_id, fields: Object.keys(row) }, async () => {
        const r = await ctx.db.from('curriculum_steps').update(row).eq('id', step_id)
        if (r.error) throw new Error(r.error.message)
      })
    },
  }),
  tool({
    name: 'set_checklist',
    description: 'Replace a step\'s checklist with this exact list, in order. Pass the id of items that stay (keeps client ticks); new items have no id; items left out are removed.',
    schema: z.object({ step_id: Id, items: z.array(Item).max(40) }),
    async run(ctx, a) {
      const parent = await stepParent(ctx.db, a.step_id)
      if (!parent) return fail('Step not found.')
      return curriculumChange(ctx, 'set_checklist', parent.curriculum_id, `Updated the checklist on "${parent.title}" (${a.items.length} items)`, a, async () => {
        const { data: existing } = await ctx.db.from('curriculum_items').select('id').eq('step_id', a.step_id)
        const have = new Set((existing ?? []).map((r) => r.id as string))
        const keep = a.items.filter((i) => i.id && have.has(i.id)).map((i) => i.id as string)
        const drop = [...have].filter((x) => !keep.includes(x))
        if (drop.length) await ctx.db.from('curriculum_items').delete().in('id', drop)
        for (const [position, it] of a.items.entries()) {
          const row = { kind: it.kind, label: it.label, detail: it.detail ?? null, link_url: it.link_url ?? null, position }
          const r = it.id && have.has(it.id)
            ? await ctx.db.from('curriculum_items').update(row).eq('id', it.id)
            : await ctx.db.from('curriculum_items').insert({ ...row, step_id: a.step_id })
          if (r.error) throw new Error(r.error.message)
        }
      })
    },
  }),
  tool({
    name: 'move_step',
    description: 'Move a step to a new 1-based position in its curriculum.',
    schema: z.object({ step_id: Id, to_position: z.number().int().min(1) }),
    async run(ctx, a) {
      const parent = await stepParent(ctx.db, a.step_id)
      if (!parent) return fail('Step not found.')
      return curriculumChange(ctx, 'move_step', parent.curriculum_id, `Moved "${parent.title}" to position ${a.to_position}`, a, async () => {
        const { data } = await ctx.db.from('curriculum_steps').select('id').eq('curriculum_id', parent.curriculum_id).order('position')
        const ids = (data ?? []).map((s) => s.id as string).filter((x) => x !== a.step_id)
        ids.splice(Math.min(a.to_position - 1, ids.length), 0, a.step_id)
        await renumber(ctx.db, 'curriculum_steps', 'curriculum_id', parent.curriculum_id, ids)
      })
    },
  }),
  tool({
    name: 'delete_step',
    description: 'Delete a step and its checklist. Needs the admin\'s approval.',
    schema: z.object({ step_id: Id }),
    confirm: true,
    preview: async (ctx, a) => { const p = await stepParent(ctx.db, a.step_id); return p ? `Delete the step "${p.title}" and its checklist` : 'Delete a step' },
    async run(ctx, a) {
      const parent = await stepParent(ctx.db, a.step_id)
      if (!parent) return fail('Step not found.')
      return curriculumChange(ctx, 'delete_step', parent.curriculum_id, `Deleted step "${parent.title}"`, a, async () => {
        const r = await ctx.db.from('curriculum_steps').delete().eq('id', a.step_id)
        if (r.error) throw new Error(r.error.message)
      })
    },
  }),
  tool({
    name: 'delete_curriculum',
    description: 'Delete a whole curriculum. Needs the admin\'s approval. Undo restores the content, but client ticks on it are lost. Suggest unpublishing instead when that is enough.',
    schema: z.object({ id: Id }),
    confirm: true,
    preview: async (ctx, a) => { const { data } = await ctx.db.from('curricula').select('title').eq('id', a.id).maybeSingle(); return `Delete the whole path "${data?.title ?? a.id}"` },
    async run(ctx, a) {
      const snap = await snapshot(ctx.db, a.id)
      if (!snap) return fail('Curriculum not found.')
      const r = await ctx.db.from('curricula').delete().eq('id', a.id)
      if (r.error) return fail(r.error.message)
      const change = await record(ctx, { tool: 'delete_curriculum', summary: `Deleted the path "${snap.curriculum.title}"`, target: `curriculum:${a.id}`, args: a, before: { kind: 'curriculum', curriculumId: a.id, snapshot: snap } })
      return ok({ deleted: true }, change)
    },
  }),

  // Clients
  tool({
    name: 'list_clients',
    description: 'Find clients. Returns id, name, email, business, stage, status and open steps.',
    schema: z.object({ search: z.string().max(100).optional(), status: z.enum(['active', 'paused', 'completed', 'all']).optional() }),
    async run(ctx, a) {
      let q = ctx.db.from('clients').select('id, full_name, email, business_name, stage, status, updated_at').order('updated_at', { ascending: false }).limit(100)
      if (a.status && a.status !== 'all') q = q.eq('status', a.status)
      if (a.search) q = q.or(`full_name.ilike.%${a.search.replace(/[,%()]/g, '')}%,email.ilike.%${a.search.replace(/[,%()]/g, '')}%,business_name.ilike.%${a.search.replace(/[,%()]/g, '')}%`)
      const { data } = await q
      const { data: tasks } = await ctx.db.from('tasks').select('client_id').neq('status', 'done')
      return ok((data ?? []).map((c) => ({ ...c, stage: stageLabel(c.stage as number), open_steps: (tasks ?? []).filter((t) => t.client_id === c.id).length })))
    },
  }),
  tool({
    name: 'get_client',
    description: 'Read one client: intake answers, stage, steps (tasks), paths with progress, and recent history.',
    schema: z.object({ client_id: Id }),
    async run(ctx, a) {
      const { data: c } = await ctx.db.from('clients').select('*').eq('id', a.client_id).maybeSingle()
      if (!c) return fail('Client not found. Use list_clients.')
      const [t, h, e, p] = await Promise.all([
        ctx.db.from('tasks').select('id, title, details, owner, status, due_date, stage').eq('client_id', a.client_id).order('created_at'),
        ctx.db.from('activities').select('kind, title, body, visible_to_client, created_at').eq('client_id', a.client_id).order('created_at', { ascending: false }).limit(15),
        ctx.db.from('curriculum_enrollments').select('curriculum_id, enrolled_at, curricula(title, slug)').eq('client_id', a.client_id),
        ctx.db.from('curriculum_item_progress').select('item_id').eq('client_id', a.client_id),
      ])
      return ok({ ...c, stage: stageLabel(c.stage as number), steps: t.data ?? [], recent_history: h.data ?? [], paths: e.data ?? [], checklist_items_ticked: (p.data ?? []).length })
    },
  }),
  tool({
    name: 'add_client_step',
    description: 'Add a step (task) to a client\'s plan. owner "client" = they do it; "team" = we do it. Does not email anyone.',
    schema: z.object({ client_id: Id, title: z.string().min(1).max(200), details: z.string().max(4000).optional(), owner: z.enum(['client', 'team']).optional(), due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), link_url: https.optional(), stage: z.number().int().min(1).max(LAST_STAGE + 1).optional().describe('1-based stage; defaults to the client\'s current stage') }),
    async run(ctx, a) {
      const { data: c } = await ctx.db.from('clients').select('stage, full_name').eq('id', a.client_id).maybeSingle()
      if (!c) return fail('Client not found.')
      const { data, error } = await ctx.db.from('tasks').insert({ client_id: a.client_id, title: a.title, details: a.details ?? null, owner: a.owner ?? 'client', due_date: a.due_date ?? null, link_url: a.link_url ?? null, stage: a.stage ? a.stage - 1 : c.stage, created_by: ctx.adminId }).select('id').single()
      if (error || !data) return fail(error?.message ?? 'Could not add it.')
      const change = await record(ctx, { tool: 'add_client_step', summary: `Added "${a.title}" to ${c.full_name}'s plan`, target: `client:${a.client_id}`, args: a, before: { kind: 'rows', ops: [{ table: 'tasks', match: { id: data.id as string }, row: null }] } })
      return ok({ task_id: data.id }, change)
    },
  }),
  tool({
    name: 'update_client_step',
    description: 'Change a client step\'s title, details, due date, link, or status (open or done).',
    schema: z.object({ task_id: Id, title: z.string().min(1).max(200).optional(), details: z.string().max(4000).optional(), due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), link_url: https.nullable().optional(), status: z.enum(['open', 'done']).optional() }),
    async run(ctx, { task_id, ...f }) {
      const { data: old } = await ctx.db.from('tasks').select('*').eq('id', task_id).maybeSingle()
      if (!old) return fail('Step not found.')
      const patch: Row = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined))
      if (f.status) { patch.completed_at = f.status === 'done' ? new Date().toISOString() : null; if (f.status === 'open') patch.submitted_at = null }
      const r = await ctx.db.from('tasks').update(patch).eq('id', task_id)
      if (r.error) return fail(r.error.message)
      const change = await record(ctx, { tool: 'update_client_step', summary: `Updated the step "${old.title}"${f.status ? ` (marked ${f.status})` : ''}`, target: `client:${old.client_id}`, args: { task_id, ...f }, before: { kind: 'rows', ops: [{ table: 'tasks', match: { id: task_id }, row: null, patch: Object.fromEntries(Object.keys(patch).map((k) => [k, old[k]])) }] } })
      return ok({ done: true }, change)
    },
  }),
  tool({
    name: 'delete_client_step',
    description: 'Remove a step from a client\'s plan. Needs the admin\'s approval.',
    schema: z.object({ task_id: Id }),
    confirm: true,
    preview: async (ctx, a) => { const { data } = await ctx.db.from('tasks').select('title').eq('id', a.task_id).maybeSingle(); return `Remove the client step "${data?.title ?? a.task_id}"` },
    async run(ctx, a) {
      const { data: old } = await ctx.db.from('tasks').select('*').eq('id', a.task_id).maybeSingle()
      if (!old) return fail('Step not found.')
      const r = await ctx.db.from('tasks').delete().eq('id', a.task_id)
      if (r.error) return fail(r.error.message)
      const change = await record(ctx, { tool: 'delete_client_step', summary: `Removed the step "${old.title}"`, target: `client:${old.client_id}`, args: a, before: { kind: 'rows', ops: [{ table: 'tasks', match: { id: a.task_id }, row: old, conflict: 'id' }] } })
      return ok({ deleted: true }, change)
    },
  }),
  tool({
    name: 'set_client_stage',
    description: `Move a client to a stage (1-based): ${STAGES.map((s, i) => `${i + 1} ${s.name}`).join(', ')}. Logs it to their history; does not email them.`,
    schema: z.object({ client_id: Id, stage: z.number().int().min(1).max(LAST_STAGE + 1), note: z.string().max(2000).optional() }),
    async run(ctx, a) {
      const { data: old } = await ctx.db.from('clients').select('id, stage, full_name').eq('id', a.client_id).maybeSingle()
      if (!old) return fail('Client not found.')
      const r = await ctx.db.from('clients').update({ stage: a.stage - 1 }).eq('id', a.client_id)
      if (r.error) return fail(r.error.message)
      const { data: act } = await ctx.db.from('activities').insert({ client_id: a.client_id, kind: 'stage', title: `Moved to ${STAGES[a.stage - 1].name}`, body: a.note ?? null, author_id: ctx.adminId, author_name: ctx.author }).select('id').single()
      const ops: RowOp[] = [{ table: 'clients', match: { id: a.client_id }, row: null, patch: { stage: old.stage } }]
      if (act) ops.push({ table: 'activities', match: { id: act.id as string }, row: null })
      const change = await record(ctx, { tool: 'set_client_stage', summary: `Moved ${old.full_name} to ${stageLabel(a.stage - 1)}`, target: `client:${a.client_id}`, args: a, before: { kind: 'rows', ops } })
      return ok({ done: true }, change)
    },
  }),
  tool({
    name: 'assign_path',
    description: 'Put a client on a published curriculum. Does not email them.',
    schema: z.object({ client_id: Id, curriculum_id: Id }),
    async run(ctx, a) {
      const [{ data: c }, { data: cl }] = await Promise.all([
        ctx.db.from('curricula').select('title, published').eq('id', a.curriculum_id).maybeSingle(),
        ctx.db.from('clients').select('full_name').eq('id', a.client_id).maybeSingle(),
      ])
      if (!c || !cl) return fail('Client or curriculum not found.')
      if (!c.published) return fail('Publish this curriculum first so the client can open it.')
      const r = await ctx.db.from('curriculum_enrollments').insert({ client_id: a.client_id, curriculum_id: a.curriculum_id, enrolled_by: ctx.adminId })
      if (r.error) return fail(r.error.code === '23505' ? 'They are already on this path.' : r.error.message)
      const { data: act } = await ctx.db.from('activities').insert({ client_id: a.client_id, kind: 'milestone', title: `Started the path: ${c.title}`, author_id: ctx.adminId, author_name: ctx.author }).select('id').single()
      const ops: RowOp[] = [{ table: 'curriculum_enrollments', match: { client_id: a.client_id, curriculum_id: a.curriculum_id }, row: null }]
      if (act) ops.push({ table: 'activities', match: { id: act.id as string }, row: null })
      const change = await record(ctx, { tool: 'assign_path', summary: `Put ${cl.full_name} on "${c.title}"`, target: `client:${a.client_id}`, args: a, before: { kind: 'rows', ops } })
      return ok({ done: true }, change)
    },
  }),
  tool({
    name: 'remove_path',
    description: 'Take a client off a curriculum. Their ticks are kept if they are put back on it.',
    schema: z.object({ client_id: Id, curriculum_id: Id }),
    async run(ctx, a) {
      const { data: old } = await ctx.db.from('curriculum_enrollments').select('*').eq('client_id', a.client_id).eq('curriculum_id', a.curriculum_id).maybeSingle()
      if (!old) return fail('They are not on that path.')
      const r = await ctx.db.from('curriculum_enrollments').delete().eq('client_id', a.client_id).eq('curriculum_id', a.curriculum_id)
      if (r.error) return fail(r.error.message)
      const change = await record(ctx, { tool: 'remove_path', summary: 'Took a client off a path', target: `client:${a.client_id}`, args: a, before: { kind: 'rows', ops: [{ table: 'curriculum_enrollments', match: { client_id: a.client_id, curriculum_id: a.curriculum_id }, row: old, conflict: 'client_id,curriculum_id' }] } })
      return ok({ done: true }, change)
    },
  }),
  tool({
    name: 'post_client_note',
    description: 'Add a note to a client\'s history. visible_to_client true shows it in their portal as a message from the team. Never emails.',
    schema: z.object({ client_id: Id, title: z.string().min(1).max(200), body: z.string().max(8000).optional(), visible_to_client: z.boolean(), as_message: z.boolean().optional().describe('true shows it as a highlighted "From your team" message') }),
    async run(ctx, a) {
      const { data, error } = await ctx.db.from('activities').insert({ client_id: a.client_id, kind: a.as_message ? 'reminder' : 'note', title: a.title, body: a.body ?? null, visible_to_client: a.visible_to_client, author_id: ctx.adminId, author_name: ctx.author }).select('id').single()
      if (error || !data) return fail(error?.message ?? 'Could not save it.')
      const change = await record(ctx, { tool: 'post_client_note', summary: `Posted "${a.title}" to a client's history`, target: `client:${a.client_id}`, args: a, before: { kind: 'rows', ops: [{ table: 'activities', match: { id: data.id as string }, row: null }] } })
      return ok({ done: true }, change)
    },
  }),

  // Settings
  tool({
    name: 'get_settings',
    description: 'Read the business settings used in email footers (business name, mailing address, reply-to).',
    schema: z.object({}),
    async run(ctx) {
      const { data } = await ctx.db.from('app_settings').select('business_name, mailing_address, reply_to').eq('id', 1).maybeSingle()
      return ok(data ?? {})
    },
  }),
  tool({
    name: 'update_settings',
    description: 'Change the business name, mailing address or reply-to email used in email footers.',
    schema: z.object({ business_name: z.string().min(1).max(160).optional(), mailing_address: z.string().min(1).max(300).optional(), reply_to: z.string().email().optional() }),
    async run(ctx, a) {
      const { data: old } = await ctx.db.from('app_settings').select('*').eq('id', 1).maybeSingle()
      const patch = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined))
      if (!Object.keys(patch).length) return fail('Nothing to change.')
      const r = await ctx.db.from('app_settings').update(patch).eq('id', 1)
      if (r.error) return fail(r.error.message)
      const change = await record(ctx, { tool: 'update_settings', summary: `Updated settings (${Object.keys(patch).join(', ')})`, target: 'settings', args: a, before: old ? { kind: 'rows', ops: [{ table: 'app_settings', match: { id: '1' }, row: null, patch: Object.fromEntries(Object.keys(patch).map((k) => [k, old[k]])) }] } : { kind: 'none' } })
      return ok({ done: true }, change)
    },
  }),

  // Public website
  tool({
    name: 'read_website',
    description: 'Read the public website (fourthquarterconsulting.net), one HTML page with inline CSS. Always read it right before editing so your find text is exact.',
    schema: z.object({ search: z.string().max(200).optional().describe('Optional: only return lines around this text') }),
    async run(_ctx, a) {
      if (!websiteReady()) return fail('Website editing is not switched on. Tell the admin to add GITHUB_TOKEN in Vercel (Settings page explains how).')
      try {
        const { content } = await readWebsite()
        if (!a.search) return ok({ characters: content.length, html: content })
        const lines = content.split('\n')
        const hits = lines.flatMap((l, i) => (l.toLowerCase().includes(a.search!.toLowerCase()) ? [i] : []))
        if (!hits.length) return ok({ found: false, note: 'No match. Read without search to see the whole page.' })
        const keep = new Set(hits.flatMap((i) => Array.from({ length: 21 }, (_, k) => i - 10 + k)).filter((i) => i >= 0 && i < lines.length))
        return ok({ found: true, excerpt: [...keep].sort((x, y) => x - y).map((i) => lines[i]).join('\n') })
      } catch (e) { return fail(e instanceof Error ? e.message : 'Could not read the website.') }
    },
  }),
  tool({
    name: 'edit_website',
    description: 'Change the public website and publish it. Each edit replaces one exact, unique piece of the current HTML. Needs the admin\'s approval; goes live a minute or two after approval.',
    schema: z.object({ summary: z.string().min(1).max(200).describe('Plain-English description of the change, shown on the approval card'), edits: z.array(z.object({ find: z.string().min(1).max(20000), replace: z.string().max(40000) })).min(1).max(30) }),
    confirm: true,
    preview: async (_ctx, a) => `Publish to the website: ${a.summary}`,
    async run(ctx, a) {
      if (!websiteReady()) return fail('Website editing is not switched on. Add GITHUB_TOKEN in Vercel.')
      try {
        const cur = await readWebsite()
        const next = applyEdits(cur.content, a.edits)
        if (!next.ok) return fail(next.error)
        if (next.content === cur.content) return fail('Those edits do not change anything.')
        const commit = await writeWebsite(next.content, cur.sha, `Website: ${a.summary}`.slice(0, 200), ctx.author)
        const change = await record(ctx, { tool: 'edit_website', summary: `Website: ${a.summary}`, target: 'website', args: { summary: a.summary, edits: a.edits.length }, before: { kind: 'website', content: cur.content, sha: cur.sha }, after: { content: next.content, commit: commit.commit, url: commit.url } })
        return ok({ published: true, note: 'Committed. The live site updates in a minute or two.', commit: commit.url }, change)
      } catch (e) { return fail(e instanceof Error ? e.message : 'Could not publish the website.') }
    },
  }),

  // History
  tool({
    name: 'list_recent_changes',
    description: 'List the latest changes made through the assistant, with ids and whether they can be undone.',
    schema: z.object({ limit: z.number().int().min(1).max(50).optional() }),
    async run(ctx, a) {
      const { data } = await ctx.db.from('agent_changes').select('id, created_at, admin_name, summary, status').order('created_at', { ascending: false }).limit(a.limit ?? 15)
      return ok(data ?? [])
    },
  }),
  tool({
    name: 'undo_change',
    description: 'Undo one change made through the assistant, by its id (from list_recent_changes or earlier in the chat).',
    schema: z.object({ change_id: Id }),
    async run(ctx, a) {
      const r = await undoChange(ctx, a.change_id)
      return r.ok ? ok({ message: r.message }) : fail(r.message)
    },
  }),
]

export const toolByName = (name: string) => TOOLS.find((t) => t.name === name)

/** OpenAI-style tool definitions for OpenRouter. */
export function toolSpecs() {
  return TOOLS.map((t) => {
    const schema = z.toJSONSchema(t.schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>
    delete schema.$schema
    return { type: 'function' as const, function: { name: t.name, description: t.description + (t.confirm ? ' (Requires approval.)' : ''), parameters: schema } }
  })
}

/** Records a change that waits for the admin to approve it. */
export async function queueForApproval(ctx: AgentCtx, t: Tool, args: unknown): Promise<ChangeCard> {
  const summary = ((t.preview ? await t.preview(ctx, args as never).catch(() => t.name) : t.name)).slice(0, 1000)
  const { data } = await ctx.db.from('agent_changes').insert({ tool: t.name, summary, status: 'pending', args: args ?? {}, admin_id: ctx.adminId, admin_name: ctx.author }).select('id, created_at').single()
  return { id: (data?.id as string) ?? '', tool: t.name, summary, status: 'pending', undoable: false, created_at: (data?.created_at as string) ?? new Date().toISOString() }
}

/** Runs a pending change after the admin approves it. */
export async function approvePending(ctx: AgentCtx, id: string): Promise<{ ok: boolean; message: string; change?: ChangeCard }> {
  const { data: c } = await ctx.db.from('agent_changes').select('*').eq('id', id).maybeSingle()
  if (!c) return { ok: false, message: 'Not found.' }
  if (c.status !== 'pending') return { ok: false, message: `Already ${c.status}.` }
  const t = toolByName(c.tool as string)
  const parsed = t?.schema.safeParse(c.args)
  if (!t || !parsed?.success) { await ctx.db.from('agent_changes').update({ status: 'failed', error: 'Invalid request' }).eq('id', id); return { ok: false, message: 'That request was not valid.' } }
  const r = await t.run({ ...ctx, pendingId: id }, parsed.data)
  if (!r.ok) { await ctx.db.from('agent_changes').update({ status: 'failed', error: r.error.slice(0, 2000) }).eq('id', id); return { ok: false, message: r.error } }
  return { ok: true, message: r.change?.summary ?? 'Done.', change: r.change }
}
