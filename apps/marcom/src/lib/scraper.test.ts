import { describe, it, expect } from 'vitest'
import { mergeScrapedMetrics, normalizePostUrl } from './scraper'

describe('normalizePostUrl', () => {
  it('strips TikTok tracking query params while preserving username and video ID', () => {
    const raw =
      'https://www.tiktok.com/@sukashawarmaofficial/video/7706436083625643285?is_from_webapp=1&sender_device=pc&web_id=7428772086779725313'
    expect(normalizePostUrl(raw)).toBe(
      'https://www.tiktok.com/@sukashawarmaofficial/video/7706436083625643285'
    )
  })
})

describe('mergeScrapedMetrics', () => {
  it('preserves higher existing metrics when cached API returns smaller values', () => {
    const result = mergeScrapedMetrics(
      { views: 800000, likes: 21000, comments: 350, shares: 1200, saves: 2900 },
      { views: 747738, likes: 18910, comments: 322, shares: 1164, saves: 2794 }
    )

    expect(result.values).toEqual({
      views: 800000,
      likes: 21000,
      comments: 350,
      shares: 1200,
      saves: 2900,
    })
    expect(result.keptHigherFields).toEqual(['views', 'likes', 'comments', 'shares', 'saves'])
  })

  it('updates metrics when scraped values are higher than existing values', () => {
    const result = mergeScrapedMetrics(
      { views: 747701, likes: 18908, comments: 322, shares: 1164, saves: 2793 },
      { views: 747738, likes: 18910, comments: 322, shares: 1164, saves: 2794 }
    )

    expect(result.values).toEqual({
      views: 747738,
      likes: 18910,
      comments: 322,
      shares: 1164,
      saves: 2794,
    })
    expect(result.keptHigherFields).toEqual([])
  })

  it('never overwrites real recorded views with SSSTik estimated views or saves=0', () => {
    const result = mergeScrapedMetrics(
      { views: 747701, likes: 18908, comments: 322, shares: 1164, saves: 2793 },
      { views: 283650, likes: 18910, comments: 325, shares: 1170, saves: 0, isEstimatedViews: true }
    )

    expect(result.values).toEqual({
      views: 747701,
      likes: 18910,
      comments: 325,
      shares: 1170,
      saves: 2793,
    })
    expect(result.keptHigherFields).toEqual(['views'])
  })

  it('replaces values directly when preserveHigherValues is false (new URL)', () => {
    const result = mergeScrapedMetrics(
      { views: 747701, likes: 18908, comments: 322, shares: 1164, saves: 2793 },
      { views: 15000, likes: 400, comments: 10, shares: 5, saves: 20 },
      false
    )

    expect(result.values).toEqual({
      views: 15000,
      likes: 400,
      comments: 10,
      shares: 5,
      saves: 20,
    })
    expect(result.keptHigherFields).toEqual([])
  })
})
