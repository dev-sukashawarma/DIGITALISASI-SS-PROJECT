import type { KonteksMitra } from './tipe'
import type { MitraRealtimeBepItem } from '@/lib/server/mitraBep'
import { financePalsu } from '../finance/fixture'

const bulan = (monthLabel: string, netProfit: number, mitraShare: number, isTransferred: boolean) => ({
  monthKey: '', monthLabel, netProfit, mitraShare, profitSharingPct: 50, managementFee: 0, isTransferred, isClosed: true,
})

export const mitraPalsu: KonteksMitra = {
  hariIni: '2026-12-04',
  outlets: async () => [
    { id: 'o2', name: 'MITRA CIBINONG', is_active: true, status: 'active' },
    { id: 'o4', name: 'MITRA CONDET', is_active: false, status: 'pending' },
  ],
  bep: async (ids): Promise<Record<string, MitraRealtimeBepItem>> =>
    ids.includes('o2')
      ? {
          o2: {
            outletId: 'o2', modalInvestasi: 125_000_000, omzetHistoris: 100_000_000, transferHistoris: 0, transferSistem: 30_000_000,
            danaSudahKembali: 130_000_000, akrualBelumDitransfer: 5_000_000, profitSharingActive: true,
            revenue: 0, cogs: 0, opex: 0, managementFee: 0, netProfit: 0, mitraShare: 5_000_000,
            totalDanaKembali: 135_000_000, sisaModal: 0, roiPct: 108, bepPercentage: 100, isBep: true,
            monthlyBreakdown: [bulan('Oktober 2026', 12_000_000, 6_000_000, true), bulan('November 2026', 10_000_000, 5_000_000, false)],
          },
        }
      : ({} as Record<string, MitraRealtimeBepItem>),
  labaRugi: (filter) => financePalsu.labaRugi({ scope: 'mitra', filter }),
}
