import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const syncAllActiveVideosMock = vi.fn()
vi.mock('@/app/actions/sync', () => ({
  syncAllActiveVideos: (...args: any[]) => syncAllActiveVideosMock(...args),
}))

import { GET } from './route'

describe('/api/cron/sync-videos', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('returns 503 in production when CRON_SECRET is missing (fail closed)', async () => {
    delete process.env.CRON_SECRET
    ;(process.env as any).NODE_ENV = 'production'

    const req = new NextRequest('http://localhost:3999/api/cron/sync-videos')
    const res = await GET(req)

    expect(res.status).toBe(503)
    expect(syncAllActiveVideosMock).not.toHaveBeenCalled()
  })

  it('returns 401 when Authorization header does not match CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'super-secret'
    const req = new NextRequest('http://localhost:3999/api/cron/sync-videos', {
      headers: { authorization: 'Bearer wrong' },
    })
    const res = await GET(req)

    expect(res.status).toBe(401)
    expect(syncAllActiveVideosMock).not.toHaveBeenCalled()
  })

  it('returns 200 and report payload when CRON_SECRET is valid', async () => {
    process.env.CRON_SECRET = 'super-secret'
    syncAllActiveVideosMock.mockResolvedValueOnce({
      success: true,
      totalProcessed: 10,
      updatedCount: 8,
      failedCount: 2,
      details: [],
      message: 'ok',
    })

    const req = new NextRequest('http://localhost:3999/api/cron/sync-videos', {
      headers: { authorization: 'Bearer super-secret' },
    })
    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.updatedCount).toBe(8)
    expect(syncAllActiveVideosMock).toHaveBeenCalledWith(true)
  })
})
