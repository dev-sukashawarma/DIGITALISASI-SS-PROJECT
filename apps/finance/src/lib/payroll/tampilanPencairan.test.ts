import { describe, expect, it } from 'vitest'
import { cocokCari, kelompokBank, ringkasTermin, statusBaris, urutkanSlip, type SlipTampil } from './tampilanPencairan'

const slip = (o: Partial<SlipTampil> & { bank?: string | null; norek?: string | null; nama?: string }): SlipTampil => ({
  id: o.id ?? Math.random().toString(36),
  payment_status: 'unpaid',
  total_salary: o.total_salary ?? 1_000_000,
  bonus: o.bonus ?? 200_000,
  gaji_neto: o.gaji_neto ?? 800_000,
  entitas: o.entitas ?? null,
  status: 'finalized',
  bonus_status: o.bonus_status ?? 'final',
  gaji_payment_status: o.gaji_payment_status ?? 'unpaid',
  bonus_payment_status: o.bonus_payment_status ?? 'unpaid',
  outlet_staff: {
    name: o.nama ?? 'Andi',
    role: 'crew',
    staff_financials: { bank_name: o.bank === undefined ? 'BCA' : o.bank, bank_account_number: o.norek === undefined ? '123' : o.norek },
  },
})

describe('statusBaris', () => {
  it('bonus belum final → tertahan di termin bonus, tetap siap di termin gaji', () => {
    const s = slip({ bonus_status: 'draft' })
    expect(statusBaris(s, 'bonus')).toBe('tertahan')
    expect(statusBaris(s, 'gaji')).toBe('siap')
  })
  it('PT lain → bukan_ss', () => {
    expect(statusBaris(slip({ entitas: { kode: 'AKBAR', nama: 'PT Akbar' } }), 'gaji')).toBe('bukan_ss')
  })
  it('pending/paid', () => {
    expect(statusBaris(slip({ gaji_payment_status: 'pending' }), 'gaji')).toBe('diajukan')
    expect(statusBaris(slip({ bonus_payment_status: 'paid' }), 'bonus')).toBe('dibayar')
  })
})

describe('ringkasTermin', () => {
  it('menjumlah per status, PT lain tidak masuk total', () => {
    const r = ringkasTermin([
      slip({}),
      slip({ gaji_payment_status: 'paid' }),
      slip({ entitas: { kode: 'BARMEN', nama: 'BARMEN' } }),
    ], 'gaji')
    expect(r.total).toBe(1_600_000)
    expect(r.jumlah).toMatchObject({ siap: 1, dibayar: 1, bukan_ss: 1 })
    expect(r.nominal.siap).toBe(800_000)
  })
})

describe('bank & cari', () => {
  it('kelompok bank menormalkan nama & memisah rekening kosong', () => {
    const g = kelompokBank([slip({ bank: 'BCA' }), slip({ bank: 'bca ' }), slip({ bank: 'Mandiri' }), slip({ bank: null })])
    expect(g[0]).toEqual({ bank: 'BCA', jumlah: 2 })
    expect(g).toContainEqual({ bank: null, jumlah: 1 })
  })
  it('rekening tanpa nomor dianggap kosong', () => {
    expect(kelompokBank([slip({ norek: '' })])).toEqual([{ bank: null, jumlah: 1 }])
  })
  it('cari nama / nomor rekening', () => {
    expect(cocokCari(slip({ nama: 'Tri Rizky' }), 'rizky')).toBe(true)
    expect(cocokCari(slip({ norek: '4732262664' }), '4732')).toBe(true)
    expect(cocokCari(slip({}), 'zzz')).toBe(false)
  })
  it('urutan: siap dulu, lalu nama', () => {
    const r = urutkanSlip([slip({ nama: 'B', gaji_payment_status: 'paid' }), slip({ nama: 'C' }), slip({ nama: 'A' })], 'gaji')
    expect(r.map((s) => s.outlet_staff?.name)).toEqual(['A', 'C', 'B'])
  })
})
