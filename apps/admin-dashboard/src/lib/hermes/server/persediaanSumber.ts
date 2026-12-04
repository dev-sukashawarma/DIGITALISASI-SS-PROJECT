import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { muatNilaiPersediaan } from '@/lib/persediaan/nilaiPersediaan'
import { muatOpnameFinalized, nilaiSelisihOpname } from '@/lib/persediaan/selisihOpname'
import type { KonteksPersediaan, LokasiSelisihOpname } from '../persediaan/tipe'

export function buatKonteksPersediaan(svc: SupabaseClient, hariIni: string): KonteksPersediaan {
  return {
    hariIni,
    nilai: () => muatNilaiPersediaan(svc),
    selisihOpname: async (rentang) => {
      // Outlet tes (data developer) & outlet Persiapan (opname pertama = stok awal, bukan selisih)
      // tidak dihitung. Outlet tutup tetap dihitung bila opname-nya jatuh di rentang.
      const semua = await fetchAllPages<any>(() =>
        svc.from('outlets').select('id, name, type, status').order('id'),
      )
      const outlets: LokasiSelisihOpname[] = semua
        .filter((o) => o.type !== 'test' && o.status !== 'pending')
        .map((o) => ({ id: o.id, name: o.name, type: o.type ?? null }))
      const opname = await muatOpnameFinalized(svc, rentang, outlets.map((o) => o.id))
      const items = await nilaiSelisihOpname(svc, opname)
      const idBahan = [...new Set(items.map((i) => i.bahan_baku_id))]
      const namaBahan: Record<string, string> = {}
      for (let i = 0; i < idBahan.length; i += 200) {
        const { data, error } = await svc.from('bahan_baku').select('id, nama').in('id', idBahan.slice(i, i + 200))
        if (error) throw new Error(error.message)
        for (const b of data ?? []) namaBahan[b.id] = b.nama
      }
      return { outlets, opname, items, namaBahan }
    },
  }
}
