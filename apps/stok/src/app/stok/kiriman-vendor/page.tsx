'use client'
import { useAuth } from '@suka/auth'
import { Loader2 } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { KirimanVendorBoard } from '@/components/stok/KirimanVendorBoard'
import { canLihatKirimanVendor } from '@/lib/stok/kirimanVendor'

export default function KirimanVendorPage() {
  const { outletStaff } = useAuth()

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

  if (!canLihatKirimanVendor(outletStaff.role)) {
    return (
      <AppLayout>
        <div className="min-h-[60vh] flex items-center justify-center text-center px-6">
          <p className="text-xs font-bold text-suka-text-muted">
            Halaman ini untuk kitchen, purchasing, admin, owner, admin finance, SPV, dan regional manager.
          </p>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Vendor & Penerimaan"
          subtitle="Rekap kiriman bahan baku per supplier dari surat jalan"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="vendor" />
        </PageHeader>

        <div className="max-w-4xl mx-auto px-4 sm:px-5 py-4">
          <KirimanVendorBoard />
        </div>
      </div>
    </AppLayout>
  )
}
