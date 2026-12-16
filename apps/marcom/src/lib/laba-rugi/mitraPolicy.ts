/**
 * Mitra Business Policy Engine
 * Mengatur aturan pembagian hasil (profit sharing) dan management fee mitra.
 *
 * Aturan Mulai September 2026:
 * - Cutoff date: 2026-09-01
 * - Belum BEP (Total Pengembalian Modal < Nilai Investasi):
 *     - Management Fee: 3% dari Omzet Kotor (Gross Sales)
 *     - Profit Sharing: 100% untuk Mitra, 0% Pusat
 * - Sudah BEP (Total Pengembalian Modal >= Nilai Investasi):
 *     - Management Fee: 0% (Bebas Fee Manajemen)
 *     - Profit Sharing: 50% Mitra, 50% Pusat
 *
 * Aturan Sebelum September 2026:
 * - Mengikuti settingan persentase bagi hasil dan fee management historis lama.
 */

export const MITRA_POLICY_SEPTEMBER_2026_CUTOFF = '2026-09-01'

export interface MitraPolicyResolution {
  profitSharingPct: number       // 100% atau 50% (atau legacy)
  managementFeePct: number       // 3% atau 0% (atau legacy)
  isNewPolicyActive: boolean     // true jika periode >= 2026-09-01
  statusLabel: string            // Label status untuk UI
  isBep: boolean
}

export interface ResolveMitraPolicyParams {
  periodFrom?: string | null
  isBep: boolean
  legacyProfitSharingPct?: number
  legacyManagementFee?: number
  /** Id outlet — wajib dikirim agar pembebasan fee per bulan berlaku. */
  outletId?: string | null
}

/**
 * Pembebasan Management Fee per bulan (keputusan manajemen, bukan aturan umum).
 * Kunci = 'YYYY-MM' bulan `periodFrom`; isi = id outlet mitra yang fee-nya 0
 * KHUSUS bulan itu. Bulan lain tetap 3% sesuai skema BEP.
 *
 * - 2026-11: Tole Iskandar (MITRA SUKMAJAYA), Sentul, Sawangan DTC —
 *   dikonfirmasi admin 10 Des 2026 ("khusus November"), sesuai file
 *   "SS LAP. LABA RUGI 2026 fixed november.xlsx".
 * - 2026-11: Pekayon (sewa outlet sudah dibayar mitra 2 tahun) dan Kalisari —
 *   dikonfirmasi user 10 Des 2026; keduanya juga dibebaskan di closing Oktober.
 *
 * Salinan berkas ini ada di finance, manager, marcom — ubah bersamaan.
 */
export const FEE_MANAJEMEN_DIBEBASKAN: Record<string, readonly string[]> = {
  '2026-11': [
    'efc769ff-2d0e-4dfa-badc-5a6265f0a642', // MITRA SUKMAJAYA (Tole Iskandar)
    '43b7bbd1-1fd4-44b5-87ca-b07a271151af', // MITRA SENTUL
    '5a4df577-5237-476e-b54c-9eb642a5a516', // MITRA SAWANGAN DTC
    '550e8400-e29b-41d4-a716-446655440018', // MITRA PEKAYON
    '550e8400-e29b-41d4-a716-446655440019', // MITRA KALISARI
  ],
}

/** Tarif fee manajemen outlet belum BEP bila kontrak tidak mengisi tarif sendiri. */
export const FEE_MANAJEMEN_STANDAR_PCT = 3

export function feeManajemenDibebaskan(outletId: string | null | undefined, periodFrom: string | null | undefined): boolean {
  if (!outletId || !periodFrom) return false
  return FEE_MANAJEMEN_DIBEBASKAN[String(periodFrom).slice(0, 7)]?.includes(outletId) ?? false
}

export function resolveMitraPolicy({
  periodFrom,
  isBep,
  legacyProfitSharingPct = 50,
  legacyManagementFee = 0,
  outletId,
}: ResolveMitraPolicyParams): MitraPolicyResolution {
  // Ambil format YYYY-MM-DD dari periodFrom jika ada
  const dateStr = (periodFrom || '').slice(0, 10)
  const isAfterCutoff = Boolean(dateStr && dateStr >= MITRA_POLICY_SEPTEMBER_2026_CUTOFF)

  if (!isAfterCutoff) {
    // Periode sebelum September 2026 (Skema Historis)
    return {
      profitSharingPct: legacyProfitSharingPct,
      managementFeePct: legacyManagementFee,
      isNewPolicyActive: false,
      statusLabel: 'Skema Historis (Sebelum Sept 2026)',
      isBep
    }
  }

  // Periode September 2026 Ke Atas (Skema Adaptif BEP)
  if (!isBep) {
    if (feeManajemenDibebaskan(outletId, dateStr)) {
      return {
        profitSharingPct: 100,
        managementFeePct: 0,
        isNewPolicyActive: true,
        statusLabel: 'Belum BEP (100% Mitra, Fee Manajemen dibebaskan bulan ini)',
        isBep: false
      }
    }
    // Tarif fee mengikuti kontrak (`mitra_investments.management_fee`, diisi di wizard
    // pembukaan outlet; mis. Condet & Sukmajaya 5%). Kosong/0 → tarif standar 3%.
    // Sama dengan get_mitra_roi() di DB.
    const feeKontrak = Number(legacyManagementFee) > 0 ? Number(legacyManagementFee) : FEE_MANAJEMEN_STANDAR_PCT
    return {
      profitSharingPct: 100,
      managementFeePct: feeKontrak,
      isNewPolicyActive: true,
      statusLabel: `Belum BEP (100% Mitra, ${feeKontrak}% Mgmt Fee)`,
      isBep: false
    }
  }

  return {
    profitSharingPct: 50,
    managementFeePct: 0,
    isNewPolicyActive: true,
    statusLabel: 'Sudah BEP (50:50, Bebas Fee Manajemen)',
    isBep: true
  }
}

import { getMitraAugustClosing } from '@/lib/laba-rugi/closing/mitraPnlClosingData'

export function calculateMitraBepStatus(
  inv: any,
  outletId: string,
  periodFrom?: string | null,
  overrideIsBep?: boolean
): {
  isBep: boolean
  profitMitraSebelumnya: number
  modalInvestasi: number
} {
  const modalInvestasi = Number(inv?.nilai_investasi) || 0
  const omzetHistoris = Number(inv?.omzet_historis) || 0
  const transferHistoris = Number(inv?.transfer_historis) || 0
  const curPeriodMonth = (periodFrom || '').slice(0, 7)

  // Akumulasi seluruh transfer sebelum periode laporan saat ini
  const transfersList = inv?.transfers || []
  let priorTransfers = transfersList
    .filter((t: any) => {
      const b = (t.bulan || '').slice(0, 7)
      return !curPeriodMonth || b < curPeriodMonth
    })
    .reduce((sum: number, t: any) => sum + (Number(t.nominal) || 0), 0)

  // Fallback: Jika periode >= September 2026 namun data transfer Agustus belum tercatat di DB
  const hasAugTransfer = transfersList.some((t: any) => (t.bulan || '').slice(0, 7) === '2026-08')
  if (!hasAugTransfer && (!curPeriodMonth || curPeriodMonth >= '2026-09')) {
    const augClosing = getMitraAugustClosing(outletId)
    if (augClosing && augClosing.totals.mitraShare > 0) {
      priorTransfers += Math.round(augClosing.totals.mitraShare)
    }
  }

  const profitMitraSebelumnya = omzetHistoris + transferHistoris + priorTransfers
  const isBep = Boolean(overrideIsBep) || Boolean(inv?.isBep) || (modalInvestasi > 0 && profitMitraSebelumnya >= modalInvestasi)

  return { isBep, profitMitraSebelumnya, modalInvestasi }
}

/**
 * Menghitung nominal management fee outlet untuk Laporan Laba Rugi Mitra.
 * Bila outlet sudah rugi sebelum fee (labaSebelumFee <= 0), atau akan berubah
 * menjadi rugi bila dipotong fee (labaSebelumFee - fee < 0), fee dibuat Rp 0
 * supaya mitra tidak merasa tetap dipotong saat sedang rugi.
 */
export function hitungFeeManajemenOutlet(params: {
  grossRevenue: number
  managementFeePct: number
  labaSebelumFee: number
}): number {
  const { grossRevenue, managementFeePct, labaSebelumFee } = params
  if (managementFeePct <= 0 || grossRevenue <= 0) return 0
  const feeKandidat = Math.round((grossRevenue * managementFeePct) / 100)
  if (feeKandidat <= 0) return 0
  if (labaSebelumFee <= 0 || labaSebelumFee - feeKandidat < 0) return 0
  return feeKandidat
}
