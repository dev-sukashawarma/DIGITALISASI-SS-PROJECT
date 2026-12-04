import { describe, it, expect } from 'vitest'
import { TIDAK_TERCATAT } from '@/lib/stok/vendorFifo'
import { kunciHarga } from './lapisanJurnal'
import { nilaiPosisiFifo } from './nilaiPosisiFifo'
import {
  gabungRincianVendor,
  potongBarisMasukTolak,
  rincianVendorPosisiFifo,
  susunLapisanVendor,
  type BarisMasukVendor,
} from './vendorPosisiFifo'

const O = 'outlet-cibinong'
const B = 'ayam'

describe('susunLapisanVendor', () => {
  const efektif = new Map([
    [kunciHarga(O, B, '2026-11-01'), { harga: 51.5, perkiraan: false }],
    [kunciHarga(O, B, '2026-11-04'), { harga: 51.5, perkiraan: false }],
    [kunciHarga(O, B, '2026-11-16'), { harga: 49.5, perkiraan: false }],
  ])

  it('menandai harga SJ dengan dariSj=true dan transfer tanpa SJ dengan harga efektif + dariSj=false', () => {
    const l = susunLapisanVendor(
      [
        {
          qty: 40000,
          created_at: '2026-11-01T16:26:59+07:00',
          outlet_id: O,
          bahan_baku_id: B,
          hargaSjKecil: 51.5,
          vendor: 'PT Meyer Proteindo Prakarsa',
        },
        {
          qty: 6000,
          created_at: '2026-11-04T20:29:29+07:00',
          outlet_id: O,
          bahan_baku_id: B,
          hargaSjKecil: null,
          vendor: null,
        },
      ],
      efektif
    )

    expect(l).toEqual([
      { qty: 40000, hargaKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa', dariSj: true },
      { qty: 6000, hargaKecil: 51.5, vendor: null, dariSj: false },
    ])
  })
})

describe('rincianVendorPosisiFifo', () => {
  it('kasus nyata Cibinong Nov AYAM: total vendor masuk & pakai cocok eksak dengan qty & Rp kartu', () => {
    const efektif = new Map([
      [kunciHarga(O, B, '2026-10-29'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-01'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-04'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-07'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-09'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-12'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-15'), { harga: 51.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-16'), { harga: 49.5, perkiraan: false }],
      [kunciHarga(O, B, '2026-11-30'), { harga: 49.5, perkiraan: false }],
    ])

    const barisAwal = [
      {
        qty: 20000,
        created_at: '2026-10-29T15:45:21+07:00',
        outlet_id: O,
        bahan_baku_id: B,
        hargaSjKecil: 51.5,
        vendor: 'PT Meyer Proteindo Prakarsa',
      },
    ]
    const barisMasuk = [
      { qty: 40000, created_at: '2026-11-01T16:26:59+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa' },
      { qty: 6000, created_at: '2026-11-04T20:29:29+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: null, vendor: null },
      { qty: 20000, created_at: '2026-11-07T16:44:19+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa' },
      { qty: 20000, created_at: '2026-11-09T15:36:08+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa' },
      { qty: 20000, created_at: '2026-11-12T15:39:50+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa' },
      { qty: 6000, created_at: '2026-11-15T14:55:38+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 51.5, vendor: 'PT Meyer Proteindo Prakarsa' },
      { qty: 152440, created_at: '2026-11-16T16:43:24+07:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 49.5, vendor: 'PT Meyer Proteindo Prakarsa' },
    ]

    const lapisanAwal = susunLapisanVendor(barisAwal, efektif)
    const lapisanMasuk = susunLapisanVendor(barisMasuk, efektif)

    const posisi = {
      saldoAwal: 4340,
      masuk: 264440,
      pakai: 122130,
      waste: 1316,
      mutasiLain: -6000,
      fisik: 41088,
      tolakQty: 0,
      hargaCadangan: 49.5,
    }

    const nilai = nilaiPosisiFifo({
      ...posisi,
      lapisanAwalTerbaruDulu: lapisanAwal,
      lapisanMasuk,
    })
    const vendor = rincianVendorPosisiFifo({
      ...posisi,
      lapisanAwalTerbaruDulu: lapisanAwal,
      lapisanMasuk,
    })

    // Masuk: PT Meyer 258.440 g (SJ) + Vendor tidak tercatat 6.000 g @Rp 51.500/kg (bukan SJ, bukan master 49.500)
    const masukMeyer = vendor.masuk.get('PT Meyer Proteindo Prakarsa')!
    const masukLain = vendor.masuk.get(TIDAK_TERCATAT)!
    expect(masukMeyer.qty).toBe(258440)
    expect(masukMeyer.dariSj).toBe(true)
    expect(masukLain.qty).toBe(6000)
    expect(masukLain.dariSj).toBe(false)
    expect(masukLain.nilai / masukLain.qty).toBeCloseTo(51.5, 6)
    expect(Math.round(masukMeyer.nilai + masukLain.nilai)).toBe(nilai.masukRp)

    // Pakai: total qty vendor === pakai_qty neto (122.130 g), total nilai === pakai_rp (Rp 6.264.964)
    const totalPakaiQty = [...vendor.pakai.values()].reduce((s, v) => s + v.qty, 0)
    const totalPakaiNilai = [...vendor.pakai.values()].reduce((s, v) => s + v.nilai, 0)
    expect(totalPakaiQty).toBeCloseTo(122130, 6)
    expect(Math.round(totalPakaiNilai)).toBe(nilai.pakaiRp)
    expect(vendor.pakai.get(TIDAK_TERCATAT)!.dariSj).toBe(false)
    expect(vendor.pakai.get(TIDAK_TERCATAT)!.nilai / vendor.pakai.get(TIDAK_TERCATAT)!.qty).toBeCloseTo(51.5, 6)
  })

  it('penolakan drop-ship mengurangi vendor masuk dari lapisan terbaru', () => {
    const r = rincianVendorPosisiFifo({
      saldoAwal: 0,
      pakai: 0,
      waste: 0,
      mutasiLain: 0,
      lapisanAwalTerbaruDulu: [],
      lapisanMasuk: [
        { qty: 1000, hargaKecil: 50, vendor: 'Vendor A', dariSj: true },
        { qty: 500, hargaKecil: 60, vendor: 'Vendor B', dariSj: true },
      ],
      tolakQty: 500,
      hargaCadangan: 50,
    })
    expect(r.masuk.get('Vendor A')?.qty).toBe(1000)
    expect(r.masuk.has('Vendor B')).toBe(false)
    expect(r.pakai.size).toBe(0)
  })

  it('gabungRincianVendor menjumlahkan lintas outlet secara tertimbang', () => {
    const a = new Map([[TIDAK_TERCATAT, { qty: 1000, qtyBerharga: 1000, nilai: 50000, adaHarga: true, dariSj: false }]])
    const b = new Map([[TIDAK_TERCATAT, { qty: 1000, qtyBerharga: 1000, nilai: 60000, adaHarga: true, dariSj: true }]])
    const g = gabungRincianVendor([a, b])
    expect(g.get(TIDAK_TERCATAT)).toEqual({
      qty: 2000,
      qtyBerharga: 2000,
      nilai: 110000,
      adaHarga: true,
      dariSj: true,
    })
  })

  it('lapisan tanpa harga tidak mendilusi rata-rata harga (qtyBerharga terpisah dari qty total)', () => {
    const r = rincianVendorPosisiFifo({
      saldoAwal: 0,
      pakai: 0,
      waste: 0,
      mutasiLain: 0,
      tolakQty: 0,
      hargaCadangan: null,
      lapisanAwalTerbaruDulu: [],
      lapisanMasuk: [
        { qty: 1000, hargaKecil: 50, vendor: 'Vendor A', dariSj: true },
        { qty: 1000, hargaKecil: null, vendor: 'Vendor A', dariSj: false },
      ],
    })
    const v = r.masuk.get('Vendor A')!
    expect(v.qty).toBe(2000)
    expect(v.qtyBerharga).toBe(1000)
    expect(v.nilai / v.qtyBerharga).toBe(50)
  })

  it('potongBarisMasukTolak memotong baris yang ditolak (by ref_terima_vendor_id / kronologis), bukan kiriman sesudahnya', () => {
    const list: BarisMasukVendor[] = [
      {
        qty: 500,
        created_at: '2026-11-01T10:00:00+07:00',
        outlet_id: O,
        bahan_baku_id: B,
        hargaSjKecil: 50,
        vendor: 'Vendor A',
        ref_terima_vendor_id: 'tv-1',
      },
      {
        qty: 700,
        created_at: '2026-11-02T10:00:00+07:00',
        outlet_id: O,
        bahan_baku_id: B,
        hargaSjKecil: 60,
        vendor: 'Vendor B',
        ref_terima_vendor_id: 'tv-2',
      },
    ]
    potongBarisMasukTolak(list, 500, 'tv-1')
    expect(list).toHaveLength(1)
    expect(list[0].vendor).toBe('Vendor B')
    expect(list[0].qty).toBe(700)
  })
})
