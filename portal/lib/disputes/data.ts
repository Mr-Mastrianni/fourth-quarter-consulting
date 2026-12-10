import 'server-only'
import { DOCS_BUCKET, isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'
import type { Client, DocumentRow } from '@/lib/types'
import { IDENTITY_COLUMNS, type CreditReport, type DisputeItem, type DisputeLetter, type DocType, type Identity } from './types'

export type DisputeDoc = DocumentRow & { doc_type: DocType; verified_at: string | null; url?: string | null }

/** True when the disputes tables exist (0005_disputes.sql has been run). */
async function ready(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { error } = await supabase.from('dispute_items').select('id', { head: true, count: 'exact' }).limit(1)
  return !error
}

export type Workspace = {
  ready: boolean
  identity: Identity | null
  hasSsn: boolean
  docs: DisputeDoc[]
  reports: CreditReport[]
  items: DisputeItem[]
  letters: DisputeLetter[]
}

const EMPTY: Workspace = { ready: false, identity: null, hasSsn: false, docs: [], reports: [], items: [], letters: [] }

/** Everything an admin needs to run disputes for one client. */
export async function getWorkspace(clientId: string): Promise<Workspace> {
  if (isDemo) return { ...EMPTY, ready: true }
  const supabase = await createClient()
  if (!(await ready(supabase))) return EMPTY
  const [identity, cipher, docs, reports, items, letters] = await Promise.all([
    supabase.from('client_identity').select(IDENTITY_COLUMNS).eq('client_id', clientId).maybeSingle(),
    supabase.rpc('admin_ssn_ciphertext', { p_client: clientId }),
    supabase.from('documents').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
    supabase.from('credit_reports').select('id, client_id, document_id, source, report_date, status, error, created_at, parsed_at').eq('client_id', clientId).order('created_at', { ascending: false }),
    supabase.from('dispute_items').select('*').eq('client_id', clientId).order('bureau').order('category').order('created_at'),
    supabase.from('dispute_letters').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
  ])
  const d = (docs.data ?? []) as DisputeDoc[]
  const signed = d.length ? (await supabase.storage.from(DOCS_BUCKET).createSignedUrls(d.map((x) => x.path), 300)).data ?? [] : []
  return {
    ready: true,
    identity: (identity.data as Identity | null) ?? null,
    hasSsn: !!cipher.data,
    docs: d.map((x) => ({ ...x, url: signed.find((s) => s.path === x.path)?.signedUrl ?? null })),
    reports: ((reports.data ?? []) as CreditReport[]).map((r) => ({ ...r, parsed: null })),
    items: (items.data ?? []) as DisputeItem[],
    letters: (letters.data ?? []) as DisputeLetter[],
  }
}

export type ClientDisputes = { ready: boolean; identity: Identity | null; docs: DisputeDoc[]; items: DisputeItem[]; history: { title: string; created_at: string }[] }

/** What the client sees on /portal/disputes. Row-level security limits every query to them. */
export async function getClientDisputes(client: Client): Promise<ClientDisputes> {
  if (isDemo) return { ready: true, identity: null, docs: [], items: [], history: [] }
  const supabase = await createClient()
  if (!(await ready(supabase))) return { ready: false, identity: null, docs: [], items: [], history: [] }
  const [identity, docs, items, acts] = await Promise.all([
    supabase.from('client_identity').select(IDENTITY_COLUMNS).eq('client_id', client.id).maybeSingle(),
    supabase.from('documents').select('*').eq('client_id', client.id).order('created_at', { ascending: false }),
    supabase.from('dispute_items').select('*').eq('client_id', client.id).eq('admin_status', 'approved').order('bureau').order('created_at'),
    supabase.from('activities').select('title, created_at').eq('client_id', client.id).eq('kind', 'dispute').eq('visible_to_client', true).order('created_at', { ascending: false }).limit(20),
  ])
  return {
    ready: true,
    identity: (identity.data as Identity | null) ?? null,
    docs: (docs.data ?? []) as DisputeDoc[],
    items: (items.data ?? []) as DisputeItem[],
    history: (acts.data ?? []) as { title: string; created_at: string }[],
  }
}

export type QueueRow = { client_id: string; full_name: string; toReview: number; waitingOnClient: number; readyForLetters: number; drafts: number; toPrint: number; mailed: number; overdue: number; nextDue: string | null }

/** The admin dispute board: what needs doing, across every client. */
export async function getQueue(): Promise<{ ready: boolean; rows: QueueRow[]; toPrint: (DisputeLetter & { full_name: string })[]; overdue: (DisputeLetter & { full_name: string })[] }> {
  if (isDemo) return { ready: true, rows: [], toPrint: [], overdue: [] }
  const supabase = await createClient()
  if (!(await ready(supabase))) return { ready: false, rows: [], toPrint: [], overdue: [] }
  const [items, letters, clients] = await Promise.all([
    supabase.from('dispute_items').select('client_id, admin_status, client_status, letter_id').is('outcome', null).limit(10000),
    supabase.from('dispute_letters').select('*').in('status', ['draft', 'approved', 'printed', 'mailed']).order('created_at'),
    supabase.from('clients').select('id, full_name'),
  ])
  const name = new Map(((clients.data ?? []) as { id: string; full_name: string }[]).map((c) => [c.id, c.full_name]))
  const its = (items.data ?? []) as Pick<DisputeItem, 'client_id' | 'admin_status' | 'client_status' | 'letter_id'>[]
  const ls = (letters.data ?? []) as DisputeLetter[]
  const today = new Date().toISOString().slice(0, 10)
  const ids = [...new Set([...its.map((i) => i.client_id), ...ls.map((l) => l.client_id)])]
  const rows = ids.map((id) => {
    const mi = its.filter((i) => i.client_id === id), ml = ls.filter((l) => l.client_id === id)
    const mailed = ml.filter((l) => l.status === 'mailed')
    return {
      client_id: id,
      full_name: name.get(id) ?? 'Unknown client',
      toReview: mi.filter((i) => i.admin_status === 'pending').length,
      waitingOnClient: mi.filter((i) => i.admin_status === 'approved' && i.client_status === 'pending').length,
      readyForLetters: mi.filter((i) => i.admin_status === 'approved' && i.client_status === 'confirmed' && !i.letter_id).length,
      drafts: ml.filter((l) => l.status === 'draft').length,
      toPrint: ml.filter((l) => l.status === 'approved' || l.status === 'printed').length,
      mailed: mailed.length,
      overdue: mailed.filter((l) => l.response_due && l.response_due < today).length,
      nextDue: mailed.map((l) => l.response_due).filter(Boolean).sort()[0] ?? null,
    }
  }).sort((a, b) => b.overdue - a.overdue || b.toPrint - a.toPrint || b.readyForLetters - a.readyForLetters || b.toReview - a.toReview)
  const withName = (l: DisputeLetter) => ({ ...l, full_name: name.get(l.client_id) ?? 'Unknown client' })
  return {
    ready: true,
    rows,
    toPrint: ls.filter((l) => l.status === 'approved' || l.status === 'printed').map(withName),
    overdue: ls.filter((l) => l.status === 'mailed' && l.response_due && l.response_due < today).map(withName),
  }
}
