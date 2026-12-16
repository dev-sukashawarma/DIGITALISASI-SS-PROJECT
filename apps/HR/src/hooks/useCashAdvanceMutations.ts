import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { CashAdvanceStatus } from '@/lib/types'

export interface ApproveCashAdvancePayload {
  id: string
  amount?: number
  originalAmount?: number
  installmentMonths?: number
  approvalNote?: string | null
}

export function useCashAdvanceMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const create = useMutation({
    mutationFn: async ({
      staff_id,
      amount,
      reason,
      installment_months,
    }: {
      staff_id: string
      amount: number
      reason: string
      installment_months?: number
    }) => {
      const { error } = await supabase.from('cash_advances').insert({
        staff_id,
        amount,
        amount_requested: amount,
        remaining: amount,
        reason,
        // Disetujui HR = menunggu pencairan finance (DB juga memaksanya).
        status: 'menunggu_cair' as CashAdvanceStatus,
        status_hr: 'approved',
        installment_months: installment_months || 1,
      })

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
      queryClient.invalidateQueries({ queryKey: ['pending-kasbons'] })
      queryClient.invalidateQueries({ queryKey: ['hr-activity'] })
    },
  })

  const addPayment = useMutation({
    mutationFn: async ({
      cash_advance_id,
      amount,
      note,
      currentRemaining,
      status,
    }: {
      cash_advance_id: string
      amount: number
      note: string | null
      currentRemaining: number
      /** Status efektif kasbon; cicilan hanya untuk yang sudah dicairkan. */
      status: CashAdvanceStatus
    }) => {
      if (status !== 'active') throw new Error('Cicilan hanya untuk kasbon yang sudah dicairkan')
      // Satu transaksi DB (migration 20261216143000): kunci kasbon, baca sisa TERKINI,
      // tolak nominal > sisa, catat pembayaran + sisa + lunas sekaligus. Dulu sisa dihitung
      // dari angka di layar (bisa basi) dan insert/update terpisah.
      void currentRemaining
      const { error } = await supabase.rpc('bayar_cicilan_kasbon', {
        p_cash_advance_id: cash_advance_id,
        p_amount: amount,
        p_note: note,
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
    },
  })

  const approve = useMutation({
    mutationFn: async (payload: string | ApproveCashAdvancePayload) => {
      const id = typeof payload === 'string' ? payload : payload.id
      const amount = typeof payload === 'string' ? undefined : payload.amount
      const originalAmount = typeof payload === 'string' ? undefined : payload.originalAmount
      const installmentMonths = typeof payload === 'string' ? undefined : payload.installmentMonths
      const approvalNote = typeof payload === 'string' ? undefined : payload.approvalNote

      const updateData: Record<string, any> = {
        status_hr: 'approved',
        // Uang belum keluar: finance yang mencairkan lewat Hub Approval.
        status: 'menunggu_cair',
        approved_at: new Date().toISOString(),
      }

      if (amount !== undefined) {
        updateData.amount = amount
        updateData.remaining = amount
      }
      if (originalAmount !== undefined) {
        updateData.amount_requested = originalAmount
      }
      if (installmentMonths !== undefined) {
        updateData.installment_months = installmentMonths
      }
      if (approvalNote !== undefined) {
        updateData.approval_note = approvalNote
      }

      const { data, error } = await supabase
        .from('cash_advances')
        .update(updateData)
        .eq('id', id)
        .eq('status_hr', 'pending')
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('Pengajuan kasbon ini sudah diproses. Muat ulang halaman.')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
      queryClient.invalidateQueries({ queryKey: ['pending-kasbons'] })
      queryClient.invalidateQueries({ queryKey: ['hr-activity'] })
    },
  })

  const reject = useMutation({
    mutationFn: async (payload: string | { id: string; note?: string }) => {
      const id = typeof payload === 'string' ? payload : payload.id
      const note = typeof payload === 'string' ? null : (payload.note ?? null)
      const { data, error } = await supabase
        .from('cash_advances')
        .update({
          status_hr: 'rejected',
          rejection_note: note,
        })
        .eq('id', id)
        .eq('status_hr', 'pending')
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('Pengajuan kasbon ini sudah diproses. Muat ulang halaman.')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
      queryClient.invalidateQueries({ queryKey: ['pending-kasbons'] })
      queryClient.invalidateQueries({ queryKey: ['hr-activity'] })
    },
  })

  return { create, addPayment, approve, reject }
}
