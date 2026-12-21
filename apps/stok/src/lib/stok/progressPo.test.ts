import { describe, expect, it } from 'vitest'
import { hitungProgressPo, itemPoTuntas, progressPerPo } from './progressPo'

describe('itemPoTuntas', () => {
  it('drift floating point tetap dianggap tuntas (FOIL 250/12)', () => {
    expect(itemPoTuntas({ qty_pesan: '20.8333333333333333', qty_terima: 20.833333333333332, qty_ditolak: 0 })).toBe(true)
  })
  it('kurang sungguhan tidak tuntas', () => {
    expect(itemPoTuntas({ qty_pesan: 1000, qty_terima: 959, qty_ditolak: 0 })).toBe(false)
  })
  it('barang ditolak ikut menuntaskan', () => {
    expect(itemPoTuntas({ qty_pesan: 10, qty_terima: 7, qty_ditolak: 3 })).toBe(true)
  })
  it('belum diterima sama sekali', () => {
    expect(itemPoTuntas({ qty_pesan: 50, qty_terima: null, qty_ditolak: null })).toBe(false)
  })
})

describe('hitungProgressPo', () => {
  it('item diterima sebagian tidak dihitung lengkap (dulu tampil 1/1)', () => {
    const p = hitungProgressPo([
      { purchase_order_id: 'a', qty_pesan: 1000, qty_terima: 959, qty_ditolak: 0, bahan_baku: { nama: 'AYAM', satuan: 'Kg' } },
    ])
    expect(p).toEqual({ lengkap: 0, total: 1, kurang: [{ nama: 'AYAM', sisa: 41, satuan: 'Kg', belumTiba: false }] })
  })
  it('campuran lengkap & kurang', () => {
    const p = hitungProgressPo([
      { purchase_order_id: 'a', qty_pesan: 80, qty_terima: 80, qty_ditolak: 0, bahan_baku: { nama: 'SAOS TOMAT POUCH', satuan: 'Dus' } },
      { purchase_order_id: 'a', qty_pesan: 120, qty_terima: 70, qty_ditolak: 0, bahan_baku: { nama: 'SAUS X HOT', satuan: 'Dus' } },
    ])
    expect(p.lengkap).toBe(1)
    expect(p.total).toBe(2)
    expect(p.kurang).toEqual([{ nama: 'SAUS X HOT', sisa: 50, satuan: 'Dus', belumTiba: false }])
  })
  it('sisa memakai satuan tengah bila satuan_ad_hoc = satuan tengah', () => {
    const p = hitungProgressPo([
      {
        purchase_order_id: 'a', qty_pesan: 2, qty_terima: 1.5, qty_ditolak: 0, satuan_ad_hoc: 'Roll',
        bahan_baku: { nama: 'FOIL 5M', satuan: 'Dus', satuan_tengah: 'Roll', faktor_tengah: 12 },
      },
    ])
    expect(p.kurang[0]).toEqual({ nama: 'FOIL 5M', sisa: 6, satuan: 'Roll', belumTiba: false })
  })
  it('belum tiba ditandai', () => {
    const p = hitungProgressPo([
      { purchase_order_id: 'a', qty_pesan: 200, qty_terima: null, qty_ditolak: 0, bahan_baku: { nama: 'PAPER WRAP', satuan: 'Pack' } },
    ])
    expect(p.kurang[0].belumTiba).toBe(true)
  })
})

describe('progressPerPo', () => {
  it('mengelompokkan per PO', () => {
    const m = progressPerPo([
      { purchase_order_id: 'a', qty_pesan: 1, qty_terima: 1, qty_ditolak: 0 },
      { purchase_order_id: 'b', qty_pesan: 1, qty_terima: 0, qty_ditolak: 0 },
    ])
    expect(m.get('a')?.lengkap).toBe(1)
    expect(m.get('b')?.lengkap).toBe(0)
  })
})
