export const BUREAUS = ['equifax', 'experian', 'transunion'] as const
export type Bureau = (typeof BUREAUS)[number]

export const BUREAU_INFO: Record<Bureau, { name: string; address: string[] }> = {
  // Mail-in dispute addresses published by each bureau (checked December 2026).
  equifax: { name: 'Equifax', address: ['Equifax Information Services LLC', 'P.O. Box 740256', 'Atlanta, GA 30374-0256'] },
  experian: { name: 'Experian', address: ['Experian', 'P.O. Box 4500', 'Allen, TX 75013'] },
  transunion: { name: 'TransUnion', address: ['TransUnion Consumer Solutions', 'P.O. Box 2000', 'Chester, PA 19016-2000'] },
}

export const DOC_TYPES = {
  id: 'Photo ID',
  ssn_card: 'Social Security card',
  proof_of_address: 'Proof of address',
  credit_report: 'Credit report',
  other: 'Other',
} as const
export type DocType = keyof typeof DOC_TYPES

export type Category = 'name' | 'address' | 'ssn' | 'dob' | 'employer' | 'account' | 'inquiry' | 'public_record'

/** One bureau's view of an account (a "tradeline"). Every field is as printed on the report. */
export type BureauAccount = {
  account_status?: string | null
  payment_status?: string | null
  balance?: number | null
  high_credit?: number | null
  credit_limit?: number | null
  past_due?: number | null
  date_opened?: string | null
  date_closed?: string | null
  last_reported?: string | null
  date_of_first_delinquency?: string | null
  /** Months shown as late, as YYYY-MM with the lateness, e.g. { "2024-03": "30" }. */
  late_months?: Record<string, string> | null
  remarks?: string | null
}

export type ParsedAccount = {
  creditor: string
  original_creditor?: string | null
  account_number?: string | null
  account_type?: string | null
  is_collection?: boolean
  bureaus: Partial<Record<Bureau, BureauAccount>>
}

export type ParsedPersonal = {
  names: string[]
  addresses: string[]
  /** As printed. May be a year only. */
  dobs: string[]
  /** Tokens such as [SSN-1]. The real digits never leave the server. */
  ssns: string[]
  employers: string[]
}

export type ParsedReport = {
  report_date?: string | null
  source?: string | null
  personal: Partial<Record<Bureau, ParsedPersonal>>
  accounts: ParsedAccount[]
  inquiries: { bureau: Bureau; creditor: string; date?: string | null }[]
  public_records: { bureau: Bureau; type: string; date?: string | null; status?: string | null; detail?: string | null }[]
  ai_findings?: { bureau: Bureau; category: Category; item_label: string; reported_value?: string | null; explanation: string }[]
}

export type Identity = {
  client_id: string
  legal_name: string
  other_names: string[]
  dob: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  zip: string | null
  previous_addresses: string[]
  ssn_last4: string | null
  updated_at?: string
}
/** client_identity must always be read with these columns: the SSN ciphertext column is not readable. */
export const IDENTITY_COLUMNS =
  'client_id, legal_name, other_names, dob, address_line1, address_line2, city, state, zip, previous_addresses, ssn_last4, updated_at'

export type CreditReport = {
  id: string
  client_id: string
  document_id: string | null
  source: string | null
  report_date: string | null
  status: 'uploaded' | 'parsing' | 'parsed' | 'failed'
  parsed: ParsedReport | null
  error: string | null
  created_at: string
  parsed_at: string | null
}

export type DisputeItem = {
  id: string
  client_id: string
  report_id: string | null
  bureau: Bureau
  category: Category
  reason: string
  item_label: string
  reported_value: string | null
  correct_value: string | null
  explanation: string | null
  client_question: string | null
  source: 'rule' | 'ai' | 'manual'
  admin_status: 'pending' | 'approved' | 'rejected'
  client_status: 'pending' | 'confirmed' | 'declined'
  client_note: string | null
  client_answered_at: string | null
  letter_id: string | null
  outcome: 'deleted' | 'corrected' | 'verified' | 'no_response' | null
  fingerprint: string
  created_at: string
}

export type DisputeLetter = {
  id: string
  client_id: string
  bureau: Bureau
  round: number
  status: 'draft' | 'approved' | 'printed' | 'mailed' | 'answered' | 'canceled'
  body: string
  item_ids: string[]
  enclosure_ids: string[]
  approved_at: string | null
  printed_at: string | null
  mailed_at: string | null
  tracking_number: string | null
  response_due: string | null
  answered_at: string | null
  created_at: string
}

/** A finding before it is saved. */
export type Finding = Omit<DisputeItem, 'id' | 'client_id' | 'report_id' | 'admin_status' | 'client_status' | 'client_note' | 'client_answered_at' | 'letter_id' | 'outcome' | 'created_at'>
