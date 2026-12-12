import { describe, expect, it } from 'vitest'
import {
  alasanTingkat,
  kelompokkanPerOutlet,
  labelUpdateState,
  namaTampilan,
  ringkasVersi,
  tertinggalVersi,
  type Perangkat,
} from './perangkatTablet'

const SEKARANG = new Date('2026-12-12T10:00:00Z')

function tablet(sebagian: Partial<Perangkat>): Perangkat {
  return {
    device_id: 'abcdef0123456789',
    outlet_id: 'o1',
    outlet_nama: 'Cibubur',
    staff_id: null,
    staff_nama: null,
    staff_username: null,
    mode: 'kasir',
    sedang_login: true,
    logout_pada: null,
    pabrikan: 'samsung',
    model: 'SM-X133',
    android_versi: '14',
    android_sdk: 34,
    versi_name: '1.3.42',
    versi_code: 143,
    update_state: 'TERBARU',
    update_state_sejak: null,
    update_progress: null,
    update_error: null,
    update_target_code: null,
    izin_instal: true,
    order_offline_tertunda: 0,
    baterai_persen: 80,
    sedang_dicas: true,
    penyimpanan_sisa_mb: 4000,
    penyimpanan_total_mb: 32000,
    printer_nama: null,
    printer_terhubung: null,
    jaringan: 'wifi',
    wifi_nama: null,
    selisih_jam_detik: 0,
    nama_tablet: null,
    status: 'aktif',
    catatan: null,
    pertama_lapor: '2026-12-12T09:00:00Z',
    terakhir_lapor: '2026-12-12T09:58:00Z',
    tingkat: 'hijau',
    perintah_tertunda: 0,
    ...sebagian,
  }
}

describe('perangkatTablet', () => {
  it('tertinggalVersi tidak pernah negatif dan null bila tak diketahui', () => {
    expect(tertinggalVersi(141, 143)).toBe(2)
    expect(tertinggalVersi(144, 143)).toBe(0)
    expect(tertinggalVersi(null, 143)).toBeNull()
    expect(tertinggalVersi(141, null)).toBeNull()
  })

  it('ringkasVersi menghitung tablet aktif saja, terbaru di atas', () => {
    const hasil = ringkasVersi([
      tablet({ device_id: 'a1b2c3d4', versi_code: 142, versi_name: '1.3.41' }),
      tablet({ device_id: 'a1b2c3d5', versi_code: 143 }),
      tablet({ device_id: 'a1b2c3d6', versi_code: 142, versi_name: '1.3.41' }),
      tablet({ device_id: 'a1b2c3d7', versi_code: 140, status: 'pensiun' }),
    ])
    expect(hasil).toEqual([
      { versi: '1.3.42', code: 143, jumlah: 1 },
      { versi: '1.3.41', code: 142, jumlah: 2 },
    ])
  })

  it('kelompokkanPerOutlet menaruh outlet bermasalah di atas', () => {
    const hasil = kelompokkanPerOutlet([
      tablet({ device_id: 'aaaa1111', outlet_id: 'o1', outlet_nama: 'Ahmad Yani', tingkat: 'hijau' }),
      tablet({ device_id: 'bbbb2222', outlet_id: 'o2', outlet_nama: 'Zeta', tingkat: 'merah' }),
      tablet({ device_id: 'cccc3333', outlet_id: 'o2', outlet_nama: 'Zeta', tingkat: 'hijau' }),
    ])
    expect(hasil.map((k) => k.outletNama)).toEqual(['Zeta', 'Ahmad Yani'])
    expect(hasil[0].tingkat).toBe('merah')
    expect(hasil[0].perangkat[0].device_id).toBe('bbbb2222')
  })

  it('alasanTingkat menjelaskan versi tertinggal, update macet, dan diam', () => {
    const p = tablet({
      versi_code: 141,
      update_state: 'AWAITING_USER_ACTION',
      terakhir_lapor: '2026-12-11T08:00:00Z',
    })
    expect(alasanTingkat(p, 143, SEKARANG)).toEqual([
      'Tertinggal 2 versi',
      'Perlu izin instal / ketukan di tablet',
      'Tidak melapor > 24 jam',
    ])
    expect(alasanTingkat(tablet({ status: 'hilang' }), 143, SEKARANG)).toEqual(['Ditandai hilang'])
    expect(alasanTingkat(tablet({}), 143, SEKARANG)).toEqual([])
  })

  it('label & nama tampilan', () => {
    expect(labelUpdateState({ update_state: 'DOWNLOADING', update_progress: 40 })).toBe('Mengunduh 40%')
    expect(labelUpdateState({ update_state: null, update_progress: null })).toBe('—')
    expect(namaTampilan(tablet({}))).toBe('SM-X133 · 6789')
    expect(namaTampilan(tablet({ nama_tablet: 'Kasir 1' }))).toBe('Kasir 1')
  })
})
