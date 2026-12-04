import type { NilaiPersediaanRow } from '@/lib/persediaan/nilaiPersediaan'
import type { KonteksPersediaan } from './tipe'

const GUDANG = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b90'

const baris = (
  outlet_id: string,
  outlet: string,
  outlet_type: string,
  bahan_baku_id: string,
  bahan: string,
  status: NilaiPersediaanRow['status'],
  nilai: number,
  nilai_min = nilai,
  nilai_max = nilai,
): NilaiPersediaanRow => ({
  outlet_id, outlet, outlet_type, bahan_baku_id, bahan, kategori: null, satuan: 'Kg', satuan_kecil: 'gram',
  kemasan_qty: 1000, harga_beli: status === 'data_belum_lengkap' ? null : 100_000, saldo: 1000, status,
  skala_pasti: status === 'pasti', jumlah_satuan_besar: 2.5, nilai, nilai_min, nilai_max, updated_at: null,
})

export const persediaanPalsu: KonteksPersediaan = {
  hariIni: '2026-12-04',
  nilai: async () => [
    baris(GUDANG, 'GUDANG PUSAT (HQ)', 'office', 'b1', 'SAPI', 'pasti', 5_000_000),
    baris(GUDANG, 'GUDANG PUSAT (HQ)', 'office', 'b2', 'AYAM', 'pasti', 3_000_000),
    baris('o1', 'SUKA SHAWARMA EMPANG', 'internal', 'b1', 'SAPI', 'pasti', 1_000_000),
    baris('o1', 'SUKA SHAWARMA EMPANG', 'internal', 'b3', 'FOIL', 'skala_belum_pasti', 200_000, 100_000, 400_000),
    baris('o2', 'MITRA CIBINONG', 'mitra', 'b4', 'GARAM', 'data_belum_lengkap', 0),
    baris('o3', 'KANTOR PUSAT', 'office', 'b2', 'AYAM', 'pasti', 50_000),
  ],
  selisihOpname: async () => ({
    outlets: [
      { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal' },
      { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra' },
    ],
    opname: [
      { id: 'op1', outlet_id: 'o1', tanggal: '2026-11-10', created_at: '2026-11-10T14:00:00Z' },
      { id: 'op2', outlet_id: 'o1', tanggal: '2026-11-11', created_at: '2026-11-11T14:00:00Z' },
      { id: 'op3', outlet_id: 'o2', tanggal: '2026-11-11', created_at: '2026-11-11T14:00:00Z' },
    ],
    items: [
      { opname_id: 'op1', outlet_id: 'o1', bahan_baku_id: 'b1', selisih: -500, harga_kecil: 100, harga_perkiraan: false, selisih_rp: -50_000 },
      { opname_id: 'op2', outlet_id: 'o1', bahan_baku_id: 'b1', selisih: -100, harga_kecil: 100, harga_perkiraan: false, selisih_rp: -10_000 },
      { opname_id: 'op2', outlet_id: 'o1', bahan_baku_id: 'b3', selisih: 200, harga_kecil: 15, harga_perkiraan: true, selisih_rp: 3_000 },
      { opname_id: 'op3', outlet_id: 'o2', bahan_baku_id: 'b2', selisih: -40, harga_kecil: 50, harga_perkiraan: false, selisih_rp: -2_000 },
    ],
    namaBahan: { b1: 'SAPI', b2: 'AYAM', b3: 'FOIL' },
  }),
}
