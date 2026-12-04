import { describe, it, expect } from 'vitest'
import { ALAT_APP_RETAIL } from './appRetail'
import { appRetailPalsu } from '../appRetail/fixture'
import { polaTerlarang } from '../pengecualian'
import type { KonteksHermes } from '../registry'

const ctx = { appRetail: appRetailPalsu, sekarang: appRetailPalsu.sekarang } as unknown as KonteksHermes
const alat = (n: string) => ALAT_APP_RETAIL.find((a) => a.nama === n)!
const jalan = (n: string, a: Record<string, unknown> = {}) => alat(n).jalankan(ctx, alat(n).skema.parse(a))

describe('app_retail: definisi', () => {
  it('empat alat, semua domain app_retail, contoh lolos skema', () => {
    expect(ALAT_APP_RETAIL.map((a) => a.nama)).toEqual([
      'app_retail_ringkasan',
      'app_retail_pesanan',
      'app_retail_outlet',
      'app_retail_voucher',
    ])
    for (const a of ALAT_APP_RETAIL) {
      expect(a.domain).toBe('app_retail')
      expect(a.skema.safeParse(a.contoh).success).toBe(true)
    }
  })

  it('GERBANG: keluaran contoh + argumen lain bebas data terlarang (termasuk pola PELANGGAN)', async () => {
    const kasus: [string, Record<string, unknown>][] = [
      ...ALAT_APP_RETAIL.map((a) => [a.nama, a.contoh] as [string, Record<string, unknown>]),
      ['app_retail_outlet', { semua: true }],
      ['app_retail_pesanan', { periode: 'bulan_ini', outlet: 'cibinong' }],
      ['app_retail_voucher', { status: 'kuota_habis' }],
    ]
    for (const [nama, args] of kasus) {
      const teks = JSON.stringify(await jalan(nama, args)) + (alat(nama).catatanMeta ?? '')
      for (const pola of polaTerlarang(nama, 'app_retail')) expect(teks, `${nama} cocok ${pola}`).not.toMatch(pola)
    }
  })
})

describe('app_retail_ringkasan', () => {
  it('tiga kartu layar Ringkasan', async () => {
    const r: any = await jalan('app_retail_ringkasan')
    expect(r).toMatchObject({ status: 'ok', menu_tayang_di_aplikasi: 18, outlet_melayani_aplikasi: 21, pesanan_aplikasi: 4 })
    expect(r.periode.dari).toBe('2026-12-04')
  })
  it('rentang salah → galat, bukan exception', async () => {
    const r: any = await jalan('app_retail_ringkasan', { periode: 'rentang', dari: '2026-12-10', sampai: '2026-12-01' })
    expect(r.status).toBe('galat')
  })
})

describe('app_retail_pesanan', () => {
  it('total, per status, tertahan, refund, outlet tes dipisah', async () => {
    const r: any = await jalan('app_retail_pesanan')
    expect(r.status).toBe('ok')
    expect(r.total_pesanan).toEqual({ jumlah: 5, nilai: 185_001 })
    expect(r.total_tanpa_outlet_tes).toEqual({ jumlah: 4, nilai: 185_000 })
    expect(r.per_status.find((s: any) => s.status === 'preparing')).toEqual({ status: 'preparing', jumlah: 3, nilai: 125_000 })
    expect(r.tertahan).toMatchObject({ batas_menit: 10, jumlah: 1, nilai: 50_000 })
    expect(r.tertahan.daftar[0]).toMatchObject({ no_pesanan: 101, outlet: 'SUKA SHAWARMA EMPANG', menit_menunggu: 25 })
    expect(r.perlu_dikembalikan).toMatchObject({ jumlah: 1, nilai: 72_000 })
    expect(r.perlu_dikembalikan.daftar[0]).toMatchObject({ no_pesanan: 55, outlet: 'MITRA CIBINONG', nilai: 72_000 })
    const tes = r.per_outlet.find((o: any) => o.outlet === 'outlet tes')
    expect(tes.outlet_tes).toBe(true)
  })
  it('filter satu outlet ikut menyaring antrean refund', async () => {
    const r: any = await jalan('app_retail_pesanan', { outlet: 'empang' })
    expect(r.outlet).toBe('SUKA SHAWARMA EMPANG')
    expect(r.total_pesanan).toEqual({ jumlah: 2, nilai: 80_000 })
    expect(r.perlu_dikembalikan.jumlah).toBe(0)
  })
  it('outlet tak dikenal → galat', async () => {
    const r: any = await jalan('app_retail_pesanan', { outlet: 'zzz' })
    expect(r.status).toBe('galat')
  })
})

describe('app_retail_outlet', () => {
  it('status bisa pesan / tutup sementara / belum buka + menu habis', async () => {
    const r: any = await jalan('app_retail_outlet')
    expect(r.status).toBe('ok')
    expect(r.jumlah_outlet).toBe(3) // outlet yang tidak melayani tidak ikut secara bawaan
    expect(r.jumlah_bisa_pesan).toBe(1)
    const empang = r.per_outlet.find((o: any) => o.outlet === 'SUKA SHAWARMA EMPANG')
    expect(empang).toMatchObject({ status_sekarang: 'bisa_pesan', bisa_pesan: true, menu_habis: 1, menu_habis_nama: ['Original Sapi Jumbo'] })
    const cibinong = r.per_outlet.find((o: any) => o.outlet === 'MITRA CIBINONG')
    expect(cibinong).toMatchObject({ status_sekarang: 'tutup_sementara', bisa_pesan: false, tutup_sementara_aktif: true, buka_lagi: '2026-12-04 17:00' })
    const condet = r.per_outlet.find((o: any) => o.outlet === 'MITRA CONDET')
    expect(condet.status_sekarang).toBe('belum_buka')
  })
  it('isi alasan tutup sementara tidak pernah keluar', async () => {
    const teks = JSON.stringify(await jalan('app_retail_outlet', { semua: true }))
    expect(teks).not.toContain('Kompor')
    expect(teks).not.toContain('081234567890')
  })
  it('semua:true menyertakan outlet yang tidak tampil', async () => {
    const r: any = await jalan('app_retail_outlet', { semua: true })
    expect(r.per_outlet.find((o: any) => o.outlet === 'outlet tes').status_sekarang).toBe('tidak_tampil_di_aplikasi')
  })
})

describe('app_retail_voucher', () => {
  it('terpakai, sisa kuota, status, total potongan', async () => {
    const r: any = await jalan('app_retail_voucher')
    expect(r.jumlah_voucher).toBe(3)
    expect(r.total_terpakai).toBe(15)
    expect(r.total_potongan).toBe(111_000)
    expect(r.per_status).toMatchObject({ aktif: 1, kuota_habis: 1, nonaktif: 1 })
    const v1 = r.voucher.find((v: any) => v.nama === 'Diskon Pelanggan Baru')
    expect(v1).toMatchObject({ akses: 'publik', status: 'Aktif', terpakai: 12, kuota: 100, sisa_kuota: 88, total_potongan: 96_000 })
  })
  it('kode voucher rahasia disembunyikan, termasuk bila tertulis di nama', async () => {
    const r: any = await jalan('app_retail_voucher')
    expect(JSON.stringify(r)).not.toContain('SUKARAHASIA')
    const v2 = r.voucher.find((v: any) => v.akses === 'kode_rahasia')
    expect(v2).toMatchObject({ nama: 'Promo ***', status: 'Kuota habis', sisa_kuota: 0 })
  })
  it('saring status', async () => {
    const r: any = await jalan('app_retail_voucher', { status: 'nonaktif' })
    expect(r.voucher).toHaveLength(1)
    expect(r.voucher[0].nama).toBe('Gratis Es Teh')
  })
})
