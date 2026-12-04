import { z } from 'zod'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import { rentangWibIso, idMenuHabisAplikasi } from '@/lib/appRetail/muatData'
import { tertahan } from '@/lib/appRetail/pesananTertahan'
import { statusOutlet, pesanStatus } from '@/lib/appRetail/jamBuka'
import { periksaKesiapanOutlet, PERINGATAN_NOL_MENU } from '@/lib/appRetail/kesiapanOutlet'
import { kalimatSyarat, statusVoucher, LABEL_JENIS, LABEL_STATUS, type StatusVoucher } from '@/lib/appRetail/voucher'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import type { KonteksAppRetail, OutletNama } from '../appRetail/tipe'

// Domain app_retail (kanal SukaShawarma APP). Angka mengikuti layar App Retail
// admin-dashboard (/dashboard/app-retail/*) — kueri lewat lib/appRetail/muatData.ts,
// aturan lewat lib/appRetail/* yang sama dengan layarnya. Tidak ada rumus baru.
//
// Larangan data (pengecualian.ts, domain app_retail + PELANGGAN): tidak ada nama/
// nomor/alamat pelanggan, tidak ada isi kolom catatan/alasan tutup sementara,
// kode voucher rahasia selalu disembunyikan.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const zPeriode = {
  periode: z
    .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
    .optional()
    .describe('Periode (default hari_ini). Pakai "rentang" + dari/sampai untuk tanggal tertentu.'),
  dari: TGL.optional(),
  sampai: TGL.optional(),
}
const OUTLET = z.string().min(1).max(60).describe('Nama outlet (sebagian nama boleh). Kosongkan untuk semua.')
const galat = (pesan: string) => ({ status: 'galat', pesan })
const rp = (n: number) => Math.round(Number(n) || 0)
const ar = (ctx: KonteksHermes) => (ctx as unknown as { appRetail: KonteksAppRetail }).appRetail

const WIB_MS = 7 * 60 * 60 * 1000
/** 'YYYY-MM-DD HH:MM' WIB. */
function waktuWib(iso: string | Date | null | undefined): string | null {
  if (!iso) return null
  const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime()
  if (!Number.isFinite(t)) return null
  const w = new Date(t + WIB_MS).toISOString()
  return `${w.slice(0, 10)} ${w.slice(11, 16)}`
}

function periodeDari(a: { periode?: KodePeriode; dari?: string; sampai?: string }, hariIni: string) {
  return resolvePeriode(a.periode ?? 'hari_ini', hariIni, { dari: a.dari, sampai: a.sampai })
}

function petaNama(outlets: OutletNama[]) {
  const m = new Map(outlets.map((o) => [o.id, o]))
  return {
    nama: (id: string) => m.get(id)?.name ?? '(outlet tidak dikenal)',
    tes: (id: string) => m.get(id)?.type === 'test',
  }
}

/** Sembunyikan kode voucher rahasia di mana pun ia muncul dalam teks. */
function sembunyikanKode(teks: string, kode: string | null): string {
  if (!kode) return teks
  return teks.replace(new RegExp(kode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '***')
}

const STATUS_VOUCHER = ['aktif', 'terjadwal', 'berakhir', 'nonaktif', 'kuota_habis'] as const

export const ALAT_APP_RETAIL: DefinisiAlat[] = [
  {
    nama: 'app_retail_ringkasan',
    domain: 'app_retail',
    deskripsi:
      'Ringkasan kanal aplikasi pelanggan SukaShawarma APP (angka SAMA dengan halaman App Retail di admin): jumlah menu yang tayang di aplikasi, jumlah outlet yang melayani aplikasi, dan jumlah pesanan aplikasi pada periode (default hari ini).',
    sumber: 'App Retail › Ringkasan (admin)',
    catatanMeta:
      'Menu tayang & outlet melayani = keadaan saat ini (tidak bergantung periode). Jumlah pesanan = orders.source=app sesuai kartu layar; nilai rupiah ada di app_retail_pesanan.',
    skema: z.object({ ...zPeriode }).strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { periode?: KodePeriode; dari?: string; sampai?: string }) => {
      const k = ar(ctx)
      let p
      try {
        p = periodeDari(a, k.hariIni)
      } catch (e) {
        return galat(e instanceof Error ? e.message : String(e))
      }
      const r = await k.ringkasan(rentangWibIso(p.dari, p.sampai))
      const gagal = Object.entries({ menu_tayang: r.menuTayang, outlet_melayani: r.outletMelayani, pesanan: r.pesanan })
        .filter(([, v]) => v === null)
        .map(([n]) => n)
      return {
        status: 'ok',
        periode: { dari: p.dari, sampai: p.sampai, label: p.label },
        menu_tayang_di_aplikasi: r.menuTayang,
        outlet_melayani_aplikasi: r.outletMelayani,
        pesanan_aplikasi: r.pesanan,
        ...(gagal.length ? { catatan: `Gagal dibaca (bukan nol): ${gagal.join(', ')}` } : {}),
      }
    },
  },
  {
    nama: 'app_retail_pesanan',
    domain: 'app_retail',
    deskripsi:
      'Pesanan dari aplikasi pelanggan untuk satu periode (default hari ini), sama dengan halaman App Retail › Pesanan Aplikasi: jumlah & nilai per status, pesanan TERTAHAN (sudah dibayar tapi outlet belum menekan "Mulai Masak" lebih dari N menit), antrean dana yang perlu dikembalikan ke pelanggan (jumlah & nilai), dan rincian per outlet.',
    sumber: 'App Retail › Pesanan Aplikasi (admin)',
    catatanMeta:
      'Tertahan = status preparing, struk dapur belum dicetak, umur >= menit_tertahan (Pengaturan Aplikasi), dihitung terhadap waktu sekarang. Antrean "perlu dikembalikan" = keadaan saat ini, tidak dibatasi periode. Outlet tes ikut dihitung seperti di layar; total tanpa outlet tes disediakan terpisah.',
    skema: z
      .object({
        ...zPeriode,
        outlet: OUTLET.optional(),
        jumlah_daftar: z.number().int().min(1).max(50).optional().describe('Batas daftar pesanan tertahan & refund (default 20).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (
      ctx: KonteksHermes,
      a: { periode?: KodePeriode; dari?: string; sampai?: string; outlet?: string; jumlah_daftar?: number },
    ) => {
      const k = ar(ctx)
      let p
      try {
        p = periodeDari(a, k.hariIni)
      } catch (e) {
        return galat(e instanceof Error ? e.message : String(e))
      }
      const [semuaPesanan, refundSemua, menit, outlets] = await Promise.all([
        k.pesanan(rentangWibIso(p.dari, p.sampai)),
        k.refundPerlu(),
        k.menitTertahan(),
        k.namaOutlet(),
      ])
      const peta = petaNama(outlets)
      let pesanan = semuaPesanan
      let refund = refundSemua
      let outletNama: string | null = null
      if (a.outlet) {
        const kandidat = outlets.filter((o) => o.type !== 'marketplace').map((o) => ({ id: o.id, name: o.name, type: o.type ?? '' }))
        const pilih = pilihOutlet(kandidat, a.outlet)
        if (!pilih.ok) return galat(pilih.pesan)
        if (pilih.outlets.length !== 1) return galat('Sebutkan satu outlet saja.')
        const id = pilih.outlets[0].id
        outletNama = pilih.outlets[0].name
        pesanan = pesanan.filter((x) => x.outlet_id === id)
        refund = refund.filter((x) => x.outlet_id === id)
      }
      const batas = a.jumlah_daftar ?? 20
      const sekarang = k.sekarang

      const perStatus = new Map<string, { jumlah: number; nilai: number }>()
      for (const x of pesanan) {
        const s = perStatus.get(x.status) ?? { jumlah: 0, nilai: 0 }
        s.jumlah += 1
        s.nilai += Number(x.total_amount) || 0
        perStatus.set(x.status, s)
      }
      const tertahanRows = pesanan
        .filter((x) => tertahan(x, sekarang, menit))
        .sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at))

      const perOutlet = new Map<string, { jumlah: number; nilai: number; tertahan: number; refund_perlu: number; nilai_refund_perlu: number }>()
      const ambil = (id: string) => {
        let o = perOutlet.get(id)
        if (!o) perOutlet.set(id, (o = { jumlah: 0, nilai: 0, tertahan: 0, refund_perlu: 0, nilai_refund_perlu: 0 }))
        return o
      }
      for (const x of pesanan) {
        const o = ambil(x.outlet_id)
        o.jumlah += 1
        o.nilai += Number(x.total_amount) || 0
      }
      for (const x of tertahanRows) ambil(x.outlet_id).tertahan += 1
      for (const r of refund) {
        const o = ambil(r.outlet_id)
        o.refund_perlu += 1
        o.nilai_refund_perlu += r.nominal
      }

      const total = { jumlah: pesanan.length, nilai: rp(pesanan.reduce((s, x) => s + (Number(x.total_amount) || 0), 0)) }
      const nonTes = pesanan.filter((x) => !peta.tes(x.outlet_id))
      return {
        status: 'ok',
        periode: { dari: p.dari, sampai: p.sampai, label: p.label },
        per_waktu: waktuWib(sekarang),
        ...(outletNama ? { outlet: outletNama } : {}),
        total_pesanan: total,
        total_tanpa_outlet_tes: { jumlah: nonTes.length, nilai: rp(nonTes.reduce((s, x) => s + (Number(x.total_amount) || 0), 0)) },
        per_status: [...perStatus.entries()]
          .map(([status, s]) => ({ status, jumlah: s.jumlah, nilai: rp(s.nilai) }))
          .sort((x, y) => y.jumlah - x.jumlah),
        tertahan: {
          batas_menit: menit,
          jumlah: tertahanRows.length,
          nilai: rp(tertahanRows.reduce((s, x) => s + (Number(x.total_amount) || 0), 0)),
          daftar: tertahanRows.slice(0, batas).map((x) => ({
            no_pesanan: x.order_number,
            outlet: peta.nama(x.outlet_id),
            masuk: waktuWib(x.created_at),
            menit_menunggu: Math.floor((sekarang.getTime() - Date.parse(x.created_at)) / 60_000),
            nilai: rp(x.total_amount),
          })),
        },
        perlu_dikembalikan: {
          keterangan: 'Antrean saat ini (pesanan aplikasi dibatalkan setelah dibayar), tidak dibatasi periode.',
          jumlah: refund.length,
          nilai: rp(refund.reduce((s, r) => s + r.nominal, 0)),
          daftar: refund.slice(0, batas).map((r) => ({
            no_pesanan: r.order_number,
            outlet: peta.nama(r.outlet_id),
            dibatalkan: waktuWib(r.dibuat_pada),
            nilai: rp(r.nominal),
          })),
        },
        per_outlet: [...perOutlet.entries()]
          .map(([id, o]) => ({
            outlet: peta.nama(id),
            ...(peta.tes(id) ? { outlet_tes: true } : {}),
            jumlah: o.jumlah,
            nilai: rp(o.nilai),
            tertahan: o.tertahan,
            perlu_dikembalikan: o.refund_perlu,
            nilai_perlu_dikembalikan: rp(o.nilai_refund_perlu),
          }))
          .sort((x, y) => y.nilai - x.nilai || y.perlu_dikembalikan - x.perlu_dikembalikan),
      }
    },
  },
  {
    nama: 'app_retail_outlet',
    domain: 'app_retail',
    deskripsi:
      'Status outlet di aplikasi pelanggan SAAT INI (sama dengan halaman App Retail › Outlet Aplikasi): melayani aplikasi atau tidak, bisa dipesan sekarang atau tidak (belum buka, sudah tutup, lewat batas pesanan terakhir, tutup sementara, nonaktif), jam buka, dan jumlah menu aplikasi yang ditandai habis per outlet.',
    sumber: 'App Retail › Outlet Aplikasi (admin)',
    catatanMeta:
      'Aturan bisa-pesan = lib/appRetail/jamBuka.ts (salinan identik retail-gateway). Menu habis = kiosk_settings yang sama dengan POS; outlet tanpa daftar sendiri mewarisi daftar PUSAT. Outlet tes tidak disaring, sama dengan layar.',
    skema: z
      .object({
        outlet: OUTLET.optional(),
        semua: z.boolean().optional().describe('Sertakan juga outlet yang tidak melayani aplikasi (default: hanya yang melayani).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { outlet?: string; semua?: boolean }) => {
      const k = ar(ctx)
      const d = await k.outletApp()
      const sekarang = k.sekarang
      let daftar = d.outlets
      if (a.outlet) {
        const pilih = pilihOutlet(daftar.map((o) => ({ id: o.id, name: o.name, type: o.type ?? '' })), a.outlet)
        if (!pilih.ok) return galat(pilih.pesan)
        const ids = new Set(pilih.outlets.map((o) => o.id))
        daftar = daftar.filter((o) => ids.has(o.id))
      } else if (!a.semua) {
        daftar = daftar.filter((o) => o.app_enabled)
      }
      const namaMenu = new Map(d.menuAplikasi.map((m) => [m.id, m.name]))
      const tutupSemua = d.tutupAktif.find((t) => t.outlet_id === null)

      const baris = daftar.map((o) => {
        const kesiapan = periksaKesiapanOutlet(o, d.jumlahMenuTayang ?? 0)
        const peringatan =
          d.jumlahMenuTayang === null ? kesiapan.peringatan.filter((x) => x !== PERINGATAN_NOL_MENU) : kesiapan.peringatan
        const tutupOutlet = d.tutupAktif.filter((t) => t.outlet_id === o.id || t.outlet_id === null)
        const habis = idMenuHabisAplikasi(d.daftarHabis, o.id, d.menuAplikasi)
        const jam = `${o.open_hour?.slice(0, 5) ?? '—'}–${o.close_hour?.slice(0, 5) ?? '—'}`
        const dasar = {
          outlet: o.name,
          jenis: o.type,
          aktif: o.is_active,
          melayani_aplikasi: o.app_enabled,
          jam_buka: jam,
          menu_habis: habis.length,
          ...(habis.length ? { menu_habis_nama: habis.map((id) => namaMenu.get(id) ?? '(menu)') } : {}),
          ...(peringatan.length ? { peringatan } : {}),
        }
        if (!o.app_enabled) return { ...dasar, status_sekarang: 'tidak_tampil_di_aplikasi', bisa_pesan: false }
        const s = statusOutlet({
          sekarang,
          openHour: o.open_hour ?? null,
          closeHour: o.close_hour ?? null,
          isActive: o.is_active,
          menitPesanTerakhir: d.menitPesanTerakhir,
          tutupSementara: tutupOutlet.map((t) => ({ sampai: new Date(t.sampai), alasan: t.alasan })),
        })
        return {
          ...dasar,
          status_sekarang: s.bisaPesan ? 'bisa_pesan' : s.alasan,
          bisa_pesan: s.bisaPesan,
          // Kalimat layar TANPA isi alasan tutup sementara (teks bebas admin).
          keterangan: s.bisaPesan ? 'Bisa pesan' : pesanStatus({ ...s, alasanTutup: null }),
          ...(s.pesanTerakhir ? { pesan_terakhir: waktuWib(s.pesanTerakhir) } : {}),
          ...(s.bukaLagi ? { buka_lagi: waktuWib(s.bukaLagi) } : {}),
          ...(tutupOutlet.some((t) => t.outlet_id === o.id) ? { tutup_sementara_aktif: true } : {}),
        }
      })
      const melayani = baris.filter((b) => b.melayani_aplikasi)
      return {
        status: 'ok',
        per_waktu: waktuWib(sekarang),
        menit_pesanan_terakhir_sebelum_tutup: d.menitPesanTerakhir,
        menu_umum_tayang: d.jumlahMenuTayang,
        ...(tutupSemua ? { semua_outlet_ditutup_sampai: waktuWib(tutupSemua.sampai) } : {}),
        jumlah_outlet: baris.length,
        jumlah_melayani_aplikasi: melayani.length,
        jumlah_bisa_pesan: melayani.filter((b) => b.bisa_pesan).length,
        jumlah_tidak_bisa_pesan: melayani.filter((b) => !b.bisa_pesan).length,
        per_outlet: baris,
      }
    },
  },
  {
    nama: 'app_retail_voucher',
    domain: 'app_retail',
    deskripsi:
      'Daftar voucher aplikasi pelanggan (sama dengan halaman App Retail › Voucher Aplikasi): jenis, syarat, status (aktif/terjadwal/berakhir/nonaktif/kuota habis), jumlah terpakai (pesanan lunas), sisa kuota, dan total potongan. Kode voucher rahasia tidak pernah ditampilkan.',
    sumber: 'App Retail › Voucher Aplikasi (admin)',
    catatanMeta:
      'Terpakai & total potongan = retail.voucher_ringkasan (hanya pemakaian yang sudah lunas), sepanjang masa. Voucher berkode ditandai "kode_rahasia" dan kodenya disembunyikan.',
    skema: z
      .object({
        status: z.enum(STATUS_VOUCHER).optional().describe('Saring menurut status voucher.'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { status?: StatusVoucher }) => {
      const k = ar(ctx)
      const d = await k.voucher()
      const sekarang = k.sekarang
      const namaMenu = Object.fromEntries(d.menu.map((m) => [m.id, m.name]))
      const peta = new Map(d.ringkasan.map((r) => [r.voucher_id, r]))
      const semua = d.vouchers.map((v) => {
        const r = peta.get(v.id)
        const terpakai = Number(r?.terpakai ?? 0)
        const status = statusVoucher(v, terpakai, sekarang)
        return {
          status,
          baris: {
            nama: sembunyikanKode(v.nama, v.kode),
            akses: v.kode ? 'kode_rahasia' : 'publik',
            jenis: LABEL_JENIS[v.jenis] ?? v.jenis,
            syarat: sembunyikanKode(kalimatSyarat(v, namaMenu), v.kode),
            status: LABEL_STATUS[status],
            terpakai,
            kuota: v.kuota_total,
            sisa_kuota: v.kuota_total != null ? Math.max(0, v.kuota_total - terpakai) : null,
            total_potongan: rp(Number(r?.total_potongan ?? 0)),
            mulai: waktuWib(v.mulai),
            selesai: waktuWib(v.selesai),
          },
        }
      })
      const terpilih = a.status ? semua.filter((x) => x.status === a.status) : semua
      const hitung = Object.fromEntries(STATUS_VOUCHER.map((s) => [s, semua.filter((x) => x.status === s).length]))
      return {
        status: 'ok',
        per_waktu: waktuWib(sekarang),
        jumlah_voucher: semua.length,
        per_status: hitung,
        total_terpakai: semua.reduce((s, x) => s + x.baris.terpakai, 0),
        total_potongan: semua.reduce((s, x) => s + x.baris.total_potongan, 0),
        voucher: terpilih.map((x) => x.baris),
      }
    },
  },
]
