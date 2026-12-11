'use client'

import { HalamanKaryawan } from '@/components/halaman/HalamanKaryawan'
import { ENTITAS_SPB_KODE } from '@/lib/entitas'

export default function StaffPage() {
  return <HalamanKaryawan ptKode={ENTITAS_SPB_KODE} />
}
