import type { Metadata } from 'next'
import Link from 'next/link'
import { fmtDate } from '@/components/Timeline'
import { aiReady } from '@/lib/ai'
import { CALENDLY_URL, isDemo } from '@/lib/config'
import { emailReady } from '@/lib/email'
import { getSettings, LEAD_STATUSES, listCampaigns, listLeads } from '@/lib/leads'
import { STAGES } from '@/lib/stages'
import { Hero, SetupNotice, Stat } from '../_components/ui'
import { Compose } from './Compose'

export const metadata: Metadata = { title: 'Campaigns' }

export default async function CampaignsPage() {
  const [{ ready, campaigns }, { leads }, settings] = await Promise.all([listCampaigns(), listLeads(), getSettings()])
  const optedIn = leads.filter((l) => l.marketing_consent && l.email).length
  const sentTotal = campaigns.reduce((n, c) => n + c.sent_count, 0)
  const tags = [...new Set(leads.flatMap((l) => l.tags))].sort()
  const mailOn = isDemo || emailReady()

  return (
    <>
      <Hero eyebrow="Campaigns" title="Make some noise." fill="money">
        <div className="hero-stats">
          <Stat n={optedIn} label="leads on your email list" tone="green" />
          <Stat n={campaigns.length} label="campaigns sent" />
          <Stat n={sentTotal} label="emails delivered" />
        </div>
      </Hero>
      <div className="wrap page">
        {!ready ? <SetupNotice /> : (
          <div className="grid detail-grid">
            <section className="panel">
              <h2>New email blast</h2>
              {!mailOn && <p className="pill red" style={{ whiteSpace: 'normal' }}>Email is not connected yet. Add RESEND_API_KEY and EMAIL_FROM in Vercel.</p>}
              {!settings.mailing_address && <p className="pill gold" style={{ whiteSpace: 'normal' }}>Add your mailing address in <Link href="/admin/settings">Settings</Link> before sending.</p>}
              <Compose
                statuses={LEAD_STATUSES.map((s) => ({ id: s.id, name: s.name }))}
                stages={STAGES.map((s) => ({ id: s.id, name: `${s.id + 1}. ${s.name}` }))}
                tags={tags}
                aiOn={isDemo || aiReady()}
                calendly={CALENDLY_URL}
              />
            </section>
            <aside className="grid" style={{ alignContent: 'start' }}>
              <section className="panel">
                <h2>Sent</h2>
                {campaigns.length ? (
                  <ul className="plain">
                    {campaigns.map((c) => (
                      <li key={c.id}>
                        <span><strong>{c.subject}</strong><br /><span className="small muted">{c.name} · {c.audience.group === 'leads' ? 'Leads' : 'Clients'} · {fmtDate(c.sent_at ?? c.created_at)}</span></span>
                        <span className={`pill ${c.failed_count ? 'red' : 'green'}`}>{c.sent_count}{c.failed_count ? ` / ${c.failed_count} failed` : ''}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="empty">Your first campaign will show up here.</p>}
              </section>
              <section className="panel note-card">
                <strong>Keep it legal and landing in inboxes</strong>
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>Only people who agreed to hear from you are included.</li>
                  <li>Every email gets your address and a one-click unsubscribe.</li>
                  <li>No promises of score jumps, deletions or approvals.</li>
                  <li>The free email plan sends about 100 a day. Upgrade Resend if your list is bigger.</li>
                </ul>
              </section>
            </aside>
          </div>
        )}
      </div>
    </>
  )
}
