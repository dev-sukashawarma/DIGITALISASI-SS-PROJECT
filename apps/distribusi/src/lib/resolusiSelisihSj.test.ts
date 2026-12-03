import { describe, it, expect } from 'vitest'
import {
  ambilItemSelisihKurang,
  getLabelResolusiSelisih,
  susunPayloadResolusiSj,
} from './resolusiSelisihSj'

describe('resolusiSelisihSj', () => {
  it('menyaring hanya item dengan qty_terima < qty_dikirim', () => {
    const list = ambilItemSelisihKurang([
      { id: '1', qty_dikirim: 5, qty_terima: 3, bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
      { id: '2', qty_dikirim: 10, qty_terima: 10, bahan_baku: { nama: 'AYAM', satuan: 'Pack' } },
      { id: '3', qty_dikirim: 4, qty_terima: null, bahan_baku: { nama: 'KEJU', satuan: 'Pack' } },
    ])

    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: '1',
      nama: 'SAPI',
      satuan: 'Blok',
      qtyDikirim: 5,
      qtyTerima: 3,
      qtySelisih: 2,
    })
  })

  it('memvalidasi semua item selisih wajib punya pilihan resolusi', () => {
    const items = ambilItemSelisihKurang([
      { id: '1', qty_dikirim: 5, qty_terima: 3, bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
      { id: '2', qty_dikirim: 4, qty_terima: 2, bahan_baku: { nama: 'AYAM', satuan: 'Pack' } },
    ])

    expect(susunPayloadResolusiSj(items, { '1': { tipe: 'kembali_gudang', catatan: '' } }).valid).toBe(false)

    const ok = susunPayloadResolusiSj(items, {
      '1': { tipe: 'kembali_gudang', catatan: '  tertinggal di freezer  ' },
      '2': { tipe: 'loss_perjalanan', catatan: '' },
    })
    expect(ok.valid).toBe(true)
    expect(ok.payload).toEqual([
      { surat_jalan_item_id: '1', tipe: 'kembali_gudang', catatan: 'tertinggal di freezer' },
      { surat_jalan_item_id: '2', tipe: 'loss_perjalanan', catatan: null },
    ])
  })

  it('mengembalikan label badge untuk tiap tipe resolusi', () => {
    expect(getLabelResolusiSelisih('kembali_gudang')?.label).toContain('Kembali')
    expect(getLabelResolusiSelisih('loss_perjalanan')?.label).toContain('Loss')
    expect(getLabelResolusiSelisih('salah_input_outlet')?.label).toContain('Salah Input')
    expect(getLabelResolusiSelisih(null)).toBeNull()
  })
})
