/**
 * The Comeback Run: rules for a single-player credit board game against three bots.
 * Pure game state and rules, no rendering. Scores are simulated for learning only.
 */

export type Level = 1 | 2 | 3 | 4
export type Mode = 'rookie' | 'pro' | 'hof'
export type SpaceType = 'corner' | 'acc' | 'play' | 'pay' | 'err' | 'coll' | 'pull' | 'med' | 'cosign'
export type AccKey = 'secured' | 'builder' | 'auth' | 'store' | 'rewards' | 'auto' | 'student' | 'mortgage' | 'biz'
export type Reason = 'mine' | 'bal' | 'old' | 'dup' | 'paid' | 'ok'

export type Space = { name: string; sub?: string; type: SpaceType; acc?: AccKey; unlock?: Level; side: Level }
export type ReportError = { line: string; reason: Reason; level: Level; found: boolean; filed: boolean; fixed: boolean }

export type Player = {
  id: string; name: string; color: string; bot: boolean; habit?: string
  pos: number; lap: number; cash: number; bal: number; lim: number; acc: AccKey[]
  onTime: number; late: number; coll: number; inq: number; age: number
  errs: ReportError[]; autopay: boolean; start: number; startUtil: number
}

export type Option = { label: string; sub?: string; main?: boolean; run: () => void }
export type GameEvent = {
  tag: string; title: string; text: string; options: Option[]
  talk?: string; coach?: string; line?: ReportError; cta?: boolean; timer?: number
}

export const LEVEL_NAMES = ['', 'Rookie', 'Starter', 'Pro', 'Veteran'] as const
export const SIDE_NAMES = ['', 'Q1 Starting Out', 'Q2 Building', 'Q3 Pressure', 'Q4 The Big Ones'] as const
export const SIDE_COLORS = ['', '#8fb9f0', '#3f7fd9', '#ff5a4e', '#2fae63'] as const

export const ACCOUNTS: Record<AccKey, { name: string; kind: 'card' | 'loan'; fee: number; limit: number; min: number; talk: string }> = {
  secured: { name: 'Secured Card', kind: 'card', fee: 50, limit: 300, min: 0, talk: 'A secured card uses your own deposit as the limit. It is one of the safest ways to start or rebuild.' },
  builder: { name: 'Credit-Builder Loan', kind: 'loan', fee: 60, limit: 0, min: 0, talk: 'A credit-builder loan holds the money in savings while you pay it. Every on-time payment builds history.' },
  auth: { name: 'Authorized User', kind: 'card', fee: 0, limit: 1000, min: 0, talk: "Being added to someone else's card can add its history to your report, good or bad. Pick someone who pays on time." },
  store: { name: 'Store Card', kind: 'card', fee: 0, limit: 500, min: 0, talk: 'Store cards are easy to get but often have low limits and high rates, so small balances push utilization up fast.' },
  rewards: { name: 'Rewards Card', kind: 'card', fee: 0, limit: 1500, min: 600, talk: 'Better cards ask for a better score. A higher limit also lowers your utilization if you keep balances small.' },
  auto: { name: 'Auto Loan', kind: 'loan', fee: 150, limit: 0, min: 620, talk: 'An installment loan adds to your credit mix. Lenders price the rate off your score, so a few points can mean real money.' },
  student: { name: 'Student Loan', kind: 'loan', fee: 80, limit: 0, min: 0, talk: 'Student loans count as installment credit. Paying them on time builds history like any other loan.' },
  mortgage: { name: 'Mortgage', kind: 'loan', fee: 300, limit: 0, min: 680, talk: 'Mortgage lenders look hard at payment history, debt and score. This is where the whole comeback pays off.' },
  biz: { name: 'Business Line', kind: 'card', fee: 100, limit: 4000, min: 660, talk: 'A big limit used lightly keeps utilization low. A big limit maxed out does the opposite.' },
}

const RAW: Omit<Space, 'side'>[] = [
  { name: 'Kickoff', sub: 'Statement Day', type: 'corner' },
  { name: 'Secured Card', type: 'acc', acc: 'secured' },
  { name: 'Playbook', type: 'play' },
  { name: 'Credit-Builder Loan', type: 'acc', acc: 'builder' },
  { name: 'Authorized User', type: 'acc', acc: 'auth' },
  { name: 'Payday', type: 'pay' },
  { name: 'Halftime Review', sub: 'Free report', type: 'corner' },
  { name: 'Store Card', type: 'acc', acc: 'store' },
  { name: 'Error Found', type: 'err', unlock: 2 },
  { name: 'Rewards Card', type: 'acc', acc: 'rewards' },
  { name: 'Playbook', type: 'play' },
  { name: 'Auto Loan', type: 'acc', acc: 'auto', unlock: 2 },
  { name: 'The Bureau Desk', sub: 'Disputes', type: 'corner' },
  { name: 'Collection Agency', type: 'coll', unlock: 3 },
  { name: 'Hard Pull', type: 'pull', unlock: 3 },
  { name: 'Medical Bill', type: 'med', unlock: 3 },
  { name: 'Co-Sign Request', type: 'cosign', unlock: 3 },
  { name: 'Playbook', type: 'play' },
  { name: 'Fourth Quarter HQ', sub: 'Coaching', type: 'corner' },
  { name: 'Student Loan', type: 'acc', acc: 'student' },
  { name: 'Error Found', type: 'err', unlock: 2 },
  { name: 'Mortgage', type: 'acc', acc: 'mortgage', unlock: 4 },
  { name: 'Payday', type: 'pay' },
  { name: 'Business Line', type: 'acc', acc: 'biz', unlock: 4 },
]
export const SPACES: Space[] = RAW.map((s, i) => ({ ...s, side: (i < 6 ? 1 : i < 12 ? 2 : i < 18 ? 3 : 4) as Level }))

export const REASONS: Record<Reason, string> = {
  mine: 'Not mine', bal: 'Wrong balance', old: 'Older than 7 years', dup: 'Duplicate', paid: 'Paid but shown unpaid', ok: "It's accurate",
}

const ERRORS: Omit<ReportError, 'found' | 'filed' | 'fixed'>[] = [
  { line: 'Collection · Apex Recovery · $412 · You never had an account with them.', reason: 'mine', level: 1 },
  { line: 'Store Card · Balance $2,300 · You paid it down to $300 last month.', reason: 'bal', level: 2 },
  { line: 'Auto Loan · Same lender, same account, listed two times.', reason: 'dup', level: 2 },
  { line: 'Late payment · Reported 8 years ago · Still listed.', reason: 'old', level: 3 },
  { line: 'Medical bill · Paid in full · Shows as unpaid.', reason: 'paid', level: 3 },
  { line: '30-day late · Last spring · You did pay that month late.', reason: 'ok', level: 3 },
]

type Card = { level: Level; title: string; text: string; options: [string, (p: Player) => void][]; talk: string }
const PLAYBOOK: Card[] = [
  { level: 1, title: 'Car trouble', text: 'Your car needs a $200 repair.', options: [['Pay with cash', (p) => payCash(p, 200)], ['Put it on a card', (p) => spend(p, 200)]], talk: 'Using cash keeps balances low. Card spending is fine if you pay the statement in full.' },
  { level: 1, title: 'Bonus check', text: 'Your job pays a $150 bonus.', options: [['Pay down your card', (p) => { const x = Math.min(150, p.bal); p.bal -= x; p.cash += 150 - x }], ['Save it', (p) => { p.cash += 150 }]], talk: 'Paying a balance down before the statement closes lowers the utilization that gets reported.' },
  { level: 1, title: 'Concert tickets', text: 'Your friends want you to come. Tickets are $120.', options: [['Skip it this time', () => {}], ['Buy them on a card', (p) => spend(p, 120)]], talk: "Not every choice is about credit. Just know how you'll pay the statement before you swipe." },
  { level: 2, title: 'Limit increase', text: 'Your card company offers a higher limit with no hard pull.', options: [['Accept it', (p) => { p.lim += 500 }], ['Decline', () => {}]], talk: "A higher limit with the same balance lowers utilization. It only helps if you don't spend more." },
  { level: 2, title: 'Holiday shopping', text: 'Gifts for the family come to $350.', options: [['Pay cash', (p) => payCash(p, 350)], ['Put it on a card', (p) => spend(p, 350)]], talk: 'Keeping balances under about 30% of your limits is a common rule of thumb. Lower is better.' },
  { level: 3, title: 'Checkout offer', text: '"Open our store card and save 20% today!"', options: [['No thanks', () => {}], ['Apply and save $40', (p) => { p.cash += 40; p.inq += 1 }]], talk: 'Each new credit application can add a hard inquiry. Small discounts rarely beat the hit.' },
  { level: 3, title: 'Old card', text: 'You never use your oldest card. Close it?', options: [['Keep it open', () => {}], ['Close it', (p) => { p.lim = Math.max(0, p.lim - 500); p.age = Math.max(0, p.age - 1) }]], talk: 'Closing an old card removes its limit, which can raise utilization. Keeping it open usually helps.' },
  { level: 4, title: 'Rate shopping', text: 'You compare auto loan rates with 3 lenders in one week.', options: [['Compare them', (p) => { p.inq += 1; p.cash += 100 }], ['Take the first offer', () => {}]], talk: 'For the same type of loan, scoring models usually treat several checks in a short window as one.' },
]

const BOTS = [
  { id: 'max', name: 'Maxed Out', color: '#ff5a4e', habit: 'Keeps high balances and maxes cards' },
  { id: 'min', name: 'Minimum Only', color: '#b48cff', habit: 'Only pays the minimum' },
  { id: 'apply', name: 'Applies for Everything', color: '#2fae63', habit: 'Constantly applies for new credit' },
]

export function spend(p: Player, x: number) { if (p.lim > 0) p.bal += x; else p.cash -= x }
export function payCash(p: Player, x: number) { if (p.cash >= x) p.cash -= x; else spend(p, x) }

export function scoreOf(p: Player): number {
  const total = p.onTime + p.late || 1
  const pay = 192 * (p.onTime / total) - 30 * p.coll
  const u = p.lim ? p.bal / p.lim : 0.5
  const util = u <= 0.1 ? 165 : u <= 0.3 ? 140 : u <= 0.5 ? 100 : u <= 0.75 ? 60 : 25
  const age = 83 * Math.min(1, p.age / 8)
  const cards = p.acc.some((a) => ACCOUNTS[a].kind === 'card'), loans = p.acc.some((a) => ACCOUNTS[a].kind === 'loan')
  const mix = cards && loans ? 55 : cards || loans ? 30 : 0
  const newCredit = Math.max(0, 55 - 12 * p.inq)
  const errs = p.errs.filter((e) => !e.fixed && e.reason !== 'ok').length * 22
  return Math.round(Math.max(300, Math.min(850, 300 + pay + util + age + mix + newCredit - errs)))
}
export const utilOf = (p: Player) => (p.lim ? Math.round((p.bal / p.lim) * 100) : 0)
export function healthOf(p: Player): { label: string; pct: number } {
  const open = p.errs.filter((e) => !e.fixed && e.reason !== 'ok').length + p.coll
  const pct = Math.max(10, 100 - open * 22 - p.late * 4)
  return { label: pct >= 80 ? 'Strong' : pct >= 55 ? 'Fair' : 'Weak', pct }
}

function player(id: string, name: string, color: string, bot: boolean, o: Partial<Player>): Player {
  return { id, name, color, bot, pos: 0, lap: 0, cash: 450, bal: 180, lim: 300, acc: [], onTime: 5, late: 2, coll: 1, inq: 1, age: 2, errs: [], autopay: false, start: 0, startUtil: 0, ...o }
}

export type Rolled = { a: number; b: number; path: number[]; passedKickoff: boolean }

/** One game. Mutates in place; the view re-reads it after every call. */
export class Game {
  me: Player
  bots: Player[]
  mode: Mode
  hints: boolean
  over = false
  fixed = 0
  lessons = new Set<string>()
  log: string[] = []
  event: GameEvent | null = null
  unlock: Level | null = 1
  private seen = new Set<string>()
  private disputeStart = 0
  /** Called with the bots' moves so the view can animate them before the next turn. */
  onBots: (moves: { id: string; path: number[] }[]) => void = () => {}

  constructor(mode: Mode = 'rookie') {
    this.mode = mode
    this.hints = mode !== 'hof'
    const hard = mode !== 'rookie'
    this.me = player('me', 'You', '#f2c14e', false, { cash: hard ? 300 : 450, acc: ['secured'] })
    const pool = ERRORS.filter((e) => e.reason !== 'ok')
    const start = [pool[0], pool[1], ...(hard ? [pool[3]] : [])]
    this.me.errs = start.map((e) => ({ ...e, found: false, filed: false, fixed: false }))
    this.bots = BOTS.map((b) => player(b.id, b.name, b.color, true, { habit: b.habit, cash: 400, bal: 300, lim: 500, acc: ['store'], onTime: 4, late: 2, coll: 1, age: 3 }))
    for (const p of [this.me, ...this.bots]) { p.start = scoreOf(p); p.startUtil = utilOf(p) }
  }

  get level(): Level { return Math.min(4, this.me.lap + 1) as Level }
  get all() { return [this.me, ...this.bots] }

  dismissUnlock(after?: () => void) { this.unlock = null; if (after) after(); else this.idle() }

  private talk(t: string) { this.lessons.add(t); return t }
  private coach(key: string, t: string) {
    if (!this.hints || this.seen.has(key)) return undefined
    this.seen.add(key); return t
  }
  private say(e: GameEvent) { this.event = e }
  private result(text: string, talk: string | undefined, next: () => void) {
    this.say({ tag: 'Result', title: 'What happened', text, talk: talk && this.talk(talk), options: [{ label: 'Continue', main: true, run: next }] })
  }

  idle() {
    if (this.over) return this.end()
    this.say({ tag: 'Your move', title: `Quarter ${this.level}: ${LEVEL_NAMES[this.level]}`, text: 'Roll the dice to move. Pass Kickoff to finish the quarter.', options: [],
      coach: this.coach('roll', 'Every space teaches one thing. Land, decide, and watch your simulated score react.') })
  }

  /** Rolls for the player. The view animates the path, then calls land(). */
  roll(): Rolled {
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6)
    const path: number[] = []
    let pos = this.me.pos, passed = false
    for (let i = 0; i < a + b; i++) { pos = (pos + 1) % 24; if (pos === 0) passed = true; path.push(pos) }
    this.me.pos = pos
    this.event = null
    return { a, b, path, passedKickoff: passed }
  }

  afterMove(passed: boolean) { if (passed) this.statement(() => this.land()); else this.land() }

  private statement(next: () => void) {
    const p = this.me
    p.lap++
    const q = Math.min(4, p.lap) as Level
    const done = () => {
      p.age += 1
      if (p.lap % 2 === 0) p.inq = Math.max(0, p.inq - 1)
      p.errs.forEach((e) => { if (e.filed && !e.fixed) { e.fixed = true; this.fixed++ } })
      if (p.lap >= 4) { this.over = true; this.botsTurn(() => this.end()); return }
      this.unlock = (p.lap + 1) as Level
      this.event = null
      this.pendingAfterUnlock = next
    }
    if (p.bal <= 0 || p.autopay) {
      const due = p.bal
      if (due > 0) { const x = Math.min(p.cash, due); p.cash -= x; p.bal -= x }
      p.onTime++
      return this.say({ tag: 'Statement Day', title: `Quarter ${q} closes`, text: due > 0 ? `Autopay paid $${due - p.bal} of your $${due} statement on time.` : 'No balance due. On-time month recorded.', options: [{ label: 'Continue', main: true, run: done }] })
    }
    const opts: Option[] = [{ label: `Pay in full ($${p.bal})`, sub: 'Balance to zero, on-time payment', main: true, run: () => {
      const x = Math.min(p.cash, p.bal); p.cash -= x; p.bal -= x; p.onTime++
      this.result('On time and balance cleared. That helps payment history and utilization.', 'Payment history is the biggest single factor in most scores. One on-time payment at a time.', done)
    } }]
    if (q >= 2) opts.push({ label: 'Pay the minimum ($25)', sub: 'On time, but the balance stays and grows', run: () => {
      p.cash -= 25; p.bal = Math.round((p.bal - 25) * 1.2); p.onTime++
      this.result('On time, which protects your history. But interest grew the balance, so utilization stays high.', 'The minimum keeps you current. The leftover balance keeps costing interest and keeps utilization up.', done)
    } })
    opts.push({ label: 'Pay late', sub: 'Keep the cash for now', run: () => {
      p.late++; p.bal += 35
      this.result('A late payment was reported and a $35 fee added.', 'A payment 30 or more days late can be reported and can stay on a report for up to 7 years.', done)
    } })
    this.say({ tag: 'Statement Day', title: `Quarter ${q} closes`, text: `Your card statement is $${p.bal}. You have $${p.cash} cash.`, options: opts,
      coach: this.coach('stmt', 'Statement Day hits every time you pass Kickoff. Paying on time is the habit that matters most.') })
  }
  pendingAfterUnlock: (() => void) | null = null

  private land() {
    const s = SPACES[this.me.pos], q = this.level, p = this.me
    const fin = () => this.botsTurn(() => this.idle())
    if (s.unlock && s.unlock > q) return this.say({ tag: 'Preview', title: s.name, text: `This is a Quarter ${s.unlock} space. It's safe for now. You'll face it at the ${LEVEL_NAMES[s.unlock]} level.`, options: [{ label: 'Got it', main: true, run: fin }],
      coach: this.coach('lock', 'Grey spaces unlock in later quarters, one new idea at a time.') })
    switch (s.type) {
      case 'acc': return this.account(s.acc!, fin)
      case 'play': return this.playbook(fin)
      case 'err': return this.errorFound(fin)
      case 'corner': return this.corner(p.pos, fin)
      case 'pay': { const x = q >= 3 ? 200 : 150; p.cash += x
        return this.say({ tag: 'Payday', title: 'Payday', text: `You earned $${x}. Cash is a cushion that keeps you from leaning on cards.`, options: [{ label: 'Collect', main: true, run: fin }] }) }
      case 'coll': return this.say({ tag: 'Pressure', title: 'Collection Agency', text: 'An old $150 phone bill went to collections.', options: [
        { label: 'Pay it ($150)', main: true, run: () => { payCash(p, 150); this.result('Paid. The collection now shows as paid, which lenders view better than unpaid.', 'A collection can stay on a report for up to 7 years from the original late date, even after it is paid. Newer scoring models may ignore paid collections.', fin) } },
        { label: 'Ignore it', run: () => { p.coll++; this.result('The collection stays open and keeps weighing on your score.', 'Unpaid collections can lead to more calls, lawsuits and a lower score. Check that the debt is actually yours first.', fin) } }] })
      case 'pull': return this.say({ tag: 'Pressure', title: 'Hard Pull', text: 'A furniture store offers instant financing on a $600 couch.', options: [
        { label: 'Save up instead', main: true, run: () => this.result('No new inquiry. Your score is unchanged.', 'Waiting and paying cash avoids both the inquiry and the debt.', fin) },
        { label: 'Apply', run: () => { p.inq++; spend(p, 600); p.lim += 800; if (!p.acc.includes('store')) p.acc.push('store'); this.result('Approved. New inquiry, new account and a $600 balance.', 'Hard inquiries can stay on your report for 2 years. Several in a short time can make lenders cautious.', fin) } }] })
      case 'med': return this.say({ tag: 'Pressure', title: 'Medical Bill', text: 'You got a $300 emergency room bill.', options: [
        { label: 'Call and set a payment plan', main: true, run: () => { payCash(p, 100); this.result('You paid $100 now and set a plan for the rest. Nothing goes to collections.', 'Many providers offer payment plans or financial help if you call before the bill is sent to collections.', fin) } },
        { label: 'Ignore it', run: () => { p.coll++; this.result('It went to collections.', 'Ignored bills are the most common path to a collection account.', fin) } }] })
      case 'cosign': { const r = this.bots[Math.floor(Math.random() * 3)]
        return this.say({ tag: 'Deal', title: `${r.name} needs a co-signer`, text: `${r.name} asks you to co-sign a $1,000 loan.`, options: [
          { label: 'Politely say no', main: true, run: () => this.result('Your report stays yours alone.', 'Saying no to co-signing protects your credit and often the friendship.', fin) },
          { label: 'Co-sign', run: () => { if (r.id !== 'apply' || Math.random() < 0.6) { p.late++; this.result(`${r.name} missed a payment, and it showed up on your report too.`, 'Co-signing makes you fully responsible. Their late payments become your late payments.', fin) } else { p.onTime++; this.result(`${r.name} paid on time this month. You got lucky.`, 'Co-signing makes you fully responsible for the debt. Only do it if you could pay it all yourself.', fin) } } }] }) }
    }
  }

  private account(a: AccKey, fin: () => void) {
    const A = ACCOUNTS[a], p = this.me, sc = scoreOf(p)
    if (p.acc.includes(a)) return this.say({ tag: 'Account', title: A.name, text: "You already have this account. It's aging nicely, which helps your score over time.", options: [{ label: 'Continue', main: true, run: fin }] })
    if (A.min && sc < A.min) return this.say({ tag: 'Account', title: A.name, text: `Lenders want a ${A.min} score for this one. You're at ${sc}. Keep building and come back.`, talk: this.talk('Better products ask for a better score. That is why the comeback matters.'), options: [{ label: 'Continue', main: true, run: fin }] })
    this.say({ tag: 'Account', title: `Open a ${A.name}?`, text: `${A.fee ? `Costs $${A.fee}.` : 'No fee.'} ${A.limit ? `Adds a $${A.limit.toLocaleString()} limit.` : 'Adds an installment loan to your mix.'}`,
      coach: this.coach('acc', 'Accounts are what you collect. Holding them builds age, and a mix of cards and loans helps.'),
      options: [
        { label: 'Open account', main: true, sub: this.level >= 3 && a !== 'auth' ? 'Adds one hard inquiry' : undefined, run: () => {
          if (p.cash < A.fee) return this.result(`Not enough cash. You need $${A.fee}.`, undefined, fin)
          p.cash -= A.fee; p.lim += A.limit; p.acc.push(a); if (a !== 'auth') p.inq++
          this.result(`${A.name} opened.`, A.talk, fin)
        } },
        { label: 'Pass', run: fin }] })
  }

  private playbook(fin: () => void) {
    const pool = PLAYBOOK.filter((c) => c.level <= this.level)
    const c = pool[Math.floor(Math.random() * pool.length)]
    this.say({ tag: 'Playbook card', title: c.title, text: c.text, options: c.options.map(([label, fx], i) => ({ label, main: i === 0, run: () => { fx(this.me); this.result('Done.', c.talk, fin) } })) })
  }

  private errorFound(fin: () => void) {
    const p = this.me
    let e = p.errs.find((x) => !x.found)
    if (!e) {
      const pool = ERRORS.filter((x) => x.level <= this.level && !p.errs.some((y) => y.line === x.line))
      if (!pool.length) return this.say({ tag: 'Report', title: 'All clear', text: "You've reviewed every line. Nothing new to dispute.", options: [{ label: 'Continue', main: true, run: fin }] })
      e = { ...pool[Math.floor(Math.random() * pool.length)], found: false, filed: false, fixed: false }
      p.errs.push(e)
    }
    e.found = true
    this.dispute(e, fin)
  }

  private dispute(e: ReportError, fin: () => void) {
    const q = this.level
    let keys: Reason[] = q <= 1 ? ['mine', 'bal'] : q === 2 ? ['mine', 'bal', 'dup'] : ['mine', 'bal', 'old', 'dup', 'paid', 'ok']
    if (!keys.includes(e.reason)) keys[keys.length - 1] = e.reason
    keys = [...new Set(keys)]
    this.disputeStart = Date.now()
    this.say({ tag: 'Dispute mini-game', title: 'Choose the correct dispute reason', text: "What's the best reason to dispute this item?", line: e, timer: this.mode === 'hof' ? 10 : undefined,
      coach: this.coach('disp', 'Read the line carefully and pick the reason that fits. Getting the reason right is what wins disputes.'),
      options: keys.map((k) => ({ label: REASONS[k], run: () => {
        const slow = this.mode === 'hof' && Date.now() - this.disputeStart > 10_000
        if (k === e.reason && !slow) {
          if (k === 'ok') return this.result("Correct. This one is accurate, so it stays. You can't dispute true information away, but you can outweigh it with on-time payments.", 'Under the FCRA you can dispute inaccurate, incomplete or unverifiable items. Accurate, current items stay.', fin)
          e.filed = true
          return this.result("Dispute filed with the right reason. The bureau investigates, and you'll see the result at the Bureau Desk or after your next Statement Day.", "Bureaus generally must investigate a dispute within 30 days and fix or delete what can't be verified.", fin)
        }
        this.result(`${slow ? 'Too slow for Hall of Fame. ' : 'Not quite. '}The right reason was "${REASONS[e.reason]}". You can retry at the Bureau Desk.`, 'A clear, specific dispute reason with proof gets better results than a vague one.', fin)
      } })) })
  }

  private corner(i: number, fin: () => void) {
    const p = this.me
    if (i === 6) {
      const e = p.errs.find((x) => !x.found)
      if (e) { e.found = true; return this.say({ tag: 'Halftime Review', title: 'You pulled your free report', text: 'You found something wrong on it.', talk: this.talk('You can check your reports from each bureau for free at AnnualCreditReport.com.'),
        options: [{ label: 'Dispute it now', main: true, run: () => this.dispute(e, fin) }, { label: 'Later', run: fin }] }) }
      return this.say({ tag: 'Halftime Review', title: 'Report looks clean', text: 'Nothing new on your report this time.', options: [{ label: 'Continue', main: true, run: fin }] })
    }
    if (i === 12) {
      const res = p.errs.filter((e) => e.filed && !e.fixed); res.forEach((e) => { e.fixed = true; this.fixed++ })
      const open = p.errs.filter((e) => e.found && !e.filed && !e.fixed && e.reason !== 'ok')
      const n = res.length
      if (open.length) return this.say({ tag: 'The Bureau Desk', title: n ? `${n} dispute${n > 1 ? 's' : ''} resolved` : 'File a dispute', text: `${n ? 'Errors removed from your report. ' : ''}You have ${open.length} open item${open.length > 1 ? 's' : ''} to file.`,
        options: [{ label: 'File one now', main: true, run: () => this.dispute(open[0], fin) }, { label: 'Later', run: fin }] })
      return this.say({ tag: 'The Bureau Desk', title: n ? `${n} error${n > 1 ? 's' : ''} removed` : 'Nothing to file', text: n ? 'Your score went up because inaccurate items came off your report.' : 'Find errors at Halftime Review or on Error Found spaces first.', options: [{ label: 'Continue', main: true, run: fin }] })
    }
    if (i === 18) return this.say({ tag: 'Fourth Quarter HQ', title: 'Coaching session', text: 'A coach looks at your game and offers one move.', cta: true, options: [
      { label: 'Turn on autopay', sub: 'Statements are paid from cash, on time', main: true, run: () => { p.autopay = true; this.result("Autopay is on. You won't miss another due date.", 'Autopay for at least the minimum is the simplest way to never pay late.', fin) } },
      { label: 'Pay $100 off the card', run: () => { const x = Math.min(100, p.bal, p.cash); p.bal -= x; p.cash -= x; this.result(`Balance down by $${x}.`, 'Lower balances mean lower utilization.', fin) } }] })
    fin()
  }

  private botsTurn(next: () => void) {
    const moves: { id: string; path: number[] }[] = []
    for (const b of this.bots) {
      const r = 2 + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6)
      const path: number[] = []
      for (let i = 0; i < r; i++) { b.pos = (b.pos + 1) % 24; path.push(b.pos); if (b.pos === 0) this.botStatement(b) }
      moves.push({ id: b.id, path })
      const s = SPACES[b.pos]
      let msg = `${b.name} moved to ${s.name}`
      if (s.type === 'acc' && !b.acc.includes(s.acc!) && (b.id === 'apply' || Math.random() < 0.4) && scoreOf(b) >= ACCOUNTS[s.acc!].min) {
        const A = ACCOUNTS[s.acc!]; b.acc.push(s.acc!); b.lim += A.limit; b.inq++
        if (b.id === 'apply' && A.limit) b.bal += Math.round(A.limit * 0.5)
        msg += ' and opened it'
      }
      if (s.type === 'play' || s.type === 'pull') {
        const x = b.id === 'max' ? Math.round(b.lim * 0.35) : b.id === 'min' ? 200 : 120
        b.bal += x
        if (b.id === 'apply') { b.inq++; msg += ' and applied for more credit' } else msg += ` and charged $${x}`
      }
      if (s.type === 'pay') b.cash += 150
      this.log.unshift(msg)
    }
    this.log = this.log.slice(0, 4)
    this.event = null
    this.afterBots = next
    this.onBots(moves)
  }
  afterBots: (() => void) | null = null

  private botStatement(b: Player) {
    b.lap++
    if (b.id === 'max') { b.cash -= 25; b.bal = Math.round((b.bal - 25) * 1.2); b.onTime++ }
    else if (b.id === 'min') { b.cash -= 25; b.bal = Math.round((b.bal - 25) * 1.25); b.onTime++ }
    else if (b.cash >= b.bal) { b.cash -= b.bal; b.bal = 0; b.onTime++ } else b.late++
    b.age++
    if (b.id !== 'apply' || b.lap % 2 === 0) b.inq = Math.max(0, b.inq - 1)
  }

  end() { this.over = true; this.event = null }

  /** Final standings, best first. */
  standings() { return [...this.all].sort((x, y) => scoreOf(y) - scoreOf(x)) }
}

export const UNLOCKS: Record<Level, string[]> = {
  1: ['Score and cash are live', 'Two starter accounts nearby', 'Statement Day: pay on time or late'],
  2: ['Utilization meter unlocked', '"Pay the minimum" is now an option', 'Halftime Review can reveal report errors', 'Disputes: 3 reasons'],
  3: ['Hard inquiries now count on screen', 'Collections, medical bills, co-sign deals', 'Disputes: 6 reasons, including the 7-year rule'],
  4: ['Auto loan, mortgage and business line need a minimum score', 'Credit mix and age bonuses', 'Last quarter. Finish strong.'],
}
