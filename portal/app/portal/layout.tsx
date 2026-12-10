import { PreviewBar } from '@/components/PreviewBar'
import { TopBar } from '@/components/TopBar'
import './portal.css'
import './study.css'
import './paths.css'

export const dynamic = 'force-dynamic'

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar links={[{ href: '/portal', label: 'My plan' }, { href: '/portal/disputes', label: 'Disputes' }, { href: '/portal/paths', label: 'Paths' }, { href: '/portal/learn', label: 'Learn' }]} />
      <PreviewBar />
      <main>{children}</main>
    </>
  )
}
