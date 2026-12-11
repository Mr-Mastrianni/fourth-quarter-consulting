import type { Metadata } from 'next'
import { CALENDLY_URL, MARKETING_URL } from '@/lib/config'
import { ComebackRun } from './ComebackRun'
import './game.css'

export const metadata: Metadata = { title: 'The Comeback Run' }

// Admin-only preview: app/admin/layout.tsx runs requireAdmin() before this page renders.
export default function GamePage() {
  return <ComebackRun bookUrl={CALENDLY_URL || `${MARKETING_URL}/#booking`} startUrl="/start" />
}
