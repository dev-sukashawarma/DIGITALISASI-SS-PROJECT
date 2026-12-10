/* ── Pemuat data Laba Rugi untuk pemanggil server (BUKAN 'use server') ───────
 *
 * Memuat bahan mentah yang SAMA dengan layar Laba Rugi — tiap kueri memakai
 * fungsi yang juga dipanggil hook layarnya:
 *   outlet            fetchOutletsOperasional      (useOutlets)
 *   investasi mitra   ambilInvestasiMitraServer    (= getMitraInvestmentsAction)
 *   penjualan         ambilPenjualanHarian         (useSalesDaily)
 *   pengeluaran       ambilPengeluaranMentah + susunBarisPengeluaran (useExpenses)
 *   HPP               fetchHppRows                 (useHpp)
 *   waste             ambilWastePeriode            (useWaste)
 *   prorata OPEX      ambilDataProrata             (getProrataAuxiliaryDataAction)
 *   payroll HR        hitungRingkasanPayrollHr     (getHRPayrollSummaryAction)
 *   pendapatan lain   ambilPendapatanLain          (usePendapatanLain)
 *   biaya Xendit      ambilBiayaXenditHarian       (useBiayaXenditLabaRugi)
 *
 * `svc` WAJIB service client dan pemanggil WAJIB sudah lolos autentikasi
 * (route MCP). Untuk peran owner/admin, RLS layar = semua outlet, sama dengan
 * service role (accessible_outlet_ids() & has_all_outlets_access() mengakui
 * service_role), jadi baris yang terbaca identik.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchOutletsOperasional } from '@/lib/outletsOperasional'
import { ambilInvestasiMitraServer } from '@/lib/server/mitraInvestasiServer'
import { ambilPenjualanHarian } from '@/lib/sales/ambilPenjualanHarian'
import { ambilPengeluaranMentah } from '@/lib/pengeluaran/ambilPengeluaran'
import { susunBarisPengeluaran } from '@/lib/pengeluaran/susunBaris'
import { fetchHppRows } from '@/lib/hpp/fetchHpp'
import { ambilWastePeriode } from '@/lib/waste/ambilWastePeriode'
import { ambilDataProrata } from '@/lib/server/dataProrata'
import { hitungRingkasanPayrollHr } from '@/lib/server/ringkasanPayrollHr'
import { ambilPendapatanLain } from '@/lib/pendapatanLain'
import { ambilBiayaXenditHarian } from './biayaXendit'
import type { ProfitScope } from '@/lib/outletOwnership'
import { perluPendapatanLain, type FilterLabaRugi, type InputLabaRugi } from './hitung'

export async function muatInputLabaRugiServer(
  svc: SupabaseClient,
  p: { scope: ProfitScope; filter: FilterLabaRugi },
): Promise<InputLabaRugi> {
  const { scope, filter } = p
  const f = { from: filter.from, to: filter.to, outletId: filter.outletId, source: 'all' as const }

  const [rawOutlets, mitraInvestments, salesRows, mentah, hppRows, wasteRows, auxData, hrPayroll, pendapatanLain, biayaXendit] =
    await Promise.all([
      fetchOutletsOperasional(svc),
      ambilInvestasiMitraServer(),
      ambilPenjualanHarian(svc, f as any),
      ambilPengeluaranMentah(svc, f),
      fetchHppRows(svc, f as any),
      ambilWastePeriode(svc, f),
      ambilDataProrata(svc, { from: f.from, to: f.to }),
      hitungRingkasanPayrollHr({ from: f.from, to: f.to, outletId: 'ALL_OUTLETS' }),
      perluPendapatanLain(scope, f.outletId) ? ambilPendapatanLain(svc, f.from, f.to) : Promise.resolve(0),
      ambilBiayaXenditHarian(svc, f, { layananServer: true }),
    ])

  return {
    scope,
    filter,
    rawOutlets: rawOutlets as any[],
    mitraInvestments,
    salesRows,
    expenseRows: susunBarisPengeluaran(mentah.expenses ?? [], mentah.pettyCashExpenses ?? []),
    hppRows,
    wasteRows,
    auxData,
    hrPayroll,
    pendapatanLain,
    biayaXendit,
  }
}
