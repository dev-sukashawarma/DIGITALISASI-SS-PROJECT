'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { Entitas } from '@/lib/entitas'

/** Daftar PT pemberi kerja yang aktif, urut `urutan`. */
export function useEntitas(): { data: Entitas[]; isLoading: boolean } {
  const supabase = useMemo(() => createClient(), [])
  const query = useQuery<Entitas[]>({
    queryKey: ['entitas'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('entitas')
        .select('id, kode, nama, aktif, urutan')
        .eq('aktif', true)
        .order('urutan')
      if (error) throw error
      return (data ?? []) as Entitas[]
    },
  })
  return { data: query.data ?? [], isLoading: query.isLoading }
}
