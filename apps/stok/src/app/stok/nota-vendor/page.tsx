'use client'
import { useAuth } from '@suka/auth'
import { Loader2 } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { NotaVendorBoard } from '@/components/stok/NotaVendorBoard'
import { canLihatNotaVendor, canSahkanNotaVendor } from '@/lib/stok/approver'

export default function NotaVendorPage() {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold text-xs uppercase tracking-wider">Memuat…</p>
        </div>
      </div>
    )
  }

  if (!canLihatNotaVendor(role)) {
    return (
      <AppLayout>
        <div className="min-h-[60vh] flex items-center justify-center text-center px-6">
          <p className="text-xs font-bold text-suka-text-muted">
            Halaman ini untuk purchasing, kitchen, admin, owner, dan admin finance.
          </p>
        </div>
      </AppLayout>
    )
  }

  const bolehSahkan = canSahkanNotaVendor(role)

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Vendor & Penerimaan"
          subtitle="Cocokkan catatan terima crew dengan nota tagihan vendor (tgl 10, 20, akhir bulan)"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="vendor" />
        </PageHeader>

        <div className="max-w-4xl mx-auto px-4 sm:px-5 py-4 space-y-3">
          {!bolehSahkan && (
            <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Mode pantau — pengesahan &amp; penolakan hanya untuk purchasing, kitchen, dan admin.
            </p>
          )}
          <NotaVendorBoard bolehSahkan={bolehSahkan} />
        </div>
      </div>
    </AppLayout>
  )
}
