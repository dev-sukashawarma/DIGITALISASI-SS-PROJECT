import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import { outletTerhitung } from '@/lib/sukaBot/alat/penjualan'
import { mapWithConcurrency } from '@/lib/ownerDashboardCache'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { hitungManagementFee } from '../finance/managementFee'

// Komponen P&L yang belum tersedia di alat lain: waste per rentang tanggal & management fee mitra.
// Rumus = layar Laba Rugi (RPC get_waste_periode & app/actions/mitraPnl.ts) — tidak ada rumus baru.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const zPeriode = {
  periode: z
    .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
    .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.'),
  dari: TGL.optional(),
  sampai: TGL.optional(),
}

// Bulan dengan laporan closing audit (Agustus–Oktober 2026): Laba Rugi Mitra memakai angka closing,
// bukan rumus live. Alat ini tidak membaca closing, jadi menolak periode itu daripada memberi angka beda.
const CLOSING_SAMPAI = '2026-10-31'
const CLOSING_DARI = '2026-08-01'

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
      'Management fee per outlet mitra untuk satu periode: status BEP, persen fee, omzet kotor dasar, dan nominal fee. Kebijakan sejak September 2026: belum BEP = 3% omzet kotor, sudah BEP = 0%. Rumus sama dengan Laba Rugi Mitra. Outlet internal tidak dikenai fee.',
    sumber: 'Laba Rugi Mitra (kebijakan fee) + Rangkuman Penjualan (omzet kotor)',
    catatanMeta: 'Periode Agustus–Oktober 2026 memakai data closing audit di layar Laba Rugi Mitra; alat ini menolak periode tersebut.',
    skema: z.object(zPeriode).strict(),
    contoh: { periode: 'rentang', dari: '2026-07-01', sampai: '2026-07-31' },
    jalankan: async (ctx: KonteksHermes, a) => {
      const r = periode(ctx.finance.hariIni, a)
      if (!r.ok) return { status: 'galat', pesan: r.pesan }
      const { dari, sampai } = r.p
      if (dari <= CLOSING_SAMPAI && sampai >= CLOSING_DARI) {
        return {
          status: 'galat',
          pesan: 'Periode Agustus–Oktober 2026 memakai data closing audit. Lihat layar Laba Rugi Mitra untuk periode itu.',
        }
      }
      const mitra = outletTerhitung(ctx.penjualan.outlets).filter((o) => o.type === 'mitra')
      const [investasi, omzet] = await Promise.all([
        ctx.finance.investasiMitra(),
        mapWithConcurrency(mitra, 4, async (o) => {
          const l = await ctx.penjualan.ambilLaporan({ dari, sampai, outletIds: [o.id], kanal: ['all'] })
          return [o.id, l.omzetKotor] as const
        }),
      ])
      const hasil = hitungManagementFee({
        periodeDari: dari,
        outlets: mitra.filter((o) => o.is_active || (omzet.find(([id]) => id === o.id)?.[1] ?? 0) > 0).map((o) => ({ id: o.id, nama: o.name })),
        investasi,
        omzetKotor: new Map(omzet),
      })
      return { status: 'ok', periode: r.p.label, total_management_fee: hasil.total, per_outlet: hasil.per_outlet }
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
