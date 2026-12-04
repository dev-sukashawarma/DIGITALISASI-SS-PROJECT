import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { ambilRiwayatHpp, buatPenerapRiwayat } from '@/lib/hpp/riwayatHpp'
import { PILIH_MENU_LAYAR_HPP, PILIH_RESEP_LAYAR_HPP, susunItemHppLayar } from '@/lib/hpp/layarHpp'
import { filterDuplicateOrphanMenus } from '@/app/dashboard/resep/categoryHelper'
import { ambilProgressTarget, susunPapanTarget } from '@/lib/target/papanTarget'
import { fetchOutletsOperasional } from '@/lib/outletsOperasional'
import { eachDateInclusive } from '@/lib/ownerDashboardCache'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'
import { SS_ONLINE_STATUS_TUTUP } from '@/lib/outletTutup'
// Pengambil omzet Kartu 1 Ringkasan Bisnis. Sudah server action yang menerima
// cakupan pemanggil dari luar (callerScopeOverride) — dipanggil apa adanya, tidak disalin.
import { muatDataRingkasanBisnis } from '@/lib/server/ringkasanBisnisData'
import type { KonteksHppTarget, HariPapanTarget } from '../hppTarget/tipe'

export function buatKonteksHppTarget(svc: SupabaseClient, hariIni: string): KonteksHppTarget {
  return {
    hariIni,

    // Sama dengan halaman Resep › HPP (page.tsx): menu + resep global, lalu susunItemHppLayar.
    // Bedanya hanya: hpp_override/channel_hpp ditimpa nilai yang berlaku pada `tanggal`
    // (riwayat per kunci, aturan sama dengan public.menu_hpp_pada). Untuk hari ini hasilnya
    // sama dengan kolom menu_items yang dibaca layar.
    itemHpp: async (tanggal) => {
      const [menuRaw, recipes, riwayat] = await Promise.all([
        fetchAllPages<any>(() =>
          svc.from('menu_items').select(PILIH_MENU_LAYAR_HPP).order('sort_order').order('id'),
        ),
        fetchAllPages<any>(() =>
          svc.from('resep').select(PILIH_RESEP_LAYAR_HPP).eq('scope', 'global').order('id'),
        ),
        ambilRiwayatHpp(svc),
      ])
      const menuItems = filterDuplicateOrphanMenus(menuRaw)
      const penerap = buatPenerapRiwayat(menuItems, riwayat, (n) => n).untuk(tanggal)
      const berlaku = menuItems.map((m: any) => penerap.byId.get(m.id) ?? m)
      return susunItemHppLayar(berlaku, recipes)
    },

    // Sama dengan papan Target Penjualan di Ringkasan Bisnis (filter 1 hari, Semua Outlet):
    // target dari get_daily_target_progress_range, omzet kotor dari muatDataRingkasanBisnis (inti Ringkasan Bisnis)
    // (kpiRows), digabung susunPapanTarget. Rentang = papan yang sama untuk tiap hari.
    papanTarget: async (dari, sampai): Promise<HariPapanTarget[]> => {
      const [rows, daftarOutlet, outletsRaw] = await Promise.all([
        ambilProgressTarget(svc, dari, sampai, { semuaHalaman: true, lemparGalat: true }),
        fetchOutletsOperasional(svc),
        // Daftar outlet halaman Ringkasan Bisnis (hanya untuk nama baris KPI & kunci memo).
        svc
          .from('outlets')
          .select('id, slug, name, address, lat, lng, type, is_active, status, nonaktif_at, marquee_warning_threshold')
          .neq('id', TEST_OUTLET_ID)
          .neq('status', 'pending')
          .order('name'),
      ])
      if (outletsRaw.error) throw new Error(outletsRaw.error.message)
      const outlets = ((outletsRaw.data ?? []) as any[]).filter((o) => !isTestOutlet(o))
      const scopedOutlets = [{ id: 'ss-online', name: 'SS ONLINE', type: 'online', ...SS_ONLINE_STATUS_TUTUP }, ...outlets]

      const dash: any = await muatDataRingkasanBisnis(
        { from: dari, to: sampai, outletId: 'all', source: 'all' } as any,
        scopedOutlets as any,
        { supabase: svc, scopeKey: 'all', allowedOutletIds: 'all' },
      )
      const kpiRows: any[] = dash?.kpiRows ?? []

      return eachDateInclusive(dari, sampai).map((tanggal) => ({
        tanggal,
        baris: susunPapanTarget({
          rows: rows.filter((r) => r.date_value === tanggal),
          daftarOutlet: daftarOutlet as any,
          periodeMulai: tanggal,
          outletIdFilter: 'all',
          adaFilter: true,
          isMoreThanOneDay: false,
          localOutletFilter: 'all',
          kpiRows: kpiRows.filter((k) => k.sales_date === tanggal),
        }).withTarget,
      }))
    },
  }
}
