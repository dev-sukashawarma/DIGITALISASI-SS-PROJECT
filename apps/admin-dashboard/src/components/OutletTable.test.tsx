import { describe, it, expect, vi } from 'vitest'

// next/link di lingkungan uji memakai salinan React lain (useContext null);
// cukup jangkar biasa untuk memeriksa tujuan tautan.
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))
import { render, screen, fireEvent } from '@testing-library/react'
import { OutletTable } from './OutletTable'
import type { Outlet } from '@/lib/types'

const mockOutlets: Outlet[] = [
  {
    id: 'out-1',
    name: 'Suka Shawarma Margonda',
    slug: 'ss-margonda',
    address: 'Jl. Margonda Raya No. 100, Depok',
    lat: -6.3728,
    lng: 106.8317,
    type: 'internal',
    is_active: true,
    marquee_warning_threshold: 10,
    open_hour: '14:00',
    close_hour: '22:00',
  },
  {
    id: 'out-2',
    name: 'Suka Shawarma Tebet',
    slug: 'ss-tebet',
    address: 'Jl. Tebet Raya No. 45',
    lat: 0,
    lng: 0,
    type: 'mitra',
    is_active: false,
    marquee_warning_threshold: 15,
  },
]

describe('OutletTable', () => {
  it('merender empty state dengan benar saat rows kosong', () => {
    const onReset = vi.fn()
    render(<OutletTable rows={[]} onResetFilter={onReset} />)

    expect(screen.getByText('Tidak ada outlet yang sesuai')).toBeInTheDocument()
    const resetBtn = screen.getByRole('button', { name: /Reset Filter/i })
    fireEvent.click(resetBtn)
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('merender baris outlet beserta data pentingnya', () => {
    render(<OutletTable rows={mockOutlets} />)

    // Name and slug check
    expect(screen.getAllByText('Suka Shawarma Margonda').length).toBeGreaterThan(0)
    expect(screen.getAllByText('ss-margonda').length).toBeGreaterThan(0)

    // Badges check
    expect(screen.getAllByText('INTERNAL').length).toBeGreaterThan(0)
    expect(screen.getAllByText('MITRA').length).toBeGreaterThan(0)

    // Status check
    expect(screen.getAllByText('Aktif').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Nonaktif').length).toBeGreaterThan(0)
  })

  it('merender link Google Maps saat koordinat valid dan alert belum diatur saat koordinat 0,0', () => {
    render(<OutletTable rows={mockOutlets} />)

    // out-1 has coordinates (-6.3728, 106.8317)
    const mapLinks = screen.getAllByRole('link', { name: /Buka titik koordinat di Google Maps|Buka Google Maps/i })
    expect(mapLinks.length).toBeGreaterThan(0)
    expect(mapLinks[0]).toHaveAttribute('href', expect.stringContaining('google.com/maps?q=-6.3728,106.8317'))

    // out-2 has 0, 0 coordinates -> shows "Belum diatur" or "Titik GPS belum diatur"
    expect(screen.getAllByText(/Belum diatur/i).length).toBeGreaterThan(0)
  })

  it('memanggil handler aksi onEdit, onToggleActive, onDelete, onManageInvestment', () => {
    const onEdit = vi.fn()
    const onToggleActive = vi.fn()
    const onDelete = vi.fn()
    const onManageInvestment = vi.fn()

    render(
      <OutletTable
        rows={mockOutlets}
        onEdit={onEdit}
        onToggleActive={onToggleActive}
        onDelete={onDelete}
        onManageInvestment={onManageInvestment}
      />
    )

    // Trigger edit on first outlet
    const editBtns = screen.getAllByTitle('Edit Data Outlet')
    fireEvent.click(editBtns[0])
    expect(onEdit).toHaveBeenCalledWith(mockOutlets[0])

    // Outlet internal aktif: tombolnya Tutup Outlet (membuka wizard penutupan)
    const tutupBtns = screen.getAllByTitle('Tutup Outlet')
    fireEvent.click(tutupBtns[0])
    expect(onToggleActive).toHaveBeenCalledWith(mockOutlets[0])

    // Hapus hanya untuk outlet yang sudah ditutup (out-2 nonaktif)
    const deleteBtns = screen.getAllByTitle('Nonaktifkan & Hapus (Soft Delete)')
    fireEvent.click(deleteBtns[0])
    expect(onDelete).toHaveBeenCalledWith(mockOutlets[1])

    // Trigger manage investment on mitra outlet
    const investBtns = screen.getAllByTitle('Kelola Modal Mitra')
    fireEvent.click(investBtns[0])
    expect(onManageInvestment).toHaveBeenCalledWith(mockOutlets[1])
  })

  it('outlet internal/mitra nonaktif: tautan ke papan Penutupan, tanpa tombol Aktifkan', () => {
    render(<OutletTable rows={[mockOutlets[1]]} onToggleActive={vi.fn()} onDelete={vi.fn()} />)
    const tautan = screen.getAllByTitle('Papan Penutupan (buka kembali / bereskan)')
    expect(tautan[0].closest('a')?.getAttribute('href')).toBe('/dashboard/penutupan-outlet/out-2')
    expect(screen.queryByText('Aktifkan')).toBeNull()
    expect(screen.queryByTitle('Aktifkan Outlet')).toBeNull()
  })

  it('outlet internal aktif tidak punya tombol Hapus', () => {
    render(<OutletTable rows={[mockOutlets[0]]} onToggleActive={vi.fn()} onDelete={vi.fn()} />)
    expect(screen.queryByTitle('Nonaktifkan & Hapus (Soft Delete)')).toBeNull()
  })

  it('lokasi Sistem (office) tetap memakai toggle biasa', () => {
    const office: Outlet = { ...mockOutlets[0], id: 'out-9', name: 'Kantor', type: 'office' }
    const onToggleActive = vi.fn()
    render(<OutletTable rows={[office]} onToggleActive={onToggleActive} />)
    fireEvent.click(screen.getAllByTitle('Nonaktifkan Outlet')[0])
    expect(onToggleActive).toHaveBeenCalledWith(office)
  })

  it('lokasi Gudang (type=gudang) memakai wizard Tutup Outlet saat aktif dan menautkan ke Papan Penutupan saat nonaktif', () => {
    const gudangAktif: Outlet = { ...mockOutlets[0], id: 'gudang-sso', name: 'GUDANG SS ONLINE', type: 'gudang', is_active: true, status: 'active' }
    const onToggleActive = vi.fn()
    render(<OutletTable rows={[gudangAktif]} onToggleActive={onToggleActive} />)
    fireEvent.click(screen.getAllByTitle('Tutup Outlet')[0])
    expect(onToggleActive).toHaveBeenCalledWith(gudangAktif)

    const gudangTutup: Outlet = { ...gudangAktif, is_active: false, status: 'inactive' }
    render(<OutletTable rows={[gudangTutup]} onToggleActive={onToggleActive} />)
    const tautan = screen.getAllByTitle('Papan Penutupan (buka kembali / bereskan)')
    expect(tautan[0].closest('a')?.getAttribute('href')).toBe('/dashboard/penutupan-outlet/gudang-sso')
  })

  it('outlet Persiapan: badge menautkan ke papan, tanpa tombol aktifkan/hapus', () => {
    const outletsWithPending: Outlet[] = [
      ...mockOutlets,
      {
        id: 'out-3',
        name: 'Suka Shawarma Kemang',
        slug: 'ss-kemang',
        address: null,
        lat: -6.2,
        lng: 106.8,
        status: 'pending',
        is_active: false,
        type: 'internal',
        marquee_warning_threshold: 10,
      },
    ]
    const onToggleActive = vi.fn()
    const onDelete = vi.fn()
    render(<OutletTable rows={[outletsWithPending[2]]} onToggleActive={onToggleActive} onDelete={onDelete} />)
    const badge = screen.getAllByText('Persiapan')
    expect(badge.length).toBeGreaterThan(0)
    expect(badge[0].closest('a')?.getAttribute('href')).toBe('/dashboard/pembukaan-outlet/out-3')
    expect(screen.queryByTitle('Aktifkan Outlet')).toBeNull()
    expect(screen.queryByText('Aktifkan')).toBeNull()
    expect(screen.queryByText('Hapus')).toBeNull()
    expect(screen.queryByTitle('Nonaktifkan & Hapus (Soft Delete)')).toBeNull()
  })
})
