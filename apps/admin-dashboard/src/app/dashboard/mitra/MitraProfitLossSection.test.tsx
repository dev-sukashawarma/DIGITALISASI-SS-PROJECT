import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import type { ComprehensiveMitraPnl } from '@/app/actions/mitraPnl'
import type { RincianPotongan } from '@/lib/mitra/rincianPotongan'
import { MitraProfitLossSection } from './MitraProfitLossSection'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/mitra',
  useSearchParams: () => new URLSearchParams(),
}))

/** Rupiah seperti Intl id-ID (spasi setelah "Rp" bisa NBSP). */
const rp = (n: number) => new RegExp(`Rp\\s${n.toLocaleString('id-ID').replace(/\./g, '\\.')}$`)

const rincianDasar: RincianPotongan = {
  platforms: [
    { platform: 'gofood', omzet: 10_000_000, orderCount: 120, komisi: 1_200_000, promoMerchant: 300_000, tanpaRincian: 0, total: 1_500_000, harian: [] },
    { platform: 'grabfood', omzet: 5_000_000, orderCount: 60, komisi: 800_000, promoMerchant: 0, tanpaRincian: 0, total: 800_000, harian: [] },
  ],
  foodAppsTanpaPlatform: 0,
  kasir: 50_000,
  selisih: 0,
  total: 2_350_000,
}

function buatPnl(over: Partial<ComprehensiveMitraPnl> = {}): ComprehensiveMitraPnl {
  const totalDeductions = over.rincianPotongan?.total ?? 2_350_000
  return {
    period: { from: '2026-12-01', to: '2026-12-13' },
    outletName: 'MITRA CIBINONG',
    profitSharingPct: 50,
    summary: {
      grossRevenue: 112_565_286, totalDeductions, netRevenue: 112_565_286 - totalDeductions,
      totalCogs: 61_691_873, grossProfit: 112_565_286 - totalDeductions - 61_691_873,
      totalOpex: 15_000_000, totalWaste: 700_000, managementFeePct: 0, managementFeeAmount: 0,
      netProfit: 5_000_000, mitraShare: 2_500_000, profitMarginPct: 4, policyStatus: 'Aktif', isBep: true, profitSharingActive: true,
    },
    channels: {
      pos: { revenue: 37_705_286, cogs: 24_990_488, deductions: 50_000, grossProfit: 1, orderCount: 10 },
      foodApps: { revenue: 15_000_000, cogs: 30_010_438, deductions: 2_300_000, grossProfit: 1, orderCount: 180, grab: 5_000_000, gofood: 10_000_000, shopeefood: 0 },
      tiktok: { revenue: 0, cogs: 0, deductions: 0, grossProfit: 0, orderCount: 0 },
    },
    opex: { categories: [], totalPettyCash: 0, totalMonthly: 0, grandTotal: 15_000_000 },
    investment: { totalModal: 1, totalProfitDistributed: 0, bepPercentage: 100, roi: 0 },
    dataStatus: { isClosingFinal: false, missingSettlements: [] },
    rincianPotongan: rincianDasar,
    ...over,
  }
}

function tampilkan(pnl: ComprehensiveMitraPnl) {
  return render(
    <MitraProfitLossSection pnlData={pnl} currentFilter={{ from: '2026-12-01', to: '2026-12-13', outletId: 'all' }} onFilterChange={() => {}} />
  )
}

function bukaAdminFee() {
  fireEvent.click(screen.getByRole('button', { name: /Lihat rincian Admin Fee/ }))
  return within(screen.getByRole('dialog'))
}

describe('MitraProfitLossSection — kartu HPP & Admin Fee', () => {
  it('kartu HPP dan Admin Fee terpisah', () => {
    tampilkan(buatPnl())
    expect(screen.getByText('Biaya Bahan (HPP)')).toBeInTheDocument()
    expect(screen.getByText('Admin Fee & Potongan')).toBeInTheDocument()
    expect(screen.getByText(/^-Rp\s61\.691\.873$/)).toBeInTheDocument()
    expect(screen.getByText(/^-Rp\s2\.350\.000$/)).toBeInTheDocument()
    expect(screen.queryByText(/HPP & Potongan/)).toBeNull()
  })

  it('rincian per aplikasi', () => {
    tampilkan(buatPnl())
    const d = bukaAdminFee()
    expect(d.getByText('GoFood')).toBeInTheDocument()
    expect(d.getByText(rp(1_200_000))).toBeInTheDocument()
    expect(d.getByText('GrabFood')).toBeInTheDocument()
    expect(d.getByText('Diskon kasir (POS)')).toBeInTheDocument()
    expect(within(d.getByTestId('total-potongan')).getByText(rp(2_350_000))).toBeInTheDocument()
    expect(d.queryByText('ShopeeFood')).toBeNull()
  })

  it('admin fee menyusul bila settlement belum masuk', () => {
    tampilkan(buatPnl({ dataStatus: { isClosingFinal: false, missingSettlements: [{ date: '2026-12-13', platform: 'gofood' }] } }))
    const d = bukaAdminFee()
    expect(within(d.getByTestId('potongan-gofood')).getByText(/Admin fee menyusul/)).toBeInTheDocument()
    expect(within(d.getByTestId('potongan-grabfood')).queryByText(/Admin fee menyusul/)).toBeNull()
  })

  it('bulan closing tidak terinci per aplikasi', () => {
    tampilkan(buatPnl({
      rincianPotongan: { platforms: [], foodAppsTanpaPlatform: 30_766_026, kasir: 0, selisih: 0, total: 30_766_026 },
    }))
    const d = bukaAdminFee()
    expect(d.getByText(/belum terinci per aplikasi/)).toBeInTheDocument()
    expect(d.getAllByText(rp(30_766_026)).length).toBeGreaterThan(0)
  })

  it('tanpa rincianPotongan tetap tampil total', () => {
    tampilkan(buatPnl({ rincianPotongan: undefined }))
    expect(screen.getByText(/^-Rp\s2\.350\.000$/)).toBeInTheDocument()
    const d = bukaAdminFee()
    expect(d.getByText(/Rincian per aplikasi belum tersedia/)).toBeInTheDocument()
  })

  it('kosong: belum ada potongan aplikasi', () => {
    tampilkan(buatPnl({ rincianPotongan: { platforms: [], foodAppsTanpaPlatform: 0, kasir: 0, selisih: 0, total: 0 } }))
    const d = bukaAdminFee()
    expect(d.getByText(/Belum ada potongan aplikasi pada periode ini/)).toBeInTheDocument()
  })

  it('konsolidasi semua outlet tetap menampilkan rincian', () => {
    tampilkan(buatPnl({ outletName: 'Semua Outlet' }))
    const d = bukaAdminFee()
    expect(d.getByText('GoFood')).toBeInTheDocument()
  })

  it('detail Food Apps memakai rincian per aplikasi tanpa diskon kasir', () => {
    tampilkan(buatPnl())
    fireEvent.click(screen.getByRole('button', { name: /Lihat rincian Food Apps/ }))
    const d = within(screen.getByRole('dialog'))
    expect(d.getByText('GoFood')).toBeInTheDocument()
    expect(d.queryByText('Diskon kasir (POS)')).toBeNull()
  })
})

describe('MitraProfitLossSection — bahasa awam', () => {
  it('label ramah, tombol istilah, dan ringkasan alur uang', () => {
    tampilkan(buatPnl())
    expect(screen.queryByText('Gross Profit')).toBeNull()
    expect(screen.getAllByText('Laba Kotor').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Apa itu Admin Fee/ })).toBeInTheDocument()
    const ringkas = screen.getByRole('list', { name: /Ringkasnya/ })
    expect(within(ringkas).getByText(/Uang masuk dari penjualan/)).toBeInTheDocument()
    expect(within(ringkas).getAllByRole('listitem').length).toBe(5)
  })

  it('tombol istilah membuka penjelasan singkat dan tautan panduan', () => {
    tampilkan(buatPnl())
    fireEvent.click(screen.getByRole('button', { name: /Apa itu Biaya Bahan/ }))
    const link = screen.getByRole('link', { name: /Baca selengkapnya/ })
    expect(link).toHaveAttribute('href', '/dashboard/mitra/panduan#hpp')
  })
})

describe('MitraProfitLossSection — angka kartu tidak terpotong', () => {
  it('nominal kartu tidak memakai truncate dan 5 kolom hanya di layar sangat lebar', () => {
    const { container } = tampilkan(buatPnl())
    const nominal = screen.getByText(/^-Rp\s61\.691\.873$/)
    expect(nominal.className).not.toMatch(/truncate/)
    const grid = nominal.closest('div.grid') as HTMLElement
    expect(grid.className).toMatch(/2xl:grid-cols-5/)
    expect(grid.className).not.toMatch(/(^|\s)xl:grid-cols-5/)
    expect(container).toBeTruthy()
  })
})

describe('MitraProfitLossSection — perapihan review', () => {
  it('tidak menandai "menyusul" pada platform yang seluruhnya dari tutup buku', () => {
    tampilkan(buatPnl({
      dataStatus: { isClosingFinal: false, missingSettlements: [{ date: '2026-11-20', platform: 'tiktokgo' }] },
      rincianPotongan: {
        platforms: [{ platform: 'tiktokgo', omzet: 9_000_000, orderCount: 0, komisi: 0, promoMerchant: 0, tanpaRincian: 895_287, total: 895_287, harian: [] }],
        foodAppsTanpaPlatform: 0, kasir: 0, selisih: 0, total: 895_287,
      },
    }))
    const d = bukaAdminFee()
    expect(within(d.getByTestId('potongan-tiktokgo')).queryByText(/Admin fee menyusul/)).toBeNull()
  })

  it('modal Food Apps tidak menampilkan total potongan dua kali', () => {
    tampilkan(buatPnl())
    fireEvent.click(screen.getByRole('button', { name: /Lihat rincian Food Apps/ }))
    const d = within(screen.getByRole('dialog'))
    expect(d.queryAllByText(rp(2_300_000)).length).toBe(1)
  })

  it('kartu OPEX bisa dibuka dengan keyboard', () => {
    tampilkan(buatPnl())
    const kartu = screen.getByRole('button', { name: /Lihat rincian Biaya Operasional/ })
    fireEvent.keyDown(kartu, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('popover istilah adalah dialog dan fokus pindah ke dalamnya', () => {
    tampilkan(buatPnl())
    fireEvent.click(screen.getByRole('button', { name: /Apa itu Biaya Bahan/ }))
    const pop = screen.getByRole('dialog', { name: /Biaya Bahan/ })
    expect(pop.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(pop, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: /Biaya Bahan/ })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Apa itu Biaya Bahan/ }))
  })
})

describe('MitraProfitLossSection — rincian harian ala settlement', () => {
  const hari = (tanggal: string, omzet: number, orderCount: number, komisi: number, promoMerchant: number) =>
    ({ tanggal, omzet, orderCount, komisi, promoMerchant, tanpaRincian: 0, total: komisi + promoMerchant })

  const rincianHarian: RincianPotongan = {
    platforms: [{
      platform: 'gofood', omzet: 3_000_000, orderCount: 30, komisi: 600_000, promoMerchant: 100_000, tanpaRincian: 0, total: 700_000,
      harian: [hari('2026-12-01', 1_000_000, 10, 200_000, 0), hari('2026-12-02', 2_000_000, 20, 400_000, 100_000)],
    }],
    foodAppsTanpaPlatform: 0, kasir: 0, selisih: 0, total: 700_000,
  }

  it('ringkasan platform memuat uang diterima bersih', () => {
    tampilkan(buatPnl({ rincianPotongan: rincianHarian }))
    const blok = within(bukaAdminFee().getByTestId('potongan-gofood'))
    expect(blok.getByText('Diterima bersih dari GoFood')).toBeInTheDocument()
    expect(blok.getAllByText(rp(2_300_000)).length).toBeGreaterThan(0)
  })

  it('tabel per hari terbuka lewat tombol dan menampilkan tiap tanggal', () => {
    tampilkan(buatPnl({
      rincianPotongan: rincianHarian,
      dataStatus: { isClosingFinal: false, missingSettlements: [{ date: '2026-12-02', platform: 'gofood' }] },
    }))
    const blok = within(bukaAdminFee().getByTestId('potongan-gofood'))
    expect(blok.queryByTestId('harian-gofood')).toBeNull()
    fireEvent.click(blok.getByRole('button', { name: /Lihat per hari \(2 hari\)/ }))
    const tabel = within(blok.getByTestId('harian-gofood'))
    const baris = tabel.getAllByRole('row')
    // kepala + 2 hari + total
    expect(baris).toHaveLength(4)
    expect(within(baris[1]).getByText(/1 Des/)).toBeInTheDocument()
    expect(within(baris[1]).getByText(rp(800_000))).toBeInTheDocument()
    expect(within(baris[2]).getByText(/menyusul/i)).toBeInTheDocument()
    expect(within(baris[1]).queryByText(/menyusul/i)).toBeNull()
    expect(within(baris[3]).getByText(rp(2_300_000))).toBeInTheDocument()
  })

  it('memberi catatan bila sebagian potongan dari bulan tutup buku', () => {
    tampilkan(buatPnl({
      rincianPotongan: {
        ...rincianHarian,
        platforms: [{ ...rincianHarian.platforms[0], tanpaRincian: 50_000, total: 750_000 }],
        total: 750_000,
      },
    }))
    const blok = within(bukaAdminFee().getByTestId('potongan-gofood'))
    fireEvent.click(blok.getByRole('button', { name: /Lihat per hari/ }))
    expect(blok.getByText(/tutup buku.*tidak terinci per hari/)).toBeInTheDocument()
  })

  it('tanpa data harian tidak ada tombol per hari', () => {
    tampilkan(buatPnl())
    const blok = within(bukaAdminFee().getByTestId('potongan-gofood'))
    expect(blok.queryByRole('button', { name: /Lihat per hari/ })).toBeNull()
  })
})

describe('MitraProfitLossSection — fee manajemen saat rugi', () => {
  it('menampilkan fee manajemen Rp 0 dengan keterangan belum untung (bukan BEP 100%) saat rugi', () => {
    const base = buatPnl()
    tampilkan(buatPnl({
      profitSharingPct: 100,
      summary: {
        ...base.summary,
        isBep: false,
        managementFeePct: 0,
        managementFeeAmount: 0,
        netProfit: -500_000,
        mitraShare: 0,
      },
    }))
    expect(screen.getByText(/Fee manajemen Rp 0 — outlet belum untung/)).toBeInTheDocument()
    expect(screen.queryByText(/Bebas fee manajemen — sudah BEP 100%/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Lihat rincian bagi hasil/ }))
    const modal = within(screen.getByRole('dialog'))
    expect(modal.getByText(/tidak dipotong saat rugi/)).toBeInTheDocument()
    expect(modal.queryByText(/Bebas Fee BEP 100%/)).toBeNull()
  })
})
