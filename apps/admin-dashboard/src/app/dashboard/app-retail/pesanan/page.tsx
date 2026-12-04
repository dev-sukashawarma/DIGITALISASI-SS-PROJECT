import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import {
  awalHariWibIso,
  kueriPengaturanTertahan,
  kueriPesananApp,
  kueriRefundPerlu,
  MENIT_TERTAHAN_BAWAAN,
} from '@/lib/appRetail/muatData'
import PesananAppView from './PesananAppView'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireRole(['owner', 'admin'])
  const db = createServiceClient()
  const retail = db.schema('retail')
  // Kueri pesanan/refund/pengaturan dibagi dengan alat Hermes app_retail_pesanan (lib/appRetail/muatData.ts).
  const [pesananRes, outletRes, refundPerluRes, refundSudahRes, pengaturanRes] = await Promise.all([
    kueriPesananApp(db, awalHariWibIso()).range(0, 499),
    db.from('outlets').select('id, name, phone').eq('app_enabled', true),
    kueriRefundPerlu(db, 'id, order_id, outlet_id, customer_id, nominal, dibuat_pada').range(0, 199),
    retail.from('refund_pesanan').select('id, order_id, outlet_id, nominal, catatan, diproses_pada')
      .eq('status', 'sudah').order('diproses_pada', { ascending: false }).range(0, 49),
    kueriPengaturanTertahan(db),
  ])
  const refundPerlu = (refundPerluRes.data ?? []) as unknown as {
    id: string; order_id: string; outlet_id: string; customer_id: string; nominal: number; dibuat_pada: string
  }[]
  const idPelanggan = [...new Set(refundPerlu.map((r) => r.customer_id))]
  const pelangganRes = idPelanggan.length
    ? await retail.from('customers').select('id, name, phone').in('id', idPelanggan)
    : { data: [] as { id: string; name: string | null; phone: string | null }[], error: null as { message: string } | null }

  return (
    <PesananAppView
      pesanan={pesananRes.data ?? []}
      outlets={outletRes.data ?? []}
      refundPerlu={refundPerlu}
      refundSudah={refundSudahRes.data ?? []}
      pelanggan={pelangganRes.data ?? []}
      menitTertahan={pengaturanRes.data?.menit_tertahan ?? MENIT_TERTAHAN_BAWAAN}
      galat={[pesananRes.error, outletRes.error, refundPerluRes.error, refundSudahRes.error, pengaturanRes.error, pelangganRes.error]
        .filter(Boolean).map((e) => e!.message)}
    />
  )
}
