import Link from 'next/link'
import { getClientContext, getViewer } from '@/lib/auth'
import { isDemo } from '@/lib/config'
import { SAMPLE_CLIENT_ID } from '@/lib/preview'
import { createClient } from '@/lib/supabase/server'
import { PreviewSwitch } from './PreviewSwitch'

/** Shown across the client portal while an admin is in Client view. */
export async function PreviewBar() {
  if (isDemo) return null
  const viewer = await getViewer()
  if (viewer?.role !== 'admin') return null
  const { client, preview } = await getClientContext('/portal')
  if (!preview) return null
  const supabase = await createClient()
  const { data } = await supabase.from('clients').select('id, full_name, status').order('full_name').limit(500)
  const options = [{ id: SAMPLE_CLIENT_ID, label: 'Sample new client' }, ...(data ?? []).map((c) => ({ id: c.id as string, label: `${c.full_name}${c.status !== 'active' ? ` (${c.status})` : ''}` }))]
  return (
    <div className="preview-bar" role="status">
      <div className="wrap">
        <span className="preview-tag">👀 Client view</span>
        <PreviewSwitch options={options} current={client.id} />
        <span className="small preview-note">Read-only. Nothing you tap is saved.</span>
        <Link href="/admin" className="preview-exit">Back to admin</Link>
      </div>
    </div>
  )
}
