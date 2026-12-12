import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type {
  DaftarPerangkat,
  DetailPerangkat,
  JenisPerintah,
  StatusPerangkat,
} from '@/lib/perangkatTablet/perangkatTablet'

// RPC-RPC ini SECURITY DEFINER dan menolak selain role developer di DB,
// jadi aman dipanggil dari browser dengan sesi pengguna (tanpa service role).

export function usePerangkatTablet() {
  const supabase = createClient()
  return useQuery<DaftarPerangkat>({
    queryKey: ['perangkat-tablet'],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pos_perangkat_daftar')
      if (error) throw error
      return data as DaftarPerangkat
    },
  })
}

export function useDetailPerangkat(deviceId: string | null) {
  const supabase = createClient()
  return useQuery<DetailPerangkat>({
    queryKey: ['perangkat-tablet', 'detail', deviceId],
    enabled: Boolean(deviceId),
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pos_perangkat_detail', { p_device_id: deviceId })
      if (error) throw error
      return data as DetailPerangkat
    },
  })
}

/** Badge menu. RPC mengembalikan 0 untuk non-developer, jadi aman dipanggil siapa saja. */
export function useJumlahTabletMerah(aktif: boolean) {
  const supabase = createClient()
  return useQuery<number>({
    queryKey: ['perangkat-tablet', 'jumlah-merah'],
    enabled: aktif,
    refetchInterval: 120_000,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pos_perangkat_jumlah_merah')
      if (error) throw error
      return Number(data ?? 0)
    },
  })
}

export function useKirimPerintah() {
  const supabase = createClient()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ deviceIds, jenis }: { deviceIds: string[]; jenis: JenisPerintah }) => {
      const { data, error } = await supabase.rpc('pos_perangkat_kirim_perintah', {
        p_device_ids: deviceIds,
        p_jenis: jenis,
      })
      if (error) throw error
      return Number(data ?? 0)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['perangkat-tablet'] }),
  })
}

export function useKelolaPerangkat() {
  const supabase = createClient()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { deviceId: string; namaTablet: string; status: StatusPerangkat; catatan: string }) => {
      const { error } = await supabase.rpc('pos_perangkat_kelola', {
        p_device_id: v.deviceId,
        p_nama_tablet: v.namaTablet,
        p_status: v.status,
        p_catatan: v.catatan,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['perangkat-tablet'] }),
  })
}
