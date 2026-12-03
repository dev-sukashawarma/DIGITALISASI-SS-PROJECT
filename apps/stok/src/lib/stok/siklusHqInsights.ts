/**
 * Helper murni untuk insight tambahan Siklus Gudang (HQ):
 * 1. Rekap Resolusi Selisih Surat Jalan periode berjalan (kembali_gudang, loss_perjalanan, salah_input_outlet, belum_diresolusi).
 * 2. Deteksi pola kepatuhan opname HQ (hari opname vs periode, & bahan yang >=3x berturut pas 0 lalu mendadak loncat selisih).
 * 3. Target buffer PO per kategori bahan (basah/freezer lebih pendek, packaging/kering lebih panjang).
 */

export interface RekapResolusiSjPeriode {
  kembali_gudang_count: number
  kembali_gudang_rp: number
  loss_perjalanan_count: number
  loss_perjalanan_rp: number
  salah_input_outlet_count: number
  salah_input_outlet_rp: number
  belum_diresolusi_count: number
  belum_diresolusi_rp: number
}

export interface BahanPolaLoncatOpname {
  bahan_baku_id: string
  nama: string
  streak_nol: number
  selisih_loncat_qty: number
  satuan: string
  tanggal_loncat: string
}

export interface KepatuhanOpnameHq {
  hari_opname: number
  total_hari_periode: number
  bahan_pola_loncat: BahanPolaLoncatOpname[]
}

export interface SiklusHqInsights {
  tindak_lanjut: {
    sj_selisih_belum_resolusi: number
    sj_tiba_belum_verif: number
    po_terbuka_count: number
    po_terlambat_count: number
  }
  resolusi_sj_periode: RekapResolusiSjPeriode
  kepatuhan_opname: KepatuhanOpnameHq
}

export interface SjItemResolusiInput {
  status_sj: string
  qty_dikirim_kecil: number
  qty_terima_kecil: number | null
  resolusi_selisih?: string | null
  unit_price_kecil: number
}

export function hitungRekapResolusiSj(rows: SjItemResolusiInput[]): RekapResolusiSjPeriode {
  const res: RekapResolusiSjPeriode = {
    kembali_gudang_count: 0,
    kembali_gudang_rp: 0,
    loss_perjalanan_count: 0,
    loss_perjalanan_rp: 0,
    salah_input_outlet_count: 0,
    salah_input_outlet_rp: 0,
    belum_diresolusi_count: 0,
    belum_diresolusi_rp: 0,
  }

  for (const r of rows) {
    if (r.qty_terima_kecil === null || r.qty_terima_kecil === undefined) continue
    const kurang = r.qty_dikirim_kecil - r.qty_terima_kecil
    if (kurang <= 0.01) continue

    const rp = Math.round(kurang * r.unit_price_kecil)
    const tipe = String(r.resolusi_selisih || '').toLowerCase().trim()

    if (tipe === 'kembali_gudang') {
      res.kembali_gudang_count++
      res.kembali_gudang_rp += rp
    } else if (tipe === 'loss_perjalanan') {
      res.loss_perjalanan_count++
      res.loss_perjalanan_rp += rp
    } else if (tipe === 'salah_input_outlet') {
      res.salah_input_outlet_count++
      res.salah_input_outlet_rp += rp
    } else {
      const st = r.status_sj.toLowerCase().trim()
      if (st !== 'dibatalkan' && st !== 'cancelled' && st !== 'draft') {
        res.belum_diresolusi_count++
        res.belum_diresolusi_rp += rp
      }
    }
  }

  return res
}

export interface OpnameSesiRingkas {
  tanggal: string
  items: Array<{
    bahan_baku_id: string
    selisih_kecil: number
  }>
}

/**
 * Hitung kepatuhan hari opname HQ + deteksi bahan yang >=3 sesi berturut-turut
 * pas 0 lalu tiba-tiba loncat berselisih (sinyal potensi opname sebelumnya sekadar menyamakan sistem).
 */
export function hitungKepatuhanOpnameHq(params: {
  sesiDalamPeriode: OpnameSesiRingkas[]
  totalHariPeriode: number
  bahanInfo: Map<string, { nama: string; satuan: string; faktor: number }>
  minStreakNol?: number
}): KepatuhanOpnameHq {
  const minStreak = params.minStreakNol ?? 3
  const tanggalUnik = new Set<string>()
  const urut = [...params.sesiDalamPeriode].sort((a, b) => a.tanggal.localeCompare(b.tanggal))

  const riwayatPerBahan = new Map<string, Array<{ tanggal: string; selisih: number }>>()
  for (const s of urut) {
    tanggalUnik.add(s.tanggal)
    for (const it of s.items) {
      const arr = riwayatPerBahan.get(it.bahan_baku_id) ?? []
      arr.push({ tanggal: s.tanggal, selisih: Number(it.selisih_kecil) || 0 })
      riwayatPerBahan.set(it.bahan_baku_id, arr)
    }
  }

  const loncatList: BahanPolaLoncatOpname[] = []
  for (const [bahanId, hist] of riwayatPerBahan.entries()) {
    const info = params.bahanInfo.get(bahanId)
    if (!info) continue
    let streakNol = 0
    let temuanTerakhir: BahanPolaLoncatOpname | null = null

    for (const h of hist) {
      if (Math.abs(h.selisih) <= 0.01) {
        streakNol++
      } else {
        const faktor = info.faktor > 0 ? info.faktor : 1
        const selBesar = Math.round((h.selisih / faktor) * 100) / 100
        if (streakNol >= minStreak && Math.abs(selBesar) >= 1) {
          temuanTerakhir = {
            bahan_baku_id: bahanId,
            nama: info.nama,
            streak_nol: streakNol,
            selisih_loncat_qty: selBesar,
            satuan: info.satuan,
            tanggal_loncat: h.tanggal,
          }
        }
        streakNol = 0
      }
    }

    if (temuanTerakhir) {
      loncatList.push(temuanTerakhir)
    }
  }

  loncatList.sort((a, b) => Math.abs(b.selisih_loncat_qty) - Math.abs(a.selisih_loncat_qty))

  return {
    hari_opname: tanggalUnik.size,
    total_hari_periode: Math.max(1, params.totalHariPeriode),
    bahan_pola_loncat: loncatList.slice(0, 6),
  }
}

export const DEFAULT_BUFFER_PER_KATEGORI: Record<string, number> = {
  'FOOD & BEVERAGE': 5,
  BUMBU: 7,
  PACKAGING: 14,
  OPERASIONAL: 10,
}

export function getTargetBufferHari(
  kategori: string | null | undefined,
  modeBuffer: 'seragam' | 'per_kategori',
  globalHari: number,
  bufferPerKategori: Record<string, number>,
): number {
  if (modeBuffer === 'seragam') return Math.max(1, globalHari)
  const key = String(kategori || '').toUpperCase().trim()
  const val = bufferPerKategori[key]
  if (Number.isFinite(val) && val >= 1) return Math.round(val)
  return Math.max(1, globalHari)
}
