import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MitraOutletProvider } from './MitraOutletContext'
import { MitraDashboardView } from './MitraDashboardView'
import { getMitraRoiStats } from '@/app/actions/mitraRoi'
import { getMitraComprehensivePnl } from '@/app/actions/mitraPnl'
import type { ComponentProps } from 'react'
import { MITRA_CLOSING_DATA_SEPTEMBER_2026 } from '@/app/actions/mitraPnlClosingData'

const CISEENG = '550e8400-e29b-41d4-a716-446655440017'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/mitra',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('next/dynamic', () => ({ default: () => () => null }))
vi.mock('@/hooks/useOwnerDashboardRealtime', () => ({ useOwnerDashboardRealtime: () => {} }))
vi.mock('@/app/actions/mitraPratinjau', () => ({ pilihMitraPratinjau: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/actions/mitraRoi', () => ({
  getMitraRoiStats: vi.fn(async () => ({
    roi: 28.7, bepPercentage: 28.7, totalProfitKumulatif: 57466426, systemProfitMitra: 4243082, historisProfitMitra: 53223344, nilaiInvestasi: 200000000,
  })),
}))
vi.mock('@/app/actions/mitraPnl', () => ({
  getMitraComprehensivePnl: vi.fn(async () => {
    const c = MITRA_CLOSING_DATA_SEPTEMBER_2026['550e8400-e29b-41d4-a716-446655440017']
    const kanal = (k: { revenue: number; cogs: number; deductions: number }) => ({ ...k, grossProfit: k.revenue - k.deductions - k.cogs, orderCount: 1 })
    return {
      period: { from: '2026-09-01', to: '2026-09-30' },
      outletName: c.name,
      profitSharingPct: 100,
      summary: { ...c.totals, profitMarginPct: 4.1, policyStatus: 'Closing September 2026', isBep: false, profitSharingActive: true },
      channels: { pos: kanal(c.pos), foodApps: { ...kanal(c.foodApps), grab: 0, gofood: 0, shopeefood: 0 }, tiktok: kanal(c.tiktok) },
      opex: {
        categories: (c.opexLines ?? []).map(l => ({ category: l.label, amount: l.amount, items: [{ description: l.label, amount: l.amount, date: '2026-09-30', source: l.source }] })),
        totalPettyCash: 1858000, totalMonthly: 9403845, grandTotal: c.totals.totalOpex,
      },
      investment: { totalModal: 200000000, totalProfitDistributed: 53223344, bepPercentage: 26.6, roi: 26.6 },
      bulanClosing: ['September 2026'],
    }
  }),
}))
vi.mock('@/lib/supabase', () => {
  const rantai: any = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok: any) => ok({ data: [], error: null }) : () => rantai) })
  return { createClient: () => ({ from: () => rantai }) }
})

const profil = { id: 'profil-ciseeng', user_id: 'user-ciseeng', nama_mitra: 'Mitra Ciseeng', outlet_ids: [CISEENG], bank_name: 'BCA', bank_account_number: '123', bank_account_holder: 'Mitra', status: 'aktif' }
const outlets = [{ id: CISEENG, name: 'MITRA CISEENG' }]
const roiServer = { ok: true, roi: 28.7, bepPercentage: 28.7, totalProfitKumulatif: 57466426, systemProfitMitra: 4243082, historisProfitMitra: 53223344, nilaiInvestasi: 200000000 }
const dasar: ComponentProps<typeof MitraDashboardView> = {
  mitra: profil, outlets, investasiMap: { [CISEENG]: 200000000 }, trendKpiRows: [],
  currentFilter: { from: '2026-09-01', to: '2026-09-30', outletId: 'all', source: 'all' },
  roiOutletKey: CISEENG, lastUpdated: '2026-10-12T00:00:00Z',
}

// Meniru promise prop dari React Flight di browser: turunan Promise.prototype, tetapi
// `then` tidak mengembalikan promise baru — sehingga `.catch()` menghasilkan undefined.
function janjiFlight<T>(nilai: T): Promise<T> {
  const p = Object.create(Promise.prototype)
  p.then = (res?: (v: T) => unknown) => { queueMicrotask(() => res?.(nilai)) }
  return p
}

describe('muat awal dashboard mitra', () => {
  it('Laba Rugi & ROI dari server dipakai langsung — browser tidak memanggil ulang', async () => {
    vi.mocked(getMitraRoiStats).mockClear()
    vi.mocked(getMitraComprehensivePnl).mockClear()
    const pnl = await (getMitraComprehensivePnl as any)()
    vi.mocked(getMitraComprehensivePnl).mockClear()
    const { container } = render(
      <MitraOutletProvider profile={profil} outlets={outlets}>
        <MitraDashboardView {...dasar} pnlAwal={Promise.resolve(pnl)} roiAwal={Promise.resolve(roiServer)} />
      </MitraOutletProvider>
    )
    await waitFor(() => expect(screen.getByText(/Laba Rugi Operasional \(MITRA CISEENG\)/)).toBeInTheDocument())
    expect(container.textContent).toContain('2.010.408')
    expect(getMitraComprehensivePnl).not.toHaveBeenCalled()
    expect(getMitraRoiStats).not.toHaveBeenCalled()
  })

  it('render ulang sebelum/sesudah janji selesai tetap memakai janji yang sama — tanpa server action', async () => {
    const pnl = await (getMitraComprehensivePnl as any)()
    vi.mocked(getMitraRoiStats).mockClear()
    vi.mocked(getMitraComprehensivePnl).mockClear()
    let lepas!: (v: any) => void
    const pnlAwal = new Promise<any>(r => { lepas = r })
    const roiAwal = Promise.resolve(roiServer)
    const ui = (filter: any) => (
      <MitraOutletProvider profile={profil} outlets={outlets}>
        <MitraDashboardView {...dasar} currentFilter={filter} pnlAwal={pnlAwal} roiAwal={roiAwal} />
      </MitraOutletProvider>
    )
    const { rerender } = render(ui({ ...dasar.currentFilter }))
    // Objek filter baru (nilai sama) memicu effect berjalan ulang saat janji belum selesai.
    rerender(ui({ ...dasar.currentFilter }))
    lepas(pnl)
    await waitFor(() => expect(screen.getByText(/Laba Rugi Operasional \(MITRA CISEENG\)/)).toBeInTheDocument())
    rerender(ui({ ...dasar.currentFilter }))
    await new Promise(r => setTimeout(r, 50))
    expect(getMitraComprehensivePnl).not.toHaveBeenCalled()
    expect(getMitraRoiStats).not.toHaveBeenCalled()
  })

  it('refresh realtime (promise baru, filter & outlet sama): angka lama tetap tampil, tanpa skeleton', async () => {
    const pnl = await (getMitraComprehensivePnl as any)()
    const ui = (pnlAwal: Promise<any>) => (
      <MitraOutletProvider profile={profil} outlets={outlets}>
        <MitraDashboardView {...dasar} currentFilter={{ ...dasar.currentFilter }} pnlAwal={pnlAwal} roiAwal={Promise.resolve(roiServer)} />
      </MitraOutletProvider>
    )
    const { rerender, container } = render(ui(Promise.resolve(pnl)))
    await waitFor(() => expect(container.textContent).toContain('2.010.408'))
    rerender(ui(new Promise(() => {})))
    await new Promise(r => setTimeout(r, 50))
    expect(container.textContent).toContain('2.010.408')
  })

  it('promise ala React Flight (then tanpa nilai balik) tetap terbaca — tanpa server action', async () => {
    const pnl = await (getMitraComprehensivePnl as any)()
    vi.mocked(getMitraRoiStats).mockClear()
    vi.mocked(getMitraComprehensivePnl).mockClear()
    const { container } = render(
      <MitraOutletProvider profile={profil} outlets={outlets}>
        <MitraDashboardView {...dasar} pnlAwal={janjiFlight(pnl)} roiAwal={janjiFlight(roiServer)} />
      </MitraOutletProvider>
    )
    await waitFor(() => expect(container.textContent).toContain('2.010.408'))
    await new Promise(r => setTimeout(r, 50))
    expect(getMitraComprehensivePnl).not.toHaveBeenCalled()
    expect(getMitraRoiStats).not.toHaveBeenCalled()
  })

  it('janji server gagal (null) → browser mengambil sendiri', async () => {
    vi.mocked(getMitraRoiStats).mockClear()
    vi.mocked(getMitraComprehensivePnl).mockClear()
    render(
      <MitraOutletProvider profile={profil} outlets={outlets}>
        <MitraDashboardView {...dasar} pnlAwal={Promise.resolve(null)} roiAwal={Promise.resolve({ ...roiServer, ok: false })} />
      </MitraOutletProvider>
    )
    await waitFor(() => expect(screen.getByText(/Laba Rugi Operasional \(MITRA CISEENG\)/)).toBeInTheDocument())
    expect(getMitraComprehensivePnl).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(getMitraRoiStats).toHaveBeenCalledTimes(1))
  })
})
