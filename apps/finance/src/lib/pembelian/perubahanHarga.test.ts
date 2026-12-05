import { describe, expect, it } from 'vitest'
import { hitungPerubahanHarga, type BarisTerimaPo } from './perubahanHarga'

function baris(p: Partial<BarisTerimaPo> & Pick<BarisTerimaPo, 'bahan_baku_id' | 'harga_terima' | 'tanggal_po'>): BarisTerimaPo {
  return {
    nama: p.bahan_baku_id.toUpperCase(),
    satuan: 'Kg',
    po_id: `po-${p.tanggal_po}`,
    nomor_po: `PO-${p.tanggal_po}`,
    supplier_nama: 'Vendor A',
    po_created_at: `${p.tanggal_po}T08:00:00Z`,
    ...p,
  }
}

const HARI_INI = new Date('2026-12-05T10:00:00+07:00')

describe('hitungPerubahanHarga', () => {
  it('membandingkan PO terbaru dengan PO sebelumnya, bukan dengan harga master', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'keju', harga_terima: 289047, tanggal_po: '2026-10-01' }),
        baris({ bahan_baku_id: 'keju', harga_terima: 320842.17, tanggal_po: '2026-11-20' }),
      ],
      HARI_INI,
    )
    expect(hasil).toHaveLength(1)
    expect(hasil[0].harga_sebelum).toBe(289047)
    expect(hasil[0].harga_terima).toBe(320842.17)
    expect(hasil[0].selisih_pct).toBeCloseTo(0.11, 2)
  })

  it('urutan input tidak berpengaruh: PO terbaru ditentukan tanggal, lalu jam dibuat', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'foil', harga_terima: 292869, tanggal_po: '2026-11-30', po_id: 'pagi-2', po_created_at: '2026-11-30T09:00:00Z' }),
        baris({ bahan_baku_id: 'foil', harga_terima: 210988.8, tanggal_po: '2026-11-30', po_id: 'pagi-1', po_created_at: '2026-11-30T07:00:00Z' }),
        baris({ bahan_baku_id: 'foil', harga_terima: 100000, tanggal_po: '2026-09-01' }),
      ],
      HARI_INI,
    )
    expect(hasil[0].harga_terima).toBe(292869)
    expect(hasil[0].harga_sebelum).toBe(210988.8)
  })

  it('melewati selisih <= 5% dan PO terbaru yang lebih tua dari 30 hari', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'cup', harga_terima: 41475.7, tanggal_po: '2026-10-01' }),
        baris({ bahan_baku_id: 'cup', harga_terima: 40545, tanggal_po: '2026-11-17' }),
        baris({ bahan_baku_id: 'lama', harga_terima: 100, tanggal_po: '2026-08-01' }),
        baris({ bahan_baku_id: 'lama', harga_terima: 200, tanggal_po: '2026-10-01' }),
      ],
      HARI_INI,
    )
    expect(hasil).toEqual([])
  })

  it('bahan yang baru dibeli sekali tidak punya pembanding dan tidak dihitung', () => {
    const hasil = hitungPerubahanHarga(
      [baris({ bahan_baku_id: 'baru', harga_terima: 92500, tanggal_po: '2026-11-06' })],
      HARI_INI,
    )
    expect(hasil).toEqual([])
  })

  it('beberapa baris bahan sama di satu PO: dipakai sebagai satu pembelian', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'sapi', harga_terima: 90000, tanggal_po: '2026-10-01' }),
        baris({ bahan_baku_id: 'sapi', harga_terima: 95000, tanggal_po: '2026-11-20', po_id: 'x' }),
        baris({ bahan_baku_id: 'sapi', harga_terima: 95000, tanggal_po: '2026-11-20', po_id: 'x' }),
      ],
      HARI_INI,
    )
    expect(hasil[0].harga_sebelum).toBe(90000)
  })

  it('mengurutkan dari selisih terbesar (mutlak)', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'a', harga_terima: 100, tanggal_po: '2026-10-01' }),
        baris({ bahan_baku_id: 'a', harga_terima: 110, tanggal_po: '2026-11-20' }),
        baris({ bahan_baku_id: 'b', harga_terima: 100, tanggal_po: '2026-10-01' }),
        baris({ bahan_baku_id: 'b', harga_terima: 50, tanggal_po: '2026-11-20' }),
      ],
      HARI_INI,
    )
    expect(hasil.map(h => h.bahan_baku_id)).toEqual(['b', 'a'])
  })

  it('menghitung dampak rupiah dari qty PO terbaru, menandai beda vendor & ganti satuan', () => {
    const hasil = hitungPerubahanHarga(
      [
        baris({ bahan_baku_id: 'kertas', harga_terima: 100, tanggal_po: '2026-10-01', supplier_nama: 'A' }),
        baris({ bahan_baku_id: 'kertas', harga_terima: 150, tanggal_po: '2026-11-20', supplier_nama: 'B', qty_terima: 4, satuan_diganti_at: '2026-11-09T03:00:00Z' }),
      ],
      HARI_INI,
    )
    expect(hasil[0].dampak_rp).toBe(200)
    expect(hasil[0].beda_vendor).toBe(true)
    expect(hasil[0].satuan_diganti_di_antaranya).toBe(true)
  })

  it('jendela hari bisa diperlebar', () => {
    const data = [
      baris({ bahan_baku_id: 'x', harga_terima: 100, tanggal_po: '2026-08-01' }),
      baris({ bahan_baku_id: 'x', harga_terima: 200, tanggal_po: '2026-10-01' }),
    ]
    expect(hitungPerubahanHarga(data, HARI_INI)).toHaveLength(0)
    expect(hitungPerubahanHarga(data, HARI_INI, 90)).toHaveLength(1)
  })
})
