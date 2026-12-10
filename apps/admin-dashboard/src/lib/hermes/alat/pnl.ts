import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import { hitungLabaRugi } from '@/lib/labaRugi/hitung'
import { CATATAN_SEPTEMBER_MITRA, menyentuhClosingMitraSeptember } from '../finance/labaRugi'
import type { DefinisiAlat, KonteksHermes } from '../registry'

// Komponen P&L yang belum tersedia di alat lain: waste per rentang tanggal & management fee mitra.
// Waste = RPC get_waste_periode. Management fee = hitungLabaRugi (lib/labaRugi/hitung.ts) cakupan
// mitra — rumus yang sama persis dengan layar Laba Rugi Mitra, termasuk angka closing audit.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const zPeriode = {
  periode: z
    .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
    .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.'),
  dari: TGL.optional(),
  sampai: TGL.optional(),
}


function periode(hariIni: string, a: { periode: KodePeriode; dari?: string; sampai?: string }) {
  try {
    const p = resolvePeriode(a.periode, hariIni, { dari: a.dari, sampai: a.sampai })
    return { ok: true as const, p }
  } catch (e) {
    return { ok: false as const, pesan: e instanceof Error ? e.message : String(e) }
  }
}

export const ALAT_PNL: DefinisiAlat[] = [
  {
    nama: 'stok_waste_periode',
    domain: 'stok',
    deskripsi:
      'Nilai waste (rupiah) per outlet untuk rentang tanggal tertentu, hanya laporan waste yang sudah APPROVED. Rumus sama dengan baris "Kerugian Waste" di Laba Rugi (qty x harga beli bahan). Gudang pusat ikut, ditandai tipe "office". Pakai ini untuk P&L bulanan.',
    sumber: 'App Stok (Waste & Reject) — rumus Laba Rugi',
    skema: z.object(zPeriode).strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (ctx: KonteksHermes, a) => {
      const r = periode(ctx.stok.hariIni, a)
      if (!r.ok) return { status: 'galat', pesan: r.pesan }
      const hasil = await ctx.stok.wastePeriode({ dari: r.p.dari, sampai: r.p.sampai })
      return { status: 'ok', periode: r.p.label, ...hasil }
    },
  },
  {
    nama: 'mitra_management_fee',
    domain: 'finance',
    deskripsi:
      'Management fee per outlet mitra untuk satu periode: status BEP, persen fee, omzet kotor, dan nominal fee. Angka = kolom fee manajemen di Laba Rugi Mitra (rumus yang sama, termasuk laporan closing audit Agustus–November 2026). Kebijakan sejak September 2026: belum BEP = 3% omzet kotor, sudah BEP = 0%. Outlet internal tidak dikenai fee.',
    sumber: 'Laba Rugi Mitra (rumus lib/labaRugi/hitung.ts)',
    catatanMeta: 'Bulan dengan laporan closing audit memakai angka closing, sama dengan layar Laba Rugi Mitra.',
    skema: z.object(zPeriode).strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (ctx: KonteksHermes, a) => {
      const r = periode(ctx.finance.hariIni, a)
      if (!r.ok) return { status: 'galat', pesan: r.pesan }
      const input = await ctx.finance.labaRugi({
        scope: 'mitra',
        filter: { from: r.p.dari, to: r.p.sampai, outletId: 'all' },
      })
      const h = hitungLabaRugi(input)
      const per_outlet = h.outletBreakdown
        .filter((o) => o.isMitra)
        .map((o) => ({
          outlet: o.name,
          status_bep: o.isBep ? ('sudah_bep' as const) : ('belum_bep' as const),
          fee_persen: o.mgmtFeePct,
          omzet_kotor: Math.round(o.omzet),
          management_fee: Math.round(o.mgmtFee),
        }))
        .sort((x, y) => y.management_fee - x.management_fee || x.outlet.localeCompare(y.outlet))
      const peringatan = input.auxData?.peringatan ?? []
      return {
        status: 'ok',
        periode: r.p.label,
        total_management_fee: Math.round(h.managementFeeExpense),
        per_outlet,
        ...(h.closingMitra
          ? { catatan: 'Angka mengikuti laporan closing bulan ini (sama dengan layar Laba Rugi Mitra).' }
          : menyentuhClosingMitraSeptember(r.p.dari, r.p.sampai)
          ? { catatan: CATATAN_SEPTEMBER_MITRA }
          : {}),
        ...(peringatan.length ? { peringatan } : {}),
      }
    },
  },
  {
    nama: 'gaji_per_outlet',
    domain: 'finance',
    deskripsi:
      'Total gaji per outlet untuk satu periode (agregat, tanpa nama/rincian per orang): jumlah karyawan, total gaji, gaji crew, alokasi gaji manajer, dan status slip (draft/final). Angka = ringkasan payroll HR yang dipakai Laba Rugi. Selama masih ada slip draft, angka bisa berubah.',
    sumber: 'Ringkasan Payroll HR (Laba Rugi)',
    skema: z.object(zPeriode).strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (ctx: KonteksHermes, a) => {
      const r = periode(ctx.finance.hariIni, a)
      if (!r.ok) return { status: 'galat', pesan: r.pesan }
      const hasil = await ctx.finance.ringkasanGajiOutlet(r.p.dari, r.p.sampai)
      return {
        status: 'ok',
        periode: r.p.label,
        status_payroll: hasil.status,
        total_gaji: hasil.total_gaji,
        slip_draft: hasil.slip_draft,
        slip_final: hasil.slip_final,
        per_outlet: hasil.per_outlet,
        ...(hasil.slip_draft > 0
          ? { catatan: `Masih ada ${hasil.slip_draft} slip gaji berstatus draft; total bisa berubah setelah payroll final.` }
          : {}),
      }
    },
  },
]
