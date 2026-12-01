import { TopBar } from '@/components/TopBar'
import { requireAdmin } from '@/lib/auth'
import '../portal/portal.css'
import '../portal/paths.css'
import './admin.css'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <>
      <TopBar links={[{ href: '/admin', label: 'Clients' }, { href: '/admin/curricula', label: 'Curricula' }, { href: '/start', label: 'Onboarding' }]} />
      <main>{children}</main>
    </>
  )
}
