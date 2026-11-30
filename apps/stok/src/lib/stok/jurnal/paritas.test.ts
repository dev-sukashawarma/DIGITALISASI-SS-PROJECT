import { describe, it, expect } from 'vitest'
import { bedaQty, bedaPenuh, kartuTakSeimbang } from './paritas'

const item = (over: Record<string, unknown> = {}) => ({
  bahan_baku_id: 'B1',
  saldo_awal_qty: 10,
  masuk_qty: 40,
  pakai_qty: 35,
  waste_qty: 0,
  mutasi_lain_qty: 0,
  stok_sistem_qty: 15,
  stok_fisik_qty: 14,
  selisih_qty: -1,
  stok_sistem_terhitung_qty: 15,
  status: 'MINUS',
  selisih_persen: -6.7,
  diagnostics: [],
  menu_usages: [],
  pakai_rp: 3325000,
  ...over,
})

const snap = (items: any[], totals: Record<string, unknown> = {}) =>
  ({
    items,
    totals: { omzet_rp: 100, potongan_rp: 0, order_count: 3, ...totals },
    menu_breakdown: [],
  }) as any

describe('bedaQty', () => {
  it('kosong untuk dua snapshot identik', () => {
    expect(bedaQty(snap([item()]), snap([item()]))).toEqual([])
  })

  it('melaporkan qty yang berubah dan mengabaikan Rupiah', () => {
    const lama = snap([item()])
    const baru = snap([item({ pakai_qty: 36, pakai_rp: 999 })])
    expect(bedaQty(lama, baru)).toEqual(['B1.pakai_qty: 35 -> 36'])
  })

  it('melaporkan item yang hilang dan yang bertambah', () => {
    const lama = snap([item(), item({ bahan_baku_id: 'B2' })])
    const baru = snap([item(), item({ bahan_baku_id: 'B3' })])
    expect(bedaQty(lama, baru)).toEqual(['B2: hilang', 'B3: tambahan'])
  })

  it('mengabaikan diagnosa NOMINAL_EKSTREM (berbasis Rupiah) tetapi tidak diagnosa lain', () => {
    const ekstrem = { type: 'NOMINAL_EKSTREM', severity: 'danger', message: 'Surplus Rp 53.500' }
    const skala = { type: 'ANOMALI_SKALA', severity: 'danger', message: 'Selisih pas +1 Pack' }
    expect(bedaQty(snap([item({ diagnostics: [skala, ekstrem] })]), snap([item({ diagnostics: [skala] })]))).toEqual([])
    expect(bedaQty(snap([item({ diagnostics: [skala] })]), snap([item({ diagnostics: [] })]))).toEqual([
      `B1.diagnostics[0]: ${JSON.stringify(skala)} -> undefined`,
    ])
  })

  it('melaporkan perubahan omzet di totals', () => {
    expect(bedaQty(snap([item()]), snap([item()], { omzet_rp: 101 }))).toEqual(['totals.omzet_rp: 100 -> 101'])
  })
})

describe('bedaPenuh', () => {
  it('menunjuk path yang berbeda', () => {
    expect(bedaPenuh({ a: { b: 1 } }, { a: { b: 2 } })).toEqual(['a.b: 1 -> 2'])
  })

  it('kosong untuk objek identik termasuk array', () => {
    expect(bedaPenuh({ a: [1, { c: 'x' }] }, { a: [1, { c: 'x' }] })).toEqual([])
  })

  it('melaporkan panjang array yang berbeda', () => {
    expect(bedaPenuh({ a: [1] }, { a: [1, 2] })).toEqual(['a[1]: undefined -> 2'])
  })
})

describe('kartuTakSeimbang', () => {
  const kartu = {
    bahan_baku_id: 'B1',
    saldo_awal_rp: 1050000,
    masuk_rp: 4000000,
    pakai_rp: 3625000,
    waste_rp: 0,
    mutasi_lain_rp: 0,
    stok_sistem_rp: 1425000,
  }

  it('null bila kartu seimbang', () => {
    expect(kartuTakSeimbang(kartu as any)).toBeNull()
  })

  it('pesan bila kartu selisih satu rupiah', () => {
    expect(kartuTakSeimbang({ ...kartu, stok_sistem_rp: 1425001 } as any)).toContain('B1')
  })

  it('memakai masuk_rp_master bila masuk_rp belum ada', () => {
    const { masuk_rp, ...lama } = kartu
    expect(kartuTakSeimbang({ ...lama, masuk_rp_master: masuk_rp } as any)).toBeNull()
  })
})
