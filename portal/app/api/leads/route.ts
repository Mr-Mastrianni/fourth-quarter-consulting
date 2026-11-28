import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { isDemo, MARKETING_URL } from '@/lib/config'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Public lead form endpoint for the marketing site.
 * Accepts JSON (fetch) or a regular HTML form post. Only the marketing site's origins may call it from a browser.
 */
const ALLOWED = new Set([MARKETING_URL, 'https://www.fourthquarterconsulting.net', process.env.NEXT_PUBLIC_SITE_URL ?? ''].filter(Boolean))

const Schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email').max(200),
  phone: z.string().trim().max(40).regex(/^[0-9+().\-\s]*$/, 'Phone: digits only').optional().default(''),
  business: z.string().trim().max(160).optional().default(''),
  interest: z.string().trim().max(120).optional().default(''),
  message: z.string().trim().max(2000).optional().default(''),
  consent: z.union([z.boolean(), z.string()]).optional().transform((v) => v === true || v === 'on' || v === 'true' || v === 'yes'),
  ref: z.string().trim().max(16).optional().default(''),
  website: z.string().max(0).optional().default(''), // honeypot
})

// Best-effort throttle per server instance: 5 posts per IP per 10 minutes.
const hits = new Map<string, number[]>()
function throttled(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > 5
}

function cors(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  return ALLOWED.has(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : {}
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) })
}

export async function POST(req: NextRequest) {
  const headers = cors(req)
  const origin = req.headers.get('origin')
  if (origin && !ALLOWED.has(origin)) return NextResponse.json({ ok: false, error: 'Not allowed' }, { status: 403 })

  const isForm = !(req.headers.get('content-type') ?? '').includes('application/json')
  let raw: Record<string, unknown>
  try {
    raw = isForm ? Object.fromEntries((await req.formData()).entries()) : await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400, headers })
  }

  const thanks = () => (isForm
    ? NextResponse.redirect(`${MARKETING_URL}/?thanks=1#contact`, 303)
    : NextResponse.json({ ok: true }, { headers }))

  const p = Schema.safeParse(raw)
  if (!p.success) {
    const error = p.error.issues[0]?.message ?? 'Please check the form'
    return isForm ? NextResponse.redirect(`${MARKETING_URL}/?form_error=1#contact`, 303) : NextResponse.json({ ok: false, error }, { status: 422, headers })
  }
  const d = p.data
  if (d.website) return thanks() // bot: pretend it worked
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  if (throttled(ip)) return NextResponse.json({ ok: false, error: 'Too many tries. Please call 877-515-1356.' }, { status: 429, headers })
  if (isDemo) return thanks()

  const admin = createAdminClient()
  const note = [d.interest && `Interested in: ${d.interest}`, d.message].filter(Boolean).join('\n\n') || null
  let referredBy: string | null = null
  if (d.ref && /^[a-z0-9]{4,16}$/i.test(d.ref)) {
    const { data } = await admin.from('clients').select('id').eq('referral_code', d.ref.toLowerCase()).maybeSingle()
    referredBy = data?.id ?? null
  }
  const { data: existing } = await admin.from('leads').select('id, marketing_consent').eq('email', d.email).maybeSingle()
  if (existing) {
    await admin.from('leads').update({ marketing_consent: existing.marketing_consent || d.consent, next_follow_up: new Date().toISOString().slice(0, 10) }).eq('id', existing.id)
    await admin.from('lead_activities').insert({ lead_id: existing.id, kind: 'note', title: 'Sent the website form again', body: note, author_name: 'Website' })
    return thanks()
  }
  const { data: lead, error } = await admin.from('leads').insert({
    full_name: d.name,
    email: d.email,
    phone: d.phone || null,
    business_name: d.business || null,
    source: referredBy ? 'referral' : 'website',
    referred_by: referredBy,
    interests: d.interest ? [d.interest] : [],
    notes: note,
    marketing_consent: d.consent,
    next_follow_up: new Date().toISOString().slice(0, 10),
  }).select('id').single()
  if (error || !lead) return NextResponse.json({ ok: false, error: 'Could not save. Please call 877-515-1356.' }, { status: 500, headers })
  await admin.from('lead_activities').insert({ lead_id: lead.id, kind: 'note', title: 'Came in from the website form', body: note, author_name: 'Website' })
  return thanks()
}
