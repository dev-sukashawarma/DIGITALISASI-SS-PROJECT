import { z } from 'zod'
import { alatOmzet, alatBandingkan, alatMenuTerlaris, alatRankingOutlet } from '@/lib/sukaBot/alat/penjualan'
import { hitungRekap, tanggalRekapUntuk } from '@/lib/sukaBot/rekap'
import { teksLaporanPagiCeo, teksLaporanMalamPenjualan } from '../laporanPagi'
import { jakartaDate } from '@/lib/ownerDashboardCache'
import { jamWib } from '@/lib/sukaBot/format'
import type { DefinisiAlat } from '../registry'

// Domain penjualan. Semua alat membungkus fungsi SUKA Bot yang sudah teruji (rumus =
// Rangkuman Penjualan, outlet terhitung = internal + mitra) — tidak ada rumus baru di sini.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const PERIODE = z
  .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
  .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.')
const KANAL = z
  .enum(['semua', 'kasir', 'gofood', 'grabfood', 'shopeefood', 'food_apps', 'tiktok_go', 'web'])
  .describe('Kanal penjualan. Default semua.')
const OUTLET = z.string().min(1).max(60).describe('Nama outlet (sebagian nama boleh). Kosongkan untuk semua outlet.')

const zPeriode = { periode: PERIODE, dari: TGL.optional(), sampai: TGL.optional() }

export const ALAT_PENJUALAN: DefinisiAlat[] = [
  {
    nama: 'penjualan_ringkasan',
    domain: 'penjualan',
    deskripsi:
      'Omzet kotor, potongan/admin fee (diskon promo + komisi platform + biaya Xendit), omzet bersih, HPP, laba kotor (real Gross Profit = Laporan & Analitik Detail), dan jumlah transaksi untuk satu periode. Default menyertakan SS Online agar 100% sama dengan filter "Semua Cabang" di Dashboard.',
    skema: z
      .object({
        ...zPeriode,
        outlet: OUTLET.optional(),
        kanal: KANAL.optional(),
        termasuk_ss_online: z
          .boolean()
          .optional()
          .describe('Default true (sama dengan "Semua Cabang" di Dashboard). Set false jika ingin mengecualikan SS Online.'),
      })
      .strict(),
    contoh: { periode: 'kemarin' },
    jalankan: (ctx, a) => alatOmzet(ctx.penjualan, { ...a, termasuk_ss_online: a.termasuk_ss_online ?? true }),
  },
  {
    nama: 'penjualan_bandingkan',
    domain: 'penjualan',
    deskripsi: 'Bandingkan omzet satu periode dengan periode pembanding (default: periode sebelumnya yang setara). Hasil dalam rupiah, tanpa persen.',
    skema: z
      .object({
        ...zPeriode,
        pembanding: z.object(zPeriode).strict().optional(),
        outlet: OUTLET.optional(),
        kanal: KANAL.optional(),
        termasuk_ss_online: z
          .boolean()
          .optional()
          .describe('Default true (sama dengan "Semua Cabang" di Dashboard). Set false untuk mengecualikan SS Online.'),
      })
      .strict(),
    contoh: { periode: 'minggu_lalu' },
    jalankan: (ctx, a) => alatBandingkan(ctx.penjualan, { ...a, termasuk_ss_online: a.termasuk_ss_online ?? true }),
  },
  {
    nama: 'penjualan_menu_terlaris',
    domain: 'penjualan',
    deskripsi: 'Daftar menu terlaris (atau tersepi) berdasarkan jumlah porsi untuk satu periode. Default menyertakan SS Online agar sama dengan filter "Semua Cabang" di Dashboard.',
    skema: z
      .object({
        ...zPeriode,
        outlet: OUTLET.optional(),
        kanal: KANAL.optional(),
        urutan: z.enum(['terlaris', 'tersepi']).optional(),
        jumlah: z.number().int().min(1).max(20).optional(),
        termasuk_ss_online: z
          .boolean()
          .optional()
          .describe('Default true (sama dengan "Semua Cabang" di Dashboard). Set false jika ingin mengecualikan SS Online.'),
      })
      .strict(),
    contoh: { periode: 'kemarin', jumlah: 3 },
    jalankan: (ctx, a) => alatMenuTerlaris(ctx.penjualan, { ...a, termasuk_ss_online: a.termasuk_ss_online ?? true }),
  },
  {
    nama: 'penjualan_peringkat_outlet',
    domain: 'penjualan',
    deskripsi: 'Peringkat semua outlet terhitung (internal + mitra, tanpa outlet tes & SS Online) berdasarkan omzet kotor.',
    skema: z.object({ ...zPeriode, kanal: KANAL.optional() }).strict(),
    contoh: { periode: 'kemarin' },
    jalankan: (ctx, a) => alatRankingOutlet(ctx.penjualan, a),
  },
  {
    nama: 'laporan_pagi_ceo',
    domain: 'penjualan',
    deskripsi: 'Laporan pagi CEO siap kirim (teks) + datanya. Tanggal default = kemarin (sebelum 03:00 WIB = lusa). Kirim field "teks" apa adanya.',
    skema: z.object({ tanggal: TGL.optional() }).strict(),
    contoh: {},
    jalankan: async (ctx, a: { tanggal?: string }) => {
      const tanggal = a.tanggal ?? tanggalRekapUntuk(ctx.sekarang)
      const d = await hitungRekap(ctx.penjualan, tanggal)
      return {
        status: 'ok',
        tanggal,
        teks: teksLaporanPagiCeo(d),
        data: {
          omzet_kotor: d.omzet,
          omzet_minggu_lalu: d.omzetPembanding,
          transaksi: d.transaksi,
          total_qty: d.totalQty,
          peringkat: d.ranking,
          menu_teratas: d.menuTeratas,
        },
        sumber: 'Rangkuman Penjualan',
      }
    },
  },
  {
    nama: 'laporan_penutupan_malam',
    domain: 'penjualan',
    deskripsi: 'Laporan penutupan malam penjualan siap kirim (teks) + datanya. Tanggal default = hari ini. Kirim field "teks" apa adanya.',
    skema: z.object({ tanggal: TGL.optional() }).strict(),
    contoh: {},
    jalankan: async (ctx, a: { tanggal?: string }) => {
      const tanggal = a.tanggal ?? jakartaDate(ctx.sekarang)
      const d = await hitungRekap(ctx.penjualan, tanggal)
      const jamStr = `${jamWib(ctx.sekarang)} WIB`
      return {
        status: 'ok',
        tanggal,
        teks: teksLaporanMalamPenjualan(d, jamStr),
        data: {
          omzet_kotor: d.omzet,
          omzet_minggu_lalu: d.omzetPembanding,
          transaksi: d.transaksi,
          total_qty: d.totalQty,
          peringkat: d.ranking,
          menu_teratas: d.menuTeratas,
        },
        sumber: 'Rangkuman Penjualan',
      }
    },
  },
  {
    nama: 'penjualan_void',
    domain: 'penjualan',
    deskripsi: 'Audit pembatalan transaksi kasir (void order) per cabang atau seluruh cabang untuk pemantauan fraud dan integritas kasir.',
    sumber: 'POS Kasir (Audit Void)',
    skema: z
      .object({
        hari: z.number().int().min(1).max(30).default(1).describe('Rentang hari audit (default 1 = hari ini)'),
        outlet: OUTLET.optional(),
        limit: z.number().int().min(1).max(50).default(20).describe('Maksimal daftar transaksi void ditampilkan'),
      })
      .strict(),
    contoh: { hari: 1, limit: 10 },
    jalankan: async (ctx, a: { hari: number; outlet?: string; limit: number }) => {
      if (!ctx.penjualan.auditVoid) {
        return { status: 'galat', pesan: 'Fitur audit void tidak tersedia' }
      }
      const hasil = await ctx.penjualan.auditVoid(a)
      return {
        status: 'ok',
        ...hasil,
      }
    },
  },
  {
    nama: 'penjualan_status_buka',
    domain: 'penjualan',
    deskripsi: 'Status operasional buka cabang dan shift kasir hari ini: membandingkan cabang yang sudah buka shift vs cabang yang belum buka shift kasir.',
    sumber: 'POS Kasir (Shift Cabang)',
    skema: z
      .object({
        tanggal: TGL.optional().describe('Tanggal WIB (default hari ini)'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx, a: { tanggal?: string }) => {
      if (!ctx.penjualan.statusBuka) {
        return { status: 'galat', pesan: 'Fitur status buka cabang tidak tersedia' }
      }
      const hasil = await ctx.penjualan.statusBuka(a)
      return {
        status: 'ok',
        ...hasil,
      }
    },
  },
]
