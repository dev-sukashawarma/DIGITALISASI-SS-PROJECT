import { describe, it, expect } from 'vitest'
import { analisaSelisihOpnameHq, type BahanInfoHq } from './diagnosaSelisihHq'

const BAHAN_FOIL_5M: BahanInfoHq = {
  id: 'foil-5m',
  nama: 'FOIL 5M',
  kategori: 'PACKAGING',
  satuan: 'Dus',
  satuan_tengah: 'Roll',
  faktor_tengah: 24,
  satuan_kecil: 'cm',
  faktor_tampilan: 24000,
}

const BAHAN_FOIL_76M: BahanInfoHq = {
  id: 'foil-76m',
  nama: 'FOIL 7,6M',
  kategori: 'PACKAGING',
  satuan: 'Dus',
  satuan_tengah: 'Roll',
  faktor_tengah: 24,
  satuan_kecil: 'cm',
  faktor_tampilan: 24000,
}

const BAHAN_AYAM: BahanInfoHq = {
  id: 'ayam',
  nama: 'AYAM FILLET',
  kategori: 'FOOD & BEVERAGE',
  satuan: 'kg',
  satuan_tengah: null,
  faktor_tengah: null,
  satuan_kecil: 'gram',
  faktor_tampilan: 1000,
}

const BAHAN_MAP: Record<string, BahanInfoHq> = {
  'foil-5m': BAHAN_FOIL_5M,
  'foil-76m': BAHAN_FOIL_76M,
  ayam: BAHAN_AYAM,
}

describe('analisaSelisihOpnameHq', () => {
  it('mendeteksi salah input satuan / kolom ketika rasio fisik vs sistem mendekati faktor_tengah', () => {
    // Sistem = 24 Roll (1 Dus = 24000 cm), crew salah ketik 24 di kolom Dus (576000 cm) -> 24x!
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'foil-5m',
          qty_system: 24000,
          qty_fisik: 576000,
          selisih: 552000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
    })

    expect(res['foil-5m'][0].kategori).toBe('SALAH_INPUT_SATUAN')
    expect(res['foil-5m'][0].tingkat).toBe('tinggi')
  })

  it('mendeteksi salah ketik koma / kelebihan nol (10x)', () => {
    // Sistem 15 kg (15000g), fisik terketik 150 kg (150000g)
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 15000,
          qty_fisik: 150000,
          selisih: 135000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
    })

    expect(res['ayam'][0].kategori).toBe('SALAH_INPUT_KOMA')
  })

  it('mendeteksi salah input terisi 0 padahal sistem masih signifikan', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 12000,
          qty_fisik: 0,
          selisih: -12000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
    })

    expect(res['ayam'].some((k) => k.kategori === 'SALAH_INPUT_NOL')).toBe(true)
    expect(res['ayam'][0].kategori).toBe('SALAH_INPUT_NOL')
  })

  it('mendeteksi efek pantul (rebound) dari opname sebelumnya', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 20000,
          qty_fisik: 25000,
          selisih: 5000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      prevOpnameItems: [{ bahan_baku_id: 'ayam', selisih: -5000, tanggal: '2026-12-01' }],
    })

    expect(res['ayam'][0].kategori).toBe('REBOUND_OPNAME_LALU')
    expect(res['ayam'][0].tingkat).toBe('tinggi')
  })

  it('mendeteksi tukar bahan antar bahan sekeluarga (FOIL 5M vs FOIL 7,6M)', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'foil-5m',
          qty_system: 48000,
          qty_fisik: 24000,
          selisih: -24000,
          flagged: true,
        },
        {
          bahan_baku_id: 'foil-76m',
          qty_system: 24000,
          qty_fisik: 48000,
          selisih: 24000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
    })

    expect(res['foil-5m'].some((k) => k.kategori === 'TUKAR_BAHAN')).toBe(true)
    expect(res['foil-76m'].some((k) => k.kategori === 'TUKAR_BAHAN')).toBe(true)
  })

  it('mendeteksi waste pending yang cocok dengan selisih minus', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 10000,
          qty_fisik: 8000,
          selisih: -2000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      wastePending: [
        {
          bahan_baku_id: 'ayam',
          qty_kecil: 2000,
          jumlah_laporan: 1,
          alasan_list: ['Basi chiller'],
        },
      ],
    })

    expect(res['ayam'][0].kategori).toBe('WASTE_PENDING')
    expect(res['ayam'][0].skor).toBeGreaterThanOrEqual(90)
  })

  it('mendeteksi Surat Jalan pending / keluar cocok dan PO terbuka untuk surplus', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 60000,
          selisih: 10000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      purchaseOrders: [
        {
          id: 'po-1',
          nomor_po: 'PO-2026-009',
          supplier_nama: 'PT Ayam Jaya',
          status: 'dikirim_ke_supplier',
          tanggal_po: '2026-12-02',
          bahan_baku_id: 'ayam',
          qty_pesan_kecil: 10000,
          qty_terima_kecil: 0,
        },
      ],
    })

    expect(res['ayam'][0].kategori).toBe('PO_TERBUKA')
    expect(res['ayam'][0].bukti[0]).toContain('PO-2026-009')
  })

  it('tidak memunculkan PO terbuka atau Retur pending untuk selisih MINUS (arah tidak relevan)', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 40000,
          selisih: -10000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      purchaseOrders: [
        {
          id: 'po-old',
          nomor_po: 'PO-2026-009',
          supplier_nama: 'PT Ayam Jaya',
          status: 'dikirim_ke_supplier',
          tanggal_po: '2026-12-01',
          bahan_baku_id: 'ayam',
          qty_pesan_kecil: 10000,
          qty_terima_kecil: 0,
        },
      ],
      returPending: [
        {
          id: 'ret-1',
          nomor_retur: 'RET-2026-001',
          outlet_asal: 'BNR',
          status: 'dalam_pengiriman',
          created_at: '2026-12-01T01:00:00Z',
          bahan_baku_id: 'ayam',
          qty_klaim_kecil: 2000,
        },
      ],
    })

    expect(res['ayam'].some((k) => k.kategori === 'PO_TERBUKA')).toBe(false)
    expect(res['ayam'].some((k) => k.kategori === 'RETUR_PENDING')).toBe(false)
  })

  it('mendeteksi SJ pending, Retur pending, dan Adjustment manual', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 45000,
          selisih: -5000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      suratJalan: [
        {
          id: 'sj-1',
          document_number: 'SJ-2026-012',
          outlet_tujuan: 'SUKA SHAWARMA BNR',
          status: 'dikirim',
          created_at: '2026-12-03T02:00:00Z',
          bahan_baku_id: 'ayam',
          qty_dikirim_kecil: 5000,
          qty_terima_kecil: null,
        },
      ],
      adjustments: [
        {
          id: 'adj-1',
          created_at: '2026-12-03T01:00:00Z',
          bahan_baku_id: 'ayam',
          qty_kecil: 5000,
          catatan: 'Koreksi stok',
        },
      ],
    })

    expect(res['ayam'].some((k) => k.kategori === 'SJ_PENDING')).toBe(true)
    expect(res['ayam'].some((k) => k.kategori === 'ADJUSTMENT_MANUAL')).toBe(true)
    const sjDiag = res['ayam'].find((k) => k.kategori === 'SJ_PENDING')
    expect(sjDiag?.surat_jalan_terkait?.[0]).toMatchObject({
      id: 'sj-1',
      document_number: 'SJ-2026-012',
      status: 'dikirim',
      outlet_tujuan: 'SUKA SHAWARMA BNR',
    })
  })

  it('tidak memunculkan SJ normal yang sudah dikirim jauh sebelum opname & diterima lengkap', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 45000,
          selisih: -5000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 20:40 WIB
      suratJalan: [
        {
          id: '96f2625b-1111-2222',
          document_number: 'SJ-96F2625B',
          outlet_tujuan: 'MITRA PEKAYON',
          status: 'selesai',
          created_at: '2026-12-02T01:58:00Z',
          verif_gudang_at: '2026-12-02T02:05:00Z', // 09:05 WIB (-11j 35m sebelum opname)
          bahan_baku_id: 'ayam',
          qty_dikirim_kecil: 5000,
          qty_terima_kecil: 5000,
          setelah_opname: false,
        },
      ],
    })

    expect(res['ayam'].some((k) => k.kategori === 'SJ_KELUAR_COCOK')).toBe(false)
    expect(res['ayam'].some((k) => k.kategori === 'SJ_PENDING')).toBe(false)
  })

  it('menyertakan metadata surat_jalan_terkait untuk SJ_KELUAR_COCOK jika dikirim pasca/mepet jam opname', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 45000,
          selisih: -5000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 20:40 WIB
      suratJalan: [
        {
          id: '96f2625b-1111-2222',
          document_number: 'SJ-96F2625B',
          outlet_tujuan: 'MITRA PONDOK AREN',
          status: 'selesai',
          created_at: '2026-12-02T10:00:00Z',
          verif_gudang_at: '2026-12-02T14:05:00Z', // 21:05 WIB (+25 mnt pasca opname)
          bahan_baku_id: 'ayam',
          qty_dikirim_kecil: 5000,
          qty_terima_kecil: 5000,
          setelah_opname: true,
        },
      ],
    })

    const cocok = res['ayam'].find((k) => k.kategori === 'SJ_KELUAR_COCOK')
    expect(cocok).toBeDefined()
    expect(cocok?.surat_jalan_terkait?.[0]).toMatchObject({
      id: '96f2625b-1111-2222',
      document_number: 'SJ-96F2625B',
      status: 'selesai',
      ada_selisih_terima: false,
      setelah_opname: true,
    })
  })

  it('tidak menuduh SJ yang dibatalkan atau sudah diresolusi Pusat sebagai SJ_PENDING', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 50000,
          qty_fisik: 45000,
          selisih: -5000,
          flagged: true,
        },
      ],
      bahanMap: BAHAN_MAP,
      opname_cutoff_at: '2026-12-02T13:40:00Z',
      suratJalan: [
        {
          id: 'sj-resolved',
          document_number: 'SJ-RESOLVED',
          outlet_tujuan: 'MITRA PEKAYON',
          status: 'selesai',
          created_at: '2026-12-02T01:00:00Z',
          verif_gudang_at: '2026-12-02T02:00:00Z',
          bahan_baku_id: 'ayam',
          qty_dikirim_kecil: 10000,
          qty_terima_kecil: 5000,
          resolusi_selisih: 'kembali_gudang',
          setelah_opname: false,
        },
        {
          id: 'sj-cancelled',
          document_number: 'SJ-CANCEL',
          outlet_tujuan: 'MITRA PEKAYON',
          status: 'dibatalkan',
          created_at: '2026-12-02T01:00:00Z',
          bahan_baku_id: 'ayam',
          qty_dikirim_kecil: 10000,
          qty_terima_kecil: 0,
          setelah_opname: false,
        },
      ],
    })

    expect(res['ayam'].some((k) => k.kategori === 'SJ_PENDING')).toBe(false)
  })

  it('memberikan fallback SUSUT_TIDAK_TERCATAT bila tidak ada sinyal cocok', () => {
    const res = analisaSelisihOpnameHq({
      items: [
        {
          bahan_baku_id: 'ayam',
          qty_system: 10000,
          qty_fisik: 9650,
          selisih: -350,
          flagged: false,
        },
      ],
      bahanMap: BAHAN_MAP,
    })

    expect(res['ayam']).toHaveLength(1)
    expect(res['ayam'][0].kategori).toBe('SUSUT_TIDAK_TERCATAT')
    expect(res['ayam'][0].tingkat).toBe('rendah')
  })
})
