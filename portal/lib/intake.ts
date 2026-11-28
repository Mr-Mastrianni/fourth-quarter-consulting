import { z } from 'zod'
import { BUSINESS_STATUS, CREDIT_RANGES, FUNDING_GOALS, GOALS, TIMELINES } from './stages'

/** Onboarding answers. No SSN, date of birth, account or card numbers are ever collected here. */
export const IntakeSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email').max(200),
  phone: z.string().trim().max(40).regex(/^[0-9+().\-\s]*$/, 'Use digits only').optional().default(''),
  goals: z.array(z.enum(GOALS.map((g) => g.id) as [string, ...string[]])).min(1, 'Pick at least one goal'),
  credit_range: z.enum(CREDIT_RANGES),
  business_status: z.enum(BUSINESS_STATUS),
  business_name: z.string().trim().max(160).optional().default(''),
  funding_goal: z.enum(FUNDING_GOALS),
  timeline: z.enum(TIMELINES),
  challenge: z.string().trim().max(2000).optional().default(''),
  consent: z.literal(true, { message: 'Please agree so we can contact you' }),
  /** Honeypot: real people never see or fill this. */
  website: z.string().max(0).optional().default(''),
})
export type Intake = z.infer<typeof IntakeSchema>

type StarterTask = { title: string; details?: string; owner: 'client' | 'team'; stage: number; dueInDays?: number; link_url?: string }

/** The first assignments each new client gets, tailored to their goals. */
export function starterTasks(i: Pick<Intake, 'goals' | 'business_status'>, calendlyUrl: string): StarterTask[] {
  const tasks: StarterTask[] = [
    { title: 'Book your strategy call', details: 'Pick a time that works for you. We will review your goals and build your game plan together.', owner: 'client', stage: 0, dueInDays: 3, link_url: calendlyUrl || undefined },
    { title: 'Upload your three credit reports', details: 'Download your free Equifax, Experian and TransUnion reports at https://www.annualcreditreport.com and upload the PDFs here. Never send us your SSN by email or text.', owner: 'client', stage: 0, dueInDays: 5, link_url: 'https://www.annualcreditreport.com' },
    { title: 'Finish the "Credit Score Basics" lesson', details: 'Open Learn, flip the flashcards, then pass the quiz.', owner: 'client', stage: 0, dueInDays: 7 },
    { title: 'Review intake and prepare for strategy call', owner: 'team', stage: 0, dueInDays: 2 },
  ]
  const hasBusiness = i.business_status.startsWith('Registered')
  if (hasBusiness && (i.goals.includes('business_credit') || i.goals.includes('funding'))) {
    tasks.push({ title: 'Upload your business formation documents and EIN letter', details: 'Articles of organization or incorporation, and the IRS letter confirming your EIN.', owner: 'client', stage: 0, dueInDays: 7 })
  }
  return tasks
}
