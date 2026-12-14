import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { FAQ, ISTILAH } from '@/lib/mitra/panduanMitra'
import PanduanMitraPage from './page'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/mitra/panduan',
  useSearchParams: () => new URLSearchParams(),
}))

describe('Halaman Panduan & FAQ mitra', () => {
  it('merender semua pertanyaan FAQ sebagai tombol akordion', () => {
    render(<PanduanMitraPage />)
    for (const f of FAQ) expect(screen.getByRole('button', { name: f.tanya })).toBeInTheDocument()
  })

  it('akordion membuka jawaban', () => {
    render(<PanduanMitraPage />)
    const t = screen.getByRole('button', { name: FAQ[0].tanya })
    expect(t).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(t)
    expect(t).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(FAQ[0].jawab)).toBeVisible()
  })

  it('cari menyaring pertanyaan', () => {
    render(<PanduanMitraPage />)
    fireEvent.change(screen.getByRole('searchbox', { name: /Cari/ }), { target: { value: 'admin fee' } })
    const cocok = FAQ.filter(f => `${f.tanya} ${f.jawab}`.toLowerCase().includes('admin fee'))
    expect(cocok.length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button').filter(b => FAQ.some(f => f.tanya === b.textContent)).length).toBe(cocok.length)
    fireEvent.change(screen.getByRole('searchbox', { name: /Cari/ }), { target: { value: 'zzzz tidak ada' } })
    expect(screen.getByText(/Tidak ketemu/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Saran & Kritik/ })).toHaveAttribute('href', '/dashboard/mitra/saran')
  })

  it('setiap istilah punya anchor', () => {
    const { container } = render(<PanduanMitraPage />)
    for (const id of Object.keys(ISTILAH)) expect(container.querySelector(`#${id}`)).not.toBeNull()
    expect(within(container.querySelector('#admin-fee') as HTMLElement).getByText(ISTILAH['admin-fee'].nama)).toBeInTheDocument()
  })
})

describe('Halaman Panduan — perapihan review', () => {
  it('setiap kelompok FAQ punya nama aksesibel', () => {
    render(<PanduanMitraPage />)
    expect(screen.getByRole('region', { name: 'Bagi Hasil & BEP' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Waktu & Status Data' })).toBeInTheDocument()
  })

  it('hasil pencarian terbuka tapi tetap bisa ditutup', () => {
    render(<PanduanMitraPage />)
    fireEvent.change(screen.getByRole('searchbox', { name: /Cari/ }), { target: { value: 'BEP' } })
    const t = screen.getByRole('button', { name: 'Apa itu BEP dan bagaimana menghitung persennya?' })
    expect(t).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(t)
    expect(t).toHaveAttribute('aria-expanded', 'false')
  })
})
