import type { Metadata } from 'next'
import Link from 'next/link'
import { agentModel, agentReady } from '@/lib/agent/run'
import { websiteReady } from '@/lib/agent/website'
import { isDemo } from '@/lib/config'
import { createClient } from '@/lib/supabase/server'
import { Chat } from './Chat'
import { RecentChanges, type Recent } from './RecentChanges'

export const metadata: Metadata = { title: 'Assistant' }
// A request can take several model calls and tool runs.
export const maxDuration = 300

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  let recent: Recent[] = []
  let logReady = isDemo
  if (!isDemo) {
    const db = await createClient()
    const { data, error } = await db.from('agent_changes').select('id, created_at, admin_name, tool, summary, status, before').order('created_at', { ascending: false }).limit(25)
    logReady = !error
    recent = (data ?? []).map((r) => ({ id: r.id, created_at: r.created_at, admin_name: r.admin_name, summary: r.summary, status: r.status, undoable: r.status === 'applied' && (r.before as { kind?: string } | null)?.kind !== 'none' }))
  }
  const ready = agentReady() || isDemo

  return (
    <div className="wrap page assistant-page">
      <div className="assistant-head">
        <h1 className="big h2" style={{ margin: 0 }}>🤖 Assistant</h1>
        <span className="small muted">Edits paths, client plans, settings{websiteReady() ? ' and the website' : ''}. Model: {agentModel()}</span>
      </div>
      {(!agentReady() || !logReady || !websiteReady()) && !isDemo && (
        <div className="note-card" style={{ marginBottom: 14 }}>
          <strong>Finish setup</strong>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {!agentReady() && <li>Add <code>OPENROUTER_API_KEY</code> in Vercel, then redeploy.</li>}
            {!logReady && <li>Run <code>supabase/migrations/0004_assistant.sql</code> in the Supabase SQL Editor (it powers Undo and Approve).</li>}
            {!websiteReady() && <li>To let it edit the public website, add <code>GITHUB_TOKEN</code> in Vercel. See <Link href="/admin/settings">Settings</Link>.</li>}
          </ul>
        </div>
      )}
      <Chat ready={ready} initial={q} />
      <RecentChanges items={recent} />
    </div>
  )
}
