'use client'

import { PageHeader } from '@/components/ui'
import { FluktuasiHargaTab } from '@/components/laporanPembelian/FluktuasiHargaTab'

// Isi tab sama persis dengan admin-dashboard (Laporan Pembelian › Fluktuasi Harga),
// dijaga laporanPembelian.parity.test.ts.
export default function HargaPage() {
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title="Fluktuasi Harga Bahan"
        description="Bahan yang harga PO terbarunya berubah dibanding PO sebelumnya."
      />
      <FluktuasiHargaTab />
    </div>
  )
}
