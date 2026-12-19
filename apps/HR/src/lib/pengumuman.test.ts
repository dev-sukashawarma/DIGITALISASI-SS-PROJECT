import { describe, expect, it } from 'vitest'
import {
  BATAS_GAMBAR,
  ROLE_TARGET,
  bolehBuatPengumuman,
  galatGambar,
  galatIsian,
  galatJadwal,
  isoDariWib,
  wibDariIso,
  galatJaringan,
  labelRole,
  nilaiTarget,
  pathGambar,
  pesanGalat,
  ringkasTarget,
  waktuLengkap,
  type Isian,
} from '../../../../packages/design-system/src/pengumuman/aturan'

const isian = (ubah: Partial<Isian> = {}): Isian => ({
  judul: 'Libur',
  isi: 'Besok libur.',
  jenis: 'semua',
  outlet: [],
  role: [],
  ...ubah,
})

describe('pembuat pengumuman', () => {
  it('hanya HR, Admin, Developer', () => {
    for (const role of ['admin', 'admin_hr', 'developer', 'ADMIN_HR']) expect(bolehBuatPengumuman(role)).toBe(true)
    for (const role of ['owner', 'spv', 'crew', 'mitra', '', null, undefined]) {
      expect(bolehBuatPengumuman(role)).toBe(false)
    }
  })

  it('mitra dan kiosk tidak bisa dipilih sebagai target', () => {
    const nilai = ROLE_TARGET.map((r) => r.nilai)
    expect(nilai).not.toContain('mitra')
    expect(nilai).not.toContain('kiosk')
    expect(new Set(nilai).size).toBe(15)
  })
})

describe('isian formulir', () => {
  it('lengkap berarti tanpa galat', () => expect(galatIsian(isian())).toBeNull())

  it('judul dan isi wajib, spasi saja tidak dihitung', () => {
    expect(galatIsian(isian({ judul: '   ' }))).toBe('Judul pengumuman wajib diisi.')
    expect(galatIsian(isian({ isi: '\n' }))).toBe('Isi pengumuman wajib diisi.')
  })

  it('batas panjang dihitung per karakter seperti database', () => {
    expect(galatIsian(isian({ judul: '🌙'.repeat(120) }))).toBeNull()
    expect(galatIsian(isian({ judul: 'a'.repeat(121) }))).toBe('Judul maksimal 120 karakter.')
    expect(galatIsian(isian({ isi: 'a'.repeat(5001) }))).toBe('Isi maksimal 5000 karakter.')
  })

  it('target outlet dan role harus dipilih', () => {
    expect(galatIsian(isian({ jenis: 'outlet' }))).toBe('Pilih minimal satu outlet.')
    expect(galatIsian(isian({ jenis: 'role' }))).toBe('Pilih minimal satu role.')
  })

  it('hanya mengirim nilai milik jenis yang terpilih', () => {
    const campur = { outlet: ['o1'], role: ['crew'] }
    expect(nilaiTarget(isian({ ...campur, jenis: 'semua' }))).toEqual([])
    expect(nilaiTarget(isian({ ...campur, jenis: 'outlet' }))).toEqual(['o1'])
    expect(nilaiTarget(isian({ ...campur, jenis: 'role' }))).toEqual(['crew'])
  })
})

describe('tampilan target', () => {
  it('meringkas audiens', () => {
    expect(ringkasTarget('semua', [])).toBe('Semua karyawan')
    expect(ringkasTarget('role', ['crew', 'admin_hr'])).toBe('Crew, HR')
    expect(ringkasTarget('outlet', ['1'], ['Dramaga'])).toBe('Dramaga')
    expect(ringkasTarget('outlet', ['1', '2', '3'], ['A', 'B', 'C'])).toBe('3 outlet: A, B, +1 lainnya')
    expect(labelRole('staff_pusat')).toBe('Staf Pusat')
  })

  it('waktu dalam WIB', () => {
    expect(waktuLengkap('2026-12-19T03:30:00+00:00')).toContain('10.30')
    expect(waktuLengkap('bukan tanggal')).toBe('')
  })
})

describe('gambar', () => {
  it('hanya tipe dan ukuran yang diterima bucket', () => {
    expect(galatGambar({ type: 'image/webp', size: BATAS_GAMBAR })).toBeNull()
    expect(galatGambar({ type: 'image/heic', size: 10 })).toBe('Format gambar harus JPG, PNG, atau WebP.')
    expect(galatGambar({ type: 'image/png', size: BATAS_GAMBAR + 1 })).toContain('5 MB')
  })

  it('folder pertama adalah uid pembuat', () => {
    expect(pathGambar('uid-1', 'image/jpeg', 'abc')).toBe('uid-1/abc.jpg')
    expect(pathGambar('uid-1', 'image/webp', 'abc')).toBe('uid-1/abc.webp')
  })
})

describe('pesan galat', () => {
  it('meneruskan pesan RAISE dari database, tidak yang mentah', () => {
    expect(pesanGalat({ code: 'P0001', message: 'Pilih minimal satu outlet.' }, 'x')).toBe('Pilih minimal satu outlet.')
    expect(pesanGalat({ code: '42501', message: 'permission denied for function' }, 'x')).toContain('tidak punya izin')
    expect(pesanGalat({ code: '23505', message: 'duplicate key value' }, 'Gagal.')).toBe('Gagal.')
  })

  it('membedakan koneksi putus dari penolakan server', () => {
    expect(galatJaringan({ code: '', message: 'TypeError: Failed to fetch' })).toBe(true)
    expect(galatJaringan({ code: 'P0001', message: 'network' })).toBe(false)
  })
})

describe('jadwal Beranda (WIB)', () => {
  it('membaca input sebagai WIB dan kembali sama', () => {
    expect(isoDariWib('2026-12-31T17:00')).toBe('2026-12-31T10:00:00.000Z')
    expect(wibDariIso('2026-12-31T10:00:00.000Z')).toBe('2026-12-31T17:00')
    expect(isoDariWib('')).toBeNull()
    expect(isoDariWib('besok')).toBeNull()
    expect(wibDariIso(null)).toBe('')
  })

  it('kosong sah, lewat ditolak', () => {
    const kini = new Date('2026-12-19T05:00:00Z') // 12.00 WIB
    expect(galatJadwal('', kini)).toBeNull()
    expect(galatJadwal('2026-12-19T12:00', kini)).toMatch(/setelah sekarang/)
    expect(galatJadwal('2026-12-19T12:01', kini)).toBeNull()
    expect(galatJadwal('2026-13-40T99:00', kini)).toMatch(/tidak terbaca/)
  })
})
