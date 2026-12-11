'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const LINKS = [
  { href: '/admin', label: 'Today', icon: '⚡' },
  { href: '/admin/assistant', label: 'Assistant', icon: '🤖' },
  { href: '/admin/leads', label: 'Leads', icon: '🎯' },
  { href: '/admin/clients', label: 'Clients', icon: '🏈' },
  { href: '/admin/disputes', label: 'Disputes', icon: '✉️' },
  { href: '/admin/curricula', label: 'Curricula', icon: '📚' },
  { href: '/admin/campaigns', label: 'Campaigns', icon: '📣' },
  { href: '/admin/marketing', label: 'Marketing', icon: '✨' },
  { href: '/admin/insights', label: 'Insights', icon: '📈' },
  { href: '/admin/game', label: 'Game', icon: '🎲' },
  { href: '/admin/settings', label: 'Settings', icon: '⚙️' },
]

export function AdminNav() {
  const path = usePathname()
  const on = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href))
  const bar = useRef<HTMLDivElement>(null)
  // On phones the tabs scroll sideways; keep the current one in view.
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && bar.current) bar.current.scrollTo({ left: Math.max(0, el.offsetLeft - 16), behavior: 'smooth' })
  }, [path])
  return (
    <nav className="admin-nav" aria-label="Admin">
      <div className="wrap" ref={bar}>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={on(l.href) ? 'page' : undefined}>
            <span aria-hidden="true">{l.icon}</span>{l.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
