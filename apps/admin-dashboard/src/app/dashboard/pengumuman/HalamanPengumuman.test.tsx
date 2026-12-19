// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { HalamanPengumuman } from '../../../../../../packages/design-system/src/pengumuman/HalamanPengumuman'

// Klien Supabase tiruan: tidak ada permintaan yang keluar ke database.
function klienTiruan(rpcLain: Record<string, any> = {}, status: { id: string; tampil_beranda: boolean }[] = []) {
  const jawaban: Record<string, any> = {
    pengumuman_daftar: { data: [], error: null },
    buat_pengumuman: { data: 'id-baru', error: null },
    ...rpcLain,
  }
  const unggah = vi.fn(async () => ({ error: null }))
  return {
    rpc: vi.fn(async (nama: string, _argumen?: Record<string, unknown>) => jawaban[nama]),
    from: vi.fn(() => ({
      select: () => ({
        in: async () => ({ data: status, error: null }),
        eq: () => ({
          order: async () => ({
            data: [
              { id: '00000000-0000-0000-0000-000000000000', name: 'Placeholder' },
              { id: 'o1', name: 'Dramaga' },
            ],
            error: null,
          }),
        }),
      }),
    })),
    storage: { from: vi.fn(() => ({ upload: unggah, createSignedUrl: vi.fn() })) },
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'uid-1' } } })) },
    unggah,
  }
}

const panggilan = (klien: ReturnType<typeof klienTiruan>, nama: string) =>
  klien.rpc.mock.calls.filter((c) => c[0] === nama)

function isi(judul: string, teks: string) {
  fireEvent.change(screen.getByPlaceholderText('Mis. Jadwal libur akhir tahun'), { target: { value: judul } })
  fireEvent.change(screen.getByLabelText(/Isi pengumuman/), { target: { value: teks } })
}

const kirim = () => fireEvent.click(screen.getByRole('button', { name: /Kirim Pengumuman/ }))

afterEach(cleanup)

describe('HalamanPengumuman', () => {
  it('selain HR/Admin/Developer tidak mendapat formulir dan tidak memanggil server', () => {
    const klien = klienTiruan()
    render(<HalamanPengumuman supabase={klien} role="owner" />)
    expect(screen.getByText(/hanya untuk HR, Admin, dan Developer/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Kirim Pengumuman/ })).toBeNull()
    expect(klien.rpc).not.toHaveBeenCalled()
  })

  it('isian kosong ditahan sebelum konfirmasi', () => {
    const klien = klienTiruan()
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    kirim()
    expect(screen.getByRole('alert')).toHaveTextContent('Judul pengumuman wajib diisi.')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('baru terkirim setelah dikonfirmasi, lalu formulir kosong dan daftar dimuat ulang', async () => {
    const klien = klienTiruan()
    render(<HalamanPengumuman supabase={klien} role="developer" />)
    isi('  Libur  ', 'Besok libur.')
    kirim()
    expect(screen.getByRole('dialog')).toHaveTextContent('Semua karyawan')
    expect(panggilan(klien, 'buat_pengumuman')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    await screen.findByText('Pengumuman sudah terbit.')
    expect(panggilan(klien, 'buat_pengumuman')).toEqual([
      [
        'buat_pengumuman',
        {
          p_judul: 'Libur',
          p_isi: 'Besok libur.',
          p_gambar_path: null,
          p_target_jenis: 'semua',
          p_target_nilai: [],
        },
      ],
    ])
    expect(screen.getByPlaceholderText('Mis. Jadwal libur akhir tahun')).toHaveValue('')
    await waitFor(() => expect(panggilan(klien, 'pengumuman_daftar')).toHaveLength(2))
  })

  it('target outlet mengirim id outlet terpilih, tanpa outlet placeholder', async () => {
    const klien = klienTiruan()
    render(<HalamanPengumuman supabase={klien} role="admin" />)
    isi('Rapat', 'Jam 9.')
    fireEvent.click(screen.getByRole('button', { name: 'Outlet tertentu' }))
    fireEvent.click(await screen.findByLabelText('Dramaga'))
    expect(screen.queryByLabelText('Placeholder')).toBeNull()
    kirim()
    expect(screen.getByRole('dialog')).toHaveTextContent('Dramaga')
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    await screen.findByText('Pengumuman sudah terbit.')
    expect(panggilan(klien, 'buat_pengumuman')[0][1]).toMatchObject({
      p_target_jenis: 'outlet',
      p_target_nilai: ['o1'],
    })
  })

  it('gambar diunggah ke folder milik pembuat sebelum diterbitkan', async () => {
    const klien = klienTiruan()
    const { container } = render(<HalamanPengumuman supabase={klien} role="admin" />)
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    // SVG tidak diproses kompresor, jadi dipakai untuk menguji penolakan format.
    const berkas = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(berkas, { target: { files: [new File(['x'], 'a.svg', { type: 'image/svg+xml' })] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Format gambar harus JPG, PNG, atau WebP.')

    // jsdom tidak memuat gambar: tiru kompresor yang gagal sehingga berkas asli dipakai.
    const Asli = globalThis.Image
    globalThis.Image = class {
      onerror: (() => void) | null = null
      set src(_: string) {
        queueMicrotask(() => this.onerror?.())
      }
    } as any
    try {
      fireEvent.change(berkas, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } })
      await screen.findByAltText('Pratinjau gambar')
    } finally {
      globalThis.Image = Asli
    }

    isi('Foto', 'Lihat.')
    kirim()
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    await screen.findByText('Pengumuman sudah terbit.')
    const [path] = klien.unggah.mock.calls[0] as unknown as [string]
    expect(path).toMatch(/^uid-1\/[0-9a-f-]{36}\.png$/)
    expect(panggilan(klien, 'buat_pengumuman')[0][1]).toMatchObject({ p_gambar_path: `pengumuman/${path}` })
  })

  it('penolakan database ditampilkan apa adanya dan isian tidak hilang', async () => {
    const klien = klienTiruan({
      buat_pengumuman: {
        data: null,
        error: { code: 'P0001', message: 'Tidak ada karyawan aktif yang cocok dengan target ini.' },
      },
    })
    render(<HalamanPengumuman supabase={klien} role="admin" />)
    isi('Libur', 'Besok.')
    kirim()
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tidak ada karyawan aktif')
    expect(screen.getByPlaceholderText('Mis. Jadwal libur akhir tahun')).toHaveValue('Libur')
  })

  it('koneksi putus mengingatkan agar tidak terkirim dua kali', async () => {
    const klien = klienTiruan({
      buat_pengumuman: { data: null, error: { code: '', message: 'TypeError: Failed to fetch' } },
    })
    render(<HalamanPengumuman supabase={klien} role="admin" />)
    isi('Libur', 'Besok.')
    kirim()
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('supaya tidak terkirim dua kali')
    await waitFor(() => expect(panggilan(klien, 'pengumuman_daftar')).toHaveLength(2))
  })

  it('membuka kartu menampilkan jumlah dibaca dan bisa disaring', async () => {
    const klien = klienTiruan({
      pengumuman_daftar: {
        data: [
          {
            id: 'p1',
            judul: 'Seragam baru',
            isi: 'Pakai mulai Senin.',
            gambar_path: null,
            target_jenis: 'role',
            target_nilai: ['crew'],
            target_label: ['crew'],
            pembuat_nama: 'Indra',
            diterbitkan_at: '2026-12-19T03:30:00+00:00',
          },
        ],
        error: null,
      },
      pengumuman_pembaca: {
        data: [
          { staff_id: 'a', nama: 'Ani', role: 'crew', outlet_nama: 'Dramaga', sudah_dibaca: true, dibaca_at: '2026-12-19T04:00:00+00:00' },
          { staff_id: 'b', nama: 'Budi', role: 'crew', outlet_nama: null, sudah_dibaca: false, dibaca_at: null },
        ],
        error: null,
      },
    })
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    fireEvent.click(await screen.findByRole('button', { name: /Seragam baru/ }))
    expect(await screen.findByText('Dibaca 1 dari 2 penerima')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Belum baca' }))
    expect(screen.getByText('Budi')).toBeInTheDocument()
    expect(screen.queryByText('Ani')).toBeNull()
  })

  const satuPengumuman = {
    pengumuman_daftar: {
      data: [
        {
          id: 'p1',
          judul: 'Seragam baru',
          isi: 'Pakai mulai Senin.',
          gambar_path: null,
          target_jenis: 'semua',
          target_nilai: [],
          target_label: [],
          pembuat_nama: 'Indra',
          diterbitkan_at: '2026-12-19T03:30:00+00:00',
        },
      ],
      error: null,
    },
  }

  it('sakelar Beranda menyimpan pilihan dan berubah sesudah server menerima', async () => {
    const klien = klienTiruan(
      { ...satuPengumuman, atur_pengumuman_beranda: { data: null, error: null } },
      [{ id: 'p1', tampil_beranda: true }],
    )
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    const sakelar = await screen.findByRole('switch', { name: 'Tampil di Beranda SuperApp' })
    expect(sakelar).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(sakelar)
    await waitFor(() => expect(sakelar).toHaveAttribute('aria-checked', 'false'))
    expect(panggilan(klien, 'atur_pengumuman_beranda')).toEqual([
      ['atur_pengumuman_beranda', { p_id: 'p1', p_tampil: false }],
    ])
  })

  it('sakelar Beranda tidak berubah bila server menolak', async () => {
    const klien = klienTiruan(
      { ...satuPengumuman, atur_pengumuman_beranda: { data: null, error: { code: 'P0001', message: 'Ditolak.' } } },
      [{ id: 'p1', tampil_beranda: true }],
    )
    render(<HalamanPengumuman supabase={klien} role="admin" />)
    const sakelar = await screen.findByRole('switch')
    fireEvent.click(sakelar)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ditolak.')
    expect(sakelar).toHaveAttribute('aria-checked', 'true')
  })

  it('jadwal Beranda di formulir disimpan setelah terbit, dalam WIB', async () => {
    const klien = klienTiruan({ atur_jadwal_beranda: { data: null, error: null } })
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    isi('Promo', 'Sampai akhir tahun.')
    fireEvent.change(screen.getByLabelText(/Tampil di Beranda sampai/), { target: { value: '2099-12-31T17:00' } })
    kirim()
    expect(screen.getByRole('dialog')).toHaveTextContent('Tampil di Beranda sampai')
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim' }))
    await screen.findByText('Pengumuman sudah terbit.')
    expect(panggilan(klien, 'atur_jadwal_beranda')).toEqual([
      ['atur_jadwal_beranda', { p_id: 'id-baru', p_sampai: '2099-12-31T10:00:00.000Z' }],
    ])
  })

  it('jadwal yang sudah lewat ditahan sebelum konfirmasi', () => {
    const klien = klienTiruan()
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    isi('Promo', 'x')
    fireEvent.change(screen.getByLabelText(/Tampil di Beranda sampai/), { target: { value: '2001-01-01T08:00' } })
    kirim()
    expect(screen.getByRole('alert')).toHaveTextContent('harus setelah sekarang')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('jadwal di kartu bisa disimpan dan dihapus', async () => {
    const klien = klienTiruan(
      { ...satuPengumuman, atur_jadwal_beranda: { data: null, error: null } },
      [{ id: 'p1', tampil_beranda: true, tampil_sampai: '2099-01-01T01:00:00+00:00' } as any],
    )
    render(<HalamanPengumuman supabase={klien} role="admin" />)
    expect(await screen.findByText(/Hilang otomatis dari Beranda/)).toBeInTheDocument()
    const input = screen.getByLabelText('Tampil sampai (WIB)')
    expect(input).toHaveValue('2099-01-01T08:00')
    fireEvent.click(screen.getByRole('button', { name: 'Hapus batas waktu' }))
    await screen.findByText('Tampil terus sampai dimatikan.')
    fireEvent.change(input, { target: { value: '2099-02-01T09:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    await screen.findByText(/Hilang otomatis dari Beranda/)
    expect(panggilan(klien, 'atur_jadwal_beranda').map((c) => c[1])).toEqual([
      { p_id: 'p1', p_sampai: null },
      { p_id: 'p1', p_sampai: '2099-02-01T02:30:00.000Z' },
    ])
  })

  it('pilihan cepat lama tampil mengisi jadwal dan saringan daftar menghitung status', async () => {
    const klien = klienTiruan(
      {
        pengumuman_daftar: {
          data: [
            { ...satuPengumuman.pengumuman_daftar.data[0], id: 'a', judul: 'Tampil' },
            { ...satuPengumuman.pengumuman_daftar.data[0], id: 'b', judul: 'Disembunyikan' },
          ],
          error: null,
        },
      },
      [
        { id: 'a', tampil_beranda: true },
        { id: 'b', tampil_beranda: false },
      ],
    )
    render(<HalamanPengumuman supabase={klien} role="admin_hr" />)
    fireEvent.click(screen.getByRole('button', { name: 'Besok' }))
    expect((screen.getByLabelText(/Tampil di Beranda sampai/) as HTMLInputElement).value).toMatch(/T23:59$/)
    await screen.findByRole('heading', { name: 'Tampil' })
    fireEvent.click(screen.getByRole('button', { name: /^Tersembunyi/ }))
    expect(screen.queryByRole('heading', { name: 'Tampil' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Disembunyikan' })).toBeInTheDocument()
  })
})
