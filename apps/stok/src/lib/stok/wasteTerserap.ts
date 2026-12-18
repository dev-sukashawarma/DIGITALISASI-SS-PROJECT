import type { SupabaseClient } from '@supabase/supabase-js'
import type { LedgerTransaksiSummary } from '@/types/stok'

/**
 * Waste yang sudah terhitung di opname tidak memotong stok lagi (keputusan owner
 * 22 Sep 2026, migration 20260922230000): ledger hanya mencatat satu baris jejak
 * bertipe 'waste' ber-qty 0 dengan catatan berikut. Jumlah waste sebenarnya ada di
 * `stok_waste_reports.qty` (satuan besar bahan, sama dengan waste_pending).
 */
const POLA_CATATAN_TERSERAP = /^Approval waste \(terserap opname (\d{4}-\d{2}-\d{2})/

export function infoCatatanWasteTerserap(
  t: Pick<LedgerTransaksiSummary, 'single_tipe' | 'single_qty' | 'single_catatan'>,
): { opnameTanggal: string } | null {
  if (t.single_tipe !== 'waste' || Number(t.single_qty ?? NaN) !== 0) return null
  const m = t.single_catatan?.match(POLA_CATATAN_TERSERAP)
  return m ? { opnameTanggal: m[1] } : null
}

/**
 * Lengkapi baris waste "terserap opname" dengan jumlah dari laporan wastenya.
 * Baris satu-transaksi tanpa referensi lain memakai `transaksi_key` = `ledger_stok.id`
 * (lihat `ledger_transaksi_page`). Gagal membaca = baris dibiarkan apa adanya.
 */
export async function lengkapiWasteTerserap(
  supabase: SupabaseClient,
  rows: LedgerTransaksiSummary[],
): Promise<LedgerTransaksiSummary[]> {
  const kunci = rows.filter((r) => infoCatatanWasteTerserap(r)).map((r) => r.transaksi_key)
  if (kunci.length === 0) return rows

  const { data: ledger, error: errLedger } = await supabase
    .from('ledger_stok')
    .select('id, ref_waste_id')
    .in('id', kunci)
  if (errLedger || !ledger?.length) return rows

  const wasteIds = [...new Set(ledger.map((l) => l.ref_waste_id).filter((v): v is string => !!v))]
  if (wasteIds.length === 0) return rows
  const { data: laporan, error: errWaste } = await supabase
    .from('stok_waste_reports')
    .select('id, qty')
    .in('id', wasteIds)
  if (errWaste || !laporan?.length) return rows

  const qtyPerLaporan = new Map(laporan.map((w) => [w.id as string, Number(w.qty)]))
  const wasteIdPerBaris = new Map(ledger.map((l) => [l.id as string, l.ref_waste_id as string | null]))

  return rows.map((r) => {
    const info = infoCatatanWasteTerserap(r)
    if (!info) return r
    const wasteId = wasteIdPerBaris.get(r.transaksi_key)
    const qty = wasteId ? qtyPerLaporan.get(wasteId) : undefined
    if (qty == null || !Number.isFinite(qty)) return r
    return { ...r, waste_terserap: { qty, opname_tanggal: info.opnameTanggal } }
  })
}
