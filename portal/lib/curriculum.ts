import type { Flashcard, Module, QuizQuestion } from './learning'

/** Shared curriculum types and helpers. Safe to import from client components. */

export type ItemKind = 'get' | 'do' | 'learn'
export const ITEM_KINDS: Record<ItemKind, { label: string; heading: string }> = {
  get: { label: 'Get', heading: 'What you need to get' },
  do: { label: 'Do', heading: 'What to do' },
  learn: { label: 'Learn', heading: 'Make sure you understand' },
}

export type CurriculumItem = {
  id: string
  step_id: string
  position: number
  kind: ItemKind
  label: string
  detail: string | null
  link_url: string | null
}

export type CurriculumStep = {
  id: string
  curriculum_id: string
  position: number
  section: string | null
  title: string
  summary: string | null
  minutes: number
  lesson: string[]
  cards: Flashcard[]
  quiz: QuizQuestion[]
  caution: string | null
  items: CurriculumItem[]
}

export type Curriculum = {
  id: string
  slug: string
  title: string
  tagline: string | null
  overview: string | null
  disclaimer: string | null
  published: boolean
  self_enroll: boolean
  sort_order: number
  created_at: string
  updated_at: string
  steps: CurriculumStep[]
}

export type Enrollment = {
  client_id: string
  curriculum_id: string
  enrolled_at: string
  completed_at: string | null
}

/** Learning-progress key for a step's flashcards and quiz. */
export const stepModuleId = (stepId: string) => `cstep:${stepId}`
export const isStepModuleId = (id: string) => id.startsWith('cstep:')

/** A step's flashcards and quiz in the shape the Study component already understands. */
export function stepModule(step: CurriculumStep, index = 0): Module {
  return {
    id: stepModuleId(step.id),
    title: step.title,
    blurb: step.summary ?? '',
    minutes: step.minutes,
    stage: 0,
    fill: index % 2 ? 'money' : 'liquid',
    lesson: step.lesson,
    cards: step.cards,
    quiz: step.quiz,
  }
}

export const allItems = (c: Curriculum) => c.steps.flatMap((s) => s.items)

export function pathProgress(c: Curriculum, done: Set<string>) {
  const items = allItems(c)
  const checked = items.filter((i) => done.has(i.id)).length
  const stepsDone = c.steps.filter((s) => s.items.length > 0 && s.items.every((i) => done.has(i.id))).length
  const next = c.steps.flatMap((s) => s.items.map((i) => ({ step: s, item: i }))).find((x) => !done.has(x.item.id)) ?? null
  return { total: items.length, checked, pct: items.length ? Math.round((checked / items.length) * 100) : 0, stepsDone, next }
}

/** Steps grouped under their section headings, keeping order. */
export function sections(steps: CurriculumStep[]) {
  const out: { section: string; steps: CurriculumStep[] }[] = []
  for (const s of steps) {
    const name = s.section?.trim() || 'Steps'
    const last = out[out.length - 1]
    if (last && last.section === name) last.steps.push(s)
    else out.push({ section: name, steps: [s] })
  }
  return out
}

// ---------- Plain-text formats used by the admin editor ----------
// Lesson: one idea per paragraph, blank line between paragraphs.
// Flashcards: one per line, "front :: back".
// Quiz: blocks separated by a blank line:
//   Q: The question
//   - wrong answer
//   * right answer
//   - wrong answer
//   Why: the explanation shown after answering

export const lessonToText = (lesson: string[]) => lesson.join('\n\n')
export const textToLesson = (t: string) =>
  t.replace(/\r/g, '').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)

export const cardsToText = (cards: Flashcard[]) => cards.map((c) => `${c.front} :: ${c.back}`).join('\n')
export function textToCards(t: string): { cards: Flashcard[]; error?: string } {
  const cards: Flashcard[] = []
  const lines = t.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean)
  for (const [n, line] of lines.entries()) {
    const at = line.indexOf('::')
    if (at < 1) return { cards, error: `Flashcard line ${n + 1} needs "front :: back".` }
    const front = line.slice(0, at).trim(), back = line.slice(at + 2).trim()
    if (!front || !back) return { cards, error: `Flashcard line ${n + 1} is missing a front or a back.` }
    cards.push({ front, back })
  }
  return { cards }
}

export const quizToText = (quiz: QuizQuestion[]) =>
  quiz.map((q) => [`Q: ${q.q}`, ...q.options.map((o, i) => `${i === q.answer ? '*' : '-'} ${o}`), `Why: ${q.why}`].join('\n')).join('\n\n')

export function textToQuiz(t: string): { quiz: QuizQuestion[]; error?: string } {
  const quiz: QuizQuestion[] = []
  const blocks = t.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  for (const [n, block] of blocks.entries()) {
    let q = '', why = ''
    const options: string[] = []
    let answer = -1
    for (const raw of block.split('\n')) {
      const line = raw.trim()
      if (/^q:/i.test(line)) q = line.slice(2).trim()
      else if (/^why:/i.test(line)) why = line.slice(4).trim()
      else if (line.startsWith('*')) { if (answer !== -1) return { quiz, error: `Question ${n + 1} has more than one right answer (*).` }; answer = options.length; options.push(line.slice(1).trim()) }
      else if (line.startsWith('-')) options.push(line.slice(1).trim())
      else if (line) return { quiz, error: `Question ${n + 1}: start each line with "Q:", "-", "*" or "Why:".` }
    }
    if (!q) return { quiz, error: `Question ${n + 1} is missing its "Q:" line.` }
    if (options.length < 2) return { quiz, error: `Question ${n + 1} needs at least two answers.` }
    if (answer === -1) return { quiz, error: `Question ${n + 1} needs one right answer marked with *.` }
    quiz.push({ q, options, answer, why: why || 'Review the lesson for the reason.' })
  }
  return { quiz }
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'path'
