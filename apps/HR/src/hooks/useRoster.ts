import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { ShiftRosterItem, ShiftType } from '@/lib/types'
import { isTestOrDevStaff } from '@/lib/staffFilters'

export function useRoster(outletId: string, startDate: string, endDate: string) {
  const supabase = createClient()
  const qc = useQueryClient()

  const query = useQuery<ShiftRosterItem[]>({
    queryKey: ['roster', outletId, startDate, endDate],
    enabled: !!outletId,
    queryFn: async () => {
      // 1. Fetch staff assigned to this outlet
      const { data: rawStaffList, error: staffErr } = await supabase
        .from('outlet_staff')
        .select('id, name, role, username, account_category, outlet_id')
        .eq('outlet_id', outletId)
        .eq('status', 'active')

      if (staffErr) throw staffErr
      const staffList = (rawStaffList ?? []).filter((s) => !isTestOrDevStaff(s))
      if (!staffList.length) return []

      // 2. Jadwal tersimpan. Tabel sendiri — BUKAN attendance_logs: baris di sana
      //    dihitung sebagai kehadiran oleh pool bonus crew & rekap payroll.
      const { data: jadwal, error: jadwalErr } = await supabase
        .from('shift_roster')
        .select('staff_id, date, shift')
        .eq('outlet_id', outletId)
        .gte('date', startDate)
        .lte('date', endDate)
      if (jadwalErr) throw jadwalErr

      const logMap = new Map<string, string>()
      ;(jadwal ?? []).forEach((l) => {
        logMap.set(`${l.staff_id}_${l.date}`, l.shift || 'Pagi')
      })

      const items: ShiftRosterItem[] = []
      const start = new Date(startDate)
      const end = new Date(endDate)

      for (const s of staffList) {
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0]
          const savedShift = logMap.get(`${s.id}_${dateStr}`) as ShiftType || 'Pagi'

          items.push({
            id: `${s.id}_${dateStr}`,
            staff_id: s.id,
            outlet_id: outletId,
            date: dateStr,
            shift: savedShift,
            outlet_staff: { name: s.name, role: s.role },
          })
        }
      }

      return items
    },
  })

  const setShift = useMutation({
    mutationFn: async ({
      staff_id,
      date,
      shift,
    }: {
      staff_id: string
      date: string
      shift: ShiftType
    }) => {
      const { error } = await supabase.from('shift_roster').upsert(
        { staff_id, outlet_id: outletId, date, shift, updated_at: new Date().toISOString() },
        { onConflict: 'staff_id,date' }
      )
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roster'] })
    },
  })

  return { ...query, setShift }
}
