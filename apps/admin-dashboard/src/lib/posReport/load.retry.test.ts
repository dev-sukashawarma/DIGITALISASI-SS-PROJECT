import { describe, it, expect } from 'vitest'
import { fetchAllPages, isStatementTimeout } from './load'

const TIMEOUT = { code: '57014', message: 'canceling statement due to statement timeout' }

/** Query palsu: tiap panggilan .range() mengambil jawaban berikutnya dari antrean. */
function antrean(jawaban: Array<{ data?: any[] | null; error?: any }>) {
  let panggilan = 0
  const build = () => ({
    range: async () => {
      const j = jawaban[Math.min(panggilan, jawaban.length - 1)]
      panggilan++
      return { data: j.data ?? null, error: j.error ?? null }
    },
  })
  return { build, jumlah: () => panggilan }
}

describe('isStatementTimeout', () => {
  it('mengenali kode 57014 dan pesan Postgres', () => {
    expect(isStatementTimeout(TIMEOUT)).toBe(true)
    expect(isStatementTimeout({ message: 'canceling statement due to statement timeout' })).toBe(true)
    expect(isStatementTimeout({ code: '42501', message: 'permission denied' })).toBe(false)
    expect(isStatementTimeout(null)).toBe(false)
  })
})

describe('fetchAllPages', () => {
  it('mencoba ulang halaman yang kena timeout lalu berhasil', async () => {
    const q = antrean([{ error: TIMEOUT }, { data: [{ id: 1 }, { id: 2 }] }])
    const hasil = await fetchAllPages(q.build, 'uji', [0, 0])
    expect(hasil).toEqual([{ id: 1 }, { id: 2 }])
    expect(q.jumlah()).toBe(2)
  })

  it('menyerah setelah semua percobaan ulang tetap timeout', async () => {
    const q = antrean([{ error: TIMEOUT }])
    await expect(fetchAllPages(q.build, 'uji', [0, 0])).rejects.toThrow('uji: canceling statement due to statement timeout')
    expect(q.jumlah()).toBe(3)
  })

  it('error selain timeout tidak dicoba ulang', async () => {
    const q = antrean([{ error: { code: '42501', message: 'permission denied' } }])
    await expect(fetchAllPages(q.build, 'uji', [0, 0])).rejects.toThrow('uji: permission denied')
    expect(q.jumlah()).toBe(1)
  })

  it('tetap berpaginasi per 1.000 baris', async () => {
    const penuh = Array.from({ length: 1000 }, (_, i) => ({ id: i }))
    const q = antrean([{ data: penuh }, { error: TIMEOUT }, { data: [{ id: 1000 }] }])
    const hasil = await fetchAllPages(q.build, 'uji', [0])
    expect(hasil).toHaveLength(1001)
    expect(q.jumlah()).toBe(3)
  })
})
