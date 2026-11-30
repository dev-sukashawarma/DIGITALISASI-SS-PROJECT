import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  marcomExpenseCreate: vi.fn(),
  marcomExpenseUpdate: vi.fn(),
  marcomExpenseFindUnique: vi.fn(),
  marcomExpenseDelete: vi.fn(),
  marcomExpenseFindMany: vi.fn(),
  outletBudgetAggregate: vi.fn(),
  endorsementFindMany: vi.fn(),
  adFindMany: vi.fn(),
  syncManualExpenseOpex: vi.fn(),
  syncEndorsementOpex: vi.fn(),
  syncAdOpex: vi.fn(),
  deleteOpexByExpenseId: vi.fn(),
  deleteBiayaRab: vi.fn(),
}))

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}))

vi.mock('@/lib/auth', () => ({
  getCurrentUser: mocks.getCurrentUser,
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    outletBudget: { aggregate: mocks.outletBudgetAggregate },
    endorsement: { findMany: mocks.endorsementFindMany },
    ad: { findMany: mocks.adFindMany },
    marcomExpense: {
      create: mocks.marcomExpenseCreate,
      update: mocks.marcomExpenseUpdate,
      findUnique: mocks.marcomExpenseFindUnique,
      delete: mocks.marcomExpenseDelete,
      findMany: mocks.marcomExpenseFindMany,
    },
  },
}))

vi.mock('@/lib/sync-finance-opex', () => ({
  syncManualExpenseOpex: mocks.syncManualExpenseOpex,
  syncEndorsementOpex: mocks.syncEndorsementOpex,
  syncAdOpex: mocks.syncAdOpex,
  deleteOpexByExpenseId: mocks.deleteOpexByExpenseId,
  deleteBiayaRab: mocks.deleteBiayaRab,
}))

import { GET, POST, PATCH, DELETE } from './route'
import { isStaleDeploymentError } from '@/lib/stale-deployment'

describe('/api/opex route handler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentUser.mockResolvedValue({
      id: 'user-1',
      email: 'putri@sukashawarma.com',
      name: 'Putri',
      role: 'MARCOM',
    })
    mocks.syncManualExpenseOpex.mockResolvedValue({ success: true })
  })

  it('menolak request tanpa sesi login (401)', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null)
    const req = new NextRequest('http://localhost:3999/api/opex', {
      method: 'POST',
      body: JSON.stringify({
        expenseDate: '2026-11-28',
        outletId: 'GLOBAL',
        category: 'OPERASIONAL_TRANSPORT',
        paymentSource: 'transfer_pusat',
        amount: '20000',
        description: 'Bensin 2 motor event bogo all outlet',
      }),
    })

    const res = await POST(req)
    expect(res.status).toBe(401)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('menolak akses akun Melani yang dibatasi dari modul OPEX (403)', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({
      id: 'user-melani',
      email: 'melani@sukashawarma.com',
      name: 'Melani',
      role: 'MARCOM',
    })
    const req = new NextRequest('http://localhost:3999/api/opex?month=11&year=2026')
    const res = await GET(req)
    expect(res.status).toBe(403)
  })

  it('berhasil mencatat pengeluaran OPEX manual global dan sinkron ke Finance (201)', async () => {
    mocks.marcomExpenseCreate.mockResolvedValueOnce({ id: BigInt(42) })

    const req = new NextRequest('http://localhost:3999/api/opex', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expenseDate: '2026-11-28',
        outletId: 'GLOBAL',
        category: 'OPERASIONAL_TRANSPORT',
        paymentSource: 'transfer_pusat',
        amount: '20000',
        description: 'Bensin 2 motor event bogo all outlet',
        receiptUrl: null,
      }),
    })

    const res = await POST(req)
    const json = await res.json()

    expect(res.status).toBe(201)
    expect(json).toEqual({ success: true })
    expect(mocks.marcomExpenseCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outletId: null,
          category: 'OPERASIONAL_TRANSPORT',
          amount: 20000,
          description: 'Bensin 2 motor event bogo all outlet',
          paymentSource: 'transfer_pusat',
          receiptUrl: null,
        }),
      })
    )
    expect(mocks.syncManualExpenseOpex).toHaveBeenCalledWith(BigInt(42))
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/dashboard/budget')
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/dashboard/budget/opex')
  })

  it('menolak Dana RAB jika dialokasikan ke GLOBAL pada POST maupun PATCH', async () => {
    const postReq = new NextRequest('http://localhost:3999/api/opex', {
      method: 'POST',
      body: JSON.stringify({
        expenseDate: '2026-11-28',
        outletId: 'GLOBAL',
        category: 'CETAK_BRANDING',
        paymentSource: 'rab',
        amount: '50000',
        description: 'Spanduk grand opening',
      }),
    })
    const postRes = await POST(postReq)
    expect(postRes.status).toBe(400)
    expect(mocks.marcomExpenseCreate).not.toHaveBeenCalled()

    const patchReq = new NextRequest('http://localhost:3999/api/opex', {
      method: 'PATCH',
      body: JSON.stringify({
        source: 'MANUAL',
        sourceId: '42',
        date: '2026-11-28',
        outletId: 'GLOBAL',
        category: 'CETAK_BRANDING',
        paymentSource: 'rab',
        amount: '50000',
        description: 'Spanduk grand opening',
      }),
    })
    const patchRes = await PATCH(patchReq)
    expect(patchRes.status).toBe(400)
    expect(mocks.marcomExpenseUpdate).not.toHaveBeenCalled()
  })

  it('mengembalikan ringkasan OPEX pada GET dengan Cache-Control no-store', async () => {
    mocks.outletBudgetAggregate.mockResolvedValueOnce({ _sum: { targetBudget: 5000000 } })
    mocks.endorsementFindMany.mockResolvedValueOnce([])
    mocks.adFindMany.mockResolvedValueOnce([])
    mocks.marcomExpenseFindMany.mockResolvedValueOnce([
      {
        id: BigInt(10),
        outletId: null,
        category: 'OPERASIONAL_TRANSPORT',
        amount: 20000,
        description: 'Bensin 2 motor event bogo all outlet',
        expenseDate: new Date('2026-11-28T00:00:00.000Z'),
        paymentSource: 'transfer_pusat',
        receiptUrl: null,
        outlet: null,
      },
    ])

    const req = new NextRequest('http://localhost:3999/api/opex?month=11&year=2026&outlet=ALL')
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(json.totalManual).toBe(20000)
    expect(json.totalBudget).toBe(5000000)
    expect(json.remainingBudget).toBe(4980000)
    expect(json.items).toHaveLength(1)
  })

  it('menghapus pengeluaran manual pada DELETE dan membersihkan Finance', async () => {
    mocks.marcomExpenseFindUnique.mockResolvedValueOnce({
      id: BigInt(42),
      expenseId: 'uuid-finance-1',
    })
    mocks.marcomExpenseDelete.mockResolvedValueOnce({ id: BigInt(42) })

    const req = new NextRequest('http://localhost:3999/api/opex?id=42', { method: 'DELETE' })
    const res = await DELETE(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ success: true })
    expect(mocks.deleteOpexByExpenseId).toHaveBeenCalledWith('uuid-finance-1')
    expect(mocks.deleteBiayaRab).toHaveBeenCalledWith(BigInt(42))
    expect(mocks.marcomExpenseDelete).toHaveBeenCalledWith({ where: { id: BigInt(42) } })
  })
})

describe('isStaleDeploymentError', () => {
  it('mendeteksi error Server Action basi setelah redeploy', () => {
    expect(
      isStaleDeploymentError(
        new Error(
          'Server Action "6078e0b85d8a155ad488f8b1fd29cb44fc35f010a0" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action'
        )
      )
    ).toBe(true)
    expect(isStaleDeploymentError(new Error('ChunkLoadError: Loading chunk 123 failed.'))).toBe(true)
    expect(isStaleDeploymentError(new Error('Nominal pengeluaran harus lebih besar dari 0'))).toBe(false)
  })
})
