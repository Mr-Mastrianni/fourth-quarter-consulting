import { TopBar } from '@/components/TopBar'
import { requireAdmin } from '@/lib/auth'
import '../portal/portal.css'
import './admin.css'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <>
      <TopBar links={[{ href: '/admin', label: 'Clients' }, { href: '/start', label: 'Onboarding' }]} />
      <main>{children}</main>
    </>
  )
}
