'use client'

import { PageHeader } from '@/components/ui'
import { PengeluaranTab } from '@/components/laporanPembelian/PengeluaranTab'

// Isi tab sama persis dengan admin-dashboard (Laporan Pembelian › Pengeluaran),
// dijaga laporanPembelian.parity.test.ts.
export default function LaporanPembelianPage() {
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title="Belanja Bahan Baku"
        description="Nilai barang yang diterima dari supplier ke Gudang Pusat, per bulan, per bahan, dan per vendor."
      />
      <PengeluaranTab />
    </div>
  )
}
