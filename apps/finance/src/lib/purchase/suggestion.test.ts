import { describe, it, expect } from 'vitest'
import {
  apakahButuhPo,
  DEFAULT_BUFFER_PER_KATEGORI,
  getTargetBufferHari,
  hitungPerluDibeliItem,
  hitungRentangPeriodeWib,
  ringkasPerluDibeli,
  urutkanPerluDibeli,
  type BahanPerluDibeliRaw,
} from './suggestion'

const makeRaw = (overrides: Partial<BahanPerluDibeliRaw>): BahanPerluDibeliRaw => ({
  bahan_baku_id: 'b1',
  nama: 'AYAM',
  kategori: 'FOOD & BEVERAGE',
  satuan: 'Kg',
  satuan_tengah: null,
  faktor_tengah: null,
  satuan_kecil: 'Gram',
  faktor_tampilan: 1000,
  harga_beli_master: 49500,
  stok_hq_besar: 304.5,
  threshold_min_besar: 200,
  is_threshold_hq_override: true,
  in_transit_besar: 80,
  keluar_hq_besar: 411,
  rata_keluar_harian_besar: 137,
  po_berjalan_besar: 41,
  po_menunggu_approval_besar: 0,
  permintaan_pending_besar: 0,
  ada_opname_hq: true,
  tanggal_opname_terakhir: '2026-12-02',
  ...overrides,
})

describe('purchase/suggestion (selaras Siklus Gudang HQ)', () => {
  it('menghitung kasus AYAM secara persis sama dengan Siklus Gudang HQ (7 hari seragam)', () => {
    // 137 Kg/hr × 7 hr = 959 Kg; 959 - 304.5 - 41 = 613.5 Kg; tahan = 304.5 / 137 = 2.2 hr (< 3 -> KRITIS_PO)
    const res = hitungPerluDibeliItem(makeRaw({}), { modeBuffer: 'seragam', targetHariGlobal: 7 })
    expect(res.ketahanan_hari).toBe(2.2)
    expect(res.kebutuhan_target_besar).toBe(959)
    expect(res.qty_saran).toBe(613.5)
    expect(res.estimasi_po_rp).toBe(Math.round(613.5 * 49500))
    expect(res.status_stok).toBe('KRITIS_PO')
    expect(res.tingkat).toBe('mendesak')
    expect(apakahButuhPo(res)).toBe(true)
  })

  it('menandai RENCANA_PO dengan qty_saran = 0 bila PO berjalan sudah menutup target buffer (kasus SAPI)', () => {
    // SAPI: stok 334 Blok, keluar 236 / 3 = 78.67 Blok/hr -> tahan 4.2 hr (<= 7 hr -> RENCANA_PO)
    // PO berjalan 250 Blok -> 550.69 - 334 - 250 = 0
    const res = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'sapi',
        nama: 'SAPI',
        satuan: 'Blok',
        harga_beli_master: 95000,
        stok_hq_besar: 334,
        keluar_hq_besar: 236,
        rata_keluar_harian_besar: 78.67,
        po_berjalan_besar: 250,
      }),
      { modeBuffer: 'seragam', targetHariGlobal: 7 },
    )
    expect(res.ketahanan_hari).toBe(4.2)
    expect(res.qty_saran).toBe(0)
    expect(res.status_stok).toBe('RENCANA_PO')
    expect(res.tingkat).toBe('menipis')
    expect(apakahButuhPo(res)).toBe(true)
  })

  it('menghormati mode buffer per kategori (F&B 5 hr vs Packaging 14 hr)', () => {
    expect(getTargetBufferHari('FOOD & BEVERAGE', 'per_kategori', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(5)
    expect(getTargetBufferHari('PACKAGING', 'per_kategori', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(14)

    const fnb = hitungPerluDibeliItem(
      makeRaw({ kategori: 'FOOD & BEVERAGE', stok_hq_besar: 304.5, rata_keluar_harian_besar: 137, po_berjalan_besar: 41 }),
      { modeBuffer: 'per_kategori', targetHariGlobal: 7 },
    )
    // 137 * 5 = 685; 685 - 304.5 - 41 = 339.5
    expect(fnb.target_hari).toBe(5)
    expect(fnb.qty_saran).toBe(339.5)

    const pack = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'pack',
        nama: 'KERTAS WRAP',
        kategori: 'PACKAGING',
        satuan: 'Pack',
        harga_beli_master: 20000,
        stok_hq_besar: 50,
        threshold_min_besar: 20,
        rata_keluar_harian_besar: 5,
        po_berjalan_besar: 0,
      }),
      { modeBuffer: 'per_kategori', targetHariGlobal: 7 },
    )
    // Tahan 10 hari, tapi target Packaging 14 hari -> 70 - 50 = 20 Pack (RENCANA_PO)
    expect(pack.target_hari).toBe(14)
    expect(pack.ketahanan_hari).toBe(10)
    expect(pack.qty_saran).toBe(20)
    expect(pack.status_stok).toBe('RENCANA_PO')
  })

  it('mengklasifikasikan bahan tanpa keluar di periode sebagai TIDAK_BERGERAK bila stok masih di atas threshold', () => {
    const idle = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'idle',
        nama: 'GARAM',
        stok_hq_besar: 12,
        threshold_min_besar: 5,
        rata_keluar_harian_besar: 0,
        po_berjalan_besar: 0,
      }),
    )
    expect(idle.status_stok).toBe('TIDAK_BERGERAK')
    expect(idle.di_bawah_threshold).toBe(false)
    expect(idle.ketahanan_hari).toBeNull()
    expect(idle.qty_saran).toBe(0)
    expect(apakahButuhPo(idle)).toBe(false)
  })

  it('menandai KRITIS_PO & menyarankan restok hingga threshold bila stok sekarang di bawah Threshold Min. yang disetting', () => {
    const below = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'minyak',
        nama: 'MINYAK',
        satuan: 'kompan',
        stok_hq_besar: 1,
        threshold_min_besar: 5,
        rata_keluar_harian_besar: 0,
        po_berjalan_besar: 0,
      }),
    )
    expect(below.di_bawah_threshold).toBe(true)
    expect(below.status_stok).toBe('KRITIS_PO')
    expect(below.qty_saran).toBe(4)
  })

  it('mengurutkan KRITIS -> RENCANA -> AMAN -> TIDAK_BERGERAK & menghitung rekap estimasi rupiah', () => {
    const kritis = hitungPerluDibeliItem(makeRaw({ bahan_baku_id: 'k', nama: 'AYAM' }))
    const aman = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'a',
        nama: 'MINYAK',
        stok_hq_besar: 500,
        threshold_min_besar: 50,
        rata_keluar_harian_besar: 10,
        po_berjalan_besar: 0,
      }),
    )
    const rencana = hitungPerluDibeliItem(
      makeRaw({
        bahan_baku_id: 'r',
        nama: 'SAUS',
        stok_hq_besar: 40,
        threshold_min_besar: 20,
        rata_keluar_harian_besar: 10,
        po_berjalan_besar: 0,
        harga_beli_master: 10000,
      }),
    )
    const sorted = urutkanPerluDibeli([aman, rencana, kritis])
    expect(sorted.map((x) => x.bahan_baku_id)).toEqual(['k', 'r', 'a'])

    const rekap = ringkasPerluDibeli(sorted)
    expect(rekap.kritis_count).toBe(1)
    expect(rekap.rencana_count).toBe(1)
    expect(rekap.butuh_po_count).toBe(2)
    expect(rekap.aman_count).toBe(1)
    expect(rekap.estimasi_kritis_rp).toBe(kritis.estimasi_po_rp)
    expect(rekap.estimasi_butuh_po_rp).toBe(kritis.estimasi_po_rp + rencana.estimasi_po_rp)
  })

  it('meng-clamp periode bulan_ini ke hari ini WIB (tgl 3 Des -> 3 hari, bukan 31 hari)', () => {
    const r = hitungRentangPeriodeWib('bulan_ini', '2026-12-03')
    expect(r.startDate).toBe('2026-12-01')
    expect(r.endDate).toBe('2026-12-03')
    expect(r.jumlahHari).toBe(3)

    const r7 = hitungRentangPeriodeWib('7_hari', '2026-12-03')
    expect(r7.startDate).toBe('2026-11-27')
    expect(r7.jumlahHari).toBe(7)
  })
})
