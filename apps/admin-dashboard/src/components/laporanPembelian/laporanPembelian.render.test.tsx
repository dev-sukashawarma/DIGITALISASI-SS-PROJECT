import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import type { BarisPembelian } from '@/lib/pembelian/ringkasanPembelian'
import { tanggalWib, kurangiHari } from '@/lib/pembelian/perubahanHarga'

const hariIni = tanggalWib(new Date())
const lalu = (n: number) => kurangiHari(hariIni, n)

function b(p: Partial<BarisPembelian> & Pick<BarisPembelian, 'id' | 'bahan_baku_id' | 'nama' | 'po_id' | 'tanggal_po' | 'harga_terima'>): BarisPembelian {
  return {
    satuan: 'Dus',
    qty_terima: 2,
    nilai: p.harga_terima * (p.qty_terima ?? 2),
    nomor_po: `PO-${p.po_id}`,
    po_created_at: `${p.tanggal_po}T01:00:00Z`,
    tanggal_terima: p.tanggal_po,
    supplier_id: 'v1',
    supplier_nama: 'Vendor Satu',
    ...p,
  }
}

const DATA: BarisPembelian[] = [
  b({ id: '1', bahan_baku_id: 'kertas', nama: 'KERTAS STRUK', po_id: 'a', tanggal_po: lalu(50), harga_terima: 100_000 }),
  b({ id: '2', bahan_baku_id: 'kertas', nama: 'KERTAS STRUK', po_id: 'b', tanggal_po: lalu(5), harga_terima: 150_000, supplier_id: 'v2', supplier_nama: 'Vendor Dua' }),
  b({ id: '3', bahan_baku_id: 'kunyit', nama: 'KUNYIT', po_id: 'c', tanggal_po: lalu(40), harga_terima: 90_000 }),
  b({ id: '4', bahan_baku_id: 'kunyit', nama: 'KUNYIT', po_id: 'd', tanggal_po: lalu(3), harga_terima: 45_000 }),
  b({ id: '5', bahan_baku_id: 'ayam', nama: 'AYAM', po_id: 'd', tanggal_po: lalu(3), harga_terima: 49_500, qty_terima: 10 }),
]

vi.mock('@/hooks/useRiwayatPembelian', () => ({
  useRiwayatPembelian: () => ({ data: DATA, isLoading: false, error: null }),
}))

const replace = vi.fn()
let params = new URLSearchParams()
vi.mock('next/navigation', () => ({
  useSearchParams: () => params,
  useRouter: () => ({ replace }),
  usePathname: () => '/dashboard/reports/pembelian',
}))

import { LaporanPembelianView } from './LaporanPembelianView'

describe('Laporan Pembelian', () => {
  beforeEach(() => { params = new URLSearchParams(); replace.mockClear() })

  it('tab Pengeluaran: angka utama, saring per bahan lewat klik peringkat', () => {
    render(<LaporanPembelianView />)
    expect(screen.getByText('Total Belanja')).toBeTruthy()
    expect(screen.getByText('Belanja per Bulan')).toBeTruthy()

    const panelBahan = screen.getByText('Per Bahan').closest('section')!
    fireEvent.click(within(panelBahan).getByText('AYAM'))
    expect(screen.getByText('Disaring:')).toBeTruthy()
    const rincian = screen.getByText('Rincian Barang Diterima').closest('section')!
    expect(within(rincian).queryByText('KUNYIT')).toBeNull()
    expect(within(rincian).getByText('AYAM')).toBeTruthy()
  })

  it('pindah tab memperbarui alamat', () => {
    render(<LaporanPembelianView />)
    fireEvent.click(screen.getByRole('tab', { name: 'Fluktuasi Harga' }))
    expect(replace).toHaveBeenCalledWith('/dashboard/reports/pembelian?tab=harga', { scroll: false })
  })

  it('tab Fluktuasi Harga: daftar, filter arah, buka riwayat', () => {
    params = new URLSearchParams('tab=harga')
    render(<LaporanPembelianView />)
    expect(screen.getByText('KERTAS STRUK')).toBeTruthy()
    expect(screen.getByText('KUNYIT')).toBeTruthy()
    expect(screen.getByText(/Ganti vendor$/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Naik' }))
    expect(screen.queryByText('KUNYIT')).toBeNull()

    fireEvent.click(screen.getByText('KERTAS STRUK'))
    expect(screen.getByText('Jumlah pembelian')).toBeTruthy()
  })
})
