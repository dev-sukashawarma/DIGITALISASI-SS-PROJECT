import { describe, expect, it } from 'vitest'
import { NAV_GROUPS, saringNavGroups } from './navConfig'

const HALAMAN_GAJI = ['/payroll', '/eom-closing', '/crew-bonus', '/perizinan/kasbon']

describe('saringNavGroups', () => {
  it('tanpa izin gaji: halaman gaji hilang, menu lain tetap', () => {
    const hrefs = saringNavGroups(NAV_GROUPS, false).flatMap((g) => g.items.map((i) => i.href))
    for (const h of HALAMAN_GAJI) expect(hrefs).not.toContain(h)
    expect(hrefs).toContain('/staff')
    expect(hrefs).toContain('/perizinan/izin')
  })

  it('dengan izin gaji: semua halaman gaji tampil', () => {
    const hrefs = saringNavGroups(NAV_GROUPS, true).flatMap((g) => g.items.map((i) => i.href))
    for (const h of HALAMAN_GAJI) expect(hrefs).toContain(h)
  })

  it('grup yang kosong setelah disaring dibuang', () => {
    for (const g of saringNavGroups(NAV_GROUPS, false)) expect(g.items.length).toBeGreaterThan(0)
  })
})

describe('grup navigasi per PT', () => {
  it('Akbar Capital & Barmen punya Database Karyawan dan Payroll sendiri', () => {
    for (const [judul, seg] of [['Akbar Capital', 'akbar'], ['Barmen', 'barmen']] as const) {
      const g = NAV_GROUPS.find((x) => x.title === judul)
      expect(g?.items.map((i) => i.href)).toEqual([`/pt/${seg}/karyawan`, `/pt/${seg}/payroll`])
      expect(g?.items.find((i) => i.href.endsWith('/payroll'))?.butuhIzinGaji).toBe(true)
    }
  })
  it('tanpa izin gaji grup PT tetap ada, hanya menu karyawan', () => {
    const g = saringNavGroups(NAV_GROUPS, false).find((x) => x.title === 'Akbar Capital')
    expect(g?.items.map((i) => i.href)).toEqual(['/pt/akbar/karyawan'])
  })
})

describe('posisi grup PT', () => {
  it('Akbar Capital & Barmen paling bawah, sesudah Operasional Outlet, dengan pemisah', () => {
    const judul = NAV_GROUPS.map((g) => g.title)
    expect(judul.slice(-3)).toEqual(['Operasional Outlet', 'Akbar Capital', 'Barmen'])
    expect(NAV_GROUPS.find((g) => g.title === 'Akbar Capital')?.pemisahSebelum).toBe(true)
    expect(NAV_GROUPS.filter((g) => g.pemisahSebelum).length).toBe(1)
  })
})

describe('menu Pengumuman', () => {
  const href = (boleh: boolean) =>
    saringNavGroups(NAV_GROUPS, false, boleh).flatMap((g) => g.items.map((i) => i.href))

  it('hanya tampil untuk pembuat pengumuman', () => {
    expect(href(true)).toContain('/pengumuman')
    expect(href(false)).not.toContain('/pengumuman')
  })
})
