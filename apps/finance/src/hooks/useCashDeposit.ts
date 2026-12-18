'use client'

import { unggahDenganSesi } from '@suka/auth'
import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import { TEST_OUTLET_ID, isExcludedOutlet } from '@/lib/outletFilters'
import { updateCashDepositMethodAction, deleteCashDepositAction } from '@/app/actions/setoran'

export interface OutletOption {
  id: string
  name: string
}

/** Daftar outlet untuk atribusi setoran (hanya cabang fisik, non-cabang di-hide). */
export function useOutlets() {
  const supabase = useMemo(() => createClient(), [])
  return useQuery<OutletOption[]>({
    queryKey: ['outlets'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('outlets')
        .select('id, name')
        // Outlet uji developer jangan masuk perhitungan setoran.
        .neq('id', TEST_OUTLET_ID)
        .order('name', { ascending: true })
      if (error) throw error
      const raw = (data as OutletOption[]) ?? []
      return raw.filter((o) => !isExcludedOutlet(o.name))
    },
    staleTime: 5 * 60_000,
  })
}

export function useCashDeposit() {
  const supabase = useMemo(() => createClient(), [])
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (v: {
      location: string
      amount: number
      outletId?: string | null
      note?: string | null
      proofFile?: File | null
      /** Tanggal penjualan (YYYY-MM-DD) yang disetor — setoran biasanya H+1. */
      salesDate?: string | null
    }) => {
      let proofUrl: string | null = null
      if (v.proofFile) {
        // Foto dinormalkan (JPEG ringan, EXIF dibuang) + retry: lihat @suka/auth unggahDenganSesi.
        const { path } = await unggahDenganSesi({ supabase, bucket: 'finance-proofs', folder: 'deposit', file: v.proofFile })
        proofUrl = path
      }
      const { data, error } = await supabase.rpc('record_cash_deposit', {
        p_location: v.location,
        p_amount: v.amount,
        p_outlet: v.outletId ?? null,
        p_note: v.note ?? null,
        p_proof_url: proofUrl,
        p_sales_date: v.salesDate || null,
      })
      if (error) throw error
      return data as string
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cash_transaction'] })
      qc.invalidateQueries({ queryKey: ['cash_balance'] })
      qc.invalidateQueries({ queryKey: ['cash_deposit_history'] })
    },
  })
}

export function useUpdateCashDepositMethod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { id: string; newLocationId: string }) => {
      const res = await updateCashDepositMethodAction(v)
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cash_transaction'] })
      qc.invalidateQueries({ queryKey: ['cash_balance'] })
      qc.invalidateQueries({ queryKey: ['cash_location'] })
      qc.invalidateQueries({ queryKey: ['cash_deposit_history'] })
    },
  })
}

export function useDeleteCashDeposit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await deleteCashDepositAction({ id })
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cash_transaction'] })
      qc.invalidateQueries({ queryKey: ['cash_balance'] })
      qc.invalidateQueries({ queryKey: ['cash_location'] })
      qc.invalidateQueries({ queryKey: ['cash_deposit_history'] })
    },
  })
}

export function useCashDepositHistory(filters?: { startDate?: string; endDate?: string; outletId?: string }) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery({
    queryKey: ['cash_deposit_history', filters],
    queryFn: async () => {
      let q = supabase
        .from('cash_transaction')
        .select('*, cash_location:cash_location_id(label, kind), outlet:outlet_id(name)')
        .eq('source_type', 'cash_deposit')
        .order('occurred_at', { ascending: false })

      if (filters?.startDate) {
        q = q.gte('occurred_at', filters.startDate)
      }
      if (filters?.endDate) {
        q = q.lte('occurred_at', filters.endDate + 'T23:59:59.999Z')
      }
      if (filters?.outletId) {
        q = q.eq('outlet_id', filters.outletId)
      }

      const { data, error } = await q
      if (error) throw error
      return data || []
    }
  })
}

export function useShiftDepositHistory(filters?: { startDate?: string; endDate?: string; outletId?: string }) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery({
    queryKey: ['shift_deposit_history', filters],
    queryFn: async () => {
      let q = supabase
        .from('shifts')
        .select('id, start_time, end_time, actual_ending_cash, expected_ending_cash, variance, starting_cash, notes, status, outlet:outlet_id(name), staff:staff_id(name)')
        .eq('status', 'closed')
        .order('end_time', { ascending: false })

      if (filters?.startDate) {
        q = q.gte('end_time', filters.startDate)
      }
      if (filters?.endDate) {
        q = q.lte('end_time', filters.endDate + 'T23:59:59.999Z')
      }
      if (filters?.outletId) {
        q = q.eq('outlet_id', filters.outletId)
      }

      const { data, error } = await q
      if (error) throw error
      return data || []
    }
  })
}

