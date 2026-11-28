import type { Metadata } from 'next'
import { CALENDLY_URL } from '@/lib/config'
import { Onboarding } from './Onboarding'
import './onboarding.css'

export const metadata: Metadata = { title: 'Get started' }

export default async function StartPage({ searchParams }: { searchParams: Promise<{ missing?: string }> }) {
  const { missing } = await searchParams
  return <Onboarding calendlyUrl={CALENDLY_URL} missing={missing === '1'} />
}
