import { calculateMitraBepStatus, resolveMitraPolicy } from '@/lib/mitraPolicy'
import type { InvestasiMitra } from './tipe'

export interface FeeMitraBaris {
  outlet: string
  status_bep: 'sudah_bep' | 'belum_bep'
  fee_persen: number
  omzet_kotor: number
  management_fee: number
}

// Fungsi murni. Rumus SAMA dengan Laba Rugi Mitra (app/actions/mitraPnl.ts, langkah 8b):
// status BEP = calculateMitraBepStatus, persen fee = resolveMitraPolicy,
// fee = round(omzet kotor x persen / 100). Tidak memakai data closing bulanan
// (closing hanya ada untuk Agustus–Oktober 2026); pemanggil wajib menolak periode itu.
export function hitungManagementFee(input: {
  periodeDari: string
  outlets: { id: string; nama: string }[]
  investasi: InvestasiMitra[]
  omzetKotor: Map<string, number>
}): { total: number; per_outlet: FeeMitraBaris[] } {
  const invMap = new Map(input.investasi.map((i) => [i.outletId, i]))
  const baris: FeeMitraBaris[] = []
  for (const o of input.outlets) {
    const i = invMap.get(o.id)
    const inv = i
      ? {
          nilai_investasi: i.nilaiInvestasi,
          omzet_historis: i.omzetHistoris,
          transfer_historis: i.transferHistoris,
          transfers: i.transfers,
        }
      : undefined
    const bep = calculateMitraBepStatus(inv, o.id, input.periodeDari)
    const policy = resolveMitraPolicy({
      periodFrom: input.periodeDari,
      isBep: bep.isBep,
      legacyProfitSharingPct: i?.bagiHasilLama || 50,
      legacyManagementFee: i?.managementFeeLama || 0,
    })
    const omzet = Math.round(input.omzetKotor.get(o.id) ?? 0)
    baris.push({
      outlet: o.nama,
      status_bep: bep.isBep ? 'sudah_bep' : 'belum_bep',
      fee_persen: policy.managementFeePct,
      omzet_kotor: omzet,
      management_fee: policy.managementFeePct > 0 ? Math.round((omzet * policy.managementFeePct) / 100) : 0,
    })
  }
  baris.sort((a, b) => b.management_fee - a.management_fee || a.outlet.localeCompare(b.outlet))
  return { total: baris.reduce((s, b) => s + b.management_fee, 0), per_outlet: baris }
}
