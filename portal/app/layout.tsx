import { LinkCatcher } from '@/components/LinkCatcher'
import type { Metadata, Viewport } from 'next'
import { Anton, Inter } from 'next/font/google'
import './globals.css'

const anton = Anton({ weight: '400', subsets: ['latin'], variable: '--font-anton', display: 'swap' })
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Client Portal · Fourth Quarter Consulting', template: '%s · Fourth Quarter' },
  description: 'Your plan, your progress and your learning, all in one place.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: '#0b2350' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anton.variable} ${inter.variable}`}>
      <body><LinkCatcher />{children}</body>
    </html>
  )
}
