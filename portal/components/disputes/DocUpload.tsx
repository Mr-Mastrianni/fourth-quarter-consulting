'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { DOCS_BUCKET, isDemo } from '@/lib/config'
import type { DocType } from '@/lib/disputes/types'
import { createClient } from '@/lib/supabase/browser'

const MAX_BYTES = 15 * 1024 * 1024
const PHOTO = 'application/pdf,image/jpeg,image/png,image/heic,image/webp'

/** Uploads a typed document (ID, SSN card, proof of address, credit report) into the client's private folder. */
export function DocUpload({ clientId, docType, label, readOnly = false, pdfOnly = false }: { clientId: string; docType: DocType; label: string; readOnly?: boolean; pdfOnly?: boolean }) {
  const router = useRouter()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const accept = pdfOnly ? 'application/pdf' : PHOTO

  async function upload(files: FileList | null) {
    const f = files?.[0]
    if (!f) return
    setMsg(null)
    if (readOnly) { setMsg({ ok: false, text: 'Client view is read-only. Nothing was uploaded.' }); return }
    if (f.size > MAX_BYTES) { setMsg({ ok: false, text: 'That file is over 15 MB.' }); return }
    if (!accept.split(',').includes(f.type)) { setMsg({ ok: false, text: pdfOnly ? 'Please upload the report as a PDF.' : 'Please upload a PDF or a photo (JPG or PNG).' }); return }
    setBusy(true)
    try {
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 600))
      } else {
        const supabase = createClient()
        const { data: user } = await supabase.auth.getUser()
        const clean = f.name.replace(/[^\w.\-]+/g, '_').slice(-80)
        const path = `${clientId}/${crypto.randomUUID()}-${clean}`
        const up = await supabase.storage.from(DOCS_BUCKET).upload(path, f, { contentType: f.type, upsert: false })
        if (up.error) throw new Error('Upload failed. Please try again.')
        const row = await supabase.from('documents').insert({ client_id: clientId, name: f.name.slice(0, 200), path, size_bytes: f.size, uploaded_by: user.user?.id, doc_type: docType })
        if (row.error) throw new Error('The file uploaded, but we could not record it. Please tell your consultant.')
      }
      setMsg({ ok: true, text: 'Uploaded.' })
      router.refresh()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' })
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  const id = `up-${docType}`
  return (
    <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <input ref={ref} id={id} type="file" accept={accept} className="sr" onChange={(e) => upload(e.target.files)} disabled={busy} />
      <label htmlFor={id} className="btn btn-book btn-sm" aria-disabled={busy}>{busy ? 'Uploading…' : label}</label>
      {msg && <span className={msg.ok ? 'ok-msg' : 'error'} role="status">{msg.text}</span>}
    </span>
  )
}
