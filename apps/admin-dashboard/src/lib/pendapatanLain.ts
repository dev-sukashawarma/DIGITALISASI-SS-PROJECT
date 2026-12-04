import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Pendapatan Lain-lain pusat = Σ income_lainnya aktif dalam periode (tanggal WIB, inklusif).
 * Dipindah apa adanya dari hook usePendapatanLain (dipakai juga alat MCP laba_rugi).
 */
export async function ambilPendapatanLain(supabase: SupabaseClient, from: string, to: string): Promise<number> {
  let total = 0
  const PAGE = 1000
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase
      .from('income_lainnya')
      .select('id, amount')
      .eq('status', 'aktif')
      .gte('occurred_at', `${from}T00:00:00+07:00`)
      .lte('occurred_at', `${to}T23:59:59.999+07:00`)
      .order('id')
      .range(start, start + PAGE - 1)
    if (error) throw error
    const rows = data ?? []
    total += rows.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    if (rows.length < PAGE) break
  }
  return total
}
