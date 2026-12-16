import { describe, expect, it } from 'vitest'
import { buatPenentuSkala } from './skalaBaris'

const O = 'outlet-baru'
const B = 'ayam'

describe('buatPenentuSkala', () => {
  it('baris sebelum opname pertama = satuan besar, sesudahnya satuan kecil (outlet baru)', () => {
    const skala = buatPenentuSkala([{ outlet_id: O, bahan_baku_id: B, transisi_at: '2026-12-05T15:09:42.813+00:00' }])
    // kiriman stok awal 4 Des (sebelum opname pertama 5 Des 22:09 WIB)
    expect(skala.barisSkalaBesar(O, B, '2026-12-04T14:08:49.522+00:00')).toBe(true)
    // pemakaian sesudah opname pertama
    expect(skala.barisSkalaBesar(O, B, '2026-12-06T08:44:21+00:00')).toBe(false)
  })

  it('baris transisi itu sendiri dibaca satuan kecil (saldo_sesudah-nya sudah gram)', () => {
    const t = '2026-12-05T15:09:42.813+00:00'
    const skala = buatPenentuSkala([{ outlet_id: O, bahan_baku_id: B, transisi_at: t }])
    expect(skala.barisSkalaBesar(O, B, t)).toBe(false)
  })

  it('saldo_sebelum baris transisi masih satuan besar, sesudahnya satuan kecil', () => {
    const t = '2026-12-05T15:09:42.813+00:00'
    const skala = buatPenentuSkala([{ outlet_id: O, bahan_baku_id: B, transisi_at: t }])
    expect(skala.saldoSebelumSkalaBesar(O, B, '2026-12-04T00:00:00Z')).toBe(true)
    expect(skala.saldoSebelumSkalaBesar(O, B, t)).toBe(true)
    expect(skala.saldoSebelumSkalaBesar(O, B, '2026-12-06T00:00:00Z')).toBe(false)
  })

  it('format zona waktu berbeda tetap dibandingkan sebagai waktu', () => {
    const skala = buatPenentuSkala([{ outlet_id: O, bahan_baku_id: B, transisi_at: '2026-12-05 22:09:42.813852+07' }])
    expect(skala.barisSkalaBesar(O, B, '2026-12-05T15:00:00Z')).toBe(true)
    expect(skala.barisSkalaBesar(O, B, '2026-12-05T15:10:00Z')).toBe(false)
  })

  it('belum pernah opname sejak batas = semua baris satuan besar', () => {
    const skala = buatPenentuSkala([{ outlet_id: O, bahan_baku_id: B, transisi_at: null }])
    expect(skala.barisSkalaBesar(O, B, '2026-12-06T00:00:00Z')).toBe(true)
  })

  it('pasangan tanpa baris stok_balance tidak dikonversi (perilaku lama)', () => {
    const skala = buatPenentuSkala([])
    expect(skala.barisSkalaBesar(O, B, '2026-12-06T00:00:00Z')).toBe(false)
  })

  it('created_at kosong dianggap sesudah transisi kecuali belum pernah opname', () => {
    const skala = buatPenentuSkala([
      { outlet_id: O, bahan_baku_id: B, transisi_at: '2026-12-05T15:09:42Z' },
      { outlet_id: O, bahan_baku_id: 'sapi', transisi_at: null },
    ])
    expect(skala.barisSkalaBesar(O, B, null)).toBe(false)
    expect(skala.barisSkalaBesar(O, 'sapi', null)).toBe(true)
  })

  it('pasangan baru berskala kecil sejak awal (epoch 1970) selalu dibaca satuan kecil', () => {
    const skala = buatPenentuSkala([
      { outlet_id: O, bahan_baku_id: 'kulit16', transisi_at: '1970-01-01 00:00:00+00' },
    ])
    expect(skala.barisSkalaBesar(O, 'kulit16', '2026-12-15 16:47:36.49707+07')).toBe(false)
    expect(skala.saldoSebelumSkalaBesar(O, 'kulit16', '2026-12-15 16:47:36.49707+07')).toBe(false)
  })
})
