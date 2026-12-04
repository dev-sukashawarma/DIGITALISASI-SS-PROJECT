import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchPerluDibeliHqAction } from '@/app/actions/perluDibeli'
import {
  DEFAULT_BUFFER_PER_KATEGORI,
  hitungPerluDibeliItem,
  ringkasPerluDibeli,
  urutkanPerluDibeli,
  type BahanPerluDibeliComputed,
  type ModeBufferPo,
  type PeriodePerluDibeli,
  type RekapPerluDibeli,
} from '@/lib/purchase/suggestion'

export interface UsePurchaseSuggestionOptions {
  preset?: PeriodePerluDibeli
  modeBuffer?: ModeBufferPo
  targetHariGlobal?: number
  bufferPerKategori?: Record<string, number>
  enabled?: boolean
}

export function usePurchaseSuggestion(options: UsePurchaseSuggestionOptions = {}) {
  const preset = options.preset ?? 'bulan_ini'
  const modeBuffer = options.modeBuffer ?? 'seragam'
  const targetHariGlobal = options.targetHariGlobal ?? 7
  const bufferPerKategori = options.bufferPerKategori ?? DEFAULT_BUFFER_PER_KATEGORI
  const enabled = options.enabled ?? true

  const q = useQuery({
    queryKey: ['purchase-suggestion-hq', preset],
    staleTime: 60_000,
    enabled,
    queryFn: async () => {
      const res = await fetchPerluDibeliHqAction(preset)
      if (res.error || !res.data) {
        throw new Error(res.error || 'Gagal memuat data bahan perlu dibeli')
      }
      return res.data
    },
  })

  const rows = useMemo<BahanPerluDibeliComputed[]>(() => {
    const rawItems = q.data?.items ?? []
    const computed = rawItems.map((raw) =>
      hitungPerluDibeliItem(raw, {
        modeBuffer,
        targetHariGlobal,
        bufferPerKategori,
      }),
    )
    return urutkanPerluDibeli(computed)
  }, [q.data?.items, modeBuffer, targetHariGlobal, bufferPerKategori])

  const rekap = useMemo<RekapPerluDibeli>(() => ringkasPerluDibeli(rows), [rows])

  return {
    rows,
    rekap,
    meta: q.data
      ? {
          preset: q.data.preset,
          start_date: q.data.start_date,
          end_date: q.data.end_date,
          jumlah_hari: q.data.jumlah_hari,
          periode_label: q.data.periode_label,
        }
      : null,
    loading: q.isLoading,
    isFetching: q.isFetching,
    error: q.error,
    refetch: q.refetch,
  }
}
