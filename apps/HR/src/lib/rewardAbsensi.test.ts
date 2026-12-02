import { describe, it, expect } from 'vitest'
import {
  REWARD_ABSENSI_AMOUNT,
  formatRewardAbsensiNote,
  hitungRewardAbsensiStaf,
  isEligibleRewardAbsensi,
} from './rewardAbsensi'

describe('rewardAbsensi (Reward Absensi khusus Staff Kantor)', () => {
  it('memberikan Rp 50.000 untuk staff kantor aktif dengan gapok > 0, hadir > 0, dan telat 0 menit', () => {
    for (const role of ['staff_pusat', 'admin_hr', 'admin_finance', 'purchasing', 'developer']) {
      const res = hitungRewardAbsensiStaf({
        role,
        status: 'active',
        basicSalary: 3_000_000,
        attendanceDays: 24,
        lateMinutes: 0,
      })
      expect(res).toEqual({
        bonus: REWARD_ABSENSI_AMOUNT,
        note: formatRewardAbsensiNote(50_000),
      })
    }
  })

  it('tidak memberikan reward jika ada keterlambatan walau 1 menit', () => {
    expect(
      isEligibleRewardAbsensi({
        role: 'staff_pusat',
        status: 'active',
        basicSalary: 3_000_000,
        attendanceDays: 25,
        lateMinutes: 1,
      }),
    ).toBe(false)
  })

  it('tidak memberikan reward untuk kru outlet, AM/RM, atau owner', () => {
    for (const role of ['crew', 'leader', 'kasir', 'kitchen', 'driver', 'area_manager', 'regional_manager', 'owner', 'admin']) {
      expect(
        isEligibleRewardAbsensi({
          role,
          status: 'active',
          basicSalary: 3_000_000,
          attendanceDays: 26,
          lateMinutes: 0,
        }),
      ).toBe(false)
    }
  })

  it('tidak memberikan reward jika gapok Rp 0 (non-payroll/Clorismen), hadir 0 hari, atau inactive', () => {
    expect(
      isEligibleRewardAbsensi({
        role: 'developer',
        status: 'active',
        basicSalary: 0,
        attendanceDays: 3,
        lateMinutes: 0,
      }),
    ).toBe(false)
    expect(
      isEligibleRewardAbsensi({
        role: 'staff_pusat',
        status: 'active',
        basicSalary: 961_538,
        attendanceDays: 0,
        lateMinutes: 0,
      }),
    ).toBe(false)
    expect(
      isEligibleRewardAbsensi({
        role: 'staff_pusat',
        status: 'inactive',
        basicSalary: 3_000_000,
        attendanceDays: 24,
        lateMinutes: 0,
      }),
    ).toBe(false)
  })
})
