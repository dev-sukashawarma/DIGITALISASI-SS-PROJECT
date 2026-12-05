// Laporan Pembelian: aturan murni di atas baris "item PO yang sudah diterima".
//
// Perubahan harga = harga PO terbaru dibanding PO sebelumnya untuk bahan yang
// sama. Dulu pembandingnya harga master (`bahan_baku_harga`). Sejak 23 Sep 2026
// harga master diturunkan dari katalog vendor dan penerimaan PO menulis ke
// katalog itu, jadi master selalu sama dengan harga PO terakhir dan selisihnya
// selalu 0% (diperiksa 5 Des 2026: 40 dari 40 bahan 0%).

export const AMBANG_PERUBAHAN = 0.05
export const JENDELA_HARI = 30

export type BarisTerimaPo = {
  bahan_baku_id: string
  nama: string
  satuan: string
  harga_terima: number
  po_id: string
  nomor_po: string
  tanggal_po: string // YYYY-MM-DD
  po_created_at: string
  supplier_nama: string | null
  /** Qty diterima (satuan besar). Opsional: dipakai untuk dampak rupiah. */
  qty_terima?: number
  /** Kapan satuan bahan terakhir diganti (Ganti Satuan), bila pernah. */
  satuan_diganti_at?: string | null
}

export type PerubahanHarga = {
  bahan_baku_id: string
  nama: string
  satuan: string
  harga_terima: number
  harga_sebelum: number
  po_id: string
  nomor_po: string
  tanggal_po: string
  supplier_nama: string | null
  nomor_po_sebelum: string
  tanggal_po_sebelum: string
  supplier_nama_sebelum: string | null
  /** Positif = naik, negatif = turun */
  selisih_pct: number
  /** (harga baru − harga sebelum) × qty diterima di PO terbaru. Positif = biaya tambahan. */
  dampak_rp: number
  beda_vendor: boolean
  /** Satuan bahan diganti di antara kedua PO: selisih bisa karena satuan, bukan harga. */
  satuan_diganti_di_antaranya: boolean
}

export function tanggalWib(d: Date): string {
  return new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10)
}

export function kurangiHari(ymd: string, hari: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - hari)
  return d.toISOString().slice(0, 10)
}

function lebihBaru(a: BarisTerimaPo, b: BarisTerimaPo): number {
  if (a.tanggal_po !== b.tanggal_po) return a.tanggal_po < b.tanggal_po ? 1 : -1
  if (a.po_created_at !== b.po_created_at) return a.po_created_at < b.po_created_at ? 1 : -1
  return 0
}

export function hitungPerubahanHarga(
  baris: BarisTerimaPo[],
  sekarang: Date = new Date(),
  jendelaHari: number = JENDELA_HARI,
): PerubahanHarga[] {
  const batas = kurangiHari(tanggalWib(sekarang), jendelaHari)

  const perBahan = new Map<string, BarisTerimaPo[]>()
  for (const b of baris) {
    if (!(b.harga_terima > 0)) continue
    const daftar = perBahan.get(b.bahan_baku_id) ?? []
    daftar.push(b)
    perBahan.set(b.bahan_baku_id, daftar)
  }

  const hasil: PerubahanHarga[] = []
  for (const daftar of perBahan.values()) {
    daftar.sort(lebihBaru)
    const terbaru = daftar[0]
    if (terbaru.tanggal_po < batas) continue
    // Pembanding = PO lain yang lebih dulu; baris kembar di PO yang sama dilewati.
    const sebelum = daftar.find(b => b.po_id !== terbaru.po_id)
    if (!sebelum) continue

    const selisih = (terbaru.harga_terima - sebelum.harga_terima) / sebelum.harga_terima
    if (Math.abs(selisih) <= AMBANG_PERUBAHAN) continue

    const qtyTerbaru = daftar
      .filter(b => b.po_id === terbaru.po_id)
      .reduce((s, b) => s + (b.qty_terima ?? 0), 0)
    const diganti = terbaru.satuan_diganti_at ? terbaru.satuan_diganti_at.slice(0, 10) : null

    hasil.push({
      bahan_baku_id: terbaru.bahan_baku_id,
      nama: terbaru.nama,
      satuan: terbaru.satuan,
      harga_terima: terbaru.harga_terima,
      harga_sebelum: sebelum.harga_terima,
      po_id: terbaru.po_id,
      nomor_po: terbaru.nomor_po,
      tanggal_po: terbaru.tanggal_po,
      supplier_nama: terbaru.supplier_nama,
      nomor_po_sebelum: sebelum.nomor_po,
      tanggal_po_sebelum: sebelum.tanggal_po,
      supplier_nama_sebelum: sebelum.supplier_nama,
      selisih_pct: selisih,
      dampak_rp: (terbaru.harga_terima - sebelum.harga_terima) * qtyTerbaru,
      beda_vendor: (terbaru.supplier_nama ?? '') !== (sebelum.supplier_nama ?? ''),
      satuan_diganti_di_antaranya:
        diganti !== null && diganti >= sebelum.tanggal_po && diganti <= terbaru.tanggal_po,
    })
  }

  return hasil.sort((a, b) => Math.abs(b.selisih_pct) - Math.abs(a.selisih_pct))
}

/** Semua titik harga satu bahan, dari PO terlama ke terbaru (untuk grafik riwayat). */
export function riwayatHargaBahan(baris: BarisTerimaPo[], bahanBakuId: string): BarisTerimaPo[] {
  return baris
    .filter(b => b.bahan_baku_id === bahanBakuId && b.harga_terima > 0)
    .sort((a, b) => -lebihBaru(a, b))
}
