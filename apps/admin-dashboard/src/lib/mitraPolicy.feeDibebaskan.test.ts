import { describe, it, expect } from 'vitest'
import { resolveMitraPolicy, feeManajemenDibebaskan } from './mitraPolicy'

const SENTUL = '43b7bbd1-1fd4-44b5-87ca-b07a271151af'
const CILEUNGSI_DUMMY = '00000000-0000-0000-0000-000000000001'

describe('pembebasan fee manajemen per bulan', () => {
  it('Sentul November 2026: fee 0, bagi hasil tetap 100%', () => {
    const p = resolveMitraPolicy({ periodFrom: '2026-11-01', isBep: false, outletId: SENTUL })
    expect(p.managementFeePct).toBe(0)
    expect(p.profitSharingPct).toBe(100)
  })
  it('Sentul Oktober & Desember 2026 tetap 3%', () => {
    expect(resolveMitraPolicy({ periodFrom: '2026-10-01', isBep: false, outletId: SENTUL }).managementFeePct).toBe(3)
    expect(resolveMitraPolicy({ periodFrom: '2026-12-01', isBep: false, outletId: SENTUL }).managementFeePct).toBe(3)
  })
  it('outlet lain di November tetap 3%', () => {
    expect(resolveMitraPolicy({ periodFrom: '2026-11-01', isBep: false, outletId: CILEUNGSI_DUMMY }).managementFeePct).toBe(3)
  })
  it('tanpa outletId tidak dibebaskan (perilaku lama)', () => {
    expect(resolveMitraPolicy({ periodFrom: '2026-11-01', isBep: false }).managementFeePct).toBe(3)
    expect(feeManajemenDibebaskan(null, '2026-11-01')).toBe(false)
  })
})

describe('pembebasan fee November 2026 — Pekayon & Kalisari', () => {
  it.each(['550e8400-e29b-41d4-a716-446655440018', '550e8400-e29b-41d4-a716-446655440019'])('%s fee 0 di Nov, 3% di Des', (id) => {
    expect(resolveMitraPolicy({ periodFrom: '2026-11-01', isBep: false, outletId: id }).managementFeePct).toBe(0)
    expect(resolveMitraPolicy({ periodFrom: '2026-12-01', isBep: false, outletId: id }).managementFeePct).toBe(3)
  })
})
