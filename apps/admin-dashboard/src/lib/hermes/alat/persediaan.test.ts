import { describe, it, expect } from 'vitest'
import { ALAT_PERSEDIAAN } from './persediaan'
import { persediaanPalsu } from '../persediaan/fixture'
import { polaTerlarang } from '../pengecualian'
import { hargaCadanganKecil, hargaKecilWajar, selisihRpItem } from '@/lib/persediaan/selisihOpname'

const alat = (n: string) => ALAT_PERSEDIAAN.find((a) => a.nama === n)!
const jalan = (n: string, a: Record<string, unknown> = {}) =>
  alat(n).jalankan({ persediaan: persediaanPalsu } as any, alat(n).skema.parse(a))

function tanpaPelanggaran(nama: string, hasil: unknown) {
  const teks = JSON.stringify(hasil)
  for (const p of polaTerlarang(nama, 'stok')) expect(teks).not.toMatch(p)
}

describe('nilai_persediaan', () => {
  it('total pasti & belum pasti dipisah, kelompok gudang/outlet/lainnya', async () => {
    const r: any = await jalan('nilai_persediaan')
    expect(r.status).toBe('ok')
    expect(r.total).toEqual({
      nilai_pasti: 9_050_000,
      nilai_belum_pasti: 200_000,
      nilai_pasti_plus_belum_pasti: 9_250_000,
      batas_bawah: 9_150_000,
      batas_atas: 9_450_000,
      baris_belum_pasti: 1,
      baris_belum_bisa_dinilai: 1,
    })
    expect(r.kelompok.gudang).toEqual({ nilai: 8_000_000, jumlah_lokasi: 1 })
    expect(r.kelompok.outlet).toEqual({ nilai: 1_200_000, jumlah_lokasi: 2 })
    expect(r.kelompok.lainnya).toEqual({ nilai: 50_000, lokasi: ['KANTOR PUSAT'] })
    expect(r.per_lokasi[0].lokasi).toBe('GUDANG PUSAT (HQ)')
    expect(r.bahan_terbesar[0]).toEqual({ bahan: 'SAPI', nilai: 6_000_000, jumlah_lokasi: 2, baris_belum_pasti: 0 })
    tanpaPelanggaran('nilai_persediaan', r)
  })

  it('filter satu outlet: rincian bahan lokasi itu', async () => {
    const r: any = await jalan('nilai_persediaan', { outlet: 'empang' })
    expect(r.status).toBe('ok')
    expect(r.total.nilai_pasti).toBe(1_000_000)
    expect(r.bahan_terbesar[0]).toMatchObject({ bahan: 'SAPI', jumlah: 2.5, satuan: 'Kg', status_nilai: 'pasti' })
    expect(r.bahan_terbesar[1]).toMatchObject({ bahan: 'FOIL', jumlah: null, nilai_antara: [100_000, 400_000] })
    tanpaPelanggaran('nilai_persediaan', r)
  })

  it('outlet tak dikenal = galat', async () => {
    const r: any = await jalan('nilai_persediaan', { outlet: 'antah berantah' })
    expect(r.status).toBe('galat')
  })
})

describe('stok_opname_selisih', () => {
  it('total negatif/positif, per outlet, bahan teratas', async () => {
    const r: any = await jalan('stok_opname_selisih', { periode: 'bulan_lalu' })
    expect(r.status).toBe('ok')
    expect(r.periode).toMatchObject({ dari: '2026-11-01', sampai: '2026-11-30' })
    expect(r.jumlah_opname).toBe(3)
    expect(r.total).toEqual({
      selisih_bersih_rp: -59_000,
      selisih_negatif_rp: -62_000,
      selisih_positif_rp: 3_000,
      jumlah_item_berselisih: 4,
      item_harga_perkiraan: 1,
    })
    expect(r.per_outlet[0]).toEqual({
      outlet: 'SUKA SHAWARMA EMPANG',
      jumlah_opname: 2,
      selisih_bersih_rp: -57_000,
      selisih_negatif_rp: -60_000,
      selisih_positif_rp: 3_000,
      jumlah_item_berselisih: 3,
    })
    expect(r.bahan_kerugian_terbesar.map((b: any) => b.bahan)).toEqual(['SAPI', 'AYAM'])
    expect(r.bahan_surplus_terbesar.map((b: any) => b.bahan)).toEqual(['FOIL'])
    expect(r.item_selisih_terbesar[0]).toEqual({ outlet: 'SUKA SHAWARMA EMPANG', tanggal_opname: '2026-11-10', bahan: 'SAPI', selisih_rp: -50_000 })
    tanpaPelanggaran('stok_opname_selisih', r)
  })

  it('filter outlet', async () => {
    const r: any = await jalan('stok_opname_selisih', { periode: 'bulan_lalu', outlet: 'cibinong' })
    expect(r.jumlah_opname).toBe(1)
    expect(r.total.selisih_bersih_rp).toBe(-2_000)
  })

  it('rentang tanpa tanggal = galat', async () => {
    const r: any = await jalan('stok_opname_selisih', { periode: 'rentang' })
    expect(r.status).toBe('galat')
  })
})

describe('aturan harga selisih (salinan Jurnal Rekonsiliasi)', () => {
  it('harga efektif tak wajar (>3x master) jatuh ke master, ditandai perkiraan', () => {
    expect(hargaKecilWajar(400, 100)).toBeNull()
    expect(hargaCadanganKecil(400, 'kiriman', 100)).toEqual({ harga: 100, perkiraan: true })
    expect(hargaCadanganKecil(120, 'kiriman', 100)).toEqual({ harga: 120, perkiraan: false })
    expect(hargaCadanganKecil(120, 'master_sekarang', 100)).toEqual({ harga: 120, perkiraan: true })
    expect(hargaCadanganKecil(null, null, 0)).toEqual({ harga: null, perkiraan: true })
  })
  it('selisih Rp dibulatkan per item, harga kosong = 0', () => {
    expect(selisihRpItem(-3, 10.4)).toBe(-31)
    expect(selisihRpItem(5, null)).toBe(0)
  })
})
