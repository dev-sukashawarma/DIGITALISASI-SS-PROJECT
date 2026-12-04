import { describe, it, expect } from 'vitest'
import { ALAT_RINGKASAN_KAS } from './ringkasanKas'
import { finance2Palsu, ringkasanPalsu } from '../finance2/fixture'
import { polaTerlarang } from '../pengecualian'
import { itemDanaKantor, itemBayarVendor } from '@/lib/kas/antreanApproval'
import { lokasiKasPusat } from '@/lib/kas/saldoKasPusat'

const ctx = { finance2: finance2Palsu, sekarang: new Date('2026-12-04T03:00:00.000Z') } as any
const alat = (nama: string) => ALAT_RINGKASAN_KAS.find((a) => a.nama === nama)!
const jalan = (nama: string, args: Record<string, unknown>) => {
  const a = alat(nama)
  return a.jalankan(ctx, a.skema.parse(args))
}

describe('ringkasan_bisnis', () => {
  it('angka kartu sama dengan rumus layar (KpiCards)', async () => {
    const r: any = await jalan('ringkasan_bisnis', { periode: 'bulan_lalu' })
    expect(r.status).toBe('ok')
    expect(r.periode).toMatchObject({ dari: '2026-11-01', sampai: '2026-11-30' })
    expect(r.pembanding).toEqual({ dari: '2026-10-01', sampai: '2026-10-31' })
    // omzet kotor = omzet + deduksi
    expect(r.omzet_kotor).toBe(15_000_000)
    expect(r.potongan_dan_komisi_platform).toBe(1_500_000)
    expect(r.net_masuk).toBe(13_500_000)
    expect(r.beban_pokok).toBe(6_100_000)
    // laba = net masuk - (hpp + opex) - waste + margin mitra + pendapatan lain - fee
    expect(r.laba_bersih).toBe(13_500_000 - 8_000_000 - 100_000 + 300_000 + 50_000 - 150_000)
    expect(r.jumlah_order).toBe(300)
    expect(r.total_pcs).toBe(450)
    expect(r.aov).toBe(50_000)
    expect(r.perubahan_persen.omzet_kotor).toBe(87.5)
    expect(r.per_outlet[0]).toMatchObject({ outlet: 'SUKA SHAWARMA EMPANG', omzet_kotor: 10_000_000, perubahan_omzet_persen: 25 })
    expect(r.menu_terlaris[0].menu).toBe('Original Sapi Jumbo')
    expect(r.catatan).toBeUndefined()
  })

  it('default kemarin; satu outlet tanpa peringkat', async () => {
    let filter: any
    const c = { ...ctx, finance2: { ...finance2Palsu, ringkasanBisnis: async (f: any) => ((filter = f), ringkasanPalsu) } }
    const a = alat('ringkasan_bisnis')
    const r: any = await a.jalankan(c, a.skema.parse({ outlet: 'cibinong' }))
    expect(filter).toEqual({ from: '2026-12-03', to: '2026-12-03', outletId: 'o2' })
    expect(r.cakupan).toBe('MITRA CIBINONG')
    expect(r.per_outlet).toBeUndefined()
  })

  it('outlet tak dikenal = galat', async () => {
    const r: any = await jalan('ringkasan_bisnis', { periode: 'kemarin', outlet: 'zzz' })
    expect(r.status).toBe('galat')
  })
})

describe('kas_saldo', () => {
  it('kas pusat per grup, kas kecil, antrean approval', async () => {
    const r: any = await jalan('kas_saldo', {})
    expect(r.kas_pusat.per_lokasi.map((l: any) => l.lokasi)).toEqual([
      'Utama - Bank',
      'Bahan Baku - Bank',
      'Bahan Baku - Tunai',
      'Petty Cash - Bank',
      'Petty Cash - Tunai',
    ])
    expect(r.kas_pusat.per_grup[1]).toEqual({ grup: 'Bahan Baku', bank: 20_000_000, tunai: 1_500_000, total: 21_500_000 })
    expect(r.kas_pusat.total).toBe(72_500_000)
    expect(r.kas_kecil_outlet.total_saldo).toBe(450_000)
    expect(r.kas_kecil_outlet.outlet_gagal_dibaca).toEqual(['MITRA CIBINONG'])
    expect(r.antrean_approval.total_jumlah).toBe(3)
    expect(r.antrean_approval.total_nominal).toBe(2_900_000)
    expect(r.antrean_approval.total_lewat_24_jam).toBe(2)
    expect(r.antrean_approval.sumber_gagal).toEqual(['Retur ke vendor'])
  })

  it('bagian & saring outlet', async () => {
    const r: any = await jalan('kas_saldo', { bagian: ['kas_kecil_outlet'], outlet: 'empang' })
    expect(r.kas_pusat).toBeUndefined()
    expect(r.antrean_approval).toBeUndefined()
    expect(r.kas_kecil_outlet.per_outlet).toEqual([{ outlet: 'SUKA SHAWARMA EMPANG', saldo: 450_000, shift_aktif: true }])
  })
})

describe('gerbang larangan data (pengecualian.ts)', () => {
  for (const a of ALAT_RINGKASAN_KAS) {
    it(`${a.nama} tidak memuat pola terlarang`, async () => {
      const teks = JSON.stringify(await a.jalankan(ctx, a.skema.parse(a.contoh)))
      for (const pola of polaTerlarang(a.nama, a.domain)) expect(teks).not.toMatch(pola)
    })
  }
})

describe('port app finance', () => {
  it('lokasiKasPusat = kartu Rekening & Mutasi (aktif ber-grup, urut grup, bank dulu, saldo cadangan opening)', () => {
    const lok = lokasiKasPusat(
      [
        { id: 'a', kind: 'cash', grup: 'petty_cash', is_active: true, opening_balance: 0 },
        { id: 'b', kind: 'bank', grup: 'utama', is_active: true, opening_balance: 0 },
        { id: 'c', kind: 'bank', grup: 'petty_cash', is_active: true, opening_balance: 999 },
        { id: 'd', kind: 'bank', grup: null, is_active: true, opening_balance: 0 },
        { id: 'e', kind: 'bank', grup: 'bahan_baku', is_active: false, opening_balance: 0 },
      ],
      [
        { cash_location_id: 'a', saldo: 10 },
        { cash_location_id: 'b', saldo: 20 },
      ],
    )
    expect(lok.map((l) => [l.id, l.saldo])).toEqual([['b', 20], ['c', 999], ['a', 10]])
  })

  it('itemDanaKantor hanya waiting_verification; nominal = realisasi', () => {
    const desc = (o: object) => `[OFFICE_VCR] ${JSON.stringify(o)} | x`
    expect(itemDanaKantor({ description: desc({ st: 'verified', adv: 5 }), amount: 5, type: 'expense', created_at: 't' })).toBeNull()
    expect(itemDanaKantor({ description: desc({ st: 'waiting_verification', adv: 500, rel: 450 }), amount: 500, type: 'office_advance', created_at: 't' })?.nominal).toBe(450)
    expect(itemDanaKantor({ description: desc({ st: 'waiting_verification', adv: 500 }), amount: 300, type: 'office_advance', created_at: 't' })?.nominal).toBe(300)
  })

  it('itemBayarVendor dikurangi kredit retur, min 0', () => {
    expect(itemBayarVendor({ id: 'p', payment_status: 'pending', total: 1000, dibayar_kredit: 300, tanggal_po: 't' })?.nominal).toBe(700)
    expect(itemBayarVendor({ id: 'p', payment_status: 'unpaid', total: 1000, dibayar_kredit: 0, tanggal_po: 't' })).toBeNull()
  })
})
