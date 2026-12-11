'use server'

import { createClient } from '@supabase/supabase-js'
import { requireIzinGaji } from '@/lib/authz'
import type { ParsedStaffRow } from '@/lib/parseStaffCsv'

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

export interface BulkImportSummary {
  total: number
  insertedCount: number
  updatedCount: number
  failedCount: number
  errors: { name: string; error: string }[]
}

export async function bulkImportStaffAction(
  rows: ParsedStaffRow[],
  options?: { updateExisting?: boolean; defaultPassword?: string; syncPayrollMonth?: number; syncPayrollYear?: number }
): Promise<BulkImportSummary> {
  await requireIzinGaji() // impor memuat gaji, rekening & status bayar

  const admin = getAdminSupabase()
  const updateExisting = options?.updateExisting ?? true
  const cryptoMod = await import('crypto')
  const explicitDefaultPassword =
    typeof options?.defaultPassword === 'string' && options.defaultPassword.trim().length >= 8
      ? options.defaultPassword.trim()
      : null
  const syncMonth = options?.syncPayrollMonth || 1
  const syncYear = options?.syncPayrollYear || 2026

  // Fetch existing staff for quick duplicate checking
  const { data: existingStaff } = await admin
    .from('outlet_staff')
    .select('id, name, username, role')

  const existingMapByName = new Map<string, any>()
  const existingMapByUsername = new Map<string, any>()

  existingStaff?.forEach((s) => {
    if (s.name) existingMapByName.set(s.name.toLowerCase().trim(), s)
    if (s.username) existingMapByUsername.set(s.username.toLowerCase().trim(), s)
  })

  const { data: daftarEntitas } = await admin.from('entitas').select('id, kode')
  const entitasIdPerKode = new Map<string, string>((daftarEntitas ?? []).map((e) => [e.kode, e.id]))

  let insertedCount = 0
  let updatedCount = 0
  let failedCount = 0
  const errors: { name: string; error: string }[] = []

  for (const row of rows) {
    try {
      if (row.entitasError) throw new Error(row.entitasError)
      const entitasId = entitasIdPerKode.get(row.entitasKode)
      if (!entitasId) throw new Error(`PT tidak dikenal: ${row.entitasKode}`)
      const cleanNameKey = row.name.toLowerCase().trim()
      const cleanUsernameKey = row.username.toLowerCase().trim()

      const existing =
        existingMapByUsername.get(cleanUsernameKey) || existingMapByName.get(cleanNameKey)

      let staffId: string
      let salaryForPayroll = row.basicSalary

      if (existing) {
        staffId = existing.id
        if (updateExisting) {
          // Update existing staff
          const { error: updateStaffErr } = await admin
            .from('outlet_staff')
            .update({
              role: row.role,
              outlet_id: row.outletId || null,
              status: row.status,
              contract_type: row.contractType,
              phone: row.phone || undefined,
              ...(row.entitasDiisi ? { entitas_id: entitasId } : {}),
            })
            .eq('id', existing.id)

          if (updateStaffErr) throw updateStaffErr

          // Preserve the current salary when the import file has no salary value.
          const { data: currentFinancials, error: currentFinancialsError } = await admin
            .from('staff_financials')
            .select('basic_salary')
            .eq('staff_id', existing.id)
            .maybeSingle()
          if (currentFinancialsError) throw currentFinancialsError
          const salaryProvided = row.basicSalaryProvided ?? true
          salaryForPayroll = salaryProvided ? row.basicSalary : Number(currentFinancials?.basic_salary) || 0

          // Upsert financials
          await admin
            .from('staff_financials')
            .upsert(
              {
                staff_id: existing.id,
                basic_salary: salaryForPayroll,
                allowance_presence: row.mealAllowance || row.allowancePresence,
                allowance_position: 0,
                bank_name: row.bankName || '',
                bank_account_number: row.bankAccountNumber || '',
                bank_account_name: row.bankAccountName || '',
              },
              { onConflict: 'staff_id' }
            )

          updatedCount++
        }
      } else {
        // Create new staff
        const email = `${cleanUsernameKey}@ss.com`

        const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'
        const targetOutletId =
          row.role === 'regional_manager' || row.role === 'area_manager'
            ? KANTOR_PUSAT_ID
            : (row.outletId || null)

        const isBackupCrew =
          row.role === 'crew' &&
          (row.name.toLowerCase().includes('backup') || (row as any).label?.toLowerCase().includes('backup'))

        const isTrainee =
          row.role === 'crew' &&
          (row.name.toLowerCase().includes('trainee') ||
            row.contractType === 'intern' ||
            row.statusLabel?.toLowerCase().includes('trainee') ||
            row.positionLabel?.toLowerCase().includes('trainee'))

        // 1. Create Auth User (hindari fallback '123456' statis bila admin tidak menyuplai password kuat)
        const initialPassword =
          explicitDefaultPassword || cryptoMod.randomBytes(12).toString('base64url')
        const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
          email,
          password: initialPassword,
          email_confirm: true,
          user_metadata: {
            role: row.role,
            name: row.name,
            outlet_id: targetOutletId,
          },
        })

        if (authErr) {
          throw new Error(`Gagal create user auth (${authErr.message})`)
        }

        staffId = authUser.user.id

        // 2. Insert into outlet_staff
        const { error: insertStaffErr } = await admin.from('outlet_staff').insert({
          id: staffId,
          entitas_id: entitasId,
          outlet_id: targetOutletId,
          name: row.name,
          username: row.username,
          role: row.role,
          sub_role: isBackupCrew ? 'crew_backup' : isTrainee ? 'crew_trainee' : (row.role === 'crew' ? 'crew_regular' : null),
          onboarding_stage: isTrainee ? 'training_7_days' : 'regular',
          status: row.status,
          contract_type: row.contractType,
          is_bonus_eligible: true,
          phone: row.phone || null,
          leave_quota: 12,
        })

        if (insertStaffErr) {
          await admin.auth.admin.deleteUser(staffId)
          throw insertStaffErr
        }

        // 3. Insert into staff_financials
        await admin.from('staff_financials').insert({
          staff_id: staffId,
          basic_salary: salaryForPayroll,
          allowance_presence: row.mealAllowance || row.allowancePresence,
          allowance_position: 0,
          bank_name: row.bankName || '',
          bank_account_number: row.bankAccountNumber || '',
          bank_account_name: row.bankAccountName || '',
        })

        insertedCount++
      }

      // 4. Sync Kasbon (Cash Advance) if present
      if (row.cashAdvance > 0) {
        await admin.from('cash_advances').insert({
          staff_id: staffId,
          amount: row.cashAdvance,
          remaining: 0, // already deducted in payroll
          reason: `Kasbon Periode ${syncMonth}/${syncYear}`,
          status: 'paid_off',
          status_spv: 'approved',
          status_hr: 'approved',
        })
      }

      // 5. Sync Payroll Record for the period (e.g. Jan 2026)
      const deductionTotal = row.cashAdvance + row.compensation
      const deductionNotes = [
        row.cashAdvance > 0 ? `Kasbon: Rp ${row.cashAdvance.toLocaleString()}` : '',
        row.compensation > 0 ? `Ganti Rugi: Rp ${row.compensation.toLocaleString()}` : '',
      ]
        .filter(Boolean)
        .join(', ')

      await admin.from('payroll_records').upsert(
        {
          staff_id: staffId,
          period_month: syncMonth,
          period_year: syncYear,
          basic_salary: salaryForPayroll,
          allowance_position: 0,
          allowance_presence: row.mealAllowance || row.allowancePresence,
          bonus: row.overtime,
          bonus_note: row.overtime > 0 ? 'Overtime / Lembur' : null,
          deductions: deductionTotal,
          deduction_note: deductionNotes || null,
          total_salary: row.totalSalary,
          status: 'finalized',
          payment_status: row.paymentStatus || 'PAID',
        },
        { onConflict: 'staff_id,period_month,period_year' }
      )
    } catch (err: any) {
      failedCount++
      errors.push({
        name: row.name,
        error: err.message || 'Gagal memproses data karyawan',
      })
    }
  }

  return {
    total: rows.length,
    insertedCount,
    updatedCount,
    failedCount,
    errors,
  }
}
