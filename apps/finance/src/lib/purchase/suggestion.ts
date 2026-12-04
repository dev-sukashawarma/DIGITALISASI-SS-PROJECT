/**
 * Mesin rekomendasi bahan baku Perlu Dibeli (Khusus Gudang Pusat HQ) untuk aplikasi Finance & Purchasing.
 *
 * 100% selaras dengan rumus Siklus & Audit Gudang HQ (apps/stok):
 * - Rata keluar / hari = Total keluar HQ pada periode ÷ jumlah hari yang sudah berjalan
 * - Ketahanan stok = Sisa Stok Gudang HQ (tanpa In-Transit) ÷ Rata keluar / hari
 * - Saran PO Baru = max(0, (Rata keluar/hari × Target Buffer Hari) − Sisa Stok HQ − PO Berjalan)
 *
 * Satuan: seluruh qty pada output dinormalisasi ke SATUAN BESAR (sesuai `purchase_order_item.qty_pesan`).
 */

export type StatusRekomendasiPo = 'KRITIS_PO' | 'RENCANA_PO' | 'AMAN' | 'TIDAK_BERGERAK'
export type Tingkat = 'mendesak' | 'menipis' | 'aman' | 'tidak_bergerak'
export type ModeBufferPo = 'seragam' | 'per_kategori'
export type PeriodePerluDibeli = 'bulan_ini' | '7_hari' | '30_hari'

export const DEFAULT_BUFFER_PER_KATEGORI: Record<string, number> = {
  'FOOD & BEVERAGE': 5,
  BUMBU: 7,
  PACKAGING: 14,
  OPERASIONAL: 10,
}

export interface BahanPerluDibeliRaw {
  bahan_baku_id: string
  nama: string
  kategori: string
  satuan: string
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: string | null
  faktor_tampilan: number | null
  harga_beli_master: number
  /** Stok siap kirim Gudang HQ dalam SATUAN BESAR (fisik opname + mutasi pasca opname, tanpa In-Transit) */
  stok_hq_besar: number
  /** Threshold minimum Gudang HQ yang sudah disetting (outlet_reorder_point / default_reorder_point) dalam SATUAN BESAR */
  threshold_min_besar: number
  /** True jika memakai override threshold khusus Gudang HQ (outlet_reorder_point) */
  is_threshold_hq_override?: boolean
  /** Barang sedang In-Transit di jalan ke outlet dalam SATUAN BESAR (info saja, tidak masuk stok siap kirim) */
  in_transit_besar: number
  /** Total keluar Gudang HQ dalam periode aktif (SATUAN BESAR) */
  keluar_hq_besar: number
  /** Rata-rata keluar Gudang HQ per hari (SATUAN BESAR / hari) */
  rata_keluar_harian_besar: number
  /** Sisa PO terbuka (dikirim_ke_supplier / sebagian_diterima) dalam SATUAN BESAR */
  po_berjalan_besar: number
  /** Sisa PO menunggu approval finance dalam SATUAN BESAR (info agar tidak dobel buat PO) */
  po_menunggu_approval_besar: number
  /** Total permintaan cabang berstatus menunggu (SATUAN BESAR, info konteks) */
  permintaan_pending_besar: number
  /** Apakah posisi stok HQ memakai hasil opname + mutasi pasca opname */
  ada_opname_hq: boolean
  tanggal_opname_terakhir: string | null
}

export interface BahanPerluDibeliComputed extends BahanPerluDibeliRaw {
  target_hari: number
  kebutuhan_target_besar: number
  ketahanan_hari: number | null
  di_bawah_threshold: boolean
  qty_saran: number
  estimasi_po_rp: number
  status_stok: StatusRekomendasiPo
  tingkat: Tingkat
  /** Alias kompatibilitas untuk komponen lama */
  stok: number
  threshold: number
  days_left: number | null
  permintaan_pending: number
  sudah_dipesan: number
}

export interface RekapPerluDibeli {
  total_bahan: number
  butuh_po_count: number
  kritis_count: number
  rencana_count: number
  aman_count: number
  tidak_bergerak_count: number
  estimasi_butuh_po_rp: number
  estimasi_kritis_rp: number
}

const bulat2 = (n: number) => Math.round(n * 100) / 100

export function getTargetBufferHari(
  kategori: string | null | undefined,
  modeBuffer: ModeBufferPo,
  globalHari: number,
  bufferPerKategori: Record<string, number> = DEFAULT_BUFFER_PER_KATEGORI,
): number {
  if (modeBuffer === 'seragam') return Math.max(1, Math.round(globalHari || 7))
  const key = String(kategori || '').toUpperCase().trim()
  const val = bufferPerKategori[key]
  if (Number.isFinite(val) && val >= 1) return Math.round(val)
  return Math.max(1, Math.round(globalHari || 7))
}

export function mapStatusKeTingkat(status: StatusRekomendasiPo): Tingkat {
  switch (status) {
    case 'KRITIS_PO':
      return 'mendesak'
    case 'RENCANA_PO':
      return 'menipis'
    case 'TIDAK_BERGERAK':
      return 'tidak_bergerak'
    default:
      return 'aman'
  }
}

export function hitungPerluDibeliItem(
  raw: BahanPerluDibeliRaw,
  options: {
    modeBuffer?: ModeBufferPo
    targetHariGlobal?: number
    bufferPerKategori?: Record<string, number>
  } = {},
): BahanPerluDibeliComputed {
  const modeBuffer = options.modeBuffer ?? 'seragam'
  const targetHariGlobal = options.targetHariGlobal ?? 7
  const bufferPerKategori = options.bufferPerKategori ?? DEFAULT_BUFFER_PER_KATEGORI
  const target = getTargetBufferHari(raw.kategori, modeBuffer, targetHariGlobal, bufferPerKategori)

  const rate = Math.max(0, Number(raw.rata_keluar_harian_besar) || 0)
  const siapPakai = Math.max(0, Number(raw.stok_hq_besar) || 0)
  const thresholdMin = Math.max(0, Number(raw.threshold_min_besar) || 0)
  const poOpen = Math.max(0, Number(raw.po_berjalan_besar) || 0)
  const hargaMaster = Math.max(0, Number(raw.harga_beli_master) || 0)
  const diBawahThreshold = thresholdMin > 0 && siapPakai < thresholdMin

  let ketahanan: number | null = null
  let kebutuhanTarget = thresholdMin
  let qtySaran = 0
  let status: StatusRekomendasiPo = 'AMAN'

  if (rate <= 0.0001) {
    if (diBawahThreshold) {
      qtySaran = bulat2(Math.max(0, thresholdMin - siapPakai - poOpen))
      status = 'KRITIS_PO'
    } else {
      status = siapPakai > 0.01 ? 'TIDAK_BERGERAK' : 'AMAN'
    }
  } else {
    ketahanan = Math.round((siapPakai / rate) * 10) / 10
    const kebutuhanBuffer = bulat2(rate * target)
    kebutuhanTarget = Math.max(kebutuhanBuffer, thresholdMin)
    qtySaran = bulat2(Math.max(0, kebutuhanTarget - siapPakai - poOpen))

    if (diBawahThreshold || ketahanan < 3 || (qtySaran > 0.01 && ketahanan < 2)) {
      status = 'KRITIS_PO'
    } else if (ketahanan <= target || qtySaran > 0.01) {
      status = 'RENCANA_PO'
    } else {
      status = 'AMAN'
    }
  }

  const estimasiPoRp = Math.round(qtySaran * hargaMaster)
  const tingkat = mapStatusKeTingkat(status)

  return {
    ...raw,
    target_hari: target,
    kebutuhan_target_besar: kebutuhanTarget,
    ketahanan_hari: ketahanan,
    di_bawah_threshold: diBawahThreshold,
    qty_saran: qtySaran,
    estimasi_po_rp: estimasiPoRp,
    status_stok: status,
    tingkat,
    stok: siapPakai,
    threshold: thresholdMin,
    days_left: ketahanan,
    permintaan_pending: raw.permintaan_pending_besar,
    sudah_dipesan: poOpen,
  }
}

const STATUS_RANK: Record<StatusRekomendasiPo, number> = {
  KRITIS_PO: 0,
  RENCANA_PO: 1,
  AMAN: 2,
  TIDAK_BERGERAK: 3,
}

export function urutkanPerluDibeli(rows: BahanPerluDibeliComputed[]): BahanPerluDibeliComputed[] {
  return [...rows].sort(
    (a, b) =>
      STATUS_RANK[a.status_stok] - STATUS_RANK[b.status_stok] ||
      (a.ketahanan_hari ?? 999) - (b.ketahanan_hari ?? 999) ||
      b.estimasi_po_rp - a.estimasi_po_rp ||
      a.nama.localeCompare(b.nama),
  )
}

export function ringkasPerluDibeli(rows: BahanPerluDibeliComputed[]): RekapPerluDibeli {
  const rekap: RekapPerluDibeli = {
    total_bahan: rows.length,
    butuh_po_count: 0,
    kritis_count: 0,
    rencana_count: 0,
    aman_count: 0,
    tidak_bergerak_count: 0,
    estimasi_butuh_po_rp: 0,
    estimasi_kritis_rp: 0,
  }

  for (const r of rows) {
    if (r.status_stok === 'KRITIS_PO') {
      rekap.kritis_count++
      rekap.butuh_po_count++
      rekap.estimasi_kritis_rp += r.estimasi_po_rp
      rekap.estimasi_butuh_po_rp += r.estimasi_po_rp
    } else if (r.status_stok === 'RENCANA_PO') {
      rekap.rencana_count++
      rekap.butuh_po_count++
      rekap.estimasi_butuh_po_rp += r.estimasi_po_rp
    } else if (r.status_stok === 'TIDAK_BERGERAK') {
      rekap.tidak_bergerak_count++
    } else {
      rekap.aman_count++
    }
  }

  return rekap
}

export function apakahButuhPo(row: Pick<BahanPerluDibeliComputed, 'status_stok' | 'qty_saran'>): boolean {
  return row.status_stok === 'KRITIS_PO' || row.status_stok === 'RENCANA_PO' || row.qty_saran > 0.01
}

/**
 * Helper tanggal WIB murni untuk menentukan jendela periode perhitungan burn rate HQ.
 */
export function hitungRentangPeriodeWib(
  preset: PeriodePerluDibeli,
  todayWib: string,
): { startDate: string; endDate: string; jumlahHari: number; label: string } {
  const [y, m, d] = todayWib.split('-').map(Number)
  const pad2 = (n: number) => String(n).padStart(2, '0')
  const geser = (delta: number) => new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
  const diffHari = (a: string, b: string) => {
    const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)
    return Math.max(1, Math.floor(ms / 86400000) + 1)
  }

  if (preset === '7_hari') {
    const startDate = geser(-6)
    return { startDate, endDate: todayWib, jumlahHari: 7, label: '7 Hari Terakhir' }
  }
  if (preset === '30_hari') {
    const startDate = geser(-29)
    return { startDate, endDate: todayWib, jumlahHari: 30, label: '30 Hari Terakhir' }
  }
  // bulan_ini: selalu berhenti di todayWib (bukan akhir bulan) agar pembagi hari akurat
  const startDate = `${y}-${pad2(m)}-01`
  const jumlahHari = diffHari(startDate, todayWib)
  return {
    startDate,
    endDate: todayWib,
    jumlahHari,
    label: `Bulan Ini (${jumlahHari} hari berjalan)`,
  }
}

// ── Kompatibilitas mundur bila masih ada import lama ──
export type SuggestionRow = {
  bahan_baku_id: string
  nama: string
  satuan: string
  stok: number
  threshold: number
  days_left: number | null
  permintaan_pending: number
  sudah_dipesan: number
  bahan_baku?: {
    kategori?: string
    satuan_tengah?: string | null
    faktor_tengah?: number | null
    satuan_kecil?: string | null
    faktor_tampilan?: number | null
  } | null
}
export type SuggestionComputed = BahanPerluDibeliComputed
