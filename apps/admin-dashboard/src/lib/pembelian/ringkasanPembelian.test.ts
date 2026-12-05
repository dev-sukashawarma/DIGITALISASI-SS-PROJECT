import { describe, expect, it } from 'vitest'
import { ringkasPengeluaran, presetRentang, type BarisPembelian } from './ringkasanPembelian'

function b(p: Partial<BarisPembelian> & Pick<BarisPembelian, 'id' | 'bahan_baku_id' | 'po_id' | 'tanggal_terima' | 'nilai'>): BarisPembelian {
  return {
    nama: p.bahan_baku_id.toUpperCase(),
    satuan: 'Kg',
    harga_terima: 10,
    qty_terima: p.nilai / 10,
    nomor_po: `NO-${p.po_id}`,
    tanggal_po: p.tanggal_terima,
    po_created_at: `${p.tanggal_terima}T01:00:00Z`,
    supplier_id: 'v1',
    supplier_nama: 'Vendor 1',
    ...p,
  }
}

const data: BarisPembelian[] = [
  b({ id: '1', bahan_baku_id: 'ayam', po_id: 'p1', tanggal_terima: '2026-10-05', nilai: 1000, supplier_id: 'v1', supplier_nama: 'Vendor 1' }),
  b({ id: '2', bahan_baku_id: 'sapi', po_id: 'p1', tanggal_terima: '2026-10-05', nilai: 500, supplier_id: 'v1', supplier_nama: 'Vendor 1' }),
  b({ id: '3', bahan_baku_id: 'ayam', po_id: 'p2', tanggal_terima: '2026-11-10', nilai: 2000, supplier_id: 'v2', supplier_nama: 'Vendor 2' }),
  b({ id: '4', bahan_baku_id: 'keju', po_id: 'p3', tanggal_terima: '2026-12-01', nilai: 300, supplier_id: 'v2', supplier_nama: 'Vendor 2' }),
]

describe('ringkasPengeluaran', () => {
  it('menjumlah dalam rentang tanggal terima (inklusif)', () => {
    const r = ringkasPengeluaran(data, { dari: '2026-10-05', sampai: '2026-11-10' })
    expect(r.total).toBe(3500)
    expect(r.jumlahPo).toBe(2)
    expect(r.jumlahVendor).toBe(2)
    expect(r.jumlahBahan).toBe(2)
  })

  it('per bulan berurutan dan bulan kosong di tengah tetap muncul dengan 0', () => {
    const r = ringkasPengeluaran(
      [data[0], b({ id: '9', bahan_baku_id: 'ayam', po_id: 'p9', tanggal_terima: '2026-12-02', nilai: 50 })],
      { dari: '2026-10-01', sampai: '2026-12-31' },
    )
    expect(r.perBulan).toEqual([
      { bulan: '2026-10', total: 1000 },
      { bulan: '2026-11', total: 0 },
      { bulan: '2026-12', total: 50 },
    ])
  })

  it('per bahan & per vendor diurutkan dari nilai terbesar, dengan porsi', () => {
    const r = ringkasPengeluaran(data, { dari: '2026-01-01', sampai: '2026-12-31' })
    expect(r.perBahan.map(x => [x.id, x.total])).toEqual([['ayam', 3000], ['sapi', 500], ['keju', 300]])
    expect(r.perBahan[0].hargaRata).toBe(10)
    expect(r.perVendor.map(x => [x.id, x.total, x.jumlahPo])).toEqual([['v2', 2300, 2], ['v1', 1500, 1]])
    expect(r.perVendor[0].porsi).toBeCloseTo(2300 / 3800)
  })

  it('filter bahan & vendor mempersempit semua angka, termasuk rincian', () => {
    const r = ringkasPengeluaran(data, { dari: '2026-01-01', sampai: '2026-12-31', bahanBakuId: 'ayam', supplierId: 'v2' })
    expect(r.total).toBe(2000)
    expect(r.rincian.map(x => x.id)).toEqual(['3'])
  })

  it('rincian diurutkan dari tanggal terima terbaru', () => {
    const r = ringkasPengeluaran(data, { dari: '2026-01-01', sampai: '2026-12-31' })
    expect(r.rincian.map(x => x.id)).toEqual(['4', '3', '1', '2'])
  })
})

describe('presetRentang', () => {
  const hari = new Date('2026-12-05T10:00:00+07:00')
  it('bulan ini, 3 & 6 bulan dihitung dari awal bulan (WIB)', () => {
    expect(presetRentang('bulan_ini', hari)).toEqual({ dari: '2026-12-01', sampai: '2026-12-05' })
    expect(presetRentang('3_bulan', hari)).toEqual({ dari: '2026-10-01', sampai: '2026-12-05' })
    expect(presetRentang('6_bulan', hari)).toEqual({ dari: '2026-07-01', sampai: '2026-12-05' })
  })
  it('bulan lalu = sebulan penuh', () => {
    expect(presetRentang('bulan_lalu', hari)).toEqual({ dari: '2026-11-01', sampai: '2026-11-30' })
  })
})
