'use client'

import { useAuth } from '@suka/auth'
import { Loader2 } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { FormPengajuanRefund } from '@/components/refund/FormPengajuanRefund'

export default function BuatReturPage() {
  const { outletStaff } = useAuth()
  const outletId = outletStaff?.outlet_id

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-xs">Memuat data...</p>
        </div>
      </div>
    )
  }

  if (!outletId) {
    return (
      <AppLayout>
        <div className="min-h-[60vh] flex items-center justify-center bg-suka-canvas px-6 text-center">
          <p className="text-xs font-bold text-suka-text-muted">
            Akun ini tidak terhubung ke outlet mana pun untuk mengajukan retur bahan.
          </p>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Ajukan Retur Bahan"
          subtitle="Input berat timbangan & bukti foto untuk klaim ganti fisik"
          backHref="/stok/refund"
          backLabel="Kembali ke Retur & Refund"
          actions={<UserAvatarDropdown />}
        />

        <div className="max-w-xl mx-auto px-4 sm:px-5 py-4">
          <FormPengajuanRefund outletId={outletId} />
        </div>
      </div>
    </AppLayout>
  )
}
