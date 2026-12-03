import { LedgerDetail } from '@/components/stok/LedgerDetail'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'

export default async function LedgerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Detail Pergerakan Stok"
          backHref="/stok/ledger"
          backLabel="Kembali ke Ledger"
        />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
          <LedgerDetail ledgerId={id} />
        </div>
      </div>
    </AppLayout>
  )
}
