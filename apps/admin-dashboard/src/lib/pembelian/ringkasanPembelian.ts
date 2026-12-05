// Ringkasan pengeluaran pembelian dari item PO yang sudah diterima.
// Nilai = subtotal item (= qty_terima × harga_terima, dicek 5 Des 2026:
// 303/303 baris sama). Tanggal = tanggal PO diverifikasi diterima (WIB),
// sama dengan view `pembelian_supplier_bulanan` yang dulu dipakai halaman ini.

import { tanggalWib, type BarisTerimaPo } from './perubahanHarga'

export type BarisPembelian = BarisTerimaPo & {
  id: string
  qty_terima: number
  nilai: number
  tanggal_terima: string // YYYY-MM-DD (WIB)
  supplier_id: string | null
}

export type FilterPengeluaran = {
  dari: string
  sampai: string
  bahanBakuId?: string | null
  supplierId?: string | null
}

export type PeringkatBahan = { id: string; nama: string; satuan: string; total: number; qty: number; hargaRata: number; porsi: number }
export type PeringkatVendor = { id: string; nama: string; total: number; jumlahPo: number; porsi: number }

export type RingkasanPengeluaran = {
  total: number
  jumlahPo: number
  jumlahVendor: number
  jumlahBahan: number
  perBulan: { bulan: string; total: number }[]
  perBahan: PeringkatBahan[]
  perVendor: PeringkatVendor[]
  rincian: BarisPembelian[]
}

const kunciVendor = (b: BarisPembelian) => b.supplier_id ?? `nama:${b.supplier_nama ?? '-'}`

function daftarBulan(dari: string, sampai: string): string[] {
  const hasil: string[] = []
  let [y, m] = dari.slice(0, 7).split('-').map(Number)
  const akhir = sampai.slice(0, 7)
  for (let i = 0; i < 120; i++) {
    const k = `${y}-${String(m).padStart(2, '0')}`
    if (k > akhir) break
    hasil.push(k)
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
  return hasil
}

export function ringkasPengeluaran(baris: BarisPembelian[], f: FilterPengeluaran): RingkasanPengeluaran {
  const terpilih = baris.filter(b =>
    b.tanggal_terima >= f.dari &&
    b.tanggal_terima <= f.sampai &&
    (!f.bahanBakuId || b.bahan_baku_id === f.bahanBakuId) &&
    (!f.supplierId || kunciVendor(b) === f.supplierId),
  )

  const total = terpilih.reduce((s, b) => s + b.nilai, 0)

  const bulan = new Map(daftarBulan(f.dari, f.sampai).map(k => [k, 0]))
  const bahan = new Map<string, PeringkatBahan>()
  const vendor = new Map<string, PeringkatVendor & { po: Set<string> }>()

  for (const b of terpilih) {
    const k = b.tanggal_terima.slice(0, 7)
    bulan.set(k, (bulan.get(k) ?? 0) + b.nilai)

    const x = bahan.get(b.bahan_baku_id) ?? { id: b.bahan_baku_id, nama: b.nama, satuan: b.satuan, total: 0, qty: 0, hargaRata: 0, porsi: 0 }
    x.total += b.nilai
    x.qty += b.qty_terima
    bahan.set(b.bahan_baku_id, x)

    const kv = kunciVendor(b)
    const v = vendor.get(kv) ?? { id: kv, nama: b.supplier_nama ?? 'Tanpa vendor', total: 0, jumlahPo: 0, porsi: 0, po: new Set<string>() }
    v.total += b.nilai
    v.po.add(b.po_id)
    vendor.set(kv, v)
  }

  const porsi = (n: number) => (total > 0 ? n / total : 0)

  return {
    total,
    jumlahPo: new Set(terpilih.map(b => b.po_id)).size,
    jumlahVendor: vendor.size,
    jumlahBahan: bahan.size,
    perBulan: [...bulan.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, t]) => ({ bulan: k, total: t })),
    perBahan: [...bahan.values()]
      .map(x => ({ ...x, hargaRata: x.qty > 0 ? x.total / x.qty : 0, porsi: porsi(x.total) }))
      .sort((a, b) => b.total - a.total),
    perVendor: [...vendor.values()]
      .map(({ po, ...v }) => ({ ...v, jumlahPo: po.size, porsi: porsi(v.total) }))
      .sort((a, b) => b.total - a.total),
    rincian: [...terpilih].sort((a, b) =>
      a.tanggal_terima !== b.tanggal_terima
        ? (a.tanggal_terima < b.tanggal_terima ? 1 : -1)
        : a.po_created_at < b.po_created_at ? 1 : a.po_created_at > b.po_created_at ? -1 : a.id.localeCompare(b.id),
    ),
  }
}

export type PresetRentang = 'bulan_ini' | 'bulan_lalu' | '3_bulan' | '6_bulan'

export function presetRentang(p: PresetRentang, sekarang: Date = new Date()): { dari: string; sampai: string } {
  const hariIni = tanggalWib(sekarang)
  const [y, m] = hariIni.split('-').map(Number)
  const awal = (mundur: number) => {
    const d = new Date(Date.UTC(y, m - 1 - mundur, 1))
    return d.toISOString().slice(0, 10)
  }
  switch (p) {
    case 'bulan_ini': return { dari: awal(0), sampai: hariIni }
    case '3_bulan': return { dari: awal(2), sampai: hariIni }
    case '6_bulan': return { dari: awal(5), sampai: hariIni }
    case 'bulan_lalu': {
      const akhir = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10)
      return { dari: awal(1), sampai: akhir }
    }
  }
}

export { kunciVendor }
