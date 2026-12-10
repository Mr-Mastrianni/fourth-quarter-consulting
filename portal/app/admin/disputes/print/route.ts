import { NextResponse, type NextRequest } from 'next/server'
import { getViewer } from '@/lib/auth'
import { DOCS_BUCKET, isDemo } from '@/lib/config'
import { decryptSsn } from '@/lib/disputes/crypto'
import { SSN_PLACEHOLDER } from '@/lib/disputes/letters'
import { buildPrintPdf, type Enclosure, type PrintLetter } from '@/lib/disputes/pdf'
import { BUREAUS, IDENTITY_COLUMNS, type DisputeLetter, type Identity } from '@/lib/disputes/types'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 120

const MIME: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp' }

/**
 * GET /admin/disputes/print?ids=<letter id>,<letter id>
 * One PDF with every approved letter followed by its enclosures. Built on demand, never stored.
 */
export async function GET(req: NextRequest) {
  const viewer = await getViewer()
  if (!viewer || viewer.role !== 'admin') return new NextResponse('Not allowed', { status: 403 })
  if (isDemo) return new NextResponse('Demo mode: nothing to print.', { status: 400 })
  const ids = (req.nextUrl.searchParams.get('ids') ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 100)
  if (!ids.length) return new NextResponse('No letters picked.', { status: 400 })

  const supabase = await createClient()
  const { data } = await supabase.from('dispute_letters').select('*').in('id', ids).in('status', ['approved', 'printed', 'mailed'])
  const letters = ((data ?? []) as DisputeLetter[]).sort((a, b) => a.client_id.localeCompare(b.client_id) || BUREAUS.indexOf(a.bureau) - BUREAUS.indexOf(b.bureau))
  if (!letters.length) return new NextResponse('Those letters are not approved yet.', { status: 400 })

  const ssnByClient = new Map<string, string | null>()
  const nameByClient = new Map<string, string>()
  const fileCache = new Map<string, Enclosure | null>()
  const out: PrintLetter[] = []

  for (const l of letters) {
    if (!ssnByClient.has(l.client_id)) {
      const { data: c } = await supabase.rpc('admin_ssn_ciphertext', { p_client: l.client_id })
      ssnByClient.set(l.client_id, decryptSsn(c as string | null))
      const { data: idn } = await supabase.from('client_identity').select(IDENTITY_COLUMNS).eq('client_id', l.client_id).maybeSingle()
      const i = idn as Identity | null
      nameByClient.set(l.client_id, i?.legal_name ?? 'client')
      if (!ssnByClient.get(l.client_id) && i?.ssn_last4) ssnByClient.set(l.client_id, `XXX-XX-${i.ssn_last4}`)
    }
    const ssn = ssnByClient.get(l.client_id) ?? '___-__-____'
    const enclosures: Enclosure[] = []
    if (l.enclosure_ids.length) {
      const { data: docs } = await supabase.from('documents').select('id, name, path').in('id', l.enclosure_ids)
      for (const d of docs ?? []) {
        if (!fileCache.has(d.id)) {
          const f = await supabase.storage.from(DOCS_BUCKET).download(d.path)
          const ext = d.path.split('.').pop()?.toLowerCase() ?? ''
          fileCache.set(d.id, f.data ? { name: d.name, mime: f.data.type || MIME[ext] || 'application/octet-stream', bytes: new Uint8Array(await f.data.arrayBuffer()) } : null)
        }
        const e = fileCache.get(d.id)
        if (e) enclosures.push(e)
      }
    }
    out.push({ body: l.body.split(SSN_PLACEHOLDER).join(ssn), enclosures })
  }

  const pdf = await buildPrintPdf(out)
  await supabase.from('dispute_letters').update({ status: 'printed', printed_at: new Date().toISOString() }).in('id', letters.filter((l) => l.status === 'approved').map((l) => l.id))

  const single = new Set(letters.map((l) => l.client_id)).size === 1 ? nameByClient.get(letters[0].client_id)!.replace(/[^\w]+/g, '-') : 'batch'
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="dispute-letters-${single}-${new Date().toISOString().slice(0, 10)}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
