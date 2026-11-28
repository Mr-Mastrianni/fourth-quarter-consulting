import 'server-only'
import { isDemo } from './config'
import { createClient } from './supabase/server'

export const LEAD_STATUSES = [
  { id: 'new', name: 'New', hint: 'Just came in' },
  { id: 'contacted', name: 'Contacted', hint: 'We reached out' },
  { id: 'booked', name: 'Call booked', hint: 'Strategy call set' },
  { id: 'proposal', name: 'Proposal', hint: 'Plan and price sent' },
  { id: 'won', name: 'Won', hint: 'Became a client' },
  { id: 'lost', name: 'Lost', hint: 'Not right now' },
] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]['id']
export const LEAD_STATUS_IDS = LEAD_STATUSES.map((s) => s.id) as [LeadStatus, ...LeadStatus[]]
export const leadStatusName = (s: string) => LEAD_STATUSES.find((x) => x.id === s)?.name ?? s

export const LEAD_SOURCES = {
  website: 'Website form',
  referral: 'Client referral',
  import: 'Imported list',
  manual: 'Added by hand',
  social: 'Social media',
  event: 'Event or workshop',
  calendly: 'Calendly booking',
  other: 'Other',
} as const
export type LeadSource = keyof typeof LEAD_SOURCES
export const LEAD_SOURCE_IDS = Object.keys(LEAD_SOURCES) as [LeadSource, ...LeadSource[]]

export const LEAD_ACTIVITY_KINDS = {
  note: { label: 'Note', icon: '📝' },
  call: { label: 'Call', icon: '📞' },
  email: { label: 'Email', icon: '✉️' },
  text: { label: 'Text', icon: '💬' },
  meeting: { label: 'Meeting', icon: '🤝' },
  status: { label: 'Status change', icon: '➡️' },
  campaign: { label: 'Campaign', icon: '📣' },
} as const
export type LeadActivityKind = keyof typeof LEAD_ACTIVITY_KINDS

export type Lead = {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  business_name: string | null
  source: LeadSource
  referred_by: string | null
  status: LeadStatus
  interests: string[]
  value_estimate: number | null
  next_follow_up: string | null
  notes: string | null
  tags: string[]
  marketing_consent: boolean
  lost_reason: string | null
  client_id: string | null
  last_contacted_at: string | null
  created_at: string
  updated_at: string
}

export type LeadActivity = {
  id: string
  lead_id: string
  kind: LeadActivityKind
  title: string
  body: string | null
  author_name: string | null
  created_at: string
}

export type Campaign = {
  id: string
  name: string
  subject: string
  body: string
  audience: Audience
  status: 'draft' | 'sending' | 'sent'
  sent_count: number
  failed_count: number
  created_at: string
  sent_at: string | null
}

export type Audience = {
  group: 'leads' | 'clients'
  statuses?: string[]
  stages?: number[]
  tag?: string
}

export type Settings = { business_name: string; mailing_address: string | null; reply_to: string | null }

export const DEFAULT_SETTINGS: Settings = {
  business_name: 'Fourth Quarter Consulting LLC',
  mailing_address: '3400 Cottage Way Ste G2 #36061, Sacramento, CA 95825',
  reply_to: 'info@fourthquarterconsulting.net',
}

/** True when a query failed because the command-center tables have not been created yet. */
export const missingTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === '42703' || /does not exist|schema cache/i.test(e.message ?? ''))

// ---------- Demo data ----------
const day = 86_400_000
const ago = (d: number) => new Date(Date.now() - d * day).toISOString()
const dateIn = (d: number) => new Date(Date.now() + d * day).toISOString().slice(0, 10)
const lead = (l: Partial<Lead> & Pick<Lead, 'id' | 'full_name' | 'status' | 'source'>): Lead => ({
  email: `${l.full_name.split(' ')[0].toLowerCase()}@example.com`, phone: null, business_name: null, referred_by: null,
  interests: [], value_estimate: null, next_follow_up: null, notes: null, tags: [], marketing_consent: true,
  lost_reason: null, client_id: null, last_contacted_at: null, created_at: ago(3), updated_at: ago(1), ...l,
})

export const DEMO_LEADS: Lead[] = [
  lead({ id: 'lead-1', full_name: 'Tasha Greene', status: 'new', source: 'website', business_name: 'Greene Cleaning', interests: ['personal_credit'], created_at: ago(0.2), notes: 'Wants to fix credit before buying a work van.' }),
  lead({ id: 'lead-2', full_name: 'Marcus Webb', status: 'new', source: 'referral', referred_by: 'demo-jordan', interests: ['business_credit', 'funding'], created_at: ago(1), next_follow_up: dateIn(0) }),
  lead({ id: 'lead-3', full_name: 'Lena Ortiz', status: 'contacted', source: 'social', tags: ['instagram'], last_contacted_at: ago(4), next_follow_up: dateIn(-1), value_estimate: 1500 }),
  lead({ id: 'lead-4', full_name: 'Devon Price', status: 'contacted', source: 'event', tags: ['chamber-mixer'], last_contacted_at: ago(2), next_follow_up: dateIn(2) }),
  lead({ id: 'lead-5', full_name: 'Keisha Moore', status: 'booked', source: 'calendly', business_name: 'Moore Trucking LLC', interests: ['funding'], value_estimate: 3000, next_follow_up: dateIn(1) }),
  lead({ id: 'lead-6', full_name: 'Ray Chen', status: 'proposal', source: 'website', business_name: 'Chen Auto Glass', value_estimate: 2500, last_contacted_at: ago(6), next_follow_up: dateIn(-2) }),
  lead({ id: 'lead-7', full_name: 'Jordan Ellis', status: 'won', source: 'website', client_id: 'demo-jordan', value_estimate: 2000, created_at: ago(50) }),
  lead({ id: 'lead-8', full_name: 'Sam Patel', status: 'lost', source: 'import', lost_reason: 'Went with a cheaper option', marketing_consent: false, created_at: ago(30) }),
]

export const DEMO_LEAD_ACTIVITIES: LeadActivity[] = [
  { id: 'la-1', lead_id: 'lead-3', kind: 'call', title: 'Intro call, left voicemail', body: null, author_name: 'Tone', created_at: ago(4) },
  { id: 'la-2', lead_id: 'lead-6', kind: 'email', title: 'Sent proposal: credit + business setup', body: 'Quoted the 6-month package.', author_name: 'Tone', created_at: ago(6) },
  { id: 'la-3', lead_id: 'lead-1', kind: 'note', title: 'Came in from the website form', body: null, author_name: 'Portal', created_at: ago(0.2) },
]

export const DEMO_CAMPAIGNS: Campaign[] = [
  { id: 'camp-1', name: 'November credit tips', subject: '3 credit moves to make before the new year', body: 'Hi {first_name},\n\nHere are three quick wins...', audience: { group: 'leads', statuses: ['new', 'contacted'] }, status: 'sent', sent_count: 42, failed_count: 0, created_at: ago(10), sent_at: ago(10) },
]

// ---------- Queries ----------
export type LeadsResult = { ready: boolean; leads: Lead[] }

export async function listLeads(): Promise<LeadsResult> {
  if (isDemo) return { ready: true, leads: DEMO_LEADS }
  const supabase = await createClient()
  const { data, error } = await supabase.from('leads').select('*').order('created_at', { ascending: false }).limit(2000)
  if (missingTable(error)) return { ready: false, leads: [] }
  return { ready: true, leads: (data ?? []) as Lead[] }
}

export async function getLead(id: string): Promise<{ lead: Lead; activities: LeadActivity[]; referrer: string | null } | null> {
  if (isDemo) {
    const l = DEMO_LEADS.find((x) => x.id === id)
    if (!l) return null
    return { lead: l, activities: DEMO_LEAD_ACTIVITIES.filter((a) => a.lead_id === id), referrer: l.referred_by ? 'Jordan Ellis' : null }
  }
  const supabase = await createClient()
  const { data } = await supabase.from('leads').select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const l = data as Lead
  const [{ data: acts }, ref] = await Promise.all([
    supabase.from('lead_activities').select('*').eq('lead_id', id).order('created_at', { ascending: false }),
    l.referred_by ? supabase.from('clients').select('full_name').eq('id', l.referred_by).maybeSingle() : Promise.resolve({ data: null }),
  ])
  return { lead: l, activities: (acts ?? []) as LeadActivity[], referrer: (ref.data as { full_name: string } | null)?.full_name ?? null }
}

export async function listCampaigns(): Promise<{ ready: boolean; campaigns: Campaign[] }> {
  if (isDemo) return { ready: true, campaigns: DEMO_CAMPAIGNS }
  const supabase = await createClient()
  const { data, error } = await supabase.from('campaigns').select('*').order('created_at', { ascending: false }).limit(100)
  if (missingTable(error)) return { ready: false, campaigns: [] }
  return { ready: true, campaigns: (data ?? []) as Campaign[] }
}

export async function getSettings(): Promise<Settings> {
  if (isDemo) return DEFAULT_SETTINGS
  const supabase = await createClient()
  const { data } = await supabase.from('app_settings').select('business_name, mailing_address, reply_to').eq('id', 1).maybeSingle()
  if (!data) return DEFAULT_SETTINGS
  return {
    business_name: data.business_name || DEFAULT_SETTINGS.business_name,
    mailing_address: data.mailing_address || DEFAULT_SETTINGS.mailing_address,
    reply_to: data.reply_to || DEFAULT_SETTINGS.reply_to,
  }
}

/** Client referral codes, keyed by client id. Empty until the 0002 setup has run. */
export async function referralCodes(): Promise<Record<string, string>> {
  if (isDemo) return { 'demo-jordan': 'jordan24', 'demo-maria': 'maria88', 'demo-andre': 'andre07' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('clients').select('id, referral_code')
  if (error) return {}
  return Object.fromEntries((data ?? []).filter((r) => r.referral_code).map((r) => [r.id, r.referral_code as string]))
}
