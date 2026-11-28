import type { Metadata } from 'next'
import { Shield } from '@/components/Shield'
import { MARKETING_URL } from '@/lib/config'
import { verifyUnsubscribe } from '@/lib/unsubscribe'
import '../portal/portal.css'

export const metadata: Metadata = { title: 'Unsubscribe' }

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ e?: string; t?: string; done?: string; bad?: string }> }) {
  const { e = '', t = '', done, bad } = await searchParams
  const email = verifyUnsubscribe(e, t)
  return (
    <main className="hero dark" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <div className="panel" style={{ maxWidth: 460, textAlign: 'center', color: 'var(--ink)' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Shield size={56} /></div>
        {done ? (
          <><h2>You are unsubscribed</h2><p className="muted">You will not get marketing emails from Fourth Quarter Consulting anymore. Messages about your own account can still reach you.</p></>
        ) : bad || !email ? (
          <><h2>That link did not work</h2><p className="muted">Reply to any of our emails with &quot;unsubscribe&quot;, or email info@fourthquarterconsulting.net, and we will take you off the list.</p></>
        ) : (
          <>
            <h2>Unsubscribe?</h2>
            <p className="muted">Stop marketing emails to <strong>{email}</strong>.</p>
            <form method="post" action={`/api/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}&page=1`}>
              <button className="btn btn-book">Yes, unsubscribe me</button>
            </form>
          </>
        )}
        <p className="small" style={{ marginTop: 18, marginBottom: 0 }}><a href={MARKETING_URL}>fourthquarterconsulting.net</a></p>
      </div>
    </main>
  )
}
