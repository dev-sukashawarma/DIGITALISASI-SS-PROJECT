import { describe, it, expect } from 'vitest'
import {
  ambilItemRusakTanpaKurang,
  ambilItemSelisihKurang,
  getLabelResolusiSelisih,
  susunPayloadResolusiSj,
} from './resolusiSelisihSj'

describe('resolusiSelisihSj', () => {
  it('menyaring hanya item dengan qty_terima < qty_dikirim (> 0.0001)', () => {
    const list = ambilItemSelisihKurang([
      { id: '1', qty_dikirim: 5, qty_terima: 3, bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
      { id: '2', qty_dikirim: 10, qty_terima: 10, bahan_baku: { nama: 'AYAM', satuan: 'Pack' } },
      { id: '3', qty_dikirim: 4, qty_terima: null, bahan_baku: { nama: 'KEJU', satuan: 'Pack' } },
      { id: '4', qty_dikirim: 1, qty_terima: 0.99995, bahan_baku: { nama: 'FOIL', satuan: 'Dus' } },
    ])

    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: '1',
      nama: 'SAPI',
      satuan: 'Blok',
      qtyDikirim: 5,
      qtyTerima: 3,
      qtySelisih: 2,
      vendorNama: null,
    })
  })

  it('mengonversi qty ke satuan_distribusi agar cocok dengan tabel manifest (Dus -> Roll/Pack)', () => {
    const list = ambilItemSelisihKurang([
      {
        id: '1',
        qty_dikirim: 1,
        qty_terima: 20 / 24,
        bahan_baku: {
          nama: 'FOIL 7,6M',
          satuan: 'Dus',
          satuan_tengah: 'Roll',
          faktor_tengah: 24,
          satuan_distribusi: 'roll',
        },
      },
      {
        id: '2',
        qty_dikirim: 0.5,
        qty_terima: 0.3,
        bahan_baku: {
          nama: 'SAUS',
          satuan: 'Dus',
          satuan_tengah: 'Pack',
          faktor_tengah: 10,
          satuan_distribusi: 'Pack',
        },
      },
    ])

    expect(list[0]).toMatchObject({ nama: 'FOIL 7,6M', satuan: 'roll', qtyDikirim: 24, qtyTerima: 20, qtySelisih: 4 })
    expect(list[1]).toMatchObject({ nama: 'SAUS', satuan: 'Pack', qtyDikirim: 5, qtyTerima: 3, qtySelisih: 2 })
  })

  it('menampilkan nama vendor saat satu SJ punya >1 vendor untuk bahan yang sama', () => {
    const list = ambilItemSelisihKurang([
      { id: 'a', bahan_baku_id: 'sapi', qty_dikirim: 5, qty_terima: 3, vendor: { id: 'v1', nama: 'Sapi Warna' }, bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
      { id: 'b', bahan_baku_id: 'sapi', qty_dikirim: 4, qty_terima: 2, vendor: { id: 'v2', nama: 'TIS FOOD' }, bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
    ])

    expect(list[0].vendorNama).toBe('Sapi Warna')
    expect(list[1].vendorNama).toBe('TIS FOOD')
  })

  it('mendeteksi item rusak meski qty_terima sama dengan qty_dikirim', () => {
    const rusak = ambilItemRusakTanpaKurang([
      { id: 'r1', qty_dikirim: 5, qty_terima: 5, kondisi: 'rusak', catatan: 'kemasan robek', bahan_baku: { nama: 'SAPI', satuan: 'Blok' } },
      { id: 'r2', qty_dikirim: 5, qty_terima: 3, kondisi: 'rusak', catatan: 'kurang 2', bahan_baku: { nama: 'AYAM', satuan: 'Kg' } },
    ])
    expect(rusak).toHaveLength(1)
    expect(rusak[0]).toMatchObject({ id: 'r1', nama: 'SAPI', catatan: 'kemasan robek' })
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
