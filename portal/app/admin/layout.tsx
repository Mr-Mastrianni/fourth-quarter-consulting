import { TopBar } from '@/components/TopBar'
import { requireAdmin } from '@/lib/auth'
import { AdminNav } from './_components/AdminNav'
import '../portal/portal.css'
import '../portal/paths.css'
import './admin.css'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <>
      <TopBar links={[{ href: '/start', label: 'Onboarding' }, { href: '/portal', label: 'Client view' }]} />
      <AdminNav />
      <main>{children}</main>
    </>
  )
}
