import { TopBar } from '@/components/TopBar'
import './portal.css'
import './study.css'

export const dynamic = 'force-dynamic'

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar links={[{ href: '/portal', label: 'My plan' }, { href: '/portal/learn', label: 'Learn' }]} />
      <main>{children}</main>
    </>
  )
}
