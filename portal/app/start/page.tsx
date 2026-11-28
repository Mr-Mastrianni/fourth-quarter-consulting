import type { Metadata } from 'next'
import { CALENDLY_URL } from '@/lib/config'
import { Onboarding } from './Onboarding'
import './onboarding.css'

export const metadata: Metadata = { title: 'Get started' }

export default async function StartPage({ searchParams }: { searchParams: Promise<{ missing?: string; ref?: string; email?: string }> }) {
  const { missing, ref, email } = await searchParams
  const referral = ref && /^[a-z0-9]{4,16}$/i.test(ref) ? ref.toLowerCase() : undefined
  const initialEmail = email && email.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.toLowerCase() : undefined
  return <Onboarding calendlyUrl={CALENDLY_URL} missing={missing === '1'} referral={referral} initialEmail={initialEmail} />
}
