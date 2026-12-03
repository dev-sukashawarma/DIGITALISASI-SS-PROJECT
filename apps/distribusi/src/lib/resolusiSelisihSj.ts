export type TipeResolusiSelisihSj = 'kembali_gudang' | 'loss_perjalanan' | 'salah_input_outlet'

export interface ItemSelisihSjInput {
  id: string
  bahan_baku_id?: string
  qty_dikirim: number
  qty_terima?: number | null
  kondisi?: string | null
  catatan?: string | null
  resolusi_selisih?: TipeResolusiSelisihSj | null
  resolusi_catatan?: string | null
  vendor?: { id: string; nama: string } | null
  bahan_baku?: {
    nama: string
    satuan: string
    satuan_distribusi?: string | null
    satuan_tengah?: string | null
    faktor_tengah?: number | null
    satuan_kecil?: string | null
    faktor_tampilan?: number | null
  } | null
}

export interface ItemSelisihSjRingkas {
  id: string
  nama: string
  vendorNama: string | null
  satuan: string
  qtyDikirim: number
  qtyTerima: number
  qtySelisih: number
}

export interface ItemRusakSjRingkas {
  id: string
  nama: string
  vendorNama: string | null
  catatan: string | null
}

export interface PilihanResolusiItem {
  tipe: TipeResolusiSelisihSj | ''
  catatan: string
}

export const OPSI_RESOLUSI_SELISIH: Array<{
  tipe: TipeResolusiSelisihSj
  judul: string
  ringkas: string
  dampakStok: (qtyLabel: string) => string
  badgeClass: string
}> = [
  {
    tipe: 'kembali_gudang',
    judul: 'Kembali / Tertinggal di Gudang HQ',
    ringkas: 'Fisik masih di Gudang atau dibawa balik kurir dalam kondisi layak.',
    dampakStok: (q) => `Stok Gudang HQ otomatis ditambah +${q}.`,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    tipe: 'loss_perjalanan',
    judul: 'Rusak / Hilang di Perjalanan (Loss)',
    ringkas: 'Barang rusak/hilang saat pengiriman & tidak kembali ke Gudang.',
    dampakStok: () => 'Stok HQ & Outlet tetap (tidak ada penyesuaian saldo).',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    tipe: 'salah_input_outlet',
    judul: 'Salah Input Terima di Outlet',
    ringkas: 'Fisik sebenarnya diterima penuh, crew outlet salah ketik qty terima.',
    dampakStok: (q) => `Stok Outlet otomatis ditambah +${q}.`,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
]

/**
 * Faktor konversi dari satuan besar (`bahan_baku.satuan`) ke `satuan_distribusi`,
 * selaras dengan `SuratJalanDetail.tsx` & `VerifikasiForm.tsx`.
 */
export function hitungFaktorDistribusi(b: ItemSelisihSjInput['bahan_baku']): number {
  if (!b || !b.satuan_distribusi) return 1
  const dist = b.satuan_distribusi.toLowerCase().trim()
  const besar = (b.satuan || '').toLowerCase().trim()
  if (!dist || dist === besar) return 1

  const st = b.satuan_tengah?.toLowerCase().trim()
  const sk = b.satuan_kecil?.toLowerCase().trim()
  const sama = (a: string, c: string) =>
    a === c || (a === 'bks' && c === 'bungkus') || (a === 'bungkus' && c === 'bks')

  if (st && b.faktor_tengah && sama(dist, st)) return Number(b.faktor_tengah) || 1
  if (sk && b.faktor_tampilan && sama(dist, sk)) return Number(b.faktor_tampilan) || 1
  if (dist === 'kg' && sk === 'gram' && b.faktor_tampilan) return Number(b.faktor_tampilan) / 1000
  return 1
}

function bulatTampil(v: number): number {
  const r = Math.round(v * 100) / 100
  return Math.abs(r - Math.round(r)) < 0.005 ? Math.round(r) : r
}

/**
 * Ambil item SJ dengan kekurangan terima > 0.0001 satuan besar (selaras dengan RPC SQL),
 * lalu konversi qty tampil ke `satuan_distribusi` dan sertakan `vendorNama` bila multi-vendor.
 */
export function ambilItemSelisihKurang(items: ItemSelisihSjInput[] | null | undefined): ItemSelisihSjRingkas[] {
  if (!items || items.length === 0) return []

  // Hitung frekuensi bahan_baku_id untuk memunculkan nama vendor bila multi-vendor pada SJ sama
  const countPerBahan = new Map<string, number>()
  for (const it of items) {
    const key = it.bahan_baku_id || it.bahan_baku?.nama || it.id
    countPerBahan.set(key, (countPerBahan.get(key) ?? 0) + 1)
  }

  const hasil: ItemSelisihSjRingkas[] = []
  for (const it of items) {
    if (it.qty_terima == null) continue
    const kirimBesar = Number(it.qty_dikirim) || 0
    const terimaBesar = Number(it.qty_terima) || 0
    const selisihBesar = kirimBesar - terimaBesar
    if (selisihBesar > 0.0001) {
      const factor = hitungFaktorDistribusi(it.bahan_baku)
      const key = it.bahan_baku_id || it.bahan_baku?.nama || it.id
      const showVendor = (countPerBahan.get(key) ?? 0) > 1 && Boolean(it.vendor?.nama)
      hasil.push({
        id: it.id,
        nama: it.bahan_baku?.nama || 'Bahan',
        vendorNama: showVendor ? it.vendor!.nama : null,
        satuan: it.bahan_baku?.satuan_distribusi || it.bahan_baku?.satuan || '',
        qtyDikirim: bulatTampil(kirimBesar * factor),
        qtyTerima: bulatTampil(terimaBesar * factor),
        qtySelisih: bulatTampil(selisihBesar * factor),
      })
    }
  }
  return hasil
}

/**
 * Ambil item yang ditandai rusak oleh outlet meskipun qty_terima >= qty_dikirim,
 * agar tetap terlihat jelas sebagai peringatan pada modal verifikasi Pusat.
 */
export function ambilItemRusakTanpaKurang(items: ItemSelisihSjInput[] | null | undefined): ItemRusakSjRingkas[] {
  if (!items || items.length === 0) return []
  const hasil: ItemRusakSjRingkas[] = []
  for (const it of items) {
    if (it.qty_terima == null) continue
    const kurang = (Number(it.qty_dikirim) || 0) - (Number(it.qty_terima) || 0)
    if (kurang <= 0.0001 && String(it.kondisi || '').toLowerCase() === 'rusak') {
      hasil.push({
        id: it.id,
        nama: it.bahan_baku?.nama || 'Bahan',
        vendorNama: it.vendor?.nama ?? null,
        catatan: it.catatan ?? null,
      })
    }
  }
  return hasil
}

export function susunPayloadResolusiSj(
  itemSelisih: ItemSelisihSjRingkas[],
  pilihan: Record<string, PilihanResolusiItem>,
): { valid: boolean; payload: Array<{ surat_jalan_item_id: string; tipe: TipeResolusiSelisihSj; catatan: string | null }> } {
  const payload: Array<{ surat_jalan_item_id: string; tipe: TipeResolusiSelisihSj; catatan: string | null }> = []
  for (const it of itemSelisih) {
    const p = pilihan[it.id]
    if (!p || !p.tipe) {
      return { valid: false, payload: [] }
    }
    payload.push({
      surat_jalan_item_id: it.id,
      tipe: p.tipe,
      catatan: p.catatan.trim() || null,
    })
  }
  return { valid: true, payload }
}

export function getLabelResolusiSelisih(tipe: string | null | undefined): {
  label: string
  badgeClass: string
} | null {
  const found = OPSI_RESOLUSI_SELISIH.find((o) => o.tipe === tipe)
  if (!found) return null
  return { label: found.judul, badgeClass: found.badgeClass }
}
