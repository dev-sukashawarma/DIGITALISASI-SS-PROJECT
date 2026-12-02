import { describe, expect, it } from 'vitest'
import { rencanakanSinkronOutlet } from './outletPosSync'

describe('rencanakanSinkronOutlet — sinkronisasi status pending', () => {
  it('otomatis membuat outlet baru di Marcom ketika dibuat berstatus pending di POS dengan status tetap pending', () => {
    const plan = rencanakanSinkronOutlet(
      [
        {
          id: 'pos-pending-1',
          name: 'MITRA KARAWACI BARU',
          type: 'mitra',
          region: 'TANGERANG',
          address: 'Jl. Karawaci No. 10',
          phone: '08123456789',
          status: 'pending',
          isActive: false,
        },
      ],
      [],
      'otomatis'
    )

    expect(plan.creates).toHaveLength(1)
    expect(plan.creates[0]).toMatchObject({
      name: 'MITRA KARAWACI BARU',
      type: 'MITRA',
      posOutletId: 'pos-pending-1',
      status: 'pending',
      isActive: false,
    })
  })

  it('mengubah status outlet Marcom menjadi pending ketika status outlet di POS diubah dari active ke pending', () => {
    const plan = rencanakanSinkronOutlet(
      [
        {
          id: 'pos-1',
          name: 'SUKA SHAWARMA BEJI',
          type: 'internal',
          region: 'DEPOK',
          address: null,
          phone: null,
          status: 'pending',
          isActive: false,
        },
      ],
      [
        {
          id: BigInt(1),
          name: 'SUKA SHAWARMA BEJI',
          type: 'INTERNAL',
          posOutletId: 'pos-1',
          posName: 'SUKA SHAWARMA BEJI',
          posType: 'internal',
          region: 'DEPOK',
          address: null,
          phone: null,
          status: 'active',
          isActive: true,
        },
      ],
      'otomatis'
    )

    expect(plan.updates).toHaveLength(1)
    expect(plan.updates[0].data.status).toBe('pending')
    expect(plan.updates[0].data.isActive).toBe(false)
  })

  it('mengubah status outlet Marcom dari pending ke active saat Go-Live di POS', () => {
    const plan = rencanakanSinkronOutlet(
      [
        {
          id: 'pos-1',
          name: 'MITRA SAWANGAN',
          type: 'mitra',
          status: 'active',
          isActive: true,
        },
      ],
      [
        {
          id: BigInt(2),
          name: 'MITRA SAWANGAN',
          type: 'MITRA',
          posOutletId: 'pos-1',
          posName: 'MITRA SAWANGAN',
          posType: 'mitra',
          region: null,
          address: null,
          phone: null,
          status: 'pending',
          isActive: false,
        },
      ],
      'otomatis'
    )

    expect(plan.updates).toHaveLength(1)
    expect(plan.updates[0].data.status).toBe('active')
    expect(plan.updates[0].data.isActive).toBe(true)
  })

  it('mode penuh tetap menjaga status pending dan mengabaikan pembuatan outlet yang sudah dihapus di POS', () => {
    const plan = rencanakanSinkronOutlet(
      [
        {
          id: 'pos-pending',
          name: 'CABANG PERSIAPAN',
          type: 'internal',
          status: 'pending',
          isActive: false,
        },
        {
          id: 'pos-deleted',
          name: 'CABANG DIHAPUS',
          type: 'internal',
          status: 'inactive',
          isActive: false,
          isDeleted: true,
        },
      ],
      [],
      'penuh'
    )

    expect(plan.creates).toHaveLength(1)
    expect(plan.creates[0].name).toBe('CABANG PERSIAPAN')
    expect(plan.creates[0].status).toBe('pending')
    expect(plan.skipped).toBe(1)
  })
})
