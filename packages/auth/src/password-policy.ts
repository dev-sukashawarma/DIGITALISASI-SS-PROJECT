/**
 * Kebijakan keamanan kata sandi & masa berlaku sesi SSO SUKA.
 *
 * - Sesi manusia (cookie): 12 jam (43.200 detik).
 * - Akun non-manusia (`kiosk`, `system_bot`) dikecualikan dari wajib ganti kata sandi
 *   dan timeout pendek agar perangkat kasir/kiosk self-order di outlet tidak terputus.
 */

export const SESSION_COOKIE_MAX_AGE_SEC = 12 * 60 * 60 // 12 jam
export const LONG_LIVED_COOKIE_MAX_AGE_SEC = 365 * 24 * 60 * 60 // 1 tahun (khusus kiosk/system_bot)

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 256

export type PasswordStrengthChecks = {
  minLength: boolean
  hasLower: boolean
  hasUpper: boolean
  hasNumber: boolean
  hasSymbol: boolean
}

export type PasswordValidationResult = {
  valid: boolean
  errors: string[]
  checks: PasswordStrengthChecks
}

export function evaluatePasswordChecks(password: string): PasswordStrengthChecks {
  return {
    minLength: password.length >= PASSWORD_MIN_LENGTH,
    hasLower: /[a-z]/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9\s]/.test(password),
  }
}

export function validatePasswordStrength(
  password: string,
  context?: {
    oldPassword?: string | null
    username?: string | null
    email?: string | null
  }
): PasswordValidationResult {
  const checks = evaluatePasswordChecks(password)
  const errors: string[] = []

  if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(`Kata sandi maksimal ${PASSWORD_MAX_LENGTH} karakter.`)
  }
  if (!checks.minLength) {
    errors.push(`Minimal ${PASSWORD_MIN_LENGTH} karakter.`)
  }
  if (!checks.hasLower) {
    errors.push('Harus mengandung minimal 1 huruf kecil (a-z).')
  }
  if (!checks.hasUpper) {
    errors.push('Harus mengandung minimal 1 huruf besar (A-Z).')
  }
  if (!checks.hasNumber) {
    errors.push('Harus mengandung minimal 1 angka (0-9).')
  }
  if (!checks.hasSymbol) {
    errors.push('Harus mengandung minimal 1 simbol (mis. !@#$%^&*).')
  }

  if (context?.oldPassword && password === context.oldPassword) {
    errors.push('Kata sandi baru tidak boleh sama dengan kata sandi lama.')
  }

  const lowerPwd = password.toLowerCase()
  const username = context?.username?.trim().toLowerCase()
  if (username && username.length >= 3 && lowerPwd.includes(username)) {
    errors.push('Kata sandi tidak boleh mengandung username Anda.')
  }
  const emailLocal = context?.email?.trim().toLowerCase().split('@')[0]
  if (emailLocal && emailLocal.length >= 3 && lowerPwd.includes(emailLocal)) {
    errors.push('Kata sandi tidak boleh mengandung alamat email Anda.')
  }

  return {
    valid: errors.length === 0,
    errors,
    checks,
  }
}

export function isExemptFromPasswordChange(
  staff: { role?: string | null; account_category?: string | null } | null | undefined
): boolean {
  if (!staff) return false
  if (staff.role === 'kiosk') return true
  if (staff.account_category === 'kiosk' || staff.account_category === 'system_bot') return true
  return false
}

export function requiresPasswordChange(
  staff: {
    role?: string | null
    account_category?: string | null
    must_change_password?: boolean | null
  } | null | undefined
): boolean {
  if (!staff) return false
  if (isExemptFromPasswordChange(staff)) return false
  return staff.must_change_password === true
}
