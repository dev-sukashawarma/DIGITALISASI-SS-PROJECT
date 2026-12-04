import type { KonteksFinance2, DataRingkasan } from './tipe'

const baris = (outlet_id: string, outlet_name: string, omzet: number, deduksi: number, order: number, qty: number) => ({
  outlet_id,
  outlet_name,
  sales_source: 'pos' as any,
  sales_date: '2026-11-15',
  omzet,
  total_deductions: deduksi,
  jumlah_order_completed: order,
  jumlah_order_all: order,
  total_qty: qty,
})

export const ringkasanPalsu: DataRingkasan = {
  curKpiRows: [baris('o1', 'SUKA SHAWARMA EMPANG', 9_000_000, 1_000_000, 200, 300), baris('o2', 'MITRA CIBINONG', 4_500_000, 500_000, 100, 150)],
  prevKpiRows: [baris('o1', 'SUKA SHAWARMA EMPANG', 8_000_000, 0, 180, 270)],
  menuRows: [
    { name: 'Original Ayam Jumbo', qty: 120, revenue: 3_000_000 },
    { name: 'Original Sapi Jumbo', qty: 200, revenue: 5_500_000 },
  ],
  curCogs: 6_000_000,
  prevCogs: 3_500_000,
  curOpex: 2_000_000,
  prevOpex: 1_800_000,
  curWaste: 100_000,
  prevWaste: 50_000,
  curMarginMitra: 300_000,
  prevMarginMitra: 0,
  curPendapatanLain: 50_000,
  prevPendapatanLain: 0,
  curMgmtFee: 150_000,
  prevMgmtFee: 0,
  curHoFeeDeduction: 150_000,
  opexAcuanLabaRugi: true,
  pembandingLabaSepadan: true,
  cogsBreakdown: { cogs: 6_000_000, opex: 2_000_000 },
  leaderboard: [
    { outlet_id: 'o1', outlet_name: 'SUKA SHAWARMA EMPANG', omzet: 10_000_000, orders: 200, aov: 50_000, deltaPct: 25, total_qty: 300 },
    { outlet_id: 'o2', outlet_name: 'MITRA CIBINONG', omzet: 5_000_000, orders: 100, aov: 50_000, deltaPct: null, total_qty: 150 },
  ],
  buyOneGetOne: { transactions: 3, giftUnits: 4 },
  lastUpdated: '2026-12-04T01:00:00.000Z',
  comparisonUnavailable: false,
}

export const finance2Palsu: KonteksFinance2 = {
  hariIni: '2026-12-04',
  outlets: async () => [
    { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal' },
    { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra' },
  ],
  ringkasanBisnis: async () => ringkasanPalsu,
  kasPusat: async () => [
    { id: 'k1', grup: 'utama', jenis: 'bank', saldo: 50_000_000 },
    { id: 'k2', grup: 'bahan_baku', jenis: 'bank', saldo: 20_000_000 },
    { id: 'k3', grup: 'bahan_baku', jenis: 'tunai', saldo: 1_500_000 },
    { id: 'k4', grup: 'petty_cash', jenis: 'bank', saldo: 700_000 },
    { id: 'k5', grup: 'petty_cash', jenis: 'tunai', saldo: 300_000 },
  ],
  saldoKasKecil: async () => [
    { outletId: 'o1', nama: 'SUKA SHAWARMA EMPANG', saldo: 450_000, shiftAktif: true, dihitungPada: '2026-12-04T01:00:00.000Z' },
    { outletId: 'o2', nama: 'MITRA CIBINONG', saldo: null, shiftAktif: false, dihitungPada: null },
  ],
  antreanApproval: async () => ({
    items: [
      { jenis: 'petty_cash', nominal: 500_000, menungguSejak: '2026-12-01T03:00:00.000Z' },
      { jenis: 'kasbon', nominal: 400_000, menungguSejak: '2026-12-04T00:30:00.000Z' },
      { jenis: 'bayar_vendor', nominal: 2_000_000, menungguSejak: '2026-12-02T03:00:00.000Z' },
    ],
    galat: ['retur_vendor'],
  }),
}
