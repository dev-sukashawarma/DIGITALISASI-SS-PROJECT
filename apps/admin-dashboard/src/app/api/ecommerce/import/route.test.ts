import { describe, it, expect } from 'vitest'
import { POST } from './route'

describe('POST /api/ecommerce/import (Fase 3 arsip)', () => {
  it('mengembalikan HTTP 410 Gone setelah SS Online ditutup permanen', async () => {
    const res = await POST()
    expect(res.status).toBe(410)
    const body = await res.json()
    expect(body.archived).toBe(true)
    expect(body.last_sales_date).toBe('2026-11-30')
    expect(String(body.error)).toContain('ditutup permanen')
  })
})
