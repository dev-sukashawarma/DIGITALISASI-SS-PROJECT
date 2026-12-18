import { describe, it, expect } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { LedgerTransaksiSummary } from '@/types/stok'
import { infoCatatanWasteTerserap, lengkapiWasteTerserap } from './wasteTerserap'

const CATATAN = 'Approval waste (terserap opname 2026-12-17, tidak memotong stok lagi): Gosong / Rusak Masak'

function baris(over: Partial<LedgerTransaksiSummary> = {}): LedgerTransaksiSummary {
  return {
    transaksi_key: 'led-1', outlet_id: 'o1', created_at: '2026-12-18T01:46:00Z', jumlah_bahan: 1,
    ref_order_id: null, ref_opname_id: null, ref_shipment_id: null, ref_transfer_id: null,
    single_bahan_baku_id: 'b1', single_tipe: 'waste', single_qty: 0, single_catatan: CATATAN, single_saldo_sesudah: 38759,
    ...over,
  }
}

/** Supabase palsu: from(tabel).select().in() -> { data, error }. */
function fakeSupabase(tabel: Record<string, { data: unknown[] | null; error?: unknown }>) {
  const dipanggil: string[] = []
  const client = {
    from: (nama: string) => ({
      select: () => ({
        in: async () => {
          dipanggil.push(nama)
          const t = tabel[nama]
          return { data: t?.data ?? null, error: t?.error ?? null }
        },
      }),
    }),
  } as unknown as SupabaseClient
  return { client, dipanggil }
}

describe('infoCatatanWasteTerserap', () => {
  it('mengenali baris waste qty 0 dengan catatan terserap opname', () => {
    expect(infoCatatanWasteTerserap(baris())).toEqual({ opnameTanggal: '2026-12-17' })
  })
  it('bukan waste biasa (qty tidak 0), bukan tipe waste, atau catatan lain', () => {
    expect(infoCatatanWasteTerserap(baris({ single_qty: -200 }))).toBeNull()
    expect(infoCatatanWasteTerserap(baris({ single_tipe: 'adjustment' }))).toBeNull()
    expect(infoCatatanWasteTerserap(baris({ single_catatan: 'Approval waste: Basi' }))).toBeNull()
    expect(infoCatatanWasteTerserap(baris({ single_qty: null }))).toBeNull()
  })
})

describe('lengkapiWasteTerserap', () => {
  it('mengisi jumlah waste dari laporan dan tanggal opname', async () => {
    const { client } = fakeSupabase({
      ledger_stok: { data: [{ id: 'led-1', ref_waste_id: 'w-1' }] },
      stok_waste_reports: { data: [{ id: 'w-1', qty: '0.2' }] },
    })
    const [r] = await lengkapiWasteTerserap(client, [baris()])
    expect(r.waste_terserap).toEqual({ qty: 0.2, opname_tanggal: '2026-12-17' })
  })

  it('tanpa baris terserap: tidak ada query sama sekali', async () => {
    const { client, dipanggil } = fakeSupabase({})
    const rows = [baris({ single_qty: -5, single_catatan: 'Approval waste: Basi' })]
    expect(await lengkapiWasteTerserap(client, rows)).toBe(rows)
    expect(dipanggil).toEqual([])
  })

  it('gagal membaca laporan: baris dibiarkan apa adanya', async () => {
    const { client } = fakeSupabase({
      ledger_stok: { data: [{ id: 'led-1', ref_waste_id: 'w-1' }] },
      stok_waste_reports: { data: null, error: { message: 'x' } },
    })
    const [r] = await lengkapiWasteTerserap(client, [baris()])
    expect(r.waste_terserap).toBeUndefined()
  })

  it('baris lain tidak tersentuh', async () => {
    const { client } = fakeSupabase({
      ledger_stok: { data: [{ id: 'led-1', ref_waste_id: 'w-1' }] },
      stok_waste_reports: { data: [{ id: 'w-1', qty: 1 }] },
    })
    const lain = baris({ transaksi_key: 'led-2', single_tipe: 'pemakaian', single_qty: -3, single_catatan: null })
    const hasil = await lengkapiWasteTerserap(client, [baris(), lain])
    expect(hasil[1]).toBe(lain)
  })
})
