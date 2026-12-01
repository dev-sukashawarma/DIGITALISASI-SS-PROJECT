/**
 * Sampel harness paritas Jurnal Rekonsiliasi (dipilih 30 Nov 2026).
 * Semua periode berakhir >= 3 hari sebelum dipilih, agar void susulan tidak
 * mengubah angka di antara rekam dan banding.
 */
export interface SampelJurnal {
  nama: string
  outletId: string
  params: { mode: 'opname_session' | 'date_range'; opnameId?: string; startDate?: string; endDate?: string }
  /** Bahan yang timeline-nya ikut direkam (fetchItemTransactionLedger). */
  timeline?: string[]
}

const SAPI = 'ea22c9f6-dd51-4965-b6b5-b67507cfd2ef'
const FOIL_76 = '8c1b5a2e-7600-4a88-b500-f01176000000'

export const SAMPEL: SampelJurnal[] = [
  // BNR: stok sistem lama tak bisa dipercaya, saldo minus, outlet berskala besar
  { nama: 'bnr-2026-11-21', outletId: '550e8400-e29b-41d4-a716-446655440001', params: { mode: 'opname_session', opnameId: '995c9f2e-ec28-4c02-a36a-685478132fb3' } },
  // Mitra, 28 baris stok berskala besar
  { nama: 'sawangan-dtc-2026-11-22', outletId: '5a4df577-5237-476e-b54c-9eb642a5a516', params: { mode: 'opname_session', opnameId: '8d0213fd-f1fd-473c-88a4-aa412e8a7b25' } },
  { nama: 'empang-2026-11-20', outletId: '550e8400-e29b-41d4-a716-446655440002', params: { mode: 'opname_session', opnameId: 'e3f4bbcf-9eb9-4f43-a565-862ca113c595' }, timeline: [SAPI, FOIL_76] },
  // Ada order batal dengan pembalik di hari berikutnya
  { nama: 'cileungsi-2026-11-21', outletId: '62a56103-2085-4dd5-9d25-a3c0cffc88ff', params: { mode: 'opname_session', opnameId: '3696cddd-3df8-46bd-9d22-da89183a3fe5' } },
  { nama: 'dramaga-2026-11-22', outletId: '550e8400-e29b-41d4-a716-446655440013', params: { mode: 'opname_session', opnameId: '183b5413-91ed-42ce-bd07-f1c13c5de744' } },
  { nama: 'cimanggu-2026-11-22', outletId: '550e8400-e29b-41d4-a716-446655440004', params: { mode: 'opname_session', opnameId: '2d5587d8-d9cb-493b-a940-091a266db79c' } },
  { nama: 'empang-rentang-16-22', outletId: '550e8400-e29b-41d4-a716-446655440002', params: { mode: 'date_range', startDate: '2026-11-16', endDate: '2026-11-22' } },
  { nama: 'semua-outlet-20-22', outletId: 'ALL', params: { mode: 'date_range', startDate: '2026-11-20', endDate: '2026-11-22' } },
]

/** Hanya untuk mengukur waktu (JURNAL_PARITAS=ukur), tanpa rekaman pembanding. */
export const SAMPEL_UKUR: SampelJurnal[] = [
  { nama: 'semua-outlet-16-22', outletId: 'ALL', params: { mode: 'date_range', startDate: '2026-11-16', endDate: '2026-11-22' } },
]
