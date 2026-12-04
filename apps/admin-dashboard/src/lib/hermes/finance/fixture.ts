// Konteks finance palsu untuk test (registry/gerbang §6). Tanpa data pribadi.
// Sengaja memuat description & receipt_url di baris pengeluaran: gerbang §6 membuktikan
// keduanya TIDAK sampai ke keluaran alat.
import type { KonteksFinance } from './tipe'

export const financePalsu: KonteksFinance = {
  hariIni: '2026-10-07',
  outlets: async () => [
    { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal' },
    { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra' },
  ],
  purchaseOrders: async () => [
    { nomorPo: 'SPB/PO/X/2026/001', supplier: 'Altindo', tanggalPo: '2026-09-20', status: 'diterima_lengkap', nilaiPesan: 1_000_000, nilaiTerima: 950_000, jatuhTempo: '2026-10-05', statusBayar: 'unpaid' },
    { nomorPo: 'SPB/PO/X/2026/002', supplier: 'Silaris', tanggalPo: '2026-10-01', status: 'dikirim_ke_supplier', nilaiPesan: 500_000, nilaiTerima: 0, jatuhTempo: null, statusBayar: 'unpaid' },
  ],
  pengeluaran: async () => [
    { id: 'e1', outlet_id: 'o1', outlet_name: 'SUKA SHAWARMA EMPANG', category: 'bahan_baku' as any, scope: 'outlet', amount: 120_000, description: 'beli bawang', expense_date: '2026-10-02', period_month: '2026-10-01', source: 'petty_cash', receipt_url: 'https://contoh/nota.jpg' },
    { id: 'e2', outlet_id: null, outlet_name: 'Kantor Pusat', category: 'pengeluaran_global' as any, scope: 'pusat', amount: 900_000, description: 'sewa kantor', expense_date: '2026-10-01', period_month: '2026-10-01', source: 'monthly' },
  ],
  setoran: async () => [
    { outletId: 'o2', nominal: 430_000, tanggalJual: '2026-10-01', occurredAt: '2026-10-07T03:00:00Z', jenis: 'Setoran Bank' },
  ],
  // Bahan Laba Rugi sintetis (satu outlet internal, Agustus 2026 — bukan bulan closing). Angka sengaja bulat:
  // omzet kotor 1.050.000, potongan 50.000, HPP 400.000, kas kecil 100.000, waste 10.000.
  labaRugi: async ({ scope, filter }) => ({
    scope,
    filter,
    rawOutlets: [
      { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal', is_active: true, status: 'active' },
      { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra', is_active: true, status: 'active' },
    ],
    mitraInvestments: {
      o2: { outlet_id: 'o2', nilai_investasi: 150_000_000, omzet_historis: 0, transfer_historis: 0, transfers: [{ bulan: '2026-08-01', nominal: 10_000_000 }] },
    } as any,
    // Disaring per rentang seperti pemuat asli (ambilPenjualanHarian).
    salesRows: [
      { outlet_id: 'o1', outlet_name: '', sales_source: 'pos', sales_date: '2026-08-10', omzet: 1_000_000, total_deductions: 50_000, jumlah_order_completed: 20, jumlah_order_all: 20, platform_fee: 0 } as any,
      { outlet_id: 'o2', outlet_name: '', sales_source: 'pos', sales_date: '2026-11-10', omzet: 950_000, total_deductions: 50_000, jumlah_order_completed: 20, jumlah_order_all: 20, platform_fee: 0 } as any,
    ].filter((r) => r.sales_date >= filter.from && r.sales_date <= filter.to),
    expenseRows: [
      { id: 'e9', outlet_id: 'o1', outlet_name: 'SUKA SHAWARMA EMPANG', category: 'bahan_baku' as any, scope: 'outlet', amount: 100_000, description: 'beli bawang', expense_date: '2026-08-12', period_month: '2026-08-01', source: 'petty_cash' },
    ],
    hppRows: [{ outlet_id: 'o1', hpp: 400_000 } as any],
    wasteRows: [{ outlet_id: 'o1', nilai_waste: 10_000 }],
    auxData: undefined,
    hrPayroll: undefined,
    pendapatanLain: 0,
  }),
  shift: async () => [
    { outletId: 'o1', mulai: '2026-10-06T02:00:00Z', status: 'closed', seharusnya: 1_500_000, fisik: 1_480_000, selisih: -20_000, kasir: 'Andi' },
    { outletId: 'o2', mulai: '2026-10-05T02:00:00Z', status: 'open', seharusnya: 0, fisik: 0, selisih: 0, kasir: 'Budi' },
  ],
  ringkasanGajiOutlet: async () => ({
    status: 'partial',
    total_gaji: 9_000_000,
    slip_draft: 1,
    slip_final: 2,
    per_outlet: [
      { outlet: 'SUKA SHAWARMA EMPANG', jumlah_karyawan: 2, total_gaji: 6_000_000, gaji_crew: 5_000_000, alokasi_manajer: 1_000_000, status: 'finalized', slip_draft: 0, slip_final: 2 },
      { outlet: 'MITRA CIBINONG', jumlah_karyawan: 1, total_gaji: 3_000_000, gaji_crew: 3_000_000, alokasi_manajer: 0, status: 'draft', slip_draft: 1, slip_final: 0 },
    ],
  }),
}
