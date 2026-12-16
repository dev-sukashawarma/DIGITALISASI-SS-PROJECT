'use server'

import { createClient } from '@supabase/supabase-js'
import { requireIzinGaji, requireRole } from '@/lib/authz'
import { adaFieldGaji, perubahanPeranButuhIzinGaji } from '@/lib/izinGaji'
import { alasanTolakKelolaAkun } from '@/lib/peranAkun'
import type { StaffFormValues } from '@/lib/types'


async function getActorInfo(admin: any, userId?: string) {
  if (!userId) return { id: null, name: 'HR Admin' }
  try {
    const { data } = await admin.from('outlet_staff').select('id, name').eq('id', userId).maybeSingle()
    return { id: userId, name: data?.name || 'HR Admin' }
  } catch {
    return { id: userId, name: 'HR Admin' }
  }
}

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

/**
 * Tolak bila pemanggil tidak boleh mengelola akun target (lihat lib/peranAkun.ts):
 * admin_hr tak boleh menyentuh/memberi peran owner/admin/developer, tak ada yang
 * boleh mengubah peran/status/menghapus akun sendiri.
 */
async function jagaKelolaAkun(
  admin: any,
  pemanggil: { userId: string; role: string },
  target: { id?: string | null; peranBaru?: string | null; aksiAkses?: boolean }
) {
  let peranLama: string | null = null
  if (target.id) {
    const { data, error } = await admin.from('outlet_staff').select('role').eq('id', target.id).maybeSingle()
    if (error) throw new Error(error.message)
    peranLama = data?.role ?? null
  }
  const alasan = alasanTolakKelolaAkun({
    pemanggilId: pemanggil.userId,
    pemanggilPeran: pemanggil.role,
    targetId: target.id,
    targetPeranLama: peranLama,
    targetPeranBaru: target.peranBaru,
    aksiAkses: target.aksiAkses,
  })
  if (alasan) throw new Error(`Forbidden: ${alasan}`)
}

export async function createStaffSync(values: StaffFormValues): Promise<{ ok: boolean; staff_id?: string; error?: string }> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])
    if (
      adaFieldGaji(values as unknown as Record<string, unknown>) ||
      perubahanPeranButuhIzinGaji(null, values.role)
    ) await requireIzinGaji()

    const admin = getAdminSupabase()
    await jagaKelolaAkun(admin, authUser, { peranBaru: values.role })
  
  const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

  const {
    name, username, password, role, sub_role, onboarding_stage, training_start_date,
    outlet_id, outlet_ids,
    nik, email: personal_email, phone, address_ktp, address_domicile,
    birth_place, birth_date, gender, religion,
    emergency_name, emergency_relationship, emergency_phone,
    nip, contract_type, join_date, resign_date, leave_quota,
    basic_salary, allowance_position, allowance_presence,
    allowance_meal, allowance_transport, allowance_communication,
    sales_bonus, deduction_kasbon, deduction_bpjs,
    entitas_id, boleh_lihat_gaji,
    bank_name, bank_account_number, bank_account_name,
    npwp, bpjs_ketenagakerjaan, bpjs_kesehatan
  } = values as any


  const isPusatRole = role === 'regional_manager' || role === 'area_manager'
  let finalOutletId = isPusatRole ? KANTOR_PUSAT_ID : (outlet_id || null)
  if (role === 'crew' && sub_role === 'crew_backup') {
    finalOutletId = (outlet_ids && outlet_ids.length > 0) ? outlet_ids[0] : (outlet_id || KANTOR_PUSAT_ID)
  }

  const cleanNik = typeof nik === 'string' && nik.trim() ? nik.trim() : null
  const cleanNip = typeof nip === 'string' && nip.trim() ? nip.trim() : null
  const cleanPersonalEmail = typeof personal_email === 'string' && personal_email.trim() ? personal_email.trim() : null
  const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : null

  // Pre-check duplicate NIK
  if (cleanNik) {
    const { data: conflictNik } = await admin
      .from('outlet_staff')
      .select('id, name, username, outlets!outlet_id(name)')
      .eq('nik', cleanNik)
      .maybeSingle()
    if (conflictNik) {
      const outletName = (conflictNik as any).outlets?.name || 'Pusat'
      return { ok: false, error: `NIK "${cleanNik}" sudah terdaftar atas nama karyawan "${conflictNik.name}" (${outletName}). Mohon periksa kembali data NIK.` }
    }
  }

  // Pre-check duplicate NIP
  if (cleanNip) {
    const { data: conflictNip } = await admin
      .from('outlet_staff')
      .select('id, name, username, outlets!outlet_id(name)')
      .eq('nip', cleanNip)
      .maybeSingle()
    if (conflictNip) {
      const outletName = (conflictNip as any).outlets?.name || 'Pusat'
      return { ok: false, error: `NIP "${cleanNip}" sudah terdaftar atas nama karyawan "${conflictNip.name}" (${outletName}). Mohon periksa kembali data NIP.` }
    }
  }

  const email = `${String(username).toLowerCase().replace(/[^a-z0-9_]/g, '')}@ss.com`

  // 1. Create auth user
  const { data: newUser, error: createError } = await admin.auth.admin.createUser({
    email,
    password: password || '123456',
    email_confirm: true,
    user_metadata: { role, name, outlet_id: finalOutletId },
  })
  if (createError) return { ok: false, error: `Gagal membuat akun auth: ${createError.message}` }

  const staffId = newUser.user.id

  // 2. Insert into outlet_staff
  const { error: insertError } = await admin.from('outlet_staff').insert({
    id: staffId,
    outlet_id: finalOutletId,
    ...(entitas_id ? { entitas_id } : {}),
    ...(boleh_lihat_gaji !== undefined ? { boleh_lihat_gaji: Boolean(boleh_lihat_gaji) } : {}),
    name,
    role,
    sub_role: role === 'crew' ? (sub_role || 'crew_regular') : null,
    onboarding_stage: role === 'crew' ? (onboarding_stage || 'regular') : 'regular',
    training_start_date: (role === 'crew' && (onboarding_stage === 'training_7_days' || onboarding_stage === 'ojt'))
      ? (training_start_date || join_date || new Date().toISOString().split('T')[0])
      : null,
    username,
    status: 'active',
    is_bonus_eligible: values.is_bonus_eligible !== undefined ? values.is_bonus_eligible : true,
    nik: cleanNik,
    email: cleanPersonalEmail,
    phone: cleanPhone,
    address_ktp: address_ktp || null,
    address_domicile: address_domicile || null,
    birth_place: birth_place || null,
    birth_date: birth_date || null,
    gender: gender || null,
    religion: religion || null,
    emergency_name: emergency_name || null,
    emergency_relationship: emergency_relationship || null,
    emergency_phone: emergency_phone || null,
    nip: cleanNip,
    contract_type: contract_type || null,
    join_date: join_date || null,
    resign_date: resign_date || null,
    leave_quota: typeof leave_quota === 'number' ? leave_quota : 12,
  })

  if (insertError) {
    await admin.auth.admin.deleteUser(staffId)
    if (insertError.code === '23505' || insertError.message.includes('outlet_staff_nik_key')) {
      return { ok: false, error: `NIK "${cleanNik}" sudah terdaftar pada karyawan lain. Mohon gunakan NIK yang berbeda.` }
    }
    if (insertError.code === '23505' || insertError.message.includes('outlet_staff_nip_key')) {
      return { ok: false, error: `NIP "${cleanNip}" sudah terdaftar pada karyawan lain.` }
    }
    if (insertError.code === '23505' || insertError.message.includes('outlet_staff_username_key')) {
      return { ok: false, error: `Username sudah terdaftar pada karyawan lain.` }
    }
    return { ok: false, error: `Gagal menyimpan data staff: ${insertError.message}` }
  }

  // 3. Financials
  if (
    bank_name ||
    bank_account_number ||
    bank_account_name ||
    basic_salary !== undefined ||
    allowance_meal !== undefined ||
    allowance_transport !== undefined ||
    allowance_communication !== undefined ||
    sales_bonus !== undefined ||
    deduction_kasbon !== undefined ||
    deduction_bpjs !== undefined
  ) {
    await admin.from('staff_financials').insert({
      staff_id: staffId,
      basic_salary: basic_salary || 0,
      allowance_meal: allowance_meal || 0,
      allowance_transport: allowance_transport || 0,
      allowance_communication: allowance_communication || 0,
      sales_bonus: sales_bonus || 0,
      deduction_kasbon: deduction_kasbon || 0,
      deduction_bpjs: deduction_bpjs || 0,
      allowance_position: allowance_position || 0,
      allowance_presence: allowance_presence || 0,
      bank_name: bank_name || '',
      bank_account_number: bank_account_number || '',
      bank_account_name: bank_account_name || '',
      npwp: (typeof npwp === 'string' && npwp.trim()) || null,
      bpjs_ketenagakerjaan: (typeof bpjs_ketenagakerjaan === 'string' && bpjs_ketenagakerjaan.trim()) || null,
      bpjs_kesehatan: (typeof bpjs_kesehatan === 'string' && bpjs_kesehatan.trim()) || null,
    })
  }

  const isMultiOutlet = role === 'leader' || role === 'area_manager' || (role === 'crew' && sub_role === 'crew_backup')
  if (isMultiOutlet && Array.isArray(outlet_ids)) {
    const finalOutletIds = role === 'area_manager'
      ? Array.from(new Set([...outlet_ids, KANTOR_PUSAT_ID]))
      : Array.from(new Set(outlet_ids))
    if (finalOutletIds.length > 0) {
      const rows = finalOutletIds.map((oid: string) => ({ staff_id: staffId, outlet_id: oid }))
      await admin.from('staff_outlets').insert(rows)
    }
  }

    // Log creation
    try {
      const actor = await getActorInfo(admin, authUser?.userId)
      let outletName = 'Kantor Pusat'
      if (finalOutletId && finalOutletId !== KANTOR_PUSAT_ID) {
        const { data: oData } = await admin.from('outlets').select('name').eq('id', finalOutletId).maybeSingle()
        if (oData?.name) outletName = oData.name
      }
      await admin.from('staff_activity_logs').insert({
        staff_id: staffId,
        action_type: 'CREATED',
        title: 'Pendaftaran Karyawan Baru',
        description: `Karyawan baru "${name}" didaftarkan sebagai ${String(role).toUpperCase().replace(/_/g, ' ')} di cabang ${outletName}.`,
        actor_id: actor.id,
        actor_name: actor.name,
        metadata: {
          role,
          sub_role,
          outlet_id: finalOutletId,
          outlet_name: outletName,
          join_date,
          onboarding_stage,
          basic_salary: basic_salary || 0,
        },
      })
    } catch (logErr: any) {
      console.warn('Gagal mencatat log pembuatan staf:', logErr?.message)
    }

    return { ok: true, staff_id: staffId }
  } catch (err: any) {
    return { ok: false, error: err.message || 'Terjadi kesalahan sistem saat membuat staf' }
  }
}

export async function updateStaffSync(vars: { staff_id: string } & Partial<StaffFormValues>): Promise<{ ok: boolean; staff_id?: string; error?: string }> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])

    const admin = getAdminSupabase()
    const { staff_id, ...values } = vars
    if (!staff_id) return { ok: false, error: 'ID staf tidak valid' }
    await jagaKelolaAkun(admin, authUser, {
      id: staff_id,
      peranBaru: values.role,
      // status bukan bagian StaffFormValues, tapi dibaca di bawah (values as any) — jaga juga.
      aksiAkses: (values as any).status !== undefined && (values as any).status !== 'active',
    })
    if (adaFieldGaji(values as unknown as Record<string, unknown>)) await requireIzinGaji()
    if (values.role !== undefined) {
      const { data: lama } = await admin.from('outlet_staff').select('role').eq('id', staff_id).maybeSingle()
      if (perubahanPeranButuhIzinGaji(lama?.role, values.role)) await requireIzinGaji()
    }

    const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

    const {
      name, role, sub_role, onboarding_stage, training_start_date,
      outlet_id, outlet_ids, status, is_bonus_eligible,
      nik, email: personal_email, phone, address_ktp, address_domicile,
      birth_place, birth_date, gender, religion,
      emergency_name, emergency_relationship, emergency_phone,
      nip, contract_type, join_date, resign_date, leave_quota,
      basic_salary, allowance_position, allowance_presence,
      allowance_meal, allowance_transport, allowance_communication,
      sales_bonus, deduction_kasbon, deduction_bpjs,
      entitas_id, boleh_lihat_gaji,
      bank_name, bank_account_number, bank_account_name,
      npwp, bpjs_ketenagakerjaan, bpjs_kesehatan
    } = values as any


    const cleanNik = typeof nik === 'string' && nik.trim() ? nik.trim() : null
    const cleanNip = typeof nip === 'string' && nip.trim() ? nip.trim() : null
    const cleanPersonalEmail = typeof personal_email === 'string' && personal_email.trim() ? personal_email.trim() : null
    const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : null

    // 1. Check duplicate NIK if provided
    if (cleanNik) {
      const { data: conflictNik } = await admin
        .from('outlet_staff')
        .select('id, name, username, outlets!outlet_id(name)')
        .eq('nik', cleanNik)
        .neq('id', staff_id)
        .maybeSingle()

      if (conflictNik) {
        const outletName = (conflictNik as any).outlets?.name || 'Pusat'
        return { ok: false, error: `NIK "${cleanNik}" sudah terdaftar atas nama karyawan "${conflictNik.name}" (${outletName}). Mohon periksa kembali NIK yang dimasukkan.` }
      }
    }

    // 2. Check duplicate NIP if provided
    if (cleanNip) {
      const { data: conflictNip } = await admin
        .from('outlet_staff')
        .select('id, name, username, outlets!outlet_id(name)')
        .eq('nip', cleanNip)
        .neq('id', staff_id)
        .maybeSingle()

      if (conflictNip) {
        const outletName = (conflictNip as any).outlets?.name || 'Pusat'
        return { ok: false, error: `NIP "${cleanNip}" sudah terdaftar atas nama karyawan "${conflictNip.name}" (${outletName}). Mohon periksa kembali NIP yang dimasukkan.` }
      }
    }

    // 3. Build outlet_staff patch
    const patch: Record<string, unknown> = {}
    if (name !== undefined) patch.name = name
    if (role !== undefined) patch.role = role
    if (role === 'regional_manager' || role === 'area_manager') {
      patch.outlet_id = KANTOR_PUSAT_ID
    } else if (role === 'crew' && sub_role === 'crew_backup') {
      patch.outlet_id = (outlet_ids && outlet_ids.length > 0) ? outlet_ids[0] : (outlet_id || KANTOR_PUSAT_ID)
    } else if (outlet_id !== undefined) {
      patch.outlet_id = outlet_id || null
    }
    if (sub_role !== undefined) patch.sub_role = role === 'crew' ? (sub_role || 'crew_regular') : null
    if (onboarding_stage !== undefined) patch.onboarding_stage = onboarding_stage
    if (training_start_date !== undefined) patch.training_start_date = training_start_date || null
    if (status !== undefined) patch.status = status
    if (is_bonus_eligible !== undefined) patch.is_bonus_eligible = Boolean(is_bonus_eligible)
    if (nik !== undefined) patch.nik = cleanNik
    if (personal_email !== undefined) patch.email = cleanPersonalEmail
    if (phone !== undefined) patch.phone = cleanPhone
    if (address_ktp !== undefined) patch.address_ktp = address_ktp || null
    if (address_domicile !== undefined) patch.address_domicile = address_domicile || null
    if (birth_place !== undefined) patch.birth_place = birth_place || null
    if (birth_date !== undefined) patch.birth_date = birth_date || null
    if (gender !== undefined) patch.gender = gender || null
    if (religion !== undefined) patch.religion = religion || null
    if (emergency_name !== undefined) patch.emergency_name = emergency_name || null
    if (emergency_relationship !== undefined) patch.emergency_relationship = emergency_relationship || null
    if (emergency_phone !== undefined) patch.emergency_phone = emergency_phone || null
    if (nip !== undefined) patch.nip = cleanNip
    if (contract_type !== undefined) patch.contract_type = contract_type || null
    if (join_date !== undefined) patch.join_date = join_date || null
    if (resign_date !== undefined) patch.resign_date = resign_date || null
    if (leave_quota !== undefined) patch.leave_quota = leave_quota !== null ? Number(leave_quota) : 12
    if (entitas_id) patch.entitas_id = entitas_id
    if (boleh_lihat_gaji !== undefined) patch.boleh_lihat_gaji = Boolean(boleh_lihat_gaji)

    if (Object.keys(patch).length > 0) {
      const { error: updateError } = await admin.from('outlet_staff').update(patch).eq('id', staff_id)
      if (updateError) {
        if (updateError.code === '23505' || updateError.message.includes('outlet_staff_nik_key')) {
          return { ok: false, error: `NIK yang dimasukkan sudah terdaftar pada karyawan lain. Mohon gunakan NIK yang berbeda.` }
        }
        if (updateError.code === '23505' || updateError.message.includes('outlet_staff_nip_key')) {
          return { ok: false, error: `NIP yang dimasukkan sudah terdaftar pada karyawan lain.` }
        }
        if (updateError.code === '23505' || updateError.message.includes('outlet_staff_username_key')) {
          return { ok: false, error: `Username sudah digunakan oleh akun lain.` }
        }
        return { ok: false, error: `Gagal memperbarui profil staf: ${updateError.message}` }
      }
    }

    // 4. Update / Upsert staff_financials
    const hasFinancialsInput =
      basic_salary !== undefined ||
      allowance_meal !== undefined ||
      allowance_transport !== undefined ||
      allowance_communication !== undefined ||
      sales_bonus !== undefined ||
      deduction_kasbon !== undefined ||
      deduction_bpjs !== undefined ||
      allowance_position !== undefined ||
      allowance_presence !== undefined ||
      bank_name !== undefined ||
      bank_account_number !== undefined ||
      bank_account_name !== undefined ||
      npwp !== undefined ||
      bpjs_ketenagakerjaan !== undefined ||
      bpjs_kesehatan !== undefined

    if (hasFinancialsInput) {
      const existingFinancialsResult = basic_salary === undefined
        ? await admin.from('staff_financials').select('basic_salary').eq('staff_id', staff_id).maybeSingle()
        : null
      if (existingFinancialsResult?.error) {
        return { ok: false, error: `Gagal membaca gaji karyawan: ${existingFinancialsResult.error.message}` }
      }
      const finPayload = {
        staff_id,
        basic_salary: basic_salary ?? existingFinancialsResult?.data?.basic_salary ?? 0,
        allowance_meal: allowance_meal || 0,
        allowance_transport: allowance_transport || 0,
        allowance_communication: allowance_communication || 0,
        sales_bonus: sales_bonus || 0,
        deduction_kasbon: deduction_kasbon || 0,
        deduction_bpjs: deduction_bpjs || 0,
        allowance_position: allowance_position || 0,
        allowance_presence: allowance_presence || 0,
        bank_name: bank_name || '',
        bank_account_number: bank_account_number || '',
        bank_account_name: bank_account_name || '',
        npwp: (typeof npwp === 'string' && npwp.trim()) || null,
        bpjs_ketenagakerjaan: (typeof bpjs_ketenagakerjaan === 'string' && bpjs_ketenagakerjaan.trim()) || null,
        bpjs_kesehatan: (typeof bpjs_kesehatan === 'string' && bpjs_kesehatan.trim()) || null,
        updated_at: new Date().toISOString(),
      }

      const { error: finError } = await admin.from('staff_financials').upsert(finPayload, { onConflict: 'staff_id' })
      if (finError) return { ok: false, error: `Gagal menyimpan data finansial: ${finError.message}` }
    }

    // 5. Update staff_outlets
    let targetRole = role
    let targetSubRole = sub_role
    if (targetRole === undefined || (targetRole === 'crew' && targetSubRole === undefined)) {
      const { data: curr } = await admin
        .from('outlet_staff')
        .select('role, sub_role')
        .eq('id', staff_id)
        .maybeSingle()
      if (curr) {
        if (targetRole === undefined) targetRole = curr.role
        if (targetSubRole === undefined) targetSubRole = curr.sub_role
      }
    }

    const isMultiOutlet =
      targetRole === 'leader' ||
      targetRole === 'area_manager' ||
      (targetRole === 'crew' && targetSubRole === 'crew_backup')

    // Sync AM outlet assignments & enforce exclusive 1 AM per outlet when updating an Area Manager
    if (targetRole === 'area_manager' && Array.isArray(outlet_ids)) {
      const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
      const prevDateObj = new Date(`${todayStr}T00:00:00Z`)
      prevDateObj.setUTCDate(prevDateObj.getUTCDate() - 1)
      const prevDayStr = prevDateObj.toISOString().slice(0, 10)

      const desiredOutlets = Array.from(new Set(outlet_ids.filter((id) => id && id !== KANTOR_PUSAT_ID)))

      // Fetch current active assignments for this AM
      const { data: currAmAssigns } = await admin
        .from('am_outlet_assignments')
        .select('id, outlet_id, effective_from')
        .eq('staff_id', staff_id)
        .is('effective_to', null)

      const currOutletSet = new Set((currAmAssigns || []).map((a: any) => a.outlet_id))
      const desiredSet = new Set(desiredOutlets)

      // 1. Outlets removed from this AM
      for (const a of currAmAssigns || []) {
        if (!desiredSet.has(a.outlet_id)) {
          if (a.effective_from >= todayStr) {
            await admin.from('am_outlet_assignments').delete().eq('id', a.id)
          } else {
            await admin
              .from('am_outlet_assignments')
              .update({ effective_to: prevDayStr, updated_at: new Date().toISOString() })
              .eq('id', a.id)
          }
        }
      }

      // 2. Outlets added to this AM (enforce exclusive 1 AM per outlet)
      for (const oid of desiredOutlets) {
        if (!currOutletSet.has(oid)) {
          // Check if another AM currently holds this outlet
          const { data: existingHolder } = await admin
            .from('am_outlet_assignments')
            .select('id, staff_id, effective_from')
            .eq('outlet_id', oid)
            .is('effective_to', null)
            .maybeSingle()

          if (existingHolder && existingHolder.staff_id !== staff_id) {
            if (existingHolder.effective_from >= todayStr) {
              await admin.from('am_outlet_assignments').delete().eq('id', existingHolder.id)
            } else {
              await admin
                .from('am_outlet_assignments')
                .update({ effective_to: prevDayStr, updated_at: new Date().toISOString() })
                .eq('id', existingHolder.id)
            }
            // Remove from the previous AM's staff_outlets so it stays exclusive
            await admin
              .from('staff_outlets')
              .delete()
              .eq('staff_id', existingHolder.staff_id)
              .eq('outlet_id', oid)
          }

          await admin.from('am_outlet_assignments').insert({
            staff_id,
            outlet_id: oid,
            effective_from: todayStr,
            effective_to: null,
            reason: 'Pembaruan Profil Area Manager',
          })
        }
      }
    }

    // Always delete existing staff_outlets on update to avoid stale multi-outlet entries
    await admin.from('staff_outlets').delete().eq('staff_id', staff_id)

    // Re-insert only if this staff has a multi-outlet role and outlet_ids are provided
    if (isMultiOutlet && Array.isArray(outlet_ids)) {
      const finalOutletIds = targetRole === 'area_manager'
        ? Array.from(new Set([...outlet_ids, KANTOR_PUSAT_ID]))
        : Array.from(new Set(outlet_ids))
      if (finalOutletIds.length > 0) {
        const rows = finalOutletIds.map((oid: string) => ({ staff_id, outlet_id: oid }))
        await admin.from('staff_outlets').insert(rows)
      }
    }

    try {
      const actor = await getActorInfo(admin, authUser?.userId)
      await admin.from('staff_activity_logs').insert({
        staff_id,
        action_type: 'UPDATED_PROFILE',
        title: 'Pembaruan Data Karyawan',
        description: `Profil atau kompensasi karyawan diperbarui oleh ${actor.name}.`,
        actor_id: actor.id,
        actor_name: actor.name,
      })
    } catch (logErr: any) {
      console.warn('Gagal mencatat log update:', logErr?.message)
    }

    return { ok: true, staff_id }
  } catch (err: any) {
    return { ok: false, error: err.message || 'Terjadi kesalahan sistem saat memperbarui staf' }
  }
}

export async function toggleStaffBonusEligibility(staffId: string, isBonusEligible: boolean): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireIzinGaji()
    const admin = getAdminSupabase()
    const { error } = await admin
      .from('outlet_staff')
      .update({ is_bonus_eligible: isBonusEligible })
      .eq('id', staffId)

    if (error) {
      return { ok: false, error: `Gagal mengubah status bonus: ${error.message}` }
    }

    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err.message || 'Gagal mengubah status bonus' }
  }
}

export async function deleteStaffSync(
  staffId: string,
  options?: { resignDate?: string; inactiveReason?: string }
): Promise<{
  ok: boolean
  archived?: boolean
  message: string
  error?: string
}> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])

    if (!staffId) return { ok: false, message: 'ID staf tidak valid', error: 'ID staf tidak valid' }
    const admin = getAdminSupabase()
    await jagaKelolaAkun(admin, authUser, { id: staffId, aksiAkses: true })

    // 1. Fetch staff info
    const { data: staff, error: staffErr } = await admin
      .from('outlet_staff')
      .select('id, name, status, outlet_id, resign_date')
      .eq('id', staffId)
      .single()

    if (staffErr || !staff) {
      return { ok: false, message: 'Data karyawan tidak ditemukan', error: 'Data karyawan tidak ditemukan' }
    }

    // 2. Check operational records: shifts & attendance
    const { count: shiftCount } = await admin
      .from('shifts')
      .select('*', { count: 'exact', head: true })
      .or(`staff_id.eq.${staffId},closed_by.eq.${staffId}`)

    const { count: attendanceCount } = await admin
      .from('attendance')
      .select('*', { count: 'exact', head: true })
      .eq('outlet_staff_id', staffId)

    const hasOperationalHistory = (shiftCount ?? 0) > 0 || (attendanceCount ?? 0) > 0

    if (hasOperationalHistory) {
      const today = new Date().toISOString().split('T')[0]

      // Soft delete / archive
      const { error: updateErr } = await admin
        .from('outlet_staff')
        .update({
          status: 'inactive',
          is_active: false,
          inactive_reason: options?.inactiveReason || 'Diarsipkan oleh HR (memiliki riwayat operasional shift/absensi)',
          resign_date: options?.resignDate || staff.resign_date || today,
        })
        .eq('id', staffId)

      if (updateErr) {
        return { ok: false, message: `Gagal menonaktifkan karyawan: ${updateErr.message}`, error: updateErr.message }
      }

      // Unassign from all outlets
      await admin.from('staff_outlets').delete().eq('staff_id', staffId)

      // Bersihkan slip gaji draft yang belum final agar tidak tertinggal di payroll aktif
      await admin.from('payroll_records').delete().eq('staff_id', staffId).eq('status', 'draft')

      // Remove or revoke login credentials from auth.users
      // supabase-js mengembalikan { error }, tidak melempar — cek hasilnya, bukan try/catch saja.
      const { error: delErr } = await admin.auth.admin.deleteUser(staffId)
      if (delErr) {
        console.warn('Gagal menghapus user auth, fallback ban login:', delErr.message)
        const { error: banErr } = await admin.auth.admin.updateUserById(staffId, {
          ban_duration: '876000h',
          user_metadata: { deactivated: true },
        })
        if (banErr) console.error('Gagal ban user auth:', banErr.message)
      }

      return {
        ok: true,
        archived: true,
        message: `Karyawan "${staff.name}" memiliki riwayat operasional (${shiftCount || 0} shift, ${attendanceCount || 0} absensi). Akun berhasil diarsipkan (status Nonaktif) & akses login dicabut demi integritas data keuangan.`,
      }
    }

    // 3. No operational history -> Try hard delete
    await admin.from('staff_outlets').delete().eq('staff_id', staffId)
    await admin.from('staff_financials').delete().eq('staff_id', staffId)

    const { error: deleteError } = await admin.from('outlet_staff').delete().eq('id', staffId)
    if (deleteError) {
      if (deleteError.code === '23503' || deleteError.message.includes('foreign key constraint')) {
        const today = new Date().toISOString().split('T')[0]
        await admin
          .from('outlet_staff')
          .update({
            status: 'inactive',
            is_active: false,
            inactive_reason: 'Diarsipkan oleh HR (terkait data historis)',
            resign_date: staff.resign_date || today,
          })
          .eq('id', staffId)

        const { error: delErr } = await admin.auth.admin.deleteUser(staffId)
        if (delErr) {
          const { error: banErr } = await admin.auth.admin.updateUserById(staffId, {
            ban_duration: '876000h',
            user_metadata: { deactivated: true },
          })
          if (banErr) console.error('Gagal mencabut akses login:', banErr.message)
        }

        return {
          ok: true,
          archived: true,
          message: `Karyawan "${staff.name}" terkait dengan data sistem. Akun berhasil diarsipkan (status Nonaktif) & akses login dicabut.`,
        }
      }
      return { ok: false, message: `Gagal menghapus karyawan: ${deleteError.message}`, error: deleteError.message }
    }

    // Delete auth user
    try {
      await admin.auth.admin.deleteUser(staffId)
    } catch (authErr) {
      console.warn('Gagal menghapus auth user:', authErr)
    }

    return {
      ok: true,
      archived: false,
      message: `Karyawan "${staff.name}" berhasil dihapus permanen.`,
    }
  } catch (err: any) {
    return {
      ok: false,
      message: err.message || 'Gagal menghapus karyawan',
      error: err.message || 'Gagal menghapus karyawan',
    }
  }
}

/**
 * Hard delete paksa — menghapus karyawan beserta seluruh relasi data secara permanen,
 * tanpa memeriksa riwayat operasional. Hanya boleh dilakukan oleh admin / owner.
 * PERINGATAN: Tindakan ini TIDAK DAPAT DIBATALKAN dan dapat memengaruhi integritas data historis.
 */
export async function hardDeleteStaffSync(staffId: string): Promise<{
  ok: boolean
  message: string
  error?: string
}> {
  try {
    // Hanya admin & owner (developer ikut lolos) — menghapus jejak staff_id di orders/payroll/kasbon.
    const authUser = await requireRole(['admin', 'owner'])

    if (!staffId) return { ok: false, message: 'ID staf tidak valid', error: 'ID staf tidak valid' }
    const admin = getAdminSupabase()
    await jagaKelolaAkun(admin, authUser, { id: staffId, aksiAkses: true })

    // 1. Fetch staff name for response message
    const { data: staff, error: staffErr } = await admin
      .from('outlet_staff')
      .select('id, name')
      .eq('id', staffId)
      .single()

    if (staffErr || !staff) {
      return { ok: false, message: 'Data karyawan tidak ditemukan', error: 'Data karyawan tidak ditemukan' }
    }

    // 2. Null-kan FK references di tabel lain agar tidak terkena FK constraint
    //    (SET NULL pada kolom nullable yang merujuk ke outlet_staff)
    await Promise.allSettled([
      // orders: voided_by, closed_by, staff_id
      admin.from('orders').update({ voided_by: null }).eq('voided_by', staffId),
      admin.from('orders').update({ closed_by: null }).eq('closed_by', staffId),
      admin.from('orders').update({ staff_id: null }).eq('staff_id', staffId),
      // shifts: staff_id, closed_by
      admin.from('shifts').update({ staff_id: null }).eq('staff_id', staffId),
      admin.from('shifts').update({ closed_by: null }).eq('closed_by', staffId),
      // attendance
      admin.from('attendance').update({ outlet_staff_id: null }).eq('outlet_staff_id', staffId),
      // stok & waste reports
      admin.from('stok_waste_reports').update({ reported_by: null }).eq('reported_by', staffId),
      admin.from('stok_waste_reports').update({ approved_by: null }).eq('approved_by', staffId),
      // leave requests, discipline, kasbon, payroll — biarkan record tetap ada tapi staff_id di-null
      admin.from('leave_requests').update({ staff_id: null }).eq('staff_id', staffId),
      admin.from('discipline_records').update({ staff_id: null }).eq('staff_id', staffId),
      admin.from('cash_advances').update({ staff_id: null }).eq('staff_id', staffId),
      admin.from('payroll_records').update({ staff_id: null }).eq('staff_id', staffId),
    ])

    // 3. Delete child rows yang dimiliki staff (bukan sekadar referensi)
    await admin.from('staff_outlets').delete().eq('staff_id', staffId)
    await admin.from('staff_financials').delete().eq('staff_id', staffId)

    // 4. Hard delete from outlet_staff
    const { error: deleteError } = await admin.from('outlet_staff').delete().eq('id', staffId)
    if (deleteError) {
      return {
        ok: false,
        message: `Gagal menghapus data karyawan: ${deleteError.message}`,
        error: deleteError.message,
      }
    }

    // 5. Delete auth user
    try {
      await admin.auth.admin.deleteUser(staffId)
    } catch (authErr: any) {
      // Auth user mungkin sudah tidak ada, lanjutkan
      console.warn('Gagal menghapus auth user (mungkin sudah tidak ada):', authErr?.message)
    }

    return {
      ok: true,
      message: `Karyawan "${staff.name}" berhasil dihapus permanen (Hard Delete).`,
    }
  } catch (err: any) {
    return {
      ok: false,
      message: err.message || 'Gagal melakukan hard delete karyawan',
      error: err.message || 'Gagal melakukan hard delete karyawan',
    }
  }
}

export interface SettlementCalculationPreview {
  staffId: string
  staffName: string
  role: string
  outletName: string
  resignDate: string
  periodMonth: number
  periodYear: number
  daysPresent: number
  lateMinutes: number
  basicSalaryBase: number
  basicSalaryProrated: number
  allowanceMealBase: number
  allowanceMealProrated: number
  allowancePosition: number
  salesBonusEstimated: number
  lateDeduction: number
  subtotalHak: number
  totalKasbonRemaining: number
  kasbonDeduction: number
  takeHomePay: number
  kasbonDeficit: number
}

export async function getStaffSettlementPreview(
  staffId: string,
  resignDate: string
): Promise<{ ok: boolean; data?: SettlementCalculationPreview; error?: string }> {
  try {
    await requireIzinGaji()
    if (!staffId) return { ok: false, error: 'ID staf tidak valid' }

    const admin = getAdminSupabase()
    const { data: staff, error: staffErr } = await admin
      .from('outlet_staff')
      .select('id, name, role, outlet_id, outlets!outlet_id(name), staff_financials(*)')
      .eq('id', staffId)
      .single()

    if (staffErr || !staff) {
      return { ok: false, error: 'Data karyawan tidak ditemukan' }
    }

    const d = new Date(resignDate || new Date().toISOString().split('T')[0])
    const month = d.getMonth() + 1
    const year = d.getFullYear()
    const startDay = `${year}-${String(month).padStart(2, '0')}-01`
    const endDay = resignDate || `${year}-${String(month).padStart(2, '0')}-31`

    // Attendance
    const { data: att } = await admin
      .from('attendance')
      .select('id, created_at, telat_menit')
      .eq('outlet_staff_id', staffId)
      .gte('created_at', `${startDay}T00:00:00`)
      .lte('created_at', `${endDay}T23:59:59`)

    const daySet = new Set<string>()
    let totalLateMinutes = 0
    att?.forEach((a: any) => {
      if (a.created_at) daySet.add(a.created_at.slice(0, 10))
      if (a.telat_menit) totalLateMinutes += Number(a.telat_menit) || 0
    })

    const daysPresent = daySet.size

    // Kasbon remaining
    const { data: kasbons } = await admin
      .from('cash_advances')
      .select('id, remaining, status, status_hr')
      .eq('staff_id', staffId)
      .eq('status', 'active')
      .eq('status_hr', 'approved')

    const totalKasbonRemaining = kasbons?.reduce((acc: number, k: any) => acc + (Number(k.remaining) || 0), 0) || 0

    // Financials
    const fin = Array.isArray(staff.staff_financials) ? staff.staff_financials[0] : staff.staff_financials
    const basicSalaryBase = Number(fin?.basic_salary) || 0
    const allowanceMealBase = Number(fin?.allowance_meal) || Number(fin?.allowance_presence) || 0
    const allowancePosition = Number(fin?.allowance_position) || 0

    // Prorata (26 working days standard)
    const basicSalaryProrated = Math.round((basicSalaryBase / 26) * daysPresent)
    const allowanceMealProrated = Math.round((allowanceMealBase / 26) * daysPresent)
    const lateDeduction = totalLateMinutes * 1000

    // Sales bonus estimation from crew bonus RPC if available
    let salesBonusEstimated = 0
    try {
      if (staff.outlet_id) {
        const { data: bList } = await admin.rpc('get_monthly_crew_bonus', {
          p_month: month,
          p_year: year,
          p_outlet_id: staff.outlet_id,
        })
        const found = bList?.find((b: any) => b.crew_id === staffId)
        if (found) salesBonusEstimated = Number(found.total_bonus) || 0
      }
    } catch {
      salesBonusEstimated = 0
    }

    const subtotalHak = basicSalaryProrated + allowanceMealProrated + allowancePosition + salesBonusEstimated - lateDeduction
    const kasbonDeduction = Math.min(Math.max(0, subtotalHak), totalKasbonRemaining)
    const takeHomePay = Math.max(0, subtotalHak - kasbonDeduction)
    const kasbonDeficit = totalKasbonRemaining - kasbonDeduction

    return {
      ok: true,
      data: {
        staffId,
        staffName: staff.name,
        role: staff.role,
        outletName: (staff as any).outlets?.name || 'Pusat',
        resignDate,
        periodMonth: month,
        periodYear: year,
        daysPresent,
        lateMinutes: totalLateMinutes,
        basicSalaryBase,
        basicSalaryProrated,
        allowanceMealBase,
        allowanceMealProrated,
        allowancePosition,
        salesBonusEstimated,
        lateDeduction,
        subtotalHak,
        totalKasbonRemaining,
        kasbonDeduction,
        takeHomePay,
        kasbonDeficit,
      },
    }
  } catch (err: any) {
    return { ok: false, error: err.message || 'Gagal memuat kalkulasi settlement' }
  }
}

export async function deactivateStaffWithSettlementAction(params: {
  staffId: string
  resignDate: string
  inactiveReason: string
  createDraftSlip?: boolean
  settlementDraft?: {
    basicSalary: number
    allowanceMeal: number
    allowancePosition?: number
    salesBonus: number
    deductionLate: number
    deductionKasbon: number
    totalSalary: number
    periodMonth: number
    periodYear: number
  }
}): Promise<{ ok: boolean; message: string; error?: string }> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])
    if (params.createDraftSlip || params.settlementDraft) await requireIzinGaji()
    if (!params.staffId) return { ok: false, message: 'ID staf tidak valid', error: 'ID staf tidak valid' }

    const admin = getAdminSupabase()
    await jagaKelolaAkun(admin, authUser, { id: params.staffId, aksiAkses: true })
    const { data: staff, error: staffErr } = await admin
      .from('outlet_staff')
      .select('id, name, status, outlet_id, resign_date')
      .eq('id', params.staffId)
      .single()

    if (staffErr || !staff) {
      return { ok: false, message: 'Data karyawan tidak ditemukan', error: 'Data karyawan tidak ditemukan' }
    }

    // 1. Update outlet_staff
    const { error: updErr } = await admin
      .from('outlet_staff')
      .update({
        status: 'inactive',
        is_active: false,
        inactive_reason: params.inactiveReason.trim(),
        resign_date: params.resignDate || new Date().toISOString().split('T')[0],
      })
      .eq('id', params.staffId)

    if (updErr) return { ok: false, message: updErr.message, error: updErr.message }

    // 2. Unassign from outlets
    await admin.from('staff_outlets').delete().eq('staff_id', params.staffId)

    // 3. Revoke / ban auth user
    const { error: delErr } = await admin.auth.admin.deleteUser(params.staffId)
    if (delErr) {
      await admin.auth.admin.updateUserById(params.staffId, {
        ban_duration: '876000h',
        user_metadata: { deactivated: true },
      })
    }

    // 4. Upsert draft slip in payroll_records if requested
    if (params.createDraftSlip && params.settlementDraft) {
      const draft = params.settlementDraft
      const totalDeductions = (draft.deductionLate || 0) + (draft.deductionKasbon || 0)
      const deductionNotes = [
        draft.deductionLate > 0 ? `Denda Telat: Rp ${draft.deductionLate.toLocaleString('id-ID')}` : null,
        draft.deductionKasbon > 0 ? `Pelunasan Kasbon (Exit Settlement): Rp ${draft.deductionKasbon.toLocaleString('id-ID')}` : null,
      ].filter(Boolean).join(' | ')

      const bonusNote = draft.salesBonus > 0 ? `Bonus Penjualan Berjalan: Rp ${draft.salesBonus.toLocaleString('id-ID')}` : null

      const { data: existingSlip } = await admin
        .from('payroll_records')
        .select('id, status')
        .eq('staff_id', params.staffId)
        .eq('period_month', draft.periodMonth)
        .eq('period_year', draft.periodYear)
        .maybeSingle()

      if (!existingSlip || existingSlip.status === 'draft') {
        const payload: any = {
          staff_id: params.staffId,
          period_month: draft.periodMonth,
          period_year: draft.periodYear,
          basic_salary: draft.basicSalary,
          allowance_position: draft.allowancePosition || 0,
          allowance_presence: draft.allowanceMeal,
          allowance_meal: draft.allowanceMeal,
          allowance_transport: 0,
          allowance_communication: 0,
          bonus: draft.salesBonus,
          bonus_note: bonusNote || null,
          deductions: totalDeductions,
          deduction_note: deductionNotes || null,
          total_salary: draft.totalSalary,
          sales_bonus: draft.salesBonus,
          deduction_kasbon: draft.deductionKasbon,
          deduction_bpjs: 0,
          outlet_id: staff.outlet_id || null,
          status: 'draft',
          payment_status: 'unpaid',
          updated_at: new Date().toISOString(),
        }

        if (existingSlip?.id) {
          await admin.from('payroll_records').update(payload).eq('id', existingSlip.id)
        } else {
          await admin.from('payroll_records').insert(payload)
        }
      }
    } else {
      // Jika HR memilih tidak membuat slip draft, bersihkan draft yang ada agar tidak tertinggal
      await admin.from('payroll_records').delete().eq('staff_id', params.staffId).eq('status', 'draft')
    }

    try {
      const actor = await getActorInfo(admin, authUser?.userId)
      await admin.from('staff_activity_logs').insert({
        staff_id: params.staffId,
        action_type: 'DEACTIVATED',
        title: 'Penonaktifan & Resign Karyawan',
        description: `Karyawan dinonaktifkan per tanggal ${params.resignDate}. Alasan: ${params.inactiveReason}.`,
        actor_id: actor.id,
        actor_name: actor.name,
        metadata: {
          resign_date: params.resignDate,
          inactive_reason: params.inactiveReason,
          create_draft_slip: params.createDraftSlip,
          settlement_draft: params.settlementDraft,
        },
      })
    } catch (logErr: any) {
      console.warn('Gagal mencatat log deactive:', logErr?.message)
    }

    return {
      ok: true,
      message: `Karyawan "${staff.name}" berhasil dinonaktifkan. Alasan: ${params.inactiveReason}.`,
    }
  } catch (err: any) {
    return {
      ok: false,
      message: err.message || 'Gagal menonaktifkan karyawan',
      error: err.message || 'Gagal menonaktifkan karyawan',
    }
  }
}

export interface StaffMutationRecord {
  id: string
  staff_id: string
  origin_outlet_id: string | null
  target_outlet_id: string
  effective_date: string
  reason: string
  notes: string | null
  created_at: string
  origin_outlet?: { name: string } | null
  target_outlet?: { name: string } | null
}

export async function mutateStaffOutletAction(params: {
  staffId: string
  targetOutletId: string
  effectiveDate: string
  reason: string
  notes?: string
}): Promise<{ ok: boolean; message: string; error?: string }> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])
    if (!params.staffId || !params.targetOutletId) {
      return { ok: false, message: 'Data staf atau outlet tujuan tidak valid', error: 'Data tidak valid' }
    }

    const admin = getAdminSupabase()

    // 1. Fetch current staff
    const { data: staff, error: staffErr } = await admin
      .from('outlet_staff')
      .select('id, name, role, sub_role, outlet_id, outlets!outlet_id(name)')
      .eq('id', params.staffId)
      .single()

    if (staffErr || !staff) {
      return { ok: false, message: 'Data karyawan tidak ditemukan', error: 'Data karyawan tidak ditemukan' }
    }

    const originOutletId = staff.outlet_id
    if (originOutletId === params.targetOutletId) {
      return { ok: false, message: 'Outlet tujuan sama dengan outlet asal saat ini', error: 'Outlet tujuan sama' }
    }

    // 2. Insert into staff_outlet_mutations
    try {
      await admin.from('staff_outlet_mutations').insert({
        staff_id: params.staffId,
        origin_outlet_id: originOutletId || null,
        target_outlet_id: params.targetOutletId,
        effective_date: params.effectiveDate || new Date().toISOString().split('T')[0],
        reason: params.reason.trim(),
        notes: params.notes?.trim() || null,
      })
    } catch (logErr: any) {
      console.warn('Catatan: staff_outlet_mutations belum ada atau error:', logErr?.message)
    }

    // 3. Update outlet_staff.outlet_id
    const { error: updErr } = await admin
      .from('outlet_staff')
      .update({
        outlet_id: params.targetOutletId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.staffId)

    if (updErr) {
      return { ok: false, message: updErr.message, error: updErr.message }
    }

    // 4. Update staff_outlets for non-multi outlet roles
    const isMultiOutlet = staff.role === 'leader' || staff.role === 'area_manager' || (staff.role === 'crew' && staff.sub_role === 'crew_backup')
    if (!isMultiOutlet) {
      await admin.from('staff_outlets').delete().eq('staff_id', params.staffId)
      await admin.from('staff_outlets').insert({
        staff_id: params.staffId,
        outlet_id: params.targetOutletId,
      })
    }

    try {
      const actor = await getActorInfo(admin, authUser?.userId)
      const { data: targetO } = await admin.from('outlets').select('name').eq('id', params.targetOutletId).maybeSingle()
      const originName = (staff.outlets as any)?.name || 'Kantor Pusat'
      const targetName = targetO?.name || 'Outlet Baru'
      await admin.from('staff_activity_logs').insert({
        staff_id: params.staffId,
        action_type: 'MUTATED_OUTLET',
        title: 'Mutasi Cabang Penugasan',
        description: `Dimutasi dari ${originName} ke ${targetName} efektif per ${params.effectiveDate}. Alasan: ${params.reason}.`,
        actor_id: actor.id,
        actor_name: actor.name,
        metadata: {
          origin_outlet_id: originOutletId,
          target_outlet_id: params.targetOutletId,
          effective_date: params.effectiveDate,
          reason: params.reason,
          notes: params.notes,
        },
      })
    } catch (logErr: any) {
      console.warn('Gagal mencatat log mutasi di activity logs:', logErr?.message)
    }

    return {
      ok: true,
      message: `Karyawan "${staff.name}" berhasil dimutasi ke outlet baru efektif per ${params.effectiveDate}.`,
    }
  } catch (err: any) {
    return { ok: false, message: err.message || 'Gagal melakukan mutasi', error: err.message || 'Gagal melakukan mutasi' }
  }
}

export async function getStaffMutationHistory(
  staffId: string
): Promise<{ ok: boolean; data: any[]; error?: string }> {
  try {
    await requireRole(['admin', 'owner', 'admin_hr'])
    if (!staffId) return { ok: false, data: [], error: 'ID staf tidak valid' }

    const admin = getAdminSupabase()
    const { data, error } = await admin
      .from('staff_outlet_mutations')
      .select(`
        id, staff_id, origin_outlet_id, target_outlet_id, effective_date, reason, notes, created_at,
        origin_outlet:outlets!origin_outlet_id(name),
        target_outlet:outlets!target_outlet_id(name)
      `)
      .eq('staff_id', staffId)
      .order('effective_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      return { ok: true, data: [] }
    }

    return { ok: true, data: data || [] }
  } catch {
    return { ok: true, data: [] }
  }
}


export interface StaffActivityLogRecord {
  id: string
  staff_id: string
  action_type: string
  title: string
  description: string
  actor_id: string | null
  actor_name: string | null
  metadata: any
  created_at: string
}

export async function getStaffActivityLogs(
  staffId: string
): Promise<{ ok: boolean; data: StaffActivityLogRecord[]; error?: string }> {
  try {
    await requireRole(['admin', 'owner', 'admin_hr'])
    if (!staffId) return { ok: false, data: [], error: 'ID staf tidak valid' }

    const admin = getAdminSupabase()
    const { data, error } = await admin
      .from('staff_activity_logs')
      .select('*')
      .eq('staff_id', staffId)
      .order('created_at', { ascending: false })

    if (error) {
      return { ok: true, data: [] }
    }

    return { ok: true, data: (data as StaffActivityLogRecord[]) || [] }
  } catch {
    return { ok: true, data: [] }
  }
}


export interface GlobalStaffActivityLog {
  id: string
  staff_id: string
  action_type: string
  title: string
  description: string
  actor_id: string | null
  actor_name: string | null
  metadata: any
  created_at: string
  staff?: {
    id: string
    name: string
    role: string
    username: string | null
    outlet_id: string | null
    outlets?: { name: string } | null
  } | null
}

export async function getAllStaffActivityLogs(params?: {
  actionType?: string
  outletId?: string
  search?: string
  dateFrom?: string
  dateTo?: string
  limit?: number
}): Promise<{ ok: boolean; data: GlobalStaffActivityLog[]; error?: string }> {
  try {
    await requireRole(['admin', 'owner', 'admin_hr'])
    const admin = getAdminSupabase()

    let query = admin
      .from('staff_activity_logs')
      .select(`
        id, staff_id, action_type, title, description, actor_id, actor_name, metadata, created_at,
        staff:outlet_staff!staff_id(id, name, role, username, outlet_id, outlets!outlet_id(name))
      `)
      .order('created_at', { ascending: false })
      .limit(params?.limit || 1000)

    if (params?.actionType && params.actionType !== 'all') {
      query = query.eq('action_type', params.actionType)
    }

    if (params?.dateFrom) {
      query = query.gte('created_at', `${params.dateFrom}T00:00:00+07:00`)
    }

    if (params?.dateTo) {
      query = query.lte('created_at', `${params.dateTo}T23:59:59+07:00`)
    }

    const { data, error } = await query

    if (error) {
      return { ok: false, data: [], error: error.message }
    }

    let results = (data as unknown as GlobalStaffActivityLog[]) || []

    if (params?.outletId && params.outletId !== 'all') {
      results = results.filter((r) => {
        const staffOutlet = r.staff?.outlet_id
        const metaOutlet = r.metadata?.outlet_id || r.metadata?.target_outlet_id
        return staffOutlet === params.outletId || metaOutlet === params.outletId
      })
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase()
      results = results.filter((r) => {
        const staffName = r.staff?.name?.toLowerCase() || ''
        const desc = r.description?.toLowerCase() || ''
        const title = r.title?.toLowerCase() || ''
        const actor = r.actor_name?.toLowerCase() || ''
        return staffName.includes(q) || desc.includes(q) || title.includes(q) || actor.includes(q)
      })
    }

    return { ok: true, data: results }
  } catch (err: any) {
    return { ok: false, data: [], error: err.message || 'Gagal memuat log aktivitas' }
  }
}

export interface AMOutletAssignmentRecord {
  id: string
  staff_id: string
  outlet_id: string
  effective_from: string
  effective_to: string | null
  reason: string | null
  notes: string | null
  created_at: string
  staff?: { id: string; name: string } | null
  outlet?: { id: string; name: string; is_active: boolean; type?: string | null; status?: string | null } | null
}

export interface AMOutletRotationRecord {
  id: string
  outlet_id: string
  from_staff_id: string | null
  to_staff_id: string | null
  effective_date: string
  reason: string
  notes: string | null
  actor_id: string | null
  actor_name: string | null
  created_at: string
  outlet?: { id: string; name: string } | null
  from_staff?: { id: string; name: string } | null
  to_staff?: { id: string; name: string } | null
}

export async function getAMOutletDataAction(): Promise<{
  ok: boolean
  activeAssignments: AMOutletAssignmentRecord[]
  historyAssignments: AMOutletAssignmentRecord[]
  rotations: AMOutletRotationRecord[]
  error?: string
}> {
  try {
    await requireRole(['admin', 'owner', 'admin_hr'])
    const admin = getAdminSupabase()

    const [activeRes, historyRes, rotRes] = await Promise.all([
      admin
        .from('am_outlet_assignments')
        .select(`
          id, staff_id, outlet_id, effective_from, effective_to, reason, notes, created_at,
          staff:outlet_staff!staff_id(id, name),
          outlet:outlets!outlet_id(id, name, is_active, type, status)
        `)
        .is('effective_to', null)
        .order('effective_from', { ascending: false }),
      admin
        .from('am_outlet_assignments')
        .select(`
          id, staff_id, outlet_id, effective_from, effective_to, reason, notes, created_at,
          staff:outlet_staff!staff_id(id, name),
          outlet:outlets!outlet_id(id, name, is_active, type, status)
        `)
        .order('effective_from', { ascending: false })
        .limit(200),
      admin
        .from('am_outlet_rotations')
        .select(`
          id, outlet_id, from_staff_id, to_staff_id, effective_date, reason, notes, actor_id, actor_name, created_at,
          outlet:outlets!outlet_id(id, name),
          from_staff:outlet_staff!from_staff_id(id, name),
          to_staff:outlet_staff!to_staff_id(id, name)
        `)
        .order('effective_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200),
    ])

    return {
      ok: true,
      activeAssignments: (activeRes.data as unknown as AMOutletAssignmentRecord[]) || [],
      historyAssignments: (historyRes.data as unknown as AMOutletAssignmentRecord[]) || [],
      rotations: (rotRes.data as unknown as AMOutletRotationRecord[]) || [],
    }
  } catch (err: any) {
    return {
      ok: false,
      activeAssignments: [],
      historyAssignments: [],
      rotations: [],
      error: err.message || 'Gagal memuat data penugasan outlet binaan AM',
    }
  }
}

export async function rotateAMOutletsAction(params: {
  outletIds: string[]
  toStaffId: string | null // null = Lepas dari binaan AM
  effectiveDate: string
  reason: string
  notes?: string
}): Promise<{ ok: boolean; message: string; error?: string }> {
  try {
    const authUser = await requireRole(['admin', 'owner', 'admin_hr'])
    const cleanOutletIds = Array.from(new Set((params.outletIds || []).filter(Boolean)))
    if (cleanOutletIds.length === 0) {
      return { ok: false, message: 'Pilih minimal 1 outlet untuk dirotasi', error: 'Tidak ada outlet yang dipilih' }
    }
    if (!params.effectiveDate) {
      return { ok: false, message: 'Tanggal efektif wajib diisi', error: 'Tanggal efektif wajib diisi' }
    }
    if (!params.reason?.trim()) {
      return { ok: false, message: 'Alasan pergeseran wajib diisi', error: 'Alasan wajib diisi' }
    }

    const admin = getAdminSupabase()
    const actor = await getActorInfo(admin, authUser?.userId)
    const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

    // Hitung H-1 dari effectiveDate untuk menutup assignment AM sebelumnya
    const prevDateObj = new Date(`${params.effectiveDate}T00:00:00Z`)
    prevDateObj.setUTCDate(prevDateObj.getUTCDate() - 1)
    const prevDayStr = prevDateObj.toISOString().slice(0, 10)

    // Fetch info nama AM tujuan & nama outlet
    let targetAmName = 'Tanpa AM (Dilepas)'
    if (params.toStaffId) {
      const { data: targetAm } = await admin
        .from('outlet_staff')
        .select('id, name, role')
        .eq('id', params.toStaffId)
        .maybeSingle()
      if (!targetAm || targetAm.role !== 'area_manager') {
        return { ok: false, message: 'Area Manager tujuan tidak valid', error: 'AM tujuan tidak valid' }
      }
      targetAmName = targetAm.name
    }

    const { data: outletRows } = await admin
      .from('outlets')
      .select('id, name')
      .in('id', cleanOutletIds)
    const outletNameMap = new Map<string, string>()
    outletRows?.forEach((o: any) => outletNameMap.set(o.id, o.name))

    const movedNames: string[] = []
    const affectedOldAmIds = new Set<string>()

    for (const outletId of cleanOutletIds) {
      const outletName = outletNameMap.get(outletId) || 'Outlet'

      // Cek assignment aktif saat ini untuk outlet ini
      const { data: currAssign } = await admin
        .from('am_outlet_assignments')
        .select('id, staff_id, effective_from, outlet_staff!staff_id(name)')
        .eq('outlet_id', outletId)
        .is('effective_to', null)
        .maybeSingle()

      const fromStaffId = currAssign?.staff_id || null
      const fromStaffName = (currAssign as any)?.outlet_staff?.name || 'Belum Ada AM'

      // Jika AM asal sama dengan AM tujuan, lewati
      if (fromStaffId === params.toStaffId) {
        continue
      }

      // 1. Tutup atau hapus assignment aktif sebelumnya
      if (currAssign) {
        affectedOldAmIds.add(currAssign.staff_id)
        if (currAssign.effective_from >= params.effectiveDate) {
          // Jika periode baru dimulai pada/setelah effective_from lama, koreksi langsung baris tersebut
          await admin.from('am_outlet_assignments').delete().eq('id', currAssign.id)
        } else {
          // Tutup pada H-1 dari effectiveDate
          await admin
            .from('am_outlet_assignments')
            .update({
              effective_to: prevDayStr,
              updated_at: new Date().toISOString(),
            })
            .eq('id', currAssign.id)
        }
      }

      // Hapus juga semua baris dari AM manapun di staff_outlets untuk outlet ini (hanya dari staff ber-role area_manager)
      if (fromStaffId) {
        await admin
          .from('staff_outlets')
          .delete()
          .eq('staff_id', fromStaffId)
          .eq('outlet_id', outletId)
      }

      // 2. Buat assignment baru jika ada toStaffId
      if (params.toStaffId) {
        await admin.from('am_outlet_assignments').insert({
          staff_id: params.toStaffId,
          outlet_id: outletId,
          effective_from: params.effectiveDate,
          effective_to: null,
          reason: params.reason.trim(),
          notes: params.notes?.trim() || null,
          created_by: actor.id,
        })

        // Pastikan masuk ke staff_outlets AM tujuan
        await admin
          .from('staff_outlets')
          .upsert(
            [
              { staff_id: params.toStaffId, outlet_id: outletId },
              { staff_id: params.toStaffId, outlet_id: KANTOR_PUSAT_ID },
            ],
            { onConflict: 'staff_id,outlet_id' }
          )
      }

      // 3. Catat di am_outlet_rotations
      await admin.from('am_outlet_rotations').insert({
        outlet_id: outletId,
        from_staff_id: fromStaffId,
        to_staff_id: params.toStaffId,
        effective_date: params.effectiveDate,
        reason: params.reason.trim(),
        notes: params.notes?.trim() || null,
        actor_id: actor.id,
        actor_name: actor.name,
      })

      // 4. Catat di staff_activity_logs untuk AM asal & AM tujuan
      if (fromStaffId) {
        await admin.from('staff_activity_logs').insert({
          staff_id: fromStaffId,
          action_type: 'MUTATED_OUTLET',
          title: 'Pergeseran Outlet Binaan (Keluar)',
          description: `Outlet binaan "${outletName}" dialihkan dari ${fromStaffName} ke ${targetAmName} efektif per ${params.effectiveDate}. Alasan: ${params.reason.trim()}.`,
          actor_id: actor.id,
          actor_name: actor.name,
          metadata: {
            rotation_type: 'AM_OUTLET_OUT',
            outlet_id: outletId,
            outlet_name: outletName,
            from_staff_id: fromStaffId,
            to_staff_id: params.toStaffId,
            effective_date: params.effectiveDate,
            reason: params.reason.trim(),
            notes: params.notes?.trim() || null,
          },
        })
      }

      if (params.toStaffId) {
        await admin.from('staff_activity_logs').insert({
          staff_id: params.toStaffId,
          action_type: 'MUTATED_OUTLET',
          title: 'Penambahan Outlet Binaan (Masuk)',
          description: `Menerima binaan outlet "${outletName}" (sebelumnya: ${fromStaffName}) efektif per ${params.effectiveDate}. Alasan: ${params.reason.trim()}.`,
          actor_id: actor.id,
          actor_name: actor.name,
          metadata: {
            rotation_type: 'AM_OUTLET_IN',
            outlet_id: outletId,
            outlet_name: outletName,
            from_staff_id: fromStaffId,
            to_staff_id: params.toStaffId,
            effective_date: params.effectiveDate,
            reason: params.reason.trim(),
            notes: params.notes?.trim() || null,
          },
        })
      }

      movedNames.push(outletName)
    }

    if (movedNames.length === 0) {
      return {
        ok: false,
        message: 'Outlet yang dipilih sudah berada di bawah Area Manager tujuan tersebut.',
        error: 'Tidak ada perubahan binaan',
      }
    }

    return {
      ok: true,
      message: `Berhasil merotasi ${movedNames.length} outlet (${movedNames.join(', ')}) ke ${targetAmName} efektif per ${params.effectiveDate}.`,
    }
  } catch (err: any) {
    return {
      ok: false,
      message: err.message || 'Gagal memproses rotasi outlet binaan AM',
      error: err.message || 'Gagal memproses rotasi outlet binaan AM',
    }
  }
}
