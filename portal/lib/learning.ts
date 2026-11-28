export type Flashcard = { front: string; back: string }
export type QuizQuestion = { q: string; options: string[]; answer: number; why: string }
export type Module = {
  id: string
  title: string
  blurb: string
  minutes: number
  /** Stage this lesson matters most for, so the portal can suggest it at the right time. */
  stage: number
  fill: 'liquid' | 'money'
  lesson: string[]
  cards: Flashcard[]
  quiz: QuizQuestion[]
}

/** A quiz passes at this score or better. */
export const PASS_SCORE = 80

export const MODULES: Module[] = [
  {
    id: 'credit-basics',
    title: 'Credit Score Basics',
    blurb: 'What a score is made of, and the three bureaus that keep it.',
    minutes: 6,
    stage: 0,
    fill: 'liquid',
    lesson: [
      'A FICO score runs from 300 to 850. Lenders use it to guess how likely you are to pay on time.',
      'Three bureaus keep your credit file: Equifax, Experian and TransUnion. Each can hold slightly different data, so each can give a different score.',
      'Five things build a FICO score: payment history (35%), amounts owed (30%), length of history (15%), new credit (10%) and credit mix (10%).',
      'You can pull your reports from all three bureaus for free at AnnualCreditReport.com. Checking your own credit is a soft inquiry and never hurts your score.',
      'A hard inquiry happens when you apply for credit. It can lower your score a few points for a short time.',
    ],
    cards: [
      { front: 'FICO score range', back: '300 to 850' },
      { front: 'Biggest factor in a FICO score', back: 'Payment history, about 35%' },
      { front: 'Second biggest factor', back: 'Amounts owed (utilization), about 30%' },
      { front: 'The three credit bureaus', back: 'Equifax, Experian and TransUnion' },
      { front: 'Where to get free credit reports', back: 'AnnualCreditReport.com' },
      { front: 'Soft vs. hard inquiry', back: 'Soft: you or a pre-screen checks, no score impact. Hard: you apply for credit, small temporary dip.' },
    ],
    quiz: [
      {
        q: 'Which factor carries the most weight in a FICO score?',
        options: ['Credit mix', 'Payment history', 'New credit', 'Length of history'],
        answer: 1,
        why: 'Payment history is about 35% of the score. One late payment can outweigh a lot of good habits.',
      },
      {
        q: 'Checking your own credit report will…',
        options: ['Lower your score a few points', 'Not affect your score at all', 'Raise your score', 'Freeze your credit'],
        answer: 1,
        why: 'Checking your own credit is a soft inquiry. It never affects your score.',
      },
      {
        q: 'Why can your score differ between bureaus?',
        options: ['Each bureau may hold different data about you', 'Scores are random', 'Only one bureau is official', 'Bureaus round differently'],
        answer: 0,
        why: 'Not every lender reports to all three bureaus, so each file can differ.',
      },
      {
        q: 'What is the free, official site for your credit reports?',
        options: ['FreeCreditScore.com', 'AnnualCreditReport.com', 'Your bank app only', 'There is no free option'],
        answer: 1,
        why: 'AnnualCreditReport.com is the official free source for all three bureau reports.',
      },
      {
        q: 'About how much of a FICO score is "amounts owed"?',
        options: ['10%', '15%', '30%', '50%'],
        answer: 2,
        why: 'Amounts owed, mostly your utilization, is about 30% of the score.',
      },
    ],
  },
  {
    id: 'utilization',
    title: 'Mastering Utilization',
    blurb: 'The fastest lever you control: how much of your limits you use.',
    minutes: 5,
    stage: 3,
    fill: 'money',
    lesson: [
      'Utilization is your card balances divided by your card limits. A $300 balance on a $1,000 limit is 30%.',
      'Lower is better. Staying under 30% is a common rule of thumb, and people with top scores often stay under 10%.',
      'Both numbers count: your overall utilization and the utilization on each single card.',
      'Most card issuers report your balance on the statement closing date, not the due date. Paying before the statement closes can lower what gets reported.',
      'Utilization has no memory in most scoring models. When balances drop, your score can recover as soon as the new balances are reported.',
    ],
    cards: [
      { front: 'Utilization formula', back: 'Total card balances ÷ total card limits' },
      { front: '$450 balance on a $1,500 limit', back: '30% utilization' },
      { front: 'Common utilization target', back: 'Under 30%, and under 10% for top scores' },
      { front: 'When balances usually get reported', back: 'On the statement closing date' },
      { front: 'Does per-card utilization matter?', back: 'Yes. One maxed card can hurt even if your overall rate is low.' },
      { front: 'How fast does utilization recover?', back: 'Usually as soon as lower balances are reported' },
    ],
    quiz: [
      {
        q: 'You owe $200 on a card with a $2,000 limit. What is your utilization?',
        options: ['2%', '10%', '20%', '200%'],
        answer: 1,
        why: '$200 ÷ $2,000 = 10%.',
      },
      {
        q: 'When do most issuers report your balance to the bureaus?',
        options: ['On the due date', 'On the statement closing date', 'Once a year', 'Only when you are late'],
        answer: 1,
        why: 'The balance on your statement closing date is usually what gets reported.',
      },
      {
        q: 'Which is better for your score?',
        options: ['One card at 90%, others at 0%', 'All cards around 8%', 'Both are the same', 'Closing unused cards'],
        answer: 1,
        why: 'Per-card utilization matters, so spreading low balances beats one maxed card.',
      },
      {
        q: 'Closing an old unused card usually…',
        options: ['Raises your utilization', 'Lowers your utilization', 'Has no effect', 'Removes late payments'],
        answer: 0,
        why: 'Closing a card removes its limit, so the same balances become a higher percentage.',
      },
      {
        q: 'After you pay a card down, how long until the score can improve?',
        options: ['7 years', 'Usually once the new balance reports', '2 years', 'Never'],
        answer: 1,
        why: 'Most scoring models look at your current reported balance, so the change can show quickly.',
      },
    ],
  },
  {
    id: 'your-rights',
    title: 'Disputes & Your Rights',
    blurb: 'How the law protects you, and how honest disputes work.',
    minutes: 7,
    stage: 2,
    fill: 'liquid',
    lesson: [
      'The Fair Credit Reporting Act (FCRA) gives you the right to dispute information on your report that is inaccurate or incomplete.',
      'When you dispute, the bureau generally has 30 days to investigate and must fix or remove information it cannot verify.',
      'Most negative items, like late payments and collections, can stay on your report for up to 7 years. A Chapter 7 bankruptcy can stay up to 10 years.',
      'Accurate, timely information cannot legally be forced off your report. Anyone who promises to remove accurate items is overpromising.',
      'Under the Credit Repair Organizations Act, a credit repair company cannot charge you before the promised services are fully performed.',
    ],
    cards: [
      { front: 'FCRA', back: 'Fair Credit Reporting Act: your right to accurate credit reports and to dispute errors' },
      { front: 'How long a bureau usually has to investigate a dispute', back: 'About 30 days' },
      { front: 'How long most negative items can stay', back: 'Up to 7 years' },
      { front: 'Chapter 7 bankruptcy', back: 'Can stay up to 10 years' },
      { front: 'Can accurate negative items be removed by law?', back: 'No. Disputes are for inaccurate, incomplete or unverifiable items.' },
      { front: 'CROA', back: 'Credit Repair Organizations Act: no charging before services are fully performed' },
    ],
    quiz: [
      {
        q: 'What can you dispute under the FCRA?',
        options: ['Any item you do not like', 'Inaccurate or incomplete information', 'Only bankruptcies', 'Only your name and address'],
        answer: 1,
        why: 'The FCRA covers information that is inaccurate or incomplete.',
      },
      {
        q: 'How long does a bureau generally have to investigate a dispute?',
        options: ['5 days', '30 days', '6 months', 'No limit'],
        answer: 1,
        why: 'Bureaus generally have 30 days to complete their investigation.',
      },
      {
        q: 'How long can most late payments stay on your report?',
        options: ['1 year', '3 years', 'Up to 7 years', 'Forever'],
        answer: 2,
        why: 'Most negative items can be reported for up to 7 years.',
      },
      {
        q: 'If a bureau cannot verify a disputed item, it must…',
        options: ['Keep it anyway', 'Fix or remove it', 'Charge you a fee', 'Add a second copy'],
        answer: 1,
        why: 'Information that cannot be verified must be corrected or deleted.',
      },
      {
        q: 'A company says it will remove accurate late payments for an upfront fee. That is…',
        options: ['Standard practice', 'A red flag', 'Required by law', 'Only legal in some states'],
        answer: 1,
        why: 'Accurate items cannot be forced off, and the CROA bans charging before services are performed.',
      },
    ],
  },
  {
    id: 'business-credit',
    title: 'Business Credit 101',
    blurb: 'Build a credit file for your business, separate from you.',
    minutes: 7,
    stage: 4,
    fill: 'money',
    lesson: [
      'Business credit lives with separate bureaus: Dun & Bradstreet, Experian Business and Equifax Business.',
      'Lenders want a real business: a registered entity, an EIN from the IRS (free), a business bank account, and a business address and phone number.',
      'A D-U-N-S number from Dun & Bradstreet is free and starts your D&B file.',
      'Vendor accounts with net-30 terms that report to the business bureaus are a common way to build your first business tradelines.',
      'Dun & Bradstreet\'s PAYDEX score runs from 1 to 100. An 80 means you pay on time, and paying early can push it higher.',
    ],
    cards: [
      { front: 'The three main business credit bureaus', back: 'Dun & Bradstreet, Experian Business and Equifax Business' },
      { front: 'EIN', back: 'Employer Identification Number, free from the IRS' },
      { front: 'D-U-N-S number', back: 'A free ID from Dun & Bradstreet that starts your business credit file' },
      { front: 'Net-30', back: 'Vendor terms where you pay within 30 days of the invoice' },
      { front: 'PAYDEX range', back: '1 to 100. 80 means paying on time.' },
      { front: 'Why a separate business bank account?', back: 'It keeps finances separate and shows lenders a real, organized business.' },
    ],
    quiz: [
      {
        q: 'Which is a business credit bureau?',
        options: ['TransUnion', 'Dun & Bradstreet', 'The IRS', 'Your state DMV'],
        answer: 1,
        why: 'Dun & Bradstreet is a business bureau. TransUnion is mostly a consumer bureau.',
      },
      {
        q: 'How much does an EIN cost from the IRS?',
        options: ['Free', '$99', '$250', 'Depends on revenue'],
        answer: 0,
        why: 'An EIN is free when you apply directly with the IRS.',
      },
      {
        q: 'A PAYDEX score of 80 means…',
        options: ['Paying 30 days late', 'Paying on time', 'Paying 80 days early', 'No payment history'],
        answer: 1,
        why: 'A PAYDEX of 80 means bills are paid on time. Higher means early.',
      },
      {
        q: 'What do net-30 vendor accounts help you do?',
        options: ['Skip having an EIN', 'Build business tradelines', 'Remove personal late payments', 'Avoid taxes'],
        answer: 1,
        why: 'Vendors that report on-time payments build your business credit file.',
      },
      {
        q: 'Which helps a business look fundable?',
        options: ['Using your personal account for everything', 'A business bank account and address', 'No phone number', 'Changing names often'],
        answer: 1,
        why: 'Lenders look for a separate, consistent, established business identity.',
      },
    ],
  },
  {
    id: 'funding-ready',
    title: 'Becoming Funding Ready',
    blurb: 'What lenders check, and how to walk in prepared.',
    minutes: 6,
    stage: 6,
    fill: 'liquid',
    lesson: [
      'Most lenders look at your personal credit, time in business, revenue and recent bank statements.',
      'Have your documents ready: business formation papers, EIN letter, recent bank statements, tax returns and a short plan for the money.',
      'Each application can mean a hard inquiry. Plan the order of your applications instead of applying everywhere at once.',
      'Borrow with a purpose. Know what the money will do and how it will be repaid before you apply.',
      'After funding, on-time payments keep both your personal and business credit growing for the next round.',
    ],
    cards: [
      { front: 'Four things most lenders check', back: 'Personal credit, time in business, revenue and bank statements' },
      { front: 'Core funding documents', back: 'Formation papers, EIN letter, bank statements, tax returns, use-of-funds plan' },
      { front: 'Why plan your application order?', back: 'Each application can add a hard inquiry' },
      { front: 'Use-of-funds plan', back: 'What the money is for and how it gets repaid' },
      { front: 'After you are funded', back: 'Pay on time to set up the next, larger round' },
    ],
    quiz: [
      {
        q: 'Which is NOT usually part of a funding review?',
        options: ['Bank statements', 'Time in business', 'Your favorite color', 'Personal credit'],
        answer: 2,
        why: 'Lenders focus on credit, time in business, revenue and cash flow.',
      },
      {
        q: 'Why not apply to ten lenders on the same day without a plan?',
        options: ['It is illegal', 'Each can add a hard inquiry', 'Lenders share one application', 'It always guarantees approval'],
        answer: 1,
        why: 'Unplanned applications stack hard inquiries and can hurt approvals.',
      },
      {
        q: 'A use-of-funds plan explains…',
        options: ['What the money is for and how it gets repaid', 'Your credit score', 'Your EIN', 'Your business name'],
        answer: 0,
        why: 'Lenders want to see purpose and a path to repayment.',
      },
      {
        q: 'What keeps you ready for the next round after funding?',
        options: ['Missing a payment', 'On-time payments', 'Closing all accounts', 'Changing banks monthly'],
        answer: 1,
        why: 'On-time payments grow both personal and business credit.',
      },
    ],
  },
]

export const moduleById = (id: string) => MODULES.find((m) => m.id === id)
