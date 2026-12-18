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
  /** Baris karyawan lama yang tidak disentuh karena "Update data jika sudah ada" dimatikan. */
  skippedCount: number
  errors: { name: string; error: string }[]
}

const kunciNama = (n: string) => n.toLowerCase().trim().replace(/\s+/g, ' ')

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
  // Tanpa periode eksplisit → hanya data karyawan; slip & kasbon tidak ditulis.
  // (Dulu default diam-diam Januari 2026 → slip Jan 2026 tertimpa FINAL/PAID.)
  const syncMonth = options?.syncPayrollMonth
  const syncYear = options?.syncPayrollYear
  const sinkronPayroll = syncMonth !== undefined || syncYear !== undefined
  if (
    sinkronPayroll &&
    !(Number.isInteger(syncMonth) && syncMonth! >= 1 && syncMonth! <= 12 &&
      Number.isInteger(syncYear) && syncYear! >= 2020 && syncYear! <= 2100)
  ) {
    throw new Error('Periode payroll tidak valid')
  }

  // Semua karyawan (berpaginasi — PostgREST memotong di 1.000 baris).
  const existingStaff: { id: string; name: string | null; username: string | null }[] = []
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await admin
      .from('outlet_staff')
      .select('id, name, username')
      .order('id')
      .range(dari, dari + 999)
    if (error) throw new Error(`Gagal membaca data karyawan: ${error.message}`)
    existingStaff.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }

  // Dicocokkan lewat NAMA saja (username di berkas dibangkitkan dari nama, jadi
  // bukan identitas). Nama yang dipakai >1 karyawan, atau muncul >1 kali di berkas,
  // TIDAK dicocokkan otomatis — dulu baris seperti itu menimpa orang yang salah.
  const karyawanPerNama = new Map<string, { id: string }[]>()
  const usernameTerpakai = new Set<string>()
  for (const st of existingStaff) {
    if (st.name) {
      const k = kunciNama(st.name)
      karyawanPerNama.set(k, [...(karyawanPerNama.get(k) ?? []), { id: st.id }])
    }
    if (st.username) usernameTerpakai.add(st.username.toLowerCase().trim())
  }
  const jumlahDiBerkas = new Map<string, number>()
  for (const row of rows) {
    const k = kunciNama(row.name)
    jumlahDiBerkas.set(k, (jumlahDiBerkas.get(k) ?? 0) + 1)
  }

  const { data: daftarEntitas } = await admin.from('entitas').select('id, kode')
  const entitasIdPerKode = new Map<string, string>((daftarEntitas ?? []).map((e) => [e.kode, e.id]))

  let insertedCount = 0
  let updatedCount = 0
  let failedCount = 0
  let skippedCount = 0
  const errors: { name: string; error: string }[] = []

  for (const row of rows) {
    try {
      if (row.entitasError) throw new Error(row.entitasError)
      const entitasId = entitasIdPerKode.get(row.entitasKode)
      if (!entitasId) throw new Error(`PT tidak dikenal: ${row.entitasKode}`)
      const cleanNameKey = kunciNama(row.name)
      const cocok = karyawanPerNama.get(cleanNameKey) ?? []
      if (cocok.length > 1) {
        throw new Error(`Ada ${cocok.length} karyawan bernama "${row.name}" — perbarui manual dari halaman karyawan`)
      }
      if (cocok.length === 1 && (jumlahDiBerkas.get(cleanNameKey) ?? 0) > 1) {
        throw new Error(`Nama "${row.name}" muncul lebih dari sekali di berkas — tidak bisa dipastikan baris mana yang benar`)
      }
      const existing = cocok[0]

      let staffId: string
      let salaryForPayroll = row.basicSalary

      if (existing) {
        staffId = existing.id
        if (!updateExisting) {
          skippedCount++
          continue
        }
        {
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
          const { error: finErr } = await admin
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
          if (finErr) throw new Error(`Data karyawan diperbarui, tapi gaji/rekening gagal: ${finErr.message}`)

          updatedCount++
        }
      } else {
        // Create new staff — username dijamin belum dipakai siapa pun.
        const dasarUsername = row.username.toLowerCase().trim()
        let username = dasarUsername
        for (let n = 2; usernameTerpakai.has(username); n++) username = `${dasarUsername}_${n}`
        usernameTerpakai.add(username)
        const email = `${username}@ss.com`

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
          username,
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
        const { error: finInsErr } = await admin.from('staff_financials').insert({
          staff_id: staffId,
          basic_salary: salaryForPayroll,
          allowance_presence: row.mealAllowance || row.allowancePresence,
          allowance_position: 0,
          bank_name: row.bankName || '',
          bank_account_number: row.bankAccountNumber || '',
          bank_account_name: row.bankAccountName || '',
        })
        if (finInsErr) throw new Error(`Akun dibuat, tapi gaji/rekening gagal disimpan: ${finInsErr.message}`)

        insertedCount++
      }

      if (!sinkronPayroll) continue

      // 4. Slip periode ini: slip FINAL tidak pernah ditimpa impor.
      const { data: slipLama, error: slipErr } = await admin
        .from('payroll_records')
        .select('id, status')
        .eq('staff_id', staffId)
        .eq('period_month', syncMonth!)
        .eq('period_year', syncYear!)
        .maybeSingle()
      if (slipErr) throw new Error(`Gagal membaca slip: ${slipErr.message}`)
      if (slipLama && slipLama.status !== 'draft') {
        throw new Error(`Data karyawan tersimpan, tapi slip ${syncMonth}/${syncYear} sudah final — tidak ditimpa`)
      }

      // 5. Kasbon yang sudah terpotong di slip impor (riwayat, langsung lunas).
      //    Sekali per karyawan per periode — impor ulang tidak menggandakannya.
      const alasanKasbon = `Kasbon Periode ${syncMonth}/${syncYear}`
      if (row.cashAdvance > 0) {
        const { data: kasbonAda, error: cekKasbonErr } = await admin
          .from('cash_advances')
          .select('id')
          .eq('staff_id', staffId)
          .eq('reason', alasanKasbon)
          .limit(1)
        if (cekKasbonErr) throw new Error(`Gagal memeriksa kasbon: ${cekKasbonErr.message}`)
        if (!kasbonAda?.length) {
          const { error: kasbonErr } = await admin.from('cash_advances').insert({
            staff_id: staffId,
            amount: row.cashAdvance,
            remaining: 0, // already deducted in payroll
            reason: alasanKasbon,
            status: 'paid_off',
            status_spv: 'approved',
            status_hr: 'approved',
          })
          if (kasbonErr) throw new Error(`Data karyawan tersimpan, tapi kasbon gagal dicatat: ${kasbonErr.message}`)
        }
      }

      // 6. Tulis slip periode (insert baru / perbarui draft).
      const deductionTotal = row.cashAdvance + row.compensation
      const deductionNotes = [
        row.cashAdvance > 0 ? `Kasbon: Rp ${row.cashAdvance.toLocaleString('id-ID')}` : '',
        row.compensation > 0 ? `Ganti Rugi: Rp ${row.compensation.toLocaleString('id-ID')}` : '',
      ]
        .filter(Boolean)
        .join(', ')

      const slip = {
        staff_id: staffId,
        period_month: syncMonth!,
        period_year: syncYear!,
        basic_salary: salaryForPayroll,
        allowance_position: 0,
        allowance_presence: row.mealAllowance || row.allowancePresence,
        bonus: row.overtime,
        bonus_note: row.overtime > 0 ? 'Overtime / Lembur' : null,
        deductions: deductionTotal,
        deduction_note: deductionNotes || null,
        total_salary: row.totalSalary,
        status: 'finalized',
        // Huruf kecil (CHECK DB: unpaid/pending/paid). payment_status diturunkan DB dari dua termin.
        gaji_payment_status: row.paymentStatus === 'PAID' ? 'paid' : 'unpaid',
        bonus_payment_status: row.paymentStatus === 'PAID' ? 'paid' : 'unpaid',
        bonus_status: 'final',
      }
      const { error: tulisSlipErr } = slipLama
        ? await admin.from('payroll_records').update(slip).eq('id', slipLama.id).eq('status', 'draft')
        : await admin.from('payroll_records').insert(slip)
      if (tulisSlipErr) throw new Error(`Data karyawan tersimpan, tapi slip gagal ditulis: ${tulisSlipErr.message}`)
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
    skippedCount,
    errors,
  }
}
