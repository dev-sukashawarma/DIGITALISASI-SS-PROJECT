import { describe, expect, it } from 'vitest'
import { adaFieldGaji, punyaIzinGaji } from './izinGaji'

describe('punyaIzinGaji (cermin can_write_payroll di DB)', () => {
  it('admin_hr tanpa izin ditolak (kasus Gian)', () => {
    expect(punyaIzinGaji({ role: 'admin_hr', status: 'active', boleh_lihat_gaji: false })).toBe(false)
    expect(punyaIzinGaji({ role: 'admin_hr', status: 'active', boleh_lihat_gaji: null })).toBe(false)
  })

  it('admin_hr dengan izin diterima (kasus Indra)', () => {
    expect(punyaIzinGaji({ role: 'admin_hr', status: 'active', boleh_lihat_gaji: true })).toBe(true)
  })

  it('owner, admin, developer selalu diterima', () => {
    for (const role of ['owner', 'admin', 'developer']) {
      expect(punyaIzinGaji({ role, status: 'active' })).toBe(true)
    }
  })

  it('role lain ditolak walau flag true', () => {
    expect(punyaIzinGaji({ role: 'leader', status: 'active', boleh_lihat_gaji: true })).toBe(false)
  })

  it('akun tidak aktif ditolak', () => {
    expect(punyaIzinGaji({ role: 'owner', status: 'inactive' })).toBe(false)
  })
})

describe('adaFieldGaji', () => {
  it('payload tanpa field gaji (data diri saja) → false', () => {
    expect(adaFieldGaji({ name: 'A', phone: '08', outlet_id: 'x' })).toBe(false)
  })

  it('field gaji yang terisi → true, termasuk entitas_id & boleh_lihat_gaji', () => {
    expect(adaFieldGaji({ name: 'A', basic_salary: 0 })).toBe(true)
    expect(adaFieldGaji({ bank_account_number: '123' })).toBe(true)
    expect(adaFieldGaji({ entitas_id: 'id-akbar' })).toBe(true)
    expect(adaFieldGaji({ boleh_lihat_gaji: false })).toBe(true)
  })

  it('field gaji bernilai undefined diabaikan', () => {
    expect(adaFieldGaji({ name: 'A', basic_salary: undefined, bank_name: undefined })).toBe(false)
  })
})
