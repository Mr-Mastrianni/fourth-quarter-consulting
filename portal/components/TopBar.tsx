import Link from 'next/link'
import { Shield } from './Shield'
import { isDemo } from '@/lib/config'

export function TopBar({ links, current, signOut = true }: { links: { href: string; label: string }[]; current?: string; signOut?: boolean }) {
  return (
    <>
      {isDemo && <div className="demo-bar">Demo mode: sample data only. Nothing you enter is saved.</div>}
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="brand"><Shield size={34} /><span>Fourth Quarter</span></Link>
          <nav aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={current === l.href ? 'page' : undefined}>{l.label}</Link>
            ))}
            {signOut && !isDemo && (
              <form action="/auth/signout" method="post" style={{ display: 'contents' }}>
                <button className="link" style={{ color: '#d6e0f0', padding: '8px 14px', textDecoration: 'none', fontWeight: 700, fontSize: 15 }}>Sign out</button>
              </form>
            )}
          </nav>
        </div>
      </header>
    </>
  )
}
