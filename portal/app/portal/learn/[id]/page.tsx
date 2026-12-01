import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LiquidText } from '@/components/LiquidText'
import { requireClient } from '@/lib/auth'
import { getLearning } from '@/lib/data'
import { MODULES, moduleById } from '@/lib/learning'
import { Study } from './Study'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: moduleById((await params).id)?.title ?? 'Lesson' }
}

export default async function ModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const mod = moduleById(id)
  if (!mod) notFound()
  const { client } = await requireClient()
  const progress = (await getLearning(client)).find((p) => p.module_id === mod.id) ?? null
  const nextMod = MODULES[MODULES.findIndex((m) => m.id === mod.id) + 1]
  return (
    <>
      <section className="hero dark" style={{ paddingBottom: 28 }}>
        <div className="wrap">
          <Link href="/portal/learn" className="small" style={{ color: '#b8c8e2' }}>← All lessons</Link>
          <h1 className="big h1" style={{ marginTop: 10 }}><LiquidText text={mod.title} fill={mod.fill} /></h1>
          <p className="lead">{mod.blurb} About {mod.minutes} minutes.</p>
        </div>
      </section>
      <div className="wrap page">
        <Study mod={mod} initial={progress} nextId={nextMod?.id ?? null} nextTitle={nextMod?.title ?? null} />
      </div>
    </>
  )
}
