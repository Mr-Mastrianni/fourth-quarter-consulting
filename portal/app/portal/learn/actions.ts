'use server'

import { revalidatePath } from 'next/cache'
import { getViewer } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { isStepModuleId, stepModule } from '@/lib/curriculum'
import { getStep } from '@/lib/curriculum-data'
import { moduleById, PASS_SCORE, type Module } from '@/lib/learning'
import { createClient } from '@/lib/supabase/server'

/** Saves flashcard and quiz progress for the signed-in person. Scores are recomputed here, never trusted from the browser. */
export async function saveProgress(input: { moduleId: string; knownCards?: number[]; answers?: number[] }) {
  const mod = await resolveModule(input.moduleId)
  if (!mod) return { ok: false }
  if (isDemo) return { ok: true, demo: true }
  const viewer = await getViewer()
  if (!viewer) return { ok: false }
  if (viewer.role === 'admin') return { ok: true, demo: true } // Client view is read-only
  const supabase = await createClient()
  const { data: row } = await supabase.from('learning_progress').select('*').eq('user_id', viewer.userId).eq('module_id', mod.id).maybeSingle()

  const known = input.knownCards
    ? [...new Set(input.knownCards.filter((n) => Number.isInteger(n) && n >= 0 && n < mod.cards.length))]
    : (row?.known_cards ?? [])
  let best: number | null = row?.quiz_best ?? null
  let attempts: number = row?.quiz_attempts ?? 0
  let score: number | null = null
  if (input.answers && mod.quiz.length) {
    const right = mod.quiz.filter((q, i) => input.answers![i] === q.answer).length
    score = Math.round((right / mod.quiz.length) * 100)
    best = Math.max(best ?? 0, score)
    attempts += 1
  }
  const complete = (best ?? 0) >= PASS_SCORE
  await supabase.from('learning_progress').upsert({
    user_id: viewer.userId,
    module_id: mod.id,
    known_cards: known,
    quiz_best: best,
    quiz_attempts: attempts,
    completed_at: complete ? (row?.completed_at ?? new Date().toISOString()) : null,
    updated_at: new Date().toISOString(),
  })
  revalidatePath('/portal')
  revalidatePath('/portal/learn')
  if (isStepModuleId(mod.id)) revalidatePath('/portal/paths', 'layout')
  return { ok: true, score }
}

/** Learning-center modules live in code; path steps live in the database (read as the signed-in user). */
async function resolveModule(id: string): Promise<Module | null> {
  if (typeof id !== 'string' || id.length > 60) return null
  if (!isStepModuleId(id)) return moduleById(id) ?? null
  const found = await getStep(id.slice('cstep:'.length))
  return found ? stepModule(found.step, found.index) : null
}
