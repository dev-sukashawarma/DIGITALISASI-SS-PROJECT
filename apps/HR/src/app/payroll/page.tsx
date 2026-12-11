'use client'

import { HalamanPayroll } from '@/components/halaman/HalamanPayroll'
import { ENTITAS_SPB_KODE } from '@/lib/entitas'

export default function PayrollPage() {
  return <HalamanPayroll ptKode={ENTITAS_SPB_KODE} />
}
