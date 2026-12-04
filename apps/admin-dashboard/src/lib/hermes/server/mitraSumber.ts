import type { SupabaseClient } from '@supabase/supabase-js'
import { idOutletKemitraan } from '@/lib/mitra/outletKemitraan'
import { hitungBepMitraServer } from '@/lib/server/mitraBep'
import { muatInputLabaRugiServer } from '@/lib/labaRugi/muatServer'
import type { KonteksMitra, OutletMitra } from '../mitra/tipe'

export function buatKonteksMitra(svc: SupabaseClient, hariIni: string): KonteksMitra {
  return {
    hariIni,
    // Sama dengan halaman Kelola Mitra: outlet ber-data kemitraan + outlet mitra aktif/Persiapan.
    outlets: async (): Promise<OutletMitra[]> => {
      const [prof, outl, inv, trf] = await Promise.all([
        svc.from('mitra_profiles').select('outlet_ids'),
        svc.from('outlets').select('id, name, type, is_active, status, nonaktif_at, deleted_at'),
        svc.from('mitra_investments').select('outlet_id'),
        svc.from('mitra_transfers').select('outlet_id'),
      ])
      for (const r of [prof, outl, inv, trf]) if (r.error) throw new Error(r.error.message)
      const ids = new Set(
        idOutletKemitraan({
          outlets: (outl.data ?? []) as any[],
          profiles: (prof.data ?? []) as any[],
          investments: (inv.data ?? []) as any[],
          transfers: (trf.data ?? []) as any[],
        }),
      )
      return ((outl.data ?? []) as any[])
        .filter((o) => ids.has(o.id) && o.type !== 'test')
        .map((o) => ({ id: o.id, name: o.name, is_active: o.is_active === true, status: o.status ?? null }))
        .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    },
    bep: (outletIds) => hitungBepMitraServer(outletIds),
    labaRugi: (filter) => muatInputLabaRugiServer(svc, { scope: 'mitra', filter }),
  }
}
