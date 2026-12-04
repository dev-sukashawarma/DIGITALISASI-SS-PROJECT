import { describe, it, expect } from 'vitest'
import { hitungManagementFee } from './managementFee'

const inv = (outletId: string, nilaiInvestasi: number, omzetHistoris: number, transfers: { bulan: string; nominal: number }[]) => ({
  outletId, nilaiInvestasi, omzetHistoris, transferHistoris: 0, managementFeeLama: 5, bagiHasilLama: 100, transfers,
})

describe('hitungManagementFee', () => {
  it('belum BEP = 3% omzet kotor (bukan fee lama), sudah BEP = 0%', () => {
    const h = hitungManagementFee({
      periodeDari: '2026-11-01',
      outlets: [{ id: 'a', nama: 'MITRA A' }, { id: 'b', nama: 'MITRA B' }],
      investasi: [
        inv('a', 150_000_000, 0, [{ bulan: '2026-08-01', nominal: 10_000_000 }]),
        inv('b', 125_000_000, 191_000_000, [{ bulan: '2026-08-01', nominal: 1 }]),
      ],
      omzetKotor: new Map([['a', 100_000_000], ['b', 80_000_000]]),
    })
    expect(h.per_outlet).toEqual([
      { outlet: 'MITRA A', status_bep: 'belum_bep', fee_persen: 3, omzet_kotor: 100_000_000, management_fee: 3_000_000 },
      { outlet: 'MITRA B', status_bep: 'sudah_bep', fee_persen: 0, omzet_kotor: 80_000_000, management_fee: 0 },
    ])
    expect(h.total).toBe(3_000_000)
  })
  it('transfer bulan berjalan tidak ikut menentukan BEP', () => {
    const h = hitungManagementFee({
      periodeDari: '2026-11-01',
      outlets: [{ id: 'a', nama: 'MITRA A' }],
      investasi: [inv('a', 100, 0, [{ bulan: '2026-08-01', nominal: 1 }, { bulan: '2026-11-01', nominal: 1_000 }])],
      omzetKotor: new Map([['a', 1_000_000]]),
    })
    expect(h.per_outlet[0].status_bep).toBe('belum_bep')
    expect(h.total).toBe(30_000)
  })
})
