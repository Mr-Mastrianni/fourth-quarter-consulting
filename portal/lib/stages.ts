export type Stage = {
  id: number
  name: string
  short: string
  goal: string
  /** What happens in this stage, shown on the client's roadmap. */
  steps: string[]
}

/** The road from first hello to funded. Stage numbers are stored on each client. */
export const STAGES: Stage[] = [
  {
    id: 0,
    name: 'Welcome & Intake',
    short: 'Intake',
    goal: 'We learn your goals and set up your plan.',
    steps: ['Finish onboarding', 'Book your strategy call', 'Upload your three credit reports'],
  },
  {
    id: 1,
    name: 'Strategy Call',
    short: 'Strategy',
    goal: 'We map the fastest honest route to your goal.',
    steps: ['Strategy call with your consultant', 'Agree on your game plan', 'Get your first assignments'],
  },
  {
    id: 2,
    name: 'Credit Audit',
    short: 'Audit',
    goal: 'We find every item that is holding your score back.',
    steps: ['Review all three bureau reports', 'Flag inaccurate or outdated items', 'Set a utilization target'],
  },
  {
    id: 3,
    name: 'Credit Restoration',
    short: 'Restore',
    goal: 'We challenge inaccurate items and build positive history.',
    steps: ['Dispute rounds with the bureaus', 'Pay down to target utilization', 'Add positive accounts where it helps'],
  },
  {
    id: 4,
    name: 'Business Foundation',
    short: 'Foundation',
    goal: 'Your business looks fundable on paper.',
    steps: ['Entity and EIN in place', 'Business bank account, address and phone', 'D-U-N-S number and business listings'],
  },
  {
    id: 5,
    name: 'Business Credit',
    short: 'Biz credit',
    goal: 'Your business builds a credit file of its own.',
    steps: ['Open starter vendor (net-30) accounts', 'Pay early to build your PAYDEX', 'Graduate to store and fleet cards'],
  },
  {
    id: 6,
    name: 'Funding Ready',
    short: 'Ready',
    goal: 'We package you for the right lenders.',
    steps: ['Final credit and document review', 'Build your funding package', 'Choose lenders and the order to apply'],
  },
  {
    id: 7,
    name: 'Funded',
    short: 'Funded',
    goal: 'Capital secured. Now we use it well.',
    steps: ['Applications submitted', 'Approvals reviewed together', 'Plan for using and repaying funds'],
  },
  {
    id: 8,
    name: 'Growth & Legacy',
    short: 'Legacy',
    goal: 'Keep scores strong and keep building.',
    steps: ['Quarterly check-ins', 'Next funding round', 'Long-term wealth plan'],
  },
]

export const LAST_STAGE = STAGES.length - 1
export const stageName = (n: number) => STAGES[Math.max(0, Math.min(LAST_STAGE, n))]?.name ?? 'Unknown'

export const GOALS = [
  { id: 'personal_credit', label: 'Build or repair my personal credit', icon: 'chart' },
  { id: 'business_credit', label: 'Build business credit', icon: 'building' },
  { id: 'funding', label: 'Get business funding', icon: 'cash' },
  { id: 'start_business', label: 'Start or structure my business', icon: 'rocket' },
  { id: 'education', label: 'Learn how money and credit work', icon: 'book' },
] as const

export const CREDIT_RANGES = ['Under 580', '580 – 669', '670 – 739', '740 +', 'Not sure'] as const
export const BUSINESS_STATUS = [
  'No business yet',
  'Just an idea',
  'Registered, under 2 years',
  'Registered, 2 years or more',
] as const
export const FUNDING_GOALS = ['Not looking for funding', 'Under $25K', '$25K – $100K', '$100K – $250K', '$250K +'] as const
export const TIMELINES = ['As soon as possible', 'Within 3 months', 'Within 6 months', 'Within a year'] as const

export const ACTIVITY_KINDS = {
  note: 'Note',
  call: 'Call',
  dispute: 'Dispute sent',
  application: 'Application',
  document: 'Document',
  stage: 'Stage change',
  reminder: 'Reminder',
  task: 'Task',
  milestone: 'Milestone',
} as const
export type ActivityKind = keyof typeof ACTIVITY_KINDS
