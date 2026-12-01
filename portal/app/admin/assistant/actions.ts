'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { runAgent, type AgentReply, type ChatMessage } from '@/lib/agent/run'
import { approvePending, undoChange, type AgentCtx, type ChangeCard } from '@/lib/agent/tools'
import { requireAdmin } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'

async function ctx(): Promise<AgentCtx> {
  const viewer = await requireAdmin()
  return { db: await createClient(), adminId: viewer.userId, author: viewer.name ?? viewer.email ?? 'Admin' }
}

function refreshAll() {
  // Changes can touch any admin or client page, so refresh them all.
  revalidatePath('/', 'layout')
}

const History = z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(20_000) })).min(1).max(60)

export async function askAssistant(history: ChatMessage[]): Promise<AgentReply> {
  if (isDemo) return { ok: true, reply: 'Demo mode: the assistant needs the real database and an OpenRouter key, so nothing was changed.', changes: [] }
  const c = await ctx()
  const p = History.safeParse(history)
  if (!p.success || p.data[p.data.length - 1].role !== 'user') return { ok: false, error: 'Type a message first.', changes: [] }
  const r = await runAgent(c, p.data)
  if (r.changes.some((x) => x.status === 'applied')) refreshAll()
  return r
}

type Result = { ok: boolean; message: string; change?: ChangeCard }
const Id = z.string().uuid()

export async function approveChange(id: string): Promise<Result> {
  if (isDemo) return { ok: false, message: 'Demo mode: nothing to change.' }
  const c = await ctx()
  if (!Id.safeParse(id).success) return { ok: false, message: 'Not found.' }
  const r = await approvePending(c, id)
  if (r.ok) refreshAll()
  return r
}

export async function cancelChange(id: string): Promise<Result> {
  if (isDemo) return { ok: false, message: 'Demo mode: nothing to change.' }
  const c = await ctx()
  if (!Id.safeParse(id).success) return { ok: false, message: 'Not found.' }
  const { data } = await c.db.from('agent_changes').update({ status: 'canceled' }).eq('id', id).eq('status', 'pending').select('id').maybeSingle()
  return data ? { ok: true, message: 'Canceled. Nothing was changed.' } : { ok: false, message: 'It was already handled.' }
}

export async function undoAssistantChange(id: string): Promise<Result> {
  if (isDemo) return { ok: false, message: 'Demo mode: nothing to change.' }
  const c = await ctx()
  if (!Id.safeParse(id).success) return { ok: false, message: 'Not found.' }
  const r = await undoChange(c, id)
  if (r.ok) refreshAll()
  return r
}
