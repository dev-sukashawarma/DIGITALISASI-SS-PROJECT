import { describe, it, expect } from 'vitest'
import {
  bandingkanJamSjDenganOpname,
  getStatusSjDistribusi,
  getSuratJalanDistribusiUrl,
} from './statusSjDistribusi'

describe('statusSjDistribusi', () => {
  it('memetakan status surat_jalan sesuai label app Distribusi', () => {
    expect(getStatusSjDistribusi('draft').label).toBe('Draft Siap Kirim')
    expect(getStatusSjDistribusi('dikirim').label).toBe('Dalam Transit')
    expect(getStatusSjDistribusi('dikirim_lengkap').label).toBe('Dalam Transit')
    expect(getStatusSjDistribusi('diterima_lengkap', false).label).toBe('Tiba di Outlet (Belum Verif)')
    expect(getStatusSjDistribusi('diterima_lengkap', true).label).toBe('Diterima Selisih (Belum Verif)')
    expect(getStatusSjDistribusi('diterima_sebagian', false).label).toBe('Diterima Selisih (Belum Verif)')
    expect(getStatusSjDistribusi('selesai').label).toBe('Selesai & Valid')
    expect(getStatusSjDistribusi('dibatalkan').label).toBe('Dibatalkan')
  })

  it('mengarahkan URL langsung ke detail Surat Jalan di app Distribusi bila id tersedia', () => {
    const url = getSuratJalanDistribusiUrl({ id: '96f2625b-aaaa-bbbb', document_number: 'SJ-96F2625B' })
    expect(url).toContain('/distribusi/surat-jalan/96f2625b-aaaa-bbbb')
  })

  it('fallback ke filter pencarian kode SJ bila hanya document_number yang tersedia', () => {
    const url = getSuratJalanDistribusiUrl({ document_number: 'SJ-96F2625B' })
    expect(url).toContain('/distribusi/surat-jalan?search=SJ-96F2625B')
  })

  it('menandai SJ yang dikirim gudang SETELAH jam opname sebagai pasca opname', () => {
    const res = bandingkanJamSjDenganOpname({
      status: 'selesai',
      created_at: '2026-12-02T10:30:00Z', // 17:30 WIB
      verif_gudang_at: '2026-12-02T14:05:00Z', // 21:05 WIB
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 20:40 WIB
    })
    expect(res?.posisi).toBe('pasca')
    expect(res?.selisihMenit).toBe(25)
    expect(res?.labelRingkas).toBe('Kirim Gudang 21:05 (+25 mnt pasca opname)')
  })

  it('menandai SJ yang dikirim gudang SEBELUM jam opname dengan selisih jam & menit WIB', () => {
    const res = bandingkanJamSjDenganOpname({
      status: 'diterima_lengkap',
      created_at: '2026-12-02T10:00:00Z',
      verif_gudang_at: '2026-12-02T11:15:00Z', // 18:15 WIB
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 20:40 WIB
    })
    expect(res?.posisi).toBe('sebelum')
    expect(res?.selisihMenit).toBe(-145)
    expect(res?.labelRingkas).toBe('Kirim Gudang 18:15 (-2j 25m sblm opname)')
    expect(res?.tooltip).toContain('Verifikasi akhir dokumen oleh Pusat belum dilakukan.')
  })

  it('menandai SJ draft sebagai belum dikirim Gudang', () => {
    const res = bandingkanJamSjDenganOpname({
      status: 'draft',
      created_at: '2026-12-02T12:50:00Z', // 19:50 WIB
      verif_gudang_at: null,
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 20:40 WIB
    })
    expect(res?.posisi).toBe('belum_verif')
    expect(res?.selisihMenit).toBeNull()
    expect(res?.labelRingkas).toBe('Belum dikirim Gudang (draft 19:50)')
  })

  it('mengembalikan null untuk SJ non-draft tanpa verif_gudang_at agar tidak salah dilabel draft', () => {
    const res = bandingkanJamSjDenganOpname({
      status: 'selesai',
      created_at: '2026-12-02T10:00:00Z',
      verif_gudang_at: null,
      opname_cutoff_at: '2026-12-02T13:40:00Z',
    })
    expect(res).toBeNull()
  })

  it('menampilkan tanggal jika kirim gudang berbeda hari WIB dari opname', () => {
    const res = bandingkanJamSjDenganOpname({
      status: 'dikirim',
      verif_gudang_at: '2026-12-03T01:10:00Z', // 03 Des 08:10 WIB
      opname_cutoff_at: '2026-12-02T13:40:00Z', // 02 Des 20:40 WIB
    })
    expect(res?.posisi).toBe('pasca')
    expect(res?.labelRingkas).toBe('Kirim Gudang 03 Des 08:10 (+11j 30m pasca opname)')
  })
})
