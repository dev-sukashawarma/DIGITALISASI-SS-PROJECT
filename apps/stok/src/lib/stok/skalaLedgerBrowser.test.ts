import { describe, expect, it, vi } from 'vitest'
import { fetchPenentuSkalaLedger } from './skalaLedgerBrowser'

describe('fetchPenentuSkalaLedger', () => {
  it('mengembalikan skala kosong tanpa memanggil RPC bila daftar outlet kosong', async () => {
    const rpc = vi.fn()
    const skala = await fetchPenentuSkalaLedger({ rpc }, [])
    expect(rpc).not.toHaveBeenCalled()
    expect(skala.barisSkalaBesar('o1', 'b1', '2026-12-15T00:00:00Z')).toBe(false)
  })

  it('memetakan transisi dari RPC transisi_skala_ledger per baris dan menangani epoch pasangan baru', async () => {
    const rpc = vi.fn().mockImplementation(() => {
      const result = {
        data: [
          { outlet_id: 'o1', bahan_baku_id: 'kulit16', transisi_at: '1970-01-01 00:00:00+00' },
          { outlet_id: 'o1', bahan_baku_id: 'ayam', transisi_at: '2026-12-10 22:00:00+07' },
          { outlet_id: 'o1', bahan_baku_id: 'legacy', transisi_at: null },
        ],
        error: null,
      }
      const chain: any = {
        order: () => chain,
        range: () => Promise.resolve(result),
      }
      return chain
    })

    const skala = await fetchPenentuSkalaLedger({ rpc }, ['o1', 'o1'], ['kulit16', 'ayam', 'legacy'])
    expect(rpc).toHaveBeenCalledWith('transisi_skala_ledger', {
      p_outlet_ids: ['o1'],
      p_bahan_ids: ['kulit16', 'ayam', 'legacy'],
    })
    expect(skala.barisSkalaBesar('o1', 'kulit16', '2026-12-15 16:47:36+07')).toBe(false)
    expect(skala.barisSkalaBesar('o1', 'ayam', '2026-12-10 15:00:00+07')).toBe(true)
    expect(skala.barisSkalaBesar('o1', 'ayam', '2026-12-10 23:00:00+07')).toBe(false)
    expect(skala.barisSkalaBesar('o1', 'legacy', '2026-12-15 16:47:36+07')).toBe(true)
  })
})
