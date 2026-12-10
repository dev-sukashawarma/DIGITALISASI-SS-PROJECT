'use client'

import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PettyCashTopup, DisbursementMethod } from '@/lib/types'
import { unggahLangsung } from '@suka/auth'
import {
  processPettyCashFinanceCustomAmount,
  mintaLinkUnggahBuktiPencairanAction,
  kirimModalAwalPettyCashAction,
} from '@/app/actions/pettyCash'
import { cekBatasProsesFinanceTopupWib } from '@/lib/pettyCash/jamBatas'

const PETTY_CASH_TOPUP_COLUMNS = `
  id,
  outlet_id,
  amount,
  description,
  status,
  created_at,
  created_by,
  approved_at,
  approved_by,
  finance_approved_by,
  is_darurat,
  leader_forwarded_by,
  leader_forwarded_at,
  completed_at,
  disbursement_method,
  disbursed_from_cash_location_id,
  proof_of_transfer_url,
  bank_name,
  bank_account_number,
  bank_account_name,
  outlet_staff!petty_cash_topups_created_by_fkey(name),
  outlets!petty_cash_topups_outlet_id_fkey!inner(name, region)
`

export function usePettyCashRequests(status?: string, initialData?: PettyCashTopup[], regionFilter?: string) {
  const supabase = useMemo(() => createClient(), [])

  return useQuery<PettyCashTopup[]>({
    queryKey: ['petty_cash_topups', status, regionFilter],
    initialData,
    queryFn: async () => {
      let query = supabase
        .from('petty_cash_topups')
        .select(PETTY_CASH_TOPUP_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(200)
      
      if (status) {
        query = query.eq('status', status)
      }

      if (regionFilter) {
        query = query.ilike('outlets.region', regionFilter)
      }

      const { data, error } = await query
      if (error) throw error

      // Flatten the joined data
      return (data as any[]).map(row => ({
        ...row,
        reason: row.description,
        outlet_staff: row.outlet_staff ? { name: row.outlet_staff.name } : null,
        outlet: row.outlets ? { id: row.outlet_id, name: row.outlets.name } : null
      })) as PettyCashTopup[]
    },
  })
}

/**
 * Petty cash yang menunggu admin finance di Hub Approval: menunggu Acc
 * (forwarded_to_finance) dan menunggu diserahkan ke AM (approved_by_finance).
 * Select & join sama dengan usePettyCashRequests agar baris yang tak terlihat
 * RLS outlet-nya tidak muncul, persis seperti badge-nya.
 */
export function usePettyCashMenunggu(enabled = true) {
  const supabase = useMemo(() => createClient(), [])

  return useQuery<PettyCashTopup[]>({
    queryKey: ['petty_cash_topups', 'hub'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('petty_cash_topups')
        .select(PETTY_CASH_TOPUP_COLUMNS)
        .eq('status', 'forwarded_to_finance')
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data as any[]).map(row => ({
        ...row,
        reason: row.description,
        outlet_staff: row.outlet_staff ? { name: row.outlet_staff.name } : null,
        outlet: row.outlets ? { id: row.outlet_id, name: row.outlets.name } : null
      })) as PettyCashTopup[]
    },
  })
}

/**
 * Jumlah pengajuan per status untuk badge — query count-only (HEAD), tanpa
 * menarik baris & join. Key berawalan ['petty_cash_topups'] supaya ikut
 * di-invalidate realtime dan mutasi yang sama dengan daftar lengkapnya.
 */
export function usePettyCashCount(status: string, enabled = true) {
  const supabase = useMemo(() => createClient(), [])

  return useQuery<number>({
    queryKey: ['petty_cash_topups', 'count', status],
    enabled,
    queryFn: async () => {
      // Inner join outlets dipertahankan agar hitungan sama dengan daftar
      // (baris yang outlet-nya tak terlihat oleh RLS tidak ikut dihitung).
      const { count, error } = await supabase
        .from('petty_cash_topups')
        .select('id, outlets!petty_cash_topups_outlet_id_fkey!inner(id)', { count: 'exact', head: true })
        .eq('status', status)
      if (error) throw error
      return count ?? 0
    },
  })
}

export function useCreatePettyCashTopup() {
  const supabase = useMemo(() => createClient(), [])
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: {
      outletId: string
      amount: number
      description: string
      bankName?: string
      bankAccountNumber?: string
      bankAccountName?: string
    }) => {
      const { data, error } = await supabase.rpc('create_petty_cash_topup', {
        p_outlet_id: payload.outletId,
        p_amount: payload.amount,
        p_description: payload.description,
        p_bank_name: payload.bankName || null,
        p_bank_account_number: payload.bankAccountNumber || null,
        p_bank_account_name: payload.bankAccountName || null,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty_cash_topups'] })
    }
  })
}

export function useProcessPettyCashFinance() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ 
      id, 
      action, 
      method = 'transfer', 
      cashLocationId,
      proofFile,
      approvedAmount,
      approvalNote,
      createdAt,
      isDarurat = false,
    }: { 
      id: string; 
      action: 'approve' | 'reject';
      method?: DisbursementMethod;
      cashLocationId?: string;
      proofFile?: File | null;
      approvedAmount?: number;
      approvalNote?: string;
      createdAt?: string | null;
      isDarurat?: boolean;
    }) => {
      if (action === 'approve') {
        const cekJam = cekBatasProsesFinanceTopupWib(createdAt, undefined, isDarurat)
        if (!cekJam.diizinkan) {
          throw new Error(cekJam.pesan || 'Pengajuan top up petty cash tidak dapat diproses.')
        }
      }
      const formData = new FormData()
      formData.append('id', id)
      formData.append('action', action)
      formData.append('method', method)
      if (cashLocationId) formData.append('cashLocationId', cashLocationId)
      if (proofFile) {
        // Bukti diunggah langsung ke Supabase Storage (tidak lewat server aplikasi),
        // lalu hanya URL-nya yang dikirim ke action pencairan.
        const bukti = await unggahLangsung({
          supabase: createClient(),
          bucket: 'finance-proofs',
          file: proofFile,
          mintaLink: mintaLinkUnggahBuktiPencairanAction,
        })
        formData.append('proofUrl', bukti.url)
      }
      if (approvedAmount != null) formData.append('approvedAmount', approvedAmount.toString())
      if (approvalNote) formData.append('approvalNote', approvalNote)

      const result = await processPettyCashFinanceCustomAmount(formData)
      
      if (!result.success) {
        throw new Error(result.error || 'Gagal memproses pencairan')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty_cash_topups'] })
      queryClient.invalidateQueries({ queryKey: ['cash_balance'] })
      queryClient.invalidateQueries({ queryKey: ['cash_transaction'] })
    }
  })
}

/** Modal awal petty cash outlet baru: unggah bukti langsung ke Storage, lalu cairkan lewat RPC. */
export function useKirimModalAwalPettyCash() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      outletId,
      amount,
      method,
      cashLocationId,
      proofFile,
      description,
    }: {
      outletId: string
      amount: number
      method: DisbursementMethod
      cashLocationId: string
      proofFile: File
      description?: string
    }) => {
      const bukti = await unggahLangsung({
        supabase: createClient(),
        bucket: 'finance-proofs',
        file: proofFile,
        mintaLink: mintaLinkUnggahBuktiPencairanAction,
      })
      const formData = new FormData()
      formData.append('outletId', outletId)
      formData.append('amount', String(amount))
      formData.append('method', method)
      formData.append('cashLocationId', cashLocationId)
      formData.append('proofUrl', bukti.url)
      if (description) formData.append('description', description)

      const result = await kirimModalAwalPettyCashAction(formData)
      if (!result.success) throw new Error(result.error || 'Gagal mengirim modal awal petty cash')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty_cash_topups'] })
      queryClient.invalidateQueries({ queryKey: ['cash_balance'] })
      queryClient.invalidateQueries({ queryKey: ['cash_transaction'] })
    },
  })
}

export function useForwardPettyCashLeader() {
  const supabase = useMemo(() => createClient(), [])
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { error } = await supabase.rpc('leader_forward_funds', {
        p_topup_id: id
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty_cash_topups'] })
    }
  })
}
