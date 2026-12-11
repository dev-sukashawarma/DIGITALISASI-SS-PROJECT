import { notFound } from 'next/navigation'
import { HalamanKaryawan } from '@/components/halaman/HalamanKaryawan'
import { ptDariSegmen } from '@/lib/entitas'

export default async function KaryawanPtPage({ params }: { params: Promise<{ pt: string }> }) {
  const { pt } = await params
  const kode = ptDariSegmen(pt)
  if (!kode) notFound()
  return <HalamanKaryawan ptKode={kode} />
}
