import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/authz', () => ({ requireRole: vi.fn(async () => undefined) }))

const rows: Record<string, unknown> = {}
const updates: unknown[] = []
vi.mock('@/lib/supabase-service', () => ({
  getServiceSupabase: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: rows[table], error: null }) }),
      }),
      update: (v: unknown) => {
        updates.push(v)
        return { eq: async () => ({ error: null }) }
      },
    }),
  }),
}))

import { updateCashDepositMethodAction } from './setoran'

describe('updateCashDepositMethodAction', () => {
  beforeEach(() => {
    updates.length = 0
    rows.cash_transaction = { id: 't1', cash_location_id: 'lama', status: 'reconciled', source_type: 'cash_deposit' }
  })

  it('mengizinkan setoran tunai ke Rekening Petty Cash Tunai pusat (18 Des 2026)', async () => {
    rows.cash_location = { id: 'pc', label: 'Rekening Petty Cash Tunai', kind: 'cash', scope: 'pusat', is_active: true, grup: 'petty_cash' }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'pc' }))
      .resolves.toEqual({ success: true, locationLabel: 'Rekening Petty Cash Tunai' })
    expect(updates).toHaveLength(2)
  })

  it('mengizinkan Rekening Utama dan Rekening Bahan Baku', async () => {
    rows.cash_location = { id: 'ut', label: 'Rekening Utama', kind: 'bank', scope: 'pusat', is_active: true, grup: 'utama' }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'ut' }))
      .resolves.toEqual({ success: true, locationLabel: 'Rekening Utama' })
    rows.cash_location = { id: 'bb', label: 'Rekening Bahan Baku', kind: 'bank', scope: 'pusat', is_active: true, grup: 'bahan_baku' }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'bb' }))
      .resolves.toEqual({ success: true, locationLabel: 'Rekening Bahan Baku' })
  })

  it('menolak rekening tanpa grup pusat, nonaktif, atau milik outlet — pesan sampai ke klien', async () => {
    rows.cash_location = { id: 'kk', label: 'Kas Kecil', kind: 'cash', scope: 'pusat', is_active: true, grup: null }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'kk' }))
      .resolves.toEqual({ success: false, error: 'Setoran harus ke Rekening Utama, Rekening Bahan Baku, atau Rekening Petty Cash pusat' })
    rows.cash_location = { id: 'bt', label: 'Rekening Bahan Baku Tunai', kind: 'cash', scope: 'pusat', is_active: false, grup: 'bahan_baku' }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'bt' }))
      .resolves.toMatchObject({ success: false, error: expect.stringContaining('nonaktif') })
    rows.cash_location = { id: 'ol', label: 'Kas Outlet', kind: 'cash', scope: 'outlet', is_active: true, grup: 'utama' }
    await expect(updateCashDepositMethodAction({ id: 't1', newLocationId: 'ol' }))
      .resolves.toMatchObject({ success: false, error: expect.stringContaining('pusat') })
    expect(updates).toHaveLength(0)
  })
})
