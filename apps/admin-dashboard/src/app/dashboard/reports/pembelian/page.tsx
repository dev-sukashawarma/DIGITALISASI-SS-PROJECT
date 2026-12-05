import { Suspense } from 'react'
import { Spinner } from '@suka/design-system'
import { LaporanPembelianView } from '@/components/laporanPembelian/LaporanPembelianView'

// useSearchParams (tab aktif) wajib dibungkus Suspense agar build produksi lolos.
export default function LaporanPembelianPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-12"><Spinner /></div>}>
      <LaporanPembelianView />
    </Suspense>
  )
}
