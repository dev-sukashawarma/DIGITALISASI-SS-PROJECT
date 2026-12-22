import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  extractInstagramShortcode,
  clearInstagramMediaCache,
  fetchInstagramMediaInsights,
  isInstagramGraphConfigured,
  diagnoseInstagramGraph,
} from './instagram-graph'

describe('instagram-graph', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.restoreAllMocks()
    clearInstagramMediaCache()
    process.env = { ...originalEnv }
    delete process.env.META_GRAPH_ACCESS_TOKEN
    delete process.env.META_GRAPH_API_VERSION
    delete process.env.META_IG_BUSINESS_IDS
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('extracts shortcode from standard, username-prefixed, and share URLs', () => {
    expect(extractInstagramShortcode('https://www.instagram.com/reel/DgT51rlhVEY/')).toBe('DgT51rlhVEY')
    expect(
      extractInstagramShortcode('https://www.instagram.com/sukashawarmapamulang/reel/DgT51rlhVEY/?utm_source=x')
    ).toBe('DgT51rlhVEY')
    expect(extractInstagramShortcode('https://www.instagram.com/share/reel/DfjVfB2Blmg/')).toBe('DfjVfB2Blmg')
    expect(extractInstagramShortcode('https://www.instagram.com/p/AbC123_-/')).toBe('AbC123_-')
  })

  it('returns null without calling fetch when META_GRAPH_ACCESS_TOKEN is unset', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    expect(isInstagramGraphConfigured()).toBe(false)
    expect(await fetchInstagramMediaInsights('https://www.instagram.com/reel/DgT51rlhVEY/')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('discovers owned IG accounts, caches media index, and fetches official insights including reach', async () => {
    process.env.META_GRAPH_ACCESS_TOKEN = 'test-token'
    let mediaCalls = 0

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/me/accounts')) {
        return new Response(
          JSON.stringify({
            data: [
              { id: 'page1', name: 'Suka Shawarma', instagram_business_account: { id: 'ig1', username: 'sukashawarmaofficial' } },
            ],
          }),
          { status: 200 }
        )
      }
      if (url.includes('/ig1/media')) {
        mediaCalls++
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 'media-1',
                shortcode: 'DgT51rlhVEY',
                caption: 'Daripada milih satu...',
                like_count: 120,
                comments_count: 14,
              },
            ],
          }),
          { status: 200 }
        )
      }
      if (url.includes('/media-1/insights')) {
        return new Response(
          JSON.stringify({
            data: [
              { name: 'views', values: [{ value: 4520 }] },
              { name: 'reach', values: [{ value: 3810 }] },
              { name: 'saved', values: [{ value: 42 }] },
              { name: 'shares', values: [{ value: 19 }] },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })

    const first = await fetchInstagramMediaInsights('https://www.instagram.com/reel/DgT51rlhVEY/')
    const second = await fetchInstagramMediaInsights('https://www.instagram.com/reel/DgT51rlhVEY/')
    const nonOwned = await fetchInstagramMediaInsights('https://www.instagram.com/reel/NOTOWNED/')

    expect(first).toEqual({
      success: true,
      platform: 'IG_REELS',
      title: 'Daripada milih satu...',
      views: 4520,
      reach: 3810,
      likes: 120,
      comments: 14,
      shares: 19,
      saves: 42,
      isEstimatedViews: false,
      source: 'META_GRAPH_API',
    })
    expect(second?.views).toBe(4520)
    expect(nonOwned).toBeNull()
    expect(mediaCalls).toBe(1) // index cached across calls
  })

  it('falls back to plays metric when views metric is rejected by older API version', async () => {
    process.env.META_GRAPH_ACCESS_TOKEN = 'test-token'
    process.env.META_IG_BUSINESS_IDS = 'ig9'

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/ig9/media')) {
        return new Response(
          JSON.stringify({
            data: [{ id: 'm9', shortcode: 'OldReel1', like_count: 50, comments_count: 3 }],
          }),
          { status: 200 }
        )
      }
      if (url.includes('metric=views')) {
        return new Response('{"error":{"message":"metric views is invalid"}}', { status: 400 })
      }
      if (url.includes('metric=plays')) {
        return new Response(
          JSON.stringify({
            data: [
              { name: 'plays', values: [{ value: 1800 }] },
              { name: 'reach', values: [{ value: 1500 }] },
              { name: 'saved', values: [{ value: 11 }] },
              { name: 'shares', values: [{ value: 4 }] },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })

    const res = await fetchInstagramMediaInsights('https://www.instagram.com/reel/OldReel1/')
    expect(res?.views).toBe(1800)
    expect(res?.reach).toBe(1500)
    expect(res?.saves).toBe(11)
    expect(res?.shares).toBe(4)
  })

  it('supports IG... Unified Login tokens via graph.instagram.com', async () => {
    process.env.META_GRAPH_ACCESS_TOKEN = 'IGAA_test_unified_token'

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.startsWith('https://graph.instagram.com/v21.0/me?')) {
        return new Response(JSON.stringify({ id: 'ig-me-1', username: 'sukashawarmaofficial' }), { status: 200 })
      }
      if (url.startsWith('https://graph.instagram.com/v21.0/me/media')) {
        return new Response(
          JSON.stringify({
            data: [{ id: 'm-ig-1', shortcode: 'DeQ72H1BcuZ', like_count: 481, comments_count: 60 }],
          }),
          { status: 200 }
        )
      }
      if (url.startsWith('https://graph.instagram.com/v21.0/m-ig-1/insights')) {
        return new Response(
          JSON.stringify({
            data: [
              { name: 'views', values: [{ value: 9100 }] },
              { name: 'reach', values: [{ value: 7400 }] },
              { name: 'saved', values: [{ value: 85 }] },
              { name: 'shares', values: [{ value: 33 }] },
            ],
          }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })

    const diag = await diagnoseInstagramGraph('https://www.instagram.com/reel/DeQ72H1BcuZ/')
    expect(diag.tokenType).toBe('IG')
    expect(diag.apiHost).toBe('graph.instagram.com')
    expect(diag.accounts).toEqual([{ id: 'ig-me-1', username: 'sukashawarmaofficial' }])
    expect(diag.testResult?.views).toBe(9100)
    expect(diag.testResult?.reach).toBe(7400)
  })

  it('reports clear diagnostic error when EAA token returns zero IG accounts', async () => {
    process.env.META_GRAPH_ACCESS_TOKEN = 'EAA_test_empty_token'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 })
    )

    const diag = await diagnoseInstagramGraph()
    expect(diag.configured).toBe(true)
    expect(diag.tokenType).toBe('EAA')
    expect(diag.accounts).toEqual([])
    expect(diag.lastError).toContain('/me/accounts')
  })
})
