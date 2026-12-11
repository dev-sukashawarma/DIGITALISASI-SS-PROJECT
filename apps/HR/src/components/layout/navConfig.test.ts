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
