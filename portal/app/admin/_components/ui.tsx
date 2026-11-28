import Link from 'next/link'
import { LiquidText } from '@/components/LiquidText'

export function Hero({ eyebrow, title, fill, children }: { eyebrow: string; title: string; fill?: 'liquid' | 'money'; children?: React.ReactNode }) {
  return (
    <section className="hero dark" style={{ paddingBottom: 30 }}>
      <div className="wrap">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="big h1"><LiquidText text={title} fill={fill} /></h1>
        {children}
      </div>
    </section>
  )
}

export function Stat({ n, label, tone, href }: { n: number | string; label: string; tone?: 'red' | 'gold' | 'green'; href?: string }) {
  const body = (<><span className="stat-n">{n}</span><span className="small">{label}</span></>)
  const cls = `stat ${tone ? `stat-${tone}` : ''}`
  return href ? <Link href={href} className={`${cls} stat-link`}>{body}</Link> : <div className={cls}>{body}</div>
}

/** Shown when the command-center tables have not been created in Supabase yet. */
export function SetupNotice() {
  return (
    <div className="panel setup-panel">
      <h2>One quick setup step</h2>
      <p>This page needs the command-center tables. In Supabase, open <strong>SQL Editor</strong>, paste the file <code>portal-command-center.sql</code> from your project files, and press <strong>Run</strong>. It takes about five seconds and is safe to run twice.</p>
      <p className="small muted">Until then, everything else in the portal keeps working.</p>
    </div>
  )
}
