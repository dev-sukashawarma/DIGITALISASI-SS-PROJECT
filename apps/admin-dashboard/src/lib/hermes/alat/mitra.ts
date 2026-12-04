import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import { hitungLabaRugi } from '@/lib/labaRugi/hitung'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import { susunKeluaranLabaRugi } from '../finance/labaRugi'
import type { OutletMitra } from '../mitra/tipe'

// Domain mitra (spec 2026-10-08 bot CEO §3: bagi hasil & laba per outlet mitra boleh).
// Angka diambil dari fungsi yang sama dengan layarnya — tidak ada rumus baru di sini:
//   mitra_roi_bep    = kartu ROI/BEP Kelola Mitra & Dashboard Mitra (lib/server/mitraBep.ts)
//   mitra_laba_rugi  = layar Laba Rugi Mitra (lib/labaRugi/hitung.ts)

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const zPeriode = {
  periode: z
    .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
    .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.'),
  dari: TGL.optional(),
  sampai: TGL.optional(),
}
const OUTLET = z.string().min(1).max(60).describe('Nama outlet mitra (sebagian nama boleh). Kosongkan untuk semua.')
const galat = (pesan: string) => ({ status: 'galat', pesan })
const rp = (n: number) => Math.round(Number(n) || 0)

function cariOutlet(semua: OutletMitra[], teks?: string) {
  const r = pilihOutlet(semua.map((o) => ({ id: o.id, name: o.name, type: 'mitra' })), teks)
  if (!r.ok) return r
  const ids = new Set(r.outlets.map((o) => o.id))
  return { ok: true as const, outlets: semua.filter((o) => ids.has(o.id)) }
}

function statusOutlet(o: OutletMitra): string {
  if (o.status === 'pending') return 'persiapan'
  return o.is_active ? 'aktif' : 'tutup'
}

export const ALAT_MITRA: DefinisiAlat[] = [
  {
    nama: 'mitra_roi_bep',
    domain: 'mitra',
    deskripsi:
      'Pengembalian modal per outlet mitra (angka SAMA dengan kartu ROI/BEP di Kelola Mitra & Dashboard Mitra): modal investasi, bagi hasil yang sudah ditransfer, bagi hasil yang belum ditransfer (akrual), total kembali, sisa modal, persen kembali, status BEP, dan rincian bagi hasil per bulan sejak Agustus 2026.',
    sumber: 'Kelola Mitra / Dashboard Mitra (kartu ROI & BEP)',
    catatanMeta:
      'Status BEP di sini memasukkan bagi hasil yang belum ditransfer (akrual). Status BEP untuk fee manajemen dihitung dari bagi hasil yang sudah ditransfer sampai bulan sebelumnya saja, jadi bisa berbeda sementara.',
    skema: z
      .object({
        outlet: OUTLET.optional(),
        rinci_bulan: z.boolean().optional().describe('Sertakan rincian bagi hasil per bulan (default: hanya bila satu outlet).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { outlet?: string; rinci_bulan?: boolean }) => {
      const pilih = cariOutlet(await ctx.mitra.outlets(), a.outlet)
      if (!pilih.ok) return galat(pilih.pesan)
      const bep = await ctx.mitra.bep(pilih.outlets.map((o) => o.id))
      const rinci = a.rinci_bulan ?? pilih.outlets.length === 1
      const per_outlet = pilih.outlets.map((o) => {
        const b = bep[o.id]
        if (!b) return { outlet: o.name, status_outlet: statusOutlet(o), data_investasi: false }
        return {
          outlet: o.name,
          status_outlet: statusOutlet(o),
          modal_investasi: rp(b.modalInvestasi),
          bagi_hasil_sudah_ditransfer: rp(b.danaSudahKembali),
          bagi_hasil_belum_ditransfer: rp(b.akrualBelumDitransfer),
          total_kembali: rp(b.totalDanaKembali),
          sisa_modal: rp(b.sisaModal),
          persen_kembali: Math.round(b.roiPct * 10) / 10,
          sudah_bep: b.isBep,
          bagi_hasil_aktif: b.profitSharingActive,
          ...(rinci
            ? {
                per_bulan: b.monthlyBreakdown.map((m) => ({
                  bulan: m.monthLabel,
                  laba_bersih_outlet: rp(m.netProfit),
                  bagian_mitra: rp(m.mitraShare),
                  persen_bagi_hasil_mitra: m.profitSharingPct,
                  fee_manajemen: rp(m.managementFee),
                  sudah_ditransfer: m.isTransferred,
                  bulan_selesai: m.isClosed,
                })),
              }
            : {}),
        }
      })
      const berData = per_outlet.filter((p): p is typeof p & { modal_investasi: number } => 'modal_investasi' in p)
      const total = berData.reduce(
        (s, p: any) => ({
          modal_investasi: s.modal_investasi + p.modal_investasi,
          bagi_hasil_sudah_ditransfer: s.bagi_hasil_sudah_ditransfer + p.bagi_hasil_sudah_ditransfer,
          bagi_hasil_belum_ditransfer: s.bagi_hasil_belum_ditransfer + p.bagi_hasil_belum_ditransfer,
          total_kembali: s.total_kembali + p.total_kembali,
        }),
        { modal_investasi: 0, bagi_hasil_sudah_ditransfer: 0, bagi_hasil_belum_ditransfer: 0, total_kembali: 0 },
      )
      return {
        status: 'ok',
        per_tanggal: ctx.mitra.hariIni,
        jumlah_outlet: per_outlet.length,
        jumlah_sudah_bep: berData.filter((p: any) => p.sudah_bep).length,
        total: { ...total, persen_kembali: total.modal_investasi > 0 ? Math.round((total.total_kembali / total.modal_investasi) * 1000) / 10 : 0 },
        per_outlet: [...per_outlet].sort((x: any, y: any) => (y.persen_kembali ?? -1) - (x.persen_kembali ?? -1)),
      }
    },
  },
  {
    nama: 'mitra_laba_rugi',
    domain: 'mitra',
    deskripsi:
      'Laba rugi outlet mitra untuk satu periode — angka SAMA PERSIS dengan layar Laba Rugi Mitra: omzet, potongan, HPP (termasuk markup pusat), OPEX, waste, fee manajemen, bagi hasil ke pusat (outlet sudah BEP), dan laba bersih bagian mitra, per outlet. Bulan closing memakai angka laporan closing seperti layarnya.',
    sumber: 'Laba Rugi Mitra (admin)',
    catatanMeta: 'Rumus = lib/labaRugi/hitung.ts cakupan mitra, satu sumber dengan layar Laba Rugi Mitra.',
    skema: z
      .object({
        ...zPeriode,
        outlet: OUTLET.optional(),
        jumlah_outlet: z.number().int().min(1).max(60).optional().describe('Batas baris rincian per outlet (default 40).'),
      })
      .strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (ctx: KonteksHermes, a: { periode: KodePeriode; dari?: string; sampai?: string; outlet?: string; jumlah_outlet?: number }) => {
      let p
      try {
        p = resolvePeriode(a.periode, ctx.mitra.hariIni, { dari: a.dari, sampai: a.sampai })
      } catch (e) {
        return galat(e instanceof Error ? e.message : String(e))
      }
      let outletId = 'all'
      let outletNama: string | null = null
      if (a.outlet) {
        const pilih = cariOutlet(await ctx.mitra.outlets(), a.outlet)
        if (!pilih.ok) return galat(pilih.pesan)
        if (pilih.outlets.length !== 1) return galat('Sebutkan satu outlet saja.')
        outletId = pilih.outlets[0].id
        outletNama = pilih.outlets[0].name
      }
      const input = await ctx.mitra.labaRugi({ from: p.dari, to: p.sampai, outletId })
      const h = hitungLabaRugi(input)
      return {
        status: 'ok',
        ...susunKeluaranLabaRugi(h, {
          cakupan: 'mitra',
          outlet: outletNama,
          periode: { dari: p.dari, sampai: p.sampai, label: p.label },
          hariIni: ctx.mitra.hariIni,
          peringatan: input.auxData?.peringatan,
          batasOutlet: a.jumlah_outlet,
        }),
      }
    },
  },
]
