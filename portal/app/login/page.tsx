import type { Metadata } from 'next'
import Link from 'next/link'
import { Goo } from '@/components/Goo'
import { LiquidText } from '@/components/LiquidText'
import { Shield } from '@/components/Shield'
import { safeNext } from '@/lib/safe-next'
import '../start/onboarding.css'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams
  return (
    <div className="ob dark">
      <Goo palette="blue" />
      <header className="ob-top">
        <a href="https://fourthquarterconsulting.net" className="brand"><Shield size={34} /><span>Fourth Quarter</span></a>
      </header>
      <main className="ob-stage">
        <section className="ob-card" style={{ maxWidth: 520 }}>
          <span className="eyebrow">Client portal</span>
          <h1 className="big h2" style={{ marginBottom: 10 }}><LiquidText text="Welcome Back." /></h1>
          <p className="lead">Sign in with your password, or get a one-time code by email.</p>
          <LoginForm next={safeNext(sp.next)} error={sp.error ? 'That sign-in link expired or was already used. Sign in with your password, or request a new link.' : undefined} />
          <p className="small" style={{ marginTop: 22, color: '#9fb2d0' }}>New here? <Link href="/start" style={{ color: '#fff', fontWeight: 700 }}>Start your onboarding</Link></p>
        </section>
      </main>
    </div>
  )
}
