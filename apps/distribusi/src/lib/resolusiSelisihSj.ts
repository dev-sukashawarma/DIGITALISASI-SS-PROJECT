export type TipeResolusiSelisihSj = 'kembali_gudang' | 'loss_perjalanan' | 'salah_input_outlet'

export interface ItemSelisihSjInput {
  id: string
  qty_dikirim: number
  qty_terima?: number | null
  resolusi_selisih?: TipeResolusiSelisihSj | null
  resolusi_catatan?: string | null
  bahan_baku?: {
    nama: string
    satuan: string
    satuan_distribusi?: string | null
  } | null
}

export interface ItemSelisihSjRingkas {
  id: string
  nama: string
  satuan: string
  qtyDikirim: number
  qtyTerima: number
  qtySelisih: number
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

export function ambilItemSelisihKurang(items: ItemSelisihSjInput[] | null | undefined): ItemSelisihSjRingkas[] {
  if (!items || items.length === 0) return []
  const hasil: ItemSelisihSjRingkas[] = []
  for (const it of items) {
    if (it.qty_terima == null) continue
    const kirim = Number(it.qty_dikirim) || 0
    const terima = Number(it.qty_terima) || 0
    const selisih = Math.round((kirim - terima) * 1000) / 1000
    if (selisih > 0.0001) {
      hasil.push({
        id: it.id,
        nama: it.bahan_baku?.nama || 'Bahan',
        satuan: it.bahan_baku?.satuan_distribusi || it.bahan_baku?.satuan || '',
        qtyDikirim: kirim,
        qtyTerima: terima,
        qtySelisih: selisih,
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
