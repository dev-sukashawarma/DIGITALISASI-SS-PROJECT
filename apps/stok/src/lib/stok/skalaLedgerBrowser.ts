import { buatPenentuSkala, type PenentuSkala, type TransisiSkala } from '@/lib/stok/jurnal/skalaBaris'

const PAGE_SIZE = 1000

/**
 * Muat penentu skala per baris ledger dari RPC `transisi_skala_ledger`.
 * Dipakai layar riwayat/monitoring agar baris sebelum opname pertama tetap
 * dibaca berskala besar, sementara baris sesudahnya (atau pasangan baru yang
 * berskala kecil sejak awal) dibaca berskala kecil.
 */
export async function fetchPenentuSkalaLedger(
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => any },
  outletIds: string[],
  bahanIds?: string[]
): Promise<PenentuSkala> {
  const uniqueOutlets = [...new Set(outletIds.filter(Boolean))]
  if (uniqueOutlets.length === 0) return buatPenentuSkala([])

  const uniqueBahan = bahanIds ? [...new Set(bahanIds.filter(Boolean))] : undefined
  const rows: TransisiSkala[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const args: Record<string, unknown> = { p_outlet_ids: uniqueOutlets }
    if (uniqueBahan && uniqueBahan.length > 0) args.p_bahan_ids = uniqueBahan

    let q = supabase.rpc('transisi_skala_ledger', args)
    if (typeof q.order === 'function') {
      q = q.order('outlet_id', { ascending: true }).order('bahan_baku_id', { ascending: true })
    }
    if (typeof q.range === 'function') {
      q = q.range(from, from + PAGE_SIZE - 1)
    }

    const { data, error } = await q
    if (error) throw error

    const chunk = (data ?? []) as TransisiSkala[]
    rows.push(...chunk)
    if (chunk.length < PAGE_SIZE || typeof q.range !== 'function') break
  }

  return buatPenentuSkala(rows)
}
