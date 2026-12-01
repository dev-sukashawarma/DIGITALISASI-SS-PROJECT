/**
 * Pembanding hasil Jurnal Rekonsiliasi lama vs baru (harness paritas).
 *
 * Penjaga "angka tidak ngaco": qty, status, diagnosa, rincian menu, dan omzet
 * tidak boleh bergeser oleh perubahan cara memuat data atau cara menilai Rupiah.
 */
import type { ReconciliationItem, ReconciliationSnapshotResponse } from '@/app/actions/jurnalMutasi'

/** Field item yang wajib identik di setiap tahap. */
export const FIELD_QTY = [
  'saldo_awal_qty',
  'masuk_qty',
  'pakai_qty',
  'waste_qty',
  'mutasi_lain_qty',
  'stok_sistem_qty',
  'stok_fisik_qty',
  'selisih_qty',
  'stok_sistem_terhitung_qty',
  'status',
  'selisih_persen',
  'diagnostics',
  'menu_usages',
] as const

/** Field totals yang wajib identik di setiap tahap. */
export const FIELD_TOTAL_QTY = ['omzet_rp', 'potongan_rp', 'order_count'] as const

const tampil = (v: unknown) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v))

/** Daftar perbedaan path-by-path antara dua nilai JSON. */
export function bedaPenuh(lama: unknown, baru: unknown, path = ''): string[] {
  if (Object.is(lama, baru)) return []
  const objLama = typeof lama === 'object' && lama !== null
  const objBaru = typeof baru === 'object' && baru !== null
  if (!objLama || !objBaru || Array.isArray(lama) !== Array.isArray(baru)) {
    return [`${path || '(akar)'}: ${tampil(lama)} -> ${tampil(baru)}`]
  }
  const out: string[] = []
  if (Array.isArray(lama)) {
    const b = baru as unknown[]
    const n = Math.max(lama.length, b.length)
    for (let i = 0; i < n; i++) out.push(...bedaPenuh(lama[i], b[i], `${path}[${i}]`))
    return out
  }
  const a = lama as Record<string, unknown>
  const b = baru as Record<string, unknown>
  const kunci = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
  for (const k of kunci) out.push(...bedaPenuh(a[k], b[k], path ? `${path}.${k}` : k))
  return out
}

/** Perbedaan field qty (item dicocokkan per bahan_baku_id) + totals non-Rupiah + rincian menu. */
export function bedaQty(lama: ReconciliationSnapshotResponse, baru: ReconciliationSnapshotResponse): string[] {
  const out: string[] = []
  const peta = (s: ReconciliationSnapshotResponse) => new Map(s.items.map((it) => [it.bahan_baku_id, it]))
  const pLama = peta(lama)
  const pBaru = peta(baru)
  for (const [id, a] of pLama) {
    const b = pBaru.get(id)
    if (!b) {
      out.push(`${id}: hilang`)
      continue
    }
    for (const f of FIELD_QTY) {
      let va = (a as any)[f]
      let vb = (b as any)[f]
      if (f === 'diagnostics') {
        // NOMINAL_EKSTREM ditentukan oleh Rupiah selisih -> sah berubah saat harga diganti.
        const tanpaNominal = (d: any[] | undefined) => (d ?? []).filter((x) => x?.type !== 'NOMINAL_EKSTREM')
        va = tanpaNominal(va)
        vb = tanpaNominal(vb)
      }
      for (const d of bedaPenuh(va, vb, `${id}.${f}`)) out.push(d)
    }
  }
  for (const id of pBaru.keys()) if (!pLama.has(id)) out.push(`${id}: tambahan`)
  for (const f of FIELD_TOTAL_QTY) {
    out.push(...bedaPenuh((lama.totals as any)[f], (baru.totals as any)[f], `totals.${f}`))
  }
  out.push(...bedaPenuh(lama.menu_breakdown ?? [], baru.menu_breakdown ?? [], 'menu_breakdown'))
  return out
}

/** null bila Saldo Awal + Masuk − Pakai − Waste + Lain = Stok Sistem (Rupiah); selain itu pesannya. */
export function kartuTakSeimbang(item: ReconciliationItem): string | null {
  const it = item as any
  const masuk = Number(it.masuk_rp ?? it.masuk_rp_master ?? 0)
  const hitung = Number(it.saldo_awal_rp) + masuk - Number(it.pakai_rp) - Number(it.waste_rp) + Number(it.mutasi_lain_rp)
  const sistem = Number(it.stok_sistem_rp)
  if (hitung === sistem) return null
  return `${it.bahan_baku_id}: kartu ${hitung} != stok sistem ${sistem} (selisih ${sistem - hitung})`
}
