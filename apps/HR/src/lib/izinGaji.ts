/**
 * Izin melihat/mengubah data gaji di app HR — cermin `can_write_payroll()` di DB
 * (migration 20261211150100). admin_hr butuh `outlet_staff.boleh_lihat_gaji = true`.
 * DB tetap gerbang utama; ini untuk menu, halaman, dan Server Action ber-service-role.
 */
const ROLE_SELALU_BOLEH = ['owner', 'admin', 'developer']

export function punyaIzinGaji(staff: {
  role: string
  status?: string | null
  boleh_lihat_gaji?: boolean | null
}): boolean {
  if (staff.status && staff.status !== 'active') return false
  if (ROLE_SELALU_BOLEH.includes(staff.role)) return true
  return staff.role === 'admin_hr' && staff.boleh_lihat_gaji === true
}

/** Kolom form karyawan yang hanya boleh dikirim oleh pemegang izin gaji. */
export const FIELD_GAJI = [
  'basic_salary', 'allowance_position', 'allowance_presence', 'allowance_meal',
  'allowance_transport', 'allowance_communication', 'sales_bonus', 'deduction_kasbon',
  'deduction_bpjs', 'bank_name', 'bank_account_number', 'bank_account_name',
  'npwp', 'bpjs_ketenagakerjaan', 'bpjs_kesehatan', 'payroll_allocations',
  'entitas_id', 'boleh_lihat_gaji',
] as const

export function adaFieldGaji(values: Record<string, unknown>): boolean {
  return FIELD_GAJI.some((k) => values[k] !== undefined)
}
