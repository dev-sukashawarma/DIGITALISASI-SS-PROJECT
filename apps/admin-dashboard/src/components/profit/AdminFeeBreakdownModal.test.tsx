import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AdminFeeBreakdownModal, type AdminFeeChannelItem } from './AdminFeeBreakdownModal'
import { rupiah } from '@/lib/format'

const dasar = {
  key: 'shopeefood', label: 'ShopeeFood', gross: 1_000_000, komisi: 150_000, biayaBayar: 0,
  orderCount: 10, outlets: [],
}

function buka(ch: AdminFeeChannelItem) {
  render(
    <AdminFeeBreakdownModal
      isOpen onClose={() => {}} periodLabel="p" scopeLabel="s" grossRevenue={ch.gross}
      totalAdminFee={ch.total} totalPromo={ch.promo} totalKomisi={ch.komisi} totalBiayaBayar={0}
      channels={[ch]} adjustments={[]} outlets={[]}
    />,
  )
  fireEvent.click(screen.getAllByText('ShopeeFood')[0])
}

describe('Modal Admin Fee — rincian per kolom file', () => {
  it('menampilkan Voucher Toko & Ongkir terpisah, sisa promo, dan penyesuaian', () => {
    // komisi 150.000 di DB sudah termasuk penyesuaian −25.000 (refund) → komisi murni 175.000.
    buka({
      ...dasar, promo: 300_000, total: 450_000, promoTerinci: 250_000,
      rincian: { voucher_makanan: 180_000, voucher_ongkir: 70_000, penyesuaian: -25_000, penyesuaian_info: 12_000 },
    })
    const kotak = screen.getByText(/Isi potongan di file/).parentElement?.textContent ?? ''
    // Urutan baris mengikuti daftar kolom file: Voucher Toko, Ongkir, Komisi, Penyesuaian, Flash Sale, sisa.
    expect(kotak).toContain(`Voucher Toko / Diskon MenuBeban Toko-${rupiah(180_000)}`)
    expect(kotak).toContain(`Beban Gratis Ongkir TokoBeban Toko-${rupiah(70_000)}`)
    expect(kotak).toContain(`Komisi Platform ShopeeFoodBeban Platform-${rupiah(175_000)}`)
    expect(kotak).toContain(`Komplain PelangganBeban Toko+${rupiah(25_000)}sudah di angka Komisi-${rupiah(12_000)} bulan closing, tidak dihitung`)
    expect(kotak).toContain(`Promo tanpa rincian file-${rupiah(50_000)}`)
    expect(screen.queryByText(/digabung dengan/)).toBeNull()
  })

  it('tanpa rincian kembali ke angka gabungan', () => {
    buka({ ...dasar, promo: 300_000, total: 450_000 })
    expect(screen.getAllByText(/digabung dengan/).length).toBeGreaterThan(0)
    expect(screen.getByText(/diunggah ulang/)).toBeInTheDocument()
  })
})
