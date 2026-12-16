/* ── Biaya Xendit pesanan website untuk Laba Rugi ─────────────────────────────
 *
 * Omzet website di sales_daily masih bruto (Order Online dibayar lewat Xendit),
 * jadi biaya MDR + proses Xendit dipotong seperti fee food apps. Rumus per pesanan
 * sama dengan kartu Admin Fee Rangkuman Penjualan (lib/posReport/biayaXendit.ts):
 * biaya asli dari Balance History bila sudah diunggah, sisanya estimasi tarif.
 *
 * Tanggal = tanggal order WIB (sama dengan sales_daily.sales_date), status completed.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  biayaXenditPerPesanan, muatBiayaPembayaran,
  type BiayaPembayaran, type PesananBiaya,
} from '@/lib/laba-rugi/posReport/biayaXendit'
import { isPesananWebsite } from '@/lib/laba-rugi/xendit/website'
// Manager belum punya port hitung.ts admin; tipe disalin di sini (sama persis). Dijaga labaRugi.parity.test.ts.
export type BiayaXenditHarian = { outlet_id: string; tanggal: string; biaya: number }

type PesananWebsite = PesananBiaya & { outlet_id: string }

const tanggalWib = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10)

/** Kelompokkan biaya per outlet per tanggal order (WIB). */
export function ringkasBiayaXenditHarian(pesanan: PesananWebsite[], bayar: BiayaPembayaran[] | null): BiayaXenditHarian[] {
  const map = new Map<string, BiayaXenditHarian>()
  for (const { pesanan: o, biaya } of biayaXenditPerPesanan(pesanan, bayar)) {
    if (!o.outlet_id || biaya <= 0) continue
    const tanggal = tanggalWib(o.created_at)
    const kunci = `${o.outlet_id}|${tanggal}`
    const cur = map.get(kunci) ?? { outlet_id: o.outlet_id, tanggal, biaya: 0 }
    cur.biaya += biaya
    map.set(kunci, cur)
  }
  return [...map.values()]
}

/**
 * Pesanan website selesai pada rentang (tanggal WIB). Disaring kasar di DB
 * (sales_source online + external_order_id terisi); isPesananWebsite menyaring UUID.
 */
async function ambilPesananWebsite(
  supabase: SupabaseClient,
  f: { from: string; to: string; outletId?: string },
): Promise<PesananWebsite[]> {
  const dari = new Date(Date.parse(`${f.from}T00:00:00+07:00`)).toISOString()
  const sampai = new Date(Date.parse(`${f.to}T23:59:59.999+07:00`)).toISOString()
  const hasil: PesananWebsite[] = []
  for (let mulai = 0; ; mulai += 1000) {
    let q = supabase.from('orders')
      .select('id, outlet_id, sales_source, external_order_id, total_amount, created_at')
      .eq('status', 'completed').eq('sales_source', 'online').not('external_order_id', 'is', null)
      .gte('created_at', dari).lte('created_at', sampai)
    if (f.outletId && f.outletId !== 'all') q = q.eq('outlet_id', f.outletId)
    const { data, error } = await q.order('id', { ascending: true }).range(mulai, mulai + 999)
    if (error) throw new Error(error.message)
    for (const r of data ?? []) hasil.push(r as PesananWebsite)
    if (!data || data.length < 1000) break
  }
  return hasil
}

/**
 * Biaya Xendit per outlet per tanggal. `layananServer` = klien service role yang
 * pemanggilnya sudah lolos autentikasi (lewati cek boleh_baca_xendit). Gagal memuat
 * data Xendit = semua estimasi; gagal memuat pesanan = dilempar ke pemanggil.
 */
export async function ambilBiayaXenditHarian(
  supabase: SupabaseClient,
  f: { from: string; to: string; outletId?: string },
  opsi?: { layananServer?: boolean },
): Promise<BiayaXenditHarian[]> {
  if (!f.from || !f.to) return []
  const pesanan = await ambilPesananWebsite(supabase, f)
  const website = pesanan.filter(isPesananWebsite)
  if (website.length === 0) return []
  let bayar: BiayaPembayaran[] | null = null
  try {
    bayar = await muatBiayaPembayaran(
      supabase,
      [...new Set(website.map((o) => o.external_order_id as string))],
      { skipRpcCheck: opsi?.layananServer === true },
    )
  } catch (e) {
    console.error('Gagal memuat biaya Xendit (Laba Rugi):', e)
  }
  return ringkasBiayaXenditHarian(website, bayar)
}
