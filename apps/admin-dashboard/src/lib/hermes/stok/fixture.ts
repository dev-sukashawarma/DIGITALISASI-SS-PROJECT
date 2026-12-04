import type { KonteksStokHermes } from './tipe'
import { GUDANG_PUSAT_ID } from '@/lib/sukaBot/alat/stok'

const SAPI = { id: 'b-sapi', nama: 'SAPI', satuan: 'Pack', satuan_tengah: null, faktor_tengah: null, satuan_kecil: 'gram', faktor_tampilan: 1000 }

export const stokPalsu: KonteksStokHermes = {
  hariIni: '2026-10-07',
  outlets: [
    { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal', is_active: true },
    { id: GUDANG_PUSAT_ID, name: 'GUDANG PUSAT (HQ)', type: 'office', is_active: true },
  ],
  daftarBahan: async () => [SAPI],
  barisStok: async () => [
    { outlet_id: 'o1', bahan_baku_id: 'b-sapi', current_qty: 15, last_opname_date: '2026-10-06', saldo_is_gram: false },
    { outlet_id: GUDANG_PUSAT_ID, bahan_baku_id: 'b-sapi', current_qty: 120, last_opname_date: '2026-10-05', saldo_is_gram: false },
  ],
  suratJalan: async () => [
    {
      id: 'sj-1',
      outlet: 'SUKA SHAWARMA EMPANG',
      status: 'dikirim',
      tanggal: '2026-10-07',
      item: [
        { bahan: 'SAPI', satuan: 'Pack', qty_dikirim: 10, qty_terima: null, kondisi: 'baik', selisih: null },
      ],
    },
  ],
  opname: async () => [
    { outlet: 'SUKA SHAWARMA EMPANG', tanggal: '2026-10-06', status: 'finalized', tipe: 'harian' },
  ],
  permintaanBahan: async () => [
    { outlet: 'SUKA SHAWARMA EMPANG', tanggal: '2026-10-06', status: 'menunggu' },
  ],
  waste: async (opts) => ({
    periode: { dari: opts.dari, sampai: opts.sampai },
    total_laporan: 15,
    total_estimasi_kerugian: 250000,
    menunggu_persetujuan: { laporan: 0, estimasi_kerugian: 0 },
    top_bahan: [
      { bahan: 'SAPI', satuan: 'Pack', total_qty: 2, frekuensi: 2, estimasi_kerugian: 100000, faktor_dominan: 'gosong' },
    ],
    top_outlet: [
      { outlet: 'SUKA SHAWARMA EMPANG', frekuensi: 2, total_qty: 2, estimasi_kerugian: 100000 },
    ],
  }),
  wastePeriode: async ({ dari, sampai }) => ({
    dari,
    sampai,
    total_laporan: 3,
    total_nilai_waste: 150000,
    per_outlet: [
      { outlet: 'SUKA SHAWARMA EMPANG', tipe: 'internal', laporan: 2, nilai_waste: 100000 },
      { outlet: 'GUDANG PUSAT (HQ)', tipe: 'office', laporan: 1, nilai_waste: 50000 },
    ],
  }),
}
