import { describe, it, expect } from 'vitest'
import {
  formatAnalisaDetailPdf,
  formatRingkasIndikasiPdf,
  buildFilenameDetailPdf,
  buildFilenameRekapPdf,
} from './exportOpnameHqPdf'
import type { KemungkinanSelisihHq } from '@/lib/stok/diagnosaSelisihHq'

const SAMPLE_KEMUNGKINAN: KemungkinanSelisihHq[] = [
  {
    kategori: 'SJ_PENDING',
    skor: 88,
    tingkat: 'tinggi',
    judul: 'Surat Jalan Keluar Belum Selesai',
    ringkas: '1 SJ ke outlet terkait (SJ-2026-001).',
    detail: 'Terdapat 1 Surat Jalan keluar belum tuntas (SJ-2026-001 -> BNR).',
    bukti: ['SJ-2026-001 -> BNR (dikirim, kirim 5 kg)'],
  },
  {
    kategori: 'KELIPATAN_KEMASAN',
    skor: 70,
    tingkat: 'sedang',
    judul: 'Salah Hitung Kemasan Utuh',
    ringkas: 'Selisih pas -5 kg.',
    detail: 'Selisih tepat kelipatan kemasan penuh.',
    bukti: ['Kelipatan tepat: -5 kg'],
  },
]

describe('exportOpnameHqPdf helpers', () => {
  it('formatRingkasIndikasiPdf merangkum indikasi teratas dan jumlah tambahan', () => {
    expect(formatRingkasIndikasiPdf([])).toBe('-')
    expect(formatRingkasIndikasiPdf([SAMPLE_KEMUNGKINAN[0]])).toBe('Surat Jalan Keluar Belum Selesai')
    expect(formatRingkasIndikasiPdf(SAMPLE_KEMUNGKINAN)).toBe(
      'Surat Jalan Keluar Belum Selesai (+1 lainnya)',
    )
  })

  it('formatAnalisaDetailPdf menyertakan tingkat keyakinan, uraian detail, dokumen tanpa duplikasi, dan menyaring RENDAH', () => {
    const withLow: KemungkinanSelisihHq[] = [
      ...SAMPLE_KEMUNGKINAN,
      {
        kategori: 'SUSUT_TIDAK_TERCATAT',
        skor: 30,
        tingkat: 'rendah',
        judul: 'Susut Tidak Tercatat',
        ringkas: 'Noise rendah',
        detail: 'Seharusnya tidak muncul jika ada TINGGI/SEDANG.',
        bukti: [],
      },
    ]
    const out = formatAnalisaDetailPdf(withLow)
    expect(out).toContain('1. [TINGGI] Surat Jalan Keluar Belum Selesai')
    expect(out).toContain('Dokumen: SJ-2026-001 -> BNR (dikirim, kirim 5 kg)')
    expect(out).toContain('2. [SEDANG] Salah Hitung Kemasan Utuh')
    expect(out).not.toContain('[RENDAH]')
    expect(out).toContain('\n\n')
  })

  it('membangun nama file PDF satuan dan rekap secara konsisten', () => {
    expect(buildFilenameDetailPdf({ tanggal: '2026-12-03', id: 'abcdef12-3456-7890' })).toBe(
      'Laporan_Opname_HQ_2026-12-03_abcdef12.pdf',
    )
    expect(buildFilenameRekapPdf({ start_date: '2026-12-01', end_date: '2026-12-31' })).toBe(
      'Rekap_Opname_HQ_2026-12-01_sd_2026-12-31.pdf',
    )
  })
})
