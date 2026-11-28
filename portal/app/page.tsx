import Link from 'next/link'
import { Goo } from '@/components/Goo'
import { LiquidText } from '@/components/LiquidText'
import { Shield } from '@/components/Shield'
import { isDemo } from '@/lib/config'
import './start/onboarding.css'

export default function Home() {
  return (
    <div className="ob dark">
      <Goo palette="money" />
      <main className="ob-stage">
        <section className="ob-card ob-intro" style={{ maxWidth: 720 }}>
          <Shield size={110} />
          <h1 className="big h1"><LiquidText text="Client" /> <LiquidText text="Portal" fill="money" /></h1>
          <p className="lead">Your stage, your next steps, everything we have done together, and lessons that make you sharper with money and credit.</p>
          <div className="cta-row">
            <Link className="btn btn-book pulse" href="/start">Start onboarding</Link>
            <Link className="btn btn-ghost" href="/login">Client sign in</Link>
          </div>
          {isDemo && (
            <p className="small" style={{ color: '#9fb2d0', margin: 0 }}>
              Demo: <Link href="/portal" style={{ color: '#fff' }}>client view</Link> · <Link href="/admin" style={{ color: '#fff' }}>admin view</Link>
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
