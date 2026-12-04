// Keluaran alat MCP `laba_rugi`. Angka berasal dari hitungLabaRugi (lib/labaRugi/hitung.ts) —
// rumus yang sama persis dengan layar Laba Rugi; berkas ini hanya MENYUSUN, tidak menghitung.
// Sengaja tanpa rincian OPEX per kategori: label kategorinya memuat kata gaji (gerbang
// pengecualian.ts melarangnya di domain finance). Cukup total bulanan / lembur / kas kecil.
import type { HasilLabaRugi } from '@/lib/labaRugi/hitung'

const rp = (n: number) => Math.round(Number(n) || 0)
const persen = (n: number) => Math.round((Number(n) || 0) * 10) / 10

export type CakupanAlat = 'global' | 'internal' | 'mitra'

/** Rentang menyentuh September 2026 = bulan closing resmi outlet mitra (Dashboard Mitra/Kemitraan). */
export function menyentuhClosingMitraSeptember(dari: string, sampai: string): boolean {
  return dari <= '2026-09-30' && sampai >= '2026-09-01'
}

export const CATATAN_SEPTEMBER_MITRA =
  'September 2026 untuk outlet mitra: angka ini = layar Laba Rugi (data sistem). Bagi hasil dan fee resmi September mengikuti closing di Dashboard Kemitraan; pakai alat mitra_roi_bep (per_bulan) untuk angka resmi tersebut.'

export function susunKeluaranLabaRugi(
  h: HasilLabaRugi,
  o: {
    cakupan: CakupanAlat
    outlet: string | null
    periode: { dari: string; sampai: string; label?: string }
    hariIni: string
    peringatan?: string[]
    batasOutlet?: number
  },
) {
  const catatan: string[] = []
  if (o.periode.sampai >= o.hariIni) {
    catatan.push('Periode memuat hari ini: angka masih berjalan, dan beban tetap (sewa, upah tetap, internet) bulan berjalan diprorata per hari.')
  }
  if (h.penyesuaianLabaKotor) {
    catatan.push(`Omzet, potongan, HPP, dan waste disesuaikan dengan laporan closing ${h.penyesuaianLabaKotor.label} (sama dengan layar Laba Rugi).`)
  }
  if (h.closingMitra) catatan.push('Angka per outlet mitra mengikuti laporan closing bulan ini (sama dengan layar Laba Rugi Mitra).')
  if (o.cakupan !== 'mitra' && h.hasilClosingOpex.catatan) catatan.push(h.hasilClosingOpex.catatan)
  if (h.adaAntarKantong && o.cakupan === 'global') {
    catatan.push('Global memuat transaksi antar-kantong (fee manajemen & margin pasokan bahan mitra), jadi Global tidak sama dengan Internal + Mitra.')
  }
  if (o.cakupan !== 'internal' && menyentuhClosingMitraSeptember(o.periode.dari, o.periode.sampai)) {
    catatan.push(CATATAN_SEPTEMBER_MITRA)
  }
  for (const p of o.peringatan ?? []) catatan.push(`PERINGATAN: ${p}`)

  // Pos antar-kantong hanya ditampilkan pada cakupan yang memang memuatnya:
  // internal = sisi pusat (penerima), mitra = sisi outlet mitra (pembayar), global = keduanya.
  const sisiPusat = o.cakupan !== 'mitra'
  const sisiMitra = o.cakupan !== 'internal'
  const ringkasan: Record<string, unknown> = {
    omzet_kotor: rp(h.actualGrossSales),
    potongan_dan_komisi_platform: rp(h.totalDeductions),
    penjualan_bersih: rp(h.actualGrossSales - h.totalDeductions),
    ...(sisiPusat
      ? { fee_manajemen_diterima_pusat: rp(h.managementFeeReceived), margin_pasokan_bahan_mitra: rp(h.mitraHppMarginReceived) }
      : {}),
    ...(sisiMitra ? { fee_manajemen_dibayar_mitra: rp(h.managementFeeExpense) } : {}),
    pendapatan_bersih: rp(h.netRevenue),
    hpp: rp(h.totalHpp),
    laba_kotor: rp(h.labaKotor),
    margin_kotor_persen: persen(h.marginKotor),
    opex_outlet: {
      total: rp(h.pengeluaranOutlet),
      bulanan: rp(h.pengeluaranOutletBulanan),
      lembur: rp(h.pengeluaranLembur),
      kas_kecil: rp(h.pengeluaranOutletPettyCashMurni),
      joint_expense: rp(h.totalJointExpense),
    },
    waste: rp(h.totalWaste),
    ...(sisiMitra ? { bagi_hasil_ke_pusat: rp(h.bepProfitShareExpense) } : {}),
    laba_bersih_outlet: rp(h.labaBersih),
  }
  if (h.includeCentral) {
    ringkasan.opex_head_office = {
      bersih: rp(h.pengeluaranPusat),
      kotor: rp(h.pengeluaranPusatRaw),
      dipotong_fee_manajemen: rp(h.hoFeeOffset.appliedDeduction),
    }
  }
  if (h.tampilPendapatanLain) ringkasan.pendapatan_lain_lain = rp(h.pendapatanLain)
  // Laba Perusahaan hanya bermakna bila OPEX Head Office ikut (Global/Internal semua outlet).
  if (h.includeCentral) ringkasan.laba_perusahaan = rp(h.labaPerusahaan)
  ringkasan.laba_akhir = rp(h.displayLaba)
  ringkasan.arti_laba_akhir = h.includeCentral
    ? 'Laba Perusahaan (laba bersih outlet − OPEX Head Office bersih + pendapatan lain-lain)'
    : h.isAllOutlets
    ? 'Laba bersih gabungan semua outlet mitra, setelah fee manajemen dan bagi hasil ke pusat (outlet yang sudah BEP). Tanpa OPEX Head Office.'
    : o.cakupan === 'internal'
    ? 'Laba bersih outlet terpilih (tanpa OPEX Head Office)'
    : 'Laba bersih outlet mitra terpilih, setelah fee manajemen dan bagi hasil ke pusat bila sudah BEP (tanpa OPEX Head Office)'
  ringkasan.margin_akhir_persen = persen(h.displayMargin)

  const batas = o.batasOutlet ?? 40
  const per_outlet = h.outletBreakdown.slice(0, batas).map((r) => ({
    outlet: r.name,
    mitra: r.isMitra,
    omzet_kotor: rp(r.omzet),
    potongan: rp(r.deductions),
    hpp: rp(r.hpp),
    waste: rp(r.waste),
    opex: rp(r.expense),
    fee_manajemen: rp(r.mgmtFee),
    sudah_bep: r.isMitra ? r.isBep : undefined,
    porsi_mitra_persen: r.isMitra ? r.profitSharingPct : undefined,
    bagi_hasil_ke_pusat: r.isMitra ? rp(r.bepShareDeduction) : undefined,
    laba_bersih: rp(r.net),
    margin_persen: persen(r.margin),
  }))

  return {
    periode: o.periode,
    cakupan: o.cakupan,
    outlet: o.outlet,
    ringkasan,
    per_outlet,
    jumlah_outlet: h.outletBreakdown.length,
    outlet_untung: h.outletBreakdown.filter((r) => r.net > 0).length,
    outlet_rugi: h.outletBreakdown.filter((r) => r.net < 0).length,
    catatan,
  }
}
