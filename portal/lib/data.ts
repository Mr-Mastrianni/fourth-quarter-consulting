import 'server-only'
import { DOCS_BUCKET, isDemo } from './config'
import { DEMO_ACTIVITIES, DEMO_CLIENTS, DEMO_DOCUMENTS, DEMO_LEARNING, DEMO_TASKS } from './demo'
import { isSampleClient } from './preview'
import { createClient } from './supabase/server'
import type { Activity, Client, DocumentRow, LearningProgress, Task } from './types'

export const today = () => new Date().toISOString().slice(0, 10)
export const isOverdue = (t: Pick<Task, 'status' | 'due_date'>) =>
  t.status === 'open' && !!t.due_date && t.due_date < today()

export type PortalData = {
  tasks: Task[]
  activities: Activity[]
  documents: DocumentRow[]
  learning: LearningProgress[]
}

/** Everything the signed-in client may see. Row-level security limits each query to them. */
export async function getPortalData(client: Client): Promise<PortalData> {
  if (isDemo) {
    return {
      tasks: DEMO_TASKS.filter((t) => t.client_id === client.id),
      activities: DEMO_ACTIVITIES.filter((a) => a.client_id === client.id && a.visible_to_client).sort(byNewest),
      documents: DEMO_DOCUMENTS.filter((d) => d.client_id === client.id),
      learning: DEMO_LEARNING[client.id] ?? [],
    }
  }
  if (isSampleClient(client.id)) return { tasks: [], activities: [], documents: [], learning: [] }
  const supabase = await createClient()
  const [tasks, activities, documents, learning] = await Promise.all([
    supabase.from('tasks').select('*').eq('client_id', client.id).order('due_date', { ascending: true, nullsFirst: false }),
    supabase.from('activities').select('*').eq('client_id', client.id).eq('visible_to_client', true).order('created_at', { ascending: false }).limit(50),
    supabase.from('documents').select('*').eq('client_id', client.id).order('created_at', { ascending: false }),
    client.user_id ? supabase.from('learning_progress').select('*').eq('user_id', client.user_id) : Promise.resolve({ data: [] }),
  ])
  return {
    tasks: (tasks.data ?? []) as Task[],
    activities: (activities.data ?? []) as Activity[],
    documents: (documents.data ?? []) as DocumentRow[],
    learning: (learning.data ?? []) as LearningProgress[],
  }
}

/** Learning progress for one client (empty for clients who have not signed in, and for the sample client). */
export async function getLearning(client: Pick<Client, 'user_id'> | null): Promise<LearningProgress[]> {
  if (isDemo) return DEMO_LEARNING['demo-jordan'] ?? []
  if (!client?.user_id) return []
  const supabase = await createClient()
  const { data } = await supabase.from('learning_progress').select('*').eq('user_id', client.user_id)
  return (data ?? []) as LearningProgress[]
}

export type ClientSummary = Client & {
  openClientTasks: number
  overdue: number
  awaitingReview: number
  lastActivity: string | null
}

/** Admin board: every client with counts of what is open, overdue and waiting on review. */
export async function listClientSummaries(): Promise<ClientSummary[]> {
  let clients: Client[], tasks: Task[], acts: Pick<Activity, 'client_id' | 'created_at'>[]
  if (isDemo) {
    clients = DEMO_CLIENTS
    tasks = DEMO_TASKS
    acts = DEMO_ACTIVITIES
  } else {
    const supabase = await createClient()
    const [c, t, a] = await Promise.all([
      supabase.from('clients').select('*').order('updated_at', { ascending: false }),
      supabase.from('tasks').select('client_id, status, owner, due_date').neq('status', 'done'),
      supabase.from('activities').select('client_id, created_at').order('created_at', { ascending: false }).limit(2000),
    ])
    clients = (c.data ?? []) as Client[]
    tasks = (t.data ?? []) as Task[]
    acts = (a.data ?? []) as Activity[]
  }
  return clients.map((c) => {
    const mine = tasks.filter((t) => t.client_id === c.id)
    const last = acts.filter((x) => x.client_id === c.id).map((x) => x.created_at).sort().pop() ?? null
    return {
      ...c,
      openClientTasks: mine.filter((t) => t.owner === 'client' && t.status === 'open').length,
      overdue: mine.filter(isOverdue).length,
      awaitingReview: mine.filter((t) => t.status === 'submitted').length,
      lastActivity: last,
    }
  })
}

export type AdminClientDetail = {
  client: Client
  tasks: Task[]
  activities: Activity[]
  documents: (DocumentRow & { url: string | null })[]
  learning: LearningProgress[]
}

export async function getClientDetail(id: string): Promise<AdminClientDetail | null> {
  if (isDemo) {
    const client = DEMO_CLIENTS.find((c) => c.id === id)
    if (!client) return null
    return {
      client,
      tasks: DEMO_TASKS.filter((t) => t.client_id === id),
      activities: DEMO_ACTIVITIES.filter((a) => a.client_id === id).sort(byNewest),
      documents: DEMO_DOCUMENTS.filter((d) => d.client_id === id).map((d) => ({ ...d, url: null })),
      learning: DEMO_LEARNING[id] ?? [],
    }
  }
  const supabase = await createClient()
  const { data: client } = await supabase.from('clients').select('*').eq('id', id).maybeSingle()
  if (!client) return null
  const [tasks, activities, documents, learning] = await Promise.all([
    supabase.from('tasks').select('*').eq('client_id', id).order('created_at', { ascending: true }),
    supabase.from('activities').select('*').eq('client_id', id).order('created_at', { ascending: false }),
    supabase.from('documents').select('*').eq('client_id', id).order('created_at', { ascending: false }),
    client.user_id
      ? supabase.from('learning_progress').select('*').eq('user_id', client.user_id)
      : Promise.resolve({ data: [] }),
  ])
  const docs = (documents.data ?? []) as DocumentRow[]
  // Short-lived links: anyone holding one can open the file, so they expire in 5 minutes.
  const signed = docs.length
    ? (await supabase.storage.from(DOCS_BUCKET).createSignedUrls(docs.map((d) => d.path), 300)).data ?? []
    : []
  return {
    client: client as Client,
    tasks: (tasks.data ?? []) as Task[],
    activities: (activities.data ?? []) as Activity[],
    documents: docs.map((d) => ({ ...d, url: signed.find((s) => s.path === d.path)?.signedUrl ?? null })),
    learning: (learning.data ?? []) as LearningProgress[],
  }
}

function byNewest(a: { created_at: string }, b: { created_at: string }) {
  return b.created_at.localeCompare(a.created_at)
}
