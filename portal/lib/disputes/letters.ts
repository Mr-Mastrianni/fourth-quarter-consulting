import { BUREAU_INFO, type Bureau, type DisputeItem, type Identity } from './types'

/**
 * Dispute letter wording. Fixed templates, written by people, so the law cited is always the same and
 * always correct. The AI never writes letter text. Every letter is in the client's own voice, signed by
 * the client, and only includes items the client confirmed are wrong.
 *
 * Statutes cited (Fair Credit Reporting Act, 15 U.S.C. 1681 et seq.):
 *  - 1681i(a)(1)(A): free reinvestigation within 30 days of receiving the dispute
 *  - 1681i(a)(5)(A): delete or modify information that is inaccurate, incomplete or cannot be verified
 *  - 1681i(a)(6), (a)(6)(B)(iii), (a)(7): written results, and the right to a description of how it was verified
 *  - 1681e(b): reasonable procedures to assure maximum possible accuracy
 *  - 1681c(a)(1), (a)(4)-(5), (c)(1): reporting time limits (10 years bankruptcies, 7 years other negatives,
 *    counted from 180 days after the delinquency began)
 *  - 1681s-2(a)(5): furnishers must report the date of first delinquency
 *  - 1681b(a), (f): a report may only be obtained for a permissible purpose
 */

export type SsnMode = 'full' | 'last4' | 'blank'
export const SSN_PLACEHOLDER = '{{SSN}}'
/** How letters show the SSN. Set LETTER_SSN_MODE in Vercel to full, last4 or blank. */
export const letterSsnMode = (): SsnMode => {
  const m = process.env.LETTER_SSN_MODE?.trim()
  return m === 'last4' || m === 'blank' ? m : 'full'
}

export type LetterInput = {
  bureau: Bureau
  identity: Identity
  ssnMode: SsnMode
  items: DisputeItem[]
  enclosures: string[]
  date?: Date
}

export function buildLetter({ bureau, identity: id, ssnMode, items, enclosures, date = new Date() }: LetterInput): string {
  const b = BUREAU_INFO[bureau]
  // The full number is never stored in a letter. {{SSN}} is filled in only inside the printed PDF.
  const ssnLine = ssnMode === 'full' ? SSN_PLACEHOLDER : ssnMode === 'last4' && id.ssn_last4 ? `XXX-XX-${id.ssn_last4}` : '___-__-____'
  const cityLine = [id.city, [id.state, id.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  const header = [
    id.legal_name,
    id.address_line1,
    id.address_line2,
    cityLine,
    id.dob ? `Date of birth: ${usDate(id.dob)}` : 'Date of birth: ____________',
    `Social Security number: ${ssnLine}`,
  ].filter(Boolean) as string[]

  const personal = items.filter((i) => ['name', 'address', 'ssn', 'dob', 'employer'].includes(i.category))
  const accounts = items.filter((i) => i.category === 'account' || i.category === 'public_record')
  const inquiries = items.filter((i) => i.category === 'inquiry')
  let n = 0
  const section = (title: string, list: DisputeItem[]) => (list.length ? [`## ${title}`, ...list.map((i) => itemText(++n, i, id)), ''] : [])

  return [
    ...header,
    '',
    longDate(date),
    '',
    ...b.address,
    '',
    '# Re: Request for reinvestigation of disputed information (15 U.S.C. § 1681i)',
    '',
    'To whom it may concern:',
    '',
    `I am writing to dispute information in my ${b.name} credit file. I have reviewed my credit report, and the items listed below are inaccurate or incomplete. Under section 611 of the Fair Credit Reporting Act, 15 U.S.C. § 1681i(a)(1)(A), please conduct a reasonable reinvestigation of each item, free of charge, within 30 days of receiving this letter.`,
    '',
    ...section('Personal information', personal),
    ...section('Accounts and records', accounts),
    ...section('Inquiries', inquiries),
    'Under 15 U.S.C. § 1681i(a)(5)(A), any item that is inaccurate or incomplete, or that cannot be verified, must be promptly deleted or modified. Section 1681e(b) also requires you to follow reasonable procedures to assure the maximum possible accuracy of the information in my file.',
    '',
    'Please send me the results of your reinvestigation in writing, along with a copy of my credit report reflecting any changes, as required by 15 U.S.C. § 1681i(a)(6). If you verify any item, please also send me a description of the procedure you used to determine its accuracy, including the business name, address and telephone number of each furnisher you contacted, as provided by 15 U.S.C. § 1681i(a)(6)(B)(iii) and (a)(7).',
    '',
    enclosures.length ? 'To confirm my identity and current address, I have enclosed copies of the documents listed below.' : '',
    '',
    'Sincerely,',
    '',
    '',
    '______________________________',
    id.legal_name,
    '',
    enclosures.length ? `Enclosures: ${enclosures.join('; ')}` : '',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').trim() + '\n'
}

function itemText(n: number, i: DisputeItem, id: Identity): string {
  const said = i.reported_value ?? i.item_label
  const note = i.client_note ? `\n   In my own words: ${i.client_note}` : ''
  const lines = (wrong: string, ask: string) => `${n}. ${i.item_label}\n   What is reported: ${said}\n   Why it is wrong: ${wrong}\n   What I am asking: ${ask}${note}`
  const current = [id.address_line1, id.address_line2, id.city, id.state, id.zip].filter(Boolean).join(', ')
  switch (i.reason) {
    case 'name_misspelled':
      return lines(`This is a misspelling of my name. My correct legal name is ${id.legal_name}.`, 'Please remove the misspelled name from my file.')
    case 'name_unknown':
      return lines('I have never used this name. It does not belong to me.', 'Please remove this name from my file.')
    case 'address_unknown':
      return lines('I have never lived at or received mail at this address.', 'Please remove this address from my file.')
    case 'address_outdated':
      return lines(`I no longer live at this address. My current address is ${current}.`, 'Please make sure this address is not reported as my current address, and remove it if it cannot be verified.')
    case 'dob_wrong':
      return lines(`This is not my date of birth. My correct date of birth is ${id.dob ? usDate(id.dob) : 'shown above'}.`, 'Please correct my date of birth.')
    case 'ssn_variation':
      return lines(`This Social Security number is not mine. My Social Security number ends in ${id.ssn_last4 ?? '____'}.`, 'Please remove this Social Security number from my file.')
    case 'employer_unknown':
      return lines('I have never worked for this employer.', 'Please remove this employer from my file.')
    case 'account_inconsistent':
      return lines(`This information is wrong. The same account is reported with different information by other credit bureaus, so it cannot all be accurate.${i.correct_value ? ` The correct value is ${i.correct_value}.` : ''}`, 'Please verify this information with the furnisher and correct it, or delete the account if it cannot be verified.')
    case 'late_inconsistent':
      return lines('I was not late on this account that month. Other credit bureaus report the same month as paid on time.', 'Please remove this late payment from the account history.')
    case 'late_after_closed':
      return lines('This late payment is reported for a month after the account was closed and paid off. Nothing was owed that month, so no payment could have been late.', 'Please remove this late payment from the account history.')
    case 'balance_after_transfer':
      return lines('This account was sold or transferred to another company, but it still shows a balance. Any balance is now owed to the new owner, so reporting it here overstates what I owe.', 'Please update this account to show a $0 balance.')
    case 'duplicate_balance':
      return lines('This is the same debt reported twice, once by the original creditor and once by the collection agency, and both show a balance. The debt is being counted twice.', `Please correct the original creditor's account to show ${i.correct_value ?? 'a $0 balance'}.`)
    case 'duplicate_account':
      return lines('This is a duplicate listing of another account on my report.', 'Please delete the duplicate listing.')
    case 'obsolete':
      return lines(`This negative item is too old to report. ${i.correct_value ?? ''} Under 15 U.S.C. § 1681c(a) and (c)(1), it may not be reported more than seven years after the 180-day period that follows the start of the delinquency.`.replace(/\s+/g, ' '), 'Please delete this account from my file.')
    case 'missing_dofd':
      return lines('This account is reported as delinquent without a date of first delinquency, so the information is incomplete and does not show when it must stop being reported (15 U.S.C. §§ 1681c(c) and 1681s-2(a)(5)).', 'Please verify and report the correct date of first delinquency, or delete the account if it cannot be verified.')
    case 'inquiry_unrecognized':
      return lines('I did not apply for credit with this company and did not authorize this inquiry. A consumer report may be obtained only for a permissible purpose (15 U.S.C. § 1681b).', 'Please verify that this inquiry had a permissible purpose, and remove it if it cannot be verified.')
    case 'bankruptcy_obsolete':
      return lines('This bankruptcy is more than ten years old. Under 15 U.S.C. § 1681c(a)(1), it may no longer be reported.', 'Please delete this record from my file.')
    case 'public_record_check':
      return lines(i.explanation ? `This record is inaccurate. ${firstPerson(i.explanation)}` : 'This record is inaccurate or does not belong to me.', 'Please verify this record against the original public record and delete it if it cannot be verified.')
    default:
      return lines(i.explanation ? firstPerson(i.explanation) : 'This information is inaccurate.', 'Please verify this information and correct or delete it.')
  }
}

/** Rule and AI explanations are written for admins; keep them factual but drop admin-only phrasing. */
function firstPerson(s: string) {
  return s.replace(/\bthe client['’]s\b/gi, 'my').replace(/\bthe client\b/gi, 'I').replace(/\bclient['’]s\b/gi, 'my')
}

const usDate = (d: string) => { const [y, m, day] = d.split('-'); return `${m}/${day}/${y}` }
const longDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' })

export const ENCLOSURE_LABEL: Record<string, string> = {
  id: 'Copy of government-issued photo ID',
  proof_of_address: 'Copy of proof of current address',
  ssn_card: 'Copy of Social Security card',
}
