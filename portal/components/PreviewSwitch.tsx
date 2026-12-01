'use client'

import { usePathname } from 'next/navigation'

export function PreviewSwitch({ options, current }: { options: { id: string; label: string }[]; current: string }) {
  const path = usePathname()
  return (
    <select className="preview-select" aria-label="Viewing as" value={current}
      onChange={(e) => { window.location.href = `/admin/preview?as=${encodeURIComponent(e.target.value)}&next=${encodeURIComponent(path.startsWith('/portal') ? path : '/portal')}` }}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  )
}
