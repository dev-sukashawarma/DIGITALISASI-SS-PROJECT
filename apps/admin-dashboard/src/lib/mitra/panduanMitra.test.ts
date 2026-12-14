// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { FAQ, ISTILAH } from './panduanMitra'

describe('panduanMitra', () => {
  it('istilah terkait FAQ semuanya terdefinisi', () => {
    for (const f of FAQ) for (const id of f.istilahTerkait ?? []) expect(ISTILAH[id], `${f.id} → ${id}`).toBeDefined()
  })

  it('id FAQ unik dan id istilah = kuncinya', () => {
    expect(new Set(FAQ.map(f => f.id)).size).toBe(FAQ.length)
    for (const [k, v] of Object.entries(ISTILAH)) expect(v.id).toBe(k)
  })

  it('id FAQ tidak bertabrakan dengan id istilah (anchor halaman panduan)', () => {
    const istilah = new Set(Object.keys(ISTILAH))
    for (const f of FAQ) expect(istilah.has(f.id), f.id).toBe(false)
  })

  it('tidak membuka catatan internal (rugi ditangguhkan, markup HPP)', () => {
    const semua = JSON.stringify({ FAQ, ISTILAH }).toLowerCase()
    expect(semua).not.toMatch(/ditangguhkan|markup|1,12|1\.12/)
  })

  it('jawaban persen bagi hasil menyebut berlaku sejak September 2026', () => {
    expect(FAQ.find(f => f.id === 'persen-bagian')!.jawab).toMatch(/sejak September 2026/)
  })

  it('setiap kelompok punya minimal 2 pertanyaan', () => {
    const per = new Map<string, number>()
    for (const f of FAQ) per.set(f.kelompok, (per.get(f.kelompok) ?? 0) + 1)
    expect([...per.keys()].sort()).toEqual(['Bagi Hasil & BEP', 'Membaca Laporan', 'Potongan Aplikasi', 'Waktu & Status Data'])
    for (const n of per.values()) expect(n).toBeGreaterThanOrEqual(2)
  })
})
