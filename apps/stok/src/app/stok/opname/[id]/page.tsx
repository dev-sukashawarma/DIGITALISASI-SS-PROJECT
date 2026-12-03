import { OpnameDetail } from '@/components/stok/OpnameDetail'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'

export default async function OpnameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Detail Opname Stok"
          subtitle="Ringkasan hasil hitung fisik, toleransi selisih & analisa penyebab"
          backHref="/stok/opname"
          backLabel="Kembali ke Riwayat Opname"
          actions={<UserAvatarDropdown />}
        />
        <div className="w-full px-4 sm:px-5 py-4">
          <OpnameDetail opnameId={id} />
        </div>
      </div>
    </AppLayout>
  )
}
