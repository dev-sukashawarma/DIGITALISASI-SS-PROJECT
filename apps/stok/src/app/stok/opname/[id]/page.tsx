import { OpnameDetail } from '@/components/stok/OpnameDetail'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'

export default async function OpnameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Detail Opname Stok"
          backHref="/stok/opname"
          backLabel="Kembali ke Riwayat Opname"
        />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
          <OpnameDetail opnameId={id} />
        </div>
      </div>
    </AppLayout>
  )
}
