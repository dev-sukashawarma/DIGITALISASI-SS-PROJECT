import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useInboundOutbound } from './useInboundOutbound';

const mockSelect = vi.fn();
const mockEq = vi.fn();
const mockGte = vi.fn();
const mockLte = vi.fn();
const mockOrder = vi.fn();
const mockRange = vi.fn();

const mockQueryBuilder: any = {
  select: mockSelect,
  eq: mockEq,
  gte: mockGte,
  lte: mockLte,
  order: mockOrder,
  range: mockRange,
};

let activeRpc: ((fn: string, params: any) => Promise<any>) | undefined;

vi.mock('@/lib/supabase', () => ({
  createClient: () => ({
    from: vi.fn(() => mockQueryBuilder),
    ...(activeRpc ? { rpc: activeRpc } : {}),
  }),
}));

describe('useInboundOutbound hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    activeRpc = undefined;
    mockSelect.mockReturnValue(mockQueryBuilder);
    mockEq.mockReturnValue(mockQueryBuilder);
    mockGte.mockReturnValue(mockQueryBuilder);
    mockLte.mockReturnValue(mockQueryBuilder);
    mockOrder.mockReturnValue(mockQueryBuilder);
    mockRange.mockResolvedValue({
      data: [
        {
          id: 'test-1',
          outlet_id: 'outlet-1',
          bahan_baku_id: 'bahan-1',
          tipe: 'IN',
          sumber: 'vendor_po',
          kategori: 'Pembelian Vendor',
          qty: 10,
          harga_satuan: 50000,
          saldo_sesudah: 100,
          catatan: null,
          created_by: 'staff-1',
          created_at: '2026-10-24T10:00:00Z',
          pencatat_nama: 'Budi',
          bahan_nama: 'AYAM',
          bahan_satuan: 'kg',
          satuan_tengah: null,
          faktor_tengah: null,
          satuan_kecil: 'gram',
          faktor_tampilan: 1000,
          satuan_distribusi: 'kg',
          ref_shipment_id: null,
          tujuan_outlet_nama: null,
          nomor_sj: null,
          nomor_po: 'PO-001',
          supplier_nama: 'Vendor Ayam',
        },
      ],
      error: null,
    });
  });

  it('filters by specific outlet when outletId is provided', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('outlet-uuid-1', 0, undefined, undefined, undefined, 'ALL')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockEq).toHaveBeenCalledWith('outlet_id', 'outlet-uuid-1');
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].bahan_baku?.nama).toBe('AYAM');
  });

  it('does NOT filter by outlet_id when outletId is ALL (Semua Outlet)', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'ALL')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // mockEq should NOT have been called with 'outlet_id'
    const outletCalls = mockEq.mock.calls.filter((call) => call[0] === 'outlet_id');
    expect(outletCalls).toHaveLength(0);
    expect(result.current.data).toHaveLength(1);
  });

  it('filters by bahan_baku_id when a specific bahanId is selected', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'bahan-uuid-ayam')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockEq).toHaveBeenCalledWith('bahan_baku_id', 'bahan-uuid-ayam');
  });

  it('does NOT filter by bahan_baku_id when bahanId is ALL', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'ALL')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const bahanCalls = mockEq.mock.calls.filter((call) => call[0] === 'bahan_baku_id');
    expect(bahanCalls).toHaveLength(0);
  });

  it('filters by tipe when filterTipe is IN or OUT', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'ALL', 'IN')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockEq).toHaveBeenCalledWith('tipe', 'IN');
  });

  it('does NOT filter by tipe when filterTipe is ALL', async () => {
    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'ALL', 'ALL')
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const tipeCalls = mockEq.mock.calls.filter((call) => call[0] === 'tipe');
    expect(tipeCalls).toHaveLength(0);
  });

  it('kartu ringkasan menarik SELURUH halaman periode (paralel, ikut filter tipe), bukan 100 baris halaman aktif', async () => {
    const contoh = (id: string, tipe: 'IN' | 'OUT') => ({
      id, outlet_id: 'o', bahan_baku_id: 'b', tipe, sumber: 'vendor_po', kategori: 'Pembelian Vendor',
      qty: 1, harga_satuan: 1000, saldo_sesudah: 1, catatan: null, created_by: null,
      created_at: '2026-10-24T10:00:00Z', pencatat_nama: null, bahan_nama: 'AYAM', bahan_satuan: 'kg',
      satuan_tengah: null, faktor_tengah: null, satuan_kecil: 'gram', faktor_tampilan: 1000,
      satuan_distribusi: 'kg', ref_shipment_id: null, tujuan_outlet_nama: null, nomor_sj: null,
      nomor_po: null, supplier_nama: null,
    });
    mockRange.mockImplementation((from: number) =>
      Promise.resolve({
        data: [contoh(`r-${from}`, 'IN')],
        count: from === 0 ? 2500 : null,
        error: null,
      })
    );

    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, undefined, undefined, 'ALL', 'IN')
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    const rentang = mockRange.mock.calls.map((c) => [c[0], c[1]]);
    expect(rentang).toContainEqual([0, 999]);
    expect(rentang).toContainEqual([1000, 1999]);
    expect(rentang).toContainEqual([2000, 2999]);
    // filter tipe juga dipakai untuk query ringkasan (1 halaman daftar + 3 halaman ringkasan)
    expect(mockEq.mock.calls.filter((c) => c[0] === 'tipe' && c[1] === 'IN').length).toBe(4);
    // baris dari ketiga halaman ringkasan terkumpul (r-0 dari halaman daftar & ringkasan dedup by id)
    expect(result.current.summaryData?.map((r) => r.id).sort()).toEqual(['r-0', 'r-1000', 'r-2000']);
  });

  it('memakai 1 panggilan RPC inbound_outbound_ringkasan bila tersedia saat totalCount > pageSize (tanpa burst range)', async () => {
    const rpcSpy = vi.fn().mockResolvedValue({
      data: [
        {
          tipe: 'IN',
          bahan_baku_id: 'bahan-kulit-16',
          trx_count: 1,
          total_qty: 5000,
          harga_satuan: 300000,
          bahan_nama: 'KULIT 16',
          bahan_satuan: 'Dus',
          satuan_tengah: 'Pack',
          faktor_tengah: 25,
          satuan_kecil: 'Lembar',
          faktor_tampilan: 500,
          satuan_distribusi: 'Pack',
        },
        {
          tipe: 'OUT',
          bahan_baku_id: 'bahan-kulit-16',
          trx_count: 3,
          total_qty: 600,
          harga_satuan: 300000,
          bahan_nama: 'KULIT 16',
          bahan_satuan: 'Dus',
          satuan_tengah: 'Pack',
          faktor_tengah: 25,
          satuan_kecil: 'Lembar',
          faktor_tampilan: 500,
          satuan_distribusi: 'Pack',
        },
      ],
      error: null,
    });
    activeRpc = rpcSpy;

    mockRange.mockResolvedValueOnce({
      data: [],
      count: 20707,
      error: null,
    });

    const { result } = renderHook(() =>
      useInboundOutbound('ALL', 0, undefined, '2026-12-01', '2026-12-16', 'ALL', 'ALL')
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Hanya 1x .range() untuk halaman aktif, tidak ada burst 21 halaman
    expect(mockRange).toHaveBeenCalledTimes(1);
    expect(rpcSpy).toHaveBeenCalledWith('inbound_outbound_ringkasan', {
      p_outlet_id: null,
      p_tipe: null,
      p_bahan_baku_id: null,
      p_start_at: '2026-12-01T00:00:00',
      p_end_at: '2026-12-16T23:59:59',
      p_search: null,
    });
    expect(result.current.summaryData).toHaveLength(2);
    expect(result.current.summaryData?.[0]).toMatchObject({
      tipe: 'IN',
      qty: 5000,
      trxCount: 1,
    });
    expect(result.current.summaryData?.[1]).toMatchObject({
      tipe: 'OUT',
      qty: 600,
      trxCount: 3,
    });
  });
});
