import type { SupabaseClient } from '@supabase/supabase-js'
import { jakartaDate } from '@/lib/ownerDashboardCache'
import { fetchAllPages } from '@/lib/fetchAllPages'
import {
  kueriPengaturanTertahan,
  kueriPesananApp,
  kueriRefundPerlu,
  MENIT_TERTAHAN_BAWAAN,
  muatDataVoucherApp,
  muatOutletAppDasar,
  muatPengamanOutletApp,
  muatRingkasanAppRetail,
} from '@/lib/appRetail/muatData'
import type { KonteksAppRetail, OutletNama, PesananApp, RefundPerluHermes, Voucher } from '../appRetail/tipe'

// Domain app_retail: SEMUA kueri lewat pemuat yang sama dengan layar App Retail
// (lib/appRetail/muatData.ts). Skema `retail` hanya bisa dibaca service role.
// Bedanya hanya pada batas baris: layar memotong 500 pesanan / 200 refund,
// alat membaca semuanya lewat fetchAllPages (urutan deterministik).

function wajib<T>(res: { data: T | null; error: { message: string } | null }, nama: string): T {
  if (res.error) throw new Error(`${nama}: ${res.error.message}`)
  return res.data as T
}

export function buatKonteksAppRetail(svc: SupabaseClient, sekarang: Date): KonteksAppRetail {
  const db = svc as SupabaseClient<any, any, any>
  return {
    hariIni: jakartaDate(sekarang),
    sekarang,

    ringkasan: (r) => muatRingkasanAppRetail(db, r),

    pesanan: async (r) => {
      const rows = await fetchAllPages<PesananApp>(() =>
        kueriPesananApp(db, r.dariIso, r.sampaiIso).order('id', { ascending: false }),
      )
      return rows.map((p) => ({ ...p, total_amount: Number(p.total_amount) || 0 }))
    },

    refundPerlu: async () => {
      const rows = await fetchAllPages<{ id: string; order_id: string; outlet_id: string; nominal: number | string; dibuat_pada: string }>(() =>
        kueriRefundPerlu(db, 'id, order_id, outlet_id, nominal, dibuat_pada').order('id', { ascending: true }),
      )
      const ids = [...new Set(rows.map((r) => r.order_id).filter(Boolean))]
      const nomor = new Map<string, number | null>()
      for (let i = 0; i < ids.length; i += 200) {
        const res = await db.from('orders').select('id, order_number').in('id', ids.slice(i, i + 200))
        for (const o of wajib(res, 'orders') as { id: string; order_number: number | null }[]) nomor.set(o.id, o.order_number)
      }
      return rows.map((r): RefundPerluHermes => ({
        order_id: r.order_id,
        order_number: nomor.get(r.order_id) ?? null,
        outlet_id: r.outlet_id,
        nominal: Number(r.nominal) || 0,
        dibuat_pada: r.dibuat_pada,
      }))
    },

    menitTertahan: async () => {
      const res = await kueriPengaturanTertahan(db)
      const d = wajib(res, 'app_pengaturan') as { menit_tertahan?: number | null } | null
      return d?.menit_tertahan ?? MENIT_TERTAHAN_BAWAAN
    },

    namaOutlet: async () => {
      const res = await db.from('outlets').select('id, name, type').order('name')
      return wajib(res, 'outlets') as OutletNama[]
    },

    outletApp: async () => {
      const dasar = await muatOutletAppDasar(db)
      if (dasar.galat) throw new Error(`outlets: ${dasar.galat}`)
      const pengaman = await muatPengamanOutletApp(db, dasar.outlets, sekarang)
      if (pengaman.galat.length) throw new Error(pengaman.galat.join('; '))
      return {
        outlets: dasar.outlets,
        jumlahMenuTayang: dasar.jumlahMenuTayang,
        tutupAktif: pengaman.tutupAktif,
        menuAplikasi: pengaman.menuAplikasi,
        daftarHabis: pengaman.daftarHabis,
        menitPesanTerakhir: pengaman.menitPesanTerakhir,
      }
    },

    voucher: async () => {
      const d = await muatDataVoucherApp(db)
      if (d.galat.length) throw new Error(d.galat.join('; '))
      return { vouchers: d.vouchers as unknown as Voucher[], ringkasan: d.ringkasan, menu: d.menu }
    },
  }
}
