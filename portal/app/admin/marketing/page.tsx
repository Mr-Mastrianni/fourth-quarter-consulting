import type { Metadata } from 'next'
import Link from 'next/link'
import { aiReady } from '@/lib/ai'
import { isDemo, SITE_URL } from '@/lib/config'
import { listClientSummaries } from '@/lib/data'
import { referralCodes } from '@/lib/leads'
import { CopyButton } from '../_components/CopyButton'
import { Hero } from '../_components/ui'
import { Assistant } from './Assistant'
import { TEMPLATES } from './templates'

export const metadata: Metadata = { title: 'Marketing' }

const PLAYBOOK = [
  { icon: '🤝', title: 'Client referrals', body: 'Your best leads. Every client has a personal link. Ask at every win (a deletion, a score jump, an approval).', action: { href: '#referrals', label: 'See referral links' } },
  { icon: '🏡', title: 'Referral partners', body: 'Realtors, loan officers, car dealers, tax preparers and business coaches meet people who need credit help every week. Aim for 2 partner coffees a week.', action: { href: '#write', label: 'Write a partner message' } },
  { icon: '📍', title: 'Google Business Profile', body: 'Post weekly, answer every review, and add photos. Local search is how most people find a credit consultant.', action: { href: 'https://business.google.com', label: 'Open Google Business', external: true } },
  { icon: '🎤', title: 'Free workshops', body: 'Host a "Credit and Funding 101" at a library, church, chamber of commerce or SBA / SCORE event. Collect sign-ups with a consent checkbox, then import the list.', action: { href: '/admin/leads', label: 'Import sign-ups' } },
  { icon: '📱', title: 'Social content', body: 'Teach in public: myths, quick tips, your story. Put your onboarding link in your bio so leads land straight in your pipeline.', action: { href: '#write', label: 'Write a post' } },
  { icon: '🌐', title: 'Your website form', body: 'Every form on fourthquarterconsulting.net can drop leads straight onto your board with a follow-up set for today.', action: { href: '/admin/settings#form', label: 'Get the form code' } },
]

export default async function MarketingPage() {
  const [clients, codes] = await Promise.all([listClientSummaries(), referralCodes()])
  const active = clients.filter((c) => c.status === 'active' && codes[c.id])
  const on = isDemo || aiReady()

  return (
    <>
      <Hero eyebrow="Marketing" title="Fill the pipeline." fill="money">
        <p className="lead" style={{ color: '#b8c8e2', maxWidth: 640, margin: '6px 0 0' }}>Write posts, emails and scripts in seconds, and work the lead sources that actually convert, without buying lists or spamming anyone.</p>
      </Hero>
      <div className="wrap page grid">
        <section className="panel" id="write">
          <div className="panel-head"><h2>✨ Marketing assistant</h2><span className={`pill ${on ? 'green' : 'gold'}`}>{on ? 'On' : 'Needs API key'}</span></div>
          <Assistant on={on} />
        </section>

        <section className="panel">
          <h2>Where to find leads</h2>
          <div className="playbook">
            {PLAYBOOK.map((p) => (
              <article key={p.title} className="play">
                <span className="play-ico" aria-hidden="true">{p.icon}</span>
                <strong>{p.title}</strong>
                <p className="small muted">{p.body}</p>
                {p.action.external
                  ? <a className="link small" href={p.action.href} target="_blank" rel="noopener noreferrer">{p.action.label} ↗</a>
                  : <Link className="link small" href={p.action.href}>{p.action.label} →</Link>}
              </article>
            ))}
          </div>
          <p className="small muted" style={{ marginBottom: 0 }}>Skip bought lists and scraped contacts. They tank email deliverability, and cold texting people who did not opt in can break the TCPA, with fines per message.</p>
        </section>

        <section className="panel" id="referrals">
          <div className="panel-head"><h2>Client referral links</h2><span className="pill">{active.length}</span></div>
          {active.length ? (
            <ul className="plain">
              {active.map((c) => {
                const link = `${SITE_URL}/start?ref=${codes[c.id]}`
                return (
                  <li key={c.id}>
                    <span><strong>{c.full_name}</strong><br /><span className="small muted">{link}</span></span>
                    <CopyButton text={link} label="Copy link" />
                  </li>
                )
              })}
            </ul>
          ) : <p className="empty">Referral links appear here after the command-center setup runs. Clients also see their own link in their portal.</p>}
        </section>

        <section className="panel">
          <h2>Templates</h2>
          <p className="small muted">Swap the {'{curly}'} parts, then paste into a text or email.</p>
          <div className="templates">
            {TEMPLATES.map((g) => (
              <div key={g.group}>
                <h3 className="tpl-group">{g.group}</h3>
                {g.items.map((t) => (
                  <details key={t.title} className="tpl">
                    <summary>{t.title}</summary>
                    <p>{t.text}</p>
                    <CopyButton text={t.text} />
                  </details>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
