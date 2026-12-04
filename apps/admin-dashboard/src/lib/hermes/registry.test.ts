import { ALAT_HERMES, bangunAlatMcp, type KonteksHermes } from './registry'
import { DOMAIN } from './domain'
import { polaTerlarang } from './pengecualian'
import { absensiPalsu, hrRinciPalsu } from './absensi/fixture'
import { financePalsu } from './finance/fixture'
import { stokPalsu } from './stok/fixture'
import { sistemPalsu } from './sistem/fixture'
import { reviewPalsu } from './review/fixture'
import { mitraPalsu } from './mitra/fixture'
import { finance2Palsu } from './finance2/fixture'
import { persediaanPalsu } from './persediaan/fixture'
import { hppTargetPalsu } from './hppTarget/fixture'
import { appRetailPalsu } from './appRetail/fixture'
import type { KonteksPenjualan, OutletInfo } from '@/lib/sukaBot/alat/penjualan'

const outlets: OutletInfo[] = [
  { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal', is_active: true, slug: 'empang' },
  { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra', is_active: true, slug: 'cibinong' },
  { id: 'o3', name: 'outlet tes', type: 'test', is_active: true, slug: 'tes' },
]
const penjualan: KonteksPenjualan = {
  outlets,
  hariIni: '2026-10-07',
  sekarang: new Date('2026-10-07T03:00:00Z'),
  ambilLaporan: async ({ outletIds }) => ({
    omzetKotor: 1_000_000 * outletIds.length, omzetBersih: 900_000 * outletIds.length, transaksi: 10 * outletIds.length,
    menu: [{ nama: 'Original Sapi Jumbo', qty: 5, omzet: 300_000 }],
  }),
  auditVoid: async () => ({
    rentang_hari: 1,
    total_void: 0,
    total_nilai_void: 0,
    daftar_void: [],
  }),
  statusBuka: async () => ({
    tanggal: '2026-10-07',
    total_outlet_aktif: 2,
    total_sudah_buka: 2,
    total_belum_buka: 0,
    daftar_belum_buka: [],
    daftar_sudah_buka: [
      { outlet: 'SUKA SHAWARMA EMPANG', jam_buka: '10:00' },
      { outlet: 'MITRA CIBINONG', jam_buka: '10:30' },
    ],
  }),
}
const ctx: KonteksHermes = { penjualan, absensi: absensiPalsu, hrRinci: hrRinciPalsu, finance: financePalsu, stok: stokPalsu, sistem: sistemPalsu, review: reviewPalsu, mitra: mitraPalsu, finance2: finance2Palsu, persediaan: persediaanPalsu, hppTarget: hppTargetPalsu, appRetail: appRetailPalsu, sekarang: penjualan.sekarang }

// §6 spec: pola larangan data per app ada di ./pengecualian (satu sumber, juga dipakai alat baru).

const cari = (nama: string) => bangunAlatMcp(async () => ctx).find((m) => m.nama === nama)!

describe('registry alat Hermes', () => {
  it('nama unik, domain sah, deskripsi terisi, contoh argumen lolos skema', () => {
    const nama = ALAT_HERMES.map((a) => a.nama)
    expect(new Set(nama).size).toBe(nama.length)
    for (const a of ALAT_HERMES) {
      expect(DOMAIN).toContain(a.domain)
      expect(a.deskripsi.length).toBeGreaterThan(20)
      expect(a.skema.safeParse(a.contoh).success).toBe(true)
    }
  })
  it('skema JSON tiap alat = object tanpa $schema', () => {
    for (const m of bangunAlatMcp(async () => ctx)) {
      expect(m.skemaInput.type).toBe('object')
      expect(m.skemaInput).not.toHaveProperty('$schema')
    }
  })
  it('argumen salah → ok:false dengan pesan, bukan exception', async () => {
    const r = await cari('penjualan_ringkasan').jalankan({ periode: 'kemarin_lusa' })
    expect(r.ok).toBe(false)
  })
  it('sumber data gagal → ok:false "Data tidak tersedia", bukan angka 0', async () => {
    const rusak: KonteksHermes = { ...ctx, penjualan: { ...penjualan, ambilLaporan: async () => { throw new Error('timeout') } } }
    const r = await bangunAlatMcp(async () => rusak).find((m) => m.nama === 'penjualan_ringkasan')!.jalankan({ periode: 'kemarin' })
    expect(r).toEqual({ ok: false, pesan: 'Data tidak tersedia: timeout' })
  })
  it('GERBANG §6: output setiap alat bebas data terlarang & membawa meta', async () => {
    for (const m of bangunAlatMcp(async () => ctx)) {
      const def = ALAT_HERMES.find((a) => a.nama === m.nama)!
      const r = await m.jalankan(def.contoh)
      expect(r.ok, m.nama).toBe(true)
      const teks = JSON.stringify(r)
      for (const pola of polaTerlarang(m.nama, def.domain)) expect(teks, `${m.nama} cocok ${pola}`).not.toMatch(pola)
      if (r.ok) {
        expect(typeof (r.data.meta as any).sumber).toBe('string')
        expect(['lengkap', 'sebagian']).toContain((r.data.meta as any).kelengkapan)
      }
    }
  })
  it('GERBANG §6: kasbon_ringkasan tanpa nama/id staf', async () => {
    const r = await cari('kasbon_ringkasan').jalankan({})
    expect(r.ok).toBe(true)
    const teks = JSON.stringify(r)
    for (const kata of ['Andi', 'Budi', 'Cici', 'Dedi', 'Eka', 's1', 's2', 'staff_id', 'staffId', '"nama"']) expect(teks).not.toContain(kata)
  })
  it('GERBANG §6: alat non-hr_rinci tak membocorkan gaji/kasbon per orang', async () => {
    for (const m of bangunAlatMcp(async () => ctx)) {
      const def = ALAT_HERMES.find((a) => a.nama === m.nama)!
      if (def.domain === 'hr_rinci' || m.nama === 'kasbon_ringkasan' || m.nama === 'gaji_per_outlet') continue
      const teks = JSON.stringify(await m.jalankan(def.contoh))
      expect(teks, m.nama).not.toMatch(/gaji|salary|payroll|kasbon|cash_advance/i)
    }
  })
  it('alat hr_rinci hanya berdomain hr_rinci', () => {
    for (const n of ['kasbon_daftar', 'gaji_daftar']) expect(ALAT_HERMES.find((a) => a.nama === n)!.domain).toBe('hr_rinci')
  })
  it('outlet tes tidak pernah ikut peringkat', async () => {
    const r = await cari('penjualan_peringkat_outlet').jalankan({ periode: 'kemarin' })
    expect(JSON.stringify(r)).not.toContain('outlet tes')
  })
  it('laporan_pagi_ceo mengembalikan teks template', async () => {
    const r = await cari('laporan_pagi_ceo').jalankan({ tanggal: '2026-10-06' })
    expect(r.ok && String(r.data.teks)).toContain('LAPORAN PENJUALAN HARIAN')
  })
  it('laporan_penutupan_malam mengembalikan teks template', async () => {
    const r = await cari('laporan_penutupan_malam').jalankan({ tanggal: '2026-10-07' })
    expect(r.ok && String(r.data.teks)).toContain('LAPORAN CLOSING PENJUALAN')
  })
  it('laporan_absensi_harian mengembalikan teks template', async () => {
    const r = await cari('laporan_absensi_harian').jalankan({ tanggal: '2026-10-07' })
    expect(r.ok && String(r.data.teks)).toContain('Rekap Presensi Kru')
  })
  it('stok_bahan mengembalikan data saldo dan lolos gerbang', async () => {
    const r = await cari('stok_bahan').jalankan({ bahan: 'sapi' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.bahan).toBe('SAPI')
      expect(Array.isArray(r.data.lokasi)).toBe(true)
    }
  })
  it('stok_surat_jalan mengembalikan daftar pengiriman', async () => {
    const r = await cari('stok_surat_jalan').jalankan({ status: 'dikirim' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.total).toBe(1)
    }
  })
  it('stok_opname mengembalikan riwayat opname tanpa identitas staf', async () => {
    const r = await cari('stok_opname').jalankan({ hari: 30, limit: 20 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.daftar).toEqual([{ outlet: 'SUKA SHAWARMA EMPANG', tanggal: '2026-10-06', status: 'finalized', tipe: 'harian' }])
      expect(JSON.stringify(r.data)).not.toMatch(/created_by|staff_id|nama_staf/i)
    }
  })
  it('stok_permintaan_bahan mengembalikan status ringkas tanpa catatan atau identitas', async () => {
    const r = await cari('stok_permintaan_bahan').jalankan({ hari: 30, limit: 20 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.daftar).toEqual([{ outlet: 'SUKA SHAWARMA EMPANG', tanggal: '2026-10-06', status: 'menunggu' }])
      expect(JSON.stringify(r.data)).not.toMatch(/catatan|dibuat_oleh|staff_id/i)
    }
  })
  // Fixture berhari-ini 7 Okt; uji November perlu "hari ini" Desember.
  const ctxDes: KonteksHermes = { ...ctx, stok: { ...stokPalsu, hariIni: '2026-12-04' }, finance: { ...financePalsu, hariIni: '2026-12-04' } }
  const cariDes = (nama: string) => bangunAlatMcp(async () => ctxDes).find((m) => m.nama === nama)!
  it('stok_waste_periode mengembalikan waste per outlet untuk rentang tanggal', async () => {
    const r = await cariDes('stok_waste_periode').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.dari).toBe('2026-11-01')
      expect(r.data.total_nilai_waste).toBe(150000)
    }
  })
  it('mitra_management_fee: hanya outlet mitra, 3% omzet kotor bila belum BEP', async () => {
    const r = await cariDes('mitra_management_fee').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.per_outlet).toEqual([
        { outlet: 'MITRA CIBINONG', status_bep: 'belum_bep', fee_persen: 3, omzet_kotor: 1_000_000, management_fee: 30_000 },
      ])
      expect(r.data.total_management_fee).toBe(30_000)
    }
  })
  it('mitra_management_fee periode closing memakai angka closing Laba Rugi Mitra', async () => {
    const r = await cariDes('mitra_management_fee').jalankan({ periode: 'rentang', dari: '2026-10-01', sampai: '2026-10-31' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(String(r.data.catatan)).toContain('closing')
      const per = r.data.per_outlet as { management_fee: number }[]
      expect(per.length).toBeGreaterThan(0)
      // fee closing berdesimal; pembulatan per outlet boleh selisih maks 1 rupiah per outlet
      expect(Math.abs(Number(r.data.total_management_fee) - per.reduce((s, o) => s + o.management_fee, 0))).toBeLessThanOrEqual(per.length)
    }
  })
  it('GERBANG §6: gaji_per_outlet hanya agregat per outlet, tanpa nama/id staf', async () => {
    const r = await cari('gaji_per_outlet').jalankan({ periode: 'bulan_lalu' })
    expect(r.ok).toBe(true)
    const teks = JSON.stringify(r)
    for (const kata of ['Andi', 'Budi', 'Eka', 'staff_id', 'staffId', 'staffName', '"nama"', 'basic_salary', 'kasbon']) expect(teks).not.toContain(kata)
    if (r.ok) {
      expect(r.data.total_gaji).toBe(9_000_000)
      expect(String(r.data.catatan)).toContain('draft')
    }
  })
  it('stok_waste mengembalikan data waste bahan baku', async () => {
    const r = await cari('stok_waste').jalankan({ hari: 30, limit: 5 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_laporan).toBe(15)
      expect(Array.isArray(r.data.top_bahan)).toBe(true)
      // 30 hari kalender WIB termasuk hari ini (fixture hariIni 2026-10-07)
      expect(r.data.periode).toEqual({ dari: '2026-09-08', sampai: '2026-10-07' })
      expect(r.data.rentang_hari).toBe(30)
    }
  })
  it('stok_waste menerima periode dari/sampai dan menolak rentang setengah', async () => {
    const r = await cari('stok_waste').jalankan({ dari: '2026-09-01', sampai: '2026-09-30' })
    expect(r.ok && r.data.periode).toEqual({ dari: '2026-09-01', sampai: '2026-09-30' })
    expect(r.ok && r.data.rentang_hari).toBe(30)
    const g = await cari('stok_waste').jalankan({ dari: '2026-09-01' })
    expect(g.ok).toBe(false)
  })
  it('laba_rugi memakai rumus layar Laba Rugi (hitungLabaRugi)', async () => {
    const r = await cari('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-08-01', sampai: '2026-08-31' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.periode).toMatchObject({ dari: '2026-08-01', sampai: '2026-08-31' })
      expect(r.data.cakupan).toBe('global')
      expect(r.data.ringkasan).toMatchObject({
        omzet_kotor: 1_050_000,
        potongan_dan_komisi_platform: 50_000,
        hpp: 400_000,
        laba_kotor: 600_000,
        opex_outlet: { total: 100_000, kas_kecil: 100_000 },
        waste: 10_000,
        laba_bersih_outlet: 490_000,
        laba_perusahaan: 490_000,
        laba_akhir: 490_000,
      })
      expect(r.data.per_outlet).toEqual([
        expect.objectContaining({ outlet: 'SUKA SHAWARMA EMPANG', mitra: false, laba_bersih: 490_000 }),
      ])
    }
  })
  it('laba_rugi satu outlet otomatis pindah ke cakupan internal/mitra', async () => {
    const r = await cari('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-08-01', sampai: '2026-08-31', outlet: 'empang' })
    expect(r.ok && r.data.cakupan).toBe('internal')
    expect(r.ok && r.data.outlet).toBe('SUKA SHAWARMA EMPANG')
    expect(r.ok && (r.data.ringkasan as any).laba_akhir).toBe(490_000)
    const g = await cari('laba_rugi').jalankan({ periode: 'bulan_lalu', outlet: 'tidak-ada' })
    expect(g.ok).toBe(false)
  })
  it('laba_rugi cakupan mitra: tanpa Laba Perusahaan/OPEX Head Office, label sesuai', async () => {
    const r = await cariDes('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30', cakupan: 'mitra' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      const k = r.data.ringkasan as Record<string, unknown>
      expect(k).not.toHaveProperty('laba_perusahaan')
      expect(k).not.toHaveProperty('opex_head_office')
      expect(k).not.toHaveProperty('fee_manajemen_diterima_pusat')
      expect(k.fee_manajemen_dibayar_mitra).toBe(30_000)
      expect(String(k.arti_laba_akhir)).toContain('outlet mitra')
      expect(String(k.arti_laba_akhir)).not.toContain('Laba Perusahaan')
      expect(k.laba_akhir).toBe(k.laba_bersih_outlet)
    }
  })
  it('laba_rugi cakupan internal tidak memuat pos sisi mitra', async () => {
    const r = await cari('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-08-01', sampai: '2026-08-31', cakupan: 'internal' })
    expect(r.ok).toBe(true)
    if (r.ok) {
      const k = r.data.ringkasan as Record<string, unknown>
      expect(k).not.toHaveProperty('fee_manajemen_dibayar_mitra')
      expect(k).not.toHaveProperty('bagi_hasil_ke_pusat')
      expect(String(k.arti_laba_akhir)).toContain('Laba Perusahaan')
    }
  })
  it('mitra_roi_bep: angka kartu ROI/BEP, outlet tanpa investasi ditandai', async () => {
    const r = await cari('mitra_roi_bep').jalankan({})
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.jumlah_outlet).toBe(2)
      expect(r.data.jumlah_sudah_bep).toBe(1)
      expect(r.data.per_outlet).toEqual([
        expect.objectContaining({ outlet: 'MITRA CIBINONG', status_outlet: 'aktif', modal_investasi: 125_000_000, total_kembali: 135_000_000, persen_kembali: 108, sudah_bep: true }),
        { outlet: 'MITRA CONDET', status_outlet: 'persiapan', data_investasi: false },
      ])
      expect((r.data.per_outlet as any[])[0]).not.toHaveProperty('per_bulan')
    }
    const satu = await cari('mitra_roi_bep').jalankan({ outlet: 'cibinong' })
    expect(satu.ok && (satu.data.per_outlet as any[])[0].per_bulan).toHaveLength(2)
  })
  it('mitra_laba_rugi = laba_rugi cakupan mitra', async () => {
    const a = await cariDes('mitra_laba_rugi').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30' })
    const b = await cariDes('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30', cakupan: 'mitra' })
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) {
      expect(a.data.ringkasan).toEqual(b.data.ringkasan)
      expect(a.data.per_outlet).toEqual(b.data.per_outlet)
    }
    const g = await cari('mitra_laba_rugi').jalankan({ periode: 'bulan_lalu', outlet: 'empang' })
    expect(g.ok).toBe(false)
  })
  it('meta.kelengkapan: catatan kosong ([]) = lengkap, catatan berisi = sebagian', async () => {
    const nov = await cariDes('mitra_laba_rugi').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30' })
    expect(nov.ok).toBe(true)
    if (nov.ok) {
      expect(nov.data.catatan).toEqual([])
      expect((nov.data.meta as any).kelengkapan).toBe('lengkap')
    }
    const okt = await cariDes('mitra_management_fee').jalankan({ periode: 'rentang', dari: '2026-10-01', sampai: '2026-10-31' })
    expect(okt.ok && String(okt.data.catatan)).toContain('closing')
    expect(okt.ok && (okt.data.meta as any).kelengkapan).toBe('sebagian')
  })
  it('periode September 2026 cakupan mitra memberi catatan closing resmi', async () => {
    for (const [nama, arg] of [
      ['mitra_laba_rugi', {}],
      ['laba_rugi', { cakupan: 'mitra' }],
      ['mitra_management_fee', {}],
    ] as const) {
      const r = await cariDes(nama).jalankan({ periode: 'rentang', dari: '2026-09-01', sampai: '2026-09-30', ...arg })
      expect(r.ok).toBe(true)
      expect(JSON.stringify(r)).toContain('mitra_roi_bep')
    }
    const internal = await cariDes('laba_rugi').jalankan({ periode: 'rentang', dari: '2026-09-01', sampai: '2026-09-30', cakupan: 'internal' })
    expect(JSON.stringify(internal)).not.toContain('mitra_roi_bep')
    const nov = await cariDes('mitra_laba_rugi').jalankan({ periode: 'rentang', dari: '2026-11-01', sampai: '2026-11-30' })
    expect(JSON.stringify(nov)).not.toContain('mitra_roi_bep')
  })
  it('penjualan_void mengembalikan data pembatalan transaksi POS', async () => {
    const r = await cari('penjualan_void').jalankan({ hari: 1, limit: 10 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_void).toBe(0)
    }
  })
  it('penjualan_status_buka mengembalikan status operasional shift cabang', async () => {
    const r = await cari('penjualan_status_buka').jalankan({})
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_sudah_buka).toBe(2)
      expect(Array.isArray(r.data.daftar_sudah_buka)).toBe(true)
    }
  })
  it('sistem_status mengembalikan status operasional sistem', async () => {
    const r = await cari('sistem_status').jalankan({})
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.database).toBe('terhubung')
      expect(r.data.modul_aktif).toContain('review')
    }
  })
  it('review_ranking_outlet mengembalikan ranking rating cabang Google Maps', async () => {
    const r = await cari('review_ranking_outlet').jalankan({})
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_outlet).toBe(3)
      expect(Array.isArray(r.data.peringkat)).toBe(true)
      expect((r.data.peringkat as any[])[0].outlet).toBe('SUKA SHAWARMA EMPANG')
    }
  })
  it('review_negatif_terbaru mengembalikan daftar keluhan pelanggan', async () => {
    const r = await cari('review_negatif_terbaru').jalankan({ limit: 5 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_ulasan_negatif).toBe(2)
      expect(Array.isArray(r.data.daftar_ulasan)).toBe(true)
      expect((r.data.daftar_ulasan as any[])[0].reviewer).toBe('Dewi Lestari')
    }
  })
  it('review_sentimen_ringkasan mengembalikan persentase dan topik keluhan', async () => {
    const r = await cari('review_sentimen_ringkasan').jalankan({ rentang_hari: 30 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_ulasan).toBe(4)
      expect((r.data.sentimen as any).positif.persen).toBeGreaterThan(0)
      expect(Array.isArray(r.data.topik_keluhan_utama)).toBe(true)
    }
  })
  it('review_alert_aktif mengembalikan daftar alert ulasan aktif', async () => {
    const r = await cari('review_alert_aktif').jalankan({})
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.status).toBe('ok')
      expect(r.data.total_alert_aktif).toBe(2)
      expect(Array.isArray(r.data.daftar_alert)).toBe(true)
    }
  })
})
