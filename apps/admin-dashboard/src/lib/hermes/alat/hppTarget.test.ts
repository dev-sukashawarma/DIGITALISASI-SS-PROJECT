import { describe, it, expect } from 'vitest'
import { ALAT_HPP_TARGET } from './hppTarget'
import { hppTargetPalsu } from '../hppTarget/fixture'
import { polaTerlarang } from '../pengecualian'

const alat = (nama: string) => ALAT_HPP_TARGET.find((a) => a.nama === nama)!
const jalan = (nama: string, args: Record<string, unknown> = {}) =>
  alat(nama).jalankan({ hppTarget: hppTargetPalsu } as any, alat(nama).skema.parse(args))

describe('alat hpp_menu', () => {
  it('tanpa nama: menu aktif non-arsip, urut food cost tertinggi', async () => {
    const r: any = await jalan('hpp_menu')
    expect(r.status).toBe('ok')
    expect(r.tanggal_berlaku).toBe('2026-12-04')
    expect(r.menu.map((m: any) => m.menu)).toEqual(['Shawarma Duo Combo', 'Original Ayam Jumbo', 'Original Sapi Sedang'])
  })
  it('override menang atas BOM; tanpa override pakai BOM; mitra = HPP pusat sejak Des', async () => {
    const r: any = await jalan('hpp_menu', { menu: 'ayam jumbo' })
    const k = r.menu[0].kanal[0]
    expect(k).toMatchObject({ kanal: 'OFFLINE', harga_jual: 35_000, hpp_pusat: 20_000, sumber_hpp: 'hpp_override', food_cost_persen: 57.1, laba_kotor_pusat: 15_000, hpp_mitra: 20_000 })
    const nov: any = await jalan('hpp_menu', { menu: 'ayam jumbo', tanggal: '2026-11-15' })
    expect(nov.menu[0].kanal[0].hpp_mitra).toBe(22_400) // November tetap x1,12
    const s: any = await jalan('hpp_menu', { menu: 'Original Sapi Sedang' })
    expect(s.menu[0].kanal[0]).toMatchObject({ hpp_pusat: 12_000, sumber_hpp: 'resep_bom', food_cost_persen: 48 })
  })
  it('paket memakai HPP isi dan ditandai bila belum lengkap', async () => {
    const r: any = await jalan('hpp_menu', { menu: 'combo' })
    expect(r.menu[0]).toMatchObject({ paket: true, hpp_paket_belum_lengkap: true })
    expect(r.menu[0].kanal[0].hpp_pusat).toBe(29_000)
  })
  it('sebelum 1 Okt 2026 HPP mitra = x1,10 (aturan laporan)', async () => {
    const r: any = await jalan('hpp_menu', { menu: 'ayam jumbo', tanggal: '2026-09-15' })
    expect(r.menu[0].kanal[0].hpp_mitra).toBe(22_000)
  })
  it('arsip SS Online hanya bila diminta; menu tak dikenal = galat', async () => {
    expect(((await jalan('hpp_menu', { menu: 'arsip online' })) as any).status).toBe('galat')
    expect(((await jalan('hpp_menu', { menu: 'arsip online', sertakan_arsip_ss_online: true })) as any).status).toBe('ok')
    expect(((await jalan('hpp_menu', { tanggal: '2027-01-01' })) as any).status).toBe('galat')
  })
})

describe('alat target_harian', () => {
  it('per outlet sama dengan papan, catatan hari berjalan', async () => {
    const r: any = await jalan('target_harian')
    expect(r).toMatchObject({ status: 'ok', tanggal: '2026-12-04', jumlah_outlet_bertarget: 2, jumlah_tercapai: 1 })
    expect(r.per_outlet[0]).toEqual({ outlet: 'SUKA SHAWARMA EMPANG', target: 5_000_000, omzet_kotor: 6_000_000, persen: 120, tercapai: true })
    expect(r.catatan).toBeTruthy()
  })
  it('bulan berjalan menjumlah hari bertarget; filter outlet', async () => {
    const r: any = await jalan('target_harian', { tanggal: '2026-12-03', bulan_berjalan: true, outlet: 'cibinong' })
    expect(r.catatan).toBeUndefined()
    expect(r.per_outlet).toHaveLength(1)
    expect(r.bulan_berjalan.per_outlet[0]).toEqual({ outlet: 'MITRA CIBINONG', target: 12_000_000, omzet_kotor: 6_000_000, persen: 50, hari_bertarget: 3, hari_tercapai: 0 })
    expect(((await jalan('target_harian', { outlet: 'tidak ada' })) as any).status).toBe('galat')
  })
})

describe('gerbang data terlarang', () => {
  it('keluaran kedua alat bebas pola terlarang domainnya', async () => {
    const kasus: [string, Record<string, unknown>][] = [
      ['hpp_menu', {}],
      ['hpp_menu', { menu: 'combo', sertakan_arsip_ss_online: true }],
      ['target_harian', { bulan_berjalan: true }],
    ]
    for (const [nama, args] of kasus) {
      const def = alat(nama)
      const teks = JSON.stringify({ ...(await jalan(nama, args)), catatan_meta: def.catatanMeta })
      for (const pola of polaTerlarang(nama, def.domain)) expect(teks, `${nama} cocok ${pola}`).not.toMatch(pola)
    }
  })
})
