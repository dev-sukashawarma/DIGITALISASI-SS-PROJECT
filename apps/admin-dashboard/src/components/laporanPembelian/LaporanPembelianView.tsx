'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { PageHeader } from '@/components/ui'
import { PengeluaranTab } from './PengeluaranTab'
import { FluktuasiHargaTab } from './FluktuasiHargaTab'

const TAB = [
  { id: 'pengeluaran', label: 'Pengeluaran' },
  { id: 'harga', label: 'Fluktuasi Harga' },
] as const

type TabId = (typeof TAB)[number]['id']

export function LaporanPembelianView() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const aktif: TabId = params.get('tab') === 'harga' ? 'harga' : 'pengeluaran'

  function pilih(id: TabId) {
    const q = new URLSearchParams(params.toString())
    if (id === 'pengeluaran') q.delete('tab')
    else q.set('tab', id)
    const s = q.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title="Laporan Pembelian"
        description="Realisasi pembelian bahan baku dari supplier ke Gudang Pusat dan pergerakan harganya."
      />

      <div role="tablist" className="inline-flex gap-1 p-1 rounded-2xl bg-suka-cream border border-suka-gray-200">
        {TAB.map(t => (
          <button
            key={t.id}
            role="tab"
            aria-selected={aktif === t.id}
            onClick={() => pilih(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              aktif === t.id ? 'bg-white text-suka-brown shadow-sm' : 'text-suka-gray-500 hover:text-suka-brown'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {aktif === 'pengeluaran' ? <PengeluaranTab /> : <FluktuasiHargaTab />}
    </div>
  )
}
