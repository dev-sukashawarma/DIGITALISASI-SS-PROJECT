import { readFileSync } from 'fs'
import { resolve } from 'path'

const FINANCE_SRC = resolve(__dirname, '../..')
const ADMIN_SRC = resolve(__dirname, '../../../../admin-dashboard/src')
const norm = (s: string) => s.replace(/\r\n/g, '\n').trimEnd()
const baca = (p: string) => norm(readFileSync(p, 'utf8'))

/**
 * Laporan Pembelian di admin-dashboard (tab Pengeluaran & Fluktuasi Harga) dan
 * di dashboard purchasing finance (Laporan › Belanja bahan & Fluktuasi harga)
 * memakai berkas yang sama. Ubah di admin-dashboard, salin ke sini.
 */
const BERKAS_IDENTIK = [
  'lib/pembelian/perubahanHarga.ts',
  'lib/pembelian/perubahanHarga.test.ts',
  'lib/pembelian/ringkasanPembelian.ts',
  'lib/pembelian/ringkasanPembelian.test.ts',
  'hooks/useRiwayatPembelian.ts',
  'components/laporanPembelian/bagian.tsx',
  'components/laporanPembelian/GrafikRiwayatHarga.tsx',
  'components/laporanPembelian/PengeluaranTab.tsx',
  'components/laporanPembelian/FluktuasiHargaTab.tsx',
]

describe('paritas Laporan Pembelian admin-dashboard ↔ finance', () => {
  it.each(BERKAS_IDENTIK)('%s identik', (berkas) => {
    expect(baca(resolve(FINANCE_SRC, berkas))).toBe(baca(resolve(ADMIN_SRC, berkas)))
  })
})
