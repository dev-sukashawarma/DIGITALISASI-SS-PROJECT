import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import { hitungUtang, ringkasPengeluaran, ringkasSelisihKasir, ringkasSetoran } from '../finance/hitung'
import { hitungLabaRugi } from '@/lib/labaRugi/hitung'
import { susunKeluaranLabaRugi, type CakupanAlat } from '../finance/labaRugi'

// Domain finance (spec 2026-10-08 Finance 1). Angka = layar sumber; tanpa keterangan bebas,
// nota/bukti, atau nomor rekening (dijaga gerbang pengecualian.ts).

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const PERIODE = z
  .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
  .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.')
const OUTLET = z.string().min(1).max(60).describe('Nama outlet (sebagian nama boleh). Kosongkan untuk semua.')
const zPeriode = { periode: PERIODE, dari: TGL.optional(), sampai: TGL.optional() }

const galat = (pesan: string) => ({ status: 'galat', pesan })

function periode(ctx: KonteksHermes, a: { periode: KodePeriode; dari?: string; sampai?: string }) {
  try {
    const p = resolvePeriode(a.periode, ctx.finance.hariIni, { dari: a.dari, sampai: a.sampai })
    return { ok: true as const, p, keluaran: { dari: p.dari, sampai: p.sampai, label: p.label } }
  } catch (e) {
    return { ok: false as const, pesan: e instanceof Error ? e.message : String(e) }
  }
}

export const ALAT_FINANCE: DefinisiAlat[] = [
  {
    nama: 'utang_po',
    domain: 'finance',
    deskripsi:
      'Utang ke supplier: PO yang barangnya sudah diterima dan belum lunas (nilai terima), lewat jatuh tempo, per supplier, dan daftar PO. Komitmen (PO belum diterima, nilai pesan) dilaporkan terpisah — jangan dijumlahkan ke utang.',
    sumber: 'Pembelian (PO)',
    skema: z
      .object({ jatuh_tempo_dalam_hari: z.number().int().min(0).max(365).optional().describe('Hanya PO yang jatuh tempo paling lambat N hari lagi (termasuk yang sudah lewat).') })
      .strict(),
    contoh: {},
    jalankan: async (ctx, a: { jatuh_tempo_dalam_hari?: number }) => ({
      status: 'ok',
      per_tanggal: ctx.finance.hariIni,
      ...hitungUtang(await ctx.finance.purchaseOrders(), ctx.finance.hariIni, a.jatuh_tempo_dalam_hari),
    }),
  },
  {
    nama: 'pengeluaran_ringkasan',
    domain: 'finance',
    deskripsi: 'Total pengeluaran satu periode (biaya bulanan + kas kecil), dibagi outlet vs pusat, per kategori, dan per outlet. Angka = halaman Pengeluaran.',
    sumber: 'Pengeluaran (admin)',
    skema: z.object({ ...zPeriode, outlet: OUTLET.optional() }).strict(),
    contoh: { periode: 'bulan_ini' },
    jalankan: async (ctx, a) => {
      const per = periode(ctx, a)
      if (!per.ok) return galat(per.pesan)
      let ids: Set<string> | undefined
      let hanyaPusat = false
      if (a.outlet) {
        if (/^(kantor\s*pusat|pusat|hq|head\s*office|global)$/i.test(a.outlet.trim())) {
          hanyaPusat = true
        } else {
          const pilih = pilihOutlet(await ctx.finance.outlets(), a.outlet)
          if (!pilih.ok) return galat(pilih.pesan)
          if (pilih.outlets.every((o) => o.type === 'office' || /kantor\s*pusat|hq/i.test(o.name))) {
            hanyaPusat = true
          } else {
            ids = new Set(pilih.outlets.map((o) => o.id))
          }
        }
      }
      const rows = await ctx.finance.pengeluaran(per.p.dari, per.p.sampai)
      const tersaring = hanyaPusat ? rows.filter((r) => r.scope === 'pusat') : rows
      return { status: 'ok', periode: per.keluaran, ...ringkasPengeluaran(tersaring, ids) }
    },
  },
  {
    nama: 'setoran_ringkasan',
    domain: 'finance',
    deskripsi:
      'Setoran kas outlet yang DIINPUT/DICATAT oleh admin Finance pada periode tersebut (berdasarkan occurred_at/tanggal catat di app Finance). Menyajikan total nominal yang sudah diinput admin finance, per outlet, serta rincian tanggal penjualan yang dicakup.',
    sumber: 'Setoran (app Finance)',
    catatanMeta: 'Pencatatan setoran di sistem bersumber langsung dari data yang diinput oleh admin finance di app Finance.',
    skema: z.object(zPeriode).strict(),
    contoh: { periode: 'minggu_ini' },
    jalankan: async (ctx, a) => {
      const per = periode(ctx, a)
      if (!per.ok) return galat(per.pesan)
      const [rows, outlets] = await Promise.all([ctx.finance.setoran(per.p.dari, per.p.sampai), ctx.finance.outlets()])
      return { status: 'ok', periode: per.keluaran, ...ringkasSetoran(rows, outlets, per.p.dari, per.p.sampai) }
    },
  },
  {
    nama: 'selisih_kasir',
    domain: 'finance',
    deskripsi:
      'Selisih uang fisik vs seharusnya saat tutup shift POS, per outlet dan per shift (dengan nama kasir), plus shift hari sebelumnya yang belum ditutup. Default kemarin.',
    sumber: 'Tutup shift POS',
    skema: z.object({ ...zPeriode, periode: PERIODE.optional() }).strict(),
    contoh: {},
    jalankan: async (ctx, a) => {
      const per = periode(ctx, { ...a, periode: a.periode ?? 'kemarin' })
      if (!per.ok) return galat(per.pesan)
      const [shifts, outlets] = await Promise.all([ctx.finance.shift(per.p.dari, per.p.sampai), ctx.finance.outlets()])
      return { status: 'ok', periode: per.keluaran, ...ringkasSelisihKasir(shifts, outlets, ctx.finance.hariIni) }
    },
  },
  {
    nama: 'laba_rugi',
    domain: 'finance',
    deskripsi:
      'Laba rugi satu periode — angka SAMA PERSIS dengan layar Laba Rugi admin (rumus yang sama dipakai bersama): omzet kotor, potongan & komisi platform, HPP, laba kotor, OPEX outlet (bulanan/lembur/kas kecil), waste, fee manajemen & margin pasokan bahan mitra, bagi hasil mitra BEP, OPEX Head Office, pendapatan lain-lain, laba bersih/laba perusahaan, plus rincian per outlet. Cakupan: global (semua), internal (outlet milik pusat), mitra. Bulan closing (Sep, Okt & Nov 2026) otomatis memakai angka laporan closing seperti layarnya.',
    sumber: 'Laba Rugi (admin)',
    catatanMeta: 'Rumus = lib/labaRugi/hitung.ts, satu sumber dengan layar Laba Rugi. Isi "outlet" untuk satu outlet (cakupan otomatis internal/mitra).',
    skema: z
      .object({
        ...zPeriode,
        cakupan: z.enum(['global', 'internal', 'mitra']).optional().describe('Default global (semua outlet + Head Office).'),
        outlet: OUTLET.optional(),
        jumlah_outlet: z.number().int().min(1).max(60).optional().describe('Batas baris rincian per outlet (default 40).'),
      })
      .strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (ctx, a: { periode: KodePeriode; dari?: string; sampai?: string; cakupan?: CakupanAlat; outlet?: string; jumlah_outlet?: number }) => {
      const per = periode(ctx, a)
      if (!per.ok) return galat(per.pesan)
      let cakupan: CakupanAlat = a.cakupan ?? 'global'
      let outletId = 'all'
      let outletNama: string | null = null
      if (a.outlet) {
        const pilih = pilihOutlet(await ctx.finance.outlets(), a.outlet)
        if (!pilih.ok) return galat(pilih.pesan)
        if (pilih.outlets.length !== 1) return galat('Sebutkan satu outlet saja.')
        const o = pilih.outlets[0]
        outletId = o.id
        outletNama = o.name
        // Layar Laba Rugi Global tak punya filter outlet; satu outlet dibaca di tab Internal/Mitra.
        if (cakupan === 'global') cakupan = o.type === 'mitra' ? 'mitra' : 'internal'
      }
      const scope = cakupan === 'global' ? 'all' : cakupan
      const filter = { from: per.p.dari, to: per.p.sampai, outletId }
      const input = await ctx.finance.labaRugi({ scope, filter })
      const h = hitungLabaRugi(input)
      return {
        status: 'ok',
        ...susunKeluaranLabaRugi(h, {
          cakupan,
          outlet: outletNama,
          periode: per.keluaran,
          hariIni: ctx.finance.hariIni,
          peringatan: input.auxData?.peringatan,
          batasOutlet: a.jumlah_outlet,
        }),
      }
    },
  },
]
