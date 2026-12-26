import { describe, it, expect } from 'vitest'
import {
  SESSION_COOKIE_MAX_AGE_SEC,
  isExemptFromPasswordChange,
  requiresPasswordChange,
  validatePasswordStrength,
} from './password-policy'

describe('password-policy', () => {
  it('sets default human session cookie maxAge to 12 hours', () => {
    expect(SESSION_COOKIE_MAX_AGE_SEC).toBe(43200)
  })

  it('accepts strong password matching all required rules', () => {
    const res = validatePasswordStrength('Suka!2026', {
      oldPassword: 'OldPassword!1',
      username: 'budi_kasir',
      email: 'budi@sukashawarma.com',
    })
    expect(res.valid).toBe(true)
    expect(res.errors).toEqual([])
    expect(res.checks).toEqual({
      minLength: true,
      hasLower: true,
      hasUpper: true,
      hasNumber: true,
      hasSymbol: true,
    })
  })

  it('rejects password missing length, upper, lower, number, or symbol', () => {
    expect(validatePasswordStrength('Ab1!').valid).toBe(false)
    expect(validatePasswordStrength('lowercase1!').checks.hasUpper).toBe(false)
    expect(validatePasswordStrength('UPPERCASE1!').checks.hasLower).toBe(false)
    expect(validatePasswordStrength('NoNumber!@#').checks.hasNumber).toBe(false)
    expect(validatePasswordStrength('NoSymbol123').checks.hasSymbol).toBe(false)
  })

  it('rejects reusing old password or embedding username/email local part', () => {
    expect(validatePasswordStrength('Same!2026', { oldPassword: 'Same!2026' }).valid).toBe(false)
    expect(validatePasswordStrength('Budi!2026', { username: 'budi' }).valid).toBe(false)
    expect(validatePasswordStrength('Admin!2026', { email: 'admin@sukashawarma.com' }).valid).toBe(false)
  })

  it('exempts kiosk and uses DB flag for system_bot admin accounts', () => {
    expect(isExemptFromPasswordChange({ role: 'kiosk', account_category: 'employee' })).toBe(true)
    expect(isExemptFromPasswordChange({ role: 'crew', account_category: 'kiosk' })).toBe(true)
    expect(isExemptFromPasswordChange({ role: 'admin', account_category: 'system_bot' })).toBe(false)
    expect(isExemptFromPasswordChange({ role: 'admin', account_category: 'employee' })).toBe(false)

    expect(requiresPasswordChange({ role: 'kiosk', must_change_password: true })).toBe(false)
    expect(requiresPasswordChange({ role: 'admin', account_category: 'system_bot', must_change_password: true })).toBe(true)
    expect(requiresPasswordChange({ role: 'leader', account_category: 'system_bot', must_change_password: false })).toBe(false)
    expect(requiresPasswordChange({ role: 'admin', account_category: 'employee', must_change_password: true })).toBe(true)
    expect(requiresPasswordChange({ role: 'admin', account_category: 'employee', must_change_password: false })).toBe(false)
  })
})
