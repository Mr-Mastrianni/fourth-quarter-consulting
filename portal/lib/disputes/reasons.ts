import type { Category } from './types'

/**
 * Every kind of dispute the software can raise. Each one has:
 *  - label: shown to admins
 *  - ask: the question the client answers in their portal. Only a "yes, this is wrong" answer lets the
 *    item go into a letter, so nothing accurate is ever disputed (Credit Repair Organizations Act,
 *    15 U.S.C. 1679b(a)(1)).
 *  - yes / no: the two answer buttons
 * The letter wording for each reason lives in letters.ts.
 */
export type Reason = { category: Category; label: string; ask: string; yes: string; no: string; caution?: string }

export const REASONS: Record<string, Reason> = {
  name_misspelled: { category: 'name', label: 'Misspelled name', ask: 'Is this a misspelling of your name?', yes: 'Yes, it is misspelled', no: 'No, I use this name' },
  name_unknown: { category: 'name', label: 'Name not used by client', ask: 'Have you ever used this name?', yes: 'No, never', no: 'Yes, I have used it' },
  address_unknown: { category: 'address', label: 'Address client never lived at', ask: 'Have you ever lived at or received mail at this address?', yes: 'No, never', no: 'Yes, I have' },
  address_outdated: {
    category: 'address', label: 'Old address', ask: 'Is this address shown as your current address, even though you moved?', yes: 'Yes, and I no longer live there', no: 'No, or I still live there',
    caution: 'A real former address listed as a former address is accurate. Approve only if the report shows it as current or the client never lived there.',
  },
  dob_wrong: { category: 'dob', label: 'Wrong date of birth', ask: 'Is this date of birth wrong?', yes: 'Yes, it is wrong', no: 'No, it is right' },
  ssn_variation: { category: 'ssn', label: 'SSN that is not the client’s', ask: 'Is this Social Security number wrong?', yes: 'Yes, it is not mine', no: 'No, it is mine' },
  employer_unknown: { category: 'employer', label: 'Employer client never worked for', ask: 'Have you ever worked for this employer?', yes: 'No, never', no: 'Yes, I have' },
  account_inconsistent: { category: 'account', label: 'Reported differently across bureaus', ask: 'Is this detail wrong?', yes: 'Yes, it is wrong', no: 'No, it is right' },
  late_inconsistent: { category: 'account', label: 'Late payment only one bureau shows', ask: 'Did you pay this account on time that month?', yes: 'Yes, I paid on time', no: 'No, I was late' },
  late_after_closed: { category: 'account', label: 'Late mark after the account was closed', ask: 'Was this account closed and paid off before that month?', yes: 'Yes, it was', no: 'No, I still owed on it' },
  balance_after_transfer: { category: 'account', label: 'Balance on a sold or transferred account', ask: 'Was this account sold or transferred to another company?', yes: 'Yes, it was', no: 'No, or I am not sure' },
  duplicate_balance: { category: 'account', label: 'Same debt counted twice', ask: 'Are these two listings the same debt?', yes: 'Yes, same debt', no: 'No, they are different debts' },
  duplicate_account: { category: 'account', label: 'Duplicate listing', ask: 'Is this a duplicate of another account on your report?', yes: 'Yes, it is a duplicate', no: 'No, it is a separate account' },
  obsolete: { category: 'account', label: 'Too old to report (over 7 years)', ask: 'Did you first fall behind on this account on or before the date shown?', yes: 'Yes', no: 'No, it was later' },
  missing_dofd: { category: 'account', label: 'Missing date of first delinquency', ask: 'Do you want the missing delinquency date on this account checked?', yes: 'Yes, check it', no: 'No, leave it' },
  inquiry_unrecognized: { category: 'inquiry', label: 'Inquiry client may not have authorized', ask: 'Did you apply for credit with this company or allow them to check your credit?', yes: 'No, I did not', no: 'Yes, I did' },
  public_record_check: { category: 'public_record', label: 'Public record to verify', ask: 'Is this public record wrong or not yours?', yes: 'Yes, it is wrong', no: 'No, it is right' },
  bankruptcy_obsolete: { category: 'public_record', label: 'Bankruptcy older than 10 years', ask: 'Was this bankruptcy filed on or before the date shown?', yes: 'Yes', no: 'No' },
  ai_flag: { category: 'account', label: 'AI suggestion', ask: 'Is this information wrong?', yes: 'Yes, it is wrong', no: 'No, it is right' },
  manual: { category: 'account', label: 'Added by your team', ask: 'Is this information wrong?', yes: 'Yes, it is wrong', no: 'No, it is right' },
}

export const reasonOf = (key: string): Reason => REASONS[key] ?? REASONS.manual
