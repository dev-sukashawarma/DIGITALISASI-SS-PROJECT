import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase';
import { InboundOutbound } from '@/types/stok';
import { rentangHalaman } from '@/lib/stok/halamanRentang';

/**
 * Baris mentah dari view `inbound_outbound_feed` (flat, tanpa embed PostgREST).
 * View-nya diturunkan langsung dari `ledger_stok`, jadi selalu ikut pergerakan
 * stok terbaru -- beda dengan tabel `inbound_outbound` lama yang cuma pernah
 * diisi sekali lewat script backfill dan beku sejak 21 Agustus 2026.
 */
interface FeedRow {
  id: string;
  outlet_id: string;
  bahan_baku_id: string;
  tipe: 'IN' | 'OUT';
  sumber: 'kirim_outlet' | 'terima_gudang' | 'mutasi_keluar' | 'mutasi_masuk';
  kategori: string;
  qty: number;
  harga_satuan: number | null;
  saldo_sesudah: number | null;
  catatan: string | null;
  created_by: string | null;
  created_at: string;
  pencatat_nama: string | null;
  bahan_nama: string;
  bahan_satuan: string;
  satuan_tengah: string | null;
  faktor_tengah: number | null;
  satuan_kecil: string | null;
  faktor_tampilan: number | null;
  satuan_distribusi: string | null;
  ref_shipment_id: string | null;
  tujuan_outlet_nama: string | null;
  nomor_sj: string | null;
  nomor_po: string | null;
  supplier_nama: string | null;
}

interface RingkasanRow {
  tipe: 'IN' | 'OUT';
  bahan_baku_id: string;
  trx_count: number;
  total_qty: number;
  harga_satuan: number | null;
  bahan_nama: string;
  bahan_satuan: string;
  satuan_tengah: string | null;
  faktor_tengah: number | null;
  satuan_kecil: string | null;
  faktor_tampilan: number | null;
  satuan_distribusi: string | null;
}

const MAX_PARALLEL_HALAMAN = 3;

const FEED_COLUMNS = `
  id, outlet_id, bahan_baku_id, tipe, sumber, kategori, qty, harga_satuan, saldo_sesudah,
  catatan, created_by, created_at, pencatat_nama,
  bahan_nama, bahan_satuan, satuan_tengah, faktor_tengah, satuan_kecil,
  faktor_tampilan, satuan_distribusi,
  ref_shipment_id, tujuan_outlet_nama, nomor_sj, nomor_po, supplier_nama
`;

/** Bentuk ulang baris flat jadi struktur bersarang yang dipakai komponen list. */
function toInboundOutbound(row: FeedRow): InboundOutbound {
  return {
    id: row.id,
    outlet_id: row.outlet_id,
    bahan_baku_id: row.bahan_baku_id,
    tipe: row.tipe,
    sumber: row.sumber,
    kategori: row.kategori,
    qty: row.qty,
    harga_satuan: row.harga_satuan,
    saldo_sesudah: row.saldo_sesudah,
    catatan: row.catatan,
    created_by: row.created_by,
    created_at: row.created_at,
    ref_shipment_id: row.ref_shipment_id,
    tujuan_outlet_nama: row.tujuan_outlet_nama,
    nomor_sj: row.nomor_sj,
    nomor_po: row.nomor_po,
    supplier_nama: row.supplier_nama,
    bahan_baku: {
      nama: row.bahan_nama,
      satuan: row.bahan_satuan,
      satuan_tengah: row.satuan_tengah,
      faktor_tengah: row.faktor_tengah,
      satuan_kecil: row.satuan_kecil,
      faktor_tampilan: row.faktor_tampilan,
      satuan_distribusi: row.satuan_distribusi,
    },
    outlet_staff: row.pencatat_nama ? { name: row.pencatat_nama } : null,
  };
}

/** Ubah baris agregat RPC menjadi bentuk InboundOutbound sintetis untuk summary. */
function ringkasanToInboundOutbound(row: RingkasanRow): InboundOutbound {
  return {
    id: `${row.tipe}-${row.bahan_baku_id}`,
    outlet_id: 'ALL',
    bahan_baku_id: row.bahan_baku_id,
    tipe: row.tipe,
    sumber: row.tipe === 'OUT' ? 'kirim_outlet' : 'terima_gudang',
    kategori: row.tipe === 'OUT' ? 'Kirim ke Outlet' : 'Terima dari Gudang',
    qty: Number(row.total_qty ?? 0),
    harga_satuan: row.harga_satuan,
    saldo_sesudah: null,
    catatan: null,
    created_by: null,
    created_at: '',
    trxCount: Number(row.trx_count ?? 1),
    bahan_baku: {
      nama: row.bahan_nama,
      satuan: row.bahan_satuan,
      satuan_tengah: row.satuan_tengah,
      faktor_tengah: row.faktor_tengah,
      satuan_kecil: row.satuan_kecil,
      faktor_tampilan: row.faktor_tampilan,
      satuan_distribusi: row.satuan_distribusi,
    },
    outlet_staff: null,
  };
}

export function useInboundOutbound(
  outletId?: string,
  page: number = 0,
  searchQuery?: string,
  startDate?: string,
  endDate?: string,
  bahanId?: string,
  filterTipe?: 'ALL' | 'IN' | 'OUT'
) {
  const [data, setData] = useState<InboundOutbound[] | null>(null);
  const [summaryData, setSummaryData] = useState<InboundOutbound[] | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pageSize = 100;

  const refresh = async () => {
    if (!outletId) return;

    setLoading(true);
    setError(null);
    const supabase = createClient();
    try {
      // Semua filter server dipakai bersama oleh daftar (1 halaman) dan kartu ringkasan
      // (seluruh periode), supaya keduanya selalu menghitung himpunan baris yang sama.
      const terapkanFilter = (q: any) => {
        if (outletId !== 'ALL') q = q.eq('outlet_id', outletId);
        if (filterTipe && filterTipe !== 'ALL') q = q.eq('tipe', filterTipe);
        if (bahanId && bahanId !== 'ALL') q = q.eq('bahan_baku_id', bahanId);
        if (startDate) q = q.gte('created_at', `${startDate}T00:00:00`);
        if (endDate) q = q.lte('created_at', `${endDate}T23:59:59`);
        // Urutan unik (created_at + id) agar batas halaman stabil: tanpa tiebreak,
        // baris ber-created_at sama bisa dobel/terlewat antar halaman.
        return q.order('created_at', { ascending: false }).order('id', { ascending: false });
      };

      const cocokCari = (item: InboundOutbound) => {
        if (!searchQuery || !searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();
        return Boolean(
          item.bahan_baku?.nama.toLowerCase().includes(q) ||
            item.kategori.toLowerCase().includes(q) ||
            item.catatan?.toLowerCase().includes(q) ||
            item.tujuan_outlet_nama?.toLowerCase().includes(q) ||
            item.nomor_sj?.toLowerCase().includes(q) ||
            item.nomor_po?.toLowerCase().includes(q) ||
            item.supplier_nama?.toLowerCase().includes(q)
        );
      };

      const query = terapkanFilter(
        supabase.from('inbound_outbound_feed').select(FEED_COLUMNS, { count: 'exact' })
      ).range(page * pageSize, (page + 1) * pageSize - 1);

      const { data: result, count, error: fetchErr } = await query;

      if (fetchErr) throw fetchErr;

      const exactCount = count ?? 0;
      setTotalCount(exactCount);

      const rows = ((result as unknown as FeedRow[]) || []).map(toInboundOutbound).filter(cocokCari);

      setData(rows);

      // Kartu ringkasan menjumlah SELURUH periode sesuai filter (termasuk filter IN/OUT),
      // bukan hanya 100 baris halaman aktif. Utamakan 1 panggilan RPC agregasi di DB
      // agar tidak memicu burst puluhan request paralel yang menyebabkan 503/timeout.
      if (exactCount > pageSize) {
        let terisiDariRpc = false;
        if (typeof (supabase as any).rpc === 'function') {
          const { data: ringkasan, error: rpcErr } = await (supabase as any).rpc('inbound_outbound_ringkasan', {
            p_outlet_id: outletId !== 'ALL' ? outletId : null,
            p_tipe: filterTipe && filterTipe !== 'ALL' ? filterTipe : null,
            p_bahan_baku_id: bahanId && bahanId !== 'ALL' ? bahanId : null,
            p_start_at: startDate ? `${startDate}T00:00:00` : null,
            p_end_at: endDate ? `${endDate}T23:59:59` : null,
            p_search: searchQuery?.trim() ? searchQuery.trim() : null,
          });
          if (!rpcErr && Array.isArray(ringkasan)) {
            setSummaryData((ringkasan as RingkasanRow[]).map(ringkasanToInboundOutbound));
            terisiDariRpc = true;
          } else if (rpcErr && rpcErr.code !== 'PGRST202') {
            throw rpcErr;
          }
        }

        if (!terisiDariRpc) {
          const rentang = rentangHalaman(exactCount, 1000);
          const semua: FeedRow[] = [];
          // Batasi konkurensi agar tidak memenuhi pool koneksi PostgREST.
          for (let i = 0; i < rentang.length; i += MAX_PARALLEL_HALAMAN) {
            const batch = rentang.slice(i, i + MAX_PARALLEL_HALAMAN);
            const halaman = await Promise.all(
              batch.map(([from, to]) =>
                terapkanFilter(supabase.from('inbound_outbound_feed').select(FEED_COLUMNS)).range(from, to)
              )
            );
            for (const h of halaman as { data: unknown; error: any }[]) {
              if (h.error) throw h.error;
              semua.push(...((h.data as FeedRow[]) || []));
            }
          }
          // Halaman paralel bisa tumpang-tindih bila ada baris baru di tengah penarikan.
          const unik = new Map(semua.map((r) => [r.id, r]));
          setSummaryData([...unik.values()].map(toInboundOutbound).filter(cocokCari));
        }
      } else {
        setSummaryData(rows);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data mutasi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (outletId) {
      refresh();
    }
  }, [outletId, page, searchQuery, startDate, endDate, bahanId, filterTipe]);

  return { data, summaryData, totalCount, pageSize, loading, error, refresh };
}
