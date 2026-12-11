'use client'

import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { StaffRow } from '@/lib/types'
import { isTestOrDevStaff } from '@/lib/staffFilters'

export function useStaff(options?: { includeAllCategories?: boolean }) {
  const includeAll = options?.includeAllCategories ?? false
  const supabase = createClient()
  const queryClient = useQueryClient()

  // Realtime subscription for staff database and financials changes
  useEffect(() => {
    const channel = supabase
      .channel('staff-realtime-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outlet_staff' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff'] })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'staff_financials' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff'] })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'staff_outlets' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, queryClient])

  return useQuery<StaffRow[]>({
    queryKey: ['staff', { includeAll }],
    staleTime: 30_000,
    refetchInterval: 60_000, // realtime sudah meng-invalidate; select-nya lebar (staff_financials)
    queryFn: async () => {
      const { data, error } = await supabase
        .from('outlet_staff')
        .select(`
          id, name, role, sub_role, onboarding_stage, training_start_date, status, username, outlet_id, is_bonus_eligible, account_category,
          entitas_id, boleh_lihat_gaji,
          nik, email, phone, address_ktp, address_domicile,
          birth_place, birth_date, gender, religion,
          emergency_name, emergency_relationship, emergency_phone,
          nip, contract_type, join_date, resign_date, leave_quota,
          outlets!outlet_staff_outlet_id_fkey(name),
          staff_outlets(outlet_id),
          staff_financials(
            basic_salary, allowance_position, allowance_presence,
            payroll_allocations,
            allowance_meal, allowance_transport, allowance_communication,
            sales_bonus, deduction_kasbon, deduction_bpjs,
            bank_name, bank_account_number, bank_account_name,
            npwp, bpjs_ketenagakerjaan, bpjs_kesehatan
          )
        `)
        .order('created_at', { ascending: false })

      if (error) throw error
      const mapped = (data ?? []).map((r: any) => ({
        ...r,
        account_category: r.account_category || 'employee',
        outlet_ids: (r.staff_outlets ?? []).map((s: any) => s.outlet_id),
        financials: Array.isArray(r.staff_financials)
          ? r.staff_financials[0]
          : (r.staff_financials || null),
      })) as StaffRow[]

      if (includeAll) {
        return mapped
      }

      return mapped.filter((s) => !isTestOrDevStaff(s))
    },
  })
}
