import type { Activity, Client, DocumentRow, LearningProgress, Task } from './types'

/** Sample data for demo mode (no Supabase configured). Nothing here is real. */

const day = 86_400_000
const now = Date.now()
const ago = (d: number) => new Date(now - d * day).toISOString()
const dateIn = (d: number) => new Date(now + d * day).toISOString().slice(0, 10)

const base = {
  user_id: null,
  phone: '(555) 010-0000',
  challenge: null,
  status: 'active' as const,
}

export const DEMO_CLIENTS: Client[] = [
  {
    ...base,
    id: 'demo-jordan',
    email: 'jordan@example.com',
    full_name: 'Jordan Ellis',
    goals: ['personal_credit', 'funding'],
    credit_range: '580 – 669',
    business_status: 'Registered, under 2 years',
    business_name: 'Ellis Mobile Detailing',
    funding_goal: '$25K – $100K',
    timeline: 'Within 6 months',
    challenge: 'Two old collections and high card balances.',
    referral_code: 'jordan24',
    stage: 3,
    created_at: ago(48),
    updated_at: ago(1),
  },
  {
    ...base,
    id: 'demo-maria',
    email: 'maria@example.com',
    full_name: 'Maria Santos',
    goals: ['business_credit', 'funding'],
    credit_range: '670 – 739',
    business_status: 'Registered, 2 years or more',
    business_name: 'Santos Catering Co.',
    funding_goal: '$100K – $250K',
    timeline: 'Within 3 months',
    stage: 5,
    created_at: ago(90),
    updated_at: ago(3),
  },
  {
    ...base,
    id: 'demo-andre',
    email: 'andre@example.com',
    full_name: 'Andre Booker',
    goals: ['start_business', 'education'],
    credit_range: 'Not sure',
    business_status: 'Just an idea',
    business_name: null,
    funding_goal: 'Under $25K',
    timeline: 'Within a year',
    stage: 0,
    created_at: ago(2),
    updated_at: ago(2),
  },
  {
    ...base,
    id: 'demo-kim',
    email: 'kim@example.com',
    full_name: 'Kim Nguyen',
    goals: ['funding'],
    credit_range: '740 +',
    business_status: 'Registered, 2 years or more',
    business_name: 'Northside Fitness',
    funding_goal: '$250K +',
    timeline: 'As soon as possible',
    stage: 6,
    created_at: ago(120),
    updated_at: ago(6),
  },
  {
    ...base,
    id: 'demo-tasha',
    email: 'tasha@example.com',
    full_name: 'Tasha Reed',
    goals: ['personal_credit'],
    credit_range: 'Under 580',
    business_status: 'No business yet',
    business_name: null,
    funding_goal: 'Not looking for funding',
    timeline: 'Within 6 months',
    stage: 2,
    created_at: ago(20),
    updated_at: ago(9),
  },
  {
    ...base,
    id: 'demo-luis',
    email: 'luis@example.com',
    full_name: 'Luis Ortega',
    goals: ['funding', 'business_credit'],
    credit_range: '740 +',
    business_status: 'Registered, 2 years or more',
    business_name: 'Ortega Landscaping',
    funding_goal: '$100K – $250K',
    timeline: 'As soon as possible',
    stage: 7,
    created_at: ago(200),
    updated_at: ago(12),
  },
]

let n = 0
const t = (client_id: string, p: Partial<Task> & Pick<Task, 'title'>): Task => ({
  id: `demo-task-${++n}`,
  client_id,
  details: null,
  owner: 'client',
  stage: 0,
  status: 'open',
  due_date: null,
  link_url: null,
  created_at: ago(10),
  completed_at: null,
  ...p,
})

export const DEMO_TASKS: Task[] = [
  t('demo-jordan', { title: 'Book your strategy call', stage: 0, status: 'done', completed_at: ago(45) }),
  t('demo-jordan', { title: 'Upload your three credit reports', details: 'Download free reports from AnnualCreditReport.com and upload the PDFs here.', stage: 0, status: 'done', completed_at: ago(44) }),
  t('demo-jordan', { title: 'Pay Capital One card down to $270 (27%)', details: 'Pay before your statement closes on the 14th so the lower balance gets reported.', stage: 3, due_date: dateIn(4) }),
  t('demo-jordan', { title: 'Upload the response letters from Experian', details: 'Photos or PDFs of anything the bureau mails you about round 2.', stage: 3, due_date: dateIn(-2) }),
  t('demo-jordan', { title: 'Finish the "Mastering Utilization" lesson', stage: 3, link_url: null, due_date: dateIn(7) }),
  t('demo-jordan', { title: 'Round 2 disputes to Equifax and TransUnion', owner: 'team', stage: 3, due_date: dateIn(10) }),
  t('demo-maria', { title: 'Open two more net-30 vendor accounts', stage: 5, due_date: dateIn(6) }),
  t('demo-maria', { title: 'Upload last 3 months of business bank statements', stage: 5, status: 'submitted', due_date: dateIn(1) }),
  t('demo-maria', { title: 'Pull D&B report and check PAYDEX', owner: 'team', stage: 5, due_date: dateIn(3) }),
  t('demo-andre', { title: 'Book your strategy call', stage: 0, due_date: dateIn(2) }),
  t('demo-andre', { title: 'Upload your three credit reports', stage: 0, due_date: dateIn(5) }),
  t('demo-andre', { title: 'Finish the "Credit Score Basics" lesson', stage: 0, due_date: dateIn(5) }),
  t('demo-kim', { title: 'Sign and upload the funding package checklist', stage: 6, due_date: dateIn(-4) }),
  t('demo-kim', { title: 'Build lender order and package', owner: 'team', stage: 6, due_date: dateIn(2) }),
  t('demo-tasha', { title: 'Upload your three credit reports', stage: 2, due_date: dateIn(-6) }),
  t('demo-tasha', { title: 'Audit all three bureau reports', owner: 'team', stage: 2, due_date: dateIn(3) }),
  t('demo-luis', { title: 'Send approval letters for review', stage: 7, status: 'done', completed_at: ago(12) }),
]

let a = 0
const act = (client_id: string, p: Partial<Activity> & Pick<Activity, 'kind' | 'title'>): Activity => ({
  id: `demo-act-${++a}`,
  client_id,
  body: null,
  visible_to_client: true,
  author_name: 'Fourth Quarter Team',
  created_at: ago(1),
  ...p,
})

export const DEMO_ACTIVITIES: Activity[] = [
  act('demo-jordan', { kind: 'milestone', title: 'Welcome to Fourth Quarter', body: 'Onboarding complete.', created_at: ago(48), author_name: 'Portal' }),
  act('demo-jordan', { kind: 'call', title: 'Strategy call', body: 'Goal: 680+ and $50K in business funding by summer. Plan: clear 2 collections, get utilization under 10%.', created_at: ago(44) }),
  act('demo-jordan', { kind: 'stage', title: 'Moved to Credit Audit', created_at: ago(43) }),
  act('demo-jordan', { kind: 'note', title: 'Audit findings', body: 'Medical collection reporting twice on Experian. Old address mismatch on TransUnion.', created_at: ago(40), visible_to_client: false }),
  act('demo-jordan', { kind: 'stage', title: 'Moved to Credit Restoration', created_at: ago(38) }),
  act('demo-jordan', { kind: 'dispute', title: 'Round 1 disputes sent', body: 'Duplicate medical collection (Experian), address error (TransUnion).', created_at: ago(36) }),
  act('demo-jordan', { kind: 'milestone', title: 'Duplicate collection removed from Experian', created_at: ago(8) }),
  act('demo-jordan', { kind: 'reminder', title: 'Statement closes on the 14th', body: 'Pay the Capital One card down to $270 before the 14th so the lower balance reports. You are close!', created_at: ago(1) }),
  act('demo-maria', { kind: 'application', title: 'Uline net-30 approved', created_at: ago(20) }),
  act('demo-maria', { kind: 'stage', title: 'Moved to Business Credit', created_at: ago(30) }),
  act('demo-kim', { kind: 'reminder', title: 'Funding package checklist is overdue', created_at: ago(2) }),
  act('demo-luis', { kind: 'milestone', title: '$120K line of credit approved', created_at: ago(12) }),
  act('demo-tasha', { kind: 'reminder', title: 'We still need your credit reports', created_at: ago(9) }),
  act('demo-andre', { kind: 'milestone', title: 'Welcome to Fourth Quarter', body: 'Onboarding complete.', created_at: ago(2), author_name: 'Portal' }),
]

export const DEMO_DOCUMENTS: DocumentRow[] = [
  { id: 'demo-doc-1', client_id: 'demo-jordan', task_id: 'demo-task-2', name: 'experian-report.pdf', path: 'demo/experian-report.pdf', size_bytes: 412_000, created_at: ago(44) },
  { id: 'demo-doc-2', client_id: 'demo-jordan', task_id: 'demo-task-2', name: 'equifax-report.pdf', path: 'demo/equifax-report.pdf', size_bytes: 388_000, created_at: ago(44) },
  { id: 'demo-doc-3', client_id: 'demo-maria', task_id: 'demo-task-8', name: 'bank-statements-q3.pdf', path: 'demo/bank.pdf', size_bytes: 1_200_000, created_at: ago(1) },
]

export const DEMO_LEARNING: Record<string, LearningProgress[]> = {
  'demo-jordan': [
    { module_id: 'credit-basics', known_cards: [0, 1, 2, 3, 4, 5], quiz_best: 100, quiz_attempts: 1, completed_at: ago(40), updated_at: ago(40) },
    { module_id: 'your-rights', known_cards: [0, 1, 2], quiz_best: 60, quiz_attempts: 2, completed_at: null, updated_at: ago(5) },
  ],
  'demo-maria': [
    { module_id: 'credit-basics', known_cards: [0, 1, 2, 3, 4, 5], quiz_best: 100, quiz_attempts: 1, completed_at: ago(80), updated_at: ago(80) },
    { module_id: 'business-credit', known_cards: [0, 1, 2, 3, 4, 5], quiz_best: 80, quiz_attempts: 1, completed_at: ago(25), updated_at: ago(25) },
  ],
}

/** The client a visitor "is" when they open the portal in demo mode. */
export const DEMO_ME = 'demo-jordan'
