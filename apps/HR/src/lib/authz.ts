import { createServerComponentClient } from '@/lib/supabase-server'
import { getVerifiedUserId } from '@suka/auth'
import { punyaIzinGaji } from '@/lib/izinGaji'

export async function requireRole(
  allowedRoles: string[]
): Promise<{ userId: string; role: string }> {
  const supabase = await createServerComponentClient()
  const userId = await getVerifiedUserId(supabase)
  if (!userId) {
    throw new Error('Unauthorized: sesi tidak ditemukan')
  }

  const { data: staff, error: staffError } = await supabase
    .from('outlet_staff')
    .select('role, status')
    .eq('id', userId)
    .maybeSingle()

  if (staffError) throw new Error(staffError.message)
  // developer = superuser teknis: lolos semua daftar role.
  if (!staff || staff.status !== 'active' || !(allowedRoles.includes(staff.role) || staff.role === 'developer')) {
    throw new Error(`Forbidden: aksi ini hanya untuk role ${allowedRoles.join('/')}`)
  }

  return { userId, role: staff.role }
}

/**
 * Penjaga Server Action yang membaca/menulis data gaji lewat service role
 * (payroll, kasbon, staff_financials, PT pemberi kerja, izin gaji).
 * Cermin `can_write_payroll()` di DB: admin_hr butuh `boleh_lihat_gaji`.
 */
export async function requireIzinGaji(): Promise<{ userId: string; role: string }> {
  const supabase = await createServerComponentClient()
  const userId = await getVerifiedUserId(supabase)
  if (!userId) throw new Error('Unauthorized: sesi tidak ditemukan')

  const { data: staff, error } = await supabase
    .from('outlet_staff')
    .select('role, status, boleh_lihat_gaji')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!staff || !punyaIzinGaji(staff)) {
    throw new Error('Forbidden: butuh izin gaji')
  }
  return { userId, role: staff.role }
}
