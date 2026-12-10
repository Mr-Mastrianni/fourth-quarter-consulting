import 'server-only'
import { extractText, getDocumentProxy } from 'unpdf'
import { BUREAUS, type Bureau, type Category, type ParsedReport } from './types'

/**
 * Turns a credit report PDF into structured data.
 *
 * 1. The text is pulled out of the PDF here on the server.
 * 2. Every Social Security number (full or masked) is swapped for a token like [SSN-1]. Only the
 *    last 4 digits of each are kept, in memory, so rules can compare them with the client's SSN.
 * 3. The redacted text goes to the AI model through OpenRouter, with zero-data-retention routing,
 *    which returns JSON. The AI only reads the report; it never decides what gets disputed.
 */

export const DEFAULT_REPORT_MODEL = 'anthropic/claude-sonnet-5.5'
export const reportModel = () => process.env.OPENROUTER_REPORT_MODEL?.trim() || process.env.OPENROUTER_AGENT_MODEL?.trim() || DEFAULT_REPORT_MODEL

const MAX_CHARS = 400_000

export type SsnTokens = Record<string, { last4: string; full: boolean }>

export async function pdfText(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  const pdf = await getDocumentProxy(bytes)
  const { totalPages, text } = await extractText(pdf, { mergePages: true })
  return { text: (Array.isArray(text) ? text.join('\n') : text).replace(/[ \t]+/g, ' ').trim(), pages: totalPages }
}

/** Replaces SSNs with tokens. Masked forms (XXX-XX-1234, ***-**-1234) are tokenized too. */
export function redactSsns(text: string): { text: string; tokens: SsnTokens } {
  const tokens: SsnTokens = {}
  const byValue = new Map<string, string>()
  const token = (last4: string, full: boolean, key: string) => {
    let t = byValue.get(key)
    if (!t) {
      t = `[SSN-${byValue.size + 1}]`
      byValue.set(key, t)
      tokens[t] = { last4, full }
    }
    return t
  }
  // Any 9-digit run is treated as an SSN, even if it might be an account number: redacting too much is the safe side.
  let out = text.replace(/\b\d{3}[- ]?\d{2}[- ]?(\d{4})\b/g, (m, s: string) => token(s, true, m.replace(/\D/g, '')))
  out = out.replace(/\b[X*x•#]{3}[- ]?[X*x•#]{2}[- ]?(\d{4})\b/g, (_m, s) => token(s, false, `masked-${s}`))
  return { text: out, tokens }
}

const SCHEMA = `{
  "report_date": "YYYY-MM-DD or null",
  "source": "who produced the report, e.g. IdentityIQ, SmartCredit, Experian.com, AnnualCreditReport.com",
  "personal": {
    "<bureau>": {
      "names": ["every name or AKA exactly as printed"],
      "addresses": ["every address exactly as printed, one string each, including any date shown"],
      "dobs": ["date or year of birth as printed"],
      "ssns": ["SSN tokens exactly as they appear, e.g. [SSN-1]"],
      "employers": ["employers as printed"]
    }
  },
  "accounts": [{
    "creditor": "furnisher name as printed",
    "original_creditor": "for collections, or null",
    "account_number": "as printed (usually partly masked)",
    "account_type": "e.g. revolving, installment, mortgage, collection, auto",
    "is_collection": true,
    "bureaus": {
      "<bureau>": {
        "account_status": "open/closed/paid/charged off/transferred/etc as printed",
        "payment_status": "e.g. Current, 30 days late, Collection/Charge-off",
        "balance": 0, "high_credit": 0, "credit_limit": 0, "past_due": 0,
        "date_opened": "YYYY-MM-DD or YYYY-MM", "date_closed": "...", "last_reported": "...",
        "date_of_first_delinquency": "... or null if not shown",
        "late_months": { "YYYY-MM": "30|60|90|120|150|180|CO|C" },
        "remarks": "comments printed for this bureau"
      }
    }
  }],
  "inquiries": [{ "bureau": "<bureau>", "creditor": "...", "date": "YYYY-MM-DD" }],
  "public_records": [{ "bureau": "<bureau>", "type": "bankruptcy/judgment/lien", "date": "...", "status": "...", "detail": "..." }],
  "ai_findings": [{
    "bureau": "<bureau>",
    "category": "name|address|ssn|dob|employer|account|inquiry|public_record",
    "item_label": "short label, e.g. CAPITAL ONE ****1234",
    "reported_value": "what the report says",
    "explanation": "the specific factual reason this may be inaccurate or incomplete, citing what on the report shows it"
  }]
}`

const SYSTEM = `You read consumer credit reports and convert them to JSON for a credit dispute review team.

Rules:
- <bureau> is one of: equifax, experian, transunion. Only include bureaus that appear in the report.
- Copy values exactly as printed. Never guess, fill in, or "correct" anything. Use null for anything not shown.
- Amounts are plain numbers without $ or commas. Dates are YYYY-MM-DD, or YYYY-MM if the day is not shown.
- One entry in "accounts" per real account. When a 3-bureau report shows the same account in columns, merge it into one entry with one object per bureau.
- Social Security numbers have been replaced with tokens like [SSN-1]. Copy the tokens; never invent digits.
- "ai_findings" lists only issues the report itself shows: data that contradicts itself, impossible dates, a balance on an account shown as sold or transferred, late marks after an account was closed or paid, a derogatory account with no date of first delinquency, one account reported differently by different bureaus, duplicate accounts. Be specific and factual. Do not list items just because they are negative. Do not include accurate negative information. An empty list is fine.
- Return only the JSON object, no commentary.

Shape:
${SCHEMA}`

type ORResponse = { choices?: { message?: { content?: string | null }; finish_reason?: string }[]; error?: { message?: string } }

export type ExtractResult = { ok: true; report: ParsedReport; pages: number; tokens: SsnTokens } | { ok: false; error: string }

export async function extractReport(bytes: Uint8Array): Promise<ExtractResult> {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) return { ok: false, error: 'The AI is not switched on. Add OPENROUTER_API_KEY in Vercel, then redeploy.' }

  let raw: { text: string; pages: number }
  try {
    raw = await pdfText(bytes)
  } catch {
    return { ok: false, error: 'Could not read this PDF. If it is password-protected, remove the password and upload it again.' }
  }
  if (raw.text.length < 500) {
    return { ok: false, error: 'This PDF has almost no text (it is probably a scan or a photo). Download the report again as a PDF from the website, or use "Print → Save as PDF" in the browser, and upload that.' }
  }
  if (raw.text.length > MAX_CHARS) return { ok: false, error: `This report is very long (${raw.pages} pages). Upload one bureau's report at a time.` }

  const { text, tokens } = redactSsns(raw.text)

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL ?? 'https://portal.fourthquarterconsulting.net',
        'X-Title': 'Fourth Quarter Portal',
      },
      body: JSON.stringify({
        model: reportModel(),
        max_tokens: 32000,
        temperature: 0,
        response_format: { type: 'json_object' },
        // Only route to providers that do not store or train on prompts.
        provider: { data_collection: 'deny', zdr: true },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: `Credit report text (${raw.pages} pages):\n\n${text}` },
        ],
      }),
      signal: AbortSignal.timeout(280_000),
    })
    const data = (await res.json().catch(() => ({}))) as ORResponse
    if (res.status === 401) return { ok: false, error: 'The OpenRouter key was rejected. Check OPENROUTER_API_KEY in Vercel.' }
    if (res.status === 402) return { ok: false, error: 'Your OpenRouter account is out of credit. Add credit at openrouter.ai/credits.' }
    if (res.status === 404) return { ok: false, error: `No zero-data-retention provider is available for model "${reportModel()}". Set OPENROUTER_REPORT_MODEL to another model.` }
    if (!res.ok || data.error) return { ok: false, error: `The AI service had trouble (${res.status}). ${data.error?.message ?? 'Try again shortly.'}` }
    const choice = data.choices?.[0]
    if (choice?.finish_reason === 'length') return { ok: false, error: 'The report was too long to read in one pass. Upload one bureau at a time.' }
    const json = parseJson(choice?.message?.content ?? '')
    if (!json) return { ok: false, error: 'The AI returned something that was not valid JSON. Try Analyze again.' }
    return { ok: true, report: clean(json), pages: raw.pages, tokens }
  } catch {
    return { ok: false, error: 'The AI took too long or could not be reached. Try again.' }
  }
}

function parseJson(s: string): unknown {
  const t = s.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try { return JSON.parse(t) } catch { /* fall through */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)) } catch { /* fall through */ } }
  return null
}

const CATEGORIES: Category[] = ['name', 'address', 'ssn', 'dob', 'employer', 'account', 'inquiry', 'public_record']
const isBureau = (b: unknown): b is Bureau => BUREAUS.includes(b as Bureau)
const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : v == null ? null : String(v).slice(0, max))
const num = (v: unknown) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') { const n = Number(v.replace(/[$,\s]/g, '')); return v.trim() && Number.isFinite(n) ? n : null }
  return null
}
const strs = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x)).filter((x): x is string => !!x) : [])

/** Keeps only fields we expect, with the types we expect. The model's output is never trusted as-is. */
function clean(j: unknown): ParsedReport {
  const o = (j ?? {}) as Record<string, unknown>
  const personal: ParsedReport['personal'] = {}
  for (const [b, p] of Object.entries((o.personal ?? {}) as Record<string, Record<string, unknown>>)) {
    if (!isBureau(b) || !p) continue
    personal[b] = { names: strs(p.names), addresses: strs(p.addresses), dobs: strs(p.dobs), ssns: strs(p.ssns), employers: strs(p.employers) }
  }
  const accounts = (Array.isArray(o.accounts) ? o.accounts : []).slice(0, 300).map((a: Record<string, unknown>) => {
    const bureaus: ParsedReport['accounts'][number]['bureaus'] = {}
    for (const [b, x] of Object.entries((a.bureaus ?? {}) as Record<string, Record<string, unknown>>)) {
      if (!isBureau(b) || !x) continue
      const late: Record<string, string> = {}
      for (const [m, v] of Object.entries((x.late_months ?? {}) as Record<string, unknown>)) if (/^\d{4}-\d{2}$/.test(m)) late[m] = String(v).slice(0, 6)
      bureaus[b] = {
        account_status: str(x.account_status, 120), payment_status: str(x.payment_status, 120),
        balance: num(x.balance), high_credit: num(x.high_credit), credit_limit: num(x.credit_limit), past_due: num(x.past_due),
        date_opened: str(x.date_opened, 10), date_closed: str(x.date_closed, 10), last_reported: str(x.last_reported, 10),
        date_of_first_delinquency: str(x.date_of_first_delinquency, 10), late_months: late, remarks: str(x.remarks, 500),
      }
    }
    return {
      creditor: str(a.creditor, 120) ?? 'Unknown creditor', original_creditor: str(a.original_creditor, 120),
      account_number: str(a.account_number, 40), account_type: str(a.account_type, 60), is_collection: a.is_collection === true, bureaus,
    }
  }).filter((a) => Object.keys(a.bureaus).length)
  const inquiries = (Array.isArray(o.inquiries) ? o.inquiries : []).slice(0, 200)
    .filter((q: Record<string, unknown>) => isBureau(q?.bureau))
    .map((q: Record<string, unknown>) => ({ bureau: q.bureau as Bureau, creditor: str(q.creditor, 120) ?? 'Unknown', date: str(q.date, 10) }))
  const public_records = (Array.isArray(o.public_records) ? o.public_records : []).slice(0, 50)
    .filter((r: Record<string, unknown>) => isBureau(r?.bureau))
    .map((r: Record<string, unknown>) => ({ bureau: r.bureau as Bureau, type: str(r.type, 60) ?? 'record', date: str(r.date, 10), status: str(r.status, 120), detail: str(r.detail, 300) }))
  const ai_findings = (Array.isArray(o.ai_findings) ? o.ai_findings : []).slice(0, 60)
    .filter((f: Record<string, unknown>) => isBureau(f?.bureau) && CATEGORIES.includes(f?.category as Category) && typeof f?.explanation === 'string')
    .map((f: Record<string, unknown>) => ({ bureau: f.bureau as Bureau, category: f.category as Category, item_label: str(f.item_label, 200) ?? 'Item', reported_value: str(f.reported_value, 500), explanation: str(f.explanation, 1000) ?? '' }))
  return { report_date: str(o.report_date, 10), source: str(o.source, 80), personal, accounts, inquiries, public_records, ai_findings }
}
