'use client'

import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import { isTestOrDevStaff } from '@/lib/staffFilters'
import { KOLOM_SLIP_TERMIN, type TerminPayroll } from '@/lib/payroll/terminPayroll'

export type PayrollPaymentStatus = 'unpaid' | 'pending' | 'paid'

export interface PayrollSlip {
  id: string
  staff_id: string
  period_month: number
  period_year: number
  total_salary: number
  status: string
  payment_status: PayrollPaymentStatus
  paid_at: string | null
  cash_transaction_id: string | null
  /** Kolom `bonus` (bonus penjualan + reward absensi + lembur) — termin tgl 3. */
  bonus: number | null
  /** Komponen gaji − potongan, dibekukan saat gaji final. */
  gaji_neto: number | null
  bonus_status: 'draft' | 'final' | null
  bonus_final_at: string | null
  gaji_payment_status: PayrollPaymentStatus | null
  bonus_payment_status: PayrollPaymentStatus | null
  gaji_paid_at: string | null
  bonus_paid_at: string | null
  /** PT pemberi kerja; null = riwayat lama (dianggap PT Suka Profit Berkah). */
  entitas_id: string | null
  entitas: { kode: string; nama: string } | null
  outlet_staff: {
    name: string
    role: string
    staff_financials?: {
      bank_name: string | null
      bank_account_number: string | null
      bank_account_name: string | null
    } | null
  } | null
}

/** Slip gaji FINAL untuk satu periode (dengan nama & rekening staff). */
export function usePayrollSlips(month: number, year: number, initialData?: PayrollSlip[]) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery<PayrollSlip[]>({
    queryKey: ['payroll_slips', month, year],
    initialData,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_records')
        .select(
          `${KOLOM_SLIP_TERMIN},
           entitas_id, entitas:entitas_id(kode, nama),
           outlet_staff:staff_id(
             id, name, username, email, account_category, role,
             staff_financials(bank_name, bank_account_number, bank_account_name)
           )`
        )
        .eq('period_month', month)
        .eq('period_year', year)
        .eq('status', 'finalized')
        .order('payment_status', { ascending: true })
      if (error) throw error
      return ((data as unknown as PayrollSlip[]) ?? []).filter(s => !isTestOrDevStaff(s.outlet_staff as any))
    },
    enabled: !!month && !!year,
  })
}

/**
 * Slip yang GAJINYA masih draft di HR — hanya untuk perkiraan dana di halaman Pencairan Gaji
 * (tidak bisa dicatat; angkanya bisa berubah sampai HR finalisasi).
 */
export function usePayrollDraftSlips(month: number, year: number) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery<PayrollSlip[]>({
    queryKey: ['payroll_slips_draft', month, year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_records')
        .select(
          `${KOLOM_SLIP_TERMIN},
           entitas_id, entitas:entitas_id(kode, nama),
           outlet_staff:staff_id(
             id, name, username, email, account_category, role,
             staff_financials(bank_name, bank_account_number, bank_account_name)
           )`
        )
        .eq('period_month', month)
        .eq('period_year', year)
        .eq('status', 'draft')
      if (error) throw error
      return ((data as unknown as PayrollSlip[]) ?? []).filter(s => !isTestOrDevStaff(s.outlet_staff as any))
    },
    enabled: !!month && !!year,
  })
}

export interface PayrollPencairan {
  id: string
  period_month: number
  period_year: number
  termin: TerminPayroll
  total: number
  jumlah_slip: number
  status: 'diajukan' | 'dibayar' | 'batal'
  catatan: string | null
  created_at: string
  cash_location: { label: string } | null
}

/** Riwayat batch pencairan (satu batch = satu upload payroll bank) untuk satu periode. */
export function usePayrollPencairan(month: number, year: number) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery<PayrollPencairan[]>({
    queryKey: ['payroll_pencairan', month, year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_pencairan')
        .select('id, period_month, period_year, termin, total, jumlah_slip, status, catatan, created_at, cash_location:cash_location_id(label)')
        .eq('period_month', month)
        .eq('period_year', year)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data as unknown as PayrollPencairan[]) ?? []
    },
    enabled: !!month && !!year,
  })
}

export interface HasilCairkan {
  pencairan_id: string | null
  total: number
  jumlah_slip: number
  nol: number
}

/** Cairkan satu termin (gaji tgl 1 / bonus tgl 3) → satu transaksi kas per batch. */
export function usePayrollCairkan() {
  const supabase = useMemo(() => createClient(), [])
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: {
      month: number
      year: number
      termin: TerminPayroll
      location: string
      slipIds?: string[]
      catatan?: string
    }) => {
      const { data, error } = await supabase.rpc('cairkan_payroll', {
        p_month: v.month,
        p_year: v.year,
        p_termin: v.termin,
        p_location: v.location,
        p_slip_ids: v.slipIds && v.slipIds.length > 0 ? v.slipIds : null,
        p_catatan: v.catatan?.trim() || null,
      })
      if (error) throw error
      return data as HasilCairkan
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll_slips'] })
      qc.invalidateQueries({ queryKey: ['payroll_pencairan'] })
      qc.invalidateQueries({ queryKey: ['cash_transaction'] })
      qc.invalidateQueries({ queryKey: ['cash_balance'] })
    },
  })
}

/** Batalkan batch yang salah catat: transaksi kas di-void, saldo dibalik, slip kembali siap. */
export function useBatalkanPencairan() {
  const supabase = useMemo(() => createClient(), [])
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { id: string; alasan: string }) => {
      const { error } = await supabase.rpc('batalkan_pencairan_payroll', {
        p_pencairan_id: v.id,
        p_alasan: v.alasan.trim(),
      })
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll_slips'] })
      qc.invalidateQueries({ queryKey: ['payroll_pencairan'] })
      qc.invalidateQueries({ queryKey: ['cash_transaction'] })
      qc.invalidateQueries({ queryKey: ['cash_balance'] })
    },
  })
}
