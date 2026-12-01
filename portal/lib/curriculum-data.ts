import 'server-only'
import { isDemo } from './config'
import type { Curriculum, CurriculumItem, CurriculumStep, Enrollment } from './curriculum'
import { seedAsCurriculum, STARTER_CURRICULA } from './curricula-seed'
import { DEMO_ME } from './demo'
import { isSampleClient } from './preview'
import { createClient } from './supabase/server'

const DEMO_CURRICULA: Curriculum[] = STARTER_CURRICULA.map((s) => seedAsCurriculum(s))
const DEMO_ENROLLMENTS: Enrollment[] = [
  { client_id: DEMO_ME, curriculum_id: DEMO_CURRICULA[0].id, enrolled_at: new Date(Date.now() - 20 * 86_400_000).toISOString(), completed_at: null },
]
/** Demo: the first two steps' checklists are done, plus one item of the third. */
const DEMO_DONE: Record<string, string[]> = {
  [DEMO_ME]: [
    ...DEMO_CURRICULA[0].steps.slice(0, 2).flatMap((s) => s.items.map((i) => i.id)),
    DEMO_CURRICULA[0].steps[2].items[0].id,
  ],
}

type StepRow = Omit<CurriculumStep, 'items'> & { curriculum_items: CurriculumItem[] }
type CurriculumRow = Omit<Curriculum, 'steps'> & { curriculum_steps: StepRow[] }

const SELECT = '*, curriculum_steps(*, curriculum_items(*))'

function shape(row: CurriculumRow): Curriculum {
  const { curriculum_steps, ...rest } = row
  return {
    ...rest,
    steps: (curriculum_steps ?? [])
      .map(({ curriculum_items, ...s }) => ({
        ...s,
        cards: Array.isArray(s.cards) ? s.cards : [],
        quiz: Array.isArray(s.quiz) ? s.quiz : [],
        items: (curriculum_items ?? []).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
      }))
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
  }
}

/** Every curriculum the viewer may read. Row-level security hides unpublished ones from clients. */
export async function listCurricula(opts: { publishedOnly?: boolean } = {}): Promise<Curriculum[]> {
  let list: Curriculum[]
  if (isDemo) list = DEMO_CURRICULA
  else {
    const supabase = await createClient()
    const { data } = await supabase.from('curricula').select(SELECT).order('sort_order').order('created_at')
    list = ((data ?? []) as CurriculumRow[]).map(shape)
  }
  return opts.publishedOnly ? list.filter((c) => c.published) : list
}

export async function getCurriculum(key: { id?: string; slug?: string }): Promise<Curriculum | null> {
  if (isDemo) return DEMO_CURRICULA.find((c) => (key.id ? c.id === key.id : c.slug === key.slug)) ?? null
  const supabase = await createClient()
  const query = supabase.from('curricula').select(SELECT)
  const { data } = await (key.id ? query.eq('id', key.id) : query.eq('slug', key.slug ?? '')).maybeSingle()
  return data ? shape(data as CurriculumRow) : null
}

/** One step with its curriculum, for the step page and for scoring step quizzes on the server. */
export async function getStep(stepId: string): Promise<{ curriculum: Curriculum; step: CurriculumStep; index: number } | null> {
  if (isDemo) {
    for (const c of DEMO_CURRICULA) {
      const index = c.steps.findIndex((s) => s.id === stepId)
      if (index !== -1) return { curriculum: c, step: c.steps[index], index }
    }
    return null
  }
  const supabase = await createClient()
  const { data: s } = await supabase.from('curriculum_steps').select('curriculum_id').eq('id', stepId).maybeSingle()
  if (!s) return null
  const curriculum = await getCurriculum({ id: s.curriculum_id })
  if (!curriculum) return null
  const index = curriculum.steps.findIndex((x) => x.id === stepId)
  return index === -1 ? null : { curriculum, step: curriculum.steps[index], index }
}

export type ClientPaths = { enrollments: Enrollment[]; done: Set<string> }

/** A client's enrollments and checked items. Works for the client themself and for admins. */
export async function getClientPaths(clientId: string): Promise<ClientPaths> {
  if (isDemo) {
    return { enrollments: DEMO_ENROLLMENTS.filter((e) => e.client_id === clientId), done: new Set(DEMO_DONE[clientId] ?? []) }
  }
  if (isSampleClient(clientId)) return { enrollments: [], done: new Set() }
  const supabase = await createClient()
  const [e, p] = await Promise.all([
    supabase.from('curriculum_enrollments').select('*').eq('client_id', clientId).order('enrolled_at'),
    supabase.from('curriculum_item_progress').select('item_id').eq('client_id', clientId),
  ])
  return { enrollments: (e.data ?? []) as Enrollment[], done: new Set((p.data ?? []).map((r) => r.item_id as string)) }
}

/** Enrollment counts per curriculum, for the admin list. */
export async function enrollmentCounts(): Promise<Record<string, number>> {
  if (isDemo) return Object.fromEntries(DEMO_CURRICULA.map((c) => [c.id, DEMO_ENROLLMENTS.filter((e) => e.curriculum_id === c.id).length]))
  const supabase = await createClient()
  const { data } = await supabase.from('curriculum_enrollments').select('curriculum_id')
  const out: Record<string, number> = {}
  for (const r of data ?? []) out[r.curriculum_id] = (out[r.curriculum_id] ?? 0) + 1
  return out
}
