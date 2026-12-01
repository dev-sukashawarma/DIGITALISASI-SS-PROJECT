import { describe, it, expect } from 'vitest'
import { wajib } from './galat'

describe('wajib', () => {
  it('mengembalikan data bila tidak ada galat', () => {
    expect(wajib({ data: [1, 2], error: null }, 'item opname')).toEqual([1, 2])
  })

  it('melempar galat berkonteks bila kueri gagal', () => {
    expect(() => wajib({ data: null, error: { message: 'canceling statement due to statement timeout' } }, 'item opname')).toThrow(
      'Gagal memuat item opname: canceling statement due to statement timeout'
    )
  })

  it('data null tanpa galat dikembalikan apa adanya', () => {
    expect(wajib({ data: null, error: null }, 'x')).toBeNull()
  })
})
