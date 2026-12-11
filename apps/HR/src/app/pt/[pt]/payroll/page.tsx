import { notFound } from 'next/navigation'
import { HalamanPayroll } from '@/components/halaman/HalamanPayroll'
import { ptDariSegmen } from '@/lib/entitas'

export default async function PayrollPtPage({ params }: { params: Promise<{ pt: string }> }) {
  const { pt } = await params
  const kode = ptDariSegmen(pt)
  if (!kode) notFound()
  return <HalamanPayroll ptKode={kode} />
}
