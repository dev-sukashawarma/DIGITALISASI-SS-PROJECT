// Loader data alat ringkasan_bisnis & kas_saldo (service role). Hanya untuk route
// /api/hermes/* dan /api/mcp SETELAH autentikasi lolos. Sumber = fungsi layar yang sama:
//   ringkasan_bisnis  = lib/server/ringkasanBisnis.ts (halaman /dashboard/owner)
//   kas pusat         = lib/kas/saldoKasPusat.ts (port layar Rekening & Mutasi app finance)
//   kas kecil         = RPC get_petty_cash_snapshot (port lib/server/saldoPettyCash.ts app finance)
//   antrean approval  = lib/kas/antreanApproval.ts (port Hub Approval app finance)
import type { SupabaseClient } from '@supabase/supabase-js'
import { jakartaDate } from '@/lib/ownerDashboardCache'
import { TEST_OUTLET_ID } from '@/lib/outletFilters'
import { KOLOM_OUTLET_RINGKASAN, muatRingkasanBisnis, susunOutletRingkasan } from '@/lib/server/ringkasanBisnis'
import { muatDataRingkasanBisnis } from '@/lib/server/ringkasanBisnisData'
import { lokasiKasPusat } from '@/lib/kas/saldoKasPusat'
import {
  itemBayarVendor,
  itemDanaKantor,
  itemPencairanKaryawan,
  itemPengeluaranPettyCash,
  itemPettyCash,
  itemPo,
  itemReturVendor,
  type AntreanApproval,
  type ItemApproval,
  type JenisApproval,
} from '@/lib/kas/antreanApproval'
import type { DataRingkasan, KonteksFinance2, SaldoKasKecilOutlet } from '../finance2/tipe'

function wajib<T>(label: string, r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  return (r.data ?? []) as T
}

export function buatKonteksFinance2(svc: SupabaseClient, sekarang: Date): KonteksFinance2 {
  const hariIni = jakartaDate(sekarang)
  // Cakupan penuh = sama dengan peran keuangan (owner/admin) di layar; kunci cache identik.
  const cakupan = { supabase: svc, scopeKey: 'all', allowedOutletIds: 'all' as const }

  // = query outlet halaman Ringkasan Bisnis (tanpa outlet tes & Persiapan).
  let outletMentah: Promise<any[]> | null = null
  const ambilOutletMentah = () =>
    (outletMentah ??= (async () =>
      wajib<any[]>(
        'outlets',
        await svc.from('outlets').select(KOLOM_OUTLET_RINGKASAN).neq('id', TEST_OUTLET_ID).neq('status', 'pending').order('name'),
      ))())

  return {
    hariIni,

    outlets: async () => {
      const { outlets } = susunOutletRingkasan(await ambilOutletMentah(), null)
      return outlets.map((o: any) => ({ id: o.id, name: o.name, type: o.type }))
    },

    ringkasanBisnis: async ({ from, to, outletId }) => {
      const { outlets, allOutletsWithSS, scopedOutlets } = susunOutletRingkasan(await ambilOutletMentah(), null)
      const hasil = await muatRingkasanBisnis({
        filter: { from, to, outletId, source: 'all' },
        outlets,
        allOutletsWithSS,
        scopedOutlets,
        muatData: (f, o) => muatDataRingkasanBisnis(f, o, cakupan),
        serviceSupabase: svc,
        hasKeuanganRole: true,
        isReadOnly: false,
        lockedOutletId: null,
        opexTanpaSesi: true,
      })
      if (!hasil.ok) {
        const r = hasil.reason as any
        throw new Error(`Ringkasan Bisnis gagal dimuat: ${r?.message ?? String(r)}`)
      }
      return hasil.data as unknown as DataRingkasan
    },

    // = useCashOverview + kartu MutasiView (app finance). Kolom nomor & nama lokasi tidak dibaca.
    kasPusat: async () => {
      const [lok, sal] = await Promise.all([
        svc.from('cash_location').select('id, kind, grup, is_active, opening_balance, label').order('kind', { ascending: true }).order('label', { ascending: true }),
        svc.from('cash_balance').select('cash_location_id, saldo'),
      ])
      return lokasiKasPusat(wajib<any[]>('cash_location', lok), wajib<any[]>('cash_balance', sal))
    },

    // = halaman Laporan Petty Cash app finance: outlet operasional aktif (internal & mitra, tanpa SS Backup).
    saldoKasKecil: async () => {
      const list = wajib<any[]>(
        'outlets',
        await svc.from('outlets').select('id, slug, name, type, is_active').neq('id', TEST_OUTLET_ID).order('name'),
      )
      const outletKas = list.filter(
        (o) => o.is_active && (o.type === 'internal' || o.type === 'mitra') && o.slug !== 'ss-backup',
      )
      return Promise.all(
        outletKas.map(async (o): Promise<SaldoKasKecilOutlet> => {
          const { data, error } = await svc.rpc('get_petty_cash_snapshot', { p_outlet_id: o.id })
          if (error || !data) return { outletId: o.id, nama: o.name, saldo: null, shiftAktif: false, dihitungPada: null }
          const snap = data as Record<string, unknown>
          return {
            outletId: o.id,
            nama: o.name,
            saldo: Number(snap.current_balance ?? 0) || 0,
            shiftAktif: snap.has_active_shift === true,
            dihitungPada: typeof snap.calculated_at === 'string' ? snap.calculated_at : null,
          }
        }),
      )
    },

    // = useHubApproval (app finance): 7 sumber; sumber yang galat dilaporkan, tidak dihitung nol.
    antreanApproval: async (): Promise<AntreanApproval> => {
      const sumber = async (jenis: JenisApproval, jalan: () => Promise<ItemApproval[]>) => {
        try {
          return { jenis, items: await jalan(), galat: false }
        } catch (e) {
          console.error(`[hermes kas_saldo] sumber ${jenis} gagal:`, e)
          return { jenis, items: [] as ItemApproval[], galat: true }
        }
      }
      const hasil = await Promise.all([
        // usePettyCashMenunggu (inner join outlets dipertahankan, sama dengan daftar & badge)
        sumber('petty_cash', async () =>
          wajib<any[]>(
            'petty_cash_topups',
            await svc
              .from('petty_cash_topups')
              .select('id, amount, status, created_at, outlets!petty_cash_topups_outlet_id_fkey!inner(id)')
              .eq('status', 'forwarded_to_finance')
              .order('created_at', { ascending: true }),
          ).map(itemPettyCash),
        ),
        // usePettyCashExpensesMenunggu
        sumber('pengeluaran_petty_cash', async () =>
          wajib<any[]>(
            'petty_cash_expenses',
            await svc
              .from('petty_cash_expenses')
              .select('id, amount, status, created_at, outlets!petty_cash_expenses_outlet_id_fkey!inner(id)')
              .eq('status', 'pending')
              .is('deleted_at', null)
              .order('created_at', { ascending: true }),
          ).map(itemPengeluaranPettyCash),
        ),
        // useKasbonMenunggu = RPC finance_kasbon_menunggu (gerbang auth.uid() menolak service role);
        // filter WHERE-nya diterapkan langsung: status_hr='approved' AND status='menunggu_cair'.
        sumber('kasbon', async () =>
          wajib<any[]>(
            'cash_advances',
            await svc
              .from('cash_advances')
              .select('id, amount, approved_at, created_at')
              .eq('status_hr', 'approved')
              .eq('status', 'menunggu_cair')
              .order('created_at', { ascending: true }),
          ).map(itemPencairanKaryawan),
        ),
        // usePendingPos
        sumber('po', async () =>
          wajib<any[]>(
            'purchase_order',
            await svc
              .from('purchase_order')
              .select('id, tanggal_po, updated_at, purchase_order_item(subtotal)')
              .eq('status', 'menunggu_approval_finance')
              .order('tanggal_po', { ascending: true }),
          ).map(itemPo),
        ),
        // usePayablePos + useTxBayarPo (waktu pengajuan dari cash_transaction supplier_po terakhir)
        sumber('bayar_vendor', async () => {
          const [po, tx] = await Promise.all([
            svc.from('po_payable_spv').select('id, payment_status, total, dibayar_kredit, tanggal_po').eq('payment_status', 'pending'),
            svc.from('cash_transaction').select('source_id, created_at').eq('source_type', 'supplier_po').order('created_at', { ascending: true }),
          ])
          const txMap = new Map<string, string>()
          for (const r of wajib<any[]>('cash_transaction', tx)) txMap.set(r.source_id, r.created_at)
          return wajib<any[]>('po_payable_spv', po)
            .map((p) => itemBayarVendor(p, txMap.get(p.id)))
            .filter((i): i is ItemApproval => i !== null)
        }),
        // useOfficeVouchers → getOfficeVouchersAction (service role) → status waiting_verification
        sumber('dana_kantor', async () =>
          wajib<any[]>(
            'expenses',
            await svc
              .from('expenses')
              .select('id, description, amount, type, created_at')
              .is('outlet_id', null)
              .like('description', '%[OFFICE_VCR]%')
              .order('expense_date', { ascending: false }),
          )
            .map(itemDanaKantor)
            .filter((i): i is ItemApproval => i !== null),
        ),
        // useReturVendorMenunggu (status diajukan, batas 500 seperti layar)
        sumber('retur_vendor', async () =>
          wajib<any[]>(
            'retur_vendor',
            await svc
              .from('retur_vendor')
              .select('id, diajukan_at, retur_vendor_item(subtotal)')
              .in('status', ['diajukan'])
              .order('diajukan_at', { ascending: true })
              .limit(500),
          ).map(itemReturVendor),
        ),
      ])
      return {
        items: hasil.flatMap((h) => h.items),
        galat: hasil.filter((h) => h.galat).map((h) => h.jenis),
      }
    },
  }
}
