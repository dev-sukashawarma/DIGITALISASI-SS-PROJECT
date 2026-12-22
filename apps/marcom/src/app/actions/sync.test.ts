import { describe, it, expect, vi, beforeEach } from 'vitest'

const { revalidatePathMock, getCurrentUserMock, scrapeVideoMetricsMock, prismaMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  getCurrentUserMock: vi.fn(),
  scrapeVideoMetricsMock: vi.fn(),
  prismaMock: {
    internalContent: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    endorsement: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    endorsementPost: {
      update: vi.fn(),
    },
    $queryRawUnsafe: vi.fn(),
    $executeRawUnsafe: vi.fn(),
  },
}))

vi.mock('next/cache', () => ({ revalidatePath: (...args: any[]) => revalidatePathMock(...args) }))
vi.mock('@/lib/auth', () => ({ getCurrentUser: () => getCurrentUserMock() }))
vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/sync-finance-opex', () => ({ syncAllHistoricalMarcomToOpex: vi.fn() }))
vi.mock('@/lib/scraper', async () => {
  const actual = await vi.importActual<typeof import('@/lib/scraper')>('@/lib/scraper')
  return {
    ...actual,
    scrapeVideoMetrics: (...args: any[]) => scrapeVideoMetricsMock(...args),
  }
})

import {
  syncSingleContentVideo,
  syncSingleEndorsementVideo,
  getSyncQueue,
  syncVideoBatchChunk,
} from './sync'

describe('sync server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCurrentUserMock.mockResolvedValue({ id: '1', role: 'ADMIN' })
    prismaMock.$executeRawUnsafe.mockResolvedValue(1)
  })

  it('syncSingleContentVideo returns merged (not stale raw) metrics', async () => {
    prismaMock.internalContent.findUnique.mockResolvedValueOnce({
      id: 3103n,
      title: 'MINTA PIRING',
      postUrl: 'https://www.tiktok.com/@sukashawarmaofficial/video/7711274211641232661',
      views: 2500000,
      likes: 124500,
      comments: 614,
      shares: 8422,
      saves: 4911,
      reach: 1000000,
    })
    scrapeVideoMetricsMock.mockResolvedValueOnce({
      success: true,
      platform: 'TIKTOK',
      views: 2476657,
      likes: 124139,
      comments: 614,
      shares: 8422,
      saves: 4911,
    })

    const res = await syncSingleContentVideo('3103')

    expect(res.success).toBe(true)
    expect(res.metrics?.views).toBe(2500000)
    expect(res.metrics?.likes).toBe(124500)
    expect(prismaMock.internalContent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 3103n },
        data: expect.objectContaining({
          views: 2500000,
          likes: 124500,
        }),
      })
    )
  })

  it('syncSingleEndorsementVideo returns failure and stamps lastSyncedAt when all posts are unavailable', async () => {
    prismaMock.endorsement.findUnique.mockResolvedValueOnce({
      id: 196n,
      postUrl: 'https://vt.tiktok.com/DEAD1/',
      finalViews: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      kol: { name: 'KOL A' },
      outlet: { name: 'Bekasi' },
      posts: [
        { id: 10n, postUrl: 'https://vt.tiktok.com/DEAD1/', views: 0, likes: 0, comments: 0, shares: 0, saves: 0 },
      ],
    })
    scrapeVideoMetricsMock.mockResolvedValueOnce({
      success: false,
      platform: 'TIKTOK',
      unavailable: true,
      error: 'Video TikTok tidak tersedia',
    })

    const res = await syncSingleEndorsementVideo('196')

    expect(res.success).toBe(false)
    expect(res.error).toContain('tidak tersedia')
    expect(prismaMock.endorsement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 196n },
        data: expect.objectContaining({ lastSyncedAt: expect.any(Date) }),
      })
    )
  })

  it('getSyncQueue scopes to CONTENT without loading endorsements', async () => {
    prismaMock.internalContent.findMany.mockResolvedValueOnce([
      { id: 1n, title: 'Video 1', platform: 'TIKTOK' },
      { id: 2n, title: 'Video 2', platform: 'INSTAGRAM' },
    ])

    const res = await getSyncQueue('CONTENT')

    expect(res.success).toBe(true)
    expect(res.totalCount).toBe(2)
    expect(res.items.map((i) => i.id)).toEqual(['1', '2'])
    expect(prismaMock.endorsement.findMany).not.toHaveBeenCalled()
  })

  it('getSyncQueue applies dateFrom and dateTo filter to postDate', async () => {
    prismaMock.internalContent.findMany.mockResolvedValueOnce([
      { id: 10n, title: 'Video Des', platform: 'TIKTOK' },
    ])

    const res = await getSyncQueue('CONTENT', {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-10',
    })

    expect(res.totalCount).toBe(1)
    expect(prismaMock.internalContent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          postDate: {
            gte: new Date('2026-12-01T00:00:00.000Z'),
            lte: new Date('2026-12-10T23:59:59.999Z'),
          },
        }),
      })
    )
  })

  it('syncVideoBatchChunk returns synced and failed details cleanly', async () => {
    prismaMock.internalContent.findMany.mockResolvedValueOnce([
      {
        id: 1n,
        title: 'Live Video',
        postUrl: 'https://www.tiktok.com/@a/video/1',
        views: 100,
        likes: 10,
        comments: 1,
        shares: 0,
        saves: 2,
        reach: 90,
      },
      {
        id: 2n,
        title: 'Dead Video',
        postUrl: 'https://www.tiktok.com/@a/video/2',
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        reach: 0,
      },
    ])

    scrapeVideoMetricsMock
      .mockResolvedValueOnce({
        success: true,
        platform: 'TIKTOK',
        views: 250,
        likes: 20,
        comments: 2,
        shares: 1,
        saves: 5,
      })
      .mockResolvedValueOnce({
        success: false,
        platform: 'TIKTOK',
        unavailable: true,
        error: 'Video tidak tersedia',
      })

    const res = await syncVideoBatchChunk([
      { type: 'CONTENT', id: '1' },
      { type: 'CONTENT', id: '2' },
    ])

    expect(res.success).toBe(true)
    expect(res.updatedCount).toBe(1)
    expect(res.failedCount).toBe(1)
    expect(res.details.map((d) => d.status)).toEqual(['synced', 'failed'])
    expect(res.details[1].unavailable).toBe(true)
  })
})
