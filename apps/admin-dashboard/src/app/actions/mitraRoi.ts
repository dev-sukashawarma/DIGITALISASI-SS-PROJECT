'use server'

import { batasiOutletMitra } from '@/lib/authz'
import { hitungBepMitraServer, type MitraRealtimeBepItem } from '@/lib/server/mitraBep'

export async function getMitraRoiStats(outletId: string | 'all', allowedOutletIds: string[]) {
  const targetOutlets = outletId === 'all' ? allowedOutletIds : [outletId]
  if (targetOutlets.length === 0) {
    return {
      systemProfitMitra: 0,
      historisProfitMitra: 0,
      nilaiInvestasi: 0,
      totalProfitKumulatif: 0,
      roi: 0,
      bepPercentage: 0
    }
  }

  const bepMap = await getMitraRealtimeBepBreakdown(targetOutlets)
  
  let nilaiInvestasi = 0
  let historisProfitMitra = 0
  let systemProfitMitra = 0
  let totalDanaKembali = 0

  for (const oid of targetOutlets) {
    const item = bepMap[oid]
    if (item) {
      nilaiInvestasi += item.modalInvestasi
      // Termasuk transfer lewat sistem — sebelumnya hanya historis, sehingga
      // "profit historis" dan "total dana kembali" bercerita beda.
      historisProfitMitra += item.danaSudahKembali
      systemProfitMitra += item.akrualBelumDitransfer
      totalDanaKembali += item.totalDanaKembali
    }
  }

  const roi = nilaiInvestasi > 0 ? (totalDanaKembali / nilaiInvestasi) * 100 : 0
  const bepPercentage = Math.max(0, Math.min(Math.round(roi * 10) / 10, 100))

  return {
    systemProfitMitra,
    historisProfitMitra,
    nilaiInvestasi,
    totalProfitKumulatif: totalDanaKembali,
    roi: Math.round(roi * 10) / 10,
    bepPercentage
  }
}

export async function getMitraRealtimeBepBreakdown(outletIdsDiminta: string[]): Promise<Record<string, MitraRealtimeBepItem>> {
  // Daftar outlet datang dari browser: mitra hanya boleh melihat outlet miliknya.
  const mitraOutletIds = await batasiOutletMitra(outletIdsDiminta)
  return hitungBepMitraServer(mitraOutletIds)
}
