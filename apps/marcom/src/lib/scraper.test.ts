import { describe, it, expect } from 'vitest'
import {
  mergeScrapedMetrics,
  normalizePostUrl,
  extractTikTokVideoId,
  parseTikTokMobileHtml,
  combineTikTokMetrics,
} from './scraper'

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

describe('extractTikTokVideoId', () => {
  it('extracts video ID from standard and mobile URLs', () => {
    expect(
      extractTikTokVideoId('https://www.tiktok.com/@sukashawarmaofficial/video/7706436083625643285')
    ).toBe('7706436083625643285')
    expect(extractTikTokVideoId('https://m.tiktok.com/v/7717585969016229172.html')).toBe(
      '7717585969016229172'
    )
    expect(extractTikTokVideoId('https://vt.tiktok.com/ZSGL6wQJ7')).toBeNull()
  })
})

describe('parseTikTokMobileHtml', () => {
  it('extracts metrics from webapp.reflow.video.detail SSR payload', () => {
    const payload = {
      __DEFAULT_SCOPE__: {
        'webapp.reflow.video.detail': {
          statusCode: 0,
          itemInfo: {
            itemStruct: {
              desc: 'Kenapa ya ?',
              stats: {
                playCount: 747800,
                diggCount: 18900,
                commentCount: 321,
                shareCount: 1164,
                collectCount: 2794,
              },
            },
          },
        },
      },
    }
    const html = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify(payload)}</script>`
    expect(parseTikTokMobileHtml(html)).toEqual({
      statusCode: 0,
      metrics: {
        success: true,
        platform: 'TIKTOK',
        title: 'Kenapa ya ?',
        views: 747800,
        likes: 18900,
        comments: 321,
        shares: 1164,
        saves: 2794,
      },
    })
  })

  it('returns statusCode when video is unavailable', () => {
    const payload = {
      __DEFAULT_SCOPE__: {
        'webapp.reflow.video.detail': { statusCode: 10222 },
      },
    }
    const html = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify(payload)}</script>`
    expect(parseTikTokMobileHtml(html)).toEqual({ statusCode: 10222 })
  })
})

describe('combineTikTokMetrics', () => {
  it('keeps exact TikWM counts when Mobile SSR only differs by rounding', () => {
    const combined = combineTikTokMetrics(
      {
        success: true,
        platform: 'TIKTOK',
        title: 'SHAWARMA',
        views: 747787,
        likes: 18912,
        comments: 322,
        shares: 1164,
        saves: 2794,
      },
      {
        success: true,
        platform: 'TIKTOK',
        views: 747800,
        likes: 18900,
        comments: 321,
        shares: 1164,
        saves: 2794,
      }
    )

    expect(combined).toEqual({
      success: true,
      platform: 'TIKTOK',
      title: 'SHAWARMA',
      views: 747787,
      likes: 18912,
      comments: 322,
      shares: 1164,
      saves: 2794,
    })
  })

  it('prefers fresher Mobile SSR counts when TikWM cache is stale', () => {
    const combined = combineTikTokMetrics(
      {
        success: true,
        platform: 'TIKTOK',
        views: 700000,
        likes: 17000,
        comments: 300,
        shares: 1000,
        saves: 2500,
      },
      {
        success: true,
        platform: 'TIKTOK',
        views: 747800,
        likes: 18900,
        comments: 322,
        shares: 1164,
        saves: 2794,
      }
    )

    expect(combined).toEqual({
      success: true,
      platform: 'TIKTOK',
      title: undefined,
      views: 747800,
      likes: 18900,
      comments: 322,
      shares: 1164,
      saves: 2794,
    })
  })
})
