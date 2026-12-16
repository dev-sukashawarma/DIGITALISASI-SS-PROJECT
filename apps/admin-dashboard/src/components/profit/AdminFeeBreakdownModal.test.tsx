import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AdminFeeBreakdownModal, type AdminFeeChannelItem } from './AdminFeeBreakdownModal'
import { rupiah } from '@/lib/format'

function buka(ch: AdminFeeChannelItem) {
  render(
    <AdminFeeBreakdownModal
      isOpen onClose={() => {}} periodLabel="p" scopeLabel="s" grossRevenue={ch.gross}
      totalAdminFee={ch.total} totalPromo={ch.promo} totalKomisi={ch.komisi} totalBiayaBayar={0}
      channels={[ch]} adjustments={[]} outlets={[]}
    />,
  )
  fireEvent.click(screen.getAllByText(ch.label)[0])
  return screen.getByText(/Isi potongan di file/).parentElement?.textContent ?? ''
}
const dasar = { gross: 1_000_000, biayaBayar: 0, orderCount: 10, outlets: [] }

describe('Modal Admin Fee — rincian per kolom file', () => {
  it('ShopeeFood: Voucher Toko & Ongkir terpisah, sisa promo, penyesuaian di komisi', () => {
    // komisi 150.000 di DB sudah termasuk penyesuaian −25.000 (refund) → komisi pokok 175.000.
    const kotak = buka({
      ...dasar, key: 'shopeefood', label: 'ShopeeFood', promo: 300_000, komisi: 150_000, total: 450_000, promoTerinci: 250_000,
      rincian: { voucher_makanan: 180_000, voucher_ongkir: 70_000, penyesuaian: -25_000, penyesuaian_info: 12_000 },
    })
    expect(kotak).toContain(`Voucher Toko / Diskon MenuPromo-${rupiah(180_000)}`)
    expect(kotak).toContain(`Beban Gratis Ongkir TokoPromo-${rupiah(70_000)}`)
    expect(kotak).toContain(`Komisi Platform ShopeeFoodKomisi-${rupiah(175_000)}`)
    expect(kotak).toContain(`Komplain PelangganKomisi+${rupiah(25_000)}-${rupiah(12_000)} bulan closing, tidak dihitung`)
    expect(kotak).toContain(`Promo tanpa rincian filePromo-${rupiah(50_000)}`)
  })

  it('ShopeeFood tanpa rincian: seluruh promo jadi "Promo tanpa rincian file"', () => {
    const kotak = buka({ ...dasar, key: 'shopeefood', label: 'ShopeeFood', promo: 300_000, komisi: 150_000, total: 450_000 })
    expect(kotak).toContain(`Promo tanpa rincian filePromo-${rupiah(300_000)}`)
    expect(kotak).toContain(`Komisi Platform ShopeeFoodKomisi-${rupiah(150_000)}`)
  })

  it('GrabFood: komisi pokok dipisah dari penyesuaian', () => {
    const kotak = buka({
      ...dasar, key: 'grabfood', label: 'GrabFood', promo: 200_000, komisi: 90_000, total: 290_000,
      rincian: { penyesuaian: 10_000 },
    })
    expect(kotak).toContain(`Diskon Promo RestoPromo-${rupiah(200_000)}`)
    expect(kotak).toContain(`Komisi Platform GrabKomisi-${rupiah(80_000)}`)
    expect(kotak).toContain(`Penyesuaian / Kompensasi GrabKomisi-${rupiah(10_000)}`)
  })

  it('TikTok Go: komisi = biaya platform + kreator + WHT, voucher TikTok hanya info', () => {
    const kotak = buka({
      ...dasar, key: 'tiktok', label: 'TikTok Go', promo: 0, komisi: 95_000, total: 95_000,
      rincian: { komisi_kreator: 10_000, pajak_wht: 5_000, subsidi_platform: 30_000 },
    })
    expect(kotak).toContain(`Biaya Platform TikTokKomisi-${rupiah(80_000)}`)
    expect(kotak).toContain(`Komisi Afiliasi KreatorKomisi-${rupiah(10_000)}`)
    expect(kotak).toContain(`Pajak WHTKomisi-${rupiah(5_000)}`)
    expect(kotak).toContain(`Subsidi Voucher TikTokTidak dihitung-${rupiah(30_000)}bukan beban toko`)
  })

  it('GoFood: Gopay promo ditandai kolom kembar, tidak dihitung dua kali', () => {
    const kotak = buka({ ...dasar, key: 'gofood', label: 'GoFood', promo: 120_000, komisi: 60_000, total: 180_000 })
    expect(kotak).toContain(`Diskon Promo MerchantPromo-${rupiah(120_000)}`)
    expect(kotak).toContain(`Komisi Platform GojekKomisi-${rupiah(60_000)}`)
    expect(kotak).toContain('sama dengan Promo · tidak dihitung dua kali')
  })
})
