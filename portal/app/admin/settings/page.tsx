import type { Metadata } from 'next'
import { ActionForm } from '@/components/ActionForm'
import { aiModel, aiReady } from '@/lib/ai'
import { agentModel } from '@/lib/agent/run'
import { websiteReady, websiteWhere } from '@/lib/agent/website'
import { CALENDLY_URL, isDemo, SITE_URL } from '@/lib/config'
import { emailReady } from '@/lib/email'
import { getSettings, listLeads } from '@/lib/leads'
import { CopyButton } from '../_components/CopyButton'
import { Hero, SetupNotice } from '../_components/ui'
import { addAdmin, changeMyPassword, listAdmins, removeAdmin, saveSettings, setUserPassword } from './actions'
import { requireAdmin } from '@/lib/auth'
import { SignInLink } from './SignInLink'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const [s, { ready }, admins, me] = await Promise.all([getSettings(), listLeads(), listAdmins(), requireAdmin()])
  const checks = [
    { name: 'Database (Supabase)', on: !isDemo, fix: 'Add the Supabase URL and publishable key in Vercel.' },
    { name: 'Command-center tables', on: ready, fix: 'Run portal-command-center.sql in the Supabase SQL Editor.' },
    { name: 'Server key for onboarding and the website form', on: !!(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY), fix: 'Add SUPABASE_SECRET_KEY in Vercel as Sensitive.' },
    { name: 'Email sending (Resend)', on: emailReady(), fix: 'Add RESEND_API_KEY and EMAIL_FROM in Vercel.' },
    { name: `Marketing assistant (OpenRouter, ${aiModel()})`, on: aiReady(), fix: 'Add OPENROUTER_API_KEY in Vercel as Sensitive, then redeploy. Optional: OPENROUTER_MODEL to pick a different model.' },
    { name: `Admin assistant (OpenRouter, ${agentModel()})`, on: aiReady(), fix: 'Uses the same OPENROUTER_API_KEY. Optional: OPENROUTER_AGENT_MODEL to pick a different model. Run 0004_assistant.sql in Supabase for Undo and Approve.' },
    { name: 'Assistant can edit the website (GitHub)', on: websiteReady(), fix: `Create a GitHub fine-grained token for the fourth-quarter-consulting repo with Contents: Read and write, and add it in Vercel as GITHUB_TOKEN (Sensitive). Edits are committed to ${websiteWhere()}.` },
    { name: 'Booking link (Calendly)', on: !!CALENDLY_URL, fix: 'Add NEXT_PUBLIC_CALENDLY_URL in Vercel.' },
  ]
  const snippet = `<form action="${SITE_URL}/api/leads" method="post">
  <input name="name" placeholder="Your name" required>
  <input name="email" type="email" placeholder="Email" required>
  <input name="phone" type="tel" placeholder="Phone (optional)">
  <select name="interest">
    <option>Personal credit</option><option>Business credit</option><option>Funding</option>
  </select>
  <textarea name="message" placeholder="What are you working on?"></textarea>
  <label><input type="checkbox" name="consent"> Send me credit tips and offers by email. Unsubscribe anytime.</label>
  <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
  <button>Get my free consultation</button>
</form>`

  return (
    <>
      <Hero eyebrow="Settings" title="Under the hood." />
      <div className="wrap page grid g2">
        <section className="panel">
          <h2>Connections</h2>
          <ul className="plain">
            {checks.map((c) => (
              <li key={c.name}>
                <span><strong>{c.name}</strong>{!c.on && <><br /><span className="small muted">{c.fix}</span></>}</span>
                <span className={`pill ${c.on ? 'green' : 'gold'}`}>{c.on ? '✓ On' : 'Needs setup'}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Email footer</h2>
          {!ready && !isDemo ? <SetupNotice /> : (
            <ActionForm action={saveSettings} submit="Save" reset={false}>
              <p className="small muted" style={{ margin: 0 }}>The law (CAN-SPAM) requires a real postal address on every marketing email. This shows at the bottom of each campaign.</p>
              <label className="field">Business name<input className="input" name="business_name" defaultValue={s.business_name} required maxLength={160} /></label>
              <label className="field">Mailing address<input className="input" name="mailing_address" defaultValue={s.mailing_address ?? ''} required maxLength={300} /></label>
              <label className="field">Replies go to<input className="input" name="reply_to" type="email" defaultValue={s.reply_to ?? ''} maxLength={200} /></label>
            </ActionForm>
          )}
        </section>

        <section className="panel" id="team">
          <div className="panel-head"><h2>Team admins</h2><span className="pill">{admins.length}</span></div>
          <ul className="plain">
            {admins.map((a) => (
              <li key={a.id}>
                <span><strong>{a.full_name ?? a.email}</strong>{a.full_name && <><br /><span className="small muted">{a.email}</span></>}</span>
                {a.id === me.userId ? <span className="pill green">You</span> : (
                  <ActionForm action={removeAdmin} submit="Remove" className="inline-form ghost" reset={false} confirm={`Remove admin access for ${a.email}?`}>
                    <input type="hidden" name="id" value={a.id} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          <ActionForm action={addAdmin} submit="Make admin">
            <label className="field">Add a team member by email<input className="input" name="email" type="email" required maxLength={200} placeholder="teammate@email.com" /></label>
            <p className="small muted" style={{ margin: 0 }}>Admins can see every client and lead. If they have never signed in, they get an invite email.</p>
          </ActionForm>
          <hr />
          <h3 className="tpl-group">Can&apos;t get the sign-in email?</h3>
          <p className="small muted">Make a one-time sign-in link for any teammate or client and text it to them. It skips email entirely, so email limits don&apos;t matter.</p>
          <SignInLink />
          <hr />
          <h3 className="tpl-group">Set someone&apos;s password</h3>
          <p className="small muted">Give a teammate or client a password so they can sign in with email and password. Tell them the password privately (in person or by phone).</p>
          <ActionForm action={setUserPassword} submit="Set password">
            <label className="field">Their email<input className="input" name="email" type="email" required maxLength={200} /></label>
            <label className="field">New password (8 or more characters)<input className="input" name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" /></label>
          </ActionForm>
          <hr />
          <h3 className="tpl-group">Change your own password</h3>
          <ActionForm action={changeMyPassword} submit="Save my password">
            <label className="field">New password<input className="input" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
            <label className="field">Type it again<input className="input" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
          </ActionForm>
        </section>

        <section className="panel" id="form" style={{ gridColumn: '1 / -1' }}>
          <div className="panel-head"><h2>Website lead form</h2><CopyButton text={snippet} label="Copy code" /></div>
          <p className="small muted">Paste this on any page of fourthquarterconsulting.net (or ask me to wire it into the contact section). Every submission lands on your Leads board as New with a follow-up for today. After sending, visitors return to your site with <code>?thanks=1</code>.</p>
          <pre className="code">{snippet}</pre>
        </section>
      </div>
    </>
  )
}
