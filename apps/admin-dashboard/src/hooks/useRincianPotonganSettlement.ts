import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import { fetchAllPagesParallel } from '@/lib/queryPaging'
import { normalizeSettlementPlatform } from '@/lib/ownerDashboardAlign'
import type { RincianPotongan } from '@/lib/platformSettlement/types'

/** Kunci sama dengan peta settlement di ambilPenjualanHarian: `${outlet}__${platform}__${tanggal}`. */
export const kunciRincianSettlement = (outletId: string, platform: string, tanggal: string) =>
  `${outletId}__${normalizeSettlementPlatform(platform)}__${tanggal}`

/**
 * Rincian potongan per kolom file settlement (`platform_settlements.rincian_potongan`)
 * untuk modal Admin Fee. Sengaja kueri terpisah dari ambilPenjualanHarian: angka Laba
 * Rugi tidak boleh ikut gagal bila kolom ini belum ada (migration belum diterapkan) —
 * kegagalan di sini cukup membuat modal kembali ke angka gabungan.
 */
export function useRincianPotonganSettlement(filter: { from: string; to: string; outletId: string }) {
  return useQuery<Map<string, RincianPotongan>>({
    queryKey: ['rincian_potongan_settlement', filter.from, filter.to, filter.outletId],
    queryFn: async () => {
      const supabase = createClient()
      const peta = new Map<string, RincianPotongan>()
      try {
        const rows = await fetchAllPagesParallel<any>(
          (from, to, withCount) => {
            let b = supabase
              .from('platform_settlements')
              .select('id, outlet_id, platform, tanggal, rincian_potongan', withCount ? { count: 'exact' } : undefined)
              .not('rincian_potongan', 'is', null)
              .gte('tanggal', filter.from)
              .lte('tanggal', filter.to)
              .order('tanggal', { ascending: true })
              .order('id', { ascending: true })
            if (filter.outletId !== 'all') b = b.eq('outlet_id', filter.outletId)
            return b.range(from, to)
          },
          1000,
        )
        for (const r of rows) {
          if (r.rincian_potongan && typeof r.rincian_potongan === 'object') {
            peta.set(kunciRincianSettlement(r.outlet_id, r.platform, r.tanggal), r.rincian_potongan as RincianPotongan)
          }
        }
      } catch (err) {
        console.warn('Rincian potongan settlement tidak tersedia:', err)
      }
      return peta
    },
    staleTime: 60_000,
  })
}
