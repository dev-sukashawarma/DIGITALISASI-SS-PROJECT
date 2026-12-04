import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import { previousRange } from '@/lib/period'
import { hitungKpiRingkasan } from '@/lib/ringkasanBisnis/kpi'
import { ringkasGrupKas, URUTAN_GRUP, type GrupKas } from '@/lib/kas/saldoKasPusat'
import { ringkasAntrean, URUTAN_JENIS_APPROVAL, AMBANG_LAMA_JAM, type JenisApproval } from '@/lib/kas/antreanApproval'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import type { KonteksFinance2 } from '../finance2/tipe'

// Domain finance tahap 2. Angka = fungsi yang sama dengan layarnya, tanpa rumus baru:
//   ringkasan_bisnis = halaman Ringkasan Bisnis (/dashboard/owner): lib/server/ringkasanBisnis.ts
//                      + rumus kartu lib/ringkasanBisnis/kpi.ts
//   kas_saldo        = kartu Rekening & Mutasi, Laporan Petty Cash, dan Hub Approval app finance
// Larangan data (pengecualian.ts): tanpa nomor/nama lokasi kas, catatan, bukti, nama orang.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const PERIODE = z
  .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
  .describe('Periode. Pakai "rentang" + dari/sampai untuk tanggal tertentu.')
const zPeriode = { periode: PERIODE, dari: TGL.optional(), sampai: TGL.optional() }
const OUTLET = z.string().min(1).max(60).describe('Nama outlet (sebagian nama boleh). Kosongkan untuk semua outlet.')

const galat = (pesan: string) => ({ status: 'galat', pesan })
const rp = (n: unknown) => Math.round(Number(n) || 0)
const f2 = (ctx: KonteksHermes) => (ctx as unknown as { finance2: KonteksFinance2 }).finance2

const LABEL_GRUP: Record<GrupKas, string> = { utama: 'Utama', bahan_baku: 'Bahan Baku', petty_cash: 'Petty Cash' }
const LABEL_JENIS: Record<JenisApproval, { kunci: string; label: string }> = {
  petty_cash: { kunci: 'pencairan_petty_cash_outlet', label: 'Pencairan petty cash outlet' },
  pengeluaran_petty_cash: { kunci: 'pengeluaran_petty_cash', label: 'Pengeluaran petty cash POS' },
  kasbon: { kunci: 'pinjaman_karyawan', label: 'Pencairan pinjaman karyawan' },
  po: { kunci: 'approval_po', label: 'Approval PO' },
  bayar_vendor: { kunci: 'bayar_vendor', label: 'Pembayaran vendor' },
  dana_kantor: { kunci: 'dana_kantor', label: 'Verifikasi dana kantor' },
  retur_vendor: { kunci: 'retur_vendor', label: 'Retur ke vendor' },
}

export const ALAT_RINGKASAN_KAS: DefinisiAlat[] = [
  {
    nama: 'ringkasan_bisnis',
    domain: 'finance',
    deskripsi:
      'Angka kartu halaman Ringkasan Bisnis (Owner Dashboard) — SAMA PERSIS dengan layarnya: omzet kotor, potongan & komisi platform, net masuk, HPP (HPP mitra sudah ber-markup pusat), waste, beban pokok, OPEX (rumus Laba Rugi bila rentang <= 62 hari), margin pasokan bahan mitra (markup pusat), pendapatan lain-lain, fee manajemen, laba bersih, jumlah order, pcs, AOV, persen naik/turun vs periode pembanding, menu terlaris, dan peringkat omzet per outlet. Default kemarin (sama dengan layar).',
    sumber: 'Ringkasan Bisnis (Owner Dashboard)',
    catatanMeta:
      'Rumus = lib/server/ringkasanBisnis.ts + lib/ringkasanBisnis/kpi.ts, satu sumber dengan halaman. "Semua outlet" termasuk SS Online, tanpa outlet tes & Persiapan.',
    skema: z
      .object({
        ...zPeriode,
        periode: PERIODE.optional().describe('Default kemarin (sama dengan layar).'),
        outlet: OUTLET.optional(),
        jumlah_outlet: z.number().int().min(1).max(60).optional().describe('Batas baris peringkat per outlet (default 40).'),
      })
      .strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (
      ctx,
      a: { periode?: KodePeriode; dari?: string; sampai?: string; outlet?: string; jumlah_outlet?: number },
    ) => {
      const f = f2(ctx)
      let p
      try {
        p = resolvePeriode(a.periode ?? 'kemarin', f.hariIni, { dari: a.dari, sampai: a.sampai })
      } catch (e) {
        return galat(e instanceof Error ? e.message : String(e))
      }
      let outletId = 'all'
      let outletNama: string | null = null
      if (a.outlet) {
        const pilih = pilihOutlet(await f.outlets(), a.outlet)
        if (!pilih.ok) return galat(pilih.pesan)
        if (pilih.outlets.length !== 1) return galat('Sebutkan satu outlet saja.')
        outletId = pilih.outlets[0].id
        outletNama = pilih.outlets[0].name
      }
      const d = await f.ringkasanBisnis({ from: p.dari, to: p.sampai, outletId })
      // Masukan kartu = persis yang diteruskan OwnerDashboardView ke KpiCards.
      const k = hitungKpiRingkasan({
        rows: d.curKpiRows || [],
        prevRows: d.prevKpiRows || [],
        menuRows: d.menuRows || [],
        prevMenuRows: d.prevMenuRows || [],
        curCogs: d.curCogs,
        prevCogs: d.prevCogs,
        curOpex: d.curOpex,
        prevOpex: d.prevOpex,
        curCogsOpex: d.curCogsOpex,
        prevCogsOpex: d.prevCogsOpex,
        curWaste: d.curWaste,
        prevWaste: d.prevWaste,
        curMarginMitra: d.curMarginMitra,
        prevMarginMitra: d.prevMarginMitra,
        curPendapatanLain: d.curPendapatanLain,
        prevPendapatanLain: d.prevPendapatanLain,
        curMgmtFee: d.curMgmtFee,
        prevMgmtFee: d.prevMgmtFee,
        pembandingLabaSepadan: d.pembandingLabaSepadan,
        cogsBreakdown: d.cogsBreakdown,
      })
      const pemb = previousRange({ from: p.dari, to: p.sampai })
      const catatan: string[] = []
      if (p.berjalan) catatan.push('Periode masih berjalan; angka hari ini bertambah sampai tutup.')
      if (d.comparisonUnavailable) catatan.push('Periode pembanding gagal dimuat; persen naik/turun tidak tersedia.')
      if (!d.opexAcuanLabaRugi) catatan.push('OPEX memakai angka ringkasan RPC (rentang > 62 hari atau acuan Laba Rugi gagal), bukan rumus Laba Rugi.')
      const batas = a.jumlah_outlet ?? 40
      const peringkat = outletId === 'all' ? d.leaderboard : []
      return {
        status: 'ok',
        periode: { dari: p.dari, sampai: p.sampai, label: p.label },
        pembanding: { dari: pemb.from, sampai: pemb.to },
        cakupan: outletNama ?? 'Semua outlet (termasuk SS Online)',
        omzet_kotor: rp(k.grossRevenue),
        potongan_dan_komisi_platform: rp(k.totalAdminFee),
        net_masuk: rp(k.netMasuk),
        hpp: rp(k.curCogs),
        waste: rp(d.curWaste),
        beban_pokok: rp(k.curBebanPokok),
        opex: rp(k.curOpex),
        opex_mengikuti_laba_rugi: d.opexAcuanLabaRugi,
        potongan_fee_manajemen_di_opex_head_office: rp(d.curHoFeeDeduction),
        margin_pasokan_bahan_mitra: rp(d.curMarginMitra),
        pendapatan_lain_lain: rp(d.curPendapatanLain),
        fee_manajemen_pusat: rp(d.curMgmtFee),
        laba_bersih: rp(k.netProfit),
        jumlah_order: k.completed,
        total_pcs: k.totalPcs,
        aov: rp(k.currentAov),
        perubahan_persen: d.comparisonUnavailable
          ? null
          : {
              omzet_kotor: k.dGross,
              beban_pokok: k.dCogs,
              opex: k.dOpex,
              pcs: k.dPcs,
              order: k.dCompleted,
              aov: k.dAov,
              laba_bersih: k.dNet,
            },
        hadiah_b1g1: { transaksi: d.buyOneGetOne?.transactions ?? 0, porsi: d.buyOneGetOne?.giftUnits ?? 0 },
        menu_terlaris: [...(d.menuRows ?? [])]
          .sort((x, y) => (Number(y.qty) || 0) - (Number(x.qty) || 0))
          .slice(0, 5)
          .map((m) => ({ menu: m.name, pcs: Number(m.qty) || 0, omzet: rp(m.revenue) })),
        ...(outletId === 'all'
          ? {
              jumlah_outlet: peringkat.length,
              per_outlet: peringkat.slice(0, batas).map((o) => ({
                outlet: o.outlet_name,
                omzet_kotor: rp(o.omzet),
                order: o.orders,
                aov: rp(o.aov),
                pcs: Number(o.total_qty) || 0,
                perubahan_omzet_persen: o.deltaPct,
              })),
            }
          : {}),
        diperbarui_pada: d.lastUpdated ?? null,
        ...(catatan.length ? { catatan: catatan.join(' ') } : {}),
      }
    },
  },
  {
    nama: 'kas_saldo',
    domain: 'finance',
    deskripsi:
      'Posisi kas saat ini: saldo kas pusat per grup (Utama, Bahan Baku, Petty Cash) sisi Bank & Tunai — sama dengan kartu halaman Mutasi kas pusat app Finance; saldo petty cash terkini per outlet — sama dengan Laporan Petty Cash; dan antrean Hub Approval (jumlah & rupiah pekerjaan yang menunggu admin finance per jenis, termasuk yang menunggu lebih dari 24 jam).',
    sumber: 'Finance: Mutasi kas pusat, Laporan Petty Cash, Hub Approval',
    catatanMeta:
      'Saldo adalah posisi terkini (bukan per periode). Sumber antrean yang gagal dibaca dilaporkan di "sumber_gagal", tidak dihitung nol.',
    skema: z
      .object({
        bagian: z
          .array(z.enum(['kas_pusat', 'kas_kecil_outlet', 'antrean_approval']))
          .min(1)
          .optional()
          .describe('Bagian yang diminta (default semua).'),
        outlet: OUTLET.optional().describe('Saring saldo petty cash ke satu outlet (sebagian nama boleh).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx, a: { bagian?: ('kas_pusat' | 'kas_kecil_outlet' | 'antrean_approval')[]; outlet?: string }) => {
      const f = f2(ctx)
      const minta = new Set(a.bagian ?? ['kas_pusat', 'kas_kecil_outlet', 'antrean_approval'])
      const [lokasi, kecil, antrean] = await Promise.all([
        minta.has('kas_pusat') ? f.kasPusat() : Promise.resolve(null),
        minta.has('kas_kecil_outlet') ? f.saldoKasKecil() : Promise.resolve(null),
        minta.has('antrean_approval') ? f.antreanApproval() : Promise.resolve(null),
      ])
      const hasil: Record<string, unknown> = { status: 'ok', per_tanggal: f.hariIni }

      if (lokasi) {
        const grup = ringkasGrupKas(lokasi)
        const hitungLabel = new Map<string, number>()
        hasil.kas_pusat = {
          per_lokasi: lokasi.map((l) => {
            const dasar = `${LABEL_GRUP[l.grup]} - ${l.jenis === 'bank' ? 'Bank' : 'Tunai'}`
            const ke = (hitungLabel.get(dasar) ?? 0) + 1
            hitungLabel.set(dasar, ke)
            return { lokasi: ke > 1 ? `${dasar} (${ke})` : dasar, grup: l.grup, jenis: l.jenis, saldo: rp(l.saldo) }
          }),
          per_grup: URUTAN_GRUP.map((g) => ({
            grup: LABEL_GRUP[g],
            bank: rp(grup[g].bank),
            tunai: rp(grup[g].tunai),
            total: rp(grup[g].total),
          })),
          total: rp(lokasi.reduce((s, l) => s + l.saldo, 0)),
        }
      }

      if (kecil) {
        let baris = kecil
        if (a.outlet) {
          const pilih = pilihOutlet(
            kecil.map((o) => ({ id: o.outletId, name: o.nama, type: 'outlet' })),
            a.outlet,
          )
          if (!pilih.ok) return galat(pilih.pesan)
          const ids = new Set(pilih.outlets.map((o) => o.id))
          baris = kecil.filter((o) => ids.has(o.outletId))
        }
        const terbaca = baris.filter((o) => o.saldo !== null)
        hasil.kas_kecil_outlet = {
          jumlah_outlet: baris.length,
          total_saldo: rp(terbaca.reduce((s, o) => s + (o.saldo ?? 0), 0)),
          outlet_gagal_dibaca: baris.filter((o) => o.saldo === null).map((o) => o.nama),
          per_outlet: [...baris]
            .sort((x, y) => (x.saldo ?? Infinity) - (y.saldo ?? Infinity))
            .map((o) => ({ outlet: o.nama, saldo: o.saldo === null ? null : rp(o.saldo), shift_aktif: o.shiftAktif })),
        }
      }

      if (antrean) {
        const per = ringkasAntrean(antrean, ctx.sekarang)
        const daftar = URUTAN_JENIS_APPROVAL.map((j) => ({
          jenis: LABEL_JENIS[j].kunci,
          label: LABEL_JENIS[j].label,
          jumlah: per[j].jumlah,
          nominal: rp(per[j].nominal),
          [`lewat_${AMBANG_LAMA_JAM}_jam`]: per[j].lewat_24_jam,
          menunggu_sejak_paling_lama: per[j].menunggu_sejak_paling_lama,
        }))
        hasil.antrean_approval = {
          total_jumlah: daftar.reduce((s, x) => s + x.jumlah, 0),
          total_nominal: daftar.reduce((s, x) => s + x.nominal, 0),
          [`total_lewat_${AMBANG_LAMA_JAM}_jam`]: URUTAN_JENIS_APPROVAL.reduce((s, j) => s + per[j].lewat_24_jam, 0),
          sumber_gagal: antrean.galat.map((j) => LABEL_JENIS[j].label),
          per_jenis: daftar,
        }
      }
      return hasil
    },
  },
]
