/**
 * Aturan otomatis Reward Absensi khusus Staff Kantor (Head Office).
 *
 * Kriteria:
 * - Role termasuk staff kantor (`staff_pusat`, `admin_hr`, `admin_finance`, `purchasing`, `developer`)
 *   — mengecualikan kru outlet, AM/RM (sudah punya bonus omset), owner, dan akun sistem.
 * - Status karyawan aktif (`status === 'active'` atau tidak diset `inactive`).
 * - Memiliki gaji pokok > 0 (mengecualikan akun non-payroll seperti Clorismen).
 * - Hadir minimal 1 hari di bulan berjalan (mengecualikan staf belum masuk / cuti penuh).
 * - Tidak pernah terlambat sama sekali (`lateMinutes === 0`).
 */

export const REWARD_ABSENSI_AMOUNT = 50_000
export const REWARD_ABSENSI_NOTE_LABEL = 'Reward Absensi (Staff Office)'

const OFFICE_REWARD_ROLES = new Set([
  'staff_pusat',
  'admin_hr',
  'admin_finance',
  'purchasing',
  'developer',
])

export function isOfficeRewardRole(role?: string | null): boolean {
  return OFFICE_REWARD_ROLES.has((role || '').trim().toLowerCase())
}

export function isEligibleRewardAbsensi(params: {
  role?: string | null
  status?: string | null
  basicSalary?: number | null
  attendanceDays?: number | null
  lateMinutes?: number | null
}): boolean {
  if (params.status && params.status.toLowerCase() !== 'active') return false
  if (!isOfficeRewardRole(params.role)) return false
  if ((Number(params.basicSalary) || 0) <= 0) return false
  if ((Number(params.attendanceDays) || 0) <= 0) return false
  if ((Number(params.lateMinutes) || 0) > 0) return false
  return true
}

export function formatRewardAbsensiNote(amount = REWARD_ABSENSI_AMOUNT): string {
  return `${REWARD_ABSENSI_NOTE_LABEL}: Rp ${amount.toLocaleString('id-ID')}`
}

export function hitungRewardAbsensiStaf(params: {
  role?: string | null
  status?: string | null
  basicSalary?: number | null
  attendanceDays?: number | null
  lateMinutes?: number | null
}): { bonus: number; note: string } | null {
  if (!isEligibleRewardAbsensi(params)) return null
  return {
    bonus: REWARD_ABSENSI_AMOUNT,
    note: formatRewardAbsensiNote(REWARD_ABSENSI_AMOUNT),
  }
}
