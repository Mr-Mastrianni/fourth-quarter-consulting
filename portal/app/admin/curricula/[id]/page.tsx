import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { LiquidText } from '@/components/LiquidText'
import { cardsToText, ITEM_KINDS, lessonToText, quizToText, sections, type CurriculumItem, type CurriculumStep } from '@/lib/curriculum'
import { getCurriculum } from '@/lib/curriculum-data'
import {
  addItem, addStep, deleteCurriculum, deleteItem, deleteStep, duplicateCurriculum,
  moveItem, moveStep, updateCurriculum, updateItem, updateStep,
} from '../actions'

export const metadata: Metadata = { title: 'Edit path' }

export default async function EditCurriculum({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const c = await getCurriculum({ id })
  if (!c) notFound()
  const lastSection = c.steps[c.steps.length - 1]?.section ?? ''
  const sectionNames = [...new Set(c.steps.map((s) => s.section).filter(Boolean))] as string[]

  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href="/admin/curricula" className="small" style={{ color: '#b8c8e2' }}>← All curricula</Link>
          <div className="detail-head">
            <h1 className="big h2" style={{ margin: '10px 0 6px' }}><LiquidText text={c.title} /></h1>
            <span className={`pill ${c.published ? 'green' : 'gold'}`}>{c.published ? 'Published' : 'Draft'}</span>
          </div>
          <p style={{ margin: 0 }}>
            {c.steps.length} steps · {c.steps.reduce((n, s) => n + s.items.length, 0)} checklist items ·{' '}
            <Link href={`/portal/paths/${c.slug}`} style={{ color: '#9fd0ff' }}>Preview as a client →</Link>
          </p>
        </div>
      </section>

      <div className="wrap page">
        <div className="grid detail-grid">
          <div className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <div className="panel-head"><h2>Steps</h2><span className="small muted">Click a step to edit its lesson, checklist, flashcards and quiz.</span></div>
              {sections(c.steps).map((g) => (
                <div key={g.section} className="ed-section">
                  <h3 className="ed-section-title">{g.section}</h3>
                  {g.steps.map((s) => <StepEditor key={s.id} step={s} n={c.steps.indexOf(s)} last={c.steps.length - 1} />)}
                </div>
              ))}
              {!c.steps.length && <p className="empty">No steps yet. Add the first one below.</p>}
              <details className="add" style={{ marginTop: 16 }}>
                <summary className="btn btn-ghost btn-sm">+ Add a step</summary>
                <ActionForm action={addStep} submit="Add step">
                  <input type="hidden" name="curriculum_id" value={c.id} />
                  <div className="row3">
                    <label className="field">Section<input className="input" name="section" list="sections" defaultValue={lastSection} maxLength={120} placeholder="Level 1 · Build" /></label>
                    <label className="field" style={{ gridColumn: 'span 2' }}>Step title<input className="input" name="title" required maxLength={200} /></label>
                  </div>
                </ActionForm>
              </details>
              <datalist id="sections">{sectionNames.map((s) => <option key={s} value={s} />)}</datalist>
            </section>
          </div>

          <aside className="grid" style={{ alignContent: 'start' }}>
            <section className="panel">
              <h2>Path settings</h2>
              <ActionForm action={updateCurriculum} submit="Save path" reset={false}>
                <input type="hidden" name="id" value={c.id} />
                <label className="field">Title<input className="input" name="title" required maxLength={160} defaultValue={c.title} /></label>
                <label className="field">Web address<input className="input" name="slug" required maxLength={60} defaultValue={c.slug} pattern="[a-z0-9][a-z0-9\-]{1,59}" /></label>
                <label className="field">Tagline<input className="input" name="tagline" maxLength={300} defaultValue={c.tagline ?? ''} /></label>
                <label className="field">Overview<span className="small muted" style={{ fontWeight: 400 }}>Blank line between paragraphs.</span><textarea className="input" name="overview" maxLength={8000} defaultValue={c.overview ?? ''} style={{ minHeight: 160 }} /></label>
                <label className="field">Disclaimer<textarea className="input" name="disclaimer" maxLength={4000} defaultValue={c.disclaimer ?? ''} /></label>
                <label className="field">Sort order<input className="input" type="number" name="sort_order" defaultValue={c.sort_order} min={-1000} max={1000} /></label>
                <label className="check"><input type="checkbox" name="published" defaultChecked={c.published} /> Published (clients can see it)</label>
                <label className="check"><input type="checkbox" name="self_enroll" defaultChecked={c.self_enroll} /> Clients can start it themselves</label>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>Copy</h2>
              <p className="small muted">Makes a draft copy you can turn into a new curriculum.</p>
              <ActionForm action={duplicateCurriculum} submit="Duplicate path" reset={false}>
                <input type="hidden" name="id" value={c.id} />
              </ActionForm>
            </section>

            <section className="panel">
              <h2>Delete</h2>
              <p className="small muted">Deletes this path, its steps, and every client&apos;s progress on it. This cannot be undone. To hide it instead, untick Published.</p>
              <ActionForm action={deleteCurriculum} submit="Delete path forever" confirm="Delete this path and all client progress on it? This cannot be undone.">
                <input type="hidden" name="id" value={c.id} />
                <label className="field">Type DELETE to confirm<input className="input" name="confirm" autoComplete="off" /></label>
              </ActionForm>
            </section>

            <section className="panel">
              <h2>Formats</h2>
              <dl className="facts small">
                <dt>Lesson</dt><dd>One idea per paragraph, blank line between.</dd>
                <dt>Flashcards</dt><dd>One per line: <code>front :: back</code></dd>
                <dt>Quiz</dt><dd><pre className="ed-pre">{'Q: The question\n- wrong answer\n* right answer\n- wrong answer\nWhy: shown after answering'}</pre>Blank line between questions.</dd>
              </dl>
            </section>
          </aside>
        </div>
      </div>
    </>
  )
}

function StepEditor({ step: s, n, last }: { step: CurriculumStep; n: number; last: number }) {
  const hid = <input type="hidden" name="step_id" value={s.id} />
  return (
    <details className="ed-step">
      <summary>
        <span className="col-n">{n + 1}</span>
        <span className="ed-step-title"><strong>{s.title}</strong><span className="small muted">{s.items.length} items · {s.cards.length} cards · {s.quiz.length} questions · {s.minutes} min</span></span>
      </summary>
      <div className="ed-step-body">
        <div className="arow-actions" style={{ marginBottom: 14 }}>
          {n > 0 && <ActionForm action={moveStep} submit="↑ Move up" className="inline">{hid}<input type="hidden" name="dir" value="up" /></ActionForm>}
          {n < last && <ActionForm action={moveStep} submit="↓ Move down" className="inline">{hid}<input type="hidden" name="dir" value="down" /></ActionForm>}
          <ActionForm action={deleteStep} submit="Delete step" className="inline" confirm={`Delete "${s.title}" and its checklist? Client progress on it is lost.`}>{hid}</ActionForm>
        </div>

        <h4 className="ed-h">Checklist</h4>
        <ul className="arows">
          {s.items.map((it, i) => <ItemRow key={it.id} item={it} first={i === 0} last={i === s.items.length - 1} />)}
          {!s.items.length && <li className="muted">No checklist items yet.</li>}
        </ul>
        <details className="add">
          <summary className="btn btn-ghost btn-sm">+ Add checklist item</summary>
          <ActionForm action={addItem} submit="Add item">
            {hid}
            <ItemFields />
          </ActionForm>
        </details>

        <h4 className="ed-h">Lesson, flashcards and quiz</h4>
        <ActionForm action={updateStep} submit="Save step" reset={false}>
          {hid}
          <div className="row3">
            <label className="field">Section<input className="input" name="section" list="sections" maxLength={120} defaultValue={s.section ?? ''} /></label>
            <label className="field" style={{ gridColumn: 'span 2' }}>Title<input className="input" name="title" required maxLength={200} defaultValue={s.title} /></label>
          </div>
          <div className="row3">
            <label className="field" style={{ gridColumn: 'span 2' }}>Summary<input className="input" name="summary" maxLength={1000} defaultValue={s.summary ?? ''} /></label>
            <label className="field">Minutes<input className="input" type="number" name="minutes" min={1} max={600} defaultValue={s.minutes} /></label>
          </div>
          <label className="field">Lesson<textarea className="input" name="lesson" defaultValue={lessonToText(s.lesson)} style={{ minHeight: 220 }} /></label>
          <label className="field">Watch out / legal note<textarea className="input" name="caution" maxLength={4000} defaultValue={s.caution ?? ''} /></label>
          <label className="field">Flashcards<textarea className="input mono" name="cards" defaultValue={cardsToText(s.cards)} style={{ minHeight: 140 }} /></label>
          <label className="field">Quiz<textarea className="input mono" name="quiz" defaultValue={quizToText(s.quiz)} style={{ minHeight: 220 }} /></label>
        </ActionForm>
      </div>
    </details>
  )
}

function ItemRow({ item: it, first, last }: { item: CurriculumItem; first: boolean; last: boolean }) {
  const hid = <input type="hidden" name="item_id" value={it.id} />
  return (
    <li className="ed-item">
      <div style={{ flex: 1, minWidth: 220 }}>
        <span className={`pill kind-${it.kind}`}>{ITEM_KINDS[it.kind].label}</span> <strong>{it.label}</strong>
        {it.detail && <div className="small muted">{it.detail}</div>}
      </div>
      <div className="arow-actions">
        {!first && <ActionForm action={moveItem} submit="↑" className="inline">{hid}<input type="hidden" name="dir" value="up" /></ActionForm>}
        {!last && <ActionForm action={moveItem} submit="↓" className="inline">{hid}<input type="hidden" name="dir" value="down" /></ActionForm>}
        <ActionForm action={deleteItem} submit="Remove" className="inline" confirm="Remove this checklist item?">{hid}</ActionForm>
      </div>
      <details className="add" style={{ flexBasis: '100%' }}>
        <summary className="link small">Edit</summary>
        <ActionForm action={updateItem} submit="Save item" reset={false}>
          {hid}
          <ItemFields item={it} />
        </ActionForm>
      </details>
    </li>
  )
}

function ItemFields({ item }: { item?: CurriculumItem }) {
  return (
    <>
      <div className="row3">
        <label className="field">Type<select className="input" name="kind" defaultValue={item?.kind ?? 'do'}>
          {Object.entries(ITEM_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}: {v.heading.toLowerCase()}</option>)}
        </select></label>
        <label className="field" style={{ gridColumn: 'span 2' }}>Item<input className="input" name="label" required maxLength={300} defaultValue={item?.label ?? ''} /></label>
      </div>
      <label className="field">Details for the client<textarea className="input" name="detail" maxLength={2000} defaultValue={item?.detail ?? ''} style={{ minHeight: 70 }} /></label>
      <label className="field">Link (optional)<input className="input" name="link_url" type="url" defaultValue={item?.link_url ?? ''} placeholder="https://…" /></label>
    </>
  )
}
