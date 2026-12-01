/**
 * Guard cutoff penutupan permanen SS Online (efektif 1 Desember 2026).
 *
 * Hari terakhir jualan SS Online adalah 30 November 2026 (WIB).
 * Selama proses closing November 2026, import penjualan susulan hanya boleh
 * menerima order bertanggal <= 2026-11-30 (WIB), dan tidak lagi memotong stok
 * karena GUDANG SS ONLINE masuk fase opname penutupan / mutasi / penolan saldo.
 */
export const SS_ONLINE_LAST_DATE = '2026-11-30'

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

/** Normalisasi tanggal order (ISO string, Date, atau Excel serial) menjadi ISO UTC, atau null bila tidak valid. */
export function normalizeEcommerceOrderDate(dateVal: unknown): string | null {
  if (dateVal === null || dateVal === undefined || dateVal === '') return null
  if (dateVal instanceof Date) {
    return Number.isNaN(dateVal.getTime()) ? null : dateVal.toISOString()
  }
  if (typeof dateVal === 'number' && Number.isFinite(dateVal)) {
    const parsed = new Date((dateVal - 25569) * 86400 * 1000)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  if (typeof dateVal === 'string') {
    const trimmed = dateVal.trim()
    if (!trimmed) return null
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  return null
}

/** Konversi ISO timestamp ke tanggal kalender WIB (YYYY-MM-DD). */
export function jakartaYmdFromIso(iso: string): string | null {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return null
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

export interface CutoffValidationIssue {
  id: string
  tanggal: string | null
  alasan: 'melewati_batas' | 'tanggal_kosong'
}

export interface CutoffValidationResult {
  valid: boolean
  melewatiBatas: CutoffValidationIssue[]
  tanggalKosong: CutoffValidationIssue[]
}

/** Validasi seluruh order dalam batch import terhadap batas tanggal tutup SS Online (<= 2026-11-30 WIB). */
export function validasiCutoffOrderSsOnline(
  orders: Array<{ id?: unknown; date?: unknown }>
): CutoffValidationResult {
  const melewatiBatas: CutoffValidationIssue[] = []
  const tanggalKosong: CutoffValidationIssue[] = []

  for (const o of orders) {
    const id = String(o.id ?? '(tanpa id)')
    const iso = normalizeEcommerceOrderDate(o.date)
    if (!iso) {
      tanggalKosong.push({ id, tanggal: null, alasan: 'tanggal_kosong' })
      continue
    }
    const ymd = jakartaYmdFromIso(iso)
    if (!ymd) {
      tanggalKosong.push({ id, tanggal: null, alasan: 'tanggal_kosong' })
      continue
    }
    if (ymd > SS_ONLINE_LAST_DATE) {
      melewatiBatas.push({ id, tanggal: ymd, alasan: 'melewati_batas' })
    }
  }

  return {
    valid: melewatiBatas.length === 0 && tanggalKosong.length === 0,
    melewatiBatas,
    tanggalKosong,
  }
}

export function pesanErrorCutoffSsOnline(hasil: CutoffValidationResult): string {
  const bagian: string[] = []
  if (hasil.melewatiBatas.length > 0) {
    const contoh = hasil.melewatiBatas
      .slice(0, 3)
      .map((i) => `${i.id} (${i.tanggal})`)
      .join(', ')
    const sisa = hasil.melewatiBatas.length > 3 ? ` +${hasil.melewatiBatas.length - 3} lainnya` : ''
    bagian.push(
      `${hasil.melewatiBatas.length} pesanan bertanggal sesudah 30 Nov 2026 ditolak: ${contoh}${sisa}`
    )
  }
  if (hasil.tanggalKosong.length > 0) {
    const contoh = hasil.tanggalKosong
      .slice(0, 3)
      .map((i) => i.id)
      .join(', ')
    const sisa = hasil.tanggalKosong.length > 3 ? ` +${hasil.tanggalKosong.length - 3} lainnya` : ''
    bagian.push(
      `${hasil.tanggalKosong.length} pesanan tidak memiliki tanggal order valid: ${contoh}${sisa}`
    )
  }
  return `SS Online sudah ditutup permanen per 1 Des 2026 (hanya menerima order s.d. 30 Nov 2026). ${bagian.join('; ')}.`
}
