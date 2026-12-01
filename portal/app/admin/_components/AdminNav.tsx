'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/admin', label: 'Today', icon: '⚡' },
  { href: '/admin/leads', label: 'Leads', icon: '🎯' },
  { href: '/admin/clients', label: 'Clients', icon: '🏈' },
  { href: '/admin/curricula', label: 'Curricula', icon: '📚' },
  { href: '/admin/campaigns', label: 'Campaigns', icon: '📣' },
  { href: '/admin/marketing', label: 'Marketing', icon: '✨' },
  { href: '/admin/insights', label: 'Insights', icon: '📈' },
  { href: '/admin/settings', label: 'Settings', icon: '⚙️' },
]

export function AdminNav() {
  const path = usePathname()
  const on = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href))
  return (
    <nav className="admin-nav" aria-label="Admin">
      <div className="wrap">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={on(l.href) ? 'page' : undefined}>
            <span aria-hidden="true">{l.icon}</span>{l.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
