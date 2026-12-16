'use client'

import { useEffect, useId } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PayrollRecord } from '@/lib/types'
import { isTestOrDevStaff } from '@/lib/staffFilters'

export function usePayroll(month: number, year: number) {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // Realtime: perubahan payroll/kasbon/gaji → refetch periode ini.
  // Sinkron & finalisasi meng-UPDATE ratusan slip satu per satu; dulu SETIAP event
  // membatalkan & mengulang query payroll berat (±200× per sinkron). Kini event
  // beruntun digabung: satu refetch 2 detik setelah event terakhir. Event slip dari
  // periode lain diabaikan.
  const channelId = useId()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const jadwalkan = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        queryClient.invalidateQueries({ queryKey: ['payroll', month, year] })
      }, 2000)
    }
    const channel = supabase
      .channel(`payroll-realtime-${month}-${year}-${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payroll_records' }, (payload) => {
        const row = (payload.new && 'period_month' in payload.new ? payload.new : payload.old) as
          | { period_month?: number; period_year?: number }
          | undefined
        if (row?.period_month && (row.period_month !== month || row.period_year !== year)) return
        jadwalkan()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cash_advances' }, jadwalkan)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_financials' }, jadwalkan)
      .subscribe()

    return () => {
      if (timer) clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [supabase, queryClient, month, year, channelId])

  return useQuery<PayrollRecord[]>({
    queryKey: ['payroll', month, year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_records')
        .select(`
          *,
          entitas:entitas_id(kode, nama),
          outlet_staff!payroll_records_staff_id_fkey(
            name,
            role,
            sub_role,
            onboarding_stage,
            username,
            account_category,
            outlet_id,
            phone,
            outlets!outlet_staff_outlet_id_fkey(name),
            financials:staff_financials(
              bank_name,
              bank_account_number,
              bank_account_name
            )
          )
        `)
        .eq('period_month', month)
        .eq('period_year', year)
        .order('created_at', { ascending: false })

      if (error) throw error
      const rawData = (data as unknown as any[]) ?? []
      return rawData
        .filter((r) => !isTestOrDevStaff(r.outlet_staff))
        .map((r) => ({
          ...r,
          outlet_staff: {
            ...r.outlet_staff,
            financials: Array.isArray(r.outlet_staff?.financials)
              ? r.outlet_staff?.financials[0]
              : (r.outlet_staff?.financials || null),
          },
        })) as PayrollRecord[]
    },
    enabled: !!month && !!year,
    refetchInterval: 60_000, // cadangan bila realtime putus (payroll hanya berubah saat generate/sync)
  })
}
