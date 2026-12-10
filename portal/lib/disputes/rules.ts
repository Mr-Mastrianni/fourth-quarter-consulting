import { BUREAU_INFO, BUREAUS, type Bureau, type BureauAccount, type Finding, type Identity, type ParsedAccount, type ParsedReport } from './types'
import type { SsnTokens } from './extract'
import { reasonOf } from './reasons'

/**
 * Fixed rules that find possible errors in a parsed report. They only point at candidates:
 * an admin approves each one, and the client confirms it is really wrong, before any letter.
 */
export function findIssues(report: ParsedReport, id: Identity | null, ssnTokens: SsnTokens = {}): Finding[] {
  const out: Finding[] = []
  const asOf = parseDate(report.report_date) ?? new Date()
  const add = (f: Omit<Finding, 'fingerprint' | 'client_question' | 'category' | 'correct_value'> & { correct_value?: string | null; key?: string }) => {
    const r = reasonOf(f.reason)
    const { key, ...rest } = f
    out.push({ ...rest, correct_value: f.correct_value ?? null, category: r.category, client_question: r.ask, fingerprint: fp(f.bureau, f.reason, key ?? `${f.item_label}|${f.reported_value ?? ''}`) })
  }

  // ---------- Personal information ----------
  if (id) {
    const legal = normName(id.legal_name)
    const knownNames = [legal, ...id.other_names.map(normName)].filter(Boolean)
    const current = [id.address_line1, id.address_line2, id.city, id.state, id.zip].filter(Boolean).join(' ')
    const knownPrev = id.previous_addresses
    const dob = parseDate(id.dob)

    for (const b of BUREAUS) {
      const p = report.personal[b]
      if (!p) continue
      for (const n of uniq(p.names)) {
        const nn = normName(n)
        if (!nn || knownNames.some((k) => sameName(k, nn))) continue
        const misspelled = knownNames.some((k) => closeName(k, nn))
        add({
          bureau: b, reason: misspelled ? 'name_misspelled' : 'name_unknown', item_label: `Name: ${n}`, reported_value: n, correct_value: id.legal_name,
          explanation: misspelled ? `Looks like a misspelling of "${id.legal_name}".` : `Does not match the client's legal name or any name they listed.`, source: 'rule', key: nn,
        })
      }
      for (const a of uniq(p.addresses)) {
        if (current && sameAddress(a, current)) continue
        const prev = knownPrev.some((k) => sameAddress(a, k))
        add({
          bureau: b, reason: prev ? 'address_outdated' : 'address_unknown', item_label: `Address: ${a}`, reported_value: a, correct_value: current || null,
          explanation: prev ? 'A former address the client listed. Only dispute it if the report shows it as current.' : 'Not the current address and not on the client’s list of past addresses.',
          source: 'rule', key: addrKey(a),
        })
      }
      if (dob) {
        for (const d of uniq(p.dobs)) {
          const rd = d.trim()
          const yearOnly = /^\d{4}$/.test(rd)
          const pd = yearOnly ? null : parseDate(rd)
          const wrong = yearOnly ? Number(rd) !== dob.getUTCFullYear() : pd ? !sameDay(pd, dob) : false
          if (wrong) add({ bureau: b, reason: 'dob_wrong', item_label: `Date of birth: ${rd}`, reported_value: rd, correct_value: id.dob, explanation: 'Does not match the date of birth the client gave.', source: 'rule' })
        }
      }
      if (id.ssn_last4) {
        for (const t of uniq(p.ssns)) {
          const tok = ssnTokens[t]
          if (tok && tok.last4 !== id.ssn_last4) {
            add({ bureau: b, reason: 'ssn_variation', item_label: `SSN ending in ${tok.last4}`, reported_value: `ending in ${tok.last4}`, correct_value: `ending in ${id.ssn_last4}`, explanation: 'The client’s SSN ends in different digits.', source: 'rule', key: tok.last4 })
          }
        }
      }
    }
  }

  // ---------- Accounts ----------
  for (const acct of report.accounts) {
    const label = acctLabel(acct)
    const present = BUREAUS.filter((b) => acct.bureaus[b])

    // Cross-bureau differences in facts that should be identical everywhere.
    if (present.length >= 2) {
      const fields: { k: keyof BureauAccount; name: string; norm: (v: BureauAccount) => string | null }[] = [
        { k: 'date_opened', name: 'Date opened', norm: (v) => month(v.date_opened) },
        { k: 'date_of_first_delinquency', name: 'Date of first delinquency', norm: (v) => month(v.date_of_first_delinquency) },
        { k: 'credit_limit', name: 'Credit limit', norm: (v) => (v.credit_limit ? String(Math.round(v.credit_limit)) : null) },
        { k: 'high_credit', name: 'High balance', norm: (v) => (v.high_credit ? String(Math.round(v.high_credit)) : null) },
        { k: 'date_closed', name: 'Date closed', norm: (v) => month(v.date_closed) },
      ]
      for (const f of fields) {
        const vals = present.map((b) => ({ b, v: f.norm(acct.bureaus[b]!) })).filter((x) => x.v)
        const distinct = uniq(vals.map((x) => x.v!))
        if (vals.length < 2 || distinct.length < 2) continue
        const counts = distinct.map((d) => ({ d, n: vals.filter((x) => x.v === d).length })).sort((a, b) => b.n - a.n)
        const majority = counts[0].n > counts[1].n ? counts[0].d : null
        for (const x of vals) {
          if (majority && x.v === majority) continue
          const others = vals.map((o) => `${BUREAU_INFO[o.b].name}: ${String(acct.bureaus[o.b]![f.k] ?? '')}`).join('; ')
          add({
            bureau: x.b, reason: 'account_inconsistent', item_label: `${label}: ${f.name}`, reported_value: String(acct.bureaus[x.b]![f.k] ?? ''),
            correct_value: majority ? String(acct.bureaus[vals.find((o) => o.v === majority)!.b]![f.k] ?? '') : null,
            explanation: `${f.name} is reported differently by the bureaus (${others}). They cannot all be right.`, source: 'rule', key: `${acctKey(acct)}|${f.k}`,
          })
        }
      }

      // A late mark one bureau shows for a month that another bureau reports as paid on time.
      for (const b of present) {
        for (const [m, sev] of Object.entries(acct.bureaus[b]!.late_months ?? {})) {
          if (!/^\d+$/.test(sev)) continue
          const cleanElsewhere = present.filter((o) => o !== b && covers(acct.bureaus[o]!, m) && !(acct.bureaus[o]!.late_months ?? {})[m])
          if (!cleanElsewhere.length) continue
          add({
            bureau: b, reason: 'late_inconsistent', item_label: `${label}: ${sev}-day late, ${fmtMonth(m)}`, reported_value: `${sev} days late in ${fmtMonth(m)}`,
            explanation: `${cleanElsewhere.map((o) => BUREAU_INFO[o].name).join(' and ')} report${cleanElsewhere.length === 1 ? 's' : ''} this month as on time.`, source: 'rule', key: `${acctKey(acct)}|late|${m}`,
          })
        }
      }
    }

    for (const b of present) {
      const v = acct.bureaus[b]!
      const derog = isDerogatory(acct, v)

      // Late marks after the account was closed with nothing owed.
      const closed = month(v.date_closed)
      if (closed && (v.balance ?? 0) === 0) {
        for (const [m, sev] of Object.entries(v.late_months ?? {})) {
          if (m > closed) {
            add({ bureau: b, reason: 'late_after_closed', item_label: `${label}: late mark ${fmtMonth(m)}`, reported_value: `${sev} late in ${fmtMonth(m)}; closed ${v.date_closed}; balance $0`, explanation: 'Late payment reported after the account was closed with a $0 balance.', source: 'rule', key: `${acctKey(acct)}|lac|${m}` })
          }
        }
      }

      // A balance still showing on an account that was sold or transferred.
      const statusText = `${v.account_status ?? ''} ${v.payment_status ?? ''} ${v.remarks ?? ''}`.toLowerCase()
      if (/(sold|transferred|purchased by)/.test(statusText) && (v.balance ?? 0) > 0) {
        add({ bureau: b, reason: 'balance_after_transfer', item_label: `${label}: balance after transfer`, reported_value: `Status "${v.account_status ?? v.remarks}", balance $${fmtMoney(v.balance!)}`, correct_value: '$0', explanation: 'Shown as sold or transferred but still carries a balance, so the same debt can be counted twice.', source: 'rule', key: `${acctKey(acct)}|bat` })
      }

      // Too old: 7 years from 180 days after the delinquency began (15 U.S.C. 1681c(a)(4)-(5), (c)(1)).
      const dofd = parseDate(v.date_of_first_delinquency)
      if (derog && dofd) {
        const expires = addDays(addYears(dofd, 7), 180)
        if (expires < asOf) {
          add({ bureau: b, reason: 'obsolete', item_label: `${label}: past the 7-year limit`, reported_value: `Date of first delinquency ${v.date_of_first_delinquency}`, correct_value: `It should have stopped being reported by ${iso(expires)}.`, explanation: `Negative item whose reporting period ended ${iso(expires)}.`, source: 'rule', key: `${acctKey(acct)}|obsolete` })
        }
      }
      if (derog && !dofd && (acct.is_collection || /charge|collection/.test(statusText))) {
        add({ bureau: b, reason: 'missing_dofd', item_label: `${label}: no date of first delinquency`, reported_value: v.payment_status ?? v.account_status ?? 'Derogatory', explanation: 'Collection or charge-off with no date of first delinquency shown. Without it, nobody can tell when it must come off.', source: 'rule', key: `${acctKey(acct)}|nodofd` })
      }
    }
  }

  // Same debt with a balance under the original creditor and a collector, or two collections for one debt.
  for (const b of BUREAUS) {
    const mine = report.accounts.filter((a) => a.bureaus[b])
    const cols = mine.filter((a) => a.is_collection && a.original_creditor)
    for (const c of cols) {
      const cb = c.bureaus[b]!.balance ?? 0
      if (cb <= 0) continue
      const orig = mine.find((a) => a !== c && !a.is_collection && sameCreditor(a.creditor, c.original_creditor!) && (a.bureaus[b]!.balance ?? 0) > 0)
      if (orig) {
        add({ bureau: b, reason: 'duplicate_balance', item_label: `${acctLabel(orig)} and ${acctLabel(c)}`, reported_value: `${orig.creditor} $${fmtMoney(orig.bureaus[b]!.balance!)}; ${c.creditor} $${fmtMoney(cb)}`, correct_value: `$0 balance on ${orig.creditor}`, explanation: `${c.creditor} is collecting this debt for ${c.original_creditor}, yet ${orig.creditor} still reports a balance too.`, source: 'rule', key: `${acctKey(orig)}|dup` })
      }
      const twin = cols.find((o) => o !== c && cols.indexOf(o) > cols.indexOf(c) && sameCreditor(o.original_creditor!, c.original_creditor!) && Math.abs((o.bureaus[b]!.balance ?? 0) - cb) <= Math.max(5, cb * 0.02))
      if (twin) {
        add({ bureau: b, reason: 'duplicate_account', item_label: `${acctLabel(twin)} (duplicate of ${acctLabel(c)})`, reported_value: `${twin.creditor} $${fmtMoney(twin.bureaus[b]!.balance ?? 0)}; ${c.creditor} $${fmtMoney(cb)}`, explanation: `Two collections for the same original creditor (${c.original_creditor}) with about the same balance.`, source: 'rule', key: `${acctKey(twin)}|dupacct|${acctKey(c)}` })
      }
    }
  }

  // ---------- Inquiries from the last 2 years (the client must say whether they applied) ----------
  const twoYears = addYears(asOf, -2)
  for (const q of report.inquiries) {
    const d = parseDate(q.date)
    if (d && d < twoYears) continue
    add({ bureau: q.bureau, reason: 'inquiry_unrecognized', item_label: `Inquiry: ${q.creditor}${q.date ? ` on ${q.date}` : ''}`, reported_value: `${q.creditor}${q.date ? `, ${q.date}` : ''}`, explanation: 'Hard inquiry. Dispute only if the client did not apply or give permission.', source: 'rule', key: `${normName(q.creditor)}|${q.date ?? ''}` })
  }

  // ---------- Public records ----------
  for (const r of report.public_records) {
    const d = parseDate(r.date)
    if (/bankrupt/i.test(r.type) && d && addYears(d, 10) < asOf) {
      add({ bureau: r.bureau, reason: 'bankruptcy_obsolete', item_label: `Bankruptcy ${r.date}`, reported_value: `${r.type} ${r.date} ${r.status ?? ''}`.trim(), explanation: 'Bankruptcies may be reported for 10 years from the date of the order for relief (15 U.S.C. 1681c(a)(1)).', source: 'rule' })
    } else if (/judg|lien/i.test(r.type)) {
      add({ bureau: r.bureau, reason: 'public_record_check', item_label: `${r.type} ${r.date ?? ''}`.trim(), reported_value: [r.type, r.date, r.status, r.detail].filter(Boolean).join(', '), explanation: 'The three bureaus stopped reporting civil judgments and tax liens in 2017–2018, so a listing like this deserves a close look.', source: 'rule' })
    }
  }

  // ---------- AI suggestions, kept separate and labeled ----------
  for (const f of report.ai_findings ?? []) {
    add({ bureau: f.bureau, reason: 'ai_flag', item_label: f.item_label, reported_value: f.reported_value ?? null, explanation: f.explanation, source: 'ai' })
    out[out.length - 1].category = f.category
  }

  // One finding per fingerprint.
  const seen = new Set<string>()
  return out.filter((f) => (seen.has(f.fingerprint) ? false : (seen.add(f.fingerprint), true)))
}

// ---------- helpers ----------
const uniq = <T,>(a: T[]) => [...new Set(a)]
const fp = (b: Bureau, reason: string, key: string) => `${b}|${reason}|${key.toLowerCase().replace(/\s+/g, ' ').trim()}`.slice(0, 400)

const SUFFIX = /\b(JR|SR|II|III|IV)\b/g
export function normName(s: string | null | undefined) {
  return (s ?? '').toUpperCase().replace(/[^A-Z\s-]/g, ' ').replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim()
}
/** Same person: identical, or same first and last with a matching/missing middle name or initial. */
function sameName(a: string, b: string) {
  if (a === b) return true
  const x = a.split(' '), y = b.split(' ')
  if (x[0] !== y[0] || x[x.length - 1] !== y[y.length - 1]) return false
  const mx = x.slice(1, -1).join(' '), my = y.slice(1, -1).join(' ')
  return !mx || !my || mx[0] === my[0]
}
/** A small spelling difference (2 letters or fewer in total). */
function closeName(a: string, b: string) {
  return lev(a.replace(/[\s-]/g, ''), b.replace(/[\s-]/g, '')) <= 2 || lev(a, b) <= 2
}
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

const ABBR: [RegExp, string][] = [
  [/\bSTREET\b/g, 'ST'], [/\bAVENUE\b/g, 'AVE'], [/\bROAD\b/g, 'RD'], [/\bDRIVE\b/g, 'DR'], [/\bLANE\b/g, 'LN'], [/\bCOURT\b/g, 'CT'],
  [/\bBOULEVARD\b/g, 'BLVD'], [/\bPLACE\b/g, 'PL'], [/\bCIRCLE\b/g, 'CIR'], [/\bPARKWAY\b/g, 'PKWY'], [/\bHIGHWAY\b/g, 'HWY'], [/\bTERRACE\b/g, 'TER'],
  [/\bAPARTMENT\b/g, 'APT'], [/\bSUITE\b/g, 'STE'], [/\bUNIT\b/g, 'APT'], [/#/g, ' APT '], [/\bNORTH\b/g, 'N'], [/\bSOUTH\b/g, 'S'], [/\bEAST\b/g, 'E'], [/\bWEST\b/g, 'W'],
]
function normAddr(s: string) {
  let t = s.toUpperCase().replace(/[.,]/g, ' ')
  for (const [r, v] of ABBR) t = t.replace(r, v)
  return t.replace(/\s+/g, ' ').trim()
}
function addrKey(s: string) {
  const t = normAddr(s)
  const num = t.match(/^\s*(\d+[A-Z]?)/)?.[1] ?? ''
  const street = t.replace(/^\s*\d+[A-Z]?\s*/, '').split(' ').find((w) => w.length > 1 && !/^(N|S|E|W)$/.test(w)) ?? ''
  const zip = t.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1] ?? ''
  return `${num}|${street}|${zip}`
}
/** Same address: same house number and the same street name, or the same house number and ZIP. */
function sameAddress(a: string, b: string) {
  const [na, sa, za] = addrKey(a).split('|'), [nb, sb, zb] = addrKey(b).split('|')
  if (!na || na !== nb) return false
  return (!!sa && sa === sb) || (!!za && za === zb)
}

const CREDITOR_NOISE = /\b(BANK|NA|N A|USA|INC|LLC|CORP|CO|FINANCIAL|SERVICES|CARD|CARDS|CREDIT|THE)\b/g
function sameCreditor(a: string, b: string) {
  const n = (s: string) => s.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(CREDITOR_NOISE, ' ').replace(/\s+/g, ' ').trim()
  const x = n(a), y = n(b)
  return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x))
}
const acctKey = (a: ParsedAccount) => `${normName(a.creditor)}|${(a.account_number ?? '').replace(/[^0-9A-Za-z]/g, '').slice(-4)}`
export const acctLabel = (a: ParsedAccount) => `${a.creditor}${a.account_number ? ` #${a.account_number}` : ''}`

function isDerogatory(a: ParsedAccount, v: BureauAccount) {
  const t = `${v.account_status ?? ''} ${v.payment_status ?? ''} ${v.remarks ?? ''}`.toLowerCase()
  return !!a.is_collection || /(charge|collection|late|delinquen|past due|repossess|foreclos|settled)/.test(t) || Object.keys(v.late_months ?? {}).length > 0
}
/** Did this bureau's record of the account cover that month (open by then and reported through it)? */
function covers(v: BureauAccount, m: string) {
  const o = month(v.date_opened), r = month(v.last_reported) ?? month(v.date_closed)
  return !!o && !!r && o <= m && m <= r
}

export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const t = s.trim()
  let m = t.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/)
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, m[3] ? +m[3] : 1))
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (m) return new Date(Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]))
  m = t.match(/^(\d{1,2})\/(\d{4})$/)
  if (m) return new Date(Date.UTC(+m[2], +m[1] - 1, 1))
  return null
}
const month = (s: string | null | undefined) => { const d = parseDate(s); return d ? iso(d).slice(0, 7) : null }
const iso = (d: Date) => d.toISOString().slice(0, 10)
const sameDay = (a: Date, b: Date) => iso(a) === iso(b)
const addYears = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()))
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000)
const fmtMoney = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const fmtMonth = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
