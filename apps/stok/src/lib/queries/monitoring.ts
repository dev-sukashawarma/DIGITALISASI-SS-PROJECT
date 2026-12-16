// Use @suka/auth browser client yang properly configure session untuk browser
import { createSupabaseBrowserClient } from '@suka/auth';
import { TEST_OUTLET_ID } from '@/lib/outletFilters';
import { pemakaianPosPeriode } from '@/lib/stok/mutasiOrder';
import { ambilWaktuTutupOpname, pilihOpnameSebelumValid } from '@/lib/stok/waktuTutupOpname';
import { isOutletPapan, saringItemPapan, type OutletTypeStatus } from '@/lib/stok/outletPapan';
import { awalHariWIBIso } from '@/lib/stok/waktuWIB';
import { fetchPenentuSkalaLedger } from '@/lib/stok/skalaLedgerBrowser';

type SupabaseBrowserClient = ReturnType<typeof createSupabaseBrowserClient>;

/**
 * Verify the current session is allowed to view `outletId`, using the same
 * accessible_outlet_ids() function the server already uses for monitoring
 * scoping (SECURITY DEFINER, scoped to auth.uid() — admin/owner/spv get all
 * outlets, leader gets their bound outlets, kasir/crew/kiosk get only their
 * own). Throws if not authenticated or the outlet isn't accessible.
 *
 * Used by detail/drill-down fetchers (fetchItemDetail, fetchOutletItemsDetail)
 * which query monitoring_view_spv directly (unrestricted, RLS-bypassing) and
 * therefore need this explicit check before reading data for a single outlet.
 */
async function assertOutletAccessible(supabase: SupabaseBrowserClient, outletId: string): Promise<void> {
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new Error('Not authenticated');

  const { data, error } = await supabase.rpc('accessible_outlet_ids');
  if (error) throw error;

  // PostgREST returns SETOF scalar results as an array of either plain
  // values or single-key objects depending on client/version — handle both.
  const allowed = new Set(
    (data || []).map((row: unknown) =>
      typeof row === 'string' ? row : (row as { accessible_outlet_ids?: string })?.accessible_outlet_ids
    )
  );

  if (!allowed.has(outletId)) {
    throw new Error('Access denied: cannot view this outlet');
  }
}

/**
 * Batch-join satuan_kecil/faktor_tampilan dari bahan_baku ke sekumpulan item
 * monitoring (1 query per outletnya-outlet, bukan per-item -- hindari N+1).
 * Dipakai di semua fetcher monitoring supaya UI bisa pakai formatCompositeSaldo/
 * Delta tanpa perlu query terpisah per komponen.
 */
async function attachSatuanKecil<T extends { bahan_baku_id: string }>(
  supabase: SupabaseBrowserClient,
  items: T[]
): Promise<(T & { satuan_kecil: string | null; satuan_tengah: string | null; faktor_tampilan: number | null; faktor_tengah: number | null; kategori_core: string | null })[]> {
  const ids = [...new Set(items.map((i) => i.bahan_baku_id))];
  if (ids.length === 0) return items as (T & { satuan_kecil: string | null; satuan_tengah: string | null; faktor_tampilan: number | null; faktor_tengah: number | null; kategori_core: string | null })[];

  const { data } = await supabase
    .from('bahan_baku')
    .select('id, satuan_kecil, satuan_tengah, faktor_tampilan, faktor_tengah, kategori_core')
    .in('id', ids);

  const map = new Map((data ?? []).map((b) => [b.id, b]));
  return items.map((item) => ({
    ...item,
    satuan_kecil: map.get(item.bahan_baku_id)?.satuan_kecil ?? null,
    satuan_tengah: map.get(item.bahan_baku_id)?.satuan_tengah ?? null,
    faktor_tampilan: map.get(item.bahan_baku_id)?.faktor_tampilan ?? null,
    faktor_tengah: map.get(item.bahan_baku_id)?.faktor_tengah ?? null,
    kategori_core: map.get(item.bahan_baku_id)?.kategori_core ?? null,
  }));
}

/**
 * Fetch monitoring data for SPV (multi-outlet view)
 * RLS enforced: SPV role can see all outlets
 */
// PostgREST membatasi hasil satu request ke max-rows server (default 1000) --
// monitoring_view_spv sudah 1325+ baris (19 outlet x ~60 bahan) dan terus
// bertambah. Tanpa paginasi, outlet yang urut alfabet setelah baris ke-1000
// (mis. SUKA SHAWARMA EMPANG/PAJAJARAN/dst) diam-diam terpotong dari hasil --
// bukan "data kosong", tapi terpotong PostgREST. Lihat memory
// postgrest-max-rows-1000-cap.
async function fetchAllRows<T>(
  supabase: SupabaseBrowserClient,
  view: string,
  selectStr: string
): Promise<T[]> {
  const PAGE_SIZE = 1000;
  let all: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from(view)
      .select(selectStr)
      .order('outlet_name')
      .order('item_name')
      // Tiebreak unik: tanpa ini urutan antar-halaman tidak deterministik
      // (outlet_name+item_name bisa kembar) dan baris bisa terlewat/terulang
      // di batas halaman. Urutan tampilan utama tidak berubah.
      .order('outlet_id')
      .order('bahan_baku_id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    all = all.concat(rows);
    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return all;
}

/**
 * id/type/status seluruh outlet — dasar penyaring papan (`isOutletPapan`).
 * Outlet tutup, dummy kantor/sistem, marketplace, tes, dan Persiapan tidak
 * boleh ikut stat kritis/Top-3/notifikasi (lihat lib/stok/outletPapan.ts).
 */
async function fetchOutletTypeStatus(supabase: SupabaseBrowserClient): Promise<OutletTypeStatus[]> {
  const { data, error } = await supabase.from('outlets').select('id, type, status');
  if (error) throw error;
  return (data ?? []) as OutletTypeStatus[];
}

export async function fetchSPVMonitoringData() {
  const supabase = createSupabaseBrowserClient();
  const [semua, outletRows] = await Promise.all([
    fetchAllRows<any>(
      supabase,
      'monitoring_view_spv',
      'outlet_id, outlet_name, bahan_baku_id, item_name, satuan, current_qty, threshold, status, is_flagged, kategori, last_opname_date, saldo_is_gram, current_qty_besar'
    ),
    fetchOutletTypeStatus(supabase),
  ]);
  // Hanya outlet operasional — saldo outlet tutup/dummy tak pernah diisi ulang
  // sehingga hampir semuanya "Kritis" palsu.
  const data = saringItemPapan(semua, outletRows);

  // Deduplicate by composite key (outlet_id, bahan_baku_id)
  const seen = new Set<string>();
  const dedupedItems = (data || []).filter((item) => {
    const key = `${item.outlet_id}-${item.bahan_baku_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const enrichedItems = await attachSatuanKecil(supabase, dedupedItems);

  return {
    items: enrichedItems,
    lastFetched: new Date().toISOString(),
  };
}

/**
 * Fetch monitoring data scoped to the caller's accessible outlets
 * (used for leader role — sees only their bound outlets, not all 19).
 * Backed by monitoring_view_scoped, which filters monitoring_view_spv by
 * accessible_outlet_ids() server-side, so the payload itself is already
 * restricted before it leaves Postgres (not just filtered client-side).
 */
export async function fetchLeaderMonitoringData() {
  const supabase = createSupabaseBrowserClient();
  const [semua, outletRows] = await Promise.all([
    fetchAllRows<any>(
      supabase,
      'monitoring_view_scoped',
      'outlet_id, outlet_name, bahan_baku_id, item_name, satuan, current_qty, threshold, status, is_flagged, kategori, last_opname_date, saldo_is_gram, current_qty_besar'
    ),
    fetchOutletTypeStatus(supabase),
  ]);
  // Sama dengan fetchSPVMonitoringData: hanya outlet operasional.
  const data = saringItemPapan(semua, outletRows);

  // Deduplicate by composite key (outlet_id, bahan_baku_id)
  const seen = new Set<string>();
  const dedupedItems = (data || []).filter((item) => {
    const key = `${item.outlet_id}-${item.bahan_baku_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const enrichedItems = await attachSatuanKecil(supabase, dedupedItems);

  return {
    items: enrichedItems,
    lastFetched: new Date().toISOString(),
  };
}

/**
 * Fetch monitoring data for Crew (single-outlet view)
 * RLS enforced: Crew can only see own outlet
 */
export async function fetchCrewMonitoringData(userId?: string) {
  const supabase = createSupabaseBrowserClient();
  const actualUserId = userId || (await supabase.auth.getUser()).data.user?.id;
  if (!actualUserId) throw new Error('Not authenticated');

  // Get user's outlet_id from outlet_staff (tidak pakai embed karena masalah coerce)
  const { data: staffData, error: staffError } = await supabase
    .from('outlet_staff')
    .select('outlet_id')
    .eq('id', actualUserId)
    .single<{ outlet_id: string }>();

  if (staffError) throw staffError;
  if (!staffData?.outlet_id) throw new Error('User not assigned to outlet');

  // Get outlet name terpisah
  const { data: outletData, error: outletError } = await supabase
    .from('outlets')
    .select('name')
    .eq('id', staffData.outlet_id)
    .single<{ name: string }>();

  if (outletError) throw outletError;
  const outletName = outletData?.name || 'Unknown';

  const { data, error } = await supabase
    .from('monitoring_view_crew')
    .select('outlet_id, outlet_name, bahan_baku_id, item_name, satuan, current_qty, threshold, status, is_flagged, kategori, last_opname_date, saldo_is_gram, current_qty_besar')
    .eq('outlet_id', staffData.outlet_id)
    .order('item_name');

  if (error) throw error;

  // Deduplicate by composite key (outlet_id, bahan_baku_id)
  const seen = new Set<string>();
  const dedupedData = (data || []).filter((item) => {
    const key = `${item.outlet_id}-${item.bahan_baku_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const enrichedData = await attachSatuanKecil(supabase, dedupedData);

  // Calculate summary
  // Note: "below_threshold" counts only items strictly below threshold (status === 'below').
  // "warning" items (80-100% of threshold) are tracked separately and not included in this count.
  const summary = {
    below_threshold: dedupedData.filter((item) => item.status === 'below').length,
    flagged: dedupedData.filter((item) => item.is_flagged).length,
    ok: dedupedData.filter((item) => item.status === 'ok').length,
    total: dedupedData.length,
  };

  return {
    outlet_id: staffData.outlet_id,
    outlet_name: outletName,
    items: enrichedData,
    summary,
    lastFetched: new Date().toISOString(),
  };
}

/**
 * Pemakaian POS satu bahan untuk opname yang ditampilkan — jendela & aturan
 * SAMA dengan kolom Pemakaian POS di Jurnal Rekonsiliasi: dari opname
 * finalized sebelumnya s/d opname ini (tanpa opname sebelumnya: 7 hari),
 * dihitung lewat pemakaianPosPeriode. Dulu dijumlah dari 30 baris pemakaian
 * TERAKHIR pada hari kalender opname: terpotong di outlet ramai, menyusut
 * tiap penjualan sesudah opname, dan jendelanya tak sama dengan jurnal.
 */
async function fetchPemakaianPosOpname(
  supabase: SupabaseBrowserClient,
  outletId: string,
  bahanBakuId: string,
  opname: { id: string; created_at: string; updated_at?: string | null; finalized_at?: string | null; status?: string | null }
): Promise<number> {
  // Batas jendela = saat finalisasi, bukan saat draf dibuat (sama dengan jurnal).
  const end = await ambilWaktuTutupOpname(supabase, opname);
  const { data: prevList } = await supabase
    .from('opname')
    .select('id, created_at, updated_at, finalized_at, status')
    .eq('outlet_id', outletId)
    .eq('status', 'finalized')
    .lt('created_at', opname.created_at)
    .order('created_at', { ascending: false })
    .limit(15);
  const prevValid = await pilihOpnameSebelumValid(supabase, prevList ?? [], end);
  const start = prevValid
    ? prevValid.waktuTutup
    : new Date(new Date(opname.created_at).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  type Baris = { tipe: string; qty: number | string | null; ref_order_id: string | null; created_at: string };
  const ambil = async (build: () => any): Promise<Baris[] | null> => {
    const PAGE = 1000;
    const out: Baris[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await build().range(from, from + PAGE - 1);
      if (error) {
        console.error('[fetchItemDetail] pemakaian POS:', error);
        return null;
      }
      out.push(...(data ?? []));
      if (!data || data.length < PAGE) return out;
    }
  };
  const base = () =>
    supabase
      .from('ledger_stok')
      .select('tipe, qty, ref_order_id, created_at')
      .eq('outlet_id', outletId)
      .eq('bahan_baku_id', bahanBakuId)
      .in('tipe', ['pemakaian', 'adjustment']);

  const rows = await ambil(() =>
    base().gte('created_at', start).lte('created_at', end).order('created_at', { ascending: true }).order('id', { ascending: true })
  );
  if (!rows) return 0;
  // Baris order yang sama di luar periode (pembalik terlambat / potongan lebih awal).
  const orderIds = [...new Set(rows.filter((r) => r.ref_order_id).map((r) => r.ref_order_id as string))];
  for (let i = 0; i < orderIds.length; i += 200) {
    const chunk = orderIds.slice(i, i + 200);
    const luar = await ambil(() =>
      base()
        .in('ref_order_id', chunk)
        .or(`created_at.lt."${start}",created_at.gt."${end}"`)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
    );
    if (!luar) return 0;
    rows.push(...luar);
  }
  return pemakaianPosPeriode(rows, start, end);
}

/**
 * Fetch detail for a specific item, scoped to accessible_outlet_ids()
 * (admin/owner/spv: all outlets; leader: their bound outlets; kasir/crew/
 * kiosk: their own outlet only). Previously checked a hardcoded role list
 * that didn't match the app's actual role values and silently blocked
 * legitimate access — replaced with assertOutletAccessible().
 */
export async function fetchItemDetail(outletId: string, bahan_baku_id: string) {
  const supabase = createSupabaseBrowserClient();
  await assertOutletAccessible(supabase, outletId);

  const { data: itemData, error: itemError } = await supabase
    .from('monitoring_view_spv')
    .select('outlet_id, outlet_name, bahan_baku_id, item_name, satuan, current_qty, threshold, status, is_flagged, kategori, last_opname_date, last_updated, saldo_is_gram, current_qty_besar')
    .eq('outlet_id', outletId)
    .eq('bahan_baku_id', bahan_baku_id)
    .single();

  if (itemError) throw itemError;

  // The 3 queries below only depend on bahan_baku_id/outletId (already known
  // at this point) — run them in parallel instead of one-by-one to avoid
  // unnecessary sequential network round-trips.
  const [
    // monitoring_view_spv doesn't carry satuan_kecil/faktor_tampilan (view is
    // intentionally left untouched to avoid drift risk). Fetch them separately
    // from bahan_baku so the modal can render composite unit format.
    { data: bahanExtra },
    // Fetch recent ledger entries. Alias tipe→type and catatan→notes so the
    // returned shape matches what MonitoringDetailModal renders (it reads
    // ledger.type / ledger.notes — the raw column names would be undefined and
    // crash on .replace()).
    { data: ledgerData, error: ledgerError },
    // Fetch opname discrepancy if exists. opname_item has no created_at column,
    // so recency is taken from the parent opname row (ordering directly by
    // created_at returns HTTP 400).
    { data: opnameRow },
    skalaLedger,
  ] = await Promise.all([
    supabase
      .from('bahan_baku')
      .select('satuan_kecil, satuan_tengah, faktor_tampilan, faktor_tengah')
      .eq('id', bahan_baku_id)
      .maybeSingle(),
    supabase
      .from('ledger_stok')
      .select('type:tipe, qty, notes:catatan, created_at')
      .eq('outlet_id', outletId)
      .eq('bahan_baku_id', bahan_baku_id)
      .order('created_at', { ascending: false })
      .limit(5),
    // Query dari tabel opname (bukan opname_item): order dengan
    // referencedTable hanya mengurutkan isi embed, BUKAN baris induk, sehingga
    // limit(1) dulu mengambil opname sembarang (mis. sebulan lalu).
    supabase
      .from('opname')
      .select('id, created_at, updated_at, status, opname_item!inner(qty_system, qty_fisik, catatan, flagged)')
      .eq('outlet_id', outletId)
      // Hanya opname yang sudah difinalisasi: draft/ditolak belum (atau tak
      // pernah) mengubah stok, jadi selisihnya bukan selisih sungguhan.
      .eq('status', 'finalized')
      .eq('opname_item.bahan_baku_id', bahan_baku_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    fetchPenentuSkalaLedger(supabase, [outletId], [bahan_baku_id]),
  ]);

  if (ledgerError) throw ledgerError;

  const ledgerWithScale = (ledgerData || []).map((row) => ({
    ...row,
    saldo_is_gram: !skalaLedger.barisSkalaBesar(outletId, bahan_baku_id, row.created_at),
  }));

  const opnameItem = (opnameRow?.opname_item as any[] | undefined)?.[0];
  const opnameData = opnameItem
    ? { ...opnameItem, opname: { created_at: opnameRow!.created_at } }
    : null;

  const isGudang = (itemData?.outlet_name || '').toUpperCase().includes('GUDANG');
  const showDiscrepancy = !isGudang && !!opnameData?.flagged;

  const pemakaianPos = showDiscrepancy && opnameRow?.created_at
    ? await fetchPemakaianPosOpname(supabase, outletId, bahan_baku_id, opnameRow)
    : 0;

  // Khusus outlet Gudang, hasil opname fisik berfungsi sebagai patokan awal (baseline) stok riil,
  // sehingga tidak dimunculkan sebagai flagged discrepancy di modal monitoring.
  const discrepancyDetails = showDiscrepancy && opnameData
    ? {
        // Type detection logic: qty_mismatch if qty_fisik < qty_system, otherwise damaged.
        // Note: 'lost' type requires additional context not available from opname_item data.
        type: opnameData.qty_fisik < opnameData.qty_system ? 'qty_mismatch' : 'damaged',
        qty_system: opnameData.qty_system,
        qty_fisik: opnameData.qty_fisik,
        catatan: opnameData.catatan || '',
        pemakaian_bom: pemakaianPos > 0 ? pemakaianPos : undefined,
      }
    : undefined;

  return {
    ...itemData,
    satuan_kecil: bahanExtra?.satuan_kecil ?? null,
    satuan_tengah: bahanExtra?.satuan_tengah ?? null,
    faktor_tampilan: bahanExtra?.faktor_tampilan ?? null,
    faktor_tengah: bahanExtra?.faktor_tengah ?? null,
    recent_ledger: ledgerWithScale,
    discrepancy_details: discrepancyDetails,
  };
}

/**
 * Fetch opname status per outlet (for Compliance tab), scoped to the
 * caller's accessible outlets via opname_compliance_view (filters by
 * accessible_outlet_ids() server-side — admin/owner/spv still get all 19
 * outlets since accessible_outlet_ids() returns everything for them; leader
 * gets only their bound outlets instead of every outlet's compliance data).
 */
export async function fetchOpnameStatus() {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('opname_compliance_view')
    .select('outlet_id, outlet_name, last_opname_date')
    .order('outlet_name');

  if (error) throw error;

  return (
    data?.map((outlet) => {
      const lastOpname = outlet.last_opname_date;
      const lastOpnameDate = lastOpname ? new Date(lastOpname) : null;
      const daysSince = lastOpnameDate
        ? Math.floor((Date.now() - lastOpnameDate.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      return {
        outlet_id: outlet.outlet_id,
        outlet_name: outlet.outlet_name,
        last_opname_date: lastOpname,
        days_since: daysSince,
        // Outlet yang belum pernah opname juga tidak patuh; jangan biarkan
        // last_opname_date NULL lolos dari status overdue.
        is_overdue: daysSince === null || daysSince > 7,
      };
    }) || []
  );
}

export type LedgerFeedTipe =
  | 'terima_kiriman' | 'pemakaian' | 'waste' | 'adjustment'
  | 'opname_selisih' | 'transfer_keluar' | 'transfer_masuk' | 'rejected_kiriman';

export interface LedgerFeedEntry {
  id: string;
  outlet_id: string;
  outlet_name: string;
  bahan_baku_id: string;
  item_name: string;
  satuan: string | null;
  satuan_kecil: string | null;
  faktor_tampilan: number | null;
  saldo_is_gram: boolean;
  tipe: LedgerFeedTipe;
  qty: number;
  catatan: string | null;
  saldo_sesudah: number;
  created_at: string;
}

/**
 * Skala per baris untuk feed ledger lintas outlet memakai `transisi_skala_ledger`,
 * bukan `stok_balance.saldo_is_gram` saat ini, agar kiriman sebelum opname pertama
 * tidak ikut terbaca satuan kecil setelah outlet melakukan opname.
 */
async function attachSkalaBarisLedger<T extends { outlet_id: string; bahan_baku_id: string; created_at: string }>(
  supabase: SupabaseBrowserClient,
  items: T[]
): Promise<(T & { saldo_is_gram: boolean })[]> {
  if (items.length === 0) return items as (T & { saldo_is_gram: boolean })[];
  const outletIds = [...new Set(items.map((i) => i.outlet_id))];
  const bahanIds = [...new Set(items.map((i) => i.bahan_baku_id))];
  const skala = await fetchPenentuSkalaLedger(supabase, outletIds, bahanIds);
  return items.map((item) => ({
    ...item,
    saldo_is_gram: !skala.barisSkalaBesar(item.outlet_id, item.bahan_baku_id, item.created_at),
  }));
}

/**
 * Fetch recent stock-movement activity across all outlets (SPV live feed).
 * Backed by ledger_feed_spv (definer view) so SPV sees all outlets despite
 * the per-outlet RLS on ledger_stok.
 */
export async function fetchRecentLedger(limit = 50): Promise<LedgerFeedEntry[]> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('ledger_feed_spv')
    .select('id, outlet_id, outlet_name, bahan_baku_id, item_name, satuan, tipe, qty, catatan, saldo_sesudah, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  const withSatuan = await attachSatuanKecil(supabase, (data || []) as LedgerFeedEntry[]);
  return await attachSkalaBarisLedger(supabase, withSatuan) as LedgerFeedEntry[];
}

export interface WasteTodaySummary {
  count: number;
  entries: LedgerFeedEntry[];
}

/**
 * Kejadian waste hari ini (sejak 00:00 WIB) lintas outlet operasional — dipakai
 * label "N waste hari ini" di dashboard.
 *
 * Hanya tipe 'waste'. Dulu ikut menghitung `rejected_kiriman` dan setiap
 * `opname_selisih` negatif: tiap opname menghasilkan puluhan baris selisih,
 * sehingga angkanya 10–25× terlalu besar (Cirendeu: 1 waste nyata tampil 24).
 * Hari dimulai 00:00 WIB, bukan tengah malam zona waktu browser.
 */
export async function fetchWasteToday(): Promise<WasteTodaySummary> {
  const supabase = createSupabaseBrowserClient();
  const startIso = awalHariWIBIso();
  const PAGE = 1000;
  const semua: LedgerFeedEntry[] = [];
  const [, outletRows] = await Promise.all([
    (async () => {
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('ledger_feed_spv')
          .select('id, outlet_id, outlet_name, bahan_baku_id, item_name, satuan, tipe, qty, catatan, saldo_sesudah, created_at')
          .eq('tipe', 'waste')
          .gte('created_at', startIso)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        semua.push(...((data ?? []) as LedgerFeedEntry[]));
        if (!data || data.length < PAGE) return;
      }
    })(),
    fetchOutletTypeStatus(supabase),
  ]);

  const entries = saringItemPapan(semua, outletRows);
  return { count: entries.length, entries };
}

export interface OutletDetailItem {
  bahan_baku_id: string;
  item_name: string;
  current_qty: number;
  /** current_qty dalam satuan BESAR (sama dengan skala threshold). */
  current_qty_besar: number;
  threshold: number;
  satuan: string | null;
  /** True bila `current_qty` tersimpan dalam satuan kecil (gram dsb.) — lihat saldo_is_gram(). */
  saldo_is_gram: boolean;
  satuan_kecil: string | null;
  satuan_tengah: string | null;
  faktor_tampilan: number | null;
  faktor_tengah: number | null;
  status: 'below' | 'warning' | 'ok';
  recent_ledger: Array<{
    tipe: string;
    qty: number;
    catatan: string | null;
    created_at: string;
  }>;
}

type BarisRiwayat = OutletDetailItem['recent_ledger'][number];

/**
 * N mutasi terbaru per bahan untuk satu outlet, tanpa terpotong max-rows.
 * Langkah 1: satu halaman (1.000 baris) terbaru outlet itu. Langkah 2: untuk
 * bahan yang belum genap N baris, kueri per bahan dengan limit N (paralel,
 * dibatasi beberapa sekaligus).
 */
async function fetchRiwayatPerItem(
  supabase: SupabaseBrowserClient,
  outletId: string,
  bahanIds: string[],
  n: number
): Promise<Map<string, BarisRiwayat[]>> {
  const map = new Map<string, BarisRiwayat[]>();
  if (bahanIds.length === 0) return map;
  const dicari = new Set(bahanIds);

  const { data: terbaru, error } = await supabase
    .from('ledger_feed_spv')
    .select('bahan_baku_id, tipe, qty, catatan, created_at')
    .eq('outlet_id', outletId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(0, 999);
  if (error) throw error;
  const halamanPenuh = (terbaru?.length ?? 0) >= 1000;
  for (const r of terbaru ?? []) {
    if (!dicari.has(r.bahan_baku_id)) continue;
    const list = map.get(r.bahan_baku_id) ?? [];
    if (list.length < n) {
      list.push({ tipe: r.tipe, qty: r.qty, catatan: r.catatan, created_at: r.created_at });
      map.set(r.bahan_baku_id, list);
    }
  }
  // Halaman belum penuh = seluruh riwayat outlet sudah terbaca; tak perlu kueri lagi.
  if (!halamanPenuh) return map;

  const kurang = bahanIds.filter((id) => (map.get(id)?.length ?? 0) < n);
  const SEKALIGUS = 8;
  for (let i = 0; i < kurang.length; i += SEKALIGUS) {
    const potong = kurang.slice(i, i + SEKALIGUS);
    const hasil = await Promise.all(
      potong.map((id) =>
        supabase
          .from('ledger_feed_spv')
          .select('tipe, qty, catatan, created_at')
          .eq('outlet_id', outletId)
          .eq('bahan_baku_id', id)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(n)
      )
    );
    hasil.forEach(({ data, error: err }, idx) => {
      if (err) throw err;
      map.set(potong[idx], (data ?? []) as BarisRiwayat[]);
    });
  }
  return map;
}

/**
 * Fetch ALL items (inventory lengkap) untuk satu outlet + ledger history.
 * Client-side via definer views (monitoring_view_spv + ledger_feed_spv) yang
 * bypass RLS — sama seperti papan utama. JANGAN query stok_balance/ledger_stok
 * langsung karena RLS membatasi ke outlet milik user (SPV lihat outlet lain → kosong).
 * Karena monitoring_view_spv/ledger_feed_spv bypass RLS, akses ke outletId
 * di-cek manual lewat assertOutletAccessible() (accessible_outlet_ids())
 * sebelum query — tanpa ini siapa pun yang login bisa baca outlet manapun.
 */
export async function fetchOutletItemsDetail(outletId: string): Promise<OutletDetailItem[]> {
  const supabase = createSupabaseBrowserClient();
  await assertOutletAccessible(supabase, outletId);

  const { data: items, error } = await supabase
    .from('monitoring_view_spv')
    .select('bahan_baku_id, item_name, current_qty, current_qty_besar, threshold, satuan, status, saldo_is_gram')
    .eq('outlet_id', outletId)
    .order('item_name');

  if (error) throw error;

  // Deduplicate by bahan_baku_id
  const seen = new Set<string>();
  const dedupedItems = (items || []).filter((it) => {
    if (seen.has(it.bahan_baku_id)) return false;
    seen.add(it.bahan_baku_id);
    return true;
  });

  // Sort: below → warning → ok, then by name
  const statusOrder: Record<string, number> = { below: 0, warning: 1, ok: 2 };
  dedupedItems.sort((a, b) => {
    if (statusOrder[a.status] !== statusOrder[b.status]) {
      return statusOrder[a.status] - statusOrder[b.status];
    }
    return (a.item_name || '').localeCompare(b.item_name || '');
  });

  // Riwayat 5 mutasi terakhir per item. Dulu satu kueri ledger_feed_spv untuk
  // seluruh outlet tanpa paginasi -> terpotong max-rows 1.000 PostgREST; di
  // outlet ramai baris `pemakaian` beberapa jam saja sudah 1.000+, sehingga
  // ±16/53 item tampil "Belum ada transaksi" (Empang). Kini: satu halaman
  // terbaru (menutup item yang sering bergerak), lalu kueri kecil per item
  // (limit 5, indeks outlet+bahan+created_at) hanya untuk item yang belum
  // genap 5 baris.
  const bahanBakuIds = dedupedItems.map(it => it.bahan_baku_id);
  const ledgerMap = await fetchRiwayatPerItem(supabase, outletId, bahanBakuIds, 5);

  const withSatuan = await attachSatuanKecil(supabase, dedupedItems);

  const enriched = withSatuan.map((it): OutletDetailItem => ({
    bahan_baku_id: it.bahan_baku_id,
    item_name: it.item_name,
    current_qty: it.current_qty,
    current_qty_besar: it.current_qty_besar,
    threshold: it.threshold,
    satuan: it.satuan,
    saldo_is_gram: !!it.saldo_is_gram,
    satuan_kecil: it.satuan_kecil,
    satuan_tengah: it.satuan_tengah,
    faktor_tampilan: it.faktor_tampilan,
    faktor_tengah: it.faktor_tengah,
    status: it.status,
    recent_ledger: ledgerMap.get(it.bahan_baku_id) || [],
  }));

  return enriched;
}

/**
 * Fetch master list of all outlets.
 *
 * Outlet uji developer dikecualikan (lihat `@/lib/outletFilters`) — daftar ini
 * memberi makan papan monitoring-live, halaman Threshold, dan OpnameForm, yang
 * semuanya menghitung/menampilkan angka lintas outlet.
 *
 * Developer tetap bisa membuka outlet tes lewat OutletSwitcher
 * (`useOutletScope`, sengaja TIDAK disaring — itu pintu masuk kerja pengujian)
 * atau langsung lewat URL `/stok/monitoring-live/<id>`.
 */
/**
 * Pilihan:
 * - bawaan (papan monitoring): HANYA outlet operasional (`isOutletPapan`:
 *   internal/mitra/gudang aktif + Gudang Pusat). Outlet tutup, Persiapan,
 *   dummy kantor/sistem, dan marketplace tidak tampil — saldo mereka tak
 *   pernah diisi ulang sehingga muncul sebagai "Kritis" palsu.
 * - `termasukPersiapan`: perilaku lama untuk pemilih opname/threshold (semua
 *   outlet kecuali tes, termasuk Persiapan — opname pertama outlet baru
 *   dikerjakan sebelum Go-Live).
 * - `semua`: semua outlet kecuali tes & Persiapan, tanpa saring type/status —
 *   untuk mencari NAMA outlet yang dibuka lewat URL (halaman detail).
 */
export async function fetchOutletsList(opsi: { termasukPersiapan?: boolean; semua?: boolean } = {}) {
  const supabase = createSupabaseBrowserClient();
  let q = supabase
    .from('outlets')
    .select('id, nama:name, slug, address, type, status')
    .neq('id', TEST_OUTLET_ID);
  if (opsi.termasukPersiapan !== true) q = q.neq('status', 'pending');
  const { data, error } = await q.order('name');

  if (error) throw error;
  const rows = data || [];
  if (opsi.termasukPersiapan === true || opsi.semua === true) return rows;
  return rows.filter((o) => isOutletPapan(o));
}

